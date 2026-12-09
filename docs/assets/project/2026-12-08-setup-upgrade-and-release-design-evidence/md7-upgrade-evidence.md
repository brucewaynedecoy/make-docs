---
title: "MD-7 Upgrade Evidence"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# MD-7 Upgrade Evidence

Evidence for [Upgrade Compatibility Classification](../../../designs/2026-12-08-upgrade-compatibility-classification.md). Status words are defined in the [folder index](README.md).

## Sources

| Source | Kind | Read by this author |
| --- | --- | --- |
| `<temp-dir>/md7-stage1-79ami0id/` | Fixture folder of the real published upgrade | Yes: `init.json`, `runtime-error.txt`, `reconfigure-error.txt`, `reconfigure-explicit.txt`, `ensure-after-reconfigure.txt`, `repeat-after-reconfigure.txt`, `before.json` (file list only), and both `pack.json` files. |
| Published package contents `2.1.0/package/template/` and `2.1.1/package/template/` in that folder | Unpacked published tarballs | Compared with `diff -rq` and read the router diffs. |
| Repository source at `4aabf926` | Source | Yes, lines named below. |

The fixture ran on macOS with an isolated home and Store.

## Sequence

| Step | Result | Status |
| --- | --- | --- |
| Pack both published versions | `@brucewaynedecoy/make-docs` `2.1.0` (153 files) and `2.1.1` (193 files). | Reproduced |
| Set up a new project with 2.1.0, all harness methods `none` | `complete`. Fresh schema-9 Store. 24 router files created. | Reproduced |
| Snapshot before the upgrade (`before.json`) | Hashes of project files, including a user file `user.txt`, config, routers, and backup copies. Hashes are not copied here. | Reproduced |
| Run a project command with 2.1.1 | Refused: "Router evidence changed or is malformed at AGENTS.md. Run setup reconfigure and review the conflict." The fixture's file names (`ensure-old.json`, `ensure-current.json`, both empty) suggest the surface ensure step. The exact command line was not saved. | Reproduced |
| Snapshot right after the refusal | **Not saved.** | Missing |
| `setup reconfigure` with 2.1.1 | Refused: "Codex is included but has no explicit method. Pass the matching method flag, including `none` to disable it." | Reproduced |
| `setup reconfigure` with explicit methods | `complete`. Selections all `none`. Store `supported-current`, no change. Actions: `update` for `AGENTS.md`, `CLAUDE.md`, `docs/work/AGENTS.md`, `docs/work/CLAUDE.md`; `noop` for the other 20 routers. | Reproduced |
| Surface ensure after reconfigure | Created `docs/assets`. Every router "Configured router is valid and unchanged." | Reproduced |
| Repeat ensure | `docs/assets` "already exists". All routers unchanged. | Reproduced |

## Template change between 2.1.0 and 2.1.1

`diff -rq` of the two published templates lists exactly five changed files:

- `AGENTS.md` and `CLAUDE.md`: one added router line about using `make-docs work next` and `make-docs project checkpoint` when the work store is in charge.
- `docs/work/AGENTS.md` and `docs/work/CLAUDE.md`: one changed line with the same rule for the work folder.
- `.make-docs/system/references/work-store.md`: changed.

The four updated routers in the reconfigure step equal the four changed router files. Status: Reproduced.

## Source facts

| Fact | Status |
| --- | --- |
| The router check compares the parsed block body with `getThinRouterManagedBody(relativePath, profile)` of the running package, and throws one message for a malformed block, an edited block, and an older intact block (`packages/cli/src/operations/project/ops.ts`). | Source |
| Before that, it checks that the file record is `managed-block` with the same `sourceId`, that the Store router record is `managed-snapshot`, `verified`, `active`, and that its `installedHash` equals the file record hash. Failure message: "Router ownership is not trusted for <path>. Run setup reconfigure and review the conflict." Then it refuses a missing file or a symlink with "Router evidence is missing or unsafe at <path>." | Source (`ops.ts`, project surface ensure). Added for review 1 F3. |
| The router ownership record already holds `sourcePackage`, `sourceVersion`, `sourceImmutableRef`, `expectedSourceHash`, `installedHash`, `lastVerifiedAt`, `provenanceState`, `lifecycleDisposition`, and `adoptionReceipt` (`ManifestRouterOwnershipEntry`, `packages/cli/src/types.ts`). | Source. Added for review 1 F4. |
| `createRouterOwnershipManifestEntry` (`packages/cli/src/project-projection.ts`) sets `sourceVersion` and `sourceImmutableRef` to the running package on every write of the record, and keeps `lastVerifiedAt` only when package, version, ref, and hashes are unchanged. | Source. Added for review 1 F4. |
| Resource projection records hold `installedDigest`, `lastVerifiedAt`, `ownershipClass`, and `lifecycleDisposition`. New manifests do not write provider version; `providerVersion` exists only as a legacy schema-4 mirror (`ManifestResourceProjectionEntry`). | Source. Added for review 1 F4. |
| Reconfigure requires an explicit method for each included harness (`packages/cli/src/setup-system.ts`). | Source |
| Harness method flags are `--codex-method`, `--claude-code-method`, `--github-copilot-method`. Connection methods are `mcp`, `command-rules`, `permission-rules`, and the selection `none`. | Source |
| `setup reconfigure` accepts `--conflicts keep`. | Source |

## Limits

- No after-refusal snapshot. Do not claim saved proof that the refusal changed nothing.
- Harness `none` only. No proof that a configured harness method or host config survives recovery.
- macOS only. No Windows or Linux run.
- All U-cases in the design are future tests. The design requires the authentic published-package regression after implementation.
