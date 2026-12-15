import published from "./published-texts.json";

/**
 * The managed texts that earlier published versions shipped (PRD 18 R-UPGRADE-CLASS-15).
 *
 * `published-texts.json` holds one hash for each text: the managed block of a router file, or
 * the whole file for every other path. `scripts/published-texts.ts` makes it from the published
 * packages. Run that script after each publication. Its `--check` option stops when a published
 * version is missing. The running version is not in the list until it is public, because it
 * knows its own texts from its template.
 */
const TEXTS = published.texts as Record<string, Record<string, string>>;

/** The first published version that shipped this text at this project path, or null. */
export function publishedTextVersion(relativePath: string, hash: string): string | null {
  return Object.hasOwn(TEXTS, relativePath) ? TEXTS[relativePath]![hash] ?? null : null;
}
