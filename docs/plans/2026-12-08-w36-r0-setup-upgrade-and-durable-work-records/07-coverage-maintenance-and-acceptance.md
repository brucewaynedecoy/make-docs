# Coverage, Maintenance, and Acceptance (Backlog Phases P14 and P15)

## Purpose

Plan the two closing phases (review 1 finding F2). P14 accepts Track A on its own: it depends on P1 to P5 only, so the independent setup and upgrade fixes never wait for a Store-track phase. P15 accepts Tracks B to D and P16, the one schema 10 release unit, and closes the Wave. Each phase closes on its required evidence, its recorded Human Experience Review, and its cross-provider review. Neither waits for an owner response, because no accepted authority defines a human acceptance gate for them (plan review 2 finding R2-F2). Neither phase releases the package. A release is a separate release pull request under `RELEASING.md`. The authority for each step is in [Authority and Release Boundaries](00-overview.md#authority-and-release-boundaries).

Shared rules for P14 and P15:

- Every required case keeps its full boundary from [08](08-validation-traceability.md). A required case that is blocked (for example no runner, no published package, or no network to npm) stays blocked and keeps its phase from closing; the readiness report names it as blocked. It is never counted as passed, and a fixture never stands in for it.
- Optional evidence (EB6, a real native harness binary) is reported as run or blocked. It never decides acceptance.
- Isolation: a new temporary `HOME`, `MAKE_DOCS_HOME`, `CODEX_HOME`, Claude Code and GitHub Copilot config homes, npm prefix, and project folder for each scenario. No source checkout on `PATH`. No real Store, real host config, or real key. Fixture keys are generated inside the fixture.
- Snapshots at each step (before, after refusal, after recovery, after repeat): byte hashes and file times of project files, user content (`user.txt`), managed routers, `.make-docs/config.yaml`, host config files, and a read-only Store dump of ownership records, harness receipts (redacted), and the `mcpConnection` records (ID and key hash only).
- Candidate identity is the packed tarball SHA-256, not the version text (PD-14).
- The evidence of both phases goes into the backlog-root `evidence.md`, grouped by phase and case, as the coverage contract requires.

## P14 Track A Acceptance and Candidate Readiness

Depends on: P1, P2, P3, P4, P5. Evidence owner: the P14 acceptance worker. Candidate: a tarball packed from a branch head that holds the closed Track A phases. It needs no Track B to D code.

### Track A coverage

- User guide: `docs/assets/user/cli-setting-up-projects-and-harness-access.md` (key lifecycle, entry states, `--replace-mcp-entry`, checkout wording, upgrade recovery, path claim diagnostics, and Store check from any folder). The coverage pass reads the guide contract and chooses each verdict.
- Maintainer: `RELEASING.md` and `AGENTS.md` when G2 ships (P5 owns the edit; P14 checks it).
- Release notes input for Track A: new `SystemHarnessState` value `update`, new fields, new refusal codes, the receipt `schemaVersion` result of R31.
- Maintenance actions MA-1, MA-2, MA-6, and MA-8 for Track A cases.

### Track A published-baseline regression (EB3)

Baseline: the published `@brucewaynedecoy/make-docs` 2.1.0 from npm. Second baseline for the receipt and old-client cases: the published 2.1.1.

1. Harness `none` everywhere: upgrade, guarded command refuses `upgrade-required` with no change (snapshot equal), recovery as printed, original command works, repeat is a no-op, user content unchanged (MD-7 U1 to U3, U25).
2. Configured methods (Codex `mcp`, Claude Code `permission-rules`, GitHub Copilot `none`) with host files: recovery keeps every method and host file; no unselected harness turns on; key unchanged (U4, U24).
3. Genuine edits: an edited router, and a router edited to equal the new template; both stay protected (U6, U7, U18).
4. Codex rewrite: the saved Codex 0.172 `mcp add` rewrite fixture gives `current` or `update` with unrelated bytes kept (MD-1/2 R8, required). A live Codex binary run of the same case is optional EB6 evidence.
5. Real executable relocation versus symlink, required (R2, R3, R29, R32): `npm install -g` of the candidate into a second isolated prefix; the owned entry updates; the same key validates for this Store and this harness. A real MCP client (the MCP SDK client over stdio, EB5) is started with the exact command and arguments read from the updated native entry and connects with the kept key. A symlink to the same binary changes nothing. A native harness binary starting the server is optional EB6 evidence and does not replace this check.
6. Key ownership checks: a key from another Store and a key from another harness never validate (R6, R7, R26, R35).
7. Durable redacted legacy receipts: setup with 2.1.0 or 2.1.1 writes the receipt through the real writer; the candidate reads it, proves `reconstructed` on an ordinary move, and writes a semantic receipt only after verification (R11, R29, R34, R37).
8. Old client and semantic receipts: 2.1.1 against a Store holding a semantic receipt blocks or reports drift and never overwrites (R31).
9. Reported ownership case on real packages: from the published 2.1.0 setup, make each U28 or U30 state that a supported route makes (U43). For a U28 state run: guard refusal snapshot, recovery dry run (no change), interactive and headless per-path adoption, setup re-preview no-op, original ensure works, repeat no-op; once with the machine step complete and once `partial` (U28, U29, U31). For a U30 state run U30 and U31 the same way. Name each state that no route made as a limit.
10. Resource selection on real packages: 2.1.0 setup with four resource types; candidate recovery keeps all four with zero removals; explicit `none` and a config `[]` as the comparisons (U35, U36).
11. Path replacement with two project IDs, Track A build: status, previews, and refusals report the claim with no loop (W36-I15 at EB3).

### Track A platform matrix (EB4)

The existing D-041 installed-package matrix on Windows, macOS, and Linux with the source checkout absent: MD-1/2 shared key rule and Codex parser; the R32 client connection on each platform; MD-7 classifier, guarded refusals, and recovery; MD10-D11 and MD10-S13.

### Track A authenticated MCP (EB5)

The backlog enumerates every new or changed Track A MCP tool from the actual changed surface. Each gets one authenticated transport case with a fixture key in an isolated home, at least: `setup_plan` (key decision), `setup_status`, `setup_compatibility_check`, and each guarded tool of the [P4 inventory](01-track-a-setup-and-upgrade.md#p4-guarded-operation-inventory-source) refusing with the CLI's code, message, and command (U12); `project_state_status` and `setup_compatibility_check` on the nested fixture of MD-7 U42; `setup_plan` returning ownership items with `missingProof` and argv (U29). Where a tool is not covered, the evidence names the narrower transport coverage and the shared-operation proof. In-process parity is never reported as transport coverage. MD-10 adds `project_state_status` with `pathClaim`, `project_checkout_preview`, `project_move_preview`, and `setup_store_check` and `setup_store_clean` with and without `targetRoot` (MD10-D3, MD10-S4 to S7).

### Track A concurrency, fault injection, and stale state (EB1)

MD-7 U19, U32, U33, U40, U41; MD-1/2 R19, R22. Destructive stale-state cases: MD-7 U9, U22 (symlinked router), U21 (untrusted record); MD-1/2 R30, R37 (damaged receipt rows).

### Track A Human Experience Review (EB9)

One review of the real output for each MD-1/2, MD-7, and MD-6 promise of the [overview map](00-overview.md#human-experience-propagation): setup review, blocked, and registration texts; upgrade refusal and recovery; release guard failures; ownership item text, `missingProof` reasons, the kept-file line, the headless disposition, the `ledger-invalid` text, the refusal of a recovery mode that is not admitted, the config-narrowing line, the wording when a source version is unknown, and the nested diagnostic; the MD-10 status `pathClaim` text, blocked texts, and Store check from the home folder with its agent denial.

### Track A readiness report

P14 closes when every required case passed at its boundary, the Human Experience Review is recorded for every Track A promise with no unresolved material gap, and the cross-provider review of the P14 evidence passes. The closing report lists what passed, which optional checks ran or were blocked, and what stays a limit. It ends with the optional experience handoff of the Human Experience Contract: one to three normal-use steps (for example an upgrade with harness `none` and the printed recovery), what to notice, and an invitation for feedback. The phase does not wait for an answer. Later feedback becomes a finding under the normal process. The closed P14 makes the Track A candidate ready for a release pull request; it publishes nothing.

## P15 Schema 10 Acceptance and Wave Close

Depends on: P6 to P14, and P16. Evidence owner: the P15 acceptance worker. Candidate: a tarball packed from the branch head that holds every closed phase.

### Tracks B to D coverage

- Work and factory guides: evidence history and checkpoint, patterns and transfer, routing, correction subjects, decision scopes, operating modes. The coverage pass reads the guide contract and chooses each verdict.
- Release notes input: schema 10, older-client refusal, minimum version (MA-7), new refusal codes and commands, path claim release.
- Maintenance actions MA-3, MA-4, MA-5, MA-7, and MA-8 for Tracks B to D cases.

### Schema 10 published-baseline regression (EB3)

1. A schema 9 Store made by the published 2.1.1 in an isolated home; the candidate migrates it through the explicit route; default reads are equal (MD-4 T7, T25).
2. 2.1.1 against the migrated schema 10 Store refuses with its newer-schema message and is not shown as `upgrade-required` (MD-4 T8, MD-7 U23 real form).
3. Track A regression on the integrated candidate: scenarios 1, 2, and 5 of P14 run again unchanged. This checks that B to D broke nothing in Track A. It is a regression run, not a new acceptance of Track A.
4. W36-I14: the path replacement case with published 2.1.1 and the integrated candidate, including the Store-only setup conversion, release, follow-up, and adoption; MD10-K17 with the published 2.1.0 and 2.1.1 clients against a schema 10 Store with a released row.

### Schema 10 platform matrix (EB4)

MD-4 T16; MD-3 P2 (two installations) and D5; MD-5 A12; MD10-K23.

### Schema 10 authenticated MCP (EB5)

The backlog enumerates every new or changed B to D MCP tool from the actual surface (evidence checkpoint, history read, export, import; every factory pattern tool; the factory save with an owner answer; every decision scope and log tool). Each gets one authenticated transport case, or the evidence states the narrower coverage as in P14 (MD-4 T12). MD-10 adds `project_release_path_preview`, `project_release_path_apply` (denied with the CLI route), and `project_move_preview` and `project_move_apply` with a released source (MD10-K14, K25).

### Schema 10 concurrency, fault injection, and stale state (EB1)

MD-4 T5, T20, T21, T27, T46; MD-3 C10, C11, C12, L5 to L8; MD-5 A8, A19 to A21, A29 to A31; W36-I4 and W36-I5 (fault form); MD10-K5 to K10.

### Schema 10 Human Experience Review (EB9)

One review of the real output for each MD-4, MD-3, MD-5, and MD-8 promise of the [overview map](00-overview.md#human-experience-propagation): checkpoint failure, history, import summary, migration summary; pattern import result, model refusals, round-limit and final-attempt messages, Store access causes; scope start, resume line, stale-scope refusal, overrule result, end reports; and a check that no shipped default names one owner's style or stop list; MD-10 release preview, apply, follow-up, name-blocked, reclaim supported and unsupported, and the MCP apply denial texts.

### Schema 10 readiness report and Wave close

P15 closes on the same rule as P14 for every Tracks B to D promise and case. Its report has the same parts and the same optional experience handoff (for example a checkpoint history read, a pattern import, and a decision scope start and end report). The phase does not wait for an answer. The closed P15 makes the schema 10 candidate ready for a release pull request, and the Wave closes; nothing is published.

## Maintenance Actions

These actions keep the accepted designs as they are. They give the controlling reading for the PRD stage and the backlog. They are not new design work and do not become standalone PRDs.

| ID | Source | Action | Where it lands |
| --- | --- | --- | --- |
| MA-1 | Installation review 3, note 1 | MD-1/2 D5.3 U3: rotation applies only to an invalid key. A valid key with a different ID is `identity-only` and is kept (D2.1, D5.2 step 6). | PRD 28 text; P2 tests R35; optional bounded wording fix in the design at the PRD stage |
| MA-2 | Installation review 3, note 2 | MD-1/2 D5.2 step 1: the older caller-identity block (before commit `39b12140`) is routed through U1 (no identity, Store key proof), not through the key-block structure check. The rejected alternative "raw key like the legacy receipt" means a transient in-memory legacy value; durable receipts are redacted. | PRD 28 and 38 text; P2 tests; optional design wording fix |
| MA-3 | Factory final verification, note 1 | MD-3 L6: "absent" means proven absent. A missing correlation alone keeps the assignment `unknown` and the allowance consumed. | PRD 53 text; P11 tests L6 |
| MA-4 | Factory final verification, note 2 | MD-5 Overlapping Scopes "Every write names one scope from the governing set" applies to basis `scope-delegation`; `existing-authority` and `owner` keep their basis-table checks. | PRD 54 text; P12 tests A17, A22, A28 |
| MA-5 | Factory final verification, T42 remark | Under stage 2 order, T42 may refuse with `evidence-id-conflict` before `checkpoint-id-conflict`. Both are atomic refusals. | P8 test accepts either code |
| MA-6 | DR-26 and the evidence folder format note | The shipped design template writes a `make-docs://` URI in `follow_on.next_prompt` while its body links a relative path, and the metadata validator compares the two. Align the template, the design contract, or the validator upstream in `packages/docs/template/` and `packages/cli/src/document-metadata.ts`, then dogfood. No source fix in this plan. | P14 bounded task (no schema; Track A candidate); PRD 23 only if the rule changes |
| MA-7 | Plan finding while reading `database.ts` | Released older CLIs cannot name a minimum version in their newer-schema message. The new CLI records the minimum version for schema 10 in the journal description and release notes, and names it for any later schema. | P6; PRD 38 R-LIFE; D entry in PRD 03 |
| MA-8 | Plan finding | Case ID collisions (MD-1/2 R-cases and MD-3 R-cases; MD-1/2 U1 to U4 in D5.3 and MD-7 U-cases) use design prefixes in tests and evidence. | [08](08-validation-traceability.md) |

## Release Boundary

No package version or release digest change happens in W36 work. Each release pull request, its version, and its digest follow `RELEASING.md`. A closed P14 or P15 makes a candidate ready; it does not publish it and is not publication permission. Publication needs the maintainer and npm approval steps of `RELEASING.md`.
