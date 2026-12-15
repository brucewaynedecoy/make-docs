import { isCancel } from "@clack/prompts";

/**
 * Ctrl+C at a question of `make-docs setup` (W38 R0 P4; PRD 07 R-SETUP-CLI-47).
 *
 * Ctrl+C is never an answer. Each question of setup gives its result to {@link stopOnCancel}, which
 * ends the whole run, so no later question can follow. Before a question, setup can already have
 * done approved work, such as a Store change. Each such step calls {@link noteSetupChange}, and the
 * text of the stop then names that work.
 */
export type SetupScope = "computer" | "store" | "project";

class SetupStopped extends Error {}

/** One setup run in this process. Setup calls itself again after a recovery, and the notes stay. */
let notes: Record<SetupScope, string[]> | null = null;

export function setupRunIsActive(): boolean {
  return notes !== null;
}

/** Names work that this run did before a later question. */
export function noteSetupChange(scope: SetupScope, text: string): void {
  if (notes && !notes[scope].includes(text)) notes[scope].push(text);
}

/** Ends setup when the person pressed Ctrl+C or Escape. Outside a setup run, the caller keeps its own rule. */
export function stopOnCancel(answer: unknown): void {
  if (notes && isCancel(answer)) throw new SetupStopped("Setup stopped.");
}

/** Runs setup. `next` is the command that starts it again. */
export async function runWithSetupStop(run: () => Promise<void>, options: { write: (text: string) => void; next: string }): Promise<void> {
  if (notes) return run();
  notes = { computer: [], store: [], project: [] };
  try {
    await run();
  } catch (error) {
    if (!(error instanceof SetupStopped)) throw error;
    options.write(renderStop(notes, options.next));
  } finally {
    notes = null;
  }
}

function renderStop(done: Record<SetupScope, string[]>, next: string): string {
  const line = (label: string, scope: SetupScope): string => `- ${label}: ${done[scope].length > 0 ? `work was done before you stopped. ${done[scope].join(" ")}` : "no change."}`;
  return [
    "",
    "Setup stopped. No later step ran.",
    line("This computer", "computer"),
    line("Store", "store"),
    line("This project", "project"),
    `Next: when you want to continue, ${next}`,
    "",
  ].join("\n");
}
