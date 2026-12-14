# Track A: Setup and Upgrade (Backlog Phases P1 to P4)

## Purpose

Plan the two separable MD-1/2 fixes, the checkout wording fix, and the MD-7 classifier. None of them changes the Store SQL schema. Each phase closes at its own gate, and Track A is accepted in P14 and can ship without the schema 10 release. Sources: [MCP Entry Ownership and Key Lifecycle](../../designs/2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) and [Upgrade Compatibility Classification](../../designs/2026-12-08-upgrade-compatibility-classification.md).

Shared rules for all four phases:

- Tests use isolated homes, harness homes, and Stores. No test reads or writes a real Store, real host config, or a real key.
- CLI and MCP share one plan builder or one classifier. Each case runs through both where the surface exists.
- Agentic text is written upstream first (`packages/docs/template/` or `packages/skills/`) and then copied to this repository's installed instance. A change to either side triggers review of the other (twins guide).
- Commands shown to a person use that person's invocation: the installed binary, or the package runner form with the running version. Never a maintainer checkout path.

## P1 Shared MCP Key Lifecycle and Manual-Offer Gate

Design: MD-1/2 D1 fix 1, D2, D4.3, D6.

Scope:

1. Change `matchMcpConnection` in `packages/cli/src/mcp-connection.ts` to take the expected owner and return no match for another owner. Keep the timing-safe compare. Inventory every caller first (DL-1).
2. In `packages/cli/src/setup-system.ts`, compute one key decision per `mcp` harness before the adapter plan: `keep`, `mint`, `rotate`, or `none`, with the reason codes of D2.1. Remove the branch in `buildAdapterPlans` that mints a key when any adapter change is planned.
3. Add plan state `update` to `SystemHarnessState`. Add machine fields `keyDecision`, `keyReason`, `fieldChanges` (keys shown as `"<redacted>"`). The setup JSON `schemaVersion` stays 2. Check every in-repo consumer of the state union and the MCP `setup_plan` and `setup_status` output for an exhaustive match. Record the new value for the release notes.
4. Review texts of D2.2 and the prompt rules of D2.3: keep-key, receipt refresh, and equal adopt ride the approved run; rotation gets its own review line.
5. Manual entry offer only for `missing` plus an unwritable native file (D6). Apply the same gate to Claude Code and GitHub Copilot.
6. Claude Code and GitHub Copilot keep their JSON writers. They gain the key decision and the gate only (D4.3). Add one GitHub Copilot key-rule case.
7. Agentic twin: find the shipped text that tells an agent how to handle harness access without the CLI. Add the D8 rule (never write or copy a key; never add a second `make_docs` entry; report the state and ask the person to run the CLI command).

Acceptance (planned evidence, not run): MD-1/2 R1 to R7, R14, R16, R19, R20, R25, R26, R34 (link part), and the Copilot case pass through CLI and MCP. A moved executable keeps the same ID and key, and the old key still validates. No key text appears in any output or Store row.

Boundary: P1 does not change the Codex parser. Until P2 lands, a Codex entry with a lost marker still blocks; P1 must not make that case worse.

## P2 Codex Semantic Ownership and Legacy Receipts

Design: MD-1/2 D1 fix 2, D3, D4.1, D4.2, D4.4, D5.

Scope:

1. Parser choice (the design leaves the library to the plan). Selected: `smol-toml` for whole-file TOML 1.0 validation and semantic values. Its parse errors give 1-based line and column. Before adding it, P2 confirms: maintained release in the last year, pure JavaScript with no native build, MIT-compatible license, no runtime dependencies, Node 24 on Windows, macOS, and Linux, and the exact pinned version. Not selected: `js-toml`, because it targets TOML 1.1 while the design requires TOML 1.0 conformance. If `smol-toml` fails a check, P2 stops and reports; it does not pick another library silently.
2. Location and byte spans: a small in-house scanner for the bounded grammar of D3.1 only. It returns the span of each owned statement. Its semantic result must equal the `smol-toml` value of the same table; a difference is `unsupported`, never a guess.
3. Inspection results `absent`, `present`, `malformed`, `unsupported`. Classes of D3.3. Exact span writes, validate after write, compare-and-swap, and formatting-only no-op of D3.4.
4. Receipt identity, field integrity, and field permission as three separate checks (D3.3, DL-8).
5. Semantic receipt value `codex-mcp-semantic-v1` inside the existing receipt shape (D5.4). Prove R38 first: the redactor must leave it unchanged.
6. Legacy proof in the six ordered steps of D5.2, using MA-1 and MA-2 as the controlling reading (see [07](07-coverage-maintenance-and-acceptance.md#maintenance-actions)).
7. `--replace-mcp-entry <harness>`: first inventory existing overwrite and adoption inputs (`--conflicts`, `--adopt`, and others). Reuse one only when it already carries the same per-harness meaning. Add the input to CLI, interactive setup, and the MCP `setup_plan` and apply path.
8. Receipt version decision (R31): run an older published CLI against a Store holding a semantic receipt. If it blocks or reports drift, keep receipt `schemaVersion` 2. If it would overwrite, use `schemaVersion` 3 and run R31 again. Record the result in the phase evidence.
9. Messages of D4.1 and `entryState` codes of D4.2.
10. Agentic twin: same text as P1, plus "never add a `make_docs` table when one exists in any form".

Acceptance (planned): R8 to R13, R15, R21 to R23, R27 to R31, R33 to R38. The Codex 0.172 rewrite fixture (R8) runs when that Codex binary is available (EB6); otherwise R8 runs from a saved fixture file of that rewrite and is reported as a fixture case, not a live-writer proof.

## P3 Separate Checkout Wording and Shared Invocation

Design: MD-1/2 D7; [MD-10](../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md) Parts D and S.

Scope:

1. One shared invocation helper built on the package-runner detection in `packages/cli/src/self/`. It returns `make-docs` for an installed binary, or the runner form with the package name and running version. P4 reuses it.
2. Registration result text and blocked setup text of D7. The "machine setup is reused" line appears only when a read-only system check shows `current` for every selected harness.
3. `--adopt` stays as it is. Existing before-registration and already-bound errors stay (R18).
4. The MD-10 D.1 read-only `pathClaim` function in the deterministic core, with schema-aware reads (D.2) and the Track A next action (D.3).
5. The D.4 status precedence and the `context.storeRoot` fix in the status handler, and the D.5 pass-through in status, both previews, setup, guarded refusals, the registry Store session, and the harness policy.
6. The Part S three-fact carry (Store scope, explicit containment target, authorization context) in the registry, policy, and Store session, with the S.3 refusal text. No native command rule is added.
7. The D.7 twin, upstream first, then dogfood.

P3 boundary: P3 adds no release, no schema, no Store write, and no change to move, registration, adoption, removal, Store clean rules, or the classifier.

Acceptance (planned): R17 (with a byte and file-time snapshot right after adopt), R18, R24; MD10-D1 to D11, MD10-S1 to S13, W36-I15.

## P4 Upgrade Compatibility Classifier and Recovery

Design: MD-7 D1 to D8, including D3.2 to D3.4 and the reported ownership case. The recovery cleanup work that MD-7 D3.4 defers ("Deferred, by name") is not in P4 or in W36.

Scope:

1. `classifyInstalledAssets` in the operations layer, pure, no write, `lstat` only, never follows a link. Steps 0 to 4 of D2 in order. Step 1 uses exactly the trust predicates of [P4 Trust Prerequisites](#p4-trust-prerequisites-source) below.
2. Gate exactly the operations of [P4 Guarded Operation Inventory](#p4-guarded-operation-inventory-source) below, and no other. Replace the per-router evidence loop of `project.surface.ensure` with the classifier. Every operation in the unguarded table keeps the existing guards named there. P4's first task re-runs the same reference search against the branch head to catch drift since base `4aabf926`. A new writer of a managed project asset found then is added to the guarded table by an in-place backlog edit with its source reference; the search does not reopen the dispositions below. A foreign path claim (MD-10) is reported before Step 1 by the checkout identity check and never reaches the classifier.
3. Repair path of D3.1 in `setup reconfigure`, the project step of `setup`, and `setup --adopt`: classify in the plan step and plan a scoped repair. Keep the plan snapshot compare-and-swap.
4. Refusal shape and texts of D4, codes `upgrade-required`, `managed-asset-conflict`, `managed-asset-unsafe`. Find in-repo callers that match the old message text and change them.
5. Recovery command of D5 with every method flag, the project target option (`--target`, confirmed in `packages/cli/src/cli.ts`), and the P3 invocation helper. `recovery.argv` and shell-quoted `recovery.command` per platform.
6. Reconfigure recorded-method fallback under `--yes` (D5 second part).
7. Diagnostic surfaces show the same classification (D3).
8. Provenance from existing fields only (D6). No new stored field. If P4 proves a field is needed, it stops and the need goes to P6 by an in-place backlog edit (joint item), never to another storage place.
9. Agentic twin of D7 upstream, then dogfood.
10. One Step 1 function used by the guard, the diagnostics, and the setup plan step (MD-7 D2 "One ownership rule"), with the project-owned classification predicates of D2, and the D6 reading rule for `recordedSourceVersion` (a version only for a trusted, intact, fresh record read by the version that published the ledger; else `unknown`).
11. Ownership items of D3.2 in the frozen per-path map: plan, preview, machine output (`missingProof`, allowed dispositions, exact argv), interactive review, the non-interactive per-path input with its precedence and duplicate refusal, export-and-replace for adoption, equal-body adoption (RC2), compare-and-swap of bytes and records, and the guard on the early unchanged return (`install.ts:207`). Make `project-owned` and `untrusted` routers reachable by the per-path input; the planner's existing `overwrite` branch (`planner.ts:438`) is the entry point. Batch `--conflicts` keeps its current reach.
12. Record outcomes of D3.3: carry kept records instead of the rebuild at `project-projection.ts:196` and `planner.ts:837` (only the three source fields move; `expectedSourceHash` is not rewritten for a carried record); limit the `--adopt` keep receipt at `planner.ts:846` to the D3.3 row 4 cases; validate the planned ledger before `writeManifest` (`install.ts:275`) and before any project write; an unresolved non-interactive item refuses with no saved `after_ledger`; refuse when no coherent pair exists. The record-only changes are exactly RC1 to RC5.
13. Ledger defect boundary of D3.4: the shared loader in status and diagnostics; the `ledger-invalid` value and its placement per D4; read-only candidate admission inside the shared recovery core (`recoverInstallationOperation`, `store/installation-state.ts:2138`) for a dry run and an apply, before any lease cleanup, lock cleanup, lock, or replay; the D3.4 proof for admission refusals and dry runs (project, Store rows, Store lock files; session entries follow PRD 38 R-DB-3 unchanged); one read-only admission helper used by status (`:1821`), the pending-operation refusal (`:1385`), detached next actions, and the setup recovery review; wrappers pass the core's block through and name no retry (`store/layout-state.ts:87`); the item 5 text. The apply steps after admission (`:2202` to `:2289`) are not reordered or changed. No confirm-and-lock transaction, take-back, or new refusal promise for those steps is built (deferred, MD-7 D3.4). No Store-wide guard and no repair command is added. Record repair is offered only if P4 proves an evidence class that meets MD-7 D3.2; otherwise it is not built.
14. Resource selection table of D5 in `resolveSelections` (`cli.ts:2286`) and the recovery builder; remove the absent-to-`[]` default at `cli.ts:2305`; the inference's unsafe-path throw becomes a preflight refusal.

Acceptance (planned): U1 to U43, plus W36-I8, W36-I9, and W36-I13 of [08](08-validation-traceability.md#plan-integration-cases) (each inventory row through CLI and MCP; the repair path never deadlocks; each `other-managed` failure counts in the summary at the guarded boundary only). U1 to U4 run first on packed fixtures in P4 (EB2) and finally in the Track A published-baseline regression of P14 (EB3). U23 runs in P4 against a synthetic newer journal (EB1); its run against a real schema 10 Store belongs to P15, because Track A has no schema 10 Store. U27 to U42 run in P4 at EB1; U27, U28, U29, U31, U34, U35, U36, and U39 also at EB2. P14 runs U43, and runs U28, U29, U31, U35, and U36 again at EB3 through baseline scenarios 9 and 10, as for U1 to U4. U30 runs again at EB3 in P14 only when U43 finds a route that makes a U30 state. U42 runs in P4 at EB1 and in P14 at EB5 for its two diagnostic tools; it is a diagnostic case only. The lettered variant U39 (r) runs in P4 at EB1 only: it needs fixture builds with different package versions. U32 (g) and (g2) are deferred (MD-7 D3.4) and are not W36 acceptance. U1 uses its amended version wording (MD-7 D8 U1 note).

Candidate identity note: the candidate may carry the same version text (2.1.1) as the published package while its template bytes differ. The classifier compares bytes, so this is safe. All regression evidence names the candidate by its tarball SHA-256, not by its version text.

## P4 Trust Prerequisites (Source)

Source facts at base `4aabf926`. The classifier keeps these predicates as they are (MD-7 D2 Step 1). Matching hashes never make an `untrusted` record trusted.

| Asset class | Record fields (`packages/cli/src/types.ts`) | Trusted when every predicate holds | Source of the predicate |
| --- | --- | --- | --- |
| Router block (`router-block`) | File record `ManifestFileEntry`; ownership record `ManifestRouterOwnershipEntry` | File `ownershipClass` is `managed-block`; file `sourceId` equals ownership `sourceId`; ownership `ownershipClass` is `managed-snapshot`; `provenanceState` is `verified`; `lifecycleDisposition` is `active`; ownership `installedHash` equals file `hash` | `packages/cli/src/operations/project/ops.ts:229` (`project.surface.ensure`), named by MD-7 D2 |
| Router block, project-owned | Same | Ownership `ownershipClass` is `project-owned` with an `adoptionReceipt`, file `ownershipClass` is `project-owned`, and the common predicates hold | `packages/cli/src/compatibility.ts:491` (`hasTrustedLocalOwnershipProof`). Gives `trust: project-owned`: no integrity, no freshness, never repaired |
| System resource (`system-resource`) | File record; `ManifestResourceProjectionEntry` | Entry `uri` equals the URI in the file `sourceId` (`resource:<uri>`); `managedDestination` equals the path; `ownershipClass` is `managed-snapshot`; `lifecycleDisposition` is `active`; file `ownershipClass` is `managed-projection`; file `hash` equals `installedDigest` | `packages/cli/src/planner.ts:1946` (`hasVerifiedResourceOwnership`), named by MD-7 D2 ("`managed-snapshot`, `active`, and its `installedDigest`") |
| System resource, project-owned | Same | `ownershipClass` `project-owned` on both records, same URI, path, and `active`, and both hashes equal the current hash | `packages/cli/src/planner.ts:1970` (`getVerifiedProjectOwnedResourceOverride`). Gives `trust: project-owned` |
| `other-managed`: `file:` system asset with a `systemAsset` entry | File record `ManifestFileEntry` with `ManifestSystemAssetEntry` | `ownershipClass` is `managed-snapshot`; `systemAsset.logicalAssetId` and `systemAsset.localPath` equal the path; `systemAsset.expectedHashes` includes the file `hash` | `packages/cli/src/compatibility.ts:552` to `:556` (the `file:` ownership predicate), without its package-hash comparison at `:564`, which is a freshness test (Step 4) |
| `other-managed`: other `file:` asset (built from the package, `packages/cli/src/catalog.ts:31`) | File record | The record exists with `ownershipClass` `managed-snapshot` | `compatibility.ts:523`: today's ownership proof accepts any such record, and integrity then rests on the hash (`:443` to `:455`) |
| `other-managed`: selected Skill record (`skill:` source, or `skillExposure` or `agenticOwnership`; class `selected-skill`, `project-projection.ts:286`) | File record; `manifest.skillFiles` | The record exists with `ownershipClass` `selected-skill`, and its path is in `manifest.skillFiles` | `compatibility.ts:523` and `evaluateSkillTrust` (`:596`), which reads `skillFiles` for presence and the hash result for edits |
| `other-managed`, project-owned | Same | `ownershipClass` `project-owned` | Gives `trust: project-owned`, as for routers and resources |


Loader-enforced predicates (MD-7 evidence note S1 and S1r): router and file `sourceId` agreement, the class pairing, `installedHash` equal to the file `hash`, source fields equal to the ledger package, the receipt shape, and the resource pairing are enforced when the ledger loads and before it is published. In a loaded ledger, the guard can fail only on `project-owned`, `provenanceState`, or `lifecycleDisposition`. A `project-owned` record that is not `verified` and `active` is `untrusted`. A ledger that breaks a loader rule is a ledger defect (MD-7 D3.4, U32), not an ownership classification.

The full Step 1 to Step 4 disposition of `other-managed` assets is in [Other-managed assets](#other-managed-assets-review-2-finding-r2-f4) below. They count in the summary `state` exactly as MD-7 D2 says. The attempt 2 exemption (PD-19) is withdrawn; see PD-23.

Not trust predicates, kept as today: `expectedSourceHash` and `sourceVersion` are provenance (D6), and the legacy schema-4 resource mirror `provenanceState` is not consulted for trust (new manifests do not write it). The stricter `compatibility.ts` refresh predicates stay where they are; they decide setup's refresh plan, not the MD-7 guard.

Source-version mapping (D6; no new stored field):

| Record kind | `recordedSourceVersion` |
| --- | --- |
| Router, managed | The running version only when the record is trusted, intact, and fresh and the ledger was published by the running version; else `unknown` (MD-7 D6 reading rule) |
| Router with an `adoptionReceipt` (`project-owned`) | `unknown` |
| System resource in a current manifest | `unknown`; freshness compares with the running provider's body |
| System resource with a legacy schema-4 mirror | `providerVersion` when present, else `unknown` |
| `project-owned` router or resource | not classified for freshness |
| Older record without a prerequisite field | Step 1 gives `untrusted`; no version is made up |
| `file:` system asset | `systemAsset.sourceVersion` when present, else `unknown` |
| Other `file:` asset or selected Skill record | `unknown`; the record holds no source version |

## Other-Managed Assets (Review 2 Finding R2-F4)

MD-7 D1 lists `other-managed` as an asset class, and D2's summary counts every asset except `project-owned` ones. So the classifier runs Steps 1 to 4 on every Store file record of the project that is not a router or resource record, and on every path the running profile and the recorded Skill selection manage that has no record. It runs only where D3 says: in the guarded operations of the inventory below and in the diagnostics. It adds no operation to the guarded set. Source at base `4aabf926`.

| Step | `file:` system asset and other `file:` asset | Selected Skill record |
| --- | --- | --- |
| 1, trust | The predicates of the [trust table](#p4-trust-prerequisites-source). No record for a profile-managed path: `untracked`. A record that fails its predicate: `untrusted`. | Same table. A selected output listed in `manifest.skillFiles` with no record: `untracked`. |
| 2, safety and presence (`lstat`, never follows a link) | A link in the path or a form that is not a plain file: `unsafe`. Absent: `missing`. The managed hash function returns null (`getManifestFileHashForSourceSchema`, `compatibility.ts:433`): `malformed`. | A link in a parent folder of the path, or a form that differs from the recorded one: `unsafe`. An exposure entry whose recorded `skillExposure.mode` is `symlink` is a link by design; that link itself is its recorded form, is not `unsafe`, and is never followed or read through. Absent: `missing` (as `evaluateSkillTrust` reports today). |
| 3, integrity | Body hash compared with the recorded file `hash`: `edited` or `intact`. Never with the running package body. The setup refresh predicate (`isTrustedCurrentPackageRefresh`, `compatibility.ts:526`) stays in setup's refresh plan and does not decide integrity. | A payload file record (no `skillExposure`): the same hash compare, `edited` or `intact`. An exposure record: `not-checked`, as today (`compatibility.ts:428` skips its hash); its payload files carry the content check. |
| 4, freshness (only `intact`) | Compared with the running package body for this profile, from the same package source that builds the asset (`readPackageFile`, `catalog.ts:32`; used at `compatibility.ts:564`): `fresh` or `stale`. When the running package has no body for the path in this profile, `not-checked`. | `not-checked`. No provider body for a Skill path exists in the classifier's inputs; the Skill payload is refreshed by setup's own Skill plan (`planner.ts`), and the classifier makes up no comparison. |

Summary, as D2: any `unsafe` gives `unsafe`; else any `untracked`, `untrusted`, `edited`, `malformed`, or `missing` gives `conflict`; else any `stale` gives `upgrade-required`. `not-checked` freshness changes nothing, and no unverified asset is reported as `fresh`.

Repair path (D3.1), unchanged in kind: the plan step of `setup reconfigure`, `setup`, and `setup --adopt` classifies these assets with the same function and uses the existing dispositions: a stale `file:` asset is updated under the approved run; a missing one is created; an edited or untrusted one goes to the reviewed conflict flow and is never overwritten by `--yes` alone; a Skill conflict goes to the existing Skill conflict plan (`skip-conflict`, `planner.ts:1303`) for review. `setup skills` stays unguarded. The recovery command of D5 already keeps the recorded Skill selection. Planned proof: W36-I13 of [08](08-validation-traceability.md#plan-integration-cases).

## P4 Guarded Operation Inventory (Source)

Source: the admitted operation list in `packages/cli/src/operations/registry.ts:196` and each operation's handler at base `4aabf926`, plus the setup tools in `packages/cli/src/mcp/tools.ts:103` and the setup subcommands in `packages/cli/src/cli.ts:187`. The rule is MD-7 D3: an operation is guarded only when it runs today's router evidence check or writes a Make Docs managed project asset (a router block or a system resource body) outside setup. Step 0 Store guards (access, safety, newer schema) run first everywhere and keep their own refusals.

Guarded operations. The classifier runs after Step 0 and before any project or Store write. `compatible` proceeds; `upgrade-required`, `managed-asset-conflict`, and `managed-asset-unsafe` refuse with no write.

| Operation ID | CLI / MCP | Why guarded (source) | Existing guards kept |
| --- | --- | --- | --- |
| `project.surface.ensure` | `project surface ensure` / `project_surface_ensure` | Runs today's router evidence check (`operations/project/ops.ts:225`) | The manifest-evidence and configured-router checks (`ops.ts:196`, `:201`); the ownership checks of the surface routers it writes (`ops.ts:253`). For a fully proved `project-owned` bootstrap router that ensure does not write: the no-link and plain-file checks of `ops.ts:229` and `:241` stay (MD-7 D2); its ownership no longer refuses. An incomplete or inactive `project-owned` record still refuses as `untrusted`. For a `project-owned` surface router that ensure writes: the target check at `ops.ts:286` stays and names the per-path disposition. A ledger that does not load refuses as `ledger-invalid` (D3.4) |
| `resource.ensure` | `resource ensure` / `resource_ensure` | Writes a managed system resource body (`operations/resource/resolver.ts:298`) | `projection-not-selected`, `override-not-materializable`, `resource-conflict`, `provenance-untrusted`, the safe-path check, and its approval |
| `project.layout.apply` | `project layout apply` / `project_layout_apply` | Moves managed routers and resources and rewrites their records (`store/layout-ledger.ts:6`) | The prepared-plan byte proof and its ownership stop (`layout-ledger.ts:12`). After a repair, a prepared plan whose before-bytes changed stops there; the person prepares again |
| `project.path-hygiene.repair` with `apply`, only when its proposed change set names a path that has a Store file record | `project paths repair` / `project_paths_repair` | Can write a managed file in `managed` scope (`path-hygiene.ts:209`, `:292`) | Its symlink and content-changed checks (`path-hygiene.ts:295`, `:300`). A dry run, or a change set of unmanaged content only, is not guarded |

Not guarded by the classifier. Each keeps its existing guards and gains no stale-project refusal:

| Group | Operation IDs, commands, or tools | Existing guards kept |
| --- | --- | --- |
| Repair path (D3.1) and the rest of setup | `setup` (project step), `setup reconfigure`, `setup --adopt`, `setup skills`, `setup backup`, project `setup remove`; MCP `setup_plan` (plan only) | Step 0, path safety, plan snapshot compare-and-swap, conflict policy, the audit review of `setup backup` and `setup remove`, and the legacy Skill cutover refusal (`planner.ts:2162`). The repair commands classify in the plan step and plan the scoped repair. A stale project can always be backed up, repaired, or removed |
| Machine only | `setup system`, `setup remove` (machine entries), `update`, `uninstall` | Their existing checks |
| Store maintenance and recovery | `setup.store.check`, `setup.store.clean` (`setup_store_check`, `setup_store_clean`), the Store schema migration route, `project.state.recover` | Their existing checks |
| Checkout records | `project.checkout-register.apply`, `project.checkout-move.apply`, and their previews | Full checkout ownership proof (`store/installation-state.ts:769`); they write Store records only (`installation-state.ts:1093`, `:1116`) |
| Store-record writers | `project.checkpoint.run`; `work.queue.*` writes; `work.evidence.record`; `work.backlog-cache.write`; `lifecycle.*` writes; `project.layout.prepare`, `project.layout.verify`; `factory.*` writes; the new W36 evidence, pattern, and decision writes | Their own checks. Files they touch (`docs/work/` copies, factory backups, export files) are not managed assets |
| Content repair that skips managed files | `project.markdown-style.repair` (skips routers and managed-block files, `operations/project/markdown-style.ts:517`, `:611`); `project.doctor.fix` (skips managed routers, `operations/project/doctor/index.ts:333`) | Their skip rules |
| Diagnostics (same classification, no write) | `setup_compatibility_check`, `project.state.status`, `setup_status`, the plan step of `setup` and `setup reconfigure` | `unsafe` paths are reported from `lstat` only |
| Other read-only | Every `mutates: "read"` operation and `setup_manifest_read`, `setup_config_read`, `mcp_domains_list` | Unchanged; may add a `compatibility` warning field that obeys Steps 0 to 2 |
| Another project in the same Store | Any operation acting on project B | The classification of project A never refuses work on project B |

No deadlock: every guarded refusal names `setup reconfigure` (or interactive reconfigure, or no command for `unsafe`), and that path is not guarded. W36-I9 proves the loop: refuse, recover as printed, then the original command works.

## Track A Acceptance and Release Boundary

Track A is accepted on its own in backlog phase P14 ([07](07-coverage-maintenance-and-acceptance.md#p14-track-a-acceptance-and-candidate-readiness)). P14 depends on P1 to P5 only. It needs no Store-track phase, no schema 10 table, and no B to D build. Every Track A case keeps its full required boundary there; none is skipped, and a blocked required case keeps Track A from acceptance.

After P14 closes on its evidence and its cross-provider review, the Track A candidate is ready for a release pull request. No owner response is needed for that close; the readiness report carries an optional experience handoff. A release happens only in a release pull request under `RELEASING.md`, by the maintainer's existing release process. This plan does not choose a release version and authorizes no publication. Version and digest changes happen only in that release pull request. See [Authority and Release Boundaries](00-overview.md#authority-and-release-boundaries).
