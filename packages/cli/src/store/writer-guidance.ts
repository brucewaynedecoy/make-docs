import { platform } from "../platform";

/** A name in a lock is a clue for the owner, never authority to take over a writer. */
export function unverifiedWriterAction(hostname: string): string {
  const keep = "Keep the lock and the saved changes.";
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,252}$/.test(hostname) || hostname === platform.hostname) {
    return `${keep} Have the owner check the process on the original computer. If Make Docs still cannot verify it, contact the maintainer with this report.`;
  }
  return `${keep} Check the original computer (recorded name: ${hostname}). If setup is running, let it finish there. If that computer was renamed after setup stopped, have its owner restore its previous hostname on that computer only. Then run \`make-docs project state status\` in the affected project there and follow its instructions. If you cannot verify the original computer, contact the maintainer with this report.`;
}
