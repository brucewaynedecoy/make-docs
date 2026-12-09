---
title: "W36 R0 Evidence Report"
kind: "work"
status: "active"
coordinate: "W36 R0"
---

# W36 R0 Evidence Report

This report explains the acceptance evidence for the [W36 R0 backlog](00-index.md), grouped by phase and case. It follows the Acceptance-Case Evidence Retention section of the [coverage pass contract](../../../.make-docs/system/contracts/coverage-pass-contract.md).

Status on 2026-12-09: P1 implementation is owner-approved and its implementation evidence is complete; independent review and closure remain with the orchestrator. Other phase sections retain their planned status. No work claim, report, close, or commit was performed by the P1 builder. Captures below are fixture evidence, not installation or recovery authority.

Case IDs use design prefixes (`MD12-`, `MD7-`, `MD6-`, `MD4-`, `MD3-`, `MD5-`, `MD8-`) and `W36-I` for plan integration cases. Boundaries `EB1` to `EB9` are those of [plan 08](../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#execution-boundaries).

## P1 Shared MCP Key Lifecycle and Manual-Offer Gate

Implementation complete on 2026-12-09; phase open for T12. The owner-approved continuation specifically requires recovery triage, machine-plan projections, T10 cases, and T11 evidence. It excludes additional lock/read-only-filesystem cases, an EB5 relocation proof, broad refactors, and T12.

### Candidate and isolation

- Source base: `f25f317054d78d15cb0adad5dc252c8d690bd795`, with the uncommitted P1 changes.
- Packed candidate SHA-256: `6d46fabe5150c2902a0cee15eefa4d4819d61b80011c0409e3d91dddf12d9b44`. All 90 packed `dist/` files were compared byte for byte with the built files used by the CLI/MCP tests. Tests run the built CLI; this is not a claim of global-install or EB5 coverage.
- Real npm package: `@brucewaynedecoy/make-docs@2.1.0`, tarball SHA-256 `198e4933ebac03053c09c69c3b08ef1ae4ba9c491236b2a99d7265cdc36bbf18`. Downloaded with `npm pack`, then installed under the fixed temporary runtime recorded in the [evidence packet](evidence/a1/p1-implementation-evidence.json). Its real CLI creates the durable historical receipts; both its CLI and MCP server run in the EB3 cases. The candidate then reads those receipts. The published package predates the additive machine-plan fields; no claim is made that it emits them.
- Every process uses isolated temporary homes and a nonempty `MAKE_DOCS_HOME`. Native homes, npm prefix/npmrc, project, and Store are fixture paths; project and Store are siblings. No real host config, Store, or key was accessed. Base comparison used `git archive`, not a switch or stash of the working changes.

### T1 caller and consumer inventory

| File and line | Caller or consumer; disposition |
| --- | --- |
| `packages/cli/src/mcp-connection.ts:59` | Matcher definition: requires expected owner and retains timing-safe hash comparison. |
| `packages/cli/src/operations/harness-policy.ts:197` | At runtime the connection ID is the only harness identity. This caller derives its expected owner from that same ID, so the owner check here adds no extra guard. The setup planner independently checks its explicitly selected harness owner. |
| `packages/cli/src/setup-system.ts:570` | New matcher caller: passes the explicitly selected harness. |
| `packages/cli/src/setup-system.ts:27,29,57,79` | State union, connection plan, hook plan, prepared plan. `update` is additive; hook construction never produces it. |
| `packages/cli/src/setup-system.ts:126,383,446,521` | CLI result projection, failure/recovery helpers, and adapter builder. They project states or test explicit failure states, so `update` remains runnable. |
| `packages/cli/src/setup-system.ts:987,1048,1052,1688` | Review facts, early blocked plan, review renderer, secret-free machine projection. Early blocked and verified manual branches include key fields; the projection gives every row the same keys. No exhaustive state switch existed to extend. |
| `packages/cli/src/cli.ts:3152,3164` | Full setup JSON state projection accepts `update` and adds keyDecision/keyReason/fieldChanges. Root schemaVersion remains 2. |
| `packages/cli/src/mcp/tools.ts:119,148,443,454,508,542,664` | Tool declarations, dispatch, setup_status/setup_plan builders, shared machine planner. Both now add `machine.states`; optional method inputs inspect explicit selections, otherwise they inspect saved Store intent. setup_plan can review rotateMcp. Planning is dry-run only. Claude permission-rules remains supported in this projection. |
| `packages/cli/tests/w19-r6-setup.test.ts:90`; `packages/cli/tests/w27-r0-copilot-adapter.test.ts:135,143,295,296` | Existing test matcher callers updated with owner. The Copilot tests also assert fields on early blocked and verified manual branches. |
| `packages/cli/tests/mcp.test.ts:25,29,170`; `mcp-profiles.test.ts:19,23,167` | Tool-name lists and project-plan consumers do not parse the state union; no change needed. Both files pass with the additive projection. |
| `packages/cli/tests/name-catalog.test.ts:161,212`; `w33-r0-p3-migration-aliases.test.ts:558` | Names/aliases and partial envelope checks, not state consumers. No change needed. |
| `packages/cli/tests/w36-r0-p1-key-lifecycle.test.ts`; `w36-r0-p1-transport.test.ts` | New typed/shared-path and real CLI/MCP consumers exercise current/update/pending/blocked states and reason codes. |

No other production consumer of the union or these two MCP outputs was found in the package source inventory. All current consumers project the state or compare explicit failure/current states; there is no remaining exhaustive switch that rejects `update`.

### T2/T9 twin inventory and review

| Upstream | Installed copy | Disposition |
| --- | --- | --- |
| `packages/docs/template/.make-docs/system/references/harness-capability-matrix.md` | `.make-docs/system/references/harness-capability-matrix.md` | Added no-CLI key/duplicate-entry boundary and plain CLI handoff; copied byte for byte. |
| `packages/skills/preflight/references/store.md` | `.agents/skills/preflight/references/store.md` | Added the same boundary beside the existing Store/capability fallback; copied byte for byte. |
| `packages/skills/factory-setup/SKILL.md`, Step 0 | Not installed in this project | Existing prerequisite tells a person with no MCP/CLI to install the CLI; it grants no permission to edit native entries. No change needed. |
| `packages/skills/decompose-codebase/references/harness-capability-matrix.md` | Not installed in this project | Session-tool/delegation routing only; it does not instruct native entry or key setup. No change needed. |

Both changed twins prohibit writing/copying a key and adding a duplicate Make Docs definition in any form. They require state/file/line/one next step in plain words and a CLI handoff. They explain keep versus rotate and require review of the deterministic side when the text changes, and the reverse. Both byte comparisons pass. CLI/MCP retain one shared planner; the JSON writers themselves are unchanged. Credential repair uses the existing receipt plus equality of noncredential fields, so a new key cannot authorize a changed launch.

### Recovery triage before further implementation

The exact case name is `case 2: the folder cannot be written at the apply, the record ends at once, and a later run with none installs nothing`, under these three W35 groups:

1. `W35 R0 P7 the connection method command-rules of Codex after a failed apply (T25, T26; A79n to A79p)`
2. `W35 R0 P7 the connection method mcp of Codex after a failed apply (T25, T26; A79n to A79p)`
3. `W35 R0 P7 the connection method mcp of Claude Code after a failed apply (T25, T26; A79n to A79p)`

All three passed on archived base `f25f3170`: **3 passed, 39 filtered skips**. Before the fix, current source reproduced two MCP failures (`blocked` versus `recovery`), while the command-rules case passed. The initial command-rules failure did not reproduce. The new unwritable precheck was therefore a P1 regression for the MCP cases. Fixed it by limiting the precheck to the existing manual-offer context; machine-only runs without that context retain their apply/failure/recovery path. The same three cases then passed, and the complete W35 file subsequently passed (its two unrelated conditional skips remain).

### Correction attempt 1 of 3

The phase review returned **FAIL**. The builder addressed the five requested findings below; an independent recheck has not been claimed and T12 remains unchecked.

1. Replaced all absolute worktree, host-home, and fixture roots in the retained packet, including embedded detail strings, with `<worktree>`, `<host-home>`, `<fixture>`, and `<proof-runtime>` placeholders. Checked the other builder-authored files (`evidence.md`, the phase file, and the P1 progress history record): none contains a host or fixture root. Refreshed captures are also scrubbed recursively before retention.
2. After an approved non-dry-run apply, `setup system --json` maps each configured harness to `current`, retaining its key-decision fields. Dry-run rotation plans still show `pending`. Both shared-path and CLI transport assertions cover this distinction.
3. The blocked-entry label now comes from actual native inspection: `launch-changed` requires command/args to differ from the receipt; a missing owned entry with an unwritable file keeps `mint`/`first-install`; a malformed file reports `none`/`malformed`. New assertions cover all three cases for Codex, Claude Code, and Copilot. Native write authority is unchanged.
4. Writability now uses `accessSync(candidate, constants.W_OK)` rather than mode bits.
5. The T1 runtime policy row states plainly that the connection ID is the only harness identity and the owner derived from that same ID adds no extra guard there. The setup planner's explicitly selected harness remains an independent owner check.

Validation for this correction: both P1 files were run **once**, with **32 passed, 0 failed, 0 skipped**, including the real published-2.1.0 cases. CLI build and CLI TypeScript check passed. `make-docs project paths validate --target-root <worktree>` ran with an isolated nonempty MAKE_DOCS_HOME: **exit 0, valid true, 1,193 checked files, 0 findings, 0 I/O errors**. An initial invocation with `--json` exited 2 because that option is unsupported; the successful invocation omits it and the command emits JSON by default. The result, current candidate hash, portable captures, and test summary are retained in the packet. All 90 packed dist files still equal the tested build byte for byte. Earlier run summaries below are historical pre-correction evidence, not a second run of this correction's P1 suite.

### T10 case results

All listed cases passed at the boundaries described here. The [packet](evidence/a1/p1-implementation-evidence.json) retains real redacted CLI/MCP machine-state output and exact run summaries.

| Cases | Boundary and observed result |
| --- | --- |
| MD12-R1 | EB1 built CLI and MCP stdio setup_plan/setup_status for all three harnesses: current/keep/valid, empty fieldChanges, identical native bytes and mtime. Store database and global config hashes/mtimes are also unchanged across the healthy CLI/MCP setup checks. Shared API unit cases also pass. EB3 published 2.1.0 healthy repeats preserve the historical native entry. |
| MD12-R2 | EB2 actual symlink to the same built binary: CLI and MCP remain current/keep, same bytes/mtime/key. EB3 repeats the published binary through a symlink. |
| MD12-R3 | EB3 durable receipts written by the real published binary, then the candidate at its different canonical path: CLI and MCP plans show update/keep/valid for Codex and Claude Code; apply keeps the same ID/key. A real MCP project_state_status call authenticates with the kept key. This is the required canonical-path regression, not an extra public reinstall/EB5 relocation proof. |
| MD12-R4 | CLI and MCP rotation plans show pending/rotate/rotate-requested and the restart line. CLI approved apply changes ID/key. Actual MCP project_state_status rejects the old key and accepts the new key for all three harnesses. |
| MD12-R5 | Published-receipt canonical-path change plus rotation: candidate CLI and real MCP plan show one rotate-requested decision, with one candidate connection shared by the native plan and any manual offer. Applied native ID/hash agree with the one final Store record. |
| MD12-R6 | Alternate Store with no receipt: CLI and MCP candidate plans show blocked/none/untrusted with no manual offer; native bytes/mtime unchanged. Actual MCP access rejects the original key against the other Store. EB3 also runs published CLI and MCP with the alternate Store before the candidate checks. |
| MD12-R14 and R16 | All three harnesses: missing writable entry inserts normally; missing read-only entry is manual-eligible in full-setup context, including the MCP projection. An occupied entry in writable and read-only files is blocked with no manual offer and no byte/mtime change. No additional lock/filesystem scenarios were added. |
| MD12-R19 | EB1 fault hook: real CLI and MCP rotation plans are reviewed, then the shared prepared apply is invoked after a native-file edit. CAS refuses the stale write; edited bytes/mtime stay unchanged; real MCP status still shows current/keep. The existing API hook is in-process. There is no MCP machine-apply tool to inject this fault through, so no transported apply or remote fault hook is claimed. |
| MD12-R20 | All three harnesses: inactive Store record produces pending/rotate/inactive and the reason text “it was turned off”; the approved CLI run installs a new key. Both CLI and MCP plans checked. |
| MD12-R25 and R26, JSON harnesses | Claude Code and Copilot: removed key gives rotate/unreadable; another harness's key gives rotate/other-harness. CLI and actual MCP plans agree. Apply preserves command/args; the other harness's record/key still matches its owner. |
| MD12-R34, link part | Real receipt/global-config writers: after verified apply, the recorded ID equals the native ID and the Store record ID; record keySha256 equals the hash of the native key. Covered for both JSON harnesses, also Codex. No claim for P2's interrupted-intent/semantic reconstruction subcases. |
| Copilot key-rule case | Copilot participates in the shared repeat, owner/Store refusal, explicit rotation, inactive repair, manual gate, JSON credential repair, link, and real MCP authentication cases. |
| Secret boundary | Both old and new fixture keys are absent from CLI/MCP review projections, raw SQLite database bytes, and global config bytes. Key field changes are always `<redacted>`; durable receipt JSON contains no raw key. The explicit one-time manual text remains an opt-in client configuration path, not ordinary JSON review output. |

### Validation and completion boundary

- CLI build and `npx tsc --noEmit -p packages/cli/tsconfig.json`: passed. No package version or release-candidate digest changed.
- Seven-file targeted run: **126 passed, 0 failed, 2 skipped**. Files: `w36-r0-p1-transport`, `w36-r0-p1-key-lifecycle`, `w19-r6-setup`, `w27-r0-copilot-adapter`, `w35-r0-p7-connection-method-recovery`, `mcp`, and `mcp-profiles` tests.
- After the final schema/text/assertion changes, focused reruns passed: transport plus MCP suites **41/41**; early-branch Copilot assertions **13/13**; final manual text **3/3 selected**; real MCP key-authentication/EB3 checks **5/5 selected**; expanded old/new-secret scans **3/3 selected**. Filtered-out tests in focused runs are not counted as executed. These overlap the seven-file run and are not added together.
- Final transport run after fixture environment whitelisting and expanded Store/secret assertions: **17 passed, 0 failed, 0 skipped**, including the real published-package cases. Final typecheck passed.
- `git diff --check` and both upstream/installed byte comparisons passed.
- Optional lock/read-only-filesystem extras, EB5 public reinstall/relocation proof, and native OS harness sessions were not requested in this continuation and are not claimed.
- Implementation choice: use additive `machine.states` projections and the existing shared dry-run planner, instead of introducing a second planner or a new MCP apply operation. Preserve the existing recovery boundary outside the manual-offer context. No owner decision was required.
- Out-of-scope note: npm reported existing audit advisories during isolated dependency installation; they were not investigated or changed.
- Checkpoints after backlog/evidence edits ran with the isolated nonempty Store path and returned: no Store configured, docs/work authority, synced nothing. They did not access the real Store. Work-store claim/report/close and T12 cross-provider review/closure remain with the orchestrator.

Independent cross-provider phase review: Claude Opus 5.5, medium effort. Review 1 FAIL (absolute paths in `evidence/a1/p1-implementation-evidence.json`, plus four minor findings). Correction attempt 1 of 3 fixed all five. Re-review PASS: the reviewer re-ran the key-leak scan with the built CLI (no key in the Store folder, project, JSON, or stderr), ran the P1 files with `W36_PUBLISHED_CLI` on a real 2.1.0 install (transport 17 of 17), and confirmed no version or release candidate change. Its 7 `name-catalog.test.ts` failures also fail on the main branch before P1 (PRD names that later W36 phases add). New minor finding moved to P2: a writable native file in a read-only parent folder gets no manual offer (not a regression). The orchestrator closed P1 on 2026-12-09.

Release notes input: schemaVersion 2 gains the additive `update` state (owned launch update, key kept), keyDecision/keyReason/fieldChanges on harness machine rows, and machine states in MCP setup_plan/setup_status. Setup-plan method/rotation inputs are optional. Strict enum consumers must accept `update`; raw keys are redacted. Kept keys and verified equal entries ride the approved run; each rotation explains its reason and says to restart the client.

## P2 Codex Semantic Ownership and Legacy Receipts

Planned: A7 to A13 in [P2](02-codex-semantic-ownership.md). Owned cases MD12-R7 to MD12-R15, MD12-R21 to MD12-R23, MD12-R25 to MD12-R31, MD12-R33 to MD12-R38 (EB1, EB3; MD12-R8 from the saved rewrite fixture, live Codex optional EB6). Parser checks and the receipt `schemaVersion` result of MD12-R31. No result yet.

## P3 Separate Checkout Wording and Shared Invocation

Planned: A14 to A16 and A105 to A109 in [P3](03-checkout-wording-and-invocation.md). Owned cases MD12-R17, MD12-R18, MD12-R24 (EB2); MD10-D1 to MD10-D11, MD10-S1 to MD10-S13, W36-I15 (EB1). No result yet.

## P4 Upgrade Compatibility Classifier and Recovery

Planned: A17 to A28 in [P4](04-upgrade-compatibility-classifier.md). Owned cases MD7-U1 to MD7-U42 and W36-I8, W36-I9, W36-I13 (EB1, EB2). The drift search against the branch head. MD7-U32 and MD7-U34 for their in-scope parts only; MD7-U32 (g) and (g2) are not W36 cases (MD-9). No result yet.

## P5 Release Guards

Implementation evidence, 2026-12-09: `node --test scripts/release-guards.test.mjs` — **24 passed, 0 failed**, including all 18 EB7 design cases, workflow wiring, and five correction-attempt-1 regression tests. The targeted command ran once for this correction. No live npm/GitHub lookups, workflows, publication, or repository version/digest changes. Tests create temporary git projects and separate nonempty HOME, MAKE_DOCS_HOME, CODEX_HOME, Claude/Copilot/XDG config homes and npm prefix; git subprocesses use the isolated environment. Lookup responses are injected stubs.

| Cases | Evidence and result |
| --- | --- |
| MD6-V1 to V4 (A29) | Ordinary digest report with zero lookups; manual off; manual matching and mismatching digest: pass. |
| MD6-V5, V10, V11, V18 (A31) | Ordinary version change refused; published release refused; branch/version mismatch refused; fork declaration receives same checks, label ignored, hostile version handled as data: pass. |
| MD6-V6, V7, V13, V17 (A30) | npm-published modification, GitHub-published deletion, required lookup failures, rename source immutability: pass; messages identify the published version and file. |
| MD6-V8, V9, V12, V15 (A31) | New candidate and draft-release candidate replacement accepted; other version digest refused; release declaration lookup failure refused even without digest changes: pass. |
| MD6-V14, V16 (A32) | Lower stable refused, higher stable and absent latest accepted, prerelease skips lookup and uses next; failed and unknown latest stop before staging: pass. |
| Workflow wiring | PR workflow read-only, branch and manual decision passed through environment, publish guard precedes npm stage: pass. |

G1/G2/G3 all built. Deterministic twins reviewed against updated RELEASING.md step 2 and repository AGENTS.md and matching CLAUDE.md; no shipped template changes. A33 remains pending independent cross-provider review by the coordinating agent; phase not closed. Human Experience Review remains owned by P14; next real release run remains outside phase closure. No CLI/MCP surface exists for this maintainer script, so no CLI/MCP parity claim is made.

Correction attempt 1 addressed all five review findings: version comparisons now read the merge-base package version (including the release >= check); checkout retains full history; CLAUDE.md matches the AGENTS.md release paragraph; the workflow passes a token that is sent only to api.github.com; declared releases force package proof; invalid release branches name the recovery action. Added passing cases for main advancing to 1.1.0 while an ordinary branch remains at 1.0.0, candidate comparison against that merge base, token scope, invalid branch guidance, and twin/workflow wiring. Independent cross-provider re-review remains pending.

Checkpoint: `make-docs project checkpoint` exited 0 and reported: "The docs/work/ files are the authority, because this checkout is not bound to the Store. The checkpoint synced nothing." No Store claim/report/close was attempted.

Independent cross-provider phase review (A33): Claude Opus 5.5, medium effort. Review 1 FAIL (merge-base version check; CLAUDE.md and AGENTS.md mismatch; plus three minor findings). Correction attempt 1 of 3 fixed all five. Re-review PASS with no findings; the reviewer re-ran `node --test scripts/release-guards.test.mjs`: 24 passed, 0 failed, and confirmed no change to the package version or `.github/release-candidates/`. The orchestrator closed P5 on 2026-12-09.

## P6 Store Schema 10 Migration and Evidence Event Core

Planned: A34 to A41 and A110 in [P6](06-store-schema-10-migration.md). The digest recipe fixtures (handoff H1) and the PRD clauses that carry or link them. Owned cases MD4-T7, MD4-T8, MD4-T10, MD4-T25, MD4-T26, MD3-C9, W36-I12 (f), and the runner cases (EB1). The MA-7 minimum version note. The MD-10 claim state and the Store-only conversion order. No result yet.

## P7 Typed Checkpoint, Findings, Aliases, and History

Planned: A42 to A48 in [P7](07-typed-checkpoint-and-history.md). Owned cases MD4-T1 to MD4-T6, MD4-T11 to MD4-T15, MD4-T17 to MD4-T21, MD4-T27, MD4-T33, MD4-T35 (EB1). No result yet.

## P8 Evidence Export and Import Admission

Planned: A49 to A55 in [P8](08-evidence-export-and-import.md). Owned cases MD4-T9, MD4-T22 to MD4-T24, MD4-T28 to MD4-T32, MD4-T34, MD4-T36 to MD4-T49 (EB1; MD4-T9 also EB2). The `PERF-008` execution packet, budget ledger, and result. No result yet.

## P9 Factory Patterns and Transfer

Planned: A56 to A60 in [P9](09-factory-patterns-and-transfer.md). Owned cases MD3-P1 to MD3-P12 (EB1; MD3-P2 at EB2). No result yet.

## P10 Model Routing, Observation, and Store Access Causes

Planned: A61 to A65 in [P10](10-model-routing-and-store-causes.md). Owned cases MD3-R1 to MD3-R9 and MD3-D1 to MD3-D4 (EB1; MD3-R9 also EB8). No result yet.

## P11 Correction Subjects, Final Escalation, and Launch Boundary

Planned: A66 to A72 in [P11](11-correction-subjects-and-launch-boundary.md). Owned cases MD3-C1 to MD3-C8, MD3-C10 to MD3-C14, MD3-L1 to MD3-L8, and W36-I5 to W36-I7 (EB1; W36-I6 and W36-I7 also EB8). No result yet.

## P12 Decision Scopes and Decision Log

Planned: A73 to A81 in [P12](12-decision-scopes-and-log.md). Owned cases MD5-A1 to MD5-A11, MD5-A13 to MD5-A32, W36-I1 to W36-I4, W36-I11, and W36-I12 (a) to (e) (EB1; MD5-A10 at EB8). No result yet.

## P13 Operating Modes

Planned: A82 to A87 in [P13](13-operating-modes.md). Owned cases MD8-M1 to MD8-M25 (EB8 with the CLI, without the CLI, and with a denied Store fixture). The router line decision. No result yet.

## P14 Track A Acceptance and Candidate Readiness

Planned: A88 to A96 and A119 in [P14](14-track-a-acceptance.md). Owned cases MD12-R32, MD7-U43, W36-I10. Final-boundary reruns at EB2, EB3, EB4, EB5 as P14 lists. The Track A Human Experience Review, the advisory Guided Progress Review result, and the readiness report with its optional experience handoff. No result yet.

## P15 Schema 10 Acceptance and Wave Close

Planned: A97 to A104 and A120 in [P15](15-schema-10-acceptance-and-wave-close.md). Owned cases MD4-T16, MD3-D5, MD5-A12, W36-I14. Final-boundary reruns at EB3, EB4, EB5, EB1 as P15 lists. The Tracks B to D Human Experience Review, the advisory Guided Progress Review result, and the readiness report with its optional experience handoff. No result yet.

## P16 Checkout Path Claim Release and Reclaim

Planned: A111 to A118 in [P16](16-checkout-path-claim-release.md). Owned cases MD10-K1 to MD10-K26 (EB1, EB8). The reader inventory at the branch head. No result yet.
