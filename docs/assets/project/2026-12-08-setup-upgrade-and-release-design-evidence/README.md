# Setup, Upgrade, and Release Design Evidence

This folder keeps the redacted source facts behind three designs from 2026-12-08. The original research files lived in temporary folders that will be deleted. These records let later stages work without them.

This folder is non-authoritative project material. The designs are the authority for decisions. The Store is the authority for installation state.

| Record | Design | Stage 1 item |
| --- | --- | --- |
| [MD-1/2 native entry and key evidence](md1-md2-native-entry-and-key-evidence.md) | [MCP Entry Ownership and Key Lifecycle](../../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) | MD-1, MD-2 |
| [MD-7 upgrade evidence](md7-upgrade-evidence.md) | [Upgrade Compatibility Classification](../../../designs/2026-12-08-upgrade-compatibility-classification.md) | MD-7 |
| [MD-7 reported ownership evidence](md7-reported-ownership-evidence.md) | [Upgrade Compatibility Classification](../../../designs/2026-12-08-upgrade-compatibility-classification.md) | MD-7 (reported ownership case, added after plan review 3) |
| [MD-6 release guard evidence](md6-release-guard-evidence.md) | [Release Digest and Version Guards](../../../designs/2026-12-08-release-digest-and-version-guards.md) | MD-6 |
| [Review 1 resolution map](review-1-resolution-map.md) | All three | Formal design review 1, findings F1 to F4 and notes; review 2, remaining F1 part |

## Status words

- **Reproduced**: a research pass ran it in an isolated fixture and saved output. This author read that saved output.
- **Reported**: a research or review file says it happened. This author did not read the raw output.
- **Source**: confirmed by reading repository source or workflow files at base commit `4aabf926`.
- **Future test**: required after implementation. Not run.

## What was copied and what was not

- Copied: short output messages, case names, status values, booleans, file lists, and plain-language findings.
- Not copied: keys, connection IDs, key hashes, file hashes, fixture home folders, package tarballs, Store files, `node_modules`, or full JSON dumps.
- Temporary paths appear only as sanitized placeholders such as `<temp-dir>/md-pass3-…/report.md` and `<session-scratch>/…`.

## Approval context

- Owner approved the revised Stage 1 scope on 2026-12-08 and approved formal design documents. Code, tests, and regression changes wait for a second owner gate.
- Stage 1 proposal (attempt 3) and its final independent review: `<session-scratch>/stage1-proposal-md1-md8/proposal.md`, `<temp-dir>/stage1-proposal-review3-sol.md`. Review result: ready, no remaining material objection.
- Another design agent owns the factory, evidence-history, authority, and modes designs (MD-3, MD-4, MD-5, MD-8). This folder does not cover them.
- Formal design review 1 (2026-12-08, `<temp-dir>/make-docs-design-review1-sol/review.md`) found the three designs not ready for planning. Its findings and their resolution are in the [review 1 resolution map](review-1-resolution-map.md). Source facts added for that correction are marked "Added for review 1" in the MD-1/2 and MD-7 records.

## Known format note

The three designs use a relative `next_prompt` path in front matter and a relative `Next Prompt` link in the body, as the local design contract requires. The shipped design template writes a `make-docs://` URI in front matter instead. Review 1 accepted the relative form. This folder records the difference only; no shipped template change is part of this work.
