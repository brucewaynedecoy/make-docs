---
title: "MCP Entry Ownership and Key Lifecycle"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 28 owns harness exposure and native entries, PRD 38 owns Store-held connection records and receipts, and PRD 07 owns setup command text. This design changes behavior inside those owners. It adds no new PRD subject."
  coordinate_handoff: "unresolved; planner must resolve before writing. Stage 1 proposal recommends one new Wave for MD-1/2, MD-7, and MD-6 hardening (its Wave A, no Store schema change). W35 R0 is the highest current coordinate."
---

# MCP Entry Ownership and Key Lifecycle

## Purpose

This design fixes two defects and one wording gap in machine setup for MCP harness access. It covers Stage 1 items MD-1 and MD-2, parts A, B, and C.

- Part A: Make Docs decides ownership of the Codex `mcp_servers.make_docs` entry by comment markers and raw bytes. A Codex rewrite drops a marker, and then setup blocks a working entry. Setup also offers a manual entry for an occupied table, which makes a duplicate TOML table.
- Part B: a normal path change rotates the MCP key of every MCP harness, with no rotate request. Running clients stop working. Setup also accepts a key that another harness owns.
- Part C: after a separate checkout is registered, the next-step text sends the person to a step that blocks, and the blocked text names the wrong step.

The design gives exact rules for ownership, key keep or rotate, writes, refusals, migration, and messages, so that a reviewer can check an implementation against it. It authors no code and no tests. Implementation waits for the second owner gate.

## Context

### Accepted scope

The owner approved the revised Stage 1 scope on 2026-12-08. The approved proposal labels each requirement. This design keeps those labels:

- **[P] Product**: public npm product behavior.
- **[C] Configurable**: a user or project choice. None is new in this design.
- **[M] Maintainer**: rules for this repository only.
- **[E] Engagement**: this session's routing. None becomes a product default.
- **[X] Example**: a concrete fixture case. Never a product limit.

Make Docs is a public npm package. The rules apply to every supported installation, harness, and Store. They are not tied to one machine, one Codex version, or one home folder. [X] Codex 0.172 is one regression fixture, not the target.

### What the evidence shows

The [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md1-md2-native-entry-and-key-evidence.md) keeps the redacted facts. In short:

| Fact | Status |
| --- | --- |
| [X] Codex 0.172 `mcp add` of an unrelated server drops the BEGIN marker and moves END. | Proven in an earlier research pass. |
| Ownership uses markers and a SHA-256 of the raw block bytes (`fingerprintEntry` of the string value). Any reformat looks like drift. | Source: `packages/cli/src/harness-access/native.ts` (`locateCodexMcpBlock`, `desiredEntry` case `codex-mcp-toml`), `packages/cli/src/harness-access/contract.ts` (`fingerprintEntry`). |
| When markers are gone but `[mcp_servers.make_docs]` exists, inspection throws "A user-owned Codex MCP entry already uses mcp_servers.make_docs." | Source: `native.ts`, `inspectEntry` case `codex-mcp-toml`. |
| The manual entry offer appears on any blocked MCP plan, also for an occupied table. | Source: `packages/cli/src/setup-system.ts`, `manualMcpEligible`. |
| A real canonical executable path change rotates both the Codex key and the Claude Code key with no rotate request. Old keys stop working. State shows `drifted`. | Proven: fixture case `actual-package-path-change`. |
| A symlink to the same binary is a no-op. | Proven: fixture case labeled `path-change`. It is the control, not the defect. |
| The Store keeps every MCP receipt redacted: the key text becomes a sentinel, and the fingerprint of the original value stays. The connection ID, `command`, and `args` stay. | Source: `packages/cli/src/store/harness-integration-receipts.ts` (`recordHarnessIntegrationReceipt`, `redactHarnessIntegrationReceipt`), `packages/cli/src/mcp-connection.ts` (`redactMcpNativeValue`). |
| Root cause: setup mints a new connection when `rotateMcp` is set or when any adapter change is planned. | Source: `setup-system.ts`, `buildAdapterPlans` (the `existingMcpConnection && (options.rotateMcp \|\| adapterPlan.changes.some(...))` branch). |
| `matchMcpConnection` accepts a key whose record owner is any harness. | Source: `packages/cli/src/mcp-connection.ts`. |
| An alternate Store makes both providers `pending`. Native files do not change. | Proven. This is correct isolation. |
| Checkout registration works. Normal setup right after it blocks. `setup --adopt` then completes and reuses machine integration with no key change. | Proven. No byte snapshot was taken right after adopt. |
| Registration says "Run setup for this target…". Blocked setup says "…to register this checkout". The checkout is already registered. | Proven output and source (`packages/cli/src/cli.ts` blocked path; `packages/cli/src/store/installation-state.ts` registration result). |

### Constraints

- Installation and operation state stays in the Store. No project-local receipt or marker becomes authority.
- Core setup keeps Windows, macOS, and Linux parity (D-041 in `docs/prd/03-open-questions-and-risk-register.md`). This design adds no platform and no harness.
- Claude Code and GitHub Copilot keep their current JSON writers. Claude's whole-file JSON rewrite stays as it is (pre-existing, out of scope). They get only the shared key rule (part B) and the manual-offer gate.
- Commands shown to a person use the way that person runs Make Docs: the installed binary, or the package runner form. Never a maintainer checkout path.

## Human Experience Intent

Impact: `direct`

Affected humans: `user` Persona: a person who runs `make-docs setup` or `make-docs setup system` on their own machine, and a person or agent who uses a supported harness (Codex, Claude Code, GitHub Copilot) through the Make Docs MCP server. `maintainer` Persona: a person who sets up a separate checkout or worktree of their project.

Human goal or effect: keep a working MCP client working through normal setup runs, and get one safe, exact next step when setup cannot change an entry.

Experience promises:

- A normal setup run, including a moved Make Docs path, never makes a working MCP client stop working. The key stays the same unless the person asks to rotate it or the current key cannot work for this Store and this harness.
- When the key does change, setup says why in one plain line before it changes, and says to restart the client.
- When a harness rewrites the Make Docs entry but keeps its meaning, setup says "No change is needed" and writes nothing.
- Setup never deletes or edits a setting it does not own, and never edits a command the person changed, without that person's explicit approval of that one change.
- Every blocked entry names the file, the line when it is known, what is wrong, and one safe next step. Setup never suggests a paste that would make a duplicate table.
- After a separate checkout is registered, the next step shown is the step that completes the install, and it says when machine setup is reused.
- Approvals the person already gave for this run are not asked again for safe follow-on writes (keep-key update, receipt refresh, adopt of an equal entry).

Complexity kept out of the human path:

- Receipt schemas, fingerprints, legacy-renderer comparison, and owned byte spans.
- The difference between Store-match ownership and receipt ownership, except where it changes the next step.
- Raw keys. Every review line shows the key as redacted. Connection IDs appear only in machine output.

Evidence required:

- Automated regression cases R1 to R38 below, on the installed package, with isolated homes and Stores.
- CLI and MCP parity: the same plan, state, reason codes, and next action for each case.
- Human Experience Review of the real setup review text, blocked text, and registration text for each promise.
- The existing D-041 installed-package matrix on Windows, macOS, and Linux, for the shared key rule and the Codex parser.
- [X] The real Codex rewrite fixture as one regression case.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None. The parser reads one small config file per harness per setup run. | None | None |

## Decision

### D1. Two separable fixes [M]

Ship two fixes that can land alone:

1. **Shared key lifecycle** in `packages/cli/src/setup-system.ts` and `packages/cli/src/mcp-connection.ts`. It applies to every MCP harness.
2. **Codex semantic ownership** in `packages/cli/src/harness-access/native.ts`. It applies to `codex-mcp-toml` only.

Part C is a wording change in the registration result and the blocked setup path. The shared manual-offer gate (D6) lands with fix 1, because it lives in the shared plan code.

### D2. Shared key lifecycle [P]

#### D2.1 Key decision

For each harness with method `mcp`, setup computes one key decision before it builds the adapter plan. Inputs: the native connection ID and key read from the native entry (if readable), the current Store's harness intents, the harness ID, the `--rotate-mcp` request, and the ownership result (D3 for Codex, the existing receipt check for JSON harnesses).

A native key is **valid for this Store and harness** only when all of these hold:

- `matchMcpConnection` finds a record in **this** Store.
- The record `owner` equals this harness ID.
- The record is `active` and its method is `mcp`.

Change `matchMcpConnection` to take the expected owner and return no match for any other owner. Keep the timing-safe hash compare.

| Case | Key decision | Reason code | Needs |
| --- | --- | --- | --- |
| No native entry | `mint` | `first-install` | The approved run. |
| Valid for this Store and harness, no rotate request | `keep` | `valid` | The approved run. No extra prompt. |
| Valid, `--rotate-mcp` | `rotate` | `rotate-requested` | The approved run. Its own review line. |
| Receipt identity (D3.3 a), launch fields writable (D3.3 c), key not known to this Store | `rotate` | `not-in-this-store` | Its own review line. |
| Receipt identity, launch fields writable, key belongs to another harness | `rotate` | `other-harness` | Its own review line. |
| Receipt identity, launch fields writable, record inactive | `rotate` | `inactive` | Its own review line. |
| Receipt identity, launch fields writable, ID or key missing or malformed | `rotate` | `unreadable` | Its own review line. |
| Receipt identity, launch fields changed by the person and not equal to desired, key invalid for any reason above | none | `launch-changed` | Blocked as `owned-user-changed`. No key write. Replace only with the explicit replace input of D4.4. |
| No receipt identity, and the key is not valid for this Store and harness | none | `untrusted` | Blocked. Replace only with `--rotate-mcp` and the explicit replace input of D4.4. |

Receipt identity (D3.3 a) is what proves that Make Docs owns the entry slot when the key is invalid. It does not depend on the current field values, so a missing key, another harness's key, or a changed command does not erase it. A key match alone cannot prove ownership when the key is invalid. So an alternate Store never trusts an entry because the entry exists. [X] The alternate Store fixture has no receipt in that Store and becomes `untrusted`, blocked, with no manual offer (R6).

Key rules are scoped exactly:

- **Keep** needs only "valid for this Store and harness". A path change, a reformat, or a changed launch never rotates a valid key.
- **Rotate** happens only for an explicit `--rotate-mcp`, or for one of the four invalid-key reasons above under receipt identity. Each rotation is for one harness. It never rotates another harness's key.
- **Never write a key into a changed launch.** When the person changed `command` or `args` to something other than the desired value, that launch can start another program. Setup does not write a new key into it. The person uses D4.4, which replaces the launch and rotates the key in one reviewed step.

A path change and a rotate request together give one rotation, not two (R5). A key is never copied from one Store to another. A key is never copied from one harness to another.

#### D2.2 Plan state and text

Add plan state `update` to `SystemHarnessState`. It means: Make Docs updates fields of its own entry, and the key stays. `drifted` keeps its meaning: something other than Make Docs changed an owned value. `pending` stays reserved for a key change.

| Situation | State | Review text (key redacted) |
| --- | --- | --- |
| Path change, key kept | `update` | "Make Docs moved to a new path. Setup updates the command in `<file>`. The key stays the same. Restart `<harness>` to use the new path." |
| Rotate requested | `pending` | "You asked for a new key. Setup writes a new key to `<file>`. The old key stops working after the new entry is verified. Restart `<harness>`." |
| Rotate for an invalid key | `pending` | "The current key in `<file>` does not work with this Make Docs Store (`<reason text>`). Setup writes a new key. Restart `<harness>`." |
| Owned, reformatted, same meaning | `current` | "`<harness>` rewrote the Make Docs entry. It still works. No change is needed." |

Reason text: `not-in-this-store` → "it is not known to this Store"; `other-harness` → "it belongs to another tool's entry"; `inactive` → "it was turned off"; `unreadable` → "it is missing or not readable".

Machine output adds, per harness: `keyDecision` (`keep`, `mint`, `rotate`, or `none`), `keyReason` (code above), and `fieldChanges` (a list of `{ field, before, after }` for owned fields, with key values shown as `"<redacted>"`). The setup JSON `schemaVersion` stays 2. The new state value and fields are additive. The plan must check every in-repo consumer of `SystemHarnessState` and the MCP `setup_plan` and `setup_status` output for an exhaustive match, and document the new value in release notes.

#### D2.3 Prompts and authority

- Keep-key update, receipt refresh, and adopt of an equal entry ride the approved run (`--yes`, or one interactive approval). No extra prompt.
- A key rotation and a user-changed-command replace always get their own review line in the plan. A rotation for an invalid key proceeds under the approved run because the current key already cannot work. A user-changed-command replace needs the explicit input of D4.4.
- Identity proof is not permission to overwrite. A valid key or a receipt identity proves only "Make Docs made this entry for this Store and harness." Permission is decided per field by D3.3 (c).
- Key repair never grants command authority. A rotation for an invalid key writes only the ID and key fields. It never changes `command` or `args`, and it never runs when those fields hold a value the person changed (see the `launch-changed` row).
- No new approval step is added for actions the person already approved for this run. `--yes` or the one interactive approval covers keep-key updates, owned launch updates, receipt refresh, equal-value adopt, and invalid-key rotation. Only a replace of a changed or untrusted entry needs the D4.4 input, because no earlier approval covers it.

### D3. Codex semantic ownership [P]

#### D3.1 Parsing

Replace marker-based location with meaning-based location. It finds the Make Docs server by meaning, not by comments. Two steps run in this order:

1. **Whole-file validation.** Parse the full original file with a conforming TOML 1.0 parser. If it is not valid TOML, the result is `malformed`. A second definition of the same table, or a duplicate key, is invalid TOML, so it is `malformed`, not `unsupported`.
2. **Location and bound.** In the parsed document, find `mcp_servers.make_docs` in any legal representation (standard table, dotted keys, inline table, array of tables). If none exists, the result is `absent`. Absence is decided from the parsed document, so no legal form can hide an existing entry and cause a duplicate insert. If it exists, check that its source text uses only the supported forms below. A valid form outside the bound is `unsupported`, and the whole file stays unchanged.

The bound covers the forms named below. It does not claim to cover every form that a supported Codex writer emits. Future native-writer fixtures (R8 and R33) establish which writer forms fall inside it. The bound can grow later with tests.

Supported forms (the grammar bound):

- The standard table `[mcp_servers.make_docs]` with `command` and `args` as key-value pairs.
- Env as the standard table `[mcp_servers.make_docs.env]` or as an inline table `env = { ... }` inside `[mcp_servers.make_docs]`.
- Basic and literal single-line strings. Arrays of single-line strings. Comments. Blank lines. Any order of keys inside the table.
- Any other table or key anywhere in the file, which the parser only skips and keeps.

Every other valid form that defines `make_docs` is `unsupported` with file and line: a multi-line string in an owned key, `[[mcp_servers.make_docs]]`, dotted keys from a parent table (for example `make_docs.command = ...` under `[mcp_servers]`), or `make_docs = { ... }` as an inline table under `[mcp_servers]`. Duplicate definitions and duplicate keys are `malformed` (step 1). The parser never guesses.

The parser returns one inspection result:

| Result | Meaning |
| --- | --- |
| `absent` | No `make_docs` server definition anywhere. |
| `present` | One supported definition. Returns semantic values and the byte span of each owned statement. |
| `malformed` | The file is not valid TOML. Returns line and problem. |
| `unsupported` | Valid TOML, but `make_docs` uses a form outside the grammar. Returns line and form. |

#### D3.2 Owned fields and semantic value

Owned fields: `command`, `args`, and the two env keys `MAKE_DOCS_MCP_CONNECTION_ID` and `MAKE_DOCS_MCP_CONNECTION_KEY`. Nothing else in the table is owned. Unknown keys (for example `startup_timeout_sec`, `tool_timeout_sec`, `enabled`, other env vars) are never changed, moved, or deleted.

The semantic value is canonical JSON of `{ format: "codex-mcp-semantic-v1", command, args, env: { id, keySha256 } }`. The receipt stores this value and its SHA-256 as `entryFingerprint`. The new receipt never stores the raw key. The Store connection record already holds the key hash.

Comments are informational. On a new insert, setup writes the current BEGIN and END comment lines around the new table as a hint to people. Setup never uses them to decide ownership. Setup keeps any existing marker comment where it is, even when it is now in the wrong place, and never slices by markers.

#### D3.3 Ownership: identity, field integrity, and field permission

Setup answers three separate questions. One answer never stands in for another. Three kinds of value stay distinct: the **current** value (in the native file now), the **recorded** value (in the receipt), and the **desired** value (what this run would write).

**(a) Receipt identity.** A receipt identifies the entry when all of these hold. None of them reads the current field values.

- The receipt is in this Store (the Store this run opened), with `result` `verified`.
- Its `harnessId` is this harness, its `connectionMethod` is `mcp`, and its `scope` is this run's scope.
- One receipt entry has `entryId` for the Make Docs server and `path` equal to this harness's native file for that scope.
- The recorded value is in a known receipt format: semantic (`format: "codex-mcp-semantic-v1"`, D3.2) or legacy marked block (D5).
- For a semantic value, the stored `entryFingerprint` equals the fingerprint of the recorded value. This checks the receipt against itself, not against the file. A durable legacy key block is redacted and cannot give this check; D5.2 step 1 defines its identity, and D5.2 step 4 adds a reconstruction check when it is computable.
- It is the newest verified receipt for that harness, scope, and entry.

A receipt that fails any item gives no identity. Reason codes: `receipt-absent`, `receipt-unreadable`.

**(b) Field integrity.** For each owned field, compare the current value with the recorded value. Never with the desired value. The comparison is semantic, so formatting is not a change. Each field is `as-recorded`, `changed`, or `missing`. For the key, compare the SHA-256 of the current key with the recorded `keySha256`. `command` and `args` are judged together as the **launch**.

**(c) Field permission.** What setup may write in this run.

Launch (`command`, `args`):

| Launch integrity | Current vs desired | Permission |
| --- | --- | --- |
| `as-recorded` | Equal | Nothing to write. |
| `as-recorded` | Differ (for example a path move) | Update under the approved run. State `update`. |
| `changed` | Equal | No native write. Receipt refresh under the approved run (equal-value adopt). |
| `changed` | Differ | Protected, `owned-user-changed`. No write. Needs D4.4. |
| `missing` | — | Restore under the approved run, with its own review line. No person's value exists to protect. |

ID and key: decided only by D2.1 validity for this Store and harness, not by the recorded value.

| Key | Launch permission | Permission |
| --- | --- | --- |
| Valid | Any | Keep. If it differs from the recorded hash, refresh the receipt on the next verified apply. |
| Invalid (any D2.1 reason) | Writable (not protected) | Rotate under the approved run, with its own review line. |
| Invalid | Protected (`changed` and not equal to desired) | No write at all. Class `owned-user-changed`, `keyReason` `launch-changed`. Needs D4.4, which replaces the launch and rotates the key in one reviewed step. |

**Without receipt identity**, the only proof is a Store key match: the key is valid for this Store and harness. Then:

- Launch equal to desired: `owned-current`. A receipt is written on the next verified apply.
- Launch differs: `owned-user-changed`, protected. Without a receipt, setup cannot tell an old path from a wrapper script.
- The key is valid by definition, so it is kept.

**With neither proof**, the entry is `untrusted`.

Resulting classes:

| Class | When | Action |
| --- | --- | --- |
| `owned-current` | Identity or key match; launch equals desired; key valid | `current`. No native write. |
| `owned-update` | Identity; launch writable; launch or key fields need a write | `update` (key kept) or `pending` (key rotates). Field-level writes only. |
| `owned-user-changed` | Launch protected under either proof | No write. Named next step (D4.1). |
| `untrusted` | No identity and key not valid for this Store and harness | Blocked. No write. No manual offer. |
| `missing` | Parse result `absent` | Insert. |
| `blocked` | Parse result `malformed` or `unsupported` | No write. No offer. File and line. |

#### D3.4 Exact span writes

- **Update**: replace only the value token of each owned key whose value changes. Write each new value as a TOML basic string or array of basic strings. Keep the key text, the spacing around `=`, trailing comments on that line, and all other bytes. When an owned key is missing inside an owned table, append it as the last line of that table (or inside the inline env table).
- **Insert**: when the result is `absent`, append the marked table at the end of the file, after one blank line. This is the only case that adds table headers.
- **Remove** (`setup remove`): remove only the owned statements. Remove the table headers and Make Docs comment lines only when no unowned key remains in that table. Otherwise keep the table and report what stays.
- **Validate after write**: parse the whole new content with a conforming TOML 1.0 parser before the write. The new content must be valid TOML. Its `make_docs` semantic value must equal the desired value. Every non-owned table and key must have the same parsed value as before. If any check fails, write nothing and block with a precise error.
- **Compare-and-swap**: keep the existing file-fingerprint check between plan and apply (R19). A file that changed since the plan is not written.
- **Formatting-only no-op**: an `owned-current` result writes nothing and does not change the file time.

The plan step chooses the full TOML parser library. It must be maintained, pure JavaScript, work on all three platforms, and report line numbers.

### D4. Refusals and next steps [P]

#### D4.1 Messages

`<invocation>` is the way the person runs Make Docs (D7). `<file>` is the native file path as the harness knows it.

| Class | Message |
| --- | --- |
| `owned-current` after a harness rewrite | "Codex rewrote the Make Docs entry in `<file>`. It still works. No change is needed." |
| `owned-update` (path change) | As D2.2. |
| `owned-user-changed` | "The Make Docs entry in `<file>` runs a different command than setup expects. Setup left it as is. To let setup replace that command, run `<invocation> setup system --replace-mcp-entry codex` and approve the change." |
| `owned-user-changed`, `keyReason` `launch-changed` | "The Make Docs entry in `<file>` runs a different command than setup expects, and its key does not work with this Make Docs Store (`<reason text>`). Setup did not write a key into a command it does not control, and changed nothing. To replace the command and get a new key, run `<invocation> setup system --rotate-mcp --replace-mcp-entry codex` and approve the change." |
| `untrusted` | "The Make Docs entry in `<file>` was not made by this Make Docs Store. Setup did not change it. Either remove the `[mcp_servers.make_docs]` table and run setup again, or run `<invocation> setup system --rotate-mcp --replace-mcp-entry codex` to replace it with a new key." |
| `malformed` | "`<file>` is not valid TOML (line `<n>`: `<problem>`). Setup did not change it. Fix the file, then run setup again." |
| `unsupported` | "The Make Docs entry in `<file>` uses a form setup cannot edit safely (line `<n>`: `<form>`). Setup did not change it. Rewrite it as a `[mcp_servers.make_docs]` table, or remove it, then run setup again." |

#### D4.2 Error codes

Machine output carries one `entryState` per harness: `current`, `update`, `missing`, `owned-user-changed`, `untrusted`, `malformed`, `unsupported`, `changed-since-plan`. Each blocked state carries `file`, `line` (or `null`), and `nextAction`.

#### D4.3 JSON harnesses

Claude Code and GitHub Copilot keep their current ownership logic. They gain the D2 key decision and the D6 manual-offer gate. Their durable receipts are redacted too; the existing check compares the fingerprint of the current entry, with its real key, to the stored original fingerprint, so it needs no secret. A Claude or Copilot entry whose key belongs to another harness or another Store gets the same reason codes and texts.

#### D4.4 Explicit replace input

Add `--replace-mcp-entry <harness>` to `setup system` and to project setup's machine step. It is repeatable. It authorizes setup to replace a protected (`owned-user-changed`) or `untrusted` entry for that one harness in this run. With `untrusted`, it also needs `--rotate-mcp`, because the old key cannot be kept. Interactive setup asks once for that one line instead of the flag. The MCP `setup_plan` and apply path accepts the same input. `--yes` alone never authorizes a replace. A method selection such as `--codex-method mcp` never authorizes a replace. Before adding the flag, the plan inventories the existing overwrite and adoption inputs (for example `--conflicts` and `--adopt`) and reuses one when it already carries the same per-harness meaning, so no duplicate authority input appears.

### D5. Legacy receipt migration [P]

#### D5.1 What a durable legacy receipt holds

A legacy receipt is a receipt (`schemaVersion` 1 or 2) whose Codex entry `value` is a marked block string. These facts come from source, not from a runtime probe:

- **Rendered block.** `desiredEntry` case `codex-mcp-toml` in `packages/cli/src/harness-access/native.ts` joins eight lines with `"\n"`: the BEGIN comment, `[mcp_servers.make_docs]`, `command = <JSON string>`, `args = ["mcp"]`, `[mcp_servers.make_docs.env]`, the connection ID line, the connection key line, and the END comment. `tomlString` is `JSON.stringify`. The receipt records this rendered value (`receiptEntriesFromPlan` uses the plan's `afterEntryValue`).
- **Fingerprint.** `entryFingerprint` is `fingerprintEntry` of the rendered block **with the real key** (SHA-256 of canonical JSON, `packages/cli/src/harness-access/contract.ts`).
- **Durable redaction.** `recordHarnessIntegrationReceipt` in `packages/cli/src/store/harness-integration-receipts.ts` calls `redactHarnessIntegrationReceipt` before it writes the project or machine receipt row. For an MCP receipt it passes `value` and `beforeValue` through `redactMcpNativeValue` (`packages/cli/src/mcp-connection.ts`). For a string, that replaces only the quoted value on the first line that starts with `MAKE_DOCS_MCP_CONNECTION_KEY =` with the sentinel `"<redacted-mcp-connection-key>"`. It does not change `entryFingerprint` or `beforeEntryFingerprint`.
- **What stays.** The durable block keeps the markers, `command`, `args`, and the connection ID. Only the key text is gone. No Store row keeps the original key text.
- **Existing identity rule.** `validateReceiptIdentity` in `native.ts` already skips the fingerprint self-check for an MCP entry whose value carries the sentinel (`isRedactedMcpNativeValue`). Every other check in it still runs.
- **Existing drift rule.** `planHarnessAccess` compares the fingerprint of the **current** entry, read from the file with its real key, with the stored `entryFingerprint`. So the present code proves "unchanged since the receipt" without the secret, but only while the block bytes are unchanged.
- **Store key record.** After a verified apply, `persistReviewedHarnessIntent` in `packages/cli/src/setup-system.ts` saves the harness `mcpConnection` record (`id`, `keySha256`, `owner`, `active`, `method`) in the Store's global config from the same verified native entry. `createMcpConnection` gives every new key a new random ID. So while the Store record's `id` equals the recorded connection ID, its `keySha256` is the hash of the key that the receipt's block held. This is a source read. The plan confirms it with fixture R34 (the run with `persistIntent: false`, and a stop between the receipt write and the intent write, leave the record on an older ID; then the link is not available).
- **Older block.** Before W26 R0 P2 (commit `39b12140`), the block held a caller identity env line and no connection ID or key. That block holds no secret, is not redacted, and its self-check can be computed. The redaction and the key line arrived in the same commit, so the durable writer never kept an unredacted key block. An unredacted key block exists only in memory, before the receipt write, and in tests. This design does not depend on one.

Consequence: a durable legacy key receipt **cannot** prove its own fingerprint, and the original key **cannot** be read from it. The sentinel is never a key. D5.2 uses only the facts above.

#### D5.2 Legacy proof, in order

Six separate steps. One answer never stands in for another.

1. **Trusted receipt identity (no secret needed).** All of these hold:
   - The receipt is the current receipt for this harness, method `mcp`, and scope, read from **this** Store by the existing lookup (`readCurrentHarnessIntegrationReceipt`). A receipt in another Store is never read.
   - Every existing `validateReceiptIdentity` check passes, unchanged: adapter ID and version, harness, method, scope, `verified`, `passed`, `current`, `complete`, owner `make-docs`, file fingerprint shape. One entry, with this native path and entry ID.
   - **Structure check of the recorded string.** It parses with the D3.1 bounded grammar as exactly the legacy render: BEGIN comment first, END comment last, one `[mcp_servers.make_docs]` table with a string `command` and an `args` array of strings, and an env table with a connection ID of UUID form and a key line whose value is exactly the sentinel. Nothing else.
   - **Self-check when computable.** A recorded value with no sentinel (the older caller identity block) must give `fingerprintEntry(value) === entryFingerprint`. A recorded value with the sentinel cannot give it and does not need it here. Its trust rests on the same basis as today: Make Docs writes this Store row only after a verified apply. This keeps the current rule and does not weaken it.
   - A receipt that fails any item gives no identity: `receipt-unreadable`.
2. **Recorded launch.** Read `command` and `args` from the recorded string. They are complete, because the redactor changes only the key line. Read the recorded connection ID. The recorded key is **unavailable**.
3. **Current candidate key validation.** Unchanged D2.1. Read the current connection ID and key from the native file by meaning (D3.1). The key is valid only when `matchMcpConnection` finds an active `mcp` record with owner equal to this harness, in this Store. The legacy receipt never makes a key valid. A key from another Store or another harness never becomes valid by this path.
4. **Legacy fingerprint reconstruction (only when computable).** It is computable only when step 3 says valid **and** the current connection ID equals the recorded connection ID. Then, in memory only, replace the sentinel on the key line of the recorded string with `JSON.stringify(<current key>)`. This is the exact inverse of the redactor, because the renderer wrote the key with `JSON.stringify` and a key is base64url text with no escapes. Compute `fingerprintEntry` of the result. Discard the result. Never write it to disk, Store, log, or output.
   - **Equal** to `entryFingerprint`: legacy proof `reconstructed`. The receipt is self-consistent, and the current key is the recorded key. The current file format does not matter, so this works also after a Codex reformat.
   - **Not equal**: the receipt does not agree with a valid key that has its recorded ID. Treat it as `receipt-unreadable` (D5.3, case U2). Do not guess which side is wrong.
   - **Not computable** (key missing, unreadable, from another harness or Store, inactive, or a different ID): legacy proof `identity-only`. This is not a failure. Step 1 identity stands.
5. **Field drift.** Apply D3.3 (b) with the recorded values from step 2. Launch: semantic compare of current with recorded `command` and `args`. Connection ID: current with recorded. Key: `as-recorded` when step 4 gave `reconstructed`, or when the Store record `id` equals the recorded ID and its `keySha256` equals the hash of the current key; `changed` when the Store record `id` equals the recorded ID and the hashes differ; `missing` when the current entry has no key; otherwise `unknown`. Key drift is information only. It never grants identity or write permission.
6. **Safe write authority.** Unchanged D3.3 (c) and D2.1. The key decision uses only step 3. Launch permission uses only launch drift from step 5. So:
   - A valid key is always kept. With the recorded ID it gives `reconstructed` (or U2). With a different ID it gives `identity-only`, and it is still kept.
   - An invalid key is rotated under the approved run only when the launch is `as-recorded` or `missing`. The rotation writes only the ID and key fields.
   - A launch the person changed, with an invalid key, gets no write at all (`launch-changed`).
   - Unknown keys and unknown env vars, including the older caller identity line, are never changed.

Then:

- **Dry run.** Report `legacy-receipt` and `legacyProof` (`reconstructed`, `identity-only`, or `unreadable`). Change nothing.
- **Migrate.** On the next verified apply or adopt of that harness, including an ordinary keep-key update, write a semantic receipt from the verified native entry. Write it only after the native file verifies. It rides the approved run. No extra prompt. The legacy row stays in history; this design adds no purge.

The frozen legacy renderer is not needed for matching. The plan may keep it only as a test oracle.

#### D5.3 Ordinary relocation and the cases without full proof

**Ordinary relocation (R29).** A durable redacted receipt, the key and ID untouched in the file, and a moved Make Docs executable. Step 1 passes. Step 3: valid. Step 4: computable and equal, so `reconstructed`. Step 5: launch `as-recorded`, key `as-recorded`. Step 6: launch differs from desired, so `update` under the approved run, `keyDecision` `keep`. The old key keeps working. After the native file verifies, the semantic receipt is written. No extra prompt.

Cases without full proof, and the one bounded next step for each:

| Case | Proof | Result | Next step |
| --- | --- | --- | --- |
| U1. Recorded string fails the structure check, or an existing identity check fails | No identity, `receipt-unreadable` | Falls back to the Store key proof of D3.3 ("Without receipt identity"). Valid key and launch equal to desired: `owned-current`. Valid key and launch differs: `owned-user-changed`. Invalid key: `untrusted`. No write in a blocked case. | Valid key: `<invocation> setup system --replace-mcp-entry codex`; the key is kept (R21). Invalid key: remove the table, or `<invocation> setup system --rotate-mcp --replace-mcp-entry codex`. |
| U2. Reconstruction computable but not equal | No identity, `receipt-unreadable` | As U1. The key is valid, so the launch is protected when it differs from desired. | `<invocation> setup system --replace-mcp-entry codex`. The key is kept. |
| U3. Reconstruction not computable (key missing, from another harness or Store, inactive, or new ID) | Identity from step 1, `identity-only` | Launch `as-recorded` or `missing`: rotate under the approved run, own review line, launch updated only by its own permission. Launch changed and key invalid: `launch-changed`, no write. | Rotation: none (restart the client). `launch-changed`: `<invocation> setup system --rotate-mcp --replace-mcp-entry codex`. |
| U4. No receipt in this Store (alternate Store) | None | Key cannot be valid here, so `untrusted`. No write. No manual offer. | As the D4.1 `untrusted` row. |

In U1 and U2 the person is asked only for the one replace input that D4.4 already defines. No other approval is added. A valid key is kept in every case. Setup never adopts an entry, key, or receipt of another Store or another harness.

**Why not store more.** Keeping the raw key in a receipt to make the self-check computable is rejected (DL-3, DL-12). The connection ID and the Store record's key hash give all the proof that a safe write needs.

#### D5.4 Receipt storage

The semantic receipt keeps the current receipt record shape (`HarnessAccessReceipt`, `schemaVersion` 2). Only the Codex entry `value` changes from a string to the semantic object, which `NativeEntryValue` already allows. The semantic value must pass through the durable writer unchanged: its env object uses the property names `id` and `keySha256`, never `MAKE_DOCS_MCP_CONNECTION_KEY`, so `redactMcpNativeValue` does not touch it and its self-check stays computable after redaction (R38). The Store SQL schema does not change, so this design needs nothing from the shared Store schema version 10 step.

The schema version 10 integration does not change. The legacy proof reads only facts that the existing migration already must keep: the receipt JSON (`entries[].value` with its sentinel, `entryFingerprint`, path, entry ID, identity fields) and the harness `mcpConnection` record (`id`, `keySha256`, `owner`, `active`, `method`) in the Store's global config file (`packages/cli/src/store/global-config.ts`, outside the SQL schema). It adds no field and no row. The only consequence for that step is one that already holds: it must keep those values byte for byte, and it must not re-redact, re-fingerprint, or normalize them. The new receipt holds the key hash, never the raw key. Older receipts keep what they already hold; this design adds no purge. Downgrade is not promised. The plan adds one fixture (R31): an older CLI that reads a semantic receipt must block, not overwrite. If it would overwrite, the plan uses receipt `schemaVersion` 3 instead, which older validators reject, and R31 must pass with that form.

### D6. Manual entry offer gate [P]

Offer a one-time manual entry only when both hold:

- The inspection result is `missing` (no `make_docs` definition of any form), and
- the native file cannot be written by setup (permission, read-only file system, or the harness's own lock).

No other blocked state gets the offer. An occupied, malformed, or unsupported table never gets it, also when the file is not writable. Those states get their D4.1 next step instead.

### D7. Separate checkout wording [P]

- **Registration result** (`project checkout apply` with effect `new-checkout-binding`): "Next: run `<invocation> setup --adopt --yes` in this checkout to complete the install." Add "Your machine setup is reused." only when every selected harness has a valid machine integration for this Store (state `current` in a read-only system check).
- **Blocked normal setup in a registered, not installed checkout**: "This checkout is registered but Make Docs is not installed in it yet. Run `<invocation> setup --adopt --yes` to complete the install, or run interactive `<invocation> setup` to choose a path."
- The already-bound and before-registration `--adopt` errors stay as they are (R18). `--adopt` does not become a setup alias. Normal setup approval stays.
- **Invocation**: reuse the package-runner detection in `packages/cli/src/self/` (used by update and uninstall). An installed binary gives `make-docs`. A package runner gives the runner form with the package name and the running version, for example `npx @brucewaynedecoy/make-docs@<version>`. Never a source checkout path.

### D8. Deterministic and agentic twins

Follow `docs/assets/project/developing-deterministic-agentic-twins.md`.

- **Deterministic**: CLI `setup`, `setup system`, `setup remove`, and the MCP setup tools (`setup_plan`, `setup_status`, and the apply path) share one plan builder. They give the same `keyDecision`, `keyReason`, `entryState`, and `nextAction` for each case.
- **Agentic**: the shipped guidance that tells an agent how to handle harness access without the CLI. Without the CLI, an agent cannot get a valid key from the Store. So the agentic rule is: never write or copy an MCP key; never add a `make_docs` table when one exists in any form; report the D4.1 state and next step in the person's words; and ask the person to run the CLI command. The plan finds the owning shipped text, edits it upstream in `packages/docs/template/` first, then dogfoods it.
- **Parity trigger**: a change to the key rules, entry states, or messages must trigger review of that agentic text, and the reverse. The plan records this as an acceptance item.

### D9. Regression matrix (future tests; none exist yet)

Tests use isolated homes, harness homes, and Stores. They never touch a real Store. Each runs through the CLI and through MCP where the surface exists.

| # | Case | Expected |
| --- | --- | --- |
| R1 | Healthy repeat (system, adapter, installed checkout) | `current`. No native write (bytes and file time). No Store change. |
| R2 | Symlink to the same binary | No change. Same key. |
| R3 | Canonical path change, owned, valid key (Codex and Claude Code) | `update`. Same ID and key. Old key still valid. Text says the key stays. |
| R4 | `--rotate-mcp` | New ID and key. Old key invalid. `pending`, reason `rotate-requested`. |
| R5 | Path change plus `--rotate-mcp` | One rotation. |
| R6 | Native key not in this Store (alternate Store), no receipt | `untrusted`. No write. No manual offer. Named next step. |
| R7 | Codex entry holds the Claude Code key | Not valid for Codex. Receipt identity and launch as recorded → `rotate`, `other-harness`, launch untouched. No receipt → `untrusted`. Claude Code key unchanged and still valid for Claude Code. |
| R8 | [X] Codex 0.172 `mcp add` of an unrelated server | `current` or `update`. Unrelated table bytes unchanged. Whole file valid TOML. |
| R9 | Markers kept, unrelated table moved between them | Unrelated table never changed or deleted. |
| R10 | Owned, reformatted (spacing, key order, quote style, inline env) | `current`. No write. |
| R11 | Durable legacy receipt (made by `recordHarnessIntegrationReceipt`, so the key line holds the sentinel), entry unchanged | Identity by D5.2 step 1, `legacyProof` `reconstructed`. `current`. Receipt migrates only on a verified apply. Not in a dry run. |
| R12 | Unknown keys (`startup_timeout_sec`, extra env var) | Kept byte for byte across an update. |
| R13 | User-changed command | `owned-user-changed`. No write. Next step names `--replace-mcp-entry`. |
| R14 | Occupied untrusted table, file writable and not writable | Blocked. No manual offer in either case. |
| R15 | Malformed TOML, and each unsupported form | Blocked with file and line. No write. No offer. |
| R16 | Entry missing | Normal insert. Manual offer only when the file is not writable. |
| R17 | Worktree: register, then `setup --adopt --yes` | Complete. Machine `current`. No native write (byte and time snapshot taken right after adopt). No key change. D7 text. |
| R18 | `--adopt` on an already bound checkout, and before registration | Existing clear errors stay. |
| R19 | Native file edited between plan and apply | Compare-and-swap blocks the write. |
| R20 | Owned entry, record inactive | `rotate`, reason `inactive`, own review line. |
| R21 | `--replace-mcp-entry codex` on a user-changed command | Replaces owned fields only. Unknown keys kept. Key kept when valid. |
| R22 | Validation after write fails (forced by a test hook) | Nothing written. Precise error. |
| R23 | `setup remove` with an unknown key in the table | Owned statements removed. Table and unknown key stay. Report says what stays. |
| R24 | Registration text with and without a valid machine integration, from an installed binary and from a package runner | D7 text, with the reuse line only when valid, and the matching invocation. |
| R25 | Valid historical receipt, key removed from the entry (launch as recorded) | Identity holds. `rotate`, `unreadable`, own review line. Launch untouched. Unknown keys kept. |
| R26 | Valid historical receipt, entry holds another harness's key (launch as recorded) | Identity holds. `rotate`, `other-harness`. The other harness's key stays valid for that harness. |
| R27 | Valid historical receipt, launch changed by the person, key invalid | `owned-user-changed`, `keyReason` `launch-changed`. No write at all (bytes and file time). Next step names `--rotate-mcp --replace-mcp-entry`. |
| R28 | Valid historical receipt, launch changed to equal desired, key valid | `current`. No native write. Receipt refreshed on the approved apply. |
| R29 | Durable redacted legacy receipt plus an ordinary canonical path move. Inputs: setup at path A writes the entry, receipt, and Store record through the real writers; the executable moves to path B; key and ID in the file untouched. | `legacyProof` `reconstructed`. `update`, `keyDecision` `keep`, one approved run, no extra prompt. Same ID and key; old key still valid. Semantic receipt written after the native file verifies. No raw key in any Store row or output. |
| R30 | Durable legacy receipt whose recorded block fails the D5.2 structure check (for example a sentinel line removed or a second table added in the Store row) | `receipt-unreadable`. Store key proof: valid key and launch differs → `owned-user-changed`, next step `--replace-mcp-entry codex`; no valid key → `untrusted`. No write. |
| R31 | Older published CLI reads a Store holding a semantic receipt | Blocks or reports drift. Never overwrites the entry. |
| R32 | Public install of the packed package to a new prefix (real `npm install -g` into an isolated prefix), owned entry with valid key | `update`, same key. A real MCP client started from the updated entry connects with the kept key (macOS at least; Windows and Linux in the D-041 matrix). |
| R33 | Duplicate `[mcp_servers.make_docs]` table, and `make_docs` as an inline table under `[mcp_servers]` | First is `malformed`; second is `unsupported`. Neither gets an insert, so no duplicate is created. Whole file unchanged. |
| R34 | Store link check: after a verified apply through the real writers, read the receipt and the Store `mcpConnection` record. Also a run with `persistIntent: false`, and a stop between the receipt write and the intent write. | Normal run: record `id` equals the recorded ID, and its `keySha256` is the hash of the key in the file. Other two runs: when the IDs differ, step 4 is not computable and the result is `identity-only`, never a guess. |
| R35 | Durable redacted legacy receipt, executable not moved, (a) key line removed from the file, (b) file holds the Claude Code key and ID | `legacyProof` `identity-only`. (a) `rotate`, `unreadable`; (b) `rotate`, `other-harness`. Launch untouched. Unknown keys kept. In (b) the Claude Code key stays valid for Claude Code. |
| R36 | Durable redacted legacy receipt, launch changed by the person to a wrapper, key invalid | `owned-user-changed`, `keyReason` `launch-changed`. No write (bytes and file time). Next step names `--rotate-mcp --replace-mcp-entry codex`. |
| R37 | Durable redacted legacy receipt, intact valid key, path moved, and the Store row's `entryFingerprint` changed by the test | Reconstruction not equal → `receipt-unreadable` (U2). Store key proof → `owned-user-changed`. No write. Next step `--replace-mcp-entry codex`; with it, the launch is replaced and the key is kept. |
| R38 | Semantic receipt written through `recordHarnessIntegrationReceipt` and read back | Value unchanged by the redactor. Self-check passes. No key text in the row. |

## Alternatives Considered

- **Keep markers and repair them on each run.** Rejected. It fights the harness's own writer and loops. It still breaks on the next rewrite.
- **Parse the whole file and re-serialize it.** Rejected. It changes bytes the person owns, drops comments, and reorders keys.
- **Trust any native key that the Store knows.** Rejected. It lets a key move across harnesses, and an entry made by another Store looks trusted when its key happens to be present.
- **Never rotate automatically, even for an invalid key in an owned entry.** Rejected. That client already cannot work. Leaving it broken helps nobody. The rotation still gets its own review line.
- **Treat a key-match entry with a different command as a normal update.** Rejected. Without a receipt, setup cannot tell a wrapper script from an old path. Protecting it costs one explicit flag.
- **Store the raw key in the new receipt, like the legacy receipt.** Rejected. The Store already holds the key hash. A semantic receipt does not need the secret.
- **Reuse `--codex-method mcp` as the replace authorization.** Rejected. People pass that flag on normal reruns. A replace needs its own explicit input.
- **Map the path-change case to `drifted` with a reason code.** Rejected. `drifted` means another writer changed the entry. The new `update` value tells the truth. The tradeoff is one additive enum value.
- **Make `--adopt` an idempotent setup alias.** Rejected by the accepted proposal. The wording fix removes the extra blocked step without merging two records.

## Consequences

- A path move no longer breaks running clients. A leaked key lives until the person asks to rotate it. Rotation stays one flag away and is documented.
- Codex rewrites stop blocking setup. Unknown settings and comments survive.
- Some unusual but valid TOML forms of the `make_docs` entry become `unsupported`. The person gets the line and a rewrite step. The bound can grow later with tests.
- Legacy receipts keep working although the Store holds them redacted. An ordinary path move with an intact key needs no extra input. They migrate on the next verified apply. A legacy receipt that disagrees with a valid key loses identity; the person then gives one `--replace-mcp-entry` input, and the key is kept.
- Machine output gains an additive state value and three fields. Strict consumers must accept them.
- A new flag `--replace-mcp-entry` joins the CLI surface. PRD 07 and PRD 39 must record it at planning.
- PRDs to reconcile at planning: PRD 28 (native entry ownership, key lifecycle, manual offer), PRD 38 (connection record owner check, semantic receipt), PRD 07 and PRD 39 (setup text, new flag), and the user guide `docs/assets/user/cli-setting-up-projects-and-harness-access.md` at coverage time.
- Not covered by current evidence: a live MCP client session after a kept-key path change, a public reinstall to a new prefix (the proof used source-shared APIs), Copilot fixtures, and Windows or Linux runs (all research fixtures ran on macOS). Git worktree behavior and harness config locations follow each platform's and harness's own documented rules; this design assumes no more than that. R32 is the required future proof for the first two; until it passes, the promise "a moved path never stops a working client" is a design target, not a proven fact. R17 is the required proof for healthy worktree reuse with no native byte change. The plan adds one Copilot key-rule case.
- The bounded Codex grammar is checked against what real Codex writers emit only by future native-writer fixtures (R8, R33). Forms outside the bound refuse with the whole file unchanged.
- Enum growth (`update`, `launch-changed`) is additive but not universally backward compatible. The plan checks every in-repo consumer and records the new values in release notes.

### Decision log

| ID | Choice | Alternatives | Reason | Tradeoff |
| --- | --- | --- | --- | --- |
| DL-1 | Owner check inside `matchMcpConnection`. | Check owner in each caller. | One place, no caller can forget. | Callers that wanted any-owner matching must change. None is known. |
| DL-2 | Additive `update` state. | Reuse `drifted`; bump setup JSON schema. | Truthful label with the smallest compatibility cost. | Strict consumers must accept a new value. |
| DL-3 | Semantic receipt holds the key hash, not the key. | Keep raw key in receipt. | Less secret material in the Store. | Legacy and new receipts differ in shape. |
| DL-4 | Bounded grammar, refuse the rest. | Support every TOML form now. | Exact spans need a known grammar. | Rare forms need a manual rewrite. |
| DL-5 | `--replace-mcp-entry <harness>`. | Reuse a method flag; interactive only. | Explicit, scriptable, per harness. | One more flag. |
| DL-6 | Invalid-key rotation under the approved run. | Require `--rotate-mcp`. | The client is already broken; the review line still shows it. | A person who missed the line sees a new key after the run. |
| DL-7 | Manual offer only for `missing` plus unwritable. | Offer for any blocked state. | Prevents duplicate tables. | Fewer offers; occupied tables get a named step. |
| DL-8 | Receipt identity, field integrity, and field permission are separate checks (review 1 F1). | Identity requires current values to equal the receipt. | A missing or wrong key, or a changed launch, must not erase proof of who made the entry slot. Permission stays per field. | Three checks to implement and test. |
| DL-9 | Never write a key into a launch the person changed. | Rotate the key and leave the launch. | A changed launch can start another program; a new key would leak to it. | The person runs one D4.4 command. |
| DL-10 | Legacy receipts give identity by parsing their own recorded block, which is redacted in the Store. | Re-render current values with a frozen renderer. | Re-rendering fails whenever current values differ from recorded ones, such as after a path move. | The bounded parser must accept every block an older Make Docs wrote, with the sentinel. R11 and R29 prove it. |
| DL-12 | Durable legacy proof uses Store-held identity, the recorded launch and ID, current key validity, and an in-memory reconstruction only when the current key is valid with the recorded ID (review 2 F1). | Keep the raw key in receipts; require the fingerprint self-check for every receipt; treat a failed or impossible reconstruction as no identity. | The durable writer redacts the key and keeps the original fingerprint. A valid key with its recorded ID is the only safe source of the missing text. An impossible reconstruction is normal when the key is broken, and blocking then would stop the repair. | A redacted receipt with no valid key has identity from Store trust only, as today. It can authorize only a key rotation into the recorded launch. |
| DL-11 | Semantic receipt inside the existing receipt record shape; no Store SQL schema change. | New receipt table in the schema version 10 step. | The receipt JSON already holds an entry value object; no shared migration is needed. | Older CLIs see a value shape they did not write; R31 decides between `schemaVersion` 2 and 3. |

### Review 1 and review 2 resolution

The formal design review 1 finding F1, and the nonblocking notes for this design, are resolved in D2.1, D2.3, D3.1, D3.3, D4.1, D4.4, D5, D9 (R25 to R33), Consequences, and DL-8 to DL-11. Review 2 kept one part of F1 open: the legacy proof assumed a durable receipt kept the original key. D5.1 to D5.4, D3.3 (a), R11, R29, R30, R34 to R38, and DL-12 resolve it. The finding-to-section map is the [review resolution map](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/review-1-resolution-map.md).

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Unified Setup and Harness Access](2026-09-12-unified-setup-and-harness-access.md), [Portable Checkout Adoption](2026-11-13-portable-checkout-adoption.md)
- Reason: this design corrects ownership and key behavior that the unified setup design introduced, and the next-step wording of the separate checkout flow. It keeps their intent. A new document keeps the defect evidence and fix rules in one reviewable place.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 28 owns harness exposure and native entries, PRD 38 owns Store-held connection records and receipts, and PRD 07 owns setup command text. This design changes behavior inside those owners. It adds no new PRD subject.
- Coordinate Handoff: unresolved; planner must resolve before writing. Stage 1 proposal recommends one new Wave for MD-1/2, MD-7, and MD-6 hardening (its Wave A, no Store schema change). W35 R0 is the highest current coordinate.

Related designs from the same Stage 1 proposal: [Upgrade Compatibility Classification](2026-12-08-upgrade-compatibility-classification.md) (MD-7) and [Release Digest and Version Guards](2026-12-08-release-digest-and-version-guards.md) (MD-6). The proposal orders this Wave as MD-1/2 part B, then part A, then part C, with MD-7 and MD-6 hardening. Planning waits for the Sol 6.1 review of these designs and for the second owner gate before any code.
