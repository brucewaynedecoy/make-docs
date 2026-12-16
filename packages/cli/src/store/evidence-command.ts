import { isPlainCommandWord } from "../project-folder-next-action";

export type EvidenceFlag = [name: string, value?: string];

/** Keep each argument in place, including repeated flags. Notes are text, never shell syntax. */
export function evidenceCommand(action: "checkpoint" | "record", target: string, flags: readonly EvidenceFlag[]): string {
  const notes: string[] = [];
  const supplied = new Set([target, ...flags.map(([, value]) => value)]);
  let next = 1;
  function word(value: string): string {
    if (isPlainCommandWord(value)) return value;
    while (supplied.has(`VALUE_${next}`)) next++;
    const placeholder = `VALUE_${next++}`;
    notes.push(`Replace ${placeholder} with this value as one argument, using your shell's quoting rules:\n${value}`);
    return placeholder;
  }

  const words = ["make-docs", "work", "evidence", action, word(target)];
  for (const [name, value] of flags) {
    words.push(`--${name}`);
    if (value === undefined) continue;
    if (name === "findings-json" || name === "payload-json") {
      const filename = name === "findings-json" ? "findings.json" : "payload.json";
      words.push(filename);
      notes.push(`Before running the command, save this JSON as ${filename} in the folder where you run it. If that name is in use, choose another name for the file and change it in the command:\n${value}`);
    } else {
      words.push(word(value));
    }
  }
  return [words.join(" "), ...notes].join("\n");
}
