---
title: "Review 1 Resolution Map"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# Review 1 Resolution Map

This record maps each finding of formal design review 1, and the one open part of review 2, to the design sections that resolve it. The review file was `<temp-dir>/make-docs-design-review1-sol/review.md` (verdict: not ready for planning). The designs are the authority. This map is a reading aid for the next review.

## Material findings

| Finding | Design | Resolution | Sections |
| --- | --- | --- | --- |
| F1. Receipt identity and current-value equality were conflated, so invalid-key repair and changed-command classes could not be reached. | [MCP Entry Ownership and Key Lifecycle](../../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) | Three separate checks: receipt identity bound to Store, harness, method, scope, path, entry, and receipt format, with a self-check and no use of current values; per-field integrity of current against recorded values; per-field permission for launch fields and for ID and key. Current, recorded, and desired values stay distinct. An invalid key rotates under receipt identity only when the launch is writable. A key is never written into a launch the person changed; that case blocks as `launch-changed` and needs the explicit replace input. Legacy receipts give identity by parsing their own recorded block, not by re-rendering current values; an unreadable legacy receipt falls back to Store key match, then `untrusted`. No new approval step for already approved actions. | D2.1, D2.3, D3.3, D4.1, D4.4, D5, D9 (R25 to R31), DL-8 to DL-11 |
| F2. The bootstrap guard refused its own repair command and unrelated Store work. | [Upgrade Compatibility Classification](../../../designs/2026-12-08-upgrade-compatibility-classification.md) | The classifier gates only the operations that run today's router check, plus operations that write managed project assets outside setup. Repair commands (`setup`, `setup reconfigure`, `setup --adopt`) classify in their plan step and plan a scoped repair with conflict policy, compare-and-swap, and validation. Machine-only, Store maintenance and recovery, Store-only work, and other-project operations keep their own guards. A refusal changes nothing. | D3, D3.1, D8 (U17 to U20, U25), DL-6 |
| F3. Hash integrity replaced trusted provenance, and reads bypassed safety refusals. | Upgrade Compatibility Classification | Order: Store guards (access, safety, newer schema) unchanged, then today's trust prerequisites (`managed-block` file record, same `sourceId`, `managed-snapshot`, `verified`, `active`, matching `installedHash`), then path safety by `lstat`, then integrity, then freshness. Matching hashes never make an untrusted record trusted. Read-only commands keep their behavior and guards; any warning obeys the same safe-read rules. Diagnostic surfaces report unsafe paths without reading through them. | D1, D2, D3, D8 (U21 to U23), DL-1, DL-2 |
| F4. New provenance fields had no mapping or migration. | Upgrade Compatibility Classification | New fields dropped. Existing fields are mapped: `installedHash` and `installedDigest` for integrity; `sourceVersion`, `sourceImmutableRef`, and `expectedSourceHash` as the last recorded template version, reported as `recordedSourceVersion`; `lastVerifiedAt` unchanged. Freshness is derived, never stored. The writing runtime is not claimed. Adopted, resource, legacy-mirror, `project-owned`, and older records each have a defined result, with `unknown` where no truthful value exists. No Store or manifest schema change. Any later proven need joins the shared schema version 10 step as a joint item. | D6, D4, D8 (U26), DL-5 |

## Nonblocking notes

| Note | Resolution | Sections |
| --- | --- | --- |
| Codex grammar: validate the whole file first, detect absence over all legal forms, duplicate definitions are malformed, do not claim full writer coverage. | Done. | MCP D3.1, R33, Consequences |
| `--replace-mcp-entry`: inventory existing overwrite and adoption inputs; CLI and MCP parity; enum growth needs consumer checks. | Done. | MCP D4.4, D8, Consequences |
| R3 and R17 must state live-client and public-prefix proof, or narrow the claim. | R32 added for public prefix and a live client; the claim is marked as a design target until R32 passes. R17 keeps healthy worktree reuse with no native byte change. | MCP D9, Consequences |
| MD-7: resolve project and machine method disagreement deterministically; no default enabled harness. | Disagreement gives an interactive recovery and names both values. | MD-7 D5, U24, DL-7 |
| MD-6 G1/G2 lookup: D4 needs the published answer even without a digest change. | Lookup runs when a digest file changes or a release is declared; a needed lookup that fails fails closed. | Release D3, V15, DL-3 |
| MD-6 G3: absent `latest` versus lookup failure; unknown order. | Absent proceeds; failure or a non-stable value stops before staging. | Release D5, V16, DL-6 |
| MD-6: fork heads, untrusted input quoting, rename both sides, label has no authority, no pull-request code with elevated credentials, do not describe checks as enforced merge gates. | Done. | Release D3, D4, V17, V18 |

## Review 2

Formal design review 2 (`<temp-dir>/make-docs-design-review2-sol/review.md`) accepted F2, F3, F4, the Codex parser bounds, MD-6, and the schema integration. It accepted the F1 split of identity, integrity, and write authority. One P1 part of F1 stayed open.

| Finding | Design | Resolution | Sections |
| --- | --- | --- | --- |
| F1 (remaining), P1. The legacy proof assumed a durable receipt kept the original key, so it hashed and self-checked a value the Store does not hold. An ordinary legacy path move with a valid key would lose identity and need a replace input. | [MCP Entry Ownership and Key Lifecycle](../../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) | D5.1 records what the durable writer keeps: markers, `command`, `args`, connection ID, the key line as a sentinel, and the original fingerprint. D5.2 splits the proof into five ordered questions: (1) trusted identity from this Store's receipt by the existing identity checks plus a structure check, with the self-check only where it is computable; (2) recorded launch and ID; (3) current key validity by D2.1 only; (4) in-memory reconstruction with the current key, only when that key is valid and has the recorded ID, never stored; (5) field drift, information only. Write authority stays D3.3 (c). D5.3 shows the ordinary relocation passes with no extra input, and gives one bounded next step for each case without full proof (U1 to U4). The Store `mcpConnection` record links the recorded ID to the historical key hash; it never grants identity or authority. No raw key is stored. | D3.3 (a), D5.1 to D5.4, D9 (R11, R29, R30, R34 to R38), Consequences, DL-10, DL-12 |
| Evidence and map | This record and the MD-1/2 evidence | The MD-1/2 evidence row that said the key can be parsed from the receipt is corrected, and the redaction, fingerprint, renderer, Store link, and history facts are added as source rows. | Evidence rows marked "Added for review 2" |

Schema version 10: this correction does not change the integration below. The legacy proof reads only receipt JSON and the global config `mcpConnection` record, which the migration already keeps. It adds no field and no row. The migration must keep those values byte for byte and must not re-redact, re-fingerprint, or normalize them.

## Integration notes for the factory design reviewer

These notes are for the reviewer of the MD-3, MD-4, MD-5, and MD-8 designs. No factory file was edited.

- MD-1/2, MD-6, and MD-7 add no Store table and no Store SQL schema change. They place nothing in the shared schema version 10 step.
- MD-1/2 keeps the harness receipt record shape. Only the Codex entry `value` becomes an object. If R31 shows an older CLI would overwrite, the plan switches to receipt `schemaVersion` 3. That is a receipt JSON version, not a Store schema version.
- The schema version 10 migration must keep router ownership records and harness receipt JSON readable as they are today. MD-7 depends on their current fields (D6).
- The MD-7 classifier runs after the existing Store guards. An older CLI that opens a schema version 10 Store must keep the newer-schema refusal; MD-7 never turns it into `upgrade-required` or a warning (U23).
- MD-7 does not gate Store-only work or factory operations that write only Store records (D3).
- If MD-7 planning later proves a persisted provenance field is needed, it joins the schema version 10 step as a joint item with MD-3, MD-4, and MD-5.

## Limits

- This correction used only source reads at base `4aabf926` and the existing evidence. No new fixture, runtime probe, or test ran.
- The review 2 correction also used only source reads and `git log` at base `4aabf926`. No Store row was read.
- All R, U, and V cases are future tests.
