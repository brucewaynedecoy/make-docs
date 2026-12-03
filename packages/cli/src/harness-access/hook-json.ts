import { HARNESS_HOOK_RUN_ENV, sha256, type NativeEntryValue } from "./contract";

/**
 * W35 R0 P6 (PRD 28 R-HARNESS-23): the hook entry of an agent tool, as text edits of the hook configuration file.
 *
 * The file belongs to the person and to other tools. So this module never writes the file again from parsed
 * data. It reads the JSON text with the place of each value, and it changes only the bytes of the Make Docs
 * hook groups, and of a container that Make Docs made. Each other byte of the file stays as it is.
 *
 * The white space of the person stays too. An empty list or object of the person can hold spaces or line breaks
 * between its brackets. An install into such a container keeps that exact text after the new item, so a removal
 * gives it back. A removal never takes out a list or an object that the person can have made: see
 * `removeHookEntry`.
 *
 * The shape that both proven agent tools read: the root object has a `hooks` object. Each key of it is a native
 * event name. Each value is an array of hook groups. A group is an object with a `hooks` array of handlers. The
 * Make Docs group of an event has one handler of the type `command`.
 */

/** The text that marks a hook handler as one that Make Docs wrote. */
export const HOOK_COMMAND_MARKER = `${HARNESS_HOOK_RUN_ENV}=`;

type JsonNode =
  | { kind: "object"; start: number; end: number; members: JsonMember[] }
  | { kind: "array"; start: number; end: number; elements: JsonNode[] }
  | { kind: "scalar"; start: number; end: number };

interface JsonMember { key: string; keyStart: number; value: JsonNode }

const WHITESPACE = new Set([" ", "\t", "\n", "\r"]);

/** The most levels of lists and objects, one inside the other, that this module reads. A real settings file has fewer than ten. */
export const HOOK_JSON_DEPTH_LIMIT = 200;

/** Refuse text that is nested too deep, with a clear reason, before a reader can run out of stack. */
function assertDepth(text: string): void {
  let depth = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "\"") {
      index += 1;
      while (index < text.length && text[index] !== "\"") index += text[index] === "\\" ? 2 : 1;
    } else if (character === "{" || character === "[") {
      depth += 1;
      if (depth > HOOK_JSON_DEPTH_LIMIT) {
        throw new Error(`The native JSON file holds more than ${HOOK_JSON_DEPTH_LIMIT} lists and objects one inside the other. Make Docs does not change a file that deep. Next: add the hook entry by hand, or make the file less deep, then run setup again.`);
      }
    } else if (character === "}" || character === "]") {
      depth -= 1;
    }
  }
}

/** Read strict JSON text and keep the place of each value. It throws on text that is not strict JSON. */
function parseSpans(text: string): JsonNode {
  assertDepth(text);
  // The strict parser of the platform decides what is valid. The scanner below only finds the places.
  try {
    JSON.parse(text);
  } catch (error) {
    throw new Error(`The native JSON file is malformed: ${error instanceof Error ? error.message : String(error)}`);
  }
  let index = 0;
  const skip = () => { while (index < text.length && WHITESPACE.has(text[index]!)) index += 1; };
  const string = (): string => {
    const start = index;
    index += 1;
    while (index < text.length && text[index] !== "\"") index += text[index] === "\\" ? 2 : 1;
    index += 1;
    return JSON.parse(text.slice(start, index)) as string;
  };
  const value = (): JsonNode => {
    skip();
    const start = index;
    const character = text[index];
    if (character === "{") {
      index += 1;
      const members: JsonMember[] = [];
      // A set finds a key that stands two times in linear time. A settings file can hold many thousand keys.
      const keys = new Set<string>();
      skip();
      if (text[index] === "}") { index += 1; return { kind: "object", start, end: index, members }; }
      for (;;) {
        skip();
        const keyStart = index;
        const key = string();
        skip();
        index += 1; // The colon.
        const child = value();
        if (keys.has(key)) throw new Error(`The native JSON file has the key ${JSON.stringify(key)} two times in one object.`);
        keys.add(key);
        members.push({ key, keyStart, value: child });
        skip();
        const next = text[index];
        index += 1;
        if (next === "}") return { kind: "object", start, end: index, members };
      }
    }
    if (character === "[") {
      index += 1;
      const elements: JsonNode[] = [];
      skip();
      if (text[index] === "]") { index += 1; return { kind: "array", start, end: index, elements }; }
      for (;;) {
        elements.push(value());
        skip();
        const next = text[index];
        index += 1;
        if (next === "]") return { kind: "array", start, end: index, elements };
      }
    }
    if (character === "\"") { string(); return { kind: "scalar", start, end: index }; }
    while (index < text.length && !WHITESPACE.has(text[index]!) && text[index] !== "," && text[index] !== "}" && text[index] !== "]") index += 1;
    return { kind: "scalar", start, end: index };
  };
  return value();
}

interface TextStyle { newline: string; unit: string; multiline: boolean }

function styleOf(text: string, root: JsonNode): TextStyle {
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const multiline = text.includes("\n");
  let unit = "  ";
  if (root.kind === "object" && root.members.length > 0) {
    const indent = indentAt(text, root.members[0]!.keyStart);
    if (indent !== null && indent.length > 0) unit = indent;
  }
  return { newline, unit, multiline };
}

/** The white space from the start of the line to `position`, or null when other text stands before it on the line. */
function indentAt(text: string, position: number): string | null {
  let start = position;
  while (start > 0 && text[start - 1] !== "\n") start -= 1;
  const prefix = text.slice(start, position);
  return /^[ \t]*$/.test(prefix) ? prefix : null;
}

/** The indentation of the line that holds `position`. */
function lineIndent(text: string, position: number): string {
  let start = position;
  while (start > 0 && text[start - 1] !== "\n") start -= 1;
  return /^[ \t]*/.exec(text.slice(start))![0];
}

function render(value: NativeEntryValue, indent: string, style: TextStyle): string {
  if (!style.multiline) return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const inner = indent + style.unit;
    return `[${style.newline}${value.map(child => inner + render(child, inner, style)).join(`,${style.newline}`)}${style.newline}${indent}]`;
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) return "{}";
    const inner = indent + style.unit;
    return `{${style.newline}${keys.map(key => `${inner}${JSON.stringify(key)}: ${render(value[key]!, inner, style)}`).join(`,${style.newline}`)}${style.newline}${indent}}`;
  }
  return JSON.stringify(value);
}

/** Put one item at the end of an object or an array. `item(indent)` gives the item text for its indentation. */
function insertAtEnd(text: string, container: Extract<JsonNode, { kind: "object" | "array" }>, style: TextStyle, item: (indent: string) => string): string {
  const children = container.kind === "object"
    ? container.members.map(member => ({ start: member.keyStart, end: member.value.end }))
    : container.elements.map(element => ({ start: element.start, end: element.end }));
  const closeIndent = lineIndent(text, container.start);
  if (children.length === 0) {
    // The white space of an empty container always stays, exactly, after the new item. A later removal gives it
    // back as the text between the item and the closing bracket. Only a container with no white space gets a
    // line break before its closing bracket.
    const space = text.slice(container.start + 1, container.end - 1);
    const inner = closeIndent + style.unit;
    const body = !style.multiline
      ? `${item("")}${space}`
      : `${style.newline}${inner}${item(inner)}${space === "" ? `${style.newline}${closeIndent}` : space}`;
    return text.slice(0, container.start + 1) + body + text.slice(container.end - 1);
  }
  const last = children[children.length - 1]!;
  const lastIndent = indentAt(text, last.start);
  const separator = lastIndent === null ? " " : `${style.newline}${lastIndent}`;
  return `${text.slice(0, last.end)},${separator}${item(lastIndent ?? closeIndent + style.unit)}${text.slice(last.end)}`;
}

/** For the last child of a container: keep the white space that stands after the child. */
const KEEP_SUFFIX = Symbol("keep-suffix");
type EmptyInner = string | typeof KEEP_SUFFIX;
/**
 * What can stay between the brackets of a container that a removal left empty: nothing, or the text that stood
 * after the item. The second one is the white space that the container had before the install.
 */
const EMPTY_INNERS: readonly EmptyInner[] = ["", KEEP_SUFFIX];

type Container = Extract<JsonNode, { kind: "object" | "array" }>;

/**
 * Take one child out of an object or an array, with the comma that joins it. `emptyInner` is the text that stays
 * between the brackets when the container has no child after it.
 */
function removeChild(text: string, container: Container, position: number, emptyInner: EmptyInner): string {
  const children = container.kind === "object"
    ? container.members.map(member => ({ start: member.keyStart, end: member.value.end }))
    : container.elements.map(element => ({ start: element.start, end: element.end }));
  const child = children[position]!;
  if (children.length === 1) {
    const inner = emptyInner === KEEP_SUFFIX ? text.slice(child.end, container.end - 1) : emptyInner;
    return text.slice(0, container.start + 1) + inner + text.slice(container.end - 1);
  }
  if (position > 0) return text.slice(0, children[position - 1]!.end) + text.slice(child.end);
  return text.slice(0, child.start) + text.slice(children[1]!.start);
}

/** The container at a path of keys below the root object. */
function locate(text: string, keys: readonly string[]): Container {
  let node = parseSpans(text);
  for (const key of keys) {
    if (node.kind !== "object") throw new Error("The native JSON file changed its shape.");
    const member = node.members.find(candidate => candidate.key === key);
    if (!member) throw new Error("The native JSON file changed its shape.");
    node = member.value;
  }
  if (node.kind === "scalar") throw new Error("The native JSON file changed its shape.");
  return node;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** True for a hook group with a handler that Make Docs wrote. */
function isMakeDocsHookGroup(value: unknown): boolean {
  return isRecord(value) && Array.isArray(value.hooks) && value.hooks.some(handler =>
    isRecord(handler) && typeof handler.command === "string" && handler.command.includes(HOOK_COMMAND_MARKER));
}

function hooksObject(root: unknown): Record<string, unknown> | null {
  if (!isRecord(root)) throw new Error("The native JSON root is not an object.");
  if (root.hooks === undefined) return null;
  if (!isRecord(root.hooks)) throw new Error("The native hooks value is not an object.");
  for (const [event, groups] of Object.entries(root.hooks)) {
    if (!Array.isArray(groups)) throw new Error(`The native hooks value for ${event} is not an array.`);
  }
  return root.hooks;
}

/**
 * The Make Docs hook groups of the file, as one entry value: one key for each native event that holds such a
 * group. The value of a key is the group, or an array of the groups when the event holds more than one. Null when
 * the file holds no Make Docs hook group.
 */
export function inspectHookEntry(content: string | null): NativeEntryValue | null {
  if (content === null) return null;
  assertDepth(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new Error(`The native JSON file is malformed: ${error instanceof Error ? error.message : String(error)}`);
  }
  const hooks = hooksObject(parsed);
  if (hooks === null) return null;
  // The events stand in a fixed order, by name, and not in the order of the file. So the value does not change
  // when the person or the agent tool moves an event in the file.
  const found: Record<string, NativeEntryValue> = {};
  for (const [event, groups] of Object.entries(hooks).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))) {
    const own = (groups as unknown[]).filter(isMakeDocsHookGroup) as NativeEntryValue[];
    if (own.length === 1) found[event] = own[0]!;
    else if (own.length > 1) found[event] = own;
  }
  return Object.keys(found).length > 0 ? found : null;
}

function requireEntryValue(value: NativeEntryValue): Record<string, NativeEntryValue> {
  if (!isRecord(value) || Object.keys(value).length === 0 || Object.values(value).some(group => !isMakeDocsHookGroup(group))) {
    throw new Error("The reviewed Make Docs hook entry is malformed.");
  }
  return value as Record<string, NativeEntryValue>;
}

/** The place of the first Make Docs hook group of one event, or -1. */
function groupPosition(text: string, event: string): number {
  const hooks = hooksObject(JSON.parse(text));
  const groups = hooks?.[event];
  return Array.isArray(groups) ? groups.findIndex(isMakeDocsHookGroup) : -1;
}

/** The events that hold a Make Docs hook group, in the order of the file. */
function eventsWithGroups(text: string): string[] {
  const hooks = hooksObject(JSON.parse(text));
  return hooks === null ? [] : Object.keys(hooks).filter(event => (hooks[event] as unknown[]).some(isMakeDocsHookGroup));
}

/**
 * Take each Make Docs hook group out of the text. Each array stays, also an empty one. A list that is empty after
 * the removal keeps the white space that stood after the group, so no space of the person is lost. Nothing says
 * here whether that white space is of the person or of the install.
 */
function removeGroups(text: string): string {
  for (const event of eventsWithGroups(text)) {
    for (let position = groupPosition(text, event); position >= 0; position = groupPosition(text, event)) {
      text = removeChild(text, locate(text, ["hooks", event]), position, KEEP_SUFFIX);
    }
  }
  return text;
}

/** The place of each Make Docs hook group of one event. */
function groupPositions(text: string, event: string): number[] {
  const hooks = hooksObject(JSON.parse(text));
  const groups = hooks?.[event];
  return Array.isArray(groups) ? groups.flatMap((group, position) => (isMakeDocsHookGroup(group) ? [position] : [])) : [];
}

/**
 * Write the reviewed hook entry into the file text. The result holds exactly the reviewed groups. Each other byte
 * stays.
 *
 * A Make Docs hook group that the file holds for an event of the entry is replaced in its place. So a repair
 * changes only the bytes of the group, and the file after a repair is the file that a first install of the new
 * entry gives. A removal can then lead back to the file from before the first install. A Make Docs hook group
 * that the entry does not replace is taken out: a second group of an event, and a group of another event.
 */
export function applyHookEntry(content: string | null, value: NativeEntryValue): string {
  const entry = requireEntryValue(value);
  if (content === null) {
    const style: TextStyle = { newline: "\n", unit: "  ", multiline: true };
    const hooks: Record<string, NativeEntryValue> = {};
    for (const [event, group] of Object.entries(entry)) hooks[event] = [group];
    return `${render({ hooks }, "", style)}\n`;
  }
  let text = content;
  for (const event of eventsWithGroups(text)) {
    const keep = Object.hasOwn(entry, event) ? 1 : 0;
    for (let positions = groupPositions(text, event); positions.length > keep; positions = groupPositions(text, event)) {
      text = removeChild(text, locate(text, ["hooks", event]), positions[positions.length - 1]!, KEEP_SUFFIX);
    }
  }
  for (const [event, group] of Object.entries(entry)) {
    const root = parseSpans(text);
    if (root.kind !== "object") throw new Error("The native JSON root is not an object.");
    hooksObject(JSON.parse(text));
    const style = styleOf(text, root);
    const hooksMember = root.members.find(member => member.key === "hooks");
    if (!hooksMember) {
      text = insertAtEnd(text, root, style, indent => `"hooks": ${render({ [event]: [group] }, indent, style)}`);
      continue;
    }
    const hooksNode = hooksMember.value as Extract<JsonNode, { kind: "object" }>;
    const eventMember = hooksNode.members.find(member => member.key === event);
    if (!eventMember) {
      text = insertAtEnd(text, hooksNode, style, indent => `${JSON.stringify(event)}: ${render([group], indent, style)}`);
      continue;
    }
    const array = eventMember.value as Extract<JsonNode, { kind: "array" }>;
    const position = groupPosition(text, event);
    if (position >= 0) {
      // The same indentation that the install gave the group: the one of its own line, or the one of an item of its list.
      const node = array.elements[position]!;
      const indent = indentAt(text, node.start) ?? lineIndent(text, array.start) + style.unit;
      text = text.slice(0, node.start) + render(group, indent, style) + text.slice(node.end);
      continue;
    }
    text = insertAtEnd(text, array, style, indent => render(group, indent, style));
  }
  return text;
}

/**
 * Take the Make Docs hook entry out of the file text. The result is null when the file must go.
 *
 * Setup can make an event list, the `hooks` object, and the file. The text after the removal cannot say which of
 * them the person had before. So this function builds each sound result, and `target` chooses:
 *
 * - `target` is a fingerprint. In a removal plan it is the fingerprint of the file before setup, from the receipt.
 *   The result whose SHA-256 is `target` is the answer, so a file that did not change after setup comes back byte
 *   for byte, with each empty list, each empty object, and each space that it had.
 * - `target` is null: no file was there before setup. So setup made the file, the `hooks` object, and the event
 *   lists of its groups. The result takes out each of them that the removal left empty, and the file when nothing
 *   else is in it.
 * - No result matches, or no `target` is given: the person changed the file after setup, and nothing says which
 *   list or object the person made. The result takes out only the Make Docs hook groups. Each list and each
 *   object stays, also an empty one, with the white space that stood after the group. An empty list is valid for
 *   each proven agent tool, and it runs nothing.
 */
export function removeHookEntry(content: string | null, target: string | null | undefined): string | null {
  if (content === null) return null;
  const events = eventsWithGroups(content);
  if (events.length === 0) return content;
  // Each sound result. `standard` marks the one that takes out each container that the removal left empty.
  const results = new Map<string, boolean>();
  let rootCanBeEmpty = false;
  const keep = (text: string, standard: boolean) => results.set(text, (results.get(text) ?? false) || standard);

  const afterEvents = (text: string, standard: boolean): void => {
    const root = locate(text, []) as Extract<JsonNode, { kind: "object" }>;
    const position = root.members.findIndex(member => member.key === "hooks");
    const hooks = root.members[position]!.value;
    if (hooks.kind !== "object" || hooks.members.length > 0) { keep(text, standard); return; }
    // The `hooks` object is empty now. It stays, or it goes.
    keep(text, false);
    if (root.members.length > 1) { keep(removeChild(text, root, position, ""), standard); return; }
    rootCanBeEmpty = true;
    EMPTY_INNERS.forEach((inner, index) => keep(removeChild(text, root, position, inner), standard && index === 0));
  };

  const walk = (text: string, remaining: readonly string[], standard: boolean): void => {
    if (remaining.length === 0) { afterEvents(text, standard); return; }
    const [event, ...rest] = remaining as [string, ...string[]];
    const position = groupPosition(text, event);
    if (position < 0) { walk(text, rest, standard); return; }
    const array = locate(text, ["hooks", event]) as Extract<JsonNode, { kind: "array" }>;
    if (array.elements.length > 1) { walk(removeChild(text, array, position, ""), remaining, standard); return; }
    // The array is empty after this group. It stays, with one of the white space forms, or its event goes.
    for (const inner of EMPTY_INNERS) walk(removeChild(text, array, position, inner), rest, false);
    const emptied = removeChild(text, array, position, "");
    const hooks = locate(emptied, ["hooks"]) as Extract<JsonNode, { kind: "object" }>;
    const member = hooks.members.findIndex(candidate => candidate.key === event);
    if (hooks.members.length > 1) { walk(removeChild(emptied, hooks, member, ""), rest, standard); return; }
    EMPTY_INNERS.forEach((inner, index) => walk(removeChild(emptied, hooks, member, inner), rest, standard && index === 0));
  };
  walk(content, events, true);

  if (target === null) {
    if (rootCanBeEmpty) return null;
    return [...results].find(([, standard]) => standard)?.[0] ?? removeGroups(content);
  }
  if (target !== undefined) {
    for (const text of results.keys()) if (sha256(text) === target) return text;
  }
  return removeGroups(content);
}
