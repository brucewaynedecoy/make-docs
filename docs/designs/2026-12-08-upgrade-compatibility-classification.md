---
title: "Upgrade Compatibility Classification"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 18 owns compatibility classification and migration safety, PRD 15 owns managed router blocks, PRD 17 owns system asset materialization, and PRD 25 owns CLI and MCP operation boundaries. This design changes behavior inside those owners. It adds no new PRD subject."
  coordinate_handoff: "unresolved; planner must resolve before writing. Stage 1 proposal places MD-7 in the same Wave as MD-1/2 and MD-6 hardening (its Wave A, no Store schema change). W35 R0 is the highest current coordinate."
---

# Upgrade Compatibility Classification

## Purpose

This design fixes Stage 1 item MD-7. After a person upgrades the Make Docs package, a project that the older version installed can refuse normal commands with a vague message. The recovery command that the message names then refuses too.

The design gives one shared rule that classifies each installed asset first by integrity and then by freshness. It says when a command proceeds, when it stops, what it says, and which one command repairs the project without turning on harnesses the person did not choose. It authors no code and no tests. Implementation waits for the second owner gate.

## Context

### Accepted scope

The owner approved the revised Stage 1 scope on 2026-12-08. Labels follow that proposal: **[P]** product, **[C]** configurable, **[M]** maintainer, **[E]** engagement, **[X]** example. The fix covers any pair of package versions. [X] The published 2.1.0 → 2.1.1 upgrade is the regression case, not the target.

### What happened

The [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-upgrade-evidence.md) keeps the redacted facts. In short:

1. A fixture project was set up with the published 2.1.0 package, harness methods all `none`. Status: Proven.
2. The 2.1.1 template differs from 2.1.0 in five files: root `AGENTS.md` and `CLAUDE.md` (one added line about the work store), `docs/work/AGENTS.md` and `docs/work/CLAUDE.md` (one changed line), and the reference `work-store.md`. Status: Proven by a file compare of the two published packages.
3. With 2.1.1, a project command refused: "Router evidence changed or is malformed at AGENTS.md. Run setup reconfigure and review the conflict." The project's `AGENTS.md` had not been edited. It was still the intact 2.1.0 block. Status: Proven. The exact command line was not saved; file names show it was the surface ensure step.
4. `setup reconfigure` then refused: "Codex is included but has no explicit method. Pass the matching method flag, including `none` to disable it." Status: Proven.
5. Reconfigure with an explicit method for each harness completed. It updated exactly the four changed routers and left the others as no-ops. A later surface ensure and a repeat ensure were clean. Status: Proven.

Source of the first refusal: `packages/cli/src/operations/project/ops.ts` compares the router body with `getThinRouterManagedBody(...)` for the **running** package. It throws one message for three different states: an edited block, a malformed block, and an intact block from an older template. Source of the second refusal: `packages/cli/src/setup-system.ts` requires an explicit method for each included harness.

### Evidence limits

- The snapshot of project files and Store right after the first refusal was not saved. This design does not claim saved evidence that the refusal changed nothing. The source shows the check runs before the write.
- The fixture used harness `none` for all harnesses. It does not prove that a configured harness method survives the recovery.
- No Windows or Linux run of this defect exists.
- Some output files of the fixture are empty because the command failed before it printed JSON; the error text was saved instead.

### Reported ownership case (added after plan review 3)

The [reported ownership evidence](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-reported-ownership-evidence.md) keeps an owner-reported case. Status: Reported. No author reproduced it.

A project was ready at 2.1.0 with no pending operation. With 2.1.1, `project surface ensure` said router ownership was not trusted for `.make-docs/AGENTS.md`. An explicit-method reconfigure finished and the project became ready at 2.1.1. Every later setup preview was a no-op, also with `--conflicts keep` or `--conflicts overwrite`. The same ensure still refused for the same file. Its managed block was intact and held an older template body.

This is a different gate from "What happened": the **ownership** check fails before the body check. Source narrows the possible failed predicates for a ledger that loads (the evidence note lists them). Under the reported premises, a router recorded as `project-owned` is a strong explanation for the ownership refusal and the no-op, because setup preserves it as a no-op that no conflict option reaches. This is a conditional hypothesis (H1 in the evidence note), not a diagnosis. It does not explain the missing harness methods, the resource selection, or the nested projects.

Clean block markers and git history are context. They are not ownership proof.

The integration of this case, its owner-approved scope split, and the deferred recovery cleanup work are recorded in the [ownership amendment integration record](../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md).

### Constraints

- Installation and operation state stays in the Store. Recorded installed hashes already live there (router ownership records with `installedHash`).
- An edited managed block is the person's content. Setup never overwrites it silently.
- CLI and MCP give the same result. Core behavior keeps Windows, macOS, and Linux parity (D-041).
- A recovery command uses the person's real paths and the way they run Make Docs: the installed binary, or the package runner form. Never a maintainer checkout path.

## Human Experience Intent

Impact: `direct`

Affected humans: `user` Persona: a person, or an agent acting for them, who upgrades the Make Docs package and then keeps working in a project that an older version installed. `maintainer` Persona: a person who supports such projects.

Human goal or effect: keep working after an upgrade, or learn before anything changes exactly which one command brings the project up to date.

Experience promises:

- When the project's managed files have the same bytes as the new templates, commands work after an upgrade with no step.
- When the new templates differ, a guarded command (one that depends on the managed instructions) stops before it changes anything. It says "upgrade required", names the recorded and running versions when known, lists the files, and gives one complete command that works when copied.
- That recovery command is never refused for the same reason. Store, machine, and other-project work is not blocked by a stale project.
- That command keeps every harness method and selection the project and machine already have, including `none`. It never turns on a harness the person did not choose. When the project and machine records disagree, it asks instead of guessing.
- A managed block the person edited stays protected, also when the edit happens to equal the new template. The message names the file and says why it is protected.
- After the recovery command, a repeat run changes nothing.
- CLI and MCP give the same state, message, and command.
- Setup and the guarded commands use one ownership rule. When setup shows no change, a guarded command does not then refuse the same project for an ownership reason that setup did not show.
- When ownership cannot be proved, the message names the file, the proof that is missing, and the supported action that can change it, in a form that works in a terminal and in a headless run. It never says to repeat a command that cannot change the blocking condition.
- A file the person chose to keep stays theirs until they choose otherwise. The person can return it to Make Docs management with one explicit choice for that file.
- Recovery keeps the system resource selection the project has. An absent setting never means "remove all" or "add all".
- When Make Docs cannot read its own installation record, it says so, changes nothing, does not claim the project is ready, and does not offer a command that cannot help.
- When an unfinished operation cannot be finished or rolled back because the record it would publish cannot be read, Make Docs says so before it cleans up, locks, or changes a file, also when the person runs the recovery command directly. That refusal leaves the project files, the Store records, and the Store lock files as it found them. The Store's shared session keeps its existing rules (D3.4). This promise does not cover a refusal that comes later in an admitted recovery; that work is deferred (D3.4).
- A file's source version is named only when it is known. Otherwise the text says the file has "instructions that differ from this version", and it calls them older only when the evidence establishes that order. The running version is always named truthfully ("Make Docs is running <version>.").

Complexity kept out of the human path:

- Installed hashes, template profile bodies, ownership classes, and provenance states.
- The difference between bootstrap and on-demand checks.
- Per-asset version provenance, which stays available in machine output.

Evidence required:

- An authentic published-package regression: install the real published older package, set up a project, install the real published newer package, and run the matrix below. Snapshots of generated bytes, ownership, user content, settings, host config, and Store state before the command, right after the refusal, after recovery, and after a repeat.
- At least one fixture with a configured harness method (not only `none`) and a host config file, proving that recovery keeps it.
- CLI and MCP parity for every case.
- Human Experience Review of the real refusal text and recovery result.
- The existing D-041 installed-package matrix on Windows, macOS, and Linux.
- The reported-ownership fixtures (U27 to U43). After each successful apply, setup's plan and the guard agree.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None. The check reads the same small set of managed files that the current router check already reads. | None | None |

## Decision

### D1. One shared classifier [P]

Add one pure classifier, `classifyInstalledAssets`, in the operations layer. Its input: the project root, the Store's installed records for the project's managed assets, and the running package's templates and profile. It makes no write. It never follows a symlink and never reads a file whose path failed the safety check.

For each managed asset it returns:

```text
{
  path,                  // project-relative
  assetClass,            // "router-block" | "system-resource" | "other-managed"
  trust,                 // "trusted" | "untrusted" | "untracked" | "project-owned"
  integrity,             // "intact" | "edited" | "malformed" | "missing" | "unsafe" | "not-checked"
  freshness,             // "fresh" | "stale" | "not-checked"
  recordedSourceVersion, // a version only when D6 establishes it, else "unknown"
  runningVersion,        // the package version running now
  protected,             // true when integrity is "edited"
  reason                 // one plain sentence
}
```

And one summary: `state` = `compatible` | `upgrade-required` | `conflict` | `unsafe`.

### D2. Prerequisites, then integrity, then freshness [P]

The classifier runs in four steps. Each step runs only when every earlier step passed for that asset. Freshness is judged only inside the trusted boundary.

**Step 0, Store guards (unchanged).** The existing Store checks run first and keep their own refusals and messages: Store access, Store safety, and the newer-schema refusal. The classifier never runs on a Store that one of these refused, and it never turns their refusal into `upgrade-required` or a warning. [X] A Store at schema version 10 opened by an older CLI keeps the newer-schema refusal.

**Step 1, trusted ownership (kept from today's check).** For a router block, the existing prerequisites in `packages/cli/src/operations/project/ops.ts` stay as they are: the file record's `ownershipClass` is `managed-block`; its `sourceId` equals the ownership record's `sourceId`; the ownership record is `managed-snapshot`, `provenanceState` `verified`, and `lifecycleDisposition` `active`; and the ownership record's `installedHash` equals the file record's `hash`. For a system resource, the matching existing record checks apply (`managed-snapshot`, `active`, and its `installedDigest`). The plan lists them from source.

| Finding | `trust` |
| --- | --- |
| No Store record for a file the profile manages | `untracked` |
| Record exists, `ownershipClass` `project-owned` | `project-owned`. Excluded from integrity and freshness. Never stale. Never repaired. |
| Record exists, any other prerequisite fails | `untrusted` |
| All prerequisites hold | `trusted` |

Matching hashes never make an `untrusted` record trusted.

**One ownership rule.** Step 1 is the only ownership rule. The guarded operations, the diagnostics, and the plan step of setup call the same function.

**Project-owned classification.** A path is classified `project-owned` only when its records meet every retained P4 router predicate except the class: router and file records both `project-owned`, the same `sourceId`, `installedHash` equal to the file `hash`, `provenanceState` `verified`, `lifecycleDisposition` `active`, and an `adoptionReceipt`. A loaded `project-owned` record that is `incomplete`, `ambiguous`, `contradictory`, or not `active` is `untrusted`. It is not exempt because its class field says `project-owned`. A system resource keeps its own trust and override predicates, including the current-hash proof that recognizes a verified project-owned resource override (PRD 18).

**Project-owned assets in guarded operations.** A `project-owned` classification gives no ownership or freshness contribution to the summary, as above. It gives no permission to write the asset. It waives no other check: Store guards, path safety, configured routing, target ownership, override rules, and prepared-plan proof keep their own refusals. For a `project-owned` router that a guarded operation does not write, the operation checks its path with `lstat` only (no read, no link followed): a link or a form that is not a plain file gives `unsafe`; an absent file gives `missing`. This `lstat`-only rule applies to that path-safety check; it does not replace the resource current-hash proof above. For a `project-owned` path that the operation would write, the operation's existing target ownership check stays and refuses; its message names the per-path return-to-management disposition (D3.2).

**Record coherence.** Every ledger that setup plans must pass the existing loader rules (evidence note S1 and S1r) **before any project or Store write**. Today this check runs only at the final commit (evidence note S6); moving it earlier is new. A planned ledger that fails is a defect: setup refuses before any write, names the path and the failed rule, and never saves it as a pending `after_ledger`. The validator is not relaxed. Each path's two records follow its disposition (D3.3). This check covers a ledger at the time it is planned. A ledger that an operation saved earlier is checked again at the time recovery uses it (D3.4 item 3).

**Step 2, path safety, presence, and parse.** Only for `trusted` assets. Use `lstat`. Do not follow links.

| Finding | `integrity` |
| --- | --- |
| Symlink in the managed path, or a path that is not a plain file | `unsafe`. The classifier does not read it. |
| File or block absent | `missing` |
| Block markers broken, or body not parseable | `malformed` |

**Step 3, integrity.** Compare the actual managed body with the **recorded installed hash** in the Store. Never with the running template.

| Finding | `integrity` |
| --- | --- |
| Body hash ≠ recorded installed hash | `edited` |
| Body hash = recorded installed hash | `intact` |

**Step 4, freshness.** Only for `intact` assets. Compare the actual body with the running package's template body for this project's profile.

| Finding | `freshness` |
| --- | --- |
| Same bytes | `fresh`, even when `recordedSourceVersion` ≠ `runningVersion` |
| Different bytes | `stale` |

An `edited` asset gets `freshness: "not-checked"` and `protected: true`, also when its body equals the new template. Setup never adopts or replaces it without the person's reviewed conflict choice.

**Summary state:**

| Condition | `state` |
| --- | --- |
| Any `unsafe` | `unsafe` |
| Else any `untracked`, `untrusted`, `edited`, `malformed`, or `missing` | `conflict` |
| Else any `stale` | `upgrade-required` |
| Else | `compatible` |

`project-owned` assets do not change the summary.

### D3. Where the classifier gates, and where it only reports [P]

The classifier is not a new gate on every mutation. It replaces the router check that already exists, in the same places, and adds a reporting role.

**Guarded operations (bootstrap).** Exactly the operations that run today's router evidence check before they write (for example `project surface ensure` and its MCP twin `project_surface_ensure`), plus any other operation that writes a Make Docs managed project asset outside setup. The plan lists the exact callers from source by reference search. For these operations, the classifier runs after the Step 0 Store guards and before any project or Store write.

| `state` | Guarded operation |
| --- | --- |
| `compatible` | Proceed. |
| `upgrade-required` | Refuse, code `upgrade-required`. |
| `conflict` | Refuse, code `managed-asset-conflict`. |
| `unsafe` | Refuse, code `managed-asset-unsafe`. |

A refusal happens before any write, so a refused operation leaves the project and the Store unchanged.

**Not guarded by the classifier.** These keep their existing guards and gain no stale-project veto:

- The repair commands: `setup`, `setup reconfigure`, and `setup --adopt` (D3.1).
- Machine-only commands: `setup system`, `setup remove` for machine entries, `update`, and `uninstall`.
- Store maintenance and recovery: Store check and clean (MCP `setup_store_check`, `setup_store_clean`, and their CLI twins), Store schema migration, and `project state recover`.
- Work and evidence operations that write only Store records and no managed project asset, for example `work add`, `work claim`, `work close`, `project checkpoint`.
- Operations on another project in the same Store.

If an existing operation in this list already has its own managed-asset check, that check stays as it is.

**Diagnostic surfaces.** `setup compatibility check` (MCP `setup_compatibility_check`), `project state status`, and the plan step of `setup` and `setup reconfigure` show the same classification. They never write. For an `unsafe` asset they report the path and the unsafe form from `lstat` only, and never read through it.

**Other read-only operations.** They keep their existing behavior and guards. The classifier does not block them. An operation that already reads managed assets may add a `compatibility` warning field, but only from a classification that obeys Step 0 to Step 2: it never follows an unsafe path and never bypasses a newer-schema, access, or safety refusal. This is not a block on read-only commands.

#### D3.1 The repair path runs through its own legitimate guard

`setup reconfigure` (and the project step of `setup` and `setup --adopt`) does not treat `upgrade-required` as a refusal. Its plan step classifies every managed asset and plans a scoped repair:

| Classification | Planned action |
| --- | --- |
| `trusted`, `intact`, `fresh` | `noop`. On apply, the existing ownership refresh records the running version (D6). This is record-only change RC1 (D3.3): no file byte changes. |
| `trusted`, `intact`, `stale` | `update` of the managed block or resource only, under the approved run (`--yes` or one interactive approval). Bytes outside the managed block stay. |
| `edited` | Conflict, handled by the existing conflict policy. `--yes` alone never overwrites it. `--conflicts keep` keeps it and updates the rest; the file stays protected and is not counted as resolved. Its records are carried (D3.3). |
| `missing` | Existing reconfigure disposition (`create`). |
| `untrusted`, `untracked` | A reviewable ownership item (D3.2). Never applied under `--yes` alone. Never shown as "no change". Its records are never promoted. They are carried in a published ledger only after a resolved keep (D3.3). |
| `malformed` | Existing reviewed conflict flow. |
| `project-owned` | No write by default. The plan lists it as "kept as your file" with its path. It is a reviewable item that the person can return to management (D3.2). |
| `unsafe` | The whole reconfigure refuses before any write, as today. |

**Ledger that does not load.** See D3.4. Setup, the guard, and the diagnostics report `ledger-invalid` with the failed loader rule. They report no ownership classification and write nothing.

**No silent no-op for ownership.** A plan with an unresolved `untrusted` or `untracked` item is not "no change". In a non-interactive run it fails on that item before any write, as PRD 07 requires for unresolved evidence. That run saves no pending ledger and publishes nothing; the committed ledger stays byte for byte (D3.3 row 6). Other independent work in the plan is reported separately.

**Convergence.** A complete supported repair leaves the plan step and Step 1 in agreement for every path: the original guarded command then works, and a repeat is a no-op. A keep choice is an honest outcome, not a convergence claim: the result says the file is kept and what that means for guarded commands (D2). When proof or a choice is still missing, the result names the path, the missing proof, and the supported next action, and makes no "run your command again" claim.

Reconfigure keeps its own guards: Step 0 Store guards, path safety, and the existing plan snapshot compare-and-swap (`LifecyclePlanSnapshot`) between plan and apply. A file that changed since the plan is not written. Validation of each written block runs before the write. When the plan contains a refusal, nothing is written to the project or the Store.

#### D3.2 Ownership items are explicit per-path dispositions in the frozen plan

An ownership item is one path in the frozen per-path resolution map that PRD 07 and PRD 05 already define. Preview and machine output list it with its classification, its failed Step 1 predicates (`missingProof`), and the dispositions it allows. Apply needs authority that covers the chosen disposition and its exact outcome. That authority comes from the existing interactive review, or from an explicit non-interactive disposition for that path. `--yes` alone is approval only: it neither selects a disposition nor supplies missing proof. Authority that the caller already holds is not asked for again. An unresolved item blocks only its own repair, with a precise next action.

Two outcomes exist, and they are never mixed:

1. **Record repair.** It restores old managed metadata without a byte write (RC5 in D3.3). It is offered only when independent evidence, other than the defective record itself, proves for the same project identity, checkout, path, and source that Make Docs recorded these exact bytes as `managed-snapshot`, `verified`, and `active`, and that no later recorded disposition (keep, adoption, export, or conflict) changed that. A record never proves itself by its own `installedHash`. No source-backed evidence class meets this bar today. A retained completed operation ledger (`installation_operations.after_ledger`) is a candidate that P4 tests against the bar; it may be pruned and may predate a person's choice. Until P4 proves a class, record repair is not offered and not built. If a proven restored baseline is stale, the plan shows the block update as its own item; without authority for that update, the result stops truthfully at `upgrade-required`.
2. **Adoption of a new baseline** (return to management). An explicit disposition for that path makes Make Docs manage it from now on. When the body differs from the running body, the existing export-and-replace writes the running body inside the block (bytes outside the block stay). When the body already equals the running body, only the records change and no byte is written. In both forms the records are exactly the D3.3 row 2 pair; the equal-body form is record-only change RC2. The result says the history before adoption is unavailable and does not claim the bytes were managed before.

Admissible outcomes per state:

| State (loaded ledger) | Record repair | Adoption (explicit per path) | Explicit keep for the path | No disposition |
| --- | --- | --- | --- | --- |
| `project-owned`, all P4 predicates met | Never: the receipt records a choice | Yes | No change | Kept as the person's file; records carried and published (D3.3 row 3) |
| `project-owned` but `incomplete`, competing claims, or not `active` | Never | Yes, per path | Kept; stays `untrusted`; records carried and published (D3.3 row 5) | `untrusted`, unresolved; nothing published (D3.3 row 6) |
| `managed-snapshot`, `provenanceState` `incomplete` | Only with proven independent evidence | Yes | Kept; stays `untrusted`; row 5 | `untrusted`, unresolved; row 6 |
| `ambiguous` or `contradictory` (competing claims) | Never | Yes, only per path, with every claim shown; never by a batch policy | Kept; stays `untrusted`, every claim kept; row 5 | `untrusted`, unresolved; row 6 |
| `lifecycleDisposition` `preserved-export` or `superseded-managed` | Never | Yes | Kept; stays `untrusted`; row 5 | `untrusted`, unresolved; row 6 |
| `lifecycleDisposition` `conflict` | Never | Existing conflict review | Existing conflict keep; protected; row 5 | Existing conflict flow; protected |
| No record (`untracked`) | Never | Yes | Kept; no record written (D3.3 row 7) | `untracked`, unresolved; row 6 |
| Ledger does not load | Not an ownership item (D3.4) | — | — | — |

Equal bytes change nothing in this table. A path whose bytes equal the running body is still an ownership item when its records fail Step 1. Without its explicit per-path disposition it is never promoted, also under `--yes` alone and under a batch `--conflicts overwrite` (evidence note S3a; this removes that path).

An `edited` path, including one edited to equal the new template, stays protected also when its records are defective. Only its explicit per-path disposition changes it.

**Non-interactive form.** The CLI accepts one explicit disposition per path. Proposed spelling (new; PRD 39 confirms the name): `--conflict-resolution <path>=<keep|overwrite>`, repeatable. `overwrite` for a `project-owned` or `untrusted` path means adoption (outcome 2). `keep` for an `untrusted` path resolves the item as kept: its records are carried (D3.3), it stays `untrusted`, and the result says that guarded commands still refuse this path for ownership until it is returned to management. `keep` for a `project-owned` path changes nothing. Precedence: a per-path disposition wins over the batch policy for that path. Two different dispositions for the same path in one run are refused before any write as a usage error; Make Docs does not pick one. The batch `--conflicts keep|overwrite` keeps its current scope and its current meaning for paths already in that scope; this amendment does not treat it as absent authority there. It does not reach a `project-owned` or `untrusted` path, so a batch run never undoes an earlier keep, never adopts an unproven path, and never resolves an `untrusted` item. MCP `setup_plan` returns each ownership item with `missingProof`, the allowed dispositions, and the exact argument list for the CLI apply. No MCP apply tool is added; existing MCP mutations keep their approval and `allowWrite` behavior.

Protection: the plan snapshot compare-and-swap covers the bytes and the Store records of the path. A change between plan and apply blocks the write. The two records of one path are published together in one ledger and always form one D3.3 pair; one is never published without the other. A dry run and a refusal write nothing. Path safety runs first; links are never followed or read through.

#### D3.3 Each path's file record and ownership record describe one baseline

The table uses the loader's field names. "Running package" means the package whose ledger is being published; the loader requires every router entry's `sourcePackage`, `sourceVersion`, and `sourceImmutableRef` to equal it (evidence note S1). These are "the three source fields" below.

| Row | Disposition | File record | Ownership record | Bytes | Published |
| --- | --- | --- | --- | --- | --- |
| 1 | **Written or refreshed by setup** (`create`, `update`, trusted-fresh refresh) | Router: `managed-block`, `sourceId`, `hash` = written body. Resource: `managed-projection`, `sourceId` `resource:<uri>`, `hash` = written body. | Router: today's `createRouterOwnershipManifestEntry` result (`managed-snapshot`, `verified`, `active`, `expectedSourceHash` = `installedHash` = `hash`, `adoptionReceipt: null`). Resource: `managed-snapshot`, `installedDigest` = `hash`, `active`. | Written, or unchanged for the refresh | Yes, by the approved run |
| 2 | **Adopted** (D3.2 outcome 2, explicit per path) | Same as row 1, with `hash` = the verified running body after any export-and-replace. | Router: `ownershipClass` `managed-snapshot`, `provenanceState` `verified`, `competingClaims` `[]`, `lifecycleDisposition` `active`, `expectedSourceHash` = `installedHash` = `hash`, `adoptionReceipt: null`, running-package source fields, `lastVerifiedAt` = apply time. Resource: `managed-snapshot`, `installedDigest` = `hash`, `active`; the resource type must be in the published selection (evidence note S1r). | Export-and-replace when the body differs; none when equal | Yes, by the approved run with the per-path disposition |
| 3 | **Kept by earlier choice** (`project-owned`, all P4 predicates met, no new disposition) | Carried: unchanged (`project-owned`, same `sourceId`, same `hash`). | Carried: unchanged except the three source fields. Resource: unchanged. | None | Yes, by the approved run. No new disposition is needed; the earlier receipt is the choice. |
| 4 | **Kept by `--adopt` keep** (existing route, evidence note S5). Applies only when the path's earlier records are absent, pass Step 1 as trusted, or are `project-owned` with all P4 predicates met. | `project-owned`, `hash` = current bytes. | `project-owned`, `installedHash` = that `hash`, the existing receipt when one exists, else a new receipt, as today. | None | Yes, by the `--adopt` run with its keep policy, as today |
| 5 | **Kept by a resolved keep**: an `edited`, `malformed`, or `conflict` path kept by the existing conflict policy or review; an `untrusted` path kept in the interactive review or by `--conflict-resolution <path>=keep` | Carried: the earlier file record, unchanged. | Carried: the earlier ownership record, unchanged except the three source fields. | None | Yes, by the approved run. The path keeps its classification. It is not counted as resolved or converged. |
| 6 | **Unresolved**: an `untrusted` or `untracked` item with no disposition | In the planned candidate only: the row 5 pair, or no record for `untracked`. | In the planned candidate only: the row 5 record, or none. | None | **No.** The planned candidate is validated and shown. Interactive: the existing review holds the item until the person gives its disposition. Non-interactive: the run refuses on that path before any write (D3.1); no pending ledger is saved and nothing is published. |
| 7 | **Untracked, kept** (a resolved keep on a path with no record) | No record. | No record. | None | Yes: the published ledger still has no record for the path. |

Rules:

- **Carried record.** Rows 3, 5, and 6 carry the earlier records. A carried file record keeps its class, `sourceId`, and `hash`. A carried router record keeps its `ownershipClass`, `installedHash`, `expectedSourceHash`, `provenanceState`, `competingClaims`, `lifecycleDisposition`, `adoptionReceipt`, and `lastVerifiedAt`. Only the three source fields move, and only because the loader makes every router entry name the package of the ledger that holds it. That move says nothing about the bytes. It is not a refresh, not a verification, and not a new baseline. A carried resource record changes no field. For a `project-owned` router this ends today's rewrite of `expectedSourceHash` to the running template hash (evidence note S14); that is new.
- **Never promoted.** A carried path never gains `verified`, `active`, `managed-snapshot`, a receipt, or a different hash. Equal bytes, a version change, a batch policy, `--yes`, and the act of carrying give none of these. This replaces today's rebuild for those paths (evidence note S3, S3a). Under the `--adopt` keep policy, a path whose earlier records are `untrusted` is outside row 4. It is an ownership item like any other: row 5 after a resolved keep, row 6 without one. It gets no new receipt and no `verified` state from the policy; today's rebuild gives both, and that stops (new).
- **Record-only changes: the complete list.** A record changes without a byte write only in the outcomes below. Each needs the authority in its row. No other record-only change exists.

  | ID | Record-only change | What changes | Authority |
  | --- | --- | --- | --- |
  | RC1 | Trusted-fresh refresh (row 1 with no byte change) | The three source fields, and `lastVerifiedAt` by today's rule. Class, hashes, provenance, and lifecycle already hold the row 1 values. | The approval that covers the run. |
  | RC2 | Equal-body adoption (row 2 with no byte change) | Both records become the row 2 pair. | The approval that covers the run, and the explicit per-path disposition. |
  | RC3 | Carrying (rows 3, 5, and 7) | Only the three source fields of a router record. | No authority of its own, because it changes no class, hash, provenance, claim, lifecycle, or receipt. It is published only inside a ledger that an approved run publishes, and only for a path that is kept by an earlier choice or by a resolved keep. It is never published for an unresolved path (row 6). |
  | RC4 | `--adopt` keep (row 4) | The file and router records become `project-owned` with a receipt. | The `--adopt` run with its keep policy, as today, inside the row 4 limit. |
  | RC5 | Record repair (D3.2 outcome 1) | Managed metadata restored from proven independent evidence. | The D3.2 evidence bar, and the authority that D3.2 requires for that ownership item. Not offered and not built until an evidence class is proven. |

  An unresolved or kept path retains its earlier class, baseline hashes, provenance, claims, lifecycle, receipt, and `lastVerifiedAt`, except for the explicit keep rule of row 4 and the three source fields that the loader requires. It never gains managed trust from equality or from being carried.

- **Planned is not published.** A planned candidate ledger that carries records can be validated and shown without being saved. A version-changing run publishes carried records only when every ownership item in the plan is resolved (adopted, or kept by a resolved keep). A run that stops on an unresolved item publishes nothing and does not change the ledger's package version.
- The earlier `adoptionReceipt` of an adopted `project-owned` path is not kept as the new record's receipt (the loader requires `null`). It stays where it already exists: in the apply result and in the operation's retained `before_ledger`. No new history record is added.
- D6 states when a source version can be given. The three source fields of a record never give it by themselves; for a carried record the value is `unknown`.
- **Refuse when a coherent baseline is impossible.** If the plan cannot give a path a pair from this table, setup refuses before any project or Store write, names the path, and names the blocker. Known cases: a configured bootstrap router with no earlier records that must keep its bytes (the loader requires an entry and a matching file record, S1); an adoption of a resource whose type is not in the published selection (evidence note S1r). The plan never publishes an invalid pair, and the validator is not relaxed. Existing removal rules for paths that the new profile no longer configures are unchanged; they too leave both records present and coherent, or both absent.

#### D3.4 A ledger that does not load fails closed with a stated boundary

Two saved ledgers can fail `validateAndMigrateManifest`: the **committed ledger** of a checkout, and a **candidate ledger** that a pending or failed installation operation saved (`after_ledger` or `before_ledger`). Either failure is a **ledger defect**, not an ownership state. The loader is not relaxed for either. A candidate can fail although it passed when it was saved (for example under a later package), and a candidate that today's setup saved was never checked (evidence note S6). So the check at plan time (D2 "Record coherence") does not replace the check at use time.

1. **Committed ledger that does not load.** Setup, the guarded operations, and the diagnostics (`setup`, `setup reconfigure`, `setup backup`, the four guarded operations, `project state status`, `setup_compatibility_check`, `setup_manifest_read`, `setup_status`) fail closed for this checkout. They name the failed loader rule and the record path in it (for example `manifest.routerOwnership.routers.<path> must match manifest.files ownership`), the project identity, the checkout, and the selected Store home. They report no ownership classification and write nothing. They name a recovery command only when item 4 gives one.
2. **Recovery is not vetoed by the committed ledger.** `project state recover` stays outside the classifier's guarded set (D3). It does not load the committed ledger. Item 3 alone governs it. So a pending operation with an admitted mode can still finish or roll back, also when the committed ledger does not load.
3. **Recovery admission, in the shared recovery core.** The rule lives in the one core that every recovery entry calls (evidence note S12), not in a caller. It governs `project state recover <operation-id> --resume|--rollback` from the CLI, the MCP tool `project_state_recover`, the recovery review inside `setup` (resume and restore), `project layout apply` and `verify`, the Skills adoption apply, and any later caller, for a dry run and for an apply alike. A caller that already holds an operation ID gets the same rule as a caller that status sent.

   **Candidate.** The candidate of a mode is the exact value that the terminal commit of that mode would publish: the saved `after_ledger` for resume, the saved `before_ledger` for rollback. A candidate is **admissible** when (a) it is a ledger that passes the unchanged loader and whose `projectId` equals the project ID of the operation's checkout, or (b) it is a saved no-ledger value (SQL null or JSON `null`), which today's commit publishes as "this checkout has no ledger". In case (b) the loader has nothing to check and today's rules for that operation stay.

   **Order.**

   1. The existing read-only checks, unchanged: mode, Store home, checkout binding and identity, the operation belongs to this checkout, and the saved plan and its paths for a detached operation.
   2. An operation that is already completed or rolled back returns its status as today. Nothing replays, so no admission is needed.
   3. **Admission (new).** The core checks the candidate of the requested mode. This step only reads. When the candidate is not admissible, the core stops here, for a dry run and for an apply. It returns the existing recovery result shape with `status: "blocked"`, no planned change, the plain text of item 5 or the other mode's command (item 4), and `ledgerDefect: { rule, recordPath }`. It has not cleaned a lease, removed a lock row, taken a lock, replayed a file, or written a Store row. Its Store read uses the existing shared Store session (evidence note S15), whose rules this amendment does not change.
   4. The existing read-only blocks, unchanged: an incomplete plan on resume, `legacy.recovery`, the retired-path rules, detached-plan validation, and file conflicts. An admissible candidate is necessary, not sufficient. A dry run returns here, as today.
   5. **Apply only: the existing apply steps, unchanged.** Today's dead lease cleanup, dead lock row cleanup, writer lock, global lock when needed, second read, pending path-claim check, file-conflict check under the lock, detached cleanup, replay (with its copy fallback, which validates a replacement `after_ledger` before it saves it, evidence note S13), and the terminal commit with its loader check as the last check (evidence note S16). This amendment does not reorder, add to, remove, or change these steps. It makes no new promise about their refusals or their effects.

   **Wrappers.** A caller that wraps the core passes the core's `blocked` result, `ledgerDefect`, and next action through. It does not name its own command again for a mode that was not admitted (today the layout wrapper does, evidence note S13). The setup recovery review shows a choice as available only when its dry run is `ready`, as today, so a mode that is not admitted is shown as not available.

   Admission adds no approval, no prompt, and no wait. It asks for nothing that the caller of an admitted mode does not already give today.

   **What an admission refusal leaves.** For an admission refusal (a stop in step 3, for a dry run or an apply) and for every dry run, these are equal before and after the call:

   - project bytes and file times, project config, and host config;
   - every row of every table of the Store database, including `installation_locks`, `installation_operations`, `installation_steps`, `installation_ledgers`, the migration records, and `tool_operations`;
   - the Store lock files `installation-bootstrap.lock`, `global-assets.lock`, `installation-lease-recovery.lock`, and `removal.lock`, by presence and bytes, in the selected Store and in the machine Store.

   In these cases the core reaches none of the cleanup or lock steps of step 5. The Store access session of the call follows the existing shared session rules of PRD 38 R-DB-3, unchanged: for example, a Store open can remove the session entry of a proven-dead owner, and on Windows a session entry or an empty session folder can remain after a persistent sharing error. This amendment makes no promise about session entries or the session folder, and it does not use the session rules to remove a lock row or a lock file.

   **Deferred, by name.** The owner approved a scope split on 2026-12-08 (plan decision record PD-27). The items below are not part of this amendment and are **not fixed** by it:

   - (a) a confirmation, when an apply takes its lock, that the candidate is still the one that step 3 admitted, and the refusal for a changed candidate;
   - (b) any reorder of the dead lease cleanup, the dead lock row cleanup, or the writer lock, and any take-back of those steps after a refusal;
   - (c) any promise that a refusal after step 3 of an apply leaves the Store, its lock files, or its session entries as they were. This includes a lease cleanup refusal (a live owner, another recovery's guard, or an active Store removal), a refusal at the second read, and a candidate that changed after admission;
   - (d) the Windows session cleanup behavior of such a refusal, which follows PRD 38 R-DB-3 today.

   Today's behavior stays for each of them (evidence note S16). A candidate that changes after admission to a value that does not load is refused at the latest by the terminal commit, after the existing cleanup, lock, and replay steps ran, as today. The final verification of this amendment found that the mechanism proposed for (a) to (c) cannot work under the existing coordination and platform rules (the integration record lists its three reasons). This work is tracked outside W36 as one board item for reliable recovery admission and coordination cleanup refusal guarantees and Windows session cleanup compatibility; the [integration record](../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md#deferred-recovery-cleanup-work) names it. A later design must solve it. No text of this amendment says that a refusal after step 3 of an apply changes nothing.

4. **Status and every place that names a recovery command.** `project state status`, the `recovery-required` refusal that a new operation gives when it meets a pending one, the next action of a detached operation, and the setup recovery review take the mode from the item 3 admission, in its read-only form. None has its own rule. The choice: (i) the mode that today's rule picks (the detached operation's own command; else resume for a complete plan; else rollback), when its candidate is admissible; (ii) else the other mode, when its candidate is admissible and today's rules allow that mode for this operation; (iii) else no command, and item 5 applies. A named command is the dry-run form, as today; its result still shows file conflicts and the other existing blocks.

   | Committed ledger | Pending or failed operation | `status` | `nextAction` |
   | --- | --- | --- | --- |
   | Loads, or none exists | None | Today's value | Today's text |
   | Does not load | None | `ledger-invalid` (new) | The item 5 text. `ledgerDefect` is set; `recovery` is `null`. |
   | Loads, or does not load | Yes, and (i) or (ii) names a mode | `recovery-required`, as today | That mode's dry-run command. When the committed ledger does not load, `ledgerDefect` is also set. |
   | Loads, or does not load | Yes, and (iii) | `ledger-invalid` (new) | The item 5 text, naming each candidate that failed. No command. |

   A live writer still gives `writer-active` first, as today. Status runs the loader before it reports `ready`; it never reports `ready` from row presence alone. Machine output adds `pendingOperation.candidates`: one entry per mode with `mode`, `ledger` (`valid`, `none`, or `invalid`), and for `invalid` the `rule` and `recordPath`. It is an output value, not a stored field.

5. **No qualifying recovery.** Automated repair of a committed ledger that does not load, or of a pending operation with no admitted mode, is not supported in this amendment. Make Docs keeps the ledgers, the operation, and the project files as they are. The text says: the installation record for this project cannot be read; the failed rule; which record failed (the current record, or the record that the unfinished operation would publish or restore); nothing was changed; work that does not need this record still works; keep this output and report it to the Make Docs maintainers as a defect. Machine output adds `ledgerDefect: { rule, recordPath }` and `recovery: null`.
6. **Never offered:** `setup reconfigure`, `setup --adopt`, `setup backup` (it loads the same ledger), a recovery mode that item 3 does not admit, deleting or moving a ledger, an operation row, or a manifest, or editing the Store by hand. Repeating the refused command is never suggested.
7. **Kept working:** Store-free work, content work, unguarded operation groups, other checkouts, and the existing Store refusals (`store-not-configured`, `store-unavailable`, `store-unsafe`, `store-denied`) keep their current behavior. A ledger defect of one checkout is not a Store-wide error. Item 3 adds no guard to an operation that is not a recovery.

A future repair route is a separate design. It must state its approval, its project and checkout identity checks, and the snapshot it restores, and it must publish only a ledger that passes the unchanged loader.

### D4. Refusal shape and text [P]

Machine output:

```text
{
  ok: false,
  code: "upgrade-required" | "managed-asset-conflict" | "managed-asset-unsafe",
  message,
  compatibility: { state, recordedSourceVersions: [...], runningVersion, assets: [ ...D1 items that are not trusted+intact+fresh ] },
  recovery: { command, argv, keeps: { "<harness>": "<method>" , ... }, writes: [ paths ] } | null
}
```

Human text for `upgrade-required` (example with values filled):

> Make Docs is running 2.1.1. This project has instructions that differ from this version in 4 files: `AGENTS.md`, `CLAUDE.md`, `docs/work/AGENTS.md`, `docs/work/CLAUDE.md`. Nothing was changed. To update them, run:
>
> `make-docs setup reconfigure --yes --codex-method none --claude-code-method none --github-copilot-method none`
>
> This keeps your current tool choices. Then run your command again.

When `recordedSourceVersion` is `unknown`, the text says "instructions that differ from this version" and names no source version. Under D6, a stale router has no established source version, so this example names none. A stale comparison proves that the bytes differ, not which release came first, so the text does not say "older" or "was upgraded" here. An earlier form of this example said "still has instructions from 2.1.0", and a later form said "Make Docs was upgraded to 2.1.1" and "older instructions"; the ownership amendment integration and the PRD-stage wording pass replaced them (D6 reading rule).

For `managed-asset-conflict`, the text lists each path with its reason ("you edited the Make Docs block", "the block markers are broken", "the file is missing", "Make Docs has no trusted record for this file") and gives the reviewed path: run `<invocation> setup reconfigure` without `--yes` to review each file, or add `--conflicts keep` to keep the edited files and update the rest. For `managed-asset-unsafe`, the text names the path and the unsafe form, gives no write command, and `recovery` is `null`.

For an `untrusted` or `untracked` asset, the reason names the missing proof in plain words: "Make Docs has no record for this file", "the Make Docs record for this file is not verified", "two sources claim this file", or "this file left Make Docs management". Machine output adds `missingProof` with the failed Step 1 predicate names. For a `project-owned` target of a guarded operation, the reason is "you chose to keep this file as yours".

The recovery is computed from the present failed predicates and the effective new plan. It offers a command only when that plan, under supported authority, can change the blocking condition, and the command then holds the exact per-path disposition. When no plan can change it, the text names the missing evidence and the supported adoption, conflict, or recovery route, and offers no command. The text states a fact about an earlier attempt only when an existing receipt proves it; it adds no history record for this.

**Version wording.** The text names a source version for a file only when D6 gives that file a `recordedSourceVersion` that is not `unknown`. When the listed files have different known versions, the text names the version of each file. For a file with `unknown`, the text says "instructions that differ from this version" and names no version. The text may always name the running version ("Make Docs is running <running version>."). It says "older" or "was upgraded" only when the evidence establishes that order, for example a known source version that is lower than the running version; different bytes under the same version text are possible, so a difference alone never establishes it. It never fills an unknown source version with the running version, with the installation version from status, or with the package version of the installation record. Example when every listed file is `unknown`: "Make Docs is running <running version>. This project has instructions that differ from this version in 2 files: `.make-docs/AGENTS.md`, `.make-docs/CLAUDE.md`. Nothing was changed." The recovery command and its `recovery` object hold no source version, so they do not change.

**Where `ledger-invalid` appears (D3.4).** Each surface keeps its own envelope. The surfaces share the code or status value, the `ledgerDefect: { rule, recordPath }` object, and the meaning. They are not made into one object. All of these are output values; none is stored. PRD 18, 25, and 38 confirm the exact field names.

| Surface (CLI and MCP twin) | Placement |
| --- | --- |
| The four guarded operations; `setup compatibility check` and `setup_compatibility_check` | The envelope above with `ok: false`, `code: "ledger-invalid"`, `compatibility: null` (no ownership classification), `ledgerDefect`, and `recovery: null`. An existing `recovery-required` refusal for a pending operation that fires first keeps its code; the command it names follows D3.4 item 4. |
| `setup`, `setup reconfigure`, `setup backup` | The command's existing failure output with code `ledger-invalid` and the D3.4 item 5 text. The machine form adds `ledgerDefect` and `recovery: null`. No plan and no ownership item is shown. |
| `project state status` and `project_state_status` | Top-level `status` per the D3.4 item 4 table, `nextAction`, `ledgerDefect` for the committed ledger, and `pendingOperation.candidates`. |
| `setup status` and `setup_status`; `setup_manifest_read` | These have no top-level status today. The manifest part reports `present: true`, `manifest: null`, and `ledgerDefect`. The compatibility part of `setup_status` is `null`. The other parts are returned as today. Neither tool reports a usable installation. |
| `project state recover`, `project_state_recover`, and the wrappers of the recovery core | The existing recovery result with `status: "blocked"`, no planned change, `ledgerDefect`, and the next action of D3.4 item 4 or item 5. A refusal after admission of an apply keeps today's result and text (D3.4 item 3, step 5 and "Deferred, by name"). |

`recovery` is `null` in every row because the D5 recovery object describes a `setup reconfigure` command, and D3.4 never offers that command for a ledger defect. A qualified `project state recover` command, when one exists, is in the message and in `nextAction`.

### D5. Recovery command [P]

The classifier builds one recovery command:

- **Subcommand**: `setup reconfigure --yes` for `upgrade-required`. Interactive `setup reconfigure` for `conflict`. None for `unsafe`.
- **Harness methods**: one explicit method flag for **every** harness that setup requires a method for (`--codex-method`, `--claude-code-method`, `--github-copilot-method`). For each harness, read the project's recorded harness integration and the machine's recorded selection from the Store.
  - Both recorded and equal, or only one recorded: use that method.
  - Neither recorded: `none`.
  - Both recorded and different: do not guess. The recovery is interactive `setup reconfigure` with no `--yes`, and the message names both values for that harness.
  - `none` is written as `none`. The command never selects a method the person did not select, and never uses an all-harness option.
- **Resource selection.** Setup, reconfigure, and the recovery builder use one decision table. Checks that run first: same project and checkout identity; unsafe paths refuse in preflight (no inference reads through a link).

  | Case | Inputs | Effective selection | `resourcesSource` | Bodies removed |
  | --- | --- | --- | --- | --- |
  | R1 | A current explicit choice: `--project-resources <types>`, `all`, `none`, or an interactive choice | That choice. `none` and an empty choice mean empty. | `flag` | Only under existing removal rules (verified managed bodies; edited, project-owned, and untracked bodies stay), shown in the plan, with the run's normal approval |
  | R2 | No current choice. Config `resourceProjection` present and valid, also `[]` | The config value. Config is the desired-setting authority (PRD 24 R-CONFIG-STATE-1). | `config` | As R1. When it differs from the ledger's applied selection, the plan labels the difference "your config selects …; last applied …". This is a pending desired change, not a conflict. |
  | R3 | No current choice. Config `resourceProjection` present but invalid | None. Setup refuses before any write with the config diagnostic, as today (`loadMakeDocsConfigOrThrow`). There is no fallback to the ledger. | — | None |
  | R4 | No current choice. Config value absent. Ledger `selections.resourceProjection` present, also `[]` | The ledger value. | `ledger` | None from selection (applied equals desired). |
  | R5 | No current choice. No saved value in config or ledger (no ledger, a schema 1 to 3 ledger, or a schema-4 ledger without the value) | **Unset**: not `[]` and not `all`. Then: (a) derive types only from validated, coherent `managed-snapshot` resource records of this same project and checkout; a `project-owned` resource record is a local override and selects nothing; (b) else physical bodies found by the existing inference are an exact proposal for explicit authorization only; they never prove ownership and never become managed; (c) when the inference is `partial`, the provider inventory changed, or (a) and (b) disagree, every body stays and the unresolved types and paths are named. | `records`, `proposed-from-files`, or `unresolved` | None |

  Only R1 and R2 can remove a body, and only by an explicit current or saved choice. R5 never records `[]` as a choice. A non-interactive run in R5(b) or R5(c) applies no selection change and names the explicit choice that would. The recovery command passes `--project-resources` with the effective selection whenever reconfigure would otherwise ask or use a different value. In R2 that value equals config, so config is not rewritten; when it differs from the applied selection, the result lists the pending change in `recovery.resourcesPending`, and the command's dry run shows it.

- **Profile, Skills, and surface choices** keep their recorded values. The command passes them only when reconfigure would otherwise ask or change them.
- **Target**: when the person runs the command outside the project root, add the project target with the project's real path, in the form that `setup reconfigure` accepts (the plan confirms the exact option; the CLI uses `--target` or `--target-root` on different commands today).
- **Invocation**: reuse the package-runner detection in `packages/cli/src/self/`. Installed binary → `make-docs`. Package runner → the runner form with the package name and the running version.
- `recovery.argv` is the exact argument list. `recovery.command` is the shell-quoted form for the person's platform.

Separately, fix the reconfigure refusal itself: when reconfigure runs with `--yes` and a harness has one recorded method (the first two cases above), reconfigure uses it instead of refusing. It still refuses with the current text when no method is recorded and no flag is given, or when the project and machine records differ. This makes the bare command safe, but the recovery command still passes every flag, so it does not depend on that fix.

Also, reconfigure no longer turns an absent selection into `[]` (`packages/cli/src/cli.ts:2305`). R5 applies instead.

D5 machine output: `recovery.keeps` gains `resources` (the types, or `unset`) and `resourcesSource` (`flag`, `config`, `ledger`, `records`, `proposed-from-files`, or `unresolved`). `recovery.resourcesPending` is `{ applied: [resource types], desired: [resource types], removals: [project-relative paths that the existing removal rules would remove] }`. It appears only in R2 and only when config differs from the applied selection. It appears in the setup plan output and in the D4 `recovery` object, also when a refusal carries that object, and nowhere else. It is never stored.

### D6. Provenance mapping: existing fields, no new stored fields [P]

The earlier draft proposed new stored fields `installedByVersion` and `verifiedCurrentFor`. They are dropped. Existing fields answer every question the classifier needs, so this design needs no Store schema change and no manifest schema change.

Existing fields (source: `ManifestRouterOwnershipEntry` and `ManifestResourceProjectionEntry` in `packages/cli/src/types.ts`, written by `createRouterOwnershipManifestEntry` in `packages/cli/src/project-projection.ts`):

| Question | Answered by | Meaning |
| --- | --- | --- |
| Are the bytes what Make Docs last recorded? | Router: `installedHash` (equal to the file record `hash`). Resource: `installedDigest`. | Integrity reference (D2 Step 3). |
| Which package template were those bytes last recorded against? | Router: `sourcePackage`, `sourceVersion`, `sourceImmutableRef`, `expectedSourceHash`. | The three source fields name the package that published the ledger (the loader requires it). `expectedSourceHash` is the template hash that was recorded for the bytes. A source version is reported as `recordedSourceVersion` only under the reading rule below. |
| When was that last confirmed? | `lastVerifiedAt` | Kept when nothing changed; updated on change, as today. |
| Are the bytes current for the running package? | Not stored. Derived on demand (D2 Step 4). | Freshness changes when the package changes, so a stored value would go stale. |
| Which runtime wrote the bytes? | Not answered. | It cannot be reconstructed truthfully from a template version, so no field claims it. |

Per record kind:

- **Router, managed**: `recordedSourceVersion` follows the reading rule below; else `unknown`.
- **Router with an `adoptionReceipt`** (`project-owned`): trust follows Step 1. `recordedSourceVersion` is `unknown`.
- **System resource (current manifests)**: new manifests do not write provider facts, so `recordedSourceVersion` = `unknown`. Freshness compares with the running provider's resource body.
- **System resource with legacy schema-4 mirrors**: `recordedSourceVersion` = `providerVersion` when present, else `unknown`.
- **`project-owned`**: not classified for freshness.
- **Older manifests that lack a prerequisite field**: Step 1 gives `untrusted` (a reviewed conflict), never a fabricated version.

A no-write check never changes any field. On the next approved setup apply, the existing ownership refresh records the running version and the hash for fresh and repaired assets, without rewriting a fresh file. If planning finds that a new persisted field is truly needed, it is not stored elsewhere. It joins the shared Store schema version 10 step owned by the [work evidence history design](2026-12-08-work-evidence-history.md#store-schema-step), as a joint item with the MD-3, MD-4, and MD-5 designs.

**Reading rule (added by the ownership amendment integration).** This is the reading rule for router records. The per-kind list above keeps its other rows as they are; in particular, the legacy schema-4 resource `providerVersion` rule is independent of this router rule.

- **What the stored fields can show.** The loader makes the three source fields of every router record equal the package of the ledger that holds the record (evidence note S1). So a record's `sourceVersion` shows which package published the ledger. By itself it does not show which package's template the recorded bytes came from. With carried records (D3.3) the two can differ, and no stored field marks a carried record. None is added.
- **When a router version is established.** For a router record, `recordedSourceVersion` is a version in one case only: Step 1 gives `trusted`, Step 3 gives `intact`, Step 4 gives `fresh`, and the ledger's `packageVersion` equals the running version. Then `recordedSourceVersion` is the running version, because the reader itself compared the actual bytes with its own template.
- **Every other router reading is `unknown`.** This includes a failed Step 1; a `project-owned` asset; `unsafe`, `missing`, `malformed`, or `edited`; a trusted, intact, stale record; and a trusted, intact, fresh record in a ledger that another package version published. A record that the publishing run did write or refresh is in this group too: a later reader cannot tell it from a carried record, so it does not guess. The ledger's version and the order of releases are not proof of the source of the bytes.
- **Never a substitute.** No output puts the ledger's `packageVersion`, the status value `installationVersion`, a `sourceVersion` outside the one established case, or `runningVersion` in the place of an unknown source version. `runningVersion` stays its own field and is always the true version of the running package. `installationVersion` in `project state status` keeps its meaning: the package that last published the installation record. It says nothing about the instructions in any file.
- **Per file.** The value is decided for each asset on its own. `compatibility.recordedSourceVersions` lists the distinct known values and holds `unknown` once when a listed asset is `unknown`.
- **State is not affected.** Trust, integrity, freshness, `protected`, the summary state, and every conflict check read hashes and records as before. None of them reads `recordedSourceVersion`. An `unknown` version never hides a conflict and never makes a stale asset fresh.
- **Cost, stated.** An upgrade text for a stale router names "instructions that differ from this version" and the running version, and no recorded version. That is less helpful than the earlier form of this design, and it is true. A later design can add a marker for carried records through the shared Store schema step named below. That is not part of this amendment.

No new stored field is needed for the ownership amendment. Adoption, refresh, and carrying write only existing fields. Every written ledger passes the existing loader rules before any write (D2 "Record coherence"). The status value `ledger-invalid`, `ledgerDefect`, and `pendingOperation.candidates` (D3.4) are output values, not stored fields. A schema change only to mark ownership trusted is out of scope.

### D7. Deterministic and agentic twins

Follow `docs/assets/project/developing-deterministic-agentic-twins.md`.

- **Deterministic**: the classifier, its use in the guarded operations (D3), the repair plan (D3.1), `setup compatibility check`, `project state status`, and setup planning. CLI and MCP call the same function.
- **Agentic**: the shipped router and reference text that tells an agent what to do when managed instructions look out of date and the CLI is absent. The agentic rule: never edit inside a Make Docs managed block; tell the person that the managed instructions differ from the instructions of the Make Docs version they run, and call them older only when that is known; give the recovery command shape with their own harness choices; continue ordinary content work. The plan finds the owning shipped text, edits it upstream in `packages/docs/template/` first, then dogfoods it.
- **Parity trigger**: a change to the classifier states, refusal text, or recovery command must trigger review of that agentic text, and the reverse.

Without the CLI or Store, an agent cannot check ownership records. It says so, never edits a managed block or a record, never claims a file is managed or trusted, gives the recovery shape (interactive `setup reconfigure`, or the per-path disposition when the person has already chosen it), and continues content work. For `ledger-invalid`, it gives the D3.4 item 5 text and no command. It never tells a person to run a recovery mode that status did not name, and never tells a person to edit, move, or delete a Store record. It adds no new wait for a person. The recovery admission of D3.4 item 3 is one deterministic function behind the CLI command and the MCP tool; a change to it triggers review of this agentic text, and the reverse. The shipped text is edited upstream in `packages/docs/template/` first, then dogfooded.

### D8. Regression matrix (future tests; none exist yet)

All cases use isolated homes, Stores, and project folders. Never the real Store.

| # | Case | Expected |
| --- | --- | --- |
| U1 | [X] Authentic published 2.1.0 → 2.1.1, harness `none` | Mutating command refuses with `upgrade-required`, 4 paths, the running version and "instructions that differ from this version" (D6; see the U1 note below), full command. Snapshot right after refusal equals snapshot before (project files, Store, host config). |
| U2 | U1, then run the recovery command exactly as printed | Completes. Updates only the 4 stale routers. User content (`user.txt`), config, and other files keep their bytes. Methods stay `none`. |
| U3 | U2, then the original command, then a repeat | Original command works. Repeat is a no-op. |
| U4 | Published older → newer with a configured method (for example Codex `mcp` and Claude Code `permission-rules`, with GitHub Copilot `none`) and host config files | Recovery keeps each method and the host files. No unselected harness turns on. Key unchanged. |
| U5 | Older version, templates unchanged in the newer version (same bytes, different version) | `compatible`. Commands proceed. No Store field changes during the check. |
| U6 | Router block edited by the person | `conflict`, protected, path and reason named. Not overwritten by `--yes`. |
| U7 | Router block edited to equal the new template | Still protected. Message says it is protected because it was edited. |
| U8 | Markers broken | `conflict`, reason "markers are broken". |
| U9 | Router path is a symlink | `unsafe`. No write command offered. |
| U10 | Managed file missing | `conflict`, reason "missing". |
| U11 | Read-only command on a stale project | Proceeds. Behavior and existing guards unchanged; an optional warning only. |
| U12 | MCP mutating tool on a stale project | Same code, assets, and recovery as CLI. |
| U13 | Dry run of the recovery command | Plans the same 4 updates. Writes nothing. |
| U14 | Recovery shown from an installed binary and from a package runner | Matching invocation form. No maintainer path. |
| U15 | Project root different from the current folder | Recovery includes the project target with the real path. |
| U16 | Bare `setup reconfigure --yes` with recorded methods | Uses recorded methods (D5 fix). |
| U17 | Stale project, then the printed `setup reconfigure --yes` | The repair command is not refused by `upgrade-required`. It plans and applies only the stale updates (D3.1). |
| U18 | Stale project plus one edited router, recovery with `--conflicts keep` | Stale routers update. The edited router keeps its bytes. |
| U19 | Stale project, file changed between reconfigure plan and apply | Compare-and-swap blocks that write. No partial project or Store change. |
| U20 | Stale project, then Store-only and machine-only work: `work add`, `project checkpoint`, Store check, `project state recover`, `setup system`, and a command on another project in the same Store | Each runs under its own existing guards. None is refused for `upgrade-required`. |
| U21 | Router record with matching hashes but `provenanceState` not `verified`, `lifecycleDisposition` not `active`, or `ownershipClass` `project-owned` | First two: `untrusted`, `conflict`, not fresh. `project-owned`: not classified, never repaired. |
| U22 | Read-only and diagnostic commands with a symlinked managed router | Diagnostic reports `unsafe` from `lstat` only. No command reads through the link. |
| U23 | Store at a newer schema than the running CLI | The existing newer-schema refusal, for guarded, repair, and read-only commands alike. Never `upgrade-required`, never a warning-only pass. |
| U24 | Project harness record and machine selection differ for one harness | No `--yes` recovery. Message names both values. Bare `--yes` reconfigure refuses. No harness turns on. |
| U25 | Refused guarded operation, any of the three codes | Snapshot after refusal equals snapshot before (project files, Store, host config). |
| U26 | Resource record with no provider version, and a legacy record with `providerVersion` | `recordedSourceVersion` `unknown` and the legacy value. Text says "instructions that differ from this version" for `unknown`. |
| U27 | Foundation routers `.make-docs/AGENTS.md` and `.make-docs/CLAUDE.md` with trusted records and an older intact body | `upgrade-required`, both paths named. Recovery updates both. Ensure then works. Repeat is a no-op. Version reading (D6): (a) before recovery each router is trusted, intact, and stale, so `recordedSourceVersion` is `unknown`; the text says "instructions that differ from this version", names the running version, and names no other version; no output names the ledger's package version or `installationVersion` as the source of the files. (b) After recovery, a read by the same build: both routers are trusted, intact, and fresh in a ledger that this version published, so `recordedSourceVersion` is the running version. |
| U28 | Loaded ledger, `project-owned` bootstrap router that ensure does not write: (a) all P4 predicates met, safe, older body; (b) symlink or symlinked parent; (c) absent file; (d) a `project-owned` on-demand surface router that ensure would write; (e) `project-owned` records with `provenanceState` `incomplete`; (f) `project-owned` records with `lifecycleDisposition` `preserved-export` | (a) Ensure is not refused for ownership; diagnostics say "kept as your file"; setup preview lists it as kept with its return disposition. (b) `unsafe`, no read through the link. (c) `missing`, `conflict`. (d) Ensure's target check refuses and names `--conflict-resolution <path>=overwrite`. (e), (f) `untrusted`, not exempt; ensure refuses for ownership with `missingProof`; setup lists an ownership item. No write in any refusal. |
| U29 | Return to management of a `project-owned` router: (a) older body, interactive; (b) older body, headless with `--yes --conflict-resolution <path>=overwrite`; (c) body equal to the running body, headless with the same input; (d) `--yes` alone; (e) batch `--conflicts overwrite`; (f) body equal to the running body, no disposition; (g) two different dispositions for the path in one run | (a), (b) Export, running body written in the block; records are exactly D3.3 row 2; the earlier receipt is in the result, not in the new record; ensure works; repeat no-op. (c) No byte written (RC2); records exactly D3.3 row 2 (file `managed-block` with `hash` = running body hash; router `managed-snapshot`, `verified`, `active`, both hashes equal it, `adoptionReceipt: null`); the published ledger loads; repeat no-op. (d), (e), (f) Path stays kept; records carried per D3.3 row 3 (only the three source fields can change; class, both hashes, receipt, provenance, lifecycle, and `lastVerifiedAt` stay); the published ledger loads; result says kept; no claim that ensure changed. (g) Usage refusal before any write. |
| U30 | Loaded ledger, managed router with `provenanceState` `incomplete`; `ambiguous` and `contradictory` with two claims; `lifecycleDisposition` `preserved-export`, `superseded-managed`, `conflict`. Variants: (f) record repair evidence present and the restored body stale; (g) each state with bytes equal to the running body and no disposition, headless under `--yes` and under batch `--conflicts overwrite`; (h1) each state in a version-changing headless reconfigure with no disposition; (h2) the same reconfigure with a resolved keep for the path (`--conflict-resolution <path>=keep`, and the interactive keep) | Each: `untrusted` (or protected for `conflict`), `missingProof` named; preview is not "no change"; headless without a disposition fails on that path only. Adoption only per path (never by batch for `ambiguous` or `contradictory`), with D3.3 row 2 records. (f) Record repair only if P4 proved an evidence class (RC5); then the stale update is a separate item, or the result stops at `upgrade-required`. (g) The run refuses on that path before any write; no promotion; the committed ledger is byte for byte unchanged. (h1) The planned candidate ledger carries the records and passes the loader in preflight; the apply refuses on that path before any write; no pending ledger is saved and nothing is published; the committed ledger and its package version are byte for byte unchanged. (h2) The published ledger carries the records (only the three source fields change) and loads; the path is still `untrusted` and the guard still refuses it; D6 reports `unknown`; the result says kept, not converged. |
| U31 | Agreement and truthful results, for U27 to U30, U33, U35, U39: project step complete, and again with the machine step `partial` | After a successful apply, no path is "no change" in setup while the guard refuses it for ownership. `partial` names the unfinished work; an unresolved or kept item is never counted as converged. Complete repair: original command works, repeat no-op. |
| U32 | Ledger that does not load. Committed ledger, no pending operation: (a) file and router `sourceId` differ; (b) file class differs from the router class pairing; (c) `installedHash` differs from the file `hash`. Pending operation: (d) saved `after_ledger` loads; (e) saved `after_ledger` does not load and `before_ledger` loads; (f) neither saved ledger loads. In (d) to (f), each mode is also invoked directly with the operation ID, as a dry run and as an apply, through the CLI, the MCP twin, and the setup recovery review; the layout and Skills wrappers pass the same core result through | (a) to (c): every D3.4 item 1 command fails closed with the rule and record path; `project state status` reports `ledger-invalid`, never `ready`; no ownership item; no recovery command; none of the D3.4 "never offered" routes appears; no write; validator unchanged; CLI and MCP agree. (d) Status names `--resume` with its dry run; direct resume runs under its existing checks. (e) Status names `--rollback` only. Direct `--resume`, dry run and apply: `blocked` at admission with `ledgerDefect`; no lease cleaned, no lock row removed, no lock taken, no file replayed; the D3.4 admission proof holds (U34); the setup review shows resume as not available; no wrapper names the refused mode again. Direct `--rollback` runs under its existing checks and publishes a ledger that loads. (f) Status reports `ledger-invalid`, names no command, and gives the D3.4 item 5 text; both direct modes are `blocked` at admission the same way with the same proof. All: Store-free work still runs; a guarded operation on another checkout is not affected. Deferred variants (g) and (g2) are not in this case (see below). |
| U33 | Router conflict kept outside `--adopt` (edited and untracked forms), with the U18 stale mix; plus a configured bootstrap router with no earlier records that must keep its bytes | Planned ledger validated before any write. Edited form, kept by the conflict policy: records carried per D3.3 row 5; published ledger loads; path protected and not counted as resolved. Untracked bootstrap form: refusal before any project or Store write, naming the path and the blocker. Never a saved invalid `after_ledger`; never a published mixed ledger. The result says which. |
| U34 | Dry run and admission refusal of every recovery in U27 to U33 and U35 to U37. For U32 this means every dry run and the admission refusals of (e) and (f) | Project bytes, file times, config, and host config are equal before and after. Every row of every Store table is equal (a full read-only dump that includes `installation_locks`). The four Store lock files are equal by presence and bytes, in the selected Store and the machine Store. No cleanup or lock step ran. Session entries and the session folder are not compared: they follow PRD 38 R-DB-3, unchanged. A refusal after admission of an apply is not in this case and is not claimed to change nothing (D3.4 "Deferred, by name"). |
| U35 | Schema-4 ledger with four applied resource types; config without `resourceProjection`; GitHub Copilot with no record | R4: recovery holds `--project-resources contract,prompt,reference,template` and `--github-copilot-method none`; `resourcesSource` `ledger`. Zero `remove-managed`. No type added. Config not rewritten. |
| U36 | On U35: (a) explicit `--project-resources none`; (b) config `resourceProjection: []` and the ledger's four applied types; (c) config `resourceProjection` with an invalid value; (d) config value absent | (a) R1: removals planned and shown, as today. (b) R2: `resourcesSource` `config`; removals planned and shown with the "your config selects …; last applied …" line; recovery lists `resourcesPending`; config not rewritten. (c) R3: refusal before any write with the config diagnostic; no ledger fallback. (d) R4: same as U35. |
| U37 | R5, no saved value (no ledger; a pre-schema-4 ledger; a schema-4 ledger without `selections.resourceProjection`): (a) coherent managed records; (b) records and physical bodies disagree; (c) only `project-owned` resource records; (d) provider inventory changed; (e) user bodies with no records; (f) unsafe path; (g) a `partial` inference | (a) Derived types, `records`. (b), (d), (g) `unresolved`; every body kept; types and paths named; no selection change without an explicit choice. (c) Type not selected; override kept. (e) `proposed-from-files`; exact proposal only; not managed. (f) Preflight refusal; no mutating command. No case records `[]`. |
| U38 | U35 with Codex and Claude Code recorded `mcp` | Both stay `mcp`. Copilot stays `none`. No harness turns on. Key unchanged. |
| U39 | U27 plus an edited router and a router edited to equal the new template, each also with defective records | Both stay protected. With no disposition the headless run refuses on them and publishes nothing; with a resolved keep their records are carried per D3.3 row 5. No record repair or adoption without its own per-path disposition. The refusal names them. Variant (r): after a resolved keep of the edited router with a trusted record (the record is carried and published), the bytes are restored exactly to the recorded baseline and a build with a later version reads the project: the path is trusted, intact, and stale, the state is `upgrade-required`, `recordedSourceVersion` is `unknown`, and the text names no source version for it. No output names the carrying version as the source. |
| U40 | U29 and U30 adoption: bytes or a record change between plan and apply; a fault between the file write and the ledger publish | Compare-and-swap blocks with no change. The fault case recovers through the existing operation recovery: the saved `after_ledger` passes the D3.4 item 3 admission and loads; the two records of the path never disagree. |
| U41 | U29 and U30 with the router path or its parent a symlink | `unsafe`. No item offered. No read through the link. |
| U42 | Diagnostic only: parent and nested child with different identities; the child's Store state has a ledger row, its `.make-docs/` holds only a backup, and it has no config | `project state status` and `setup_compatibility_check` for the child name the child identity, the selected home, and that its local installation files are missing. They never load the parent's config or identity or another home, and never report a usable ready installation. They may name the supported next action and do not perform it. No write. CLI and MCP agree. |
| U43 | Historical route probe, finite budget: the published versions named in the backlog (at most five, each recorded with its tarball SHA-256), the supported setup, `--adopt`, and reconfigure steps, then the candidate | Each route that makes a U28 state runs U29 and U31 at EB3. Each route that makes a U30 state runs U30 and U31 at EB3. A route not found within the budget is a stated limit; the synthetic cases stand alone and keep their full proof. |

Cases U27 to U43 were added by the reported ownership amendment (17 case IDs; a lettered variant is not an extra case). In scope: every row above. Deferred and outside W36 (owner-approved scope split, D3.4 "Deferred, by name"): U32 (g), a candidate that changes after admission and before the apply's lock, and U32 (g2), a lease cleanup refusal after admission. Their IDs are kept as references for the deferred work and are not counted, mapped, or claimed by this design. The integration record lists them.

U1 note: under the D6 reading rule, a stale router has no established source version, so the U1 text names the running version and says "instructions that differ from this version"; it names no recorded version and does not call the files older. The earlier U1 wording "both versions" is replaced by this note (ownership amendment integration, FV-F2 selection), and "older instructions" by the neutral wording (PRD-stage wording pass). The U1 evidence may truthfully describe the fixture's known 2.1.0 to 2.1.1 sequence; the classifier still returns `unknown`, because the retained router fields do not establish the per-file source, and that known provenance is never put into ordinary output without an admitted proof source. The rest of U1 is unchanged.

## Alternatives Considered

- **Compare only with the running template (today's rule).** Rejected. It cannot tell an older intact block from an edit, and it blocks safe commands with a vague message.
- **Auto-update stale intact blocks during any command.** Rejected. It changes project files the person did not ask to change, during an unrelated command. The person must see and run one command.
- **Treat an edit that equals the new template as adopted.** Rejected. The person's edit is their content. A reviewed conflict choice can adopt it in one step.
- **Recovery with `--all-harnesses` or default methods.** Rejected. It can turn on harnesses the person never chose.
- **Block read-only commands too.** Rejected. Reading under the existing guards is safe and helps the person see the state.
- **Gate every project-mutating or Store-mutating operation (the first draft).** Rejected by review 1 (F2). It refused the repair command itself and stranded Store and machine work that does not depend on project template freshness.
- **Store new `installedByVersion` and `verifiedCurrentFor` fields (the first draft).** Rejected by review 1 (F4). Existing fields answer the needed questions, freshness is better derived, and the writing runtime cannot be reconstructed truthfully.
- **Rely only on the reconfigure fix, with a bare recovery command.** Rejected. An explicit command is easier to check and does not depend on recorded state being readable.
- **Trust a router because its markers are clean, its body equals a known body, or git shows a commit.** Rejected. None shows that Make Docs recorded these bytes for this project.
- **Interactive-only return to management.** Rejected. It adds a human wait that no authority defines and blocks headless callers that already hold authority.
- **Let batch `--conflicts overwrite` reach kept or untrusted files.** Rejected. One batch run would undo earlier per-file choices or adopt unproven paths.
- **Exempt every project-owned router from guarded operations.** Rejected. It would waive path, target, and plan checks, and it would exempt incomplete or inactive project-owned records. Only the ownership contribution of a fully proved project-owned record is excluded.
- **Relax the loader to accept mixed records, or keep "both records unchanged" for every unwritten path.** Rejected. The first publishes states the guard must refuse. The second fails the loader on every version change (S1).
- **Rebuild every desired router as verified on each apply (today).** Rejected for unresolved paths. It promotes unproven records (S3a).
- **Keep the earlier receipt on an adopted router.** Rejected. The loader requires `null` for `managed-snapshot`; the receipt stays in the result and the retained `before_ledger`.
- **Treat a config and ledger difference as a conflict that needs a new choice.** Rejected. Config is the desired-setting authority and the ledger is applied state (PRD 24, PRD 38 R-MIR-1). It would make a valid config edit ineffective.
- **Let the ledger win over config.** Rejected. A recovery would then rewrite config from applied state.
- **Map an absent resource value to `none`, or to all types.** Rejected.
- **Offer `setup backup` then `setup --adopt` for a ledger that does not load.** Rejected. Backup loads the same ledger (S11); adopt is not established as safe there.
- **Offer deleting the ledger, or a manual Store edit.** Rejected. It loses evidence and bypasses identity checks.
- **Add a generic ledger repair command now.** Deferred to a separate design (D3.4 last paragraph). No safe evidence class or approval contract exists yet.
- **Add a history record for "the last apply tried this".** Rejected. Recovery uses present predicates.
- **Qualify recovery only in the command that status offers.** Rejected. A caller that holds the operation ID can start the other mode; recovery then removes dead locks and replays files before the commit rejects the ledger (S12). The check belongs in the shared core, before any change.
- **Add a Store-wide ledger guard for every operation.** Rejected. One checkout's defect would stop unrelated Store work and other checkouts.
- **Say that trusted-fresh refresh and equal-body adoption are the only record changes without a byte write.** Rejected. It contradicts carrying, the `--adopt` keep receipt, and the conditional record repair. D3.3 lists every record-only change with its authority instead.
- **Publish carried records from a run that stopped on an unresolved item.** Rejected. A refused run writes nothing; the plan is validated without being saved.
- **Let the `--adopt` keep policy give an `untrusted` path a new receipt and a `verified` state.** Rejected. A batch policy would erase missing proof or competing claims.
- **Keep the dead lease and dead lock cleanup before the candidate recheck, and say that a refusal changes nothing** (final correction). Rejected. The cleanup is a Store change, so the promise was false for a candidate that changed after admission.
- **Limit the no-change promise to admission refusals and dry runs.** Chosen for this amendment by the owner-approved scope split (PD-27). The promise covers every caller, also a direct one, at admission. A refusal after admission of an apply keeps today's effects and is deferred work, not a claim.
- **Confirm the candidate inside one lock transaction, move the lease cleanup after it, and take that transaction back when the cleanup refuses** (owner exception draft). Deferred, not rejected as a goal. The final verification found three contradictions: the take-back has no admitted Store access path for every refusal it must undo; lease file removal is not atomic and can span two Stores; and the session postcondition conflicts with the Windows rule of PRD 38 R-DB-3. It is tracked as separate work (D3.4 "Deferred, by name").
- **Put removed lease files back after a refusal.** Rejected. A re-created file is a new file with new times; it is not the state that was found.
- **Name the ledger's package version as the source version of a carried record** (final correction, with a stated limit). Rejected. The design itself gave a sequence in which that version is false.
- **Add a stored marker for carried records now.** Deferred. `unknown` is true without it. A marker belongs to the shared Store schema step that accepted D6 names.
- **Keep a version for older ledgers by a "carry boundary" constant** (owner exception draft). Not chosen. A version threshold is an assumption about release order, not proof of the source of each file, and the same version text can name different package bytes. The final verification accepted only the `unknown` fallback (FV-F2).
- **Report `unknown` for every record except the trusted, intact, fresh record read by the version that published the ledger.** Chosen (D6). It is true. It removes the recorded version from the upgrade text of a stale router (U1 note).

## Consequences

- Upgrades with unchanged templates become silent. Upgrades with changed templates stop once with one exact command.
- Three new error codes replace one vague message. Callers that match the old message text must change. The plan checks in-repo callers and the shipped agentic text.
- `setup reconfigure --yes` gains recorded-method fallback. PRD 07 and PRD 39 record it.
- No Store or manifest schema change. Provenance comes from existing fields (D6). This design has no dependency on the shared schema version 10 step. If planning finds a persisted field is needed, it goes into that step as a joint item (D6), never into another storage place.
- The classifier gates only the operations that run today's router check (D3). The repair commands, machine-only commands, Store maintenance, and Store-only work keep their existing guards.
- PRDs to reconcile at planning: PRD 18 (classifier and states), PRD 15 (managed block protection), PRD 17 (materialization provenance), PRD 25 (CLI and MCP parity), PRD 07 and PRD 39 (recovery command and reconfigure fallback).
- After implementation, the authentic published-package regression (U1 to U4) is required before the fix is called done. It must save the after-refusal snapshot that the research did not save.
- A fully proved `project-owned` router no longer blocks `project surface ensure` for ownership when ensure does not write it; path checks stay. This follows D2; PRD 15 and PRD 18 record it.
- Kept files become reviewable items, so the person can return them to management.
- Setup no longer promotes unresolved router records (evidence note S3a). The planned ledger is validated before any write. A kept path's records are carried; a `project-owned` router's `expectedSourceHash` is no longer rewritten; the `--adopt` keep policy no longer gives an `untrusted` path a new receipt.
- A recovery mode whose ledger does not load is refused at its start, for a direct call too, instead of failing after file replay. Status, the pending-operation refusal, and the wrappers name only a mode whose record can be read. That admission refusal leaves the project, the Store records, and the Store lock files as it found them. The apply steps after admission keep today's order and effects; a guarantee for their refusals is deferred work.
- New proposed option `--conflict-resolution` (PRD 39). Plan output gains ownership items and `missingProof`. Status gains `ledger-invalid` and `pendingOperation.candidates`; refusals gain `ledgerDefect`.
- Reconfigure no longer writes `[]` for an absent resource value.
- A compatibility result gives a source version only when D6 establishes it. The upgrade text for a stale router says "instructions that differ from this version" and names the running version.

### Decision log

| ID | Choice | Alternatives | Reason | Tradeoff |
| --- | --- | --- | --- | --- |
| DL-1 | Store guards, then trusted ownership, then path safety, then integrity against the Store's installed hash, then freshness. | Template-only compare; hash-only integrity. | Separates edits from old versions and keeps today's trust prerequisites. | Needs the installed record to be present and trusted. Absent or untrusted → reviewed conflict. |
| DL-2 | Read-only commands keep their existing behavior and guards; a warning is optional and obeys safe-read rules. | Block all; warn and read through anything. | Safe and orienting without bypassing safety refusals. | Some read commands show no warning. Diagnostic surfaces always do. |
| DL-3 | Recovery passes every method flag. | Bare command. | Exact, independent of state reads. | Longer command. |
| DL-4 | Edited-equals-template stays protected. | Auto-adopt. | Never decide the person's content silently. | One extra reviewed step. |
| DL-5 | Reuse existing provenance fields; report `recordedSourceVersion`; derive freshness. | New `installedByVersion` and `verifiedCurrentFor` fields. | No schema change; no false claim about which runtime wrote the bytes. | The writing runtime stays unknown. Resources without a version show `unknown`. |
| DL-6 | Gate only operations that run today's router check; repair commands plan a scoped repair. | Gate every mutation. | The repair command must run, and unrelated Store and machine work must not be stranded. | Each newly guarded operation needs a source-listed reason. |
| DL-7 | Project and machine method disagreement gives an interactive recovery. | Prefer project; prefer machine; default method. | Never guess a harness method. | One reviewed step in a rare case. |
| DL-8 | One Step 1 function for setup, guard, and diagnostics. Unresolved `untrusted` or `untracked` items are never "no change". | Two rules. | The reported case shows the rules disagree. | Some projects shown as "no change" today will show an item. |
| DL-9 | Ownership items are per-path dispositions in the frozen plan, applied interactively or with an explicit non-interactive per-path input. `--yes` is approval only. Per-path wins over batch; contradictory duplicates are refused. | Interactive only; auto-apply on equal bytes; last-choice-wins for duplicates. | Proof and permission are separate; no invented wait; no guessed choice. | A new repeatable option to confirm in PRD 39. |
| DL-10 | Two outcomes: record repair only with independent proof (none proven yet); otherwise adoption of a new baseline. | Restore from the defective record; adopt on equal bytes. | A record cannot prove itself. | Most repairs are adoptions with an honest "history unavailable". |
| DL-11 | A fully proved `project-owned` record gives no ownership contribution and no write permission; other checks stay; incomplete or inactive project-owned records are `untrusted`; batch overwrite does not reach them. | Blanket exemption; block on project-owned. | Matches D2 and the retained P4 trust table; keeps every other guard. | A kept router stops getting template updates until returned. |
| DL-12 | Resource selection: one table, R1 flag, R2 config, R3 invalid config refuses, R4 ledger, R5 unset with records, proposal, or unresolved. Only R1 and R2 remove. | Pass 2 "disagreement asks"; ledger over config; empty default; all types. | PRD 24 makes config the desired authority; absent is not empty; inference never destroys. | A config narrowing removes bodies under normal approval; it is labelled. |
| DL-13 | Per-disposition record outcomes (D3.3): adopted pairs as written pairs; kept paths carried with only the loader-tied source fields moved; one complete list of record-only changes (RC1 to RC5) with the authority for each; a planned candidate is validated without being saved, and an unresolved headless item publishes nothing; refuse before any write when no coherent pair exists; loader check moved before any write. | Keep both records byte-for-byte; rebuild as verified (today); publish and fail at commit (today); an exclusive "two metadata-only writes" rule; publish carried records from a refused run. | Loadable, truthful, never promoted; no invalid pending `after_ledger`; no contradiction between the rule and the table. | A carried record reports `recordedSourceVersion` `unknown` (D6, DL-15). Some fresh-install conflicts refuse where today they fail later. A `project-owned` router no longer gets its `expectedSourceHash` rewritten. |
| DL-14 | Ledger that does not load, committed or candidate: fail closed; status `ledger-invalid` (new); candidate admission inside the shared recovery core for every dry run and apply, before lease cleanup, lock cleanup, the lock, and replay; an admission refusal and a dry run leave the project, the Store rows, and the Store lock files as found (the session keeps its existing rules); status and every other place that names a recovery command read the same admission; the apply steps after admission are unchanged; otherwise automated repair not supported, read-only text, defect report. | Qualify only what status offers; cleanup before a locked recheck with a no-change claim (final correction); a confirm-and-lock transaction with a take-back (owner exception draft); a Store-wide guard; backup then adopt; delete the ledger; manual Store edit; generic repair now; report `recovery-required` with a command that cannot work. | Each alternative either leaves the direct path open, makes a promise the existing coordination rules cannot keep, stops unrelated work, loads the same ledger, loses evidence, bypasses identity checks, or claims a route that does not exist. The owner split the unresolved cleanup guarantee into separate work (PD-27). | A project in this state needs a maintainer fix or a later repair design. A direct recovery that would have failed at its end now stops at its start. A candidate that changes after admission, and every refusal after admission of an apply, keep today's effects until the deferred work lands. New status value and output fields in PRD 38, PRD 18, and PRD 25. |
| DL-15 | `recordedSourceVersion` is a version only when the source version is established: a trusted, intact, fresh record read by the package version that published the ledger. Else `unknown`. The running version and the installation version are separate values and never stand in for it. No stored field. | Name the ledger's package version with a stated limit (final correction); a carry boundary constant (owner exception draft); a stored marker now. | A named version must be true. The loader ties `sourceVersion` to the ledger package, so after carrying it cannot show the source of the bytes, and a version threshold is not per-file proof. | Upgrade text for a stale router says "instructions that differ from this version" without a recorded version; U1 is amended by a note. |

### Review 1 resolution

The formal design review 1 findings F2, F3, and F4, and the nonblocking notes for this design, are resolved in D1, D2, D3, D3.1, D4, D5, D6, D7, D8 (U17 to U26), Alternatives, Consequences, and DL-1, DL-2, DL-5 to DL-7. The finding-to-section map is the [review 1 resolution map](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/review-1-resolution-map.md).

### Ownership amendment resolution

The reported ownership case is resolved in D2, D3.1 to D3.4, D4 to D8 (U27 to U43), Alternatives, Consequences, and DL-8 to DL-15. It went through three independent amendment reviews, one final correction, one owner-approved exception, and its final verification. The final verification accepted the router ownership, adoption, resource selection, and diagnostic contracts, accepted only the `unknown` fallback for the source version, and kept the recovery cleanup guarantee open. The owner then approved a scope split: this design integrates the accepted subset and defers the recovery cleanup redesign as separate tracked work (D3.4 "Deferred, by name"). The integrated text still needs its fresh independent integration review before PRD authoring. The finding-to-section map is the [ownership amendment integration record](../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md).

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Store-Owned Installation and Migration State](2026-09-09-store-owned-installation-and-migration-state.md), [Compatibility Audit and Migration Disposition](2026-06-19-compatibility-audit-and-migration-disposition.md)
- Reason: this design refines how installed state is checked against a newer package. It keeps the Store-owned state model and the compatibility disposition model, and adds the integrity-then-freshness order and the recovery command rules.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 18 owns compatibility classification and migration safety, PRD 15 owns managed router blocks, PRD 17 owns system asset materialization, and PRD 25 owns CLI and MCP operation boundaries. This design changes behavior inside those owners. It adds no new PRD subject.
- Coordinate Handoff: unresolved; planner must resolve before writing. Stage 1 proposal places MD-7 in the same Wave as MD-1/2 and MD-6 hardening (its Wave A, no Store schema change). W35 R0 is the highest current coordinate.

Related designs from the same Stage 1 proposal: [MCP Entry Ownership and Key Lifecycle](2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) (MD-1/2) and [Release Digest and Version Guards](2026-12-08-release-digest-and-version-guards.md) (MD-6). D6 needs no Store schema change. A persisted field, if planning proves one is needed, joins the shared schema version 10 step (SD-14) as a joint item. Planning waits for the Sol 6.1 review and the second owner gate before any code.
