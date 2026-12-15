/**
 * A next action that names a command to run in the project folder (issue #88).
 *
 * The folder path is never part of the command. A path can hold spaces, quotes, `$(...)`, backticks, or the
 * backslashes of a Windows path, and no one quoting is safe in every shell. JSON quotes are not shell quotes, and
 * the single quotes of a POSIX shell do not work in Windows Command Prompt. So the text tells the person to run the
 * command in the folder, and it gives the path after the command, as text. Every command that this text names
 * takes the current folder as its target when it has no `--target` or `--target-root` flag.
 * This is the form of `absentStoreNextAction` in `store/installation-state.ts`.
 *
 * This module imports nothing, so every layer can use it.
 */
export function projectFolderNextAction(command: string, purpose: string, targetRoot: string): string {
  return `Go to the project folder and run \`${command}\` there ${purpose} Project folder: ${targetRoot}`;
}

/**
 * Joins next actions into one text. A part that ends with a project folder path ends its line, so the path never
 * runs into the next sentence. Every other part joins with one space, as before.
 */
export function joinNextActions(parts: readonly string[]): string {
  return parts.reduce((text, part) => text === "" ? part : `${text}${/ Project folder: [^\n]*$/.test(text) ? "\n" : " "}${part}`, "");
}

/** A value that every shell reads as one plain word, with no quoting: POSIX shells, PowerShell, and Command Prompt. */
export function isPlainCommandWord(value: string): boolean {
  return /^[A-Za-z0-9_./:@+=-]+$/.test(value) && !value.startsWith("-");
}

/**
 * The values of one flag that takes a relative file path (`--exclude`, `--map`, `--conflict-resolution`, or a
 * positional path). A value that is a plain word in every shell stays in the command. When one value is not, the
 * command shows the placeholder once, and the note gives the values as text, to put after the command text.
 */
export function commandPathValues(flag: string, placeholder: string, values: readonly string[]): { args: string; note: string } {
  if (values.length === 0) return { args: "", note: "" };
  if (values.every(isPlainCommandWord)) return { args: values.map(value => ` ${flag} ${value}`).join(""), note: "" };
  return {
    args: ` ${flag} ${placeholder}`,
    note: ` Give \`${flag} ${placeholder}\` once for each of these values: ${values.join(", ")}.`,
  };
}
