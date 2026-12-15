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
  return `Go to the project folder and run \`${command}\` there ${purpose}${purpose.endsWith("\n") ? "" : " "}Project folder: ${targetRoot}`;
}

/** The same form for the folder of an npm install that needs admin rights. The command takes the current folder (`--prefix .`). */
export function npmFolderNextAction(command: string, purpose: string, folder: string): string {
  return `In a terminal with admin rights, go to the npm folder and run \`${command}\` there ${purpose} Npm folder: ${folder}`;
}

/**
 * Joins next actions into one text. A part that ends with a project folder path ends its line, so the path never
 * runs into the next sentence. Every other part joins with one space, as before.
 */
export function joinNextActions(parts: readonly string[]): string {
  return parts.reduce((text, part) => text === "" ? part : `${text}${/[ \n](?:Project|Npm) folder: [^\n]*$/.test(text) ? "\n" : " "}${part}`, "");
}

/**
 * A value that every shell reads as one plain word, with no quoting: POSIX shells, zsh, PowerShell, and Command
 * Prompt. A `-` at the start makes the value a flag. zsh expands a word that starts with `=` to a command path, and
 * PowerShell expands a word that starts with `@`.
 */
export function isPlainCommandWord(value: string): boolean {
  return /^[A-Za-z0-9_./:+][A-Za-z0-9_./:@+=-]*$/.test(value);
}

/**
 * A relative file path as one word of a printed command, or `null` when no plain word gives it. A path that starts
 * with `-` gets `./` in front, so the parser does not read it as a flag.
 */
export function commandPathWord(value: string): string | null {
  const word = dotted(value);
  return isPlainCommandWord(word) ? word : null;
}

function dotted(value: string): string {
  return value.startsWith("-") ? `./${value}` : value;
}

/**
 * The values of one flag that takes a relative file path (`--exclude`, `--map`). Each value that is a plain word in
 * every shell stays in the command. For the others the command shows the placeholder once, and the note gives each
 * value on its own line, so a comma or a space in a value never runs into the next value.
 */
export function commandPathValues(flag: string, placeholder: string, values: readonly string[]): { args: string; note: string } {
  const words = values.map(commandPathWord).filter((word): word is string => word !== null);
  const unsafe = values.filter(value => commandPathWord(value) === null).map(dotted);
  const args = words.map(word => ` ${flag} ${word}`).join("");
  if (unsafe.length === 0) return { args, note: "" };
  return {
    args: `${args} ${flag} ${placeholder}`,
    note: ` Give \`${flag} ${placeholder}\` once for each of these values. Each line is one value:\n${unsafe.map(value => `  ${value}\n`).join("")}`,
  };
}
