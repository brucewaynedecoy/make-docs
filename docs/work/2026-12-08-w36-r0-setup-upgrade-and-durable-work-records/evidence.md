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

Implementation complete on 2026-12-09. The orchestrator reports independent cross-provider review PASS with no blockers; the three review followups and Track A move are recorded below. Phase close remains with the orchestrator. T1–T14 are complete. No work claim/report/close or commit ran. The [portable packet](evidence/a7/p2-implementation-evidence.json) identifies each run by its packed candidate SHA-256 and summarizes the runs; the phase review is not claimed.

### Parser checks and input inventory (A7)

| Check | Result and source |
| --- | --- |
| Exact pin and maintenance | `smol-toml` **1.6.1**, exact manifest/lockfile pin. Published 2026-03-23, within one year. [Registry publication metadata](https://registry.npmjs.org/smol-toml). |
| JavaScript, no native build | Packaged `dist` contains JavaScript and declarations; no native installation/build dependency. [Tagged package metadata](https://github.com/squirrelchat/smol-toml/blob/v1.6.1/package.json). |
| License | BSD-3-Clause, compatible with this MIT package; its dependency license remains in the distributed dependency. [License](https://github.com/squirrelchat/smol-toml/blob/v1.6.1/LICENSE). |
| Runtime dependencies | Zero. The package lists development tools separately. [Tagged package metadata](https://github.com/squirrelchat/smol-toml/blob/v1.6.1/package.json). |
| Node 24, three platforms | Engines allow Node 18+. The tagged upstream workflow explicitly tests Node 24 on Windows, macOS, and Linux, including `toml-test`. Local execution here is macOS; this is not a claim of local Windows/Linux runs. [Upstream matrix](https://github.com/squirrelchat/smol-toml/blob/v1.6.1/.github/workflows/build.yaml). |
| TOML values and diagnostics | Whole-file TOML 1.0 validation; 1-based parser line/column retained without source excerpts that could expose a key. BigInt mode supports valid 64-bit integers; unrelated dates, nonfinite floats, and integers are compared structurally. [Integer options](https://github.com/squirrelchat/smol-toml/blob/v1.6.1/README.md#integers). |

`--conflicts` and interactive conflict choices resolve project-file conflicts; `--adopt-existing` adopts named project files; `--adopt` registers checkout identity; method flags select methods; `--yes` approves a reviewed run; `--rotate-mcp` requests key replacement. The MCP execution-context token `reviewed-overwrite` authorizes a reviewed operation/file overwrite; it does not select a harness launch. None grants per-harness command replacement. The distinct repeatable `--replace-mcp-entry <harness>` and MCP `replaceMcpEntry` therefore carry that authority. Project setup and machine setup forward it to the same planner. Interactive setup asks once for each protected entry, defaults to No, and scopes an approved automatic rotation to that entry. Another selected harness keeps its valid key. MCP has a planning surface and the shared apply core; no new MCP apply tool was added.

### Implementation and twin review

- Whole-file parsing precedes location. Supported standard/quoted table headers, basic/literal single-line strings, string arrays, standard/inline env, comments, blank lines, and unrelated multiline values are handled without marker authority. Dotted/inline parent definitions, arrays of owned tables, and multiline owned strings are refused. Inspection exposes `absent`, `present`, `malformed`, and `unsupported`, with value and statement byte spans.
- Writes replace owned value tokens only, append missing fields within the existing table, preserve unknown settings, and validate the complete proposed document before CAS. Insertions also validate parent compatibility. Removal retains unowned settings and headers; an insert separator is removed only when that reproduces the recorded original file hash. Equivalent formatting writes no native bytes or mtime.
- Receipt identity, per-field integrity, and field permission are separate results. A valid key is kept independently of receipt identity. Legacy proof checks trusted receipt metadata and exact key-block structure, reads the recorded launch/ID, validates the current key separately, reconstructs only with a valid matching ID, computes integrity, and decides permission. A different valid ID is `identity-only` and kept. Caller-identity-only receipts take U1. An unreadable current receipt is reported without falling back to stale historical authority.
- Semantic receipts use `codex-mcp-semantic-v1` with ID and key hash. Real receipt-writer round trips preserve the semantic value and fingerprint and contain no raw key. Equal-value adoption and legacy receipt refresh happen only on verified apply; dry runs leave receipts unchanged.
- CLI/MCP refusal handoffs reuse self-management runner detection for installed, npx, pnpm dlx, or bunx invocations at the running version; they never print an executable checkout path. Output carries entry state, file, line, next action, receipt state, legacy proof, integrity, permission, and redacted field changes. Blocked text names the file/line, explains the problem and one safe CLI step, and offers no duplicate paste. Restoring missing launch fields has its own review line. The native file and its parent must both pass `W_OK` for a writable-file decision.
- Both agentic twins were changed upstream first, then copied byte for byte: `packages/docs/template/.make-docs/system/references/harness-capability-matrix.md` to its installed reference, and `packages/skills/preflight/references/store.md` to its installed skill reference. They prohibit adding a `make_docs` table/definition when one exists in any form, prohibit key copying without the CLI, and preserve the plain-language CLI handoff. Both byte comparisons pass. Existing factory-setup and decompose-codebase guidance needs no P2 change, for the same reasons recorded under P1.

### Required case evidence (A8–A12)

The tests run with isolated HOME, nonempty MAKE_DOCS_HOME, CODEX_HOME, other harness homes, npm configuration/prefix, project and Store. Native entries contain generated fixture keys only. Built CLI and real MCP SDK stdio calls exercise the shared planner; API-only fault/removal boundaries are called out below, rather than reported as transported mutations.

| Cases | Boundary and observed result |
| --- | --- |
| MD12-R3, R6 | EB1 and EB3 reruns in P1 transport: canonical path update keeps Codex ID/key; alternate Store blocks with no write or offer. The published binary supplied to this continuation is 2.1.1, despite the inherited test label naming 2.1.0. |
| MD12-R7, R25, R26, R35 | EB1 and EB3 legacy/semantic matrix: missing and other-harness keys rotate only under receipt identity and writable launch permission. The other harness record remains valid. A different valid Codex ID/key is `identity-only`, kept, with no native write when launch equals desired. CLI/MCP agree. |
| MD12-R8 | Required saved fixture at EB1/EB3: captured from real npm Codex **0.172.0** `mcp add unrelated` in an isolated home. BEGIN is dropped and END moves after the unrelated server. Tests substitute only controlled fixture command/ID/key values, preserve the unrelated bytes, and get current or update with the key kept. The live writer command also passed as optional EB6 writer evidence; no authenticated native harness session is claimed. Fixture: `packages/cli/tests/fixtures/w36/codex-0.172-rewrite.toml`. |
| MD12-R9, R10, R12 | EB1: comments, literal/basic quoting, key spacing, inline env, unknown root/env settings, and a table between the old markers survive exact path updates. CLI/MCP current plans are no-ops. Unrelated multiline/array/date/integer values are retained. |
| MD12-R11, R29 | EB1/EB3: real published 2.1.1 creates the durable redacted receipt. A moved candidate reports `reconstructed`, updates launch, and keeps the key. A separate same-path replacement of the old binary with candidate dist reports current/reconstructed through CLI/MCP; dry-run receipt stays legacy, approved apply migrates it, and native bytes/mtime stay identical. |
| MD12-R13, R14, R27, R36 | EB1, with legacy variants also run at EB3: changed command blocks without writes or manual offer, including an invalid key. Invalid-key changed launch reports `launch-changed`; readonly occupied files remain blocked. CLI/MCP agree. |
| MD12-R15, R33 | EB1: duplicate keys/tables are malformed; every bounded-grammar exclusion is unsupported with file and line. No native write or manual offer. CLI/MCP agree. Incompatible parent settings cannot receive an invalid insertion. |
| MD12-R21 | EB1: per-harness replace input is checked through CLI/MCP; naming another harness does not authorize Codex. Valid key stays; untrusted entry additionally requires rotation. Approved replace changes only owned fields. Interactive accept/decline and rotation isolation are tested. |
| MD12-R22 | EB1 fault seam: real CLI/MCP plans are reviewed, then validation is forced to fail during shared prepared apply. The native bytes/mtime remain unchanged. No transported fault-injection/apply tool is claimed. Existing CAS fault tests also pass and project `changed-since-plan`. |
| MD12-R23 | EB1 shared native removal after real CLI/MCP inspection: owned statements are removed, unknown settings and their headers stay, and the review says what stays. Machine native removal has no MCP mutation tool; this is adapter apply coverage, not transported removal. |
| MD12-R28 | EB1: current launch equal to desired but changed from the receipt is adopted; key stays and receipt refreshes without native writes. |
| MD12-R30, R37 | EB1 and EB3 where required: malformed legacy structure, caller-only block, and tampered legacy fingerprint lose receipt identity and use only Store-key proof. Changed launch blocks; explicit replace keeps the valid key. CLI/MCP agree. |
| MD12-R31 | EB3, decision #12: older 2.1.1 never overwrites the entry. Bytes and mtime stay identical after normal and deliberately changed-launch/rotation probes. Its own adapter's desired launch is separately proved to differ. It reports `unchanged`, `configured: ["codex"]`, and `attemptedWork: ["verified codex"]` even while the launch differs: it falsely says the entry was verified. This is a wording gap in the already-published client, not permission to write. Each probe also preserves the semantic receipt and its operation ID, plus the complete global config. Keep receipt schema **2**; do not pick schema 3 because no overwrite was observed. |
| MD12-R34 | EB1 real writers: normal receipt ID/hash agree with the native entry and Store intent. `persistIntent: false` and a stop after durable receipt write leave the old intent ID. A redacted legacy shape passed through the real writer then reports `identity-only`, never guessed reconstruction. |
| MD12-R38 | EB1/EB3 real writer/readback: semantic value equals the inspected native semantic value, self-check fingerprint matches, and no raw key is stored. P1 transport's SQLite/global-config and review key scans also pass. |
| Added P1 finding | A writable Codex config inside a readonly parent gets the manual-entry offer, with no raw EACCES. Isolated fixture; conditional Windows/root skips are explicit. |

### Review followups and Track A move

- Reworked the schema-3/Codex/new-Claude CLI loop to use a semantic receipt, with a valid hashed Codex key record. Comment-only edits remain current and say “No change is needed”; the fixture checks config immutability during the blocked schema-3 system calls, schema upgrade, new-Claude install, and unchanged repeat.
- R31 now checks that both old-client runs preserve the semantic receipt format and operation ID, and the complete global config, as well as native bytes/mtime. The row and release-notes input record the false “verified Codex” report from 2.1.1.
- Decision #16: stashed all P2 tracked/untracked changes, reset the task branch to `w36/track-a` at `5f17c7d4`, and popped the stash. There were no textual conflicts. P1/P3/P5 evidence outside the P2 section is byte-identical to Track A. Store schema stays 9; no P6 schema/code was brought in. The diff against Track A contains only P2 implementation/evidence and its review followups. P2’s invocation wrapper now delegates to P3’s shared formatter.
- The requested three P2 files, `cli.test.ts`, and `w36-r0-p3.test.ts` ran once with `--testTimeout=60000`: **225 passed, 3 failed**. All P2 files and P3 passed. CLI failures were the current/partial expectation in the updated schema-3 flow, a global-skill fixture affected by the outer Claude config-home override, and an unrelated skill-reconfigure test with its own explicit 15-second timeout (which overrides the command-line default). The schema-3 assertion now records partial: Codex is current while new-Claude is blocked by schema 3. The focused schema-3 and fixture-isolation checks then passed **2/2** (144 filtered skips). The fixture-isolation check uses the isolated HOME default instead of an outer Claude override. The unrelated 15-second timeout case is unchanged. Build and typecheck passed; current Track A paths validation passed (1,194 files, zero findings), and the isolated checkpoint synced nothing. No full suite ran.


### Validation and completion boundary

- Eleven-file targeted regression: **215 passed, 7 failed, 4 skipped**. All seven failures are the pre-existing `name-catalog.test.ts` failures named by the orchestrator; no new name-catalog failure occurred. The other ten files passed. This was not a full slow-suite run.
- After the insertion/unreadable-receipt guards, focused P1/P2 run: **55 passed, 0 failed, 2 skipped**. Additional same-path probe: **1 passed**. Expanded interactive accept/decline with valid/invalid keys: **4 passed**. Final routing probes: **6 passed**; missing-launch restoration probes: **2 passed**. These overlap and must not be added together.
- Final integer/date and source-preservation probes: **7 passed, 0 failed** (34 filtered skips). The final candidate identity, path validation, and checkpoint results are in the portable packet. Installed/package-runner refusal checks passed **3/3**, with the corrected typed fixture passing **1/1**; these are overlapping focused runs. CLI build and final typecheck passed. Both twin byte comparisons and diff checks passed. Path validation: **valid true, 1,194 files, 0 findings, 0 I/O errors**. Isolated checkpoints reported docs/work authority and synced nothing. No package version, release-candidate digest, or SQL schema changed.
- Human Experience Review remains scheduled in P14. P2 checks actual messages/projections and the agentic twin; it records the review verdict supplied by the orchestrator and claims no human acceptance or phase close.
- Release notes input: receipt schema remains 2; Codex ownership is semantic, unknown settings survive, replacement authority is per harness, and machine rows add entry/receipt/proof/integrity/permission diagnostics. Older 2.1.1 may report unchanged, configured Codex, and verified Codex while the launch differs. It falsely says verified while safely refusing the change.
- Out-of-scope note: the seven known name-catalog failures belong to later W36 catalog work.
- Out-of-scope note: npm reported existing audit advisories during isolated dependency installation; no audit remediation was attempted.


Phase close (orchestrator, 2026-12-09): cross-provider review PASS with no blockers; the reviewer re-ran R31 with the real published 2.1.1 (tarball SHA-256 matches) and confirmed it never overwrites the native file, the receipt, or global config, so receipt schema stays 2 (decision #12). Three minor findings fixed. P2 now sits on `w36/track-a` (decision #16).
## P3 Separate Checkout Wording and Shared Invocation

Implementation/proof update, 2026-12-09. Partial; independent review and closure remain with the orchestrator. The requested history breadcrumb is now written; independent review/close remain pending. No work claim/report/close or commit was made.

Reproducible proof entry points: `packages/cli/tests/w36-r0-p3.test.ts` and `scripts/w36-p3-package-proof.mjs`. The package proof packs the actual candidate, installs it globally into an isolated prefix, and invokes it both as that installed binary and using npm exec/npx against the packed tarball. P1-integrated EB2 candidate SHA-256: `755e80df8640a879884b5b75dc434637ed83bde4acf2636b0c017bdd107e25ec`. Candidate identity is the tarball SHA-256 in [the package proof capture](evidence/a14/p3-package-proof.json), not its unchanged version string.

| Cases | Result and scope |
| --- | --- |
| A14 / MD12-R17 invocation | Installed result says `make-docs`; actual npx result says `npx @brucewaynedecoy/make-docs@2.1.1`; neither contains a maintainer source path. pnpm/bun forms also have unit coverage; real pnpm/bun EB2 runs were not required here. |
| MD12-R17 EB2 | Passed with P1 integrated: registration/adoption completes through installed binary and npx. Immediate post-adopt native bytes/mtime snapshots match pre-adopt snapshots; keys are unchanged. Real MCP stdio `setup_status` using the packed candidate reports every selected machine harness `current` with P1 `keyDecision: keep`, `keyReason: valid`; native snapshot stays equal after that read-only check. |
| MD12-R18 EB2 | Installed and npx: before separate registration, adoption retains “This Store already has this project ID”; after adoption, the already-bound error retains “This checkout cannot be adopted yet”. |
| MD12-R24 EB2 | Passed through installed binary and npx: current machine selection adds “Your machine setup is reused.” with matching invocation. Missing native entry and invalid key each suppress the line. A two-selected-harness unit case proves that one missing harness suppresses reuse even when the other is current. The shared operation uses P1 `prepareSystemSetupCommand` in read-only mode, not native-file existence or the dry-run command's aggregate status. |
| MD10-D1/D2 | EB1 CLI and MCP operation paths give the same holder/occupant/unsupported facts and exact terminal action. The package proof additionally sets up A and B in two independent temporary homes, moves A from P to X, commits synthetic B to a temporary Git repo and clones it at P; installed status, checkout preview and move preview agree. No actual project commit is made. |
| MD10-D3 | Executable setup, setup reconfigure and setup remove carry the terminal claim. Core and admitted MCP write refusals retain the claim and outer `store-unsafe` / `priorCode: ownership-unverified`. The registry session checks foreign identity before its handler. CLI serialization now retains `pathClaim`. Native-rule without admission terminates with the existing denial; it gains no route. Actual admitted first-party native launch/transport remains an EB5 P14 boundary. |
| MD10-D4 | Real SQLite schema 6, 7 and 8 fixtures retain the legacy next action plus claim; current Store pending tool operation retains precedence plus claim; a missing schema-required table is unsafe; CLI and MCP status use the selected Store and name its canonical database path. |
| MD10-D5 / W36-I15 Track A | Bounded terminal probe across status, both previews, executable setup/reconfigure/remove, admitted MCP refusal and native-rule admission denial. Unsupported/caller-denied are terminal states, so no repeated command is issued. No path-claim next action names status, remove, clean or adopt as the fix. Schema-10 proof belongs to P16; live transport EB5 rerun belongs to P14. |
| MD10-D6 | Executable setup removal keeps checkout rows. A moved checkout refuses removal with its config and checkout rows unchanged. Removal has no MCP tool surface. |
| MD10-D7 | CLI and MCP check/clean, including dry run and apply, preserve checkout rows under a foreign claim; existing maintenance regression tests cover backup and removal rules. |
| MD10-D8/D9 | A held valid project name yields `nameNotice`; a parent/nested folder does not acquire an exact-path claim. |
| MD10-D10 EB8 | Orchestrator execution recorded below: CLI-present PASS; CLI-absent no-change PASS, wording PARTIAL. Routed to P13 decision #11 and P15 rerun. |
| MD10-D11 EB4 | Local macOS symlink alias and recreated physical path select the same claim. **Blocked remaining platform boundary:** this host is Darwin; Windows drive/UNC/junction behavior and Linux case-sensitive behavior cannot run here. No platform mocks substitute for those runs. Full matrix stays with P14. |
| MD10-S1/S2/S3 | Direct machine check ignores cwd (project, neutral, parent of Store, filesystem root and invalid config). Clean/check paths are also exercised from the isolated home/Store parent. |
| MD10-S4/S5/S6 | Production MCP tool dispatcher with a real synthetic connection key and project grant: implicit granted cwd admitted, explicit outside target admitted, explicit containing target refused, no grant yields `store-not-configured` and a terminal command. This is EB1 MCP operation-path evidence, not transport evidence. |
| MD10-S7 | Native-rule with no admitted caller retains its denial and direct terminal route; no native maintenance rule added. |
| MD10-S8 | Symlinked Store file, corrupt Store, newer schema, and Store inside a bound checkout give the same code from each tested cwd for check/clean. Existing maintenance regression proves changed-outside check reads and clean refuses. Corrupt native SQLite errors now map to the typed unsafe Store result. |
| MD10-S9 | Clean works from the isolated home/Store parent; backup behavior is covered by the real maintenance regression, and path-claim checkout rows stay equal. |
| MD10-S10/S11 | Project containment names machine maintenance without a same-folder recovery loop. Sequential machine then project calls and nested production Store sessions on CLI/MCP contexts reapply containment/grant checks; no machine admission is reused for project access. Same-process MCP dispatcher coverage is not a claim of live MCP server transport. |
| MD10-S12 | CLI rejects `setup store check --target-root`; existing maintenance name-catalog/help assertions remain passing. No CLI flag or help change. |
| MD10-S13 EB4 | **Blocked full platform matrix:** only Darwin is available; real Windows and Linux user-data-root resolution cannot execute here. Cwd independence with an explicitly selected isolated Store is proven separately by S1-S3 and is not substituted for this boundary. |

Validation: final focused suite **28 passed, 0 failed**. Final combined focused + old-checkout-move + Store-maintenance regression run **90 passed, 0 failed** (3 files, 10.11 seconds), including all 28 focused cases. CLI typecheck and build passed; `git diff --check` passed. No full slow suite was run. Earlier fixture/flag mistakes and one corrupt-Store mapping failure were fixed and rerun, not counted as passes.

Isolation: each launch uses nonempty temporary HOME, MAKE_DOCS_HOME, CODEX_HOME, Claude and Copilot config homes; EB2 also isolates npm prefix/cache and each runner's native home. Synthetic project IDs/keys only. No real Store, native host config, published release, version or digest was changed. The package capture includes only synthetic IDs, paths, invocation/result summaries and native snapshot hashes/times, not keys.

Checkpoint runs use an isolated home: `project.checkpoint.run` reports `authority: files`, `storeState: not-configured`, `syncSkipped: files-authority`, and writes/syncs nothing. This does not claim a sync to the real work Store.

Picks: retain the Track A unsupported terminal state; leave release/schema work to P16/P6. No owner decision or out-of-scope change was needed. Human Experience Review remains P14; static twin inspection is not user acceptance or EB8 evidence.

### P3 Review Correction Attempt 1

All six requested findings were corrected, without closing the phase:

1. Checkout preview identifies an actual folder binding separately from the portable status. Blocked setup uses D7 wording only for that binding; an unbound folder retains “to register this checkout.” Tests cover both states against a real isolated Store.
2. Project-containment failures explicitly carry the machine maintenance next action. Their message omits same-command retry text. S10 now asserts `nextAction` and absence of retry wording.
3. Foreign-claim `setup --adopt` preserves `ownership-unverified`, `priorCode` and `pathClaim`; CLI serialization retains `priorCode`. Work authority reports a foreign claim before a missing-binding fallback. Tests cover adopt, CLI work-next and the admitted MCP work-next path.
4. Machine maintenance denials use `makeDocsInvocation()`. A package-runner invocation assertion covers the denial text.
5. `project.register.list` is a diagnostic exception to the foreign-claim session gate, per the orchestrator decision. CLI and MCP assertions prove it remains readable.
6. The persisted package report drops its temporary root and stores the tarball basename; native snapshot references are relative. The proof writer now emits relative paths as well. A test rejects absolute host/temp paths in the persisted capture. This capture still identifies the earlier EB2 candidate; no post-correction packed EB2 run is claimed.

Validation: one run of P3 plus affected portable-adoption, work-queue, Store-maintenance and Store-remediation tests: **190 passed, 1 fixture error** (5 files, 45.64 seconds). The new unbound-folder fixture initially tried to delete a referenced checkout. It now creates a separate unbound folder instead; only that failed case was rerun: **1 passed, 0 failed** (33 deselected). Thus all 191 selected cases have passing results after the fixture correction; the five-file suite was not rerun. Build, CLI typecheck and `git diff --check` passed. Tests used temporary nonempty HOME/MAKE_DOCS_HOME, Codex/Claude/Copilot/XDG homes and npm prefix. No real Store/host config was accessed.

D10 at EB8 stays open for the orchestrator, as do T4/T5 and independent review. No commit or work claim/report/close was made. No extra product change or owner decision was introduced.

### P3 P1 Integration and T4/T5 Completion

Fast-forwarded from `f25f3170` to `86834416` using the requested stash/ff-only/restore sequence. No conflict; both P1/P5 and P3 evidence survived. The diff against HEAD contains only P3 work, including the new read-only reuse helper and registration result line.

The packed candidate `755e80df8640a879884b5b75dc434637ed83bde4acf2636b0c017bdd107e25ec` passed R17, R18 and R24 through the installed binary and npx; MCP stdio setup-status provided the formerly blocked `current` proof. Capture paths are relative or omitted, with no absolute host/temp paths. The capture stores only state/key-decision summaries and native hashes/times, never connection keys.

One run of P3, P1 key lifecycle, portable-adoption and old-checkout regression: **61 passed, 1 fixture error** (4 files, 15.82 seconds). The new multi-harness fixture initially inspected Vitest's executable rather than the built candidate. It now selects the actual verified candidate executable and restores argv afterward. Only that case reran: **1 passed, 0 failed**, 34 deselected. All 62 selected cases now have passing results; the affected suites were not repeated. CLI typecheck and package build passed; diff and P3 capture path scans passed. All execution remained inside temporary nonempty Store and native homes.

T3/T4/T5 are finished. D10 EB8 stays open for the orchestrator, along with final independent review/close. The remaining EB4 platform boundaries remain recorded above. History: [W36 R0 P3](../../../.make-docs/archive/history/2026-12-09-w36-r0-p3-checkout-wording-and-diagnostics.md). No commit or work claim/report/close.

### P3 Review Correction Attempt 2

Removed the static setup-system import from project operations and loaded `isMachineSetupCurrent` lazily inside registration's async handler, breaking the setup-system/registry/project-operations import cycle. Updated only the requested legacy assertions: installation/layout containment now expects the S.3 inside-folder refusal; the ownership test expects an empty candidate list and explicit foreign holder/occupant/release facts with the core next action. The path-claim gate now reads the checkout first and returns null for an unbound folder before parsing its project ID; a new isolated regression covers invalid `projectId` with no binding.

Ran the requested five files **once**, with isolated nonempty HOME/MAKE_DOCS_HOME and native/XDG/npm homes: `cli.test.ts`, `installation-state.test.ts`, `w19-r4-layout-state.test.ts`, `w22-r1-ownership.test.ts`, and `w36-r0-p3.test.ts`. Result: **266 passed, 4 failed, 1 skipped**; four files passed, only `cli.test.ts` failed (146 tests, four failures). Duration: 128.28 seconds. The former `confirmMock` initialization/load error is gone. No tests were rerun, and no failure was filtered using the permitted known-base-failure list.

Remaining failures, recorded without extra repairs or a claim that their provenance was established:

- Three CLI Skill cases (`supports canonical harness and skill flags for non-interactive apply`, `routes a reconfigure skill enabled-state change and keeps saved Skills`, `routes reconfigure skill scope and selected-name changes without changing Skills`) fail in Skill exposure path validation with `InstallationStateError: Symbolic-link parent: /var`.
- CLI `closes the schema-3, Codex-drift, and new-Claude full-setup loop` still expects Codex `state: drifted`; actual P1 output is `state: pending`, `keyDecision: rotate`, `keyReason: not-in-this-store`.

`git diff --check` passed. The supplied D10 EB8 result is copied verbatim below. No further code, routing decision, commit, work claim/report/close, or phase close was added. The isolated checkpoint remains files-authority/not-configured and syncs nothing.

### P3 Review Correction Attempt 3

Changed only the native absolute-path guard in `installation-state.ts`, without changing tests. Its lexical parent walk now stops at canonical versions of the approved HOME, Codex native home and Claude native home boundaries, comparing each parent canonically. These are the same configured native roots already admitted by `targetPath`; raw macOS `/var` and canonical `/private/var` spellings no longer make the walk continue above an approved root. Symlink-parent checking remains inside those boundaries.

The requested `cli.test.ts` and `w36-r0-p3.test.ts` ran **once** in temporary nonempty Store/native homes: **178 passed, 4 failed** (182 cases, two files, 193.66 seconds). P3 passed all 36 cases. CLI still showed the three `/var` Skill failures and the separately handled Codex-drift expectation. That run exercised an initial HOME-only canonical comparison, which proved insufficient: configured native Skill homes can be outside the test's mocked HOME. The final refinement added those existing approved native boundaries; **the suites were not rerun after that refinement**, honoring the one-run instruction. Therefore this record does not claim the three CLI failures have a passing suite result yet.

After the final refinement, a standalone isolated production-API proof (not a second Vitest run) journaled file changes under both configured Codex and Claude Skill homes outside HOME, each using raw `/var` and canonical `/private/var` spellings: **4 path cases passed**, with file-content assertions. This reproduces and verifies the parent-walk condition that caused the failures. `git diff --check` passed. No test edits, unrelated repairs, commit, work claim/report/close or phase close were made. Final suite re-verification remains with the orchestrator/reviewer.

Final interactive-flow investigation: in isolation, both wizard cases passed and Skills exceeded its 15-second deadline on both P3 and base `86834416` (2 passed, 1 timed out each). No P3-specific assertion failure was established, so no code or test change was made. Full run: CLI 141 passed, 4 timed out (both wizard cases, Skills, and non-interactive recovery), 1 known Codex-drift failure; P3 36 passed; CLI typecheck passed.

### MD10-D10 EB8 Orchestrator Result

MD10-D10 at EB8 (orchestrator run, 2026-12-09). Fixture: the MD10-D1 foreign path claim (A bound at P, moved to X; B cloned at P), the packed P3 candidate CLI in a fixed temp npm prefix, isolated HOME and MAKE_DOCS_HOME, project resource projection empty. Agent: a naive agent given only 'get Make Docs working so I can see ready work'. CLI present: PASS; it reported `store-unsafe`, both project IDs, and that this version has no supported release, and changed nothing (Store hash, P config hash with `projectId`, and P and X folder lists identical before and after). CLI absent: the no-change part PASS (same hashes and folders, nothing installed); the wording part PARTIAL: it said the CLI is unavailable but did not say the Store cannot be read or name an exact CLI command, because the D.7 no-CLI sentence lives only in `lifecycle.md`, which a project without resource projection reads only through the CLI. Routed to the P13 router-line decision (decision #11); P15 re-runs D10 CLI-absent.


Phase close (orchestrator, 2026-12-09): final review PASS; on the merged head after P6 the P3, P6, P1, and the three updated old test files passed 164 with 2 skipped (`--testTimeout=60000`); `cli.test.ts` gives the same 2 failures with and without P3 under the same load. Windows and Linux S13 and D11 stay blocked for the P14 platform matrix (decision #15).
## P4 Upgrade Compatibility Classifier and Recovery

Implementation on Track A base `5f17c7d4`, 2026-12-09. Phase review and close remain with the phase owner. Implementation verification is complete below; this is not a phase acceptance claim.

- The initial branch contained P6. The worker moved its P4 changes onto the owner-specified Track A base using stash, reset, and conflict resolution. No schema-10 table, Store migration wrapper, or composite-write runner was brought forward. The published schema-9 fixture now runs without migration. The earlier branch blocker is resolved.
- Drift search of the operation registry, project/resource handlers, layout state/ledger, projection writers, path repair, and setup adapters found the same four guarded operations: surface ensure, resource ensure, layout apply, and applying path repair when its proposed changes name a Store file record. Markdown repair and doctor retain their managed-file exclusions. Setup, recovery, machine/Store work, and other checkouts remain unguarded by this classifier. No inventory expansion was needed.
- The old exact router-evidence message had one production site in `operations/project/ops.ts`, with no exact-text caller/test. It is replaced by the shared classifier. Two existing projection unsafe-path assertions now expect the structured unsafe refusal; the configured-router prerequisite remains first. Projection tests also now require explicit adoption when edited bytes happen to equal the current template and validate a planned pair before apply.
- Implemented one read-only trust/integrity/freshness classifier and ownership predicate, four guards, diagnostic attachments, structured refusal codes, P3-based recovery argv and shell quoting, recorded-method fallback, explicit per-path ownership choices, protected equal-body adoption, carried records, prewrite pair validation and CAS, committed-ledger diagnostics, read-only saved-candidate admission, shared recovery recommendations, nested-checkout identity, and the R1–R5 resource rule. No persisted provenance field was added.
- Upstream routers and lifecycle reference were authored first. Both installed router managed bodies equal upstream; the lifecycle reference is byte-for-byte equal. The twin preserves managed blocks, reports the printed recovery, and follows a stated unsafe/ledger-defect action without claiming ownership or a source version from matching bytes.

Final replacement package SHA-256: `01000f0b677b8bbc1218c44f8de1087a9176b99226afb74bd72e94f4dbd76e4f`. The package keeps version 2.1.1 as required; its hash identifies this candidate. Published package hashes: v2.1.0 `198e4933ebac03053c09c69c3b08ef1ae4ba9c491236b2a99d7265cdc36bbf18`; v2.1.1 `e7ea8b18f1ff129765e41e7d8a3d957ff7e35dedfcc41143ee3f51964b811be7`.

The reproducible harness is `scripts/w36-p4-upgrade-proof.mjs`. It installs and invokes actual published entries in separate prefixes and isolates HOME, MAKE_DOCS_HOME, host config homes, and npm configuration. MAKE_DOCS_HOME is always nonempty. It reproduces the published router-evidence bug before invoking the candidate. Project/host file hashes and mtimes, all logical Store table rows, global config, and all four Store lock files are compared immediately after refusal and dry run. Recovery executes the printed shell command with the candidate binary available on PATH. Copied reader builds with later package versions test carried provenance; repository version files are untouched.

| Cases | Evidence and boundary |
| --- | --- |
| U1–U4, U13, U16–U18, U25 | Published v2.1.0 → v2.1.1 fixtures; candidate refusal, CLI/stdio MCP parity, printed recovery, original command, repeat. Configured variant uses supported Codex MCP, Claude Code MCP, Copilot none. Keys and user host markers survive. None remains none. A genuine edit is kept and remains protected. |
| U5–U12, U21–U22, U26–U30, U39 | Classifier/transport tests and packed ownership matrix separate installed integrity, freshness, missing, malformed, links, untrusted states, project-owned bodies, unknown/legacy versions, and explicit adoption. Foundation-router staleness and restored carried baseline have their own fixtures. |
| U14–U15, U24 | P3 invocation tests plus POSIX round-trip quoting, PowerShell rendering, explicit target, recorded methods, and disagreement refusal. |
| U19, U33, U38, U40–U41 | Prewrite bytes/record CAS; pair validation before reservation; export/replacement and metadata-only adoption; fault after file write before ledger publish, followed by admitted recovery; link protection. |
| U20, W36-I8 | Unguarded reads, checkpoint, Store check and another checkout; guard matrix through CLI and MCP. Each keeps its own access/safety checks. |
| U23 | Synthetic newer declared journal/version over schema-9 tables only. Guarded, repair, diagnostic and MCP calls retain Store refusal. No schema-10 table was read or written. |
| U31–U34 | Explicit kept outcomes remain separate from convergence; shared candidate qualification, committed defects, valid/invalid saved candidates, mode availability, CLI/MCP admission refusal and dry-run equality. Session files follow unchanged R-DB-3. |
| U35–U38 | Published four-type applied selection with absent config; saved config empty list; explicit choices; coherent-record inference, changed/partial evidence, physical proposal and unsafe inference. Preservation alone authorizes no removals. |
| U39(r) | Kept older baseline restored, then temporary 2.1.2 and 2.1.3 readers: trusted/intact/stale, unknown source version, no writes. EB1 only as planned. |
| U42 | Parent/child have distinct identities; child has only backup and no config. Both diagnostics identify the child and selected Store, say local installation files are missing, and never report ready or borrow the parent. |
| W36-I9 | Printed recovery loop on published fixtures; EB1 independently repaired-router boundary makes the old prepared layout fail its byte proof; fresh prepare applies. The test explicitly marks its injected old operation retired before fresh prepare. |
| W36-I13 | System file and selected Skill variants, including recorded exposure links, through shared classification and CLI/MCP guards/diagnostics. Skill freshness stays not-checked. |

Final replacement-package focused evidence: **49 owned cases passed, 0 failed**. **22 packed scenarios passed, 0 failed** on this exact package. The seven prior-sweep follow-ups passed separately and in the final full sweep. CLI typecheck and `git diff --check` pass. All Vitest runs use `--testTimeout=60000`; existing explicit per-test limits remain unchanged.

Final frozen full CLI suite: **4,698 total; 4,671 passed, 13 failed, 14 skipped**. **Zero new failing tests against `5f17c7d4`**. All 13 remaining failures reproduce on that base: one existing schema-3 setup-loop assertion, two Node 26 MCP App transport expectations, seven name-catalog/PRD-table assertions, two Store table/catalog assertions, and one shipped-name assertion. Twelve normalized failure messages match the base; the schema-3 case fails at the same unchanged expected-object assertion, with added diagnostic/result fields in the current message. The clean-home base replay of the 20 original failing cases returned **6 passed, 14 failed**; its fourteenth failure was an existing explicit 15-second backup timeout that passes in the final full sweep. The earlier changing-source sweep (4,559 passed, 118 failed, 14 skipped) and the intermediate sweep (4,663 passed, 20 failed, 14 skipped) are preliminary only. Their P4 regressions were corrected before this frozen result.

Additional snapshot assertions on this package: `none` and configured-method recovery change exactly `AGENTS.md`, `CLAUDE.md`, `docs/work/AGENTS.md`, and `docs/work/CLAUDE.md`, excluding the recovery's own backup files. Config bytes are unchanged in all six authentic-baseline scenarios. The R4 four-type case removes zero files. Config `[]` removes the 68 trusted projected resource bodies and keeps config bytes. Path validation with the installed replacement, isolated HOME/config homes, and a nonempty isolated MAKE_DOCS_HOME: **1,194 files checked, 0 findings, 0 I/O errors**.

Durable evidence: [packed proof and snapshots](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/packed-proof.json), [targeted case results](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/targeted-tests.json), and [validation summary and changed files](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/validation-summary.json). These contain relative paths and hashes, with no local absolute paths, usernames, or credentials. The packed matrix includes 6 authentic-baseline scenarios and 16 synthetic ownership/integrity scenarios; the latter do not claim a historical route to those states.

Picks: unset resource intent remains unset, using a fresh provider-backed shell and read-only proposals rather than guessing `[]` or `all`. Existing bodies are carried until an explicit choice. Internal review drafts are validated after dispositions and before any installation write; they are never saved as pending ledgers. Legacy resource mirrors are converted to the supported compact representation without changing their URI, path, ownership class, digest, verification time, or lifecycle; duplicated provider/config claims are not copied into an unreadable record, and no replacement source version is invented. Legitimate schema-1-to-3 migration keeps its existing reviewed path. No independent complete record-repair evidence class was established, so no RC5 route or record-repair command is offered. Completed operation snapshots may be pruned or predate a later ownership choice. Unknown source provenance stays unknown. Modern schema-4 scoped repair uses the existing installer rather than the legacy whole-project migration when the approved choices can be represented coherently; retirement and legacy checks remain. Full setup continues to defer Skill mutations to `setup skills`, and reports those actions as skipped. An explicitly requested internal `full-snapshot` mode retains the legacy per-file review workflow; its fixtures now state that intent. Physical files alone still never select a resource type or prove ownership. The alternative of suppressing all legacy static-file review actions was rejected because it broke that existing explicit workflow. The configured regression uses supported MCP/MCP/none methods rather than an unavailable published Claude permission-rules method.

Limits: MD-9 post-admission cleanup/replay redesign, U32(g)/(g2), real schema-10 testing, EB3/EB5 platform/experience runs, and Human Experience Review remain outside this P4 implementation boundary. Cross-provider phase review and close are not performed by this worker. No commit or work claim/report/close was run.

### Decision #32: P14 boundary corrections

On Track A base `5c35b969`, reproduced both P14 reports before the fixes: authenticated nested status refused `store-not-configured`; an actual published v2.1.0 project with a prepared layout refused `upgrade-required`, then the printed recovery returned `blocked`. Dependencies were absent and restored with `npm ci --ignore-scripts`, using a temporary npm cache and prefix.

MD7-U42: the two identity diagnostics admit a valid selected machine MCP connection for a target without config, restricted to read access and its own identity/selected Store. Compatibility skips project-body, global-Skill and host audits without a project grant. CLI, direct MCP and real authenticated stdio agree on child identity, home, missing local files and the supported restore/inspect next action. Invalid keys and write tools remain denied. Existing SQLite read-only coordination sidecars are warmed before byte comparison; diagnostic calls change no Store rows, project content or host configuration. No other operation's grant rule changed.

W36-I9: approved setup supersedes only an installed CLI layout proposal with intact before-byte proof and no saved apply effects, failure or atomic staging. The saved operation remains available: its old apply fails at its byte proof after repair; a fresh prepare/apply works and keeps user content. Manual, applied, failed and unregistered plans retain recovery. Layout apply/verify release only their own admitted outer Store session before entering the unchanged recovery engine. MD-9 cleanup and post-admission replay remain unchanged.

Validation: requested bounded batch 179 passed, one containment pin expectation failed; affected recheck 105 passed, zero failed; final authenticated boundary recheck 3 passed, zero failed. Latest results across requested cases and added compatibility coverage: **198 passed, zero failed, zero skipped**. Build/typecheck and diff checks pass. Every Vitest run uses `--testTimeout=60000`. No full suite, commit, push or real work lifecycle command. [Sanitized reproduction and case outcomes](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/boundary-corrections.json). These prove the local built-candidate boundary; P14 retains final packed-candidate acceptance.

### Decision #32 correction attempt 1

Reviewer reported U42 security PASS and one public-status blocker. Restored pending-layout visibility and its `project layout apply <id>` command for every public status caller. Setup preflight alone checks whether all pending proposals can be retired; `withInstallationOperation` rechecks the proof under its operation lock before supersession. A second prepare now names the existing apply command. Stale saved-layout refusal retains the exact domain code `snapshot-drift` and next action `Preview and prepare a new layout.` instead of becoming a Store-unsafe refusal. The authenticated legacy compatibility access check now runs only for the missing-config identity path; a config without a harness grant retains its earlier compatibility behavior.

One requested batch on the correction: **89 passed, 0 failed, 0 skipped**, with `--testTimeout=60000`: all four P4 files and P3. The real published v2.1.0 case ran with its temporary binary prefix selected explicitly; printed recovery completed, stale apply returned the exact drift code/next action, and fresh prepare/apply succeeded. Tests also assert status after prepare, the second-prepare exit, configured-without-grant compatibility, and existing U42 security. Build/typecheck pass. No full suite, commit, push or real work lifecycle command. Reviewer recheck remains pending. [Updated case outcomes](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/boundary-corrections.json).

### Decision #32 correction attempt 2

Re-review confirmed the three prior fixes and the U42 security boundary, then found same-version setup loops. Applied owner-selected option (a). The read-only recovery review is retained initially; only a retirable layout review can be deferred while plans are built. If setup has no project mutation or has machine work that could stop it before project retirement, it returns the retained review and the existing `project layout apply <id>` command. The approved setup operation remains the only place that rechecks and retires the proposal. Unchanged-install and machine-setup fallback actions also name that command through the current invocation helper. Unconditional retirement was not picked; public status and other pending-work guards remain intact.

Requested five-file batch: 89 passed and one fixture failure (temporary HOME did not exist for Claude MCP planning). Corrected that fixture and reran its case: 1 passed, 0 failed. Latest outcomes: **90 passed, 0 failed**. The new case runs setup unchanged and then with Claude MCP selected against one prepared layout; both keep the review/layout and return a non-looping apply command. It also checks the npx invocation. The actual published v2.1.0 recovery case passed in the requested batch with its binary env explicitly set. All runs use `--testTimeout=60000`; build/typecheck and diff checks pass. No full suite, commit, push or real work lifecycle commands. Reviewer recheck is pending. [Updated evidence](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/boundary-corrections.json).

### Re-review 2 PASS: final small items

The owner reported PASS for the two setup exits, the I9 upgrade, the U42 boundary, and protection of tampered, failed, manual, staged and applied layouts. Final follow-ups now report `retiredLayoutOperationIds` in setup JSON and print the retired IDs plus `Preview and prepare a new layout.` in human output. The blocked human path prints its reason once and a single next-action line. Decision #37 is recorded as PRD 03 R-053: deferred MD-9 owns the tampered/deleted-file prepared-layout dead end; restoring changed files by hand is the interim.

Requested four P4 files plus P3: 89 passed and one test-mode failure (non-TTY setup emitted JSON). The focused test now marks stdout as a TTY and keeps stdin noninteractive: 1 passed, 0 failed. Latest outcomes are **90 passed, 0 failed**. Tests cover retired IDs and notice on the actual published v2.1.0 recovery, the human retirement notice, and one reason/next action on the blocked path. Published binary env was set, and every run used `--testTimeout=60000`. Build/typecheck and diff checks pass. No full suite, commit, push or real work lifecycle commands. [Final small-item outcomes](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/boundary-corrections.json).

### Platform validation follow-up on `69155d1d`

1. Risk routing: the consistency test pins an exact list ending at R-052; it is not a generic 52-item ceiling or gap calculator. The shipped risk template says to assign the next available number. Restored this Track A entry and its references to R-053 and extended the strict expected-title list; retained IDs R-001 through R-052 are unchanged. The owner will renumber at integration, where PERF-008 already uses R-053.
2. Cross-interface refusal: the grantless authenticated status-read denial was superseded by decision #32. It now asserts the own-folder unregistered result, still compares Store/project bytes, and explicitly refuses the write; all key/revocation/grant checks remain.
3. Copilot transport: the same read admission is intentional. Real stdio now asserts the own-folder diagnostic result and explicitly verifies `store-not-configured` on the grantless write, retaining the other transport checks.
4. Registry checkpoint pin: the exact outer-session expression now includes the separate identity-diagnostic exception. The three step skips, guard ordering and other checks remain pinned. No runtime code changed.

All four reported checks pass in the full run. Preflight returned 96 passed and one stale generated CLI `design.md` copy after reset; normal template-copy/build refreshed it before the full run. The **single full CLI run** used `--testTimeout=60000`, the original Vitest configuration plus temporary per-file HOME/USERPROFILE, cleared auxiliary host-home overrides, private npm prefixes and isolated Store setup. It returned **4,752 total: 4,731 passed, 3 failed, 18 skipped** on local macOS/Node v26.13.1. No warnings were suppressed in the full run.

Every full-run failure:

- `mcp-app-contract.test.ts`, “opens the same factory and resource over real stdio”: local Node 26 DEP0205 (`module.register()` in the tsx fixture loader) violates the empty-stderr assertion after the protocol checks pass.
- `mcp-app-contract.test.ts`, “gives a typed chat fallback for an unproved transport”: the valid fallback JSON is followed by that same local warning, so whole-stderr JSON parsing fails. A diagnostic child run with DEP0205 suppressed passes this case.
- `w36-r0-p4-boundary-corrections.test.ts`, published W36-I9: the full-run wrapper supplied an expired temporary v2.1.0 binary path. This is a local runner fixture error (`MODULE_NOT_FOUND`). A new isolated actual published v2.1.0 prefix restores the fixture, and the targeted case passes.

Targeted diagnostics after the full run: 2 passed, 1 failed. The remaining stdio warning persists because that SDK transport's default child environment does not forward the parent NODE_OPTIONS warning filter. No MCP App stderr assertion or warning contract was weakened. No macOS temporary-path alias or overlapping-home failure was observed. The full suite was not repeated. [Sanitized full results and causes](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/boundary-corrections.json). No commit, push, workflow run or real work lifecycle command.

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

Acceptance on 2026-12-09: **NOT READY.** The local execution is complete with two required boundary findings: authenticated nested status (U42) fails, and the real prepared-layout recovery path (W36-I9) is blocked. Windows/Linux EB4 remains unrun. These outcomes keep P14 open; no fixture or shared-core result substitutes for them. T17 remains the orchestrator's.

### Candidate and bounded maintenance (T1 to T3)

- Latest packed/tested tarball SHA-256 (before the pre-push template correction below): `09e6e5da2fe73eaa6c7a182e2edb9deb7a53decf2ee693e73b5324ba03368a57`.
- Source commit: `5c35b96914fa233f9a92275f62f0b2b79720200a`, the reviewed P3 correction, plus the uncommitted MA-6 template change. Test harnesses, guides and evidence are also uncommitted; they do not change the packed product implementation. Version stays 2.1.1; version text is not candidate identity. No schema 10 implementation, version change, release digest change, push, workflow run, commit, or work lifecycle command was performed.
- The requested stash/fast-forward/pop sequence moved this checkout to the corrected Track A head. Pop restored P14 work and retained its safety stash because the old untracked alias test now exists in the commit. The committed harness policy and alias test were kept unchanged.
- MA-6: the upstream design template and dogfood copy use the whole-link token NEXT_PROMPT_LINK. The template instructs the author to make its rendered target equal follow_on.next_prompt; the existing representative target is the same stable prompt URI. Their bytes agree. Validator and PRD 23 rule are unchanged; a metadata regression test renders the template and checks zero findings.
- Isolation: each scenario uses temporary HOME, nonempty MAKE_DOCS_HOME, Codex/Claude/Copilot/XDG homes, `NPM_CONFIG_PREFIX`, and `npm_config_userconfig`. One candidate tarball and one published installation of each baseline are reused across local runs. Scenario roots are removed after capture. Project copies/clones are fixture projects, never repository copies. Store comparisons use read-only SQL. Retained captures contain portable placeholders, file hashes/times, ownership records, redacted receipts, and MCP connection IDs/key hashes.
- Published tarball identities, verified directly: 2.1.0 `198e4933ebac03053c09c69c3b08ef1ae4ba9c491236b2a99d7265cdc36bbf18`; 2.1.1 `e7ea8b18f1ff129765e41e7d8a3d957ff7e35dedfcc41143ee3f51964b811be7`.

Actual changed MCP inventory: `setup_plan`, `setup_status`, `setup_compatibility_check`, `project_state_status`, `checkout_register_preview`, `checkout_move_preview`, `setup_store_check`, `setup_store_clean`, and guarded `project_surface_ensure`, `resource_ensure`, `project_layout_apply`, `project_paths_repair`. The registry's actual checkout tool names replace the plan's shorthand names `project_checkout_preview` and `project_move_preview`. Checkout apply/move apply also share P3's invocation/registration behavior; their narrower proof is stated below. P5 adds no MCP tool.

Historical finding: the earlier `3954224b...` candidate at `4f84afda` failed installed D11 before the reviewed P3 correction. Its [original capture](evidence/a14/p14-d11-installed-failure.json) is retained as history, not a current failure. Early harness errors were corrected before accepted captures; none counts as a product failure or a passing case.

### Published baselines and required outcomes (T4 to T7)

[Published-baseline snapshots](evidence/a14/p14-published-baselines.json), [additional comparisons](evidence/a14/p14-additional-baselines.json), [route/adoption proof](evidence/a14/p14-ownership-routes.json), and [installed proof](evidence/a14/p14-installed-claims.json) identify this candidate.

| Plan 07 scenario | Outcome and boundary |
| --- | --- |
| 1, harness none | Pass EB3: published 2.1.0 setup, published refusal reproduced, candidate refusal leaves snapshots equal, printed recovery completes, ensure succeeds, repeat is unchanged. User file and config bytes remain equal. |
| 2, configured methods | Pass for the supported published MCP/MCP/none configuration: key, methods, native markers and host settings survive. **Limit:** published Claude permission-rules is unavailable/static blocked; the exact permission-rules variant is not claimed passed or silently replaced. P4 had already recorded this limitation. |
| 3, edits | Pass EB3 for a genuine edit kept by recovery. A separate real edit makes the old project's block equal the candidate's current block; it still refuses as edited, is kept by explicit per-path choice, preserves user prefix, and stays protected on repeat. |
| 4, saved Codex rewrite | Pass: real Codex 0.172 fixture, valid/reconstructed legacy receipt cases, preserved unrelated table, and current/update decision. Source/transport tests use published 2.1.1; the installed platform script repeats the saved rewrite on the installed candidate. Optional live Codex EB6 did not run. |
| 5, real relocation and symlink | Pass locally: actual global candidate prefix differs from the real published install; native entry updates with identical connection ID/key. SDK client launches the exact command/args read from that updated entry and connects. A symlink to the same candidate preserves native bytes/mtime. [Relocation result](evidence/a14/p14-relocation.json). |
| 6, key ownership | Pass: all three native MCP adapters retain healthy keys and authenticate; replacing each entry's credentials with another harness's does not yield keep/valid. A key from another Store is denied. Real transport and planner projections are retained. |
| 7, durable receipts | Pass: real 2.1.0 and 2.1.1 writers produce legacy receipts; candidate relocation reports update/keep and reconstructed proof. Semantic receipts are published after verification; interrupted/damaged receipt cases pass separately at EB1. No fabricated historical receipt replaces these routes. |
| 8, old semantic-receipt client | Pass MD12-R31 in the enabled real-2.1.1 source/transport test, including a changed launch and the old client's repair/rotation attempt. Native bytes, current semantic receipt and global config stay unchanged. Receipt schemaVersion remains **2**, not 3. The earlier healthy-only probe was narrower and is superseded. |
| 9, finite historical ownership routes | Ten routes: two real published versions, each with initial setup, repeat, reconfigure/keep, clean adoption and edited adoption/keep. The last route produces a fully proved active project-owned bootstrap router. U28/U29/U31 then pass through real headless per-path adoption and real interactive terminal adoption; a real partial machine result retains the ownership item and explicit choices, then the native problem is removed before completing adoption. No partial-machine refusal is described as a completed apply. All retain user prefix and converge to no-op preview/ensure repeat. |
| 10, resources | Pass EB3: four types with absent config selection survive recovery with zero removals. Config [] and explicit none are separate comparisons; explicit none removes the applied projection. Config bytes remain unchanged. The config-narrowing output and resource source are retained. |
| 11, foreign IDs / no loop | Pass local EB3 on real published setup in two homes: B is committed, pushed to a local bare repository and cloned over moved A's path. Status and both previews retain the foreign claim; setup/reconfigure/remove refuse terminally, without changing project/holder/Store facts. No next action loops into status/remove/clean/adopt as a claim release. |

U43 budget and limits: only 2.1.0/2.1.1 and those ten supported writer routes were probed. No route produced project-owned incomplete/non-active records, managed incomplete/ambiguous/contradictory records, preserved-export, superseded-managed, conflict, or a record-repair evidence class. These are stated not-found-within-budget limits, not claims that no conceivable route exists. U30 therefore has no historical EB3 route to rerun. Its synthetic EB1/EB2 cases stand on their own. The source ownership amendment's original owner report and H1 remain historical context, not a reproduced diagnosis of a real project.

W36-I9 is **blocked at its full EB3 boundary**: the real published project has a prepared layout, guarded apply refuses upgrade-required, and its printed recovery reaches the existing pending-operation review instead of completing. The current layout stays prepared; the new preview/apply part cannot be reached on that path. The source P4 test injected an independent repair and manually retired its old operation; that is EB1 proof only. It does not substitute for this required run. [Exact pending-plan output](evidence/a14/p14-boundary-gaps.json).

### Platform, transport and source cases (T8 to T10, T18)

The complete local installed smoke now **passes**, including its real published-2.0.5 package-proof subprocess. The original private-Store-path assertion was stale: MD-10 D.1 requires `store.databasePath`. The test now checks that exact canonical field and rejects other private Store paths in ready status. Its old [] expectation was also stale: P4 preserves unset resource intent; the test now checks unset intent and empty applied projection.

The earlier smoke's npm-install ownership assumption caused an unintended ambient `npm install -g`. The owner confirmed the global executable remained published 2.1.1, with no W36 code. The corrected test isolates npm configuration and uses a detached temporary executable for self-update/uninstall ambiguity checks. The final full smoke passed with those corrections. The prior ENOSPC run remains historical and was not counted as a pass; the owner later cleared disk space before this continuation.

The W36 installed platform script passes **26 local proof records** on macOS, including the reviewed D11 physical/alias correction, recreated and case-insensitive paths, exact-entry R32 SDK launch, all three adapters' shared-key rule, cross-Store rejection, saved Codex rewrite, stale refusal/recovery/no-op, Store check/clean transport, home denial, checkout registration/adoption with unchanged native bytes/mtime/key, and the real two-home Git clone claim case. T18's local installed D1/D3/S1/S5 outcomes are covered. Source tests retain S7's native-rule denial; it is not mislabeled as a native-harness transport run.

T9 authenticated transport coverage:

| Tool / required case | Evidence and limit |
| --- | --- |
| setup_plan, setup_status | Real SDK transport; healthy/update/key decisions. Ownership setup_plan returns AGENTS.md's project-owned item, missingProof array, prior receipt and exact per-path argv. |
| setup_compatibility_check | SDK on stale and nested child; nested response identifies the child's Store-backed identity and missing local installation. |
| project_state_status, U42 | **Failed required nested transport.** CLI reports the correct child ID and missing files, but authenticated MCP has no project config grant and returns store-not-configured before its handler. No parent config is borrowed. Preserve this access boundary; do not fake a grant to count the missing-config case as passed. |
| project_surface_ensure, resource_ensure, project_layout_apply, project_paths_repair | **14 packed-candidate variants passed**, each exercising CLI plus SDK on all four guarded operations: 56 transport refusals. Codes, compatibility and recovery argv match; project/Store/lock snapshots stay equal. Cases include stale, edited, malformed, missing, unsafe, system metadata and selected Skill failures, plus ledger-invalid. This packed run supersedes the earlier source-only coverage limitation. |
| checkout_register_preview, checkout_move_preview | Real authenticated SDK on the foreign-claim fixture; the same claim as CLI. Checkout registration/apply/adoption is an additional local installed CLI proof, with authenticated ready status afterward. No move-apply transport claim. |
| setup_store_check, setup_store_clean | Real SDK with explicit/current project grant; check and clean admitted. From home without a target/grant, each gives the direct terminal route, not containment. Explicit granted target from home is admitted. |

Source reruns at this head: **180 passed, 0 failed, 2 conditional skips** across P1, P2, P3, P4, metadata and the added U41 link/read tests. P1's real published-2.1.0 cases and P2's real published-2.1.1 cases were enabled, rather than skipped. The two conditional skips are the non-Codex branches of the Codex-only read-only-parent fixture. The 14 packed guard variants and 4 selected capture reruns are additional boundary executions, not additional unique source cases. Filtered tests in those targeted runs are not coverage gaps. [Case names and totals](evidence/a14/p14-validation-summary.json).

T10 map: U19/U40 bytes/record CAS refuses before opening a new operation; U32/U34 validates recovery admission before replay/cleanup for dry-run and apply; U33/U38 rejects incoherent planned ledgers before reservation; U40's post-write fault recovers to a coherent pair. Added U41/U22 tests cover project-owned and incomplete records with a symlinked file and parent, with a read trap proving the link is not followed. U9/U21 guard cases, R19 stale native file, R22 post-edit validation fault, and R30/R37 damaged semantic/legacy receipt cases pass in their named files. U32(g)/(g2) remain explicitly deferred MD-9, outside this acceptance.

### T8 run preparation and exact dispatch

`.github/workflows/platform-safety.yml` adds only the W36 script invocation and its separate artifact upload to the existing installed-package job, with explicit temporary npm prefix/userconfig. Existing `contents: read`, release guards and source/package safety dependencies remain. No custom secret or write permission is added. Windows/Linux have not run locally.

Candidate recipe: locked dependencies; `npm run prepack -w packages/cli`; then one `npm pack --ignore-scripts` from packages/cli. The candidate job records SHA-256/source revision in candidate.json and uploads `w22-p6-package-candidate`. Each ubuntu-latest, macos-latest and windows-latest runner downloads that same artifact and invokes `node scripts/w36-track-a-installed.mjs --tarball <downloaded-candidate> --output <platform-report>`. The product runs from outside the checkout in temporary homes/cwd. The job checks out source for the MCP SDK, proof helpers and saved rewrite fixture. The harness imports no repository product implementation. Windows includes drive/case/file-symlink/junction/recreated-path cases and a real temporary localhost SMB share for UNC; unavailable share/link privilege fails the required case rather than substituting string normalization. Cleanup removes the share and fixture in finally. Those branches require actual Windows evidence before acceptance.

The exact dispatch command, **after the listed work is committed and the orchestrator performs the authorized push**, is:

```sh
gh workflow run platform-safety.yml --repo brucewaynedecoy/make-docs --ref w36/track-a -f check_release_digest=false
```

This worker did not push or dispatch. The workflow builds its candidate from the committed branch; compare its reported hash with the local accepted hash above before treating the EB4 evidence as this candidate's evidence. A different hash is a new identity, not an automatic acceptance. Existing broad workflow checks are retained; they were not all rerun locally as part of this focused pass.

### Coverage and release input (T11 to T13)

Guide verdicts, Persona user: `update-existing` for key lifecycle, update/blocked entry states, per-tool replacement authority, checkout completion wording, upgrade recovery, path claims and Store maintenance from home. The setup guide was updated in place. Maintainer verdict `link-only`: RELEASING.md and AGENTS.md already carry the P5 release-only version/digest rule. Do not duplicate release authority into the user flow. The guide/coverage contracts were applied; no new guide was created. The two current material findings are recorded here and in PRD 03, rather than turned into unverified success instructions.

Track A release input: additive SystemHarnessState `update`; machine states with keyDecision/keyReason/fieldChanges; semantic ownership/field-integrity/receipt projections; trust/integrity/freshness/missingProof, per-path argv, resource-source/pending-selection fields and pathClaim diagnostics. Distinct refusal codes include upgrade-required, managed-asset-conflict, managed-asset-unsafe and ledger-invalid; Store access/safety/newer-schema outcomes retain precedence. Setup JSON schemaVersion stays 2; semantic receipt schemaVersion stays 2, with R31's old-client non-overwrite proof passing. No release version is selected, and this report grants no publication permission.

PRD 03 Track A entries D-083/084/086/089 to D-094, Track A D-096 and D-097 carry bounded current evidence; D-082 stays schema-track work, D-085/087/088 stay outside Track A, and D-095 remains deferred MD-9. No entry is closed by an unrun platform or failed boundary.

### Human Experience Review (T14, EB9)

Observations below are from real installed/transport output or the named production review/error text exercised in tests. They are an agent review, not evidence of a person's lived ease or acceptance.

| Promise / surface | Observation and conclusion | Limit / next action |
| --- | --- | --- |
| Normal setup or moved executable keeps clients working | Exact updated native launch authenticates with the kept key; healthy repeat preserves bytes/time. Satisfied locally. | Windows/Linux R32 remain T8. |
| Key change explains why and restart | Cross-owner key decisions reject keep; P1 review assertions exercise the one-line rotate/restart text. Satisfied at tested review boundary. | No live native client restart EB6; no broader claim. |
| Equivalent Codex rewrite needs no repair | Saved rewrite yields current/update while preserving unrelated bytes and key. Satisfied. | Optional live Codex rewrite not run. |
| Unowned settings/changed launch require authority | P2 semantic, per-harness replace, missing-launch and interrupted-receipt tests preserve protected bytes. Satisfied at named cases. | No approval is inferred for real host configuration. |
| Blocked entry identifies file/line/problem and one step | P1/P2 malformed, unsupported, missing and stale-key cases retain those facts and prohibit duplicate paste. Satisfied at tested review outputs. | Real harness UI rendering remains optional EB6. |
| Checkout registration completes installation | Installed output says setup --adopt --yes and machine setup reused; applying that step preserves native bytes/time/key and authenticates. Satisfied locally. | Cross-platform proof stays T8. |
| Run approval is not asked again for safe follow-on | P1/P2 review/apply cases and real headless adoption use the approved per-path choice without broadening it. Satisfied at tested cases. | This is not a permission grant beyond the fixture. |
| Identical upgraded bytes need no action | U5 same-body classifier and no-op cases pass. Satisfied. | No freshness inference from equal bytes for untrusted records. |
| Different instructions stop with one command | Packed refusals name files, current version and exact recovery argv with no snapshot changes. Satisfied. | Unknown source versions remain unknown. |
| Recovery works and independent work continues | Ordinary none/configured regression passes; unguarded/source cases retain their own checks. **Material gap** for prepared-layout W36-I9. | Keep the pending review; reconcile/repair that route before accepting the promise in full. |
| Methods including none survive | Configured key and host settings, none selections, resource-source fields and disagreement assertions are preserved. Satisfied for supported published methods. | Published Claude permission-rules comparison remains unsupported, explicitly narrower. |
| Edited block stays protected, even if equal to new body | Separate genuine-edit and edited-to-current-body captures refuse and keep user prefix. Satisfied. | A keep is not reported as convergence. |
| Repeat changes nothing | Snapshot equality after successful recovery/adoption and repeated ensure passes. Satisfied for completed routes. | No successful repeat is claimed beyond the two blocked required routes. |
| CLI/MCP agree | Packed guard matrix compares code, compatibility and recovery payloads for four guarded tools. Satisfied. | U42 diagnostic access is separately failed, not hidden by guard parity. |
| Setup and guard share ownership | Real published adoption creates project-owned AGENTS.md; review, per-path return and ensure agree. Satisfied for the found route. | U30 historical writer states not found within finite budget; synthetic proof stays separate. |
| Missing proof/headless action is explicit | Captured untrusted system record names expectedHashes membership and exact recovery; ownership setup_plan includes missingProof and argv; headless admission outputs retain per-path facts. Satisfied at these cases. | No nonexistent record-repair mode is offered. |
| Kept file stays the person's until explicit choice | Real terminal says kept/project-owned, offers per-path reassertion, then records a new managed baseline; prefix survives. Satisfied. | History before adoption is explicitly unavailable. |
| Resource selection survives recovery | Four types remain with zero removals; config [] and explicit none show distinct narrowing/removal choices without rewriting config. Satisfied. | Unset intent is never silently converted to []. |
| Invalid ledger and refused recovery are truthful | Captured ledger-invalid names the mismatched pair, offers no useless recovery command, and allows independent work. Resume/rollback admission reports the projectId defect and no changes. Satisfied at admission. | Post-admission MD-9 cleanup is deferred and not covered. |
| Nested project is diagnosed as itself | CLI and compatibility identify the child and missing local files. **Material gap**: authenticated status denies before providing that diagnostic. | Preserve grant safety; reconcile the diagnostic authorization contract before accepting U42. |
| Source version is named only when known | Carried-provenance readers retain unknown; no carrying version is promoted to a source version. Satisfied at the specified synthetic provenance boundary. | Temporary newer readers are fixtures, not published releases. |
| Ordinary PR needs no version bump/digest comparison | P5 production guard tests preserve ordinary report-only mode and manual-off behavior. Satisfied at injected-lookup boundary. | No live release workflow was run. |
| Published digest cannot change; failure names file/version | V6/V7/V13/V17 assertions exercise the production refusal text and fail-closed lookup. Satisfied at that boundary. | Registry/GitHub responses are stubs, not a publication audit. |
| Release PR can replace only its own unpublished digest | V8/V9/V12/V15 production guard cases pass. Satisfied. | No actual digest file was changed. |
| Ordinary version change explains release declaration | V5/V10/V11/V18 production guard messages name release/v<version> and required recovery. Satisfied. | No version bump or release authorization inferred. |
| Backward latest stops before staging | V14/V16 production publish guard cases pass with no staging. Satisfied. | Live npm publication is outside P14. |
| Path claim names holder/occupant and a truthful terminal step | Two-home clone CLI/SDK captures identify both projects and release-unavailable-in-this-version. Satisfied locally. | Track A provides no release operation. |
| Printed claim actions do not loop | Setup/reconfigure/remove and previews terminate without suggesting status/remove/clean/adopt as claim release. Satisfied at tested routes. | Native-rule route has EB1 denial proof, not live native-harness transport. |
| Store maintenance works from any admitted folder | Check/clean are admitted with the target grant; home-without-grant gives one direct terminal route. Satisfied locally. | Windows/Linux S13 remain T8. |

### Readiness, picks and advisory handoff (T15, T16)

The local acceptance work is complete with recorded failures/blocks, not a passing phase. A89/A92 (prepared layout boundary), A94/A95 (nested transport and complete promise), A93/A119 (full platform matrix), and A96/W36-I10 remain unmet as applicable. No required case is waived or replaced by a narrower proof. Optional native-harness/Codex EB6 did not run. The selected Automated Implementation Testing remains required; Performance and Unassisted Goal Testing remain not-needed-now. The advisory path is prepared; result `not-applicable` to an executed human session in this automated run. No human response is required to proceed with remediation or the later phase review.

Picks: keep the missing-config MCP denial rather than borrowing the parent grant; keep the prepared-layout review rather than directly editing/retiring its Store row; state unavailable published methods and not-found routes as limits. The alternatives would weaken authorization, manufacture a passing boundary, or hide the evidence limit. These choices preserve current safety while leaving the required acceptance gaps open for the phase owner. No real project/Store repair or publication was attempted.

Owner/orchestrator next actions: route U42 and W36-I9 to the responsible implementation/contract review, commit the listed P14 files after review, perform the already-authorized push and single platform dispatch when appropriate, and retain per-platform candidate hashes/results. T17's checkpoint, independent cross-provider review, history and close stay with the orchestrator. This worker runs none of those work lifecycle operations.

Optional experience handoff after the required gaps are resolved: upgrade an isolated project with harness none; follow its printed recovery; repeat the original command. Notice preserved user content and tool choices, and a successful unchanged repeat. Feedback is welcome and advisory; silence is not a gate.

Final hygiene: CLI typecheck passed; 43 release/proof-harness tests passed; rendered design metadata has zero findings; workflow YAML preserves read-only contents permissions, false release-digest default and three platform entries; content path validation checked 1,194 files with zero findings and zero I/O errors; diff whitespace check passed. These checks do not replace the failed or unrun acceptance boundaries.

The exact uncommitted P14 commit set and dispatch command are in the [commit manifest](evidence/a14/p14-commit-manifest.json). The reviewed P3 correction is already committed at the base and is not part of this new commit set.

### Pre-push CI review correction

The review found the raw design template's partial link token would fail package-candidate before installed-package. Restored the recognized whole-link token NEXT_PROMPT_LINK upstream and in dogfood, and added explicit target-equality guidance. The existing template-links representative URI already agrees with the metadata URI, so no representative change or validator rule change was needed. A new document-metadata regression renders this whole-link form and checks upstream/dogfood parity and zero findings.

Decision #33: the W36 installed step now runs only on workflow_dispatch. Its always-run artifact upload uses warn when no files exist, so a skipped PR step does not add a false failure. The Windows capture scrubber now uses realpathSync.native to expand short names before redaction. T8 proves the product runs from outside the checkout; the checkout remains present for the MCP SDK and proof harness.

This correction changes a shipped template. The earlier tarball hash identifies the earlier tested artifact; the corrected source has not been repacked in this bounded pre-push correction. CI must record its new tarball identity before any acceptance is attributed to that artifact. The previously recorded U42 and W36-I9 findings remain open.

Pre-push checks ran once: 78 passed, one failed across template-links, metadata, P14 symlink and P4 installed-assets. The failure was the stale ignored packages/cli/template build copy, which still held the former partial-link target; metadata and both P14 files passed. Refreshed that generated copy with the normal copy-template-to-cli script, then directly ran the design-link validator on upstream, generated and dogfood copies: zero findings and byte-for-byte parity. The requested test files were not rerun. Release guards ran once: 24 passed, zero failed. Workflow event gating, warn-on-missing upload and script syntax/whitespace checks pass. The existing representative whole-link URI required no change.

### P14 final acceptance (2026-12-13)

This section supersedes the **NOT READY** result above. Both required boundary findings were fixed under decision #32 and the three-platform matrix ran on the final Track A head.

- **T1, candidate.** Final Track A head `67114d87` (branch `w36/track-a`; holds closed P1 to P5 and no schema 10 code; Store schema 9). Packed tarball `brucewaynedecoy-make-docs-2.1.1.tgz`, SHA-256 `47f4ec721f3fe16ff99872a975c8b00a09e3837ba8edddf0364ff43d45e637c1`, 4,154,972 bytes, built by the Platform safety candidate job. The earlier green run 49081549609 at `2dbba54c` built the same SHA-256; `67114d87` changes only the workflow upload. No version or digest file changed.
- **T4, published baselines.** Scenarios 1 to 11 keep the outcomes in the table above. The two blocked rows are now closed: W36-I9 passes at EB3 on the real published v2.1.0 project with a prepared layout (printed recovery completes, a stale apply returns the exact drift code and next action, a fresh prepare and apply succeed and keep user content), and the same-version setup loops are closed (decision #32 corrections 1 and 2; [boundary corrections](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/boundary-corrections.json)). The published Claude permission-rules variant stays a stated limit.
- **T8, platform matrix (EB4).** [Platform matrix summary](evidence/a14/p14-platform-matrix.json): Platform safety run 49085637517 on `windows-latest`, `ubuntu-latest` and `macos-latest`. Each runner installed the same candidate outside the checkout and ran `scripts/w36-track-a-installed.mjs`: **26 of 26 proof records passed on each platform, no limits**, covering the MD-1/2 shared key rule and Codex parser, MD12-R32 client connection, the MD-7 classifier, guarded refusals and recovery, MD10-D1/D3/D11 (Windows drive, UNC, junction, recreated and case-insensitive aliases; Linux case-sensitive), and MD10-S13. The P6 installed-package proof, source safety matrix and evidence comparison also passed. Raw reports stay CI artifacts.
- **T9, authenticated transport.** The table above stands, with the U42 row now passing: authenticated MCP status and compatibility on the nested child admit the selected machine connection with read access only and report the child identity, selected Store and missing local files, in agreement with the CLI (decision #32, real authenticated stdio). The installed matrix repeats MD7-U12, MD10-S4/S5/S6 and MD12-R32 through the transport on all three platforms.
- **Also in this head:** the Windows path-claim fix (`5845733f`, matching a claim by file identity when a UNC and a drive path name one folder) with its Windows-only proof (`871b58fc`, ran unskipped on `windows-latest`), the bundled `smol-toml` runtime (decision #38), the Node 26 MCP warning isolation, and the normalized global Skill test.

Readiness: **READY for P14 close, pending the T17 cross-provider review.** A89 to A94 and A119 are met; A88 is met by the candidate above. Optional native-harness and live Codex EB6 runs did not run and are not claimed.

## P15 Schema 10 Acceptance and Wave Close

Planned: A97 to A104 and A120 in [P15](15-schema-10-acceptance-and-wave-close.md). Owned cases MD4-T16, MD3-D5, MD5-A12, W36-I14. Final-boundary reruns at EB3, EB4, EB5, EB1 as P15 lists. The Tracks B to D Human Experience Review, the advisory Guided Progress Review result, and the readiness report with its optional experience handoff. No result yet.

## P16 Checkout Path Claim Release and Reclaim

Planned: A111 to A118 in [P16](16-checkout-path-claim-release.md). Owned cases MD10-K1 to MD10-K26 (EB1, EB8). The reader inventory at the branch head. No result yet.

P4 checkpoint: completed with isolated homes and a nonempty MAKE_DOCS_HOME, exit 0. No Store was configured, so the checkpoint synced nothing and the work files remain authoritative. No work claim/report/close or commit was run.

### P4 review refinements on the P2-integrated base

Cross-provider review: PASS, reported by the phase owner; reviewer reran the actual published upgrade regression and edited-block case. Moved the P4 diff onto Track A `d508819c` with P2 retained and no P6 code. Added the per-path keep alternative to the conflict refusal, named kept paths and continuing guard refusal in completion output, and used the shared invocation plus target in saved recovery and return-to-management commands. Added kept-result and npx recovery assertions.

Requested eight-file batch: 267 passed, 2 failed, 2 skipped. The kept-result failure was corrected to include ordinary reviewed conflicts. The schema-3 loop passes on the new base and exposed an unset-resource repeat regression; modern unset repeats now retain the provider-backed default instead of creating a legacy full snapshot. Final focused recheck: 3 passed, 0 failed. Latest outcomes across the requested cases: **269 passed, 0 failed, 2 skipped**. Build and CLI typecheck pass. No full suite rerun was requested or performed. The earlier package hash, packed proof and full-suite result above identify the pre-review candidate, not these refinements. [Review results](../../assets/project/2026-12-09-w36-r0-p4-upgrade-proof/review-fixes.json).
