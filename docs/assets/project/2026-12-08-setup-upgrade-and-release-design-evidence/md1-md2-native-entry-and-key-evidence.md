---
title: "MD-1/2 Native Entry and Key Evidence"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# MD-1/2 Native Entry and Key Evidence

Evidence for [MCP Entry Ownership and Key Lifecycle](../../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md). Status words are defined in the [folder index](README.md).

## Sources

| Source | Kind | Read by this author |
| --- | --- | --- |
| `<temp-dir>/md-pass3-h139ajyv/report.md` | Research pass 3 report | Yes, in full. |
| `<temp-dir>/md-pass3-h139ajyv/summary.json` | Case summary | Yes. Read with IDs and hashes masked. |
| `<temp-dir>/md-pass3-h139ajyv/register.out`, `outer-repeat.out`, `outer-adopt.out` | Saved CLI output | Yes. Only messages and states copied. |
| `<session-scratch>/md1-md2-review-pass2-opus.md` | Review pass 2 (final) | Yes, in full. |
| `<session-scratch>/md1-md2-review-pass1-opus.md`, earlier pass 2 fixture folder | Earlier review and fixtures | No. Cited through review pass 2. |
| Repository source at `4aabf926` | Source | Yes, the lines named below. |

Fixtures ran on macOS with isolated `HOME`, `CODEX_HOME`, and `MAKE_DOCS_HOME`. No live Store, live host config, or live MCP client was used.

## Case results

| Case (as named in `summary.json`) | What it is | Result | Status |
| --- | --- | --- | --- |
| `baseline` | Repeat of system setup, shared Store | `unchanged`. Codex and Claude Code `current`. IDs and key hashes kept and valid. Effect "No change is needed." | Reproduced |
| `path-change` | **Symlink** to the same binary. This is the control, not the defect. | `unchanged`. Both `current`. Keys kept and valid. | Reproduced |
| `actual-package-path-change` | Verified identical package copied to a new canonical path. No rotate request. | `configured`. Both `drifted`. Both keys replaced. Old keys invalid, new keys valid. Effect: "Review this key replacement. The old key stops working after the new native entry verifies. Restart the running MCP client to use the new key." | Reproduced |
| `explicit-rotate` | `rotateMcp` requested | `configured`. Both `pending`. Keys replaced. Old invalid, new valid. | Reproduced |
| `explicit-rotate-after-path` | Rotate after the path change | Both `pending`. Keys replaced. | Reproduced |

Key validity was checked with `matchMcpConnection` against the isolated Store, not with a live client. The path-change proof used source-shared setup APIs (`runSystemSetupCommand`, `prepareSystemSetupCommand`) on a copied package that the package's own verifier accepted. It was not a public reinstall to a new prefix. The copied-package harness needed three runs because of fixture link errors; no product failure was inferred from them.

## Separate checkout flow

| Step | Saved output | Status |
| --- | --- | --- |
| Checkout preview, then apply with the separate review digest | `status: registered`, `effect: new-checkout-binding`, `projectFilesChanged: false`. Next action: "Run setup for this target to review its own installation state." | Reproduced |
| Normal setup right after registration | `blocked`, checkout status `portable-unregistered`. `checkoutMove.nextAction`: "Run make-docs setup --adopt to complete this checkout." Top-level `nextAction`: "Run `make-docs setup --adopt --yes` to register this checkout, or run interactive `make-docs setup` to choose a path." | Reproduced |
| `setup --adopt` after registration | `complete`. Codex and Claude Code `current`, `mutationState: none`. Store `supported-current`, no change. Project `ready`; every router action `noop`. | Reproduced |
| Native files across registration and blocked setup | SHA-256 and nanosecond file times unchanged (before and after snapshots). | Reproduced |
| Native files right after adopt | No snapshot taken. "No native byte change after adopt" is inferred from `mutationState: none` and the next baseline. | Not measured |
| `--adopt` before registration | "This Store already has this project ID. Review checkout move or separate checkout registration before setup." | Reported (review pass 2, from pass 2 fixtures) |
| `--adopt` on an already bound checkout | "This checkout cannot be adopted yet. This checkout is already bound. Continue setup." | Reported (same) |

## Codex entry ownership facts

| Fact | Status |
| --- | --- |
| Codex 0.172 `mcp add` of an unrelated server drops the Make Docs BEGIN marker and moves END. | Reported (earlier research pass, accepted by review pass 2 item C9). Not rerun in pass 3. |
| An alternate Store makes both providers `pending`, leaves native bytes and times unchanged, and its next action offers a one-time manual entry, also when the table already exists. | Reported (review pass 2 item C8). |
| Codex entry is rendered as a marked block holding `command`, `args`, and env ID and key (`desiredEntry`, case `codex-mcp-toml`, `packages/cli/src/harness-access/native.ts`). | Source |
| Inspection finds the block by markers (`locateCodexMcpBlock`). Without markers but with `[mcp_servers.make_docs]`, it throws "A user-owned Codex MCP entry already uses mcp_servers.make_docs." | Source |
| Entry fingerprint is SHA-256 of canonical JSON of the raw block string (`fingerprintEntry`, `packages/cli/src/harness-access/contract.ts`). Any byte change is drift. | Source |
| Apply replaces the marked span, or appends the block (`applyEntry`, case `codex-mcp-toml`). | Source |
| Plan and apply use a file-fingerprint compare-and-swap (`applyHarnessAccessPlan`). | Source |
| A new connection is minted when `rotateMcp` is set or any adapter change is planned (`buildAdapterPlans`, `packages/cli/src/setup-system.ts`). | Source |
| The manual offer is eligible for any blocked MCP plan (`manualMcpEligible`). | Source |
| `matchMcpConnection` returns a match for any record owner (`packages/cli/src/mcp-connection.ts`). | Source |
| The final Codex TOML in the fixture parsed with Python `tomllib`. | Reported (pass 3 report) |
| A harness receipt is JSON in the Store (`HarnessAccessReceipt`, `schemaVersion` 1 or 2) with `harnessId`, `connectionMethod`, `scope`, `verifiedAt`, `result`, and `entries`. Each entry has `path`, `entryId`, `entryFingerprint`, and `value` (`NativeEntryValue`, a string or an object). Validators accept only `schemaVersion` 1 or 2 (`packages/cli/src/harness-access/native.ts`, `packages/cli/src/store/harness-integration-receipts.ts`). Added for review 1 F1. | Source |
| A legacy Codex receipt entry `value` is the marked block string that `desiredEntry` case `codex-mcp-toml` renders (`receiptEntriesFromPlan` records the plan's `afterEntryValue`). Corrected for review 2: the **durable** copy is redacted (next rows), so only `command`, `args`, the connection ID, and the markers can be parsed from it. The key cannot. | Source |
| `recordHarnessIntegrationReceipt` calls `redactHarnessIntegrationReceipt` before it writes the project receipt rows or the machine `tool_operations` rows. For an MCP receipt it passes `value` and `beforeValue` through `redactMcpNativeValue`. `entryFingerprint` and `beforeEntryFingerprint` are not changed, so they are fingerprints of the original values with the real key (`packages/cli/src/store/harness-integration-receipts.ts`). Added for review 2. | Source |
| `redactMcpNativeValue` replaces, in a string, the quoted value on the first line that starts with `MAKE_DOCS_MCP_CONNECTION_KEY =` with `"<redacted-mcp-connection-key>"`. In an object it replaces any property named `MAKE_DOCS_MCP_CONNECTION_KEY`. Nothing else changes (`packages/cli/src/mcp-connection.ts`). Added for review 2. | Source |
| `validateReceiptIdentity` skips the fingerprint self-check only for an MCP entry whose value carries the sentinel (`isRedactedMcpNativeValue`). All other identity checks still run (`packages/cli/src/harness-access/native.ts`). Added for review 2. | Source |
| `planHarnessAccess` compares the fingerprint of the current entry, read from the file with its real key, with the stored `entryFingerprint`. No secret is read from the receipt (`native.ts`). Added for review 2. | Source |
| The renderer writes `command` and every env value with `tomlString`, which is `JSON.stringify`. A connection key is 32 random bytes as base64url, so its JSON string has no escapes (`native.ts`, `createMcpConnection` in `mcp-connection.ts`). So putting `JSON.stringify(key)` in place of the sentinel gives the original block exactly. Added for review 2. | Source |
| After a verified apply, `persistReviewedHarnessIntent` saves the harness `mcpConnection` record (`id`, `keySha256`, `owner`, `active`, `method`) in the Store's global config from the verified native entry (`packages/cli/src/setup-system.ts`, `packages/cli/src/store/global-config.ts`). `createMcpConnection` gives each new key a new random ID. With `persistIntent: false`, or a stop between the receipt write and the intent write, the record can stay on an older ID. Added for review 2. | Source (order not proved by a run; design case R34) |
| Before commit `39b12140` (W26 R0 P2) the Codex block held a caller identity env line and no connection ID or key. The key line and the receipt redaction arrived in that same commit. Adapter version stayed 1. Added for review 2. | Source (git history) |

## Not covered

- A live MCP client after a kept-key path change.
- A public npm reinstall to a new prefix.
- GitHub Copilot.
- Windows and Linux.
- Any fix. All R-cases in the design are future tests.
- A real Store that holds a legacy Codex receipt. The review 2 facts are source reads. No receipt row was read and no fixture ran.
- How many live Stores still hold a caller identity block from before `39b12140`.
