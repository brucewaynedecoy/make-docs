import path from "node:path";
import { parse as parseToml } from "smol-toml";
import { FIRST_PARTY_HARNESS_ADAPTERS } from "../../harness-access";
import { inspectHookEntry } from "../../harness-access/hook-json";
import { readHarnessHookPrograms } from "../../harness-access/native";
import type { SearchScope } from "./search-scope";

/**
 * The launch path of each Make Docs entry in the settings of an agent tool (PRD 39 R-UPDATE-5).
 *
 * The result holds only the agent name, the settings file, and the program that the entry
 * starts. An entry also holds a connection key, and a person can put private values in each
 * argument. So the program is returned only in a form that Make Docs knows: the path of Make
 * Docs itself, or the name of a runner such as `npx`. No message of this module has text from
 * the file.
 */
export interface AgentEntry {
  harness: string;
  agent: string;
  file: string;
  kind: "mcp" | "command-rule" | "hook";
  /** The program or script that starts Make Docs. Null: the entry has a form that Make Docs does not know. */
  launch: string | null;
}

/** A settings file that can have a Make Docs entry, but that cannot be read. */
export interface UnreadableAgentFile {
  agent: string;
  file: string;
}

export interface AgentEntries {
  entries: AgentEntry[];
  unreadable: UnreadableAgentFile[];
}

type Launches = { kind: AgentEntry["kind"]; launch: string | null }[];
type IsMakeDocsFile = (file: string) => boolean;

/** `isInstalled` says that a file is in a Make Docs package. */
export function readAgentEntries(scope: SearchScope, isInstalled: IsMakeDocsFile): AgentEntries {
  const result: AgentEntries = { entries: [], unreadable: [] };
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    const methods = [...adapter.methods, ...adapter.hookMethods];
    for (const method of methods) {
      for (const file of settingsFiles(scope, adapter.harnessId, method.nativeFile("machine"))) {
        const content = scope.readFile(file);
        if (content === null) continue;
        let launches: Launches;
        try {
          launches = readLaunches(method.nativeFormat, content, isInstalled);
        } catch {
          // The text of a parse error can hold text of the file, so it is not kept.
          if (!result.unreadable.some((entry) => entry.file === file)) result.unreadable.push({ agent: adapter.displayName, file });
          continue;
        }
        for (const { kind, launch } of launches) {
          if (result.entries.some((entry) => entry.file === file && entry.kind === kind && entry.launch === launch)) continue;
          result.entries.push({ harness: adapter.harnessId, agent: adapter.displayName, file, kind, launch });
        }
      }
    }
  }
  return result;
}

/** The file in the home folder, and the same file in the folder that the agent tool itself is told to use. */
function settingsFiles(scope: SearchScope, harness: string, relative: string): string[] {
  const variable = { codex: "CODEX_HOME", "claude-code": "CLAUDE_CONFIG_DIR", "github-copilot": "COPILOT_HOME" }[harness];
  const moved = variable ? scope.env[variable]?.trim() : undefined;
  const files = [path.join(scope.home, relative)];
  if (moved && path.isAbsolute(moved)) files.push(path.join(moved, relative.replace(/^\.(?:codex|claude|copilot)\//, "")));
  return [...new Set(files)];
}

function readLaunches(format: string, content: string, isInstalled: IsMakeDocsFile): Launches {
  switch (format) {
    case "claude-mcp-json":
    case "copilot-mcp-json":
      return mcpLaunch(record(record(record(JSON.parse(content))?.mcpServers)?.["make-docs"]), isInstalled);
    case "codex-mcp-toml":
      return mcpLaunch(record(record(record(parseToml(content))?.mcp_servers)?.make_docs), isInstalled);
    case "codex-command-rules":
      return [...content.matchAll(/^\s*prefix_rule\(pattern = (\[[^\n]*\]), decision/gm)].flatMap((match) => {
        const first = (JSON.parse(match[1]!) as unknown[])[0];
        return typeof first === "string" && /make-docs/.test(first) ? [{ kind: "command-rule" as const, launch: knownLaunch(first, undefined, isInstalled) }] : [];
      });
    case "claude-hooks-json":
    case "codex-hooks-json":
    case "copilot-hooks-file-json": {
      const programs = readHarnessHookPrograms(format === "copilot-hooks-file-json" ? content : inspectHookEntry(content));
      return programs ? [{ kind: "hook", launch: knownLaunch(programs.commandFile, undefined, isInstalled) }] : [];
    }
    default:
      return [];
  }
}

function mcpLaunch(entry: Record<string, unknown> | null, isInstalled: IsMakeDocsFile): Launches {
  if (typeof entry?.command !== "string") return [];
  return [{ kind: "mcp", launch: knownLaunch(entry.command, Array.isArray(entry.args) ? entry.args[0] : undefined, isInstalled) }];
}

/** The launch of an entry when its form is known: Make Docs, `node <Make Docs file>`, or a runner. Never another argument. */
function knownLaunch(program: string, firstArgument: unknown, isInstalled: IsMakeDocsFile): string | null {
  const isMakeDocs = (file: string): boolean => !/[\u0000-\u001f]/.test(file) && (file === "make-docs" || (path.isAbsolute(file)
    && (nameOf(file) === "make-docs" || /\/node_modules\/@brucewaynedecoy\/make-docs\/dist\/index\.js$/.test(file.split("\\").join("/")) || isInstalled(file))));
  if (isMakeDocs(program)) return program;
  const name = nameOf(program);
  if (program !== name && !path.isAbsolute(program) && path.basename(program) !== program) return null;
  if (["npx", "bunx", "pnpx"].includes(name)) return name;
  // `node <file>` starts the file. With an option of Node.js before the file, the form is not known.
  return name === "node" && typeof firstArgument === "string" && isMakeDocs(firstArgument) ? firstArgument : null;
}

function nameOf(file: string): string {
  return path.basename(file).replace(/\.(?:exe|cmd|ps1)$/i, "");
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
