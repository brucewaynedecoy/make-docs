---
title: "Checkout Path Claim Release and Machine Store Scope"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 38 owns checkout binding and the Store, PRD 39 owns command grammar and next actions, PRD 25 owns access and MCP profiles, PRD 07 owns setup text and order, and PRD 18 owns move compatibility. This design changes behavior inside those owners and adds no new PRD subject."
  coordinate_handoff: "W36 R0, amended in place (owner-requested amendment, cited in the path claim amendment record). Parts D and S join Track A phase P3. Part K joins the schema 10 release unit: P6 owns its schema and the Store-only conversion order, and new phase P16 owns the operation."
---

# Checkout Path Claim Release and Machine Store Scope

## Purpose

This design covers the W36 R0 amendment item MD-10. `MD-10` is a W36 plan-local item label and the case prefix `MD10-`. It is not a board item ID; no board item exists for it.

It records three decisions:

1. **Part D, path claim diagnostics (Track A, P3).** Status, previews, and refusals report a foreign path claim truthfully, with one next step that the current build supports, and never loop.
2. **Part S, machine Store scope (Track A, P3).** `setup store check` and `setup store clean` give an admitted caller the same Store result from any folder.
3. **Part K, path claim release and reclaim (schema 10, P6 and P16).** One reviewed release of a stale path lookup that keeps every record of the old project, with a conditional reclaim.

It authors no code, test, template, Skill, config, version, or digest change. Implementation waits for the second owner approval of the W36 plan. No live release in any real Store is authorized.

## Context

### Reported case (reported, not reproduced)

The owner reported this case on one machine. All names here are generic.

- R1: Two projects, A and B, were set up independently. They have different `projectId` values and the same Git remote.
- R2: A's folder was moved aside. B was cloned at the same path P.
- R3: The local Store still binds P to A. Setup and guarded commands in B refuse on the checkout identity.
- R4: Status names no action. The checkout and move previews block with no candidates. `setup store clean` does not help.
- R5: `setup store check` run from the home folder refuses with a containment error.

The owner's direction for the plan is quoted in the [path claim amendment record](../assets/project/2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md). No author ran any command against the reported projects, their moved backup, or their Store.

### Source facts (base `4aabf926`)

The full list is in the amendment record. The facts that shape this design:

- There is no supported way to release a path claim today. `installation_checkouts.root_path` is `NOT NULL UNIQUE` (`store/database.ts:544`).
- Several readers pass `root_path` to path code (`lstat`, `path.resolve`, canonicalization). A relative string resolves against cwd. Node path APIs throw on `null` (`platform.ts:94`).
- Status calls `readInstallationStatus` without `context.storeRoot`, so it can read a different Store than the previews (`operations/project/ops.ts:157`).
- Status returns early for a supported legacy Store and for a pending tool operation, before it checks the checkout (`store/installation-state.ts:1771`, `:1806`).
- The harness policy maps `ownership-unverified` to "Run `make-docs project state status`" (`operations/harness-policy.ts:345`).
- The registry turns an absent `targetRoot` into cwd and loses the difference (`operations/registry.ts:715`). The direct CLI policy loads the cwd config before its route branch (`operations/harness-policy.ts:178`).
- MCP authority comes from the target folder's project config (`operations/harness-policy.ts:192` to `:228`). No Store record grants a project by ID.
- A terminal command run by an agent with a harness caller identity is `native-rule`, not `direct-cli` (`operations/context.ts:31` to `:49`). Existing command-rule generation excludes `setup`.
- `setup` runs checkout discovery and project planning before the schema conversion call (`cli.ts:665`, `cli.ts:1675`). The current checkpoint-9 migration takes a project migration lock that records quiescence through `recordMigrationState`, which calls `bindCheckout` (`migration.ts:1445`, `store/installation-state.ts:2292`). So, today, the conversion is coupled to the project's checkout binding.
- PRD 38 R-DB-5 already says Store classification, bootstrap locking, and schema migration occur before project mutation, and that schema journals and project-operation journals have distinct subjects.

### Hypotheses (not reproduced)

- H1: `setup remove` run in the moved folder refuses before any project write.
- H2: The reported loop comes from the status mapping and the missing release. The exact command chain was not traced.

### Boundaries

- Not reopened: MD-1/2 to MD-8 contracts and their 253 design cases, W36-I1 to W36-I13, and every resolved PRD contract that this design does not name.
- MD-9 (recovery coordination cleanup, rollback, and session equality) stays deferred, unresolved, and outside W36. This design adds no cleanup, rollback, or session equality promise. PRD 38 R-DB-3 stays the baseline for Store session entries.

## Human Experience Intent

Impact: `direct`

Affected humans: `user` Persona: a person whose folder path was reused by another Make Docs project on the same machine, and the agent acting for them; anyone who runs Store maintenance from any folder.

Human goal or effect: see which project the Store thinks owns the folder; free that path with one reviewed step without losing any record of the old project; reach the new project's setup, or get an honest stop with the real reason. Check or clean the Store from any folder and get the same answer.

Experience promises:

- Status names who claims the folder, who the folder says it is, and one step that works now, or says that no supported step exists and that nothing changed.
- Following printed steps never returns to the same refusal without a state change.
- Release changes one record lookup and says so. Every record of the old project stays. Preview says beforehand whether the old checkout can be bound again later, and what that would need.
- A retry says "already done" and changes nothing. An old retry never changes the current state.
- Release never sets up, adopts, renames, or merges. A committed release is reported even when the next step fails.
- On a schema 9 Store, `make-docs setup` converts the Store first, without first needing the claim released, and then names the release preview.
- An admitted caller gets the same Store check and clean result from the home folder, a project folder, and any other folder. An agent without a grant is told the terminal command.

Complexity kept out of the human path:

- Tables, generations, request IDs, admission branches, target roots, and digests beyond the one copy-ready command.

Evidence required:

- MD10-D1 to D11, MD10-S1 to S13, MD10-K1 to K26, W36-I14, and W36-I15 in the [W36 R0 validation traceability](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#md-10-d1-to-d11-s1-to-s13-k1-to-k26). Human Experience Review in P14 (Parts D and S) and P15 (Part K).

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| none | `none` | `not-needed` | none | none | none |

Release changes one row and inserts one row. Diagnostics read a few rows. No performance candidate exists.

## Decision

### Terms

- **Path claim**: a bound checkout row whose platform path key matches a folder.
- **Foreign path claim**: a path claim whose `project_id` differs from the valid `projectId` that the folder's `.make-docs/config.yaml` declares now.
- **Claim holder**: the project of that row (A). **Occupant**: the project that the folder declares (B).
- **Released checkout**: a checkout row in claim state `released`. It claims no path.
- **Machine-scoped Store operation**: an operation whose declared access is `project: none` with Store access other than `none` (`setup.store.check`, `setup.store.clean`).

A repository remote, folder name, timestamp, or matching content never joins two project IDs. Two folders that declare different `projectId` values are two projects.

### Part D: path claim diagnostics (Track A, P3)

**D.1 The `pathClaim` object.** One read-only function in the deterministic core builds it from the selected Store. Fields: `holder {projectId, projectName | null, checkoutId, claimedRoot}`, `occupant {projectId, projectName | null}`, `release {supported, blocker}`, `nameNotice`, `nextAction`. It holds no key, credential, body, or config content.

**D.2 Schema-aware reads.** The function reads `installation_checkouts`, and where it needs them `installation_operations`, `installation_locks`, and `tool_operations` (schema 3 and later). It reads `project_register` only at schema 7 or later and `factory_assignments` only at schema 9 or later. A table missing at a schema that must have it is `store-unsafe`, never an empty result. It creates no table.

**D.3 Next action in a Track A build.** `release.supported: false`, `blocker: release-unavailable-in-this-version`. Text: "Project <B> is in this folder, but this Store binds the folder to project <A> (checkout <id>). This version of Make Docs has no supported way to release that binding. Nothing was changed. Keep this output." When the holder has a pending or failed operation, a live lock, or a pending tool operation, one more sentence gives the existing step for that state. No surface names `setup remove`, `setup store clean`, `project state recover`, `setup --adopt`, `setup reconfigure`, or `project state status` as the fix for the claim itself.

**D.4 Status precedence and one Store.** Status builds its answer in this order:

1. Store selection: the operation context's `storeRoot` when given, else the resolved default. The status handler passes `context.storeRoot`. Status, both previews, the release preview, and the release follow-up use this one rule, and each result names the Store database path it read.
2. Store absent, unsafe, newer, or corrupt: the existing typed outcome decides. No `pathClaim`.
3. Supported legacy Store at schema 6 or later: the existing legacy result decides `nextAction`; `pathClaim` is added when a foreign claim exists. Below schema 6: no `pathClaim`.
4. Pending tool operation: its existing next action decides; `pathClaim` is added.
5. Foreign path claim: `status: ownership-unverified`, `storeAvailable: true`, `pathClaim`, `nextAction = pathClaim.nextAction`.
6. Otherwise, the existing branches.

**D.5 Refusal pass-through.** Every refusal caused by a foreign claim (setup, guarded project commands, Store-backed project operations, the registry Store session, and the harness policy) keeps its outer code and `priorCode` and adds `pathClaim` unchanged. For this cause, the harness policy and registry mappings pass `pathClaim.nextAction` through instead of "run status". Status and the release preview never run the foreign identity guard first; they call the D.1 function directly.

**D.6 Loop rule.** Following printed next actions never repeats a command already printed without a state change. Terminal states: `success`, `waiting` (a live writer), `caller-denied` (names the admitted route), `unsupported` (plain text, nothing changed), `name-blocked`, `blocked-unsafe-store`. Proof: W36-I15, a bounded probe.

**D.7 Twins.** The deterministic core owns the facts and texts. The agentic twin, written upstream in `packages/docs/template/` and then dogfooded, says: when status shows `pathClaim`, report the two project IDs and the blocker in plain words; never edit the Store, move or delete folders, change `projectId` to match, or infer identity from a remote, folder name, or matching content; without the CLI, say the Store cannot be read and name the CLI command for the person. A change to either twin triggers review of the other.

### Part S: machine Store scope (Track A, P3)

**S.1 Three facts, carried separately.**

1. Store scope: `machine` for a machine-scoped Store operation. Factory machine operations keep their own declared scope; this design does not change them.
2. Containment target: the `targetRoot` input only when the caller supplied it. The registry carries `targetSource: explicit | cwd` to the policy and the Store session.
3. Authorization context: the folder whose project config admits a non-direct caller: the explicit target, else cwd.

**S.2 Rules.**

- The Store session for a machine-scoped operation validates the Store itself (canonical path, permissions, link refusal) and checks that the Store is outside every bound checkout. It applies project containment only against an explicit target. The implicit cwd is never a containment target. Then the operation's own checks run (existence, schema, write guard, changed outside for `check` only, corruption refusal, normal leases).
- Direct CLI: full local operator access, as today. For a machine-scoped operation the policy does not load the cwd config, so an invalid or absent config in cwd changes nothing.
- MCP: unchanged authority. The policy loads the authorization context's config and needs its harness grant. With no grant there (for example a session started in the home folder), the existing denial (`store-not-configured` or `store-denied`) is returned with "Run `make-docs setup store check` in a terminal." It is never a containment refusal. With an explicit target, MCP keeps its Store-outside-target check.
- Native-rule: unchanged. This design adds no native command rule. Existing command-rule generation excludes `setup`, and that stays.
- No session reuse: a machine-scoped call grants no project admission to any later or nested call.
- Store clean never removes, rewrites, or releases a checkout row, a release record, or a path claim.
- "Same result from any folder" means the same Store report for a caller that is admitted. Admission still depends on the caller route and grant.

**S.3 Refusal text.** A containment refusal for a project operation never names a next command aimed at the same folder that just failed. It says the Store is inside this folder, that project commands need a project folder that does not contain the Store, and names `make-docs setup store check` for machine maintenance.

### Part K: path claim release and reclaim (schema 10, P6 and P16)

**K.1 Representation.** Chosen: an explicit schema 10 claim state, in the one schema 9 to 10 migration that P6 owns. A string marker in `root_path` is rejected (a relative string resolves against cwd, and no finite proof covers every published reader). Deleting the row is rejected (it removes history and cascades to work sync and cache rows). No fake path sentinel is used.

1. Rebuild `installation_checkouts` with the schema 7 rebuild form: foreign key enforcement off, copy, rename, `PRAGMA foreign_key_check` must pass before commit.
   - Columns: `checkout_id TEXT PRIMARY KEY`, `project_id TEXT NOT NULL`, `root_path TEXT UNIQUE` (nullable), `created_at TEXT NOT NULL`, `root_path_key TEXT` (nullable), `verified_at`, `verification_json`, `claim_state TEXT NOT NULL DEFAULT 'bound' CHECK (claim_state IN ('bound','released'))`, `claim_generation INTEGER NOT NULL DEFAULT 0 CHECK (claim_generation >= 0)`.
   - Table check: `(claim_state = 'bound' AND root_path IS NOT NULL AND root_path_key IS NOT NULL) OR (claim_state = 'released' AND root_path IS NULL AND root_path_key IS NULL)`.
   - Every existing row becomes `bound`, generation 0. A schema 9 row with a NULL `root_path_key` gets `root_path_key = root_path`, the same rule schema 4 used. This backfill is the one permitted difference in the migration's equality check. The plain index on `root_path_key` is rebuilt. No new unique key is added on it, so a Store with an existing ambiguous alias migrates unchanged and stays refused at lookup.
   - Active-path uniqueness stays: SQLite `UNIQUE` admits many NULLs and one value per path.
2. New table `installation_checkout_releases`: `release_id TEXT PRIMARY KEY`, `checkout_id TEXT NOT NULL REFERENCES installation_checkouts(checkout_id)` (no cascade), `generation INTEGER NOT NULL`, `project_id TEXT NOT NULL`, `released_root_path TEXT NOT NULL`, `released_root_key TEXT NOT NULL`, `occupant_project_id TEXT NOT NULL`, `occupant_config_digest TEXT NOT NULL`, `review_digest TEXT NOT NULL`, `ledger_digest TEXT`, `evidence_digest TEXT`, `released_at TEXT NOT NULL`, `ended_at TEXT`, `ended_by TEXT CHECK (ended_by IS NULL OR ended_by = 'reclaim')`, `end_receipt_id TEXT`, `UNIQUE (checkout_id, generation)`. A partial unique index allows one open release per checkout (`WHERE ended_at IS NULL`). Store write guard triggers apply. A trigger refuses any update except setting the three `ended_*` fields once from NULL.
3. The release table joins `STORE_ROLLBACK_MARKER_TABLES`, the table catalog, the backup list, the compatibility list, and the R-MIN-2 rows.

Release sets the active path and key to NULL. It keeps `verified_at` and `verification_json` as retained history. They are not nulled.

Invariant: **a released row holds no path in any active column.** Its former path exists only in `installation_checkout_releases.released_root_path`. Code reads that column only to display history and to compare comparison keys as text. It is never passed to resolve, live path compare, `lstat`, join, open, create, delete, or containment code. Display strings such as "released checkout (was <path>)" are never fed back into path comparison. Today `findOtherProjectWithName` sends `checkoutPaths` values into `storedRootMatches` (`store/project-register.ts:229`); P16 keeps bound physical roots separate from released display facts there.

Old clients (schema 6 to 9) refuse the schema 10 Store on every write path and every classifying read. A non-classifying old read meets a NULL path and throws or matches nothing. No access is derived from a released row. An explicitly supplied target whose path equals a former root is not refused for that reason alone. Published 2.1.0 and 2.1.1 behavior is unverified here and is required package evidence (MD10-K17 at EB3).

Malformed or forged state: a row that breaks the table check cannot exist. A released row without exactly one open release record, an open release record for a bound row, or a release record whose `checkout_id`, `project_id`, or `generation` disagrees with the row is `store-unsafe` with the Store check next action. Release, reclaim, and status refuse on it. Nothing repairs it automatically.

**K.2 Operations and access.**

| Operation ID | CLI | MCP tool | Profiles, exposure | Access |
| --- | --- | --- | --- | --- |
| `project.checkout-release.preview` | `make-docs project release-path preview [--target-root <path>] [--json]` | `project_release_path_preview` | `setup`, `all`; deferred | Store read; project read; host config none |
| `project.checkout-release.apply` | `make-docs project release-path apply --checkout <id> --review <digest> [--target-root <path>] [--dry-run] [--json]` | `project_release_path_apply` | `setup`, `all`; deferred | Store write; project read; host config none |

Names are proposals. PRD 39 R-NAME and the name catalog test confirm them. A call outside the selected profile is refused under PRD 25 R-MCP-PROFILE-4.

Authority uses existing rules only. There is no new permission layer, role, approval record, or prompt.

- Preview: admitted on every route that admits Store read and project read for the target folder. Reading A's IDs, name, and former path is already admitted to such a caller by `project list`.
- Apply on an admitted **direct-cli** launch, including headless execution where existing authority covers it: admitted by the normal local operator admission (PRD 25 R-ACCESS-6, R-MOVE-ACCESS-3).
- Apply on **MCP** and **native-rule** launches: refused `store-denied` before any write, with `reason: claim-holder-not-admitted`, naming project A and the checkout ID, and the exact direct CLI command with the digest. MCP and native-rule authority comes from the target folder's config, which declares B. No folder admitted to this caller declares A, and no Store record grants A by project ID. B's grant, a matching remote, `allowWrite`, or a digest never grants A.
- A terminal or TTY does not prove a person and does not turn a native-rule launch into direct-cli. An agent never strips its caller identity to bypass the refusal. A prior exact instruction from the person (project A, checkout ID, path P) supplies intent; it does not change the deterministic route. An agent never fabricates that instruction from a missing folder, an edited config, or matching content.

Preview reports `eligible`, `callerAdmitted`, and `admittedRoute` as separate fields.

**K.3 Admission checks.** Preview and apply run them in order; apply re-runs them inside its write transaction. The first failure decides. Each check only reads.

| # | Check | Pass | Fail (`status`, `blocker`) | Next action on fail |
| --- | --- | --- | --- | --- |
| A1 | Store | Admitted Store at schema 10, safe, write guard intact, release state consistent | Schema 6 to 9: `blocked`, `store-conversion-needed` (preview still reports `pathClaim`; apply writes nothing). Other: the typed Store outcome | Conversion: `make-docs setup` at P (K.9). Other: existing |
| A2 | Target | Explicit or cwd target canonicalizes; Store outside it and outside every bound checkout | `blocked`, `target-unsafe` | Existing Store or path refusal |
| A3 | One claim | Exactly one bound row matches the target platform key | Zero: `none`. More: `blocked`, `claim-ambiguous` | Zero: status next action. Ambiguous: `unsupported`, keep output |
| A4 | Occupant | Target config exists, parses, has a valid `projectId` different from the holder's | Same ID: `none`. Absent, malformed, no ID: `blocked`, `no-occupant-identity` | Same ID: status next action. No ID: "Release needs this folder to declare its own project ID. Nothing was changed." |
| A5 | Holder operations | No `pending` or `failed` installation operation on the holder checkout | `blocked`, `holder-operation-unfinished` | `unsupported`: "Project <A> has an unfinished change at this checkout. Its recovery needs project <A>'s folder at this path. Release cannot run. Nothing was changed. Keep this output." |
| A6 | Locks | No installation lock row for the target path | Live owner: `writer-active`. Owner proven dead: `dead-lock`. Not provable: `owner-uncertain` | Live: wait, then preview again. Dead: `make-docs setup store clean`, then preview again. Uncertain: `make-docs setup store check`; never delete a lock by hand |
| A7 | Tool operations | No pending `tool_operations` row | `blocked`, `tool-operation-pending` | Existing tool operation text |
| A8 | Factory | No non-terminal `factory_assignments` row for the holder checkout | `blocked`, `holder-assignment-open` | `unsupported` from this folder; names the count and project A |

A busy Store, a held preparation or exclusive lease, or an uncertain lease owner returns the existing R-STORE-7 cause before A1. `BEGIN IMMEDIATE` serializes Store writes only; it does not freeze files.

Preserved, not barriers: work claims and work units are project-level (`work_claims` has no checkout ID), so release changes no work row; preview reports the holder's open work claim count as information. Lifecycle runs, evidence, decision records, factory grants and backups, backlog cache, and work sync rows stay unchanged. Git remote, folder name, timestamps, and matching template bytes are never proof; preview reports matching ownership facts as information only. The moved folder is never searched, read, or required.

**K.4 Preview result.** Preview changes nothing: Store rows, Store lock files, project bytes and times, config, and host config are equal before and after. Store session entries follow R-DB-3 unchanged.

```text
schemaVersion: 1
status: ready | blocked | none
store: { databasePath, schemaVersion }
targetRoot, targetKey
pathClaim
claim: { projectId, checkoutId, claimedRoot, claimGeneration, ledgerDigest | null, evidenceDigest | null }
occupant: { projectId, configDigest }
eligible, callerAdmitted, admittedRoute
blocker: code | null
effect: { changes, keeps }
holderOpenWorkClaims: n                  (information)
ownershipFactMatches: { matched, total }  (information)
nameNotice: null | { name, heldBy, file: ".make-docs/config.yaml", field: "projectName" }
reclaim: { prerequisitesSaved: boolean, reason }
reviewDigest: string | null              (null unless status is ready)
nextAction
```

`reclaim` reports only whether the saved proof that a later reclaim needs exists (ledger, readable evidence). It names the conditional reclaim route. It never guarantees that a future folder will pass the ownership checks.

Human text, ready case: who the Store thinks owns this folder, who the folder says it is, what release changes (one record lookup), what stays, what a later reclaim would need, the warning "If you changed projectId in this folder's config by hand, do not release. Change it back instead.", the name notice when present, and the exact apply command for the admitted route.

The review digest binds: evidence schema 1, action `release-path-claim`, the canonical Store database path and schema version, the holder project and checkout IDs, `claim_generation`, `root_path`, `root_path_key`, the `verification_json` digest, the ledger digest or null, the holder checkout's operation IDs and statuses, the target canonical path and key, the occupant project ID and config digest, and the empty results of A5 to A8.

**K.5 Apply.** Through the schema 10 composite-write runner of PRD 38 R-DB-8:

1. Pure input checks. Request ID = `checkout-release:` + review digest (derived; never a caller value). Request digest = SHA-256 of `{checkoutId, reviewDigest}`.
2. One `BEGIN IMMEDIATE` transaction. Receipt lookup first: an existing receipt with the same request digest returns its stored result with `status: already-recorded`. A reused review digest with a different checkout ID has the same request ID and a different request digest; the runner's ordinary `request-id-conflict` refusal applies and nothing is written. It is not a Store fault.
3. Re-run A1 to A8 and recompute the digest. Any difference: `release-review-stale`, "Release review is stale or blocked. Preview again. Nothing was changed."
4. Compare-and-swap: `UPDATE installation_checkouts SET root_path = NULL, root_path_key = NULL, claim_state = 'released', claim_generation = claim_generation + 1 WHERE checkout_id = ? AND claim_state = 'bound' AND claim_generation = ? AND root_path_key = ?`. Exactly one row must change; else stale. Project ID, checkout ID, `verified_at`, and `verification_json` stay.
5. Insert one `installation_checkout_releases` row with the new generation and the reviewed facts.
6. Write the runner receipt in `store_request_receipts` with the release ID. Commit.
7. After commit, the follow-up: the existing checkout preview of the target, read only, on the same Store (K.7).

`--dry-run` runs steps 1 to 3 only and writes nothing. A failure before commit rolls back steps 4 to 6 together. No partial release exists.

**K.6 Transition table.** `g` is `claim_generation` of the selected checkout. R1 and R2 are release reviews.

| # | State before | Event | Result | Writes |
| --- | --- | --- | --- | --- |
| 1 | bound g, admissible, no receipt for this request | apply R1 (digest binds g) | `completed`; row released g+1; release record open | row, release, receipt |
| 2 | released g+1 by R1 | retry R1 (lost reply) | `already-recorded`, stored R1 result, `current {claimState: released, generation: g+1, releaseId}`, `receiptIsCurrent: true` | none |
| 3 | bound g | apply with a digest for another generation, path, occupant, or Store | `release-review-stale` | none |
| 4 | released by another review | apply R1 (not yet recorded) | `release-review-stale` (A3 finds zero bound rows) | none |
| 5 | bound g | two applies of R1 at once | one `completed`; the other waits on the transaction, then finds the receipt: `already-recorded` | one set |
| 6 | released g+1 | reclaim (K.8) | reclaim `completed`; row bound g+2 at the reclaim folder; release record ended `reclaim` | row, release end, move receipt |
| 7 | bound g+2, then released g+3 by R2 | replay R1 | `already-recorded`, stored R1 result, `current {claimState: released, generation: g+3, releaseId: R2's}`, `receiptIsCurrent: false`, text "This release finished earlier. The checkout's current state is shown separately." Never changes anything | none |
| 8 | inconsistent committed release state: a released row without exactly one open release record, an open release record on a bound row, or a receipt whose stored release ID has no matching release record | any apply | `store-unsafe` with the Store check next action | none |
| 9 | bound g | apply R1 while B runs a freshly reviewed `setup --adopt` | Before release commits, B's adopt is refused by the claim. After it commits, B's later adopt is a separate operation with its own review | release only |
| 10 | released | separate registration of B at P before the follow-up | Allowed by its own review; the follow-up reports what it finds | none by release |
| 11 | bound g | fault after step 4, before commit | rollback; `bound g`; no record; no receipt; rerun works | none |
| 12 | committed | follow-up preview fails, is denied, or sees another binding | `release: completed` with receipt; `followUp {status: failed, denied, unavailable, or blocked}`; `nextAction` = run the checkout preview at P | none |
| 13 | bound g; target config or path changes after the in-transaction read | commit | Release is still correct: it changes only A's lookup; B's later step re-reviews. Drift seen before commit gives row 3 | as row 1 |

An ordinary bound checkout with no release history is the normal first-apply state of row 1. It is never `store-unsafe`.

**K.7 Follow-up result.** `{ release {status: completed | already-recorded, receipt, releaseId, receiptIsCurrent}, current {claimState, generation}, followUp {status: ok | failed | denied | unavailable, preview | error}, projectFilesChanged: false, nextAction }`. `followUp.preview.status` is normally `portable-unregistered` (next: `make-docs setup --adopt`); `blocked` with candidates when B has a checkout elsewhere; or `blocked` with a new `pathClaim` when another writer bound P after commit. With `nameNotice`, `nextAction` says adoption will stop on the name until `.make-docs/config.yaml` field `projectName` changes or is removed, then `make-docs setup --adopt`. Release never edits B's config, never renames A, and never merges IDs.

**K.8 Reclaim (conditional).** A released checkout can be bound again only by the existing move operation with a typed released source:

- Move preview at a folder X that declares project A lists each released checkout of A as a candidate `{source: {kind: released, releaseId, generation, formerRoot}}`. It never calls `lstat`, lock search, or canonicalization on any path of that source. The explicit recorded released state replaces the "old path absent" fact.
- Every other move rule stays (PRD 38 R-CHECKOUT-2 to R-CHECKOUT-11, PRD 18 R-MOVE-COMPAT-4): a saved ledger, readable saved evidence, at least one independent ownership fact at X, no claim at X, no pending work, no lock at X, no pending tool operation.
- The digest binds `releaseId` and `generation` in place of the source path and key.
- Apply takes typed input `source: {kind: released, releaseId}` (CLI `--source-release <id>`, exclusive with `--source-root`). Compare-and-swap on `claim_state = 'released' AND claim_generation = ?` and the open release record; it sets the path, key, and verification, sets `bound`, increments the generation, ends the release record (`ended_by = 'reclaim'`, `end_receipt_id`), and writes the existing `checkout-move:` receipt with `sourceState: released`, `releaseId`, and `sourceRoot: null`. A retry with the same receipt facts returns `already-completed`.
- Unsupported reclaim (no ledger, for example after `setup remove`; unreadable evidence; zero ownership facts; a claimed X): preview names the blocker and says "Checkout <id> cannot be bound again here. Its records stay. To use this folder for project <A>, register a separate checkout." Separate registration then makes a new checkout ID and inherits nothing.
- Setup at a folder that declares A, when every checkout of A is released: `bindCheckout` refuses `checkout-released` naming the move preview and the registration route. No automatic rebinding.

This is the only reclaim. The move proof for bound sources does not change.

**K.9 Schema branches and the Store-only conversion route.**

| Store | Release preview | Release apply | Status |
| --- | --- | --- | --- |
| Absent, unsafe, newer, corrupt | typed outcome | typed outcome | typed outcome |
| Schema below 6 | `blocked`, `store-conversion-needed` without `pathClaim` | refused, nothing written | legacy branch |
| Schema 6 to 8 | read-only facts, tables by version; `blocked`, `store-conversion-needed` | refused, nothing written | legacy branch with `pathClaim` |
| Schema 9 | as 6 to 8; `factory_assignments` must exist with its expected shape, else `store-unsafe` | refused, nothing written | as 6 to 8 under a schema 10 build |
| Schema 10 | full; the release table and claim columns must exist with their shape, else `store-unsafe` | full | full |

The conversion next action is `make-docs setup` at P. **Setup's Store conversion is a Store-only prerequisite (PRD 38 R-DB-5, R-DB-8; PRD 07 R-SETUP-CLI-39).** Its required order is:

1. Select and admit the Store.
2. Review the Store-only migration and, when approved, run it under the existing bootstrap and exclusive Store coordination, with the existing access, backup, schema, write guard, and transaction guards.
3. Commit its Store-scoped journal row, receipt, and version. Their subject is the Store schema, not a project operation.
4. Only then evaluate the target's checkout identity and project state.

The conversion binds no checkout (neither A nor B), updates no project register row, writes no project quiescence or project receipt record, and changes no project file. It needs no project config ownership at the target and no project receipt as a precondition. A foreign claim at the target does not block it, and it does not depend on releasing the claim first. After conversion, the foreign claim is unchanged; setup then stops with the PRD 39 R-CHECKOUT-14 next action, which names the release preview when it is admissible. Dry run and decline change nothing and say so. A pending, busy, or unsafe Store gives its existing typed outcome and changes nothing. No new command, schema version, authority role, or cleanup guarantee is added. This removes the cycle where the printed recovery step would stop on the same claim before it converts the Store. P6 owns this order in its one migration; P16 runs the path end to end (MD10-K16, W36-I14).

**K.10 Next actions in a schema 10 build (PRD 39 R-CHECKOUT-14).** Releasable and caller admitted: the release preview, then apply. Releasable, caller is MCP or native-rule: the release preview, and for apply the exact direct CLI command ("Run this in a terminal"). Blocked: the blocker's own next action, or its terminal `unsupported` text. Store conversion needed: `make-docs setup` at P (K.9).

**K.11 Twins.** The deterministic core owns admission, digest, transaction, receipts, generations, reclaim, and texts. The agentic twin, upstream first: run the release preview; report holder, occupant, blocker, name notice, and reclaim prerequisites in plain words; apply only through the direct CLI route and only under an explicit instruction covering this exact claim; through MCP, give the person the exact CLI command and stop; never edit the Store, folders, or `projectId`; never infer identity from a remote, a missing folder, an edited config, or matching content.

### Setup removal

`setup remove` keeps the checkout binding by design (PRD 38 R-XFER-9, R-LIFE-2) and never releases a path claim. Release never needs the moved folder. Behavior in the moved folder is reported and source-derived only (H1).

### Cases

The 50 design cases (MD10-D1 to D11, MD10-S1 to S13, MD10-K1 to K26) and the 2 plan integration cases (W36-I14, W36-I15) are listed with scenario, expected result, phase, and boundary in the [W36 R0 validation traceability](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#md-10-d1-to-d11-s1-to-s13-k1-to-k26). Every case uses two independent synthetic project IDs, generic names, and isolated homes and Stores. No case uses a personal project, ID, path, Store, or moved backup. No case has run. The 50 rows need not be 50 harnesses: tests group them into release, adopt, and name; activity and authority refusal; stale, retry, and fault; conditional move; released readers and schema compatibility; and diagnostics and machine scope.

## Alternatives Considered

| Question | Rejected option | Reason |
| --- | --- | --- |
| How is a released claim stored? | A schema-free string marker in `root_path` | A relative string resolves against cwd; no finite proof covers every published reader; old clients cannot be patched |
| Delete the row instead? | Delete | Removes history and cascades to work sync and cache rows |
| Which phase owns release? | Put release in P6, or extend P3 | P6 is the Track B root with no P3 edge, and mixing a feature into the migration phase blurs it; P3 is Track A and cannot use schema 10 |
| How can a released checkout be bound again? | Move as an unconditional undo | Move needs a saved ledger and proof; an undo for every case would weaken R-CHECKOUT-2 and R-MOVE-COMPAT-4 |
| How is the Store check fixed? | Add `--target-root` to the CLI | The operations declare `project: none`; a flag keeps the wrong default |
| Who may apply a release? | MCP with `allowWrite`, digest, and B's grant | MCP authority comes from the target folder's config, which declares B; nothing grants A |
| Should matching content decide admission? | Yes | The same template gives the same bytes in A and B |
| How do retries work? | Match any old receipt while the row is released | The generation stops R1 → reclaim → R2 → R1 from passing as current |
| How does a schema 10 build reach release on a schema 9 Store? | A new machine-scoped migration command; or leave the setup order to be proved later | No new route is needed; the existing setup route must convert the Store before any checkout identity check, or the printed recovery step blocks itself |
| Track A text before release ships | Name a future command | Naming a command that does not exist breaks the loop rule |

## Consequences

- Track A gains truthful diagnostics and machine Store scope with no schema change. A Track A build says plainly that it has no supported release. Track A stays independent and can ship alone.
- The schema 10 release unit grows by one phase (P16) and one rebuilt table plus one new table inside the one 9 to 10 migration. No second schema step is added.
- The conversion inside setup must be decoupled from project binding. Today's checkpoint-9 path records quiescence through `bindCheckout`; the schema 10 path must not. This is a P6 obligation, not a P16 fix-later.
- An agent cannot finish a release through MCP alone. It gives the person one terminal command.
- Some releases cannot be undone by reclaim. Preview says so beforehand.
- A same-name occupant must change its optional `projectName` before adoption.
- Older published clients refuse or fail against a schema 10 Store; that is unverified until MD10-K17 runs at EB3.
- Evidence limits: the source facts are a finite scan, repeated and source-tested in P16 T1. The owner's exact looping command chain is not traced. No command named here exists today. MD-9 stays deferred.

### Decision log

| ID | Pick | Trade-off |
| --- | --- | --- |
| DO-1 | New design file for MD-10 | One more design in W36 |
| DO-2 | Explicit schema 10 claim state, nullable active path, retained history | One table rebuild in P6; release leaves Track A |
| DO-3 | P3 keeps diagnostics and machine scope; new P16 owns release; P6 owns schema | One more phase; P15 waits for P16 |
| DO-4 | Release does not free the holder's name | A same-name occupant edits its optional `projectName` |
| DO-5 | Conditional reclaim through typed released-source move | Some releases cannot be undone |
| DO-6 | Three facts for machine scope | An agent without a grant gets a denial with the terminal command |
| DO-7 | Apply only on an admitted direct-cli launch | An agent hands the person one command |
| DO-8 | Content matching is information only | — |
| DO-9 | Derived request ID, generation compare-and-swap, historical replay reported apart | A second result field (`receiptIsCurrent`) |
| DO-10 | Store-only conversion inside setup, before any project binding or checkout identity check | P6 must decouple the conversion from project quiescence records |
| DO-11 | Track A says "no supported release in this version" | The owner stays blocked until the schema 10 release |

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [MCP Entry Ownership and Key Lifecycle](2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) (D7 checkout wording), [Work Evidence History](2026-12-08-work-evidence-history.md) (the joint Store schema step), [Upgrade Compatibility Classification](2026-12-08-upgrade-compatibility-classification.md) (D3.4 recovery admission; the deferred recovery cleanup)
- Reason: Checkout binding had no W36 design owner. This design adds Track A diagnostics next to MD-1/2 D7 and joins the one schema 10 step of MD-4.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 38 owns checkout binding and the Store, PRD 39 owns command grammar and next actions, PRD 25 owns access and MCP profiles, PRD 07 owns setup text and order, and PRD 18 owns move compatibility. This design changes behavior inside those owners and adds no new PRD subject.
- Coordinate Handoff: W36 R0, amended in place (owner-requested amendment, cited in the path claim amendment record). Parts D and S join Track A phase P3. Part K joins the schema 10 release unit: P6 owns its schema and the Store-only conversion order, and new phase P16 owns the operation.
