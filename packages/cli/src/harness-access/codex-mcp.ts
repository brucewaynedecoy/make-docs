import { parse } from "smol-toml";
import { isDeepStrictEqual } from "node:util";
import { canonicalJson, sha256, type NativeEntryValue } from "./contract";

export const CODEX_ID = "MAKE_DOCS_MCP_CONNECTION_ID";
export const CODEX_KEY = "MAKE_DOCS_MCP_CONNECTION_KEY";
const owned = ["command", "args", `env.${CODEX_ID}`, `env.${CODEX_KEY}`];
type ObjectValue = Record<string, any>;
export interface CodexSpan {
  field: string;
  start: number;
  end: number;
  statementStart: number;
  statementEnd: number;
  byteStart: number;
  byteEnd: number;
  statementByteStart: number;
  statementByteEnd: number;
}
interface Statement {
  start: number;
  end: number;
  tokenEnd: number;
  valueStart: number;
  key: string[];
  section: string[];
  header: boolean;
}
export class CodexInspectionError extends Error {
  constructor(
    readonly state: "malformed" | "unsupported",
    readonly line: number,
    readonly column: number,
    readonly problem: string,
  ) {
    super(`${state} TOML (line ${line}, column ${column}): ${problem}`);
  }
}
function read(source: string): ObjectValue {
  try {
    return parse(source, { integersAsBigInt: true });
  } catch (error) {
    const e = error as Error & { line?: number; column?: number };
    // Parser diagnostics may contain a source excerpt, including a credential. Never expose it.
    throw new CodexInspectionError(
      "malformed",
      e.line ?? 1,
      e.column ?? 1,
      "invalid or repeated TOML definition",
    );
  }
}
function keyPath(key: string): string[] {
  let value: any = read(`${key} = 0`),
    result: string[] = [];
  while (value && typeof value === "object") {
    const name = Object.keys(value)[0]!;
    result.push(name);
    value = value[name];
  }
  return result;
}
// Tokenize statements, including unrelated multiline strings/arrays. Parsing remains the library's job.
function statements(source: string): Statement[] {
  const result: Statement[] = [];
  let section: string[] = [],
    i = 0;
  while (i < source.length) {
    const start = i;
    while (source[i] === " " || source[i] === "\t" || source[i] === "\r") i++;
    if (source[i] === "\n" || source[i] === "#") {
      while (i < source.length && source[i] !== "\n") i++;
      i++;
      continue;
    }
    if (i >= source.length) break;
    if (source[i] === "[") {
      const end = source.indexOf("\n", i);
      const stop = end < 0 ? source.length : end + 1;
      const headerLine = source.slice(i, stop);
      const raw = stripHeaderComment(headerLine).trim();
      const array = raw.startsWith("[[");
      section = keyPath(raw.slice(array ? 2 : 1, array ? -2 : -1));
      result.push({
        start,
        end: stop,
        tokenEnd: stop,
        valueStart: i,
        key: [],
        section,
        header: true,
      });
      i = stop;
      continue;
    }
    let quote = "",
      triple = false,
      escaped = false,
      depth = 0,
      equals = -1,
      tokenEnd = i;
    for (; i < source.length; i++) {
      const c = source[i]!;
      if (quote) {
        if (escaped) {
          escaped = false;
          continue;
        }
        if (quote === '"' && c === "\\") {
          escaped = true;
          continue;
        }
        if (triple ? source.slice(i, i + 3) === quote.repeat(3) : c === quote) {
          if (triple) {
            let count = 3;
            while (source[i + count] === quote) count++;
            i += count - 1;
          }
          quote = "";
          triple = false;
        }
        tokenEnd = i + 1;
        continue;
      }
      if (c === '"' || c === "'") {
        quote = c;
        triple = source.slice(i, i + 3) === c.repeat(3);
        if (triple) i += 2;
        tokenEnd = i + 1;
        continue;
      }
      if (c === "#") {
        while (i < source.length && source[i] !== "\n") i++;
        if (depth === 0) break;
        continue;
      }
      if (c === "=" && equals < 0) equals = i;
      if (c === "[" || c === "{") depth++;
      if (c === "]" || c === "}") depth--;
      if (c === "\n" && depth === 0) break;
      if (!/\s/.test(c)) tokenEnd = i + 1;
    }
    const end = i < source.length ? i + 1 : i;
    let valueStart = equals + 1;
    while (/[^\S\n]/.test(source[valueStart] ?? "x")) valueStart++;
    result.push({
      start,
      end,
      tokenEnd,
      valueStart,
      key: keyPath(source.slice(start, equals).trim()),
      section,
      header: false,
    });
    i = end;
  }
  return result;
}
function at(table: ObjectValue, field: string): any {
  return field.startsWith("env.") ? table.env?.[field.slice(4)] : table[field];
}
export function inspectCodex(source: string) {
  const doc = read(source),
    table = doc.mcp_servers?.make_docs,
    spans: CodexSpan[] = [];
  const all = statements(source);
  const fail = (
    offset: number,
    problem = "entry uses a form outside the supported table grammar",
  ): never => {
    throw new CodexInspectionError(
      "unsupported",
      source.slice(0, offset).split("\n").length,
      1,
      problem,
    );
  };
  if (table === undefined)
    return {
      exists: false,
      value: null,
      table,
      spans,
      doc,
      statements: all,
      line: null,
      inline: null as Statement | null,
    };
  const rootHeader = all.find(
    (s) => s.header && sectionName(s.section) === "mcp_servers.make_docs",
  );
  if (
    !rootHeader ||
    Array.isArray(table) ||
    !table ||
    typeof table !== "object"
  )
    fail(
      all.find(
        (s) =>
          !s.header &&
          sectionName(s.section) === "mcp_servers" &&
          s.key[0] === "make_docs",
      )?.start ??
        all.find((s) => s.section[0] === "mcp_servers")?.start ??
        0,
    );
  let inline: Statement | null = null;
  function add(
    field: string,
    start: number,
    end: number,
    statement: Statement,
  ) {
    const token = source.slice(start, end);
    if (hasMultilineString(token))
      fail(start, "multiline string in an owned field");
    const parsed = read(`value = ${token}`).value;
    const valid =
      field === "args"
        ? Array.isArray(parsed) &&
          parsed.every((v: unknown) => typeof v === "string")
        : typeof parsed === "string";
    if (!valid || canonicalJson(parsed) !== canonicalJson(at(table, field)))
      fail(start, "scanner and TOML parser disagree on an owned value");
    spans.push({
      field,
      start,
      end,
      statementStart: statement.start,
      statementEnd: statement.end,
      byteStart: Buffer.byteLength(source.slice(0, start)),
      byteEnd: Buffer.byteLength(source.slice(0, end)),
      statementByteStart: Buffer.byteLength(source.slice(0, statement.start)),
      statementByteEnd: Buffer.byteLength(source.slice(0, statement.end)),
    });
  }
  for (const s of all) {
    if (s.header) continue;
    const section = sectionName(s.section);
    if (
      section === "mcp_servers.make_docs" &&
      s.key.length === 1 &&
      s.key[0] === "env"
    ) {
      inline = s;
      const text = source.slice(s.valueStart, s.tokenEnd);
      if (!text.startsWith("{") || !text.endsWith("}")) fail(s.start);
      for (const part of members(text)) {
        const eq = assignmentEquals(part.text);
        const path = keyPath(part.text.slice(0, eq).trim());
        if (path.length !== 1 || ![CODEX_ID, CODEX_KEY].includes(path[0]!))
          continue;
        let start = s.valueStart + part.start + eq + 1;
        while (/\s/.test(source[start] ?? "x")) start++;
        let end = s.valueStart + part.end;
        while (/\s/.test(source[end - 1] ?? "x")) end--;
        add(`env.${path[0]}`, start, end, s);
      }
    } else {
      const field =
        section === "mcp_servers.make_docs" &&
        s.key.length === 1 &&
        ["command", "args"].includes(s.key[0]!)
          ? s.key[0]!
          : section === "mcp_servers.make_docs.env" && s.key.length === 1
            ? `env.${s.key[0]}`
            : "";
      if (owned.includes(field)) {
        if (s.key.length !== 1) fail(s.start);
        add(field, s.valueStart, s.tokenEnd, s);
      }
    }
  }
  for (const field of owned)
    if (at(table, field) !== undefined && !spans.some((s) => s.field === field))
      fail(rootHeader!.start);
  const value: NativeEntryValue = {
    format: "codex-mcp-semantic-v1",
    command: table.command ?? null,
    args: table.args ?? null,
    env: {
      id: table.env?.[CODEX_ID] ?? null,
      keySha256:
        typeof table.env?.[CODEX_KEY] === "string"
          ? sha256(table.env[CODEX_KEY])
          : null,
    },
  };
  return {
    exists: true,
    value,
    table,
    spans,
    doc,
    statements: all,
    line: source.slice(0, rootHeader!.start).split("\n").length,
    inline,
  };
}
function assignmentEquals(text: string): number {
  let quote = "",
    escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (escaped) escaped = false;
      else if (c === "\\" && quote === '"') escaped = true;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "=") return i;
  }
  return -1;
}
function members(text: string): { text: string; start: number; end: number }[] {
  const result: { text: string; start: number; end: number }[] = [];
  let quote = "",
    escaped = false,
    depth = 0,
    start = 1;
  for (let i = 1; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (escaped) escaped = false;
      else if (c === "\\" && quote === '"') escaped = true;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === "[" || c === "{") depth++;
    if (c === "]" || c === "}") {
      if (depth) depth--;
      else {
        if (text.slice(start, i).trim())
          result.push({ text: text.slice(start, i), start, end: i });
        break;
      }
    }
    if (c === "," && depth === 0) {
      result.push({ text: text.slice(start, i), start, end: i });
      start = i + 1;
    }
  }
  return result;
}
let validationFault: ((candidate: string) => string) | null = null;
export function __setCodexValidationFaultForTests(
  fault: ((candidate: string) => string) | null,
): void {
  if (process.env.NODE_ENV !== "test")
    throw new Error("Codex validation fault is available only to tests.");
  validationFault = fault;
}
export function editCodex(
  source: string | null,
  rendered: string,
  remove = false,
): string {
  const original = source ?? "",
    before = inspectCodex(original),
    desired = inspectCodex(rendered),
    newline = original.includes("\r\n") ? "\r\n" : "\n";
  if (!before.exists) {
    if (remove) return original;
    let inserted = `${original}${original ? `${original.endsWith("\n") ? "" : "\n"}\n` : ""}${rendered}\n`;
    if (validationFault) inserted = validationFault(inserted);
    let after: ReturnType<typeof inspectCodex>;
    try { after = inspectCodex(inserted); }
    catch { throw new CodexInspectionError('unsupported', 1, 1, 'the parent mcp_servers setting prevents adding a standard table'); }
    if (canonicalJson(after.value) !== canonicalJson(desired.value) || !isDeepStrictEqual(unowned(before.doc), unowned(after.doc))) throw new Error('Codex validation failed before insert: the proposed entry or unrelated settings differ.');
    return inserted;
  }
  const edits: { start: number; end: number; value: string }[] = [];
  const add = (start: number, end: number, value = "") =>
    edits.push({ start, end, value });
  for (const span of before.spans)
    if (
      !remove &&
      canonicalJson(at(before.table, span.field)) !==
        canonicalJson(at(desired.table, span.field))
    )
      add(span.start, span.end, JSON.stringify(at(desired.table, span.field)));
  if (remove) {
    for (const span of before.spans)
      if (!before.inline || span.statementStart !== before.inline.start)
        add(span.statementStart, span.statementEnd);
    if (before.inline) {
      const s = before.inline,
        parts = members(original.slice(s.valueStart, s.tokenEnd));
      const keep = parts.filter((p) => {
        const k = keyPath(p.text.slice(0, assignmentEquals(p.text)).trim());
        return k.length !== 1 || ![CODEX_ID, CODEX_KEY].includes(k[0]!);
      });
      if (!keep.length) add(s.start, s.end);
      else
        add(s.valueStart, s.tokenEnd, `{${keep.map((p) => p.text).join(",")}}`);
    }
    const envUnknown = Object.keys(before.table.env ?? {}).some(
      (k) => ![CODEX_ID, CODEX_KEY].includes(k),
    );
    const rootUnknown =
      Object.keys(before.table).some(
        (k) => !["command", "args", "env"].includes(k),
      ) || envUnknown;
    for (const s of before.statements)
      if (
        s.header &&
        ((sectionName(s.section) === "mcp_servers.make_docs.env" &&
          !envUnknown) ||
          (sectionName(s.section) === "mcp_servers.make_docs" && !rootUnknown))
      )
        add(s.start, s.end);
    if (!rootUnknown)
      for (const match of original.matchAll(
        /^# make-docs:(?:begin|end) harness-access codex mcp[^\r\n]*(?:\r?\n|$)/gm,
      ))
        add(match.index!, match.index! + match[0].length);
  } else {
    const missing = owned.filter(
      (field) =>
        at(desired.table, field) !== undefined &&
        !before.spans.some((s) => s.field === field),
    );
    const append = (section: string, fields: string[]) => {
      if (!fields.length) return;
      const header = before.statements.find(
        (s) => s.header && sectionName(s.section) === section,
      )!;
      const next = before.statements.find(
        (s) => s.header && s.start > header.start,
      );
      const at = next?.start ?? original.length;
      add(
        at,
        at,
        `${at && original[at - 1] !== "\n" ? newline : ""}${fields.join(newline)}${newline}`,
      );
    };
    append(
      "mcp_servers.make_docs",
      missing
        .filter((f) => !f.startsWith("env."))
        .map((f) => `${f} = ${JSON.stringify(at(desired.table, f))}`),
    );
    const envMissing = missing.filter((f) => f.startsWith("env."));
    if (envMissing.length && before.inline) {
      const s = before.inline;
      add(
        s.tokenEnd - 1,
        s.tokenEnd - 1,
        `${Object.keys(before.table.env ?? {}).length ? ", " : ""}${envMissing.map((f) => `${f.slice(4)} = ${JSON.stringify(at(desired.table, f))}`).join(", ")}`,
      );
    } else if (
      envMissing.length &&
      before.statements.some(
        (s) =>
          s.header && sectionName(s.section) === "mcp_servers.make_docs.env",
      )
    )
      append(
        "mcp_servers.make_docs.env",
        envMissing.map(
          (f) => `${f.slice(4)} = ${JSON.stringify(at(desired.table, f))}`,
        ),
      );
    else if (envMissing.length)
      append("mcp_servers.make_docs", [
        `env = { ${envMissing.map((f) => `${f.slice(4)} = ${JSON.stringify(at(desired.table, f))}`).join(", ")} }`,
      ]);
  }
  let result = original;
  for (const edit of edits.sort((a, b) => b.start - a.start))
    result = result.slice(0, edit.start) + edit.value + result.slice(edit.end);
  if (validationFault) result = validationFault(result);
  const after = inspectCodex(result);
  if (!remove && canonicalJson(after.value) !== canonicalJson(desired.value))
    throw new Error(
      "Codex validation failed before write: owned values differ.",
    );
  if (!isDeepStrictEqual(unowned(before.doc), unowned(after.doc)))
    throw new Error(
      "Codex validation failed before write: unrelated settings differ.",
    );
  return result;
}

function stripHeaderComment(text: string): string {
  let quote = "",
    escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (escaped) escaped = false;
      else if (c === "\\" && quote === '"') escaped = true;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "#") return text.slice(0, i);
  }
  return text;
}
function hasMultilineString(text: string): boolean {
  let quote = "",
    escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (escaped) escaped = false;
      else if (c === "\\" && quote === '"') escaped = true;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") {
      if (text.slice(i, i + 3) === c.repeat(3)) return true;
      quote = c;
    } else if (c === "#") {
      while (i < text.length && text[i] !== "\n") i++;
    }
  }
  return false;
}

function sectionName(parts: string[]): string {
  return parts.some((part) => part.includes("."))
    ? "<quoted-dotted-key>"
    : parts.join(".");
}

/** Nonthrowing inspection for callers that need a stable diagnostic state. */
export function inspectCodexEntry(source: string) {
  try {
    const entry = inspectCodex(source);
    return {
      state: entry.exists ? ("present" as const) : ("absent" as const),
      ...entry,
    };
  } catch (error) {
    if (error instanceof CodexInspectionError)
      return {
        state: error.state,
        line: error.line,
        column: error.column,
        problem: error.problem,
      };
    throw error;
  }
}

function unowned(doc: ObjectValue): ObjectValue {
    const copy = structuredClone(doc),
      t = copy.mcp_servers?.make_docs;
    if (t) {
      delete t.command;
      delete t.args;
      if (t.env) {
        delete t.env[CODEX_ID];
        delete t.env[CODEX_KEY];
        if (!Object.keys(t.env).length) delete t.env;
      }
      if (!Object.keys(t).length) delete copy.mcp_servers.make_docs;

    }
    if (copy.mcp_servers && typeof copy.mcp_servers === "object" && !Object.keys(copy.mcp_servers).length) delete copy.mcp_servers;
    return copy;
}
