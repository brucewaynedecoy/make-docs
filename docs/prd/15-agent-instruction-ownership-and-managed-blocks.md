# 15 Agent Instruction Ownership and Managed Blocks

## Purpose

Accepted result: the owner accepted the implemented W19 R3 Store-state boundary on 2026-09-09. The [closed phase and evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md) record package proof, reviewed live transfer, preservation checks, final fault checks, and installed CLI status. This acceptance does not close unrelated W19 R1 work.

This document defines the current product contract for agent-instruction ownership, managed blocks, and conflict-safe preservation. Normative requirements are stated in the sections below; Requirement History is provenance only.
## Scope

This authority owns agent-instruction ownership, managed blocks, and conflict-safe preservation. Related PRDs own adjacent capabilities and are linked where a cross-boundary contract is required.
## Component and Capability Map

- Managed routers provide a short discovery route to lifecycle and Human Experience authority for governed work and material agent replies. They do not become a second policy source. See [PRD 49](49-human-experience-standard-and-intent.md).

The requirements below define the owned components, behaviors, boundaries, and evidence expectations for this capability.
## Requirements

### Proportionate Testing Router Discovery

Managed agent instructions must expose one short universal testing rule and route agents to [PRD 50](50-proportionate-testing-and-human-centered-validation.md) resources. Routers must not copy the full testing standard, imply that every type is mandatory, turn advisory human work into a gate, or hide specialized PRD 46, PRD 48, and PRD 49 authority.

The normal pointer must help an agent find the current-decision questions, common body record, four-type taxonomy, human testing experience, and gate effects. Managed-block preservation and conflict rules remain unchanged.

make-docs must own its instruction content through a deterministically delimited
managed block, not the whole shared file:

- make-docs maintains only the text between explicit markers in any installed
  instruction file; content outside the markers is owned by the project or user
  and is never modified.
- The substance of make-docs's root routing lives directly in the managed block.
  The installed root `AGENTS.md` and `CLAUDE.md` blocks mirror each other unless
  a future route-specific requirement explicitly needs different behavior.
- The managed block must not load, point to, or depend on dedicated
  `.make-docs/AGENTS.md` or `.make-docs/CLAUDE.md` instruction files.
- Reconciliation is block-scoped: the manifest tracks the block hash; editing
  content outside the block never conflicts; an edited block is re-asserted or
  surfaced as a block-scoped decision, not a whole-file conflict.
- Static template content remains authoritative: instruction file bodies come
  from `packages/docs/template/`; the CLI selects paths and reconciles blocks,
  but does not dynamically assemble alternate router content.
- Existing installs migrate non-destructively; project-specific content (for make-docs's own repo, the template-first maintainer rules) lives outside the block and persists across reconfigure. Clean W17 dedicated instruction files are removed only when a frozen classification snapshot proves their manifest hashes and provenance still match.
- Non-instruction files use the same provenance-aware, file-scoped conflict review as the installation lifecycle; directory membership or an old manifest path alone never proves current managed ownership.

### Checkout Move Ownership Proof

- R-INSTRUCTION-MOVE-1 (MUST): current move proof follows the saved ownership class and provenance for each active path. A `managed-block` entry is checked against its saved block-body hash through the strict managed-block parser. A fully owned file is checked against its trusted full-file facts. A filename, directory membership, or historical operation path never grants durable ownership.
- R-INSTRUCTION-MOVE-2 (MUST): user text before or after a valid Make Docs block is excluded from durable move ownership proof and is preserved byte for byte. An outside edit never creates an ownership conflict. Missing, malformed, nested, duplicated, reversed, ambiguous, or contradictory current markers stop the move before a durable operation is created. Changed block content is a block-specific conflict; approval cannot turn unknown content into saved ownership proof.
- R-INSTRUCTION-MOVE-3 (MUST): a move uses the previously saved block hash and ownership facts as its expected baseline. It must not refresh a failed aggregate whole-file checksum from the current file or treat matching project identity as installation ownership. Old verification records follow [PRD 18's evidence compatibility contract](18-compatibility-classification-and-migration-safety.md#checkout-verification-compatibility).
- R-INSTRUCTION-MOVE-4 (MUST): exact whole-file snapshots remain valid guards for a reviewed write window and pending recovery. They do not widen durable ownership of a shared instruction file. A path-only move does not transform a file, adopt its outside text, release ownership, or change any pending recovery snapshot.
- R-INSTRUCTION-MOVE-5 (MUST): authentic supported manifest-schema-1 ownership remains governed by PRD 18 R-BRIDGE-7. Exact legacy whole-file proof may be valid when V2 markers did not yet exist. This distinct source-schema bridge is not a reason to demand whole-file equality from a current `managed-block` entry.
- R-INSTRUCTION-MOVE-6 (MUST): CLI, MCP, and shipped agent guidance use the same ownership boundary. Agents cannot waive failed proof or emulate a Store move through direct database edits. Without the operation, guidance reports the state and safe next action instead of claiming a completed repair.

### Human Experience Router Discovery

- A managed `AGENTS.md`, `CLAUDE.md`, or equivalent router block points agents to lifecycle, the Human Experience Contract, and the Human Experience Reference when they create or materially update governed work.
- The same route applies when an agent reports material task state, presents a decision or recommendation, explains an error or limit, or closes work.
- The router does not copy the full standard, impact rules, section form, principles, or evidence model.
- Human Experience discovery does not require a Skill. A Skill can remain an optional aid and cannot become a second authority.

### State Guidance

- R-ROUTER-STATE-1 (MUST): shipped routers and system guidance direct agents to the CLI for Make Docs installation, migration, locking, receipt, and recovery state in the global Store. They must not instruct agents to create or edit `.make-docs/state/`, a local operational manifest, or an equivalent local mirror. Project history and optional work tracking remain local knowledge. Upstream resources are changed before downstream dogfood copies.

### Work Store Router Discovery

- R-WORK-ROUTER-1 (MUST): the managed block of the root router holds one line about the work store. The line has this meaning. When the work store is in charge of the project's work, an agent finds work with `make-docs work next` and not with file searches. The agent runs `make-docs project checkpoint` after it changes a file under `docs/work/` and after it closes a phase. `make-docs work status` says which side is in charge. In every other case, the `docs/work/` files are the authority: without the CLI, without a usable Store, and in a checkout that is not bound to the Store. This requirement fixes the meaning of the line and not its words. The [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-lines-for-the-owner-a38) holds the final words, which the owner accepted on 2026-12-07.
- R-WORK-ROUTER-2 (MUST): the managed block of the `docs/work/` router holds one note at the point of use, in place of its earlier work store line. The note has this meaning. When the work store is in charge, an agent finds work with `make-docs work next` and runs `make-docs project checkpoint` after it edits a file in that folder. `make-docs work status` says which side is in charge. In every other case, the files are the authority, and the agent reads and edits them directly: without the CLI, without a usable Store, and in a checkout that is not bound to the Store. The note names the work store reference for the claim, the report, and the close of work, as a local body and as its `make-docs://system/reference/work-store.md` URI. The note says "in charge" and not "present", because a Store can be present and not in charge. The owner chose the words of the note on 2026-11-28, and the [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-lines-for-the-owner-a38) holds them. No work file holds the note, so the note changes no work file, no digest, and starts no sync.
- R-WORK-ROUTER-3 (MUST): the line and the note hold on every computer. Each sentence about the work store is conditional, or says what holds without the CLI or a usable Store. Neither text says that a Store exists, that the CLI is installed, or that the work store is in charge. So both texts are true with no Store, with no CLI, and in a project where the files are in charge. That last case includes a Store that is present and not in charge, such as a fresh clone or a linked worktree that is not bound: the word "Otherwise" of each text covers it.
- R-WORK-ROUTER-4 (MUST): the line and the note name the checkpoint with no `--event`, so an agent that obeys them makes a direct run under [PRD 52](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT. The work store reference of [PRD 06](06-template-contracts-and-generated-assets.md) R-WORK-RESOURCE-1 holds the trigger text: an agent runs the checkpoint at the start of a session, after an edit under `docs/work/`, and after a phase closes. The reference says that each of these is a direct run, names the six events, and says that only a hook starts a trigger run.
- R-WORK-ROUTER-5 (MUST): each of these texts is written in the template first, and each installed copy in this repository matches its template byte for byte. The root router block stays in its line budget. A test fails when a copy differs, and when a text names a command or a tool that is not a current name of the name catalog ([PRD 39](39-cli-command-model-and-operation-registry.md) R-NAME-6). An update follows `Managed-Block Conflict Resolution`: a project with an unchanged block gets the new text, and a project whose block a person changed goes to the conflict review, with nothing overwritten.

### Initialization and Adoption Safety

- Setup and reconfigure classify an existing instruction surface before creating or adopting any block. Classification records the file owner, detected marker shape, managed snapshot and hash, project-owned bytes outside the block, router intent, manifest claim, provenance state, and any competing claims.
- A fresh project receives the configured-harness router foundation at the project root, `docs/`, `.make-docs/`, `.make-docs/system/`, and the four typed system directories. The resolved effective profile and its dependencies control capability-local routers at `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/`. On-demand `docs/assets/` has configured-harness root routers and no managed routers below it. `.make-docs/archive/` and `docs/assets/` receive configured-harness root routers only when created. Persona testing remains on demand and is routed from the `docs/assets/` root. System resources remain machine-served by default, so initialization does not require eager resource-body materialization; an explicitly selected local projection is recorded separately with its own provenance.
- Adoption is explicit and file-scoped. A verified canonical block may be adopted as `managed-snapshot`; existing noncanonical content becomes `project-owned` only within the eligible adoption-keep outcome in [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2 row 4. Other kept or unresolved paths carry or omit records under rows 3 and 5–7, without promoting ownership or provenance; untrusted earlier records remain an ownership item. Where the selected outcome requires an adoption receipt, it records before/after snapshot identifiers, digests, bounded provenance, and content references in the Store-owned installation record. File and block bodies remain in verified provider, backup, or approved content-copy locations.
- Portable-checkout adoption creates a checkout record under the existing project ID only when no valid target binding exists. It reuses a valid target checkout ID when a prior setup left a binding without a ledger. It compares a router's managed block with verified shipped block bytes. An exact block may become managed in the new checkout even when user text outside the block differs. A changed block becomes or remains project-owned under the reviewed adoption keep policy only within the row 4 limit of [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2; a block whose earlier records are untrusted is an ownership item instead. No block or surrounding text is replaced merely to register the checkout. Export-and-replace requires the reviewed conflict policy and preserves the outside text.
- A router kept by the adoption keep policy (PRD 05 R-INSTALL-PLAN-2 row 4) records the current managed-block hash as its installed project-owned baseline and keeps its adoption receipt. Compatibility and later setup accept it as clean only while the block still matches that hash and the receipt and source identity agree, and the upgrade classifier also requires `verified` and `active` (R-ROUTER-KEEP-3). The adopt plan includes existing on-demand archive and assets root routers for selected harnesses, so a bare saved-choice sync cannot discover a new unreviewed router surface immediately after adoption.
- A Store ledger created by 2.0.7 adoption may lack proof for existing `.make-docs/archive/` and `docs/assets/` root routers. The first 2.0.8 sync may add project-owned proof only when a prior portable-adoption receipt is present, the selected router path has a valid make-docs block, and no competing file or router record exists. This applies even when the current block matches the shipped hash. Dry run shows this as a no-op file action. Apply changes only the Store ledger. Other conflicting unrecorded routers still require review.
- Setup, reconfigure, update, migration, and uninstall acquire the Store-owned checkout lock before taking the classification snapshot and hold it through block transformation, manifest write, and validation. Missing, malformed, nested, duplicated, ambiguous, or contradictory markers or provenance fail closed before mutation.
- Instruction member paths held in the Store are normalized project-relative POSIX paths and resolved beneath the approved repository root. The operational manifest itself lives outside the repository in the Store. Traversal, absolute substitution, case-collision, or symlink escape is rejected on Windows, macOS, and Linux.

Code anchors:

- `packages/cli/src/managed-block.ts`
- `packages/cli/src/catalog.ts`
- `packages/cli/src/planner.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/src/cli.ts`
## Tester Instruction and Coverage Boundaries

Managed agent instructions must route deferred-obligation and Unassisted Goal Testing work to the authoritative contracts without embedding project-specific conventions. [R-NUAT-GOAL](46-naive-end-user-acceptance-testing.md#r-nuat-goal-real-world-goals-and-anti-coaching) requires executor isolation and anti-coaching: no internal terminology, hidden steps, expected answers, architecture knowledge, or compensating instructions that conceal a discoverability defect.

The instructions must distinguish Guided Progress Review from the qualified unassisted executor role. [R-NUAT-COVERAGE](46-naive-end-user-acceptance-testing.md#r-nuat-coverage-coverage-pass-mechanics) forbids Persona selection from becoming qualification or a pass.
## Contracts and Data

The named paths, schemas, state records, metadata fields, and evidence shapes in Requirements are normative contracts for this capability.
## Integrations

- [PRD 49](49-human-experience-standard-and-intent.md) owns the policy that managed routers expose. Existing installation, block ownership, hashing, conflict review, and preservation rules govern its adoption.

This capability integrates with the adjacent current authorities linked from Requirements and Source Anchors; those authorities remain owners of their own boundaries.
## Rebuild Notes

Implementation evidence: the installed 2.0.5 CLI does not yet satisfy the checkout-move repair contract. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) remains open. These requirements define the expected 2.0.6 behavior; they do not claim code, package, or live-repair proof.

A rebuild must preserve the requirement identifiers, stable semantic anchors, ownership boundaries, and failure-safe behavior stated here. Implementation evidence does not silently weaken this authority.
## Managed Instruction Conflict Semantics

### Managed-Block Conflict Resolution

Managed instruction files are compared and resolved at the managed-block boundary. User-authored text outside the block is always preserved. A divergent block requires one explicit disposition: keep it (with the record outcome that [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2 gives that keep), export it and replace with the selected managed snapshot, overwrite only when clean managed provenance is proven, skip the file, or stop the operation. Non-interactive execution must not guess, append-merge is not ownership evidence, and whole-file hashing or replacement is invalid for a file that Make Docs owns only by managed block. Uninstall removes only a verified clean managed block from the frozen reviewed snapshot; it preserves divergent, project-owned, ambiguous, contradictory, marker-damaged, and surrounding user content and prunes no shared instruction file.

The explicit adoption (`--adopt`) keep policy records a divergent but valid block as project-owned in the per-path map only within the row 4 limit of PRD 05 R-INSTALL-PLAN-2 (RC4). Outside adoption, `--conflicts keep` keeps the block bytes and carries the path's earlier record pair (row 5): the block stays edited and protected, is not counted as resolved, and does not become project-owned. Both keeps preserve the text outside the block. PRD 05 R-INSTALL-PLAN-2 owns these record outcomes. Outside adoption, `--conflicts overwrite` requests export-and-replace of that block and must leave outside text intact. During adoption, batch overwrite requires prior local proof of clean managed ownership; a changed unproved block needs separate per-path review before replacement. Damaged or ambiguous markers still stop the operation. Dry run reports the same unresolved block as apply.

- R-ROUTER-KEEP-1 (MUST): a managed block whose body differs from its recorded installed hash is edited and stays protected, also when its body equals the new template; the message names the file and says that it is protected because it was edited. Only the person's reviewed conflict choice changes it, and `--yes` alone never does. Example: another computer updated a project, and this computer got the new files with `git pull`. The block then equals the new template, and the record of this computer is older. The block stays protected until the person approves that path in a named group of `make-docs update` (R-ROUTER-KEEP-5). "Edited" is the name of the protected state here. It is not a claim about who changed the file, so the message for this case says that the record is older. A block that still matches its recorded installed hash but differs from the running package's template is stale, not edited: guarded commands refuse it as `upgrade-required`, and the approved repair updates only the block and keeps the text outside it ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-3).
- R-ROUTER-KEEP-2 (MUST): a router the person chose to keep stays theirs until one explicit choice for that file returns it to management. Setup lists it as "kept as your file" with its path and its allowed dispositions. Returning it to management is a per-path adoption of a new baseline ([PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2): export-and-replace inside the block when the body differs, or a record-only change when it equals the running body; the result says that history before adoption is unavailable. A batch policy, `--yes`, equal bytes, clean markers, and git history never return it to management.
- R-ROUTER-KEEP-3 (MUST): a kept router is `project-owned` for the upgrade classifier only when every router ownership predicate holds, including its adoption receipt, `verified`, and `active`; an incomplete or inactive project-owned record is `untrusted`. A fully proved project-owned router gives no ownership or freshness contribution to a guarded command and grants no permission to write it; path safety, target ownership, and the other checks keep their refusals ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-2).
- R-ROUTER-KEEP-5 (MUST): a Yes to the one question of `make-docs update` is the person's reviewed choice for each path that a named group shows, and for no other path. There are two groups: the file already has the new text ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-16), and the file has older Make Docs text that Git has committed ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-17). The screen shows every path of these groups. The choice holds only for the checkout, the record, and the file hashes that the screen showed. A block with any other text is never in a group. This is a target requirement.

### Discovery Without the CLI

R-ASSET-ROUTER-1 (MUST): always-present documentation routing names `user` and `maintainer`, explains that either audience can be human or agent, names shared `docs/assets/project/`, and points to `.make-docs/config.yaml` for display overrides and custom entries. It remains sufficient when config, assets, CLI, projected resource bodies, and prior task memory are absent. Detailed policy stays in the owning resources.

R-ASSET-ROUTER-2 (MUST): the documentation router declares `Asset router files: AGENTS.md, CLAUDE.md`, listing only the filenames selected by the reviewed harness configuration. Use template-owned static variants or selection. This declaration guides authoring; it does not prove installed ownership. Without the CLI, an agent may create short assets-root instructions for exactly those declared files when content needs the root. It must not infer harness selection from its own actor identity. Missing or malformed declarations require an explicit project choice before router creation, while ordinary content work remains possible.

R-ASSET-ROUTER-3 (MUST): root asset routers stay within the existing short-router budget and contain no repeated full testing or migration procedure. No managed child router or empty child directory is created by default.

R-ROUTER-KEEP-4 (MUST): without the CLI or Store, an agent that finds managed instructions that look out of date never edits inside a Make Docs managed block or an ownership record, tells the person that the managed instructions differ from the instructions of the Make Docs version they run (calling them older only when that is known), gives the recovery shape with the person's own harness choices, never claims that a file is managed or trusted, and continues ordinary content work ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-12). The shipped text is authored upstream and then dogfooded.

## Requirement History

### 2026-08-08 — W17 R0

- Affected requirement or section: `Document identity and current authority`
- Previous contract: The capability was represented as a standalone editorial change record whose title and structure described how the PRD set was modified.
- Replacement contract: This document now states the current agent-instruction ownership, managed blocks, and conflict-safe preservation requirements inline as product authority.
- Rationale: Active PRDs describe the current product shape; editorial operations belong in plans, work, and history.
- Source: [Agent instruction ownership design](../../.make-docs/archive/designs/2026-06-18-agent-instruction-file-ownership.md)

### 2026-08-14 — W19 R1

- Affected requirement or section: `Requirements`, `Initialization and Adoption Safety`, and `Managed-Block Conflict Resolution`
- Previous contract: Existing instructions were reconciled primarily by block hash with overwrite or preservation, while initialization, provenance-aware adoption, lifecycle locking, typed adoption evidence, and fail-closed marker states were not fully specified.
- Replacement contract: Setup and reconfigure classify and lock instruction surfaces, install only the minimal selected router footprint, distinguish `managed-snapshot` from `project-owned` provenance, require explicit file-scoped conflict dispositions, record adoption receipts, reject unsafe paths, and let uninstall remove only verified clean managed blocks.
- Rationale: Recovery must preserve shared user-authored instruction files and make block ownership provable before any migration, update, or removal.
- Source: [Accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
### 2026-08-28 — W20 R0

- Affected requirement or section: managed-block ownership, initialization and adoption safety, integrations, and `Human Experience Router Discovery`.
- Previous contract: Managed agent routers preserved owned blocks but had no product requirement to expose Human Experience authority.
- Replacement contract: Managed routers now provide a short discovery route to lifecycle and Human Experience authority without copying the policy or requiring a Skill.
- Rationale: Agents need reliable discovery of the shared standard, while one source of truth must remain stable and project-owned router text must remain safe.
- Source: [W20 R0 Human Experience Standard and Intent plan](../plans/2026-08-28-w20-r0-human-experience-standard-and-intent/00-overview.md)

### 2026-08-28 — W21 R0

- Affected requirement or section: requirements, integrations, and managed-router discovery.
- Previous contract: Managed routers exposed Human Experience and specialist testing authority without one common proportional testing route.
- Replacement contract: Routers point to the shared PRD 50 testing standard and then to specialized owners. They do not copy policy or activate all testing types.
- Rationale: A small universal route gives agents shared judgment without making agent instruction files dense or brittle.
- Source: [W21 R0 Proportionate Testing and Human-Centered Validation plan](../plans/2026-08-28-w21-r0-proportionate-testing-and-human-centered-validation/00-overview.md)

### 2026-09-02 — W19 R1 P4 Documentation Surface Recovery

- Affected requirement or section: `Initialization and Adoption Safety`
- Previous contract: A fresh project received an undefined minimal router footprint.
- Replacement contract: A fresh project receives the unconditional router foundation. The resolved effective profile and its dependencies control capability-local documentation routers. `docs/assets/` has one managed root router. Archive, artifact, and Persona testing surfaces remain on demand.
- Rationale: D-030 found that the P4 authority and closeout omitted required documentation surfaces.
- Source: [D-030](./03-open-questions-and-risk-register.md#d-030-w19-r1-documentation-surface-router-topology-was-omitted)

### 2026-09-09 — W19 R3

- Affected requirement or section: State Guidance; Initialization and Adoption Safety
- Previous contract: Adoption evidence went into a project manifest and local state guidance was not explicitly forbidden.
- Replacement contract: Adoption and locking use Store state. Shipped guidance directs agents to CLI state operations. At package acceptance on 2026-09-09, implementation had not started. The owner later accepted the delivered result recorded in the W19 R3 phase closeout.
- Rationale: Make Docs tool state needs one Store authority. Project knowledge remains local.
- Source: [Store-owned installation and migration state design](../designs/2026-09-09-store-owned-installation-and-migration-state.md) and [W19 R3 plan](../plans/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-overview.md).

### 2026-09-09 — W19 R4 Asset and Persona Recovery

- Affected requirement or section: `Discovery Without the CLI` and current asset, bootstrap, migration, or storage statements in this owner.
- Previous contract: Configured documentation bootstrap always included docs/assets/ and did not define CLI-free default and harness discovery. Prior dated records retain their historical claims.
- Replacement contract: Shared material uses `docs/assets/project/`; audience assets use on-demand Persona children; archives remain `.make-docs/archive/`. Short routing exposes defaults and configured harness files without a CLI. Reviewed layout moves use the R3 Store service and verify content and links. Existing local-state prose is aligned with the completed R3 boundary.
- Rationale: Finish the missed consolidation requirement and remove active instructions that can restore legacy paths. This is the W19 R4 draft implementation target, not a runtime completion claim.
- Source: [asset and Persona design](../designs/2026-09-09-project-assets-and-persona-discovery.md); [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md).

### 2026-09-14 — W20 R1

- Affected requirement or section: component and capability map and `Human Experience Router Discovery`.
- Previous contract: Managed routers exposed Human Experience authority only when an agent created or materially updated governed work.
- Replacement contract: The same short route also applies to material agent task updates, decisions, recommendations, error or limit reports, and completion replies. The router still does not copy the detailed policy.
- Rationale: An agent's own reply is a human-facing result. The agent needs a reliable route to the same Human Experience authority without adding a second writing policy to each router.
- Source: [W20 R1 Human-Centered Agent Responses plan](../plans/2026-09-14-w20-r1-human-centered-agent-responses/00-overview.md)

### 2026-10-31 — W22 R1

- Date: 2026-10-31.
- Coordinate: W22 R1.
- Affected requirement or section: `Checkout Move Ownership Proof`; `Managed Instruction Conflict Semantics`.
- Previous contract: shared instruction ownership was already block-scoped, and outside edits could not conflict. The durable move-evidence boundary and its distinction from transient recovery snapshots were not explicit.
- Replacement contract: move proof follows saved ownership class and provenance, compares current managed blocks with saved block hashes, and preserves outside bytes. Fully owned files, transient snapshots, and authentic manifest-schema-1 adoption retain their distinct proof rules.
- Rationale: the observed whole-file move digest is implementation drift, not a previously accepted whole-file ownership contract.
- Source: [ownership plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/01-authority-and-ownership.md) and [authority work phase](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/01-authority-and-ownership.md).

### 2026-11-13 — W22 R2

- Date: 2026-11-13
- Coordinate: W22 R2
- Affected requirement or section: Initialization and Adoption Safety; Managed-Block Conflict Resolution.
- Previous contract: File-scoped adoption was required, but new-checkout block comparison and a keep policy were not stated.
- Replacement contract: Exact shipped blocks may become managed in the new checkout. Changed valid blocks stay project-owned under reviewed keep; export-and-replace preserves outside text.
- Rationale: A new machine must not treat a changed router as a reason to replace project text.
- Source: [Portable checkout adoption plan](../plans/2026-11-13-w22-r2-portable-checkout-adoption/02-prd-authority.md).

### 2026-11-27 — W35 R0 P3

- Date: 2026-11-27
- Coordinate: W35 R0 P3
- Affected requirement or section: new `Work Store Router Discovery`, with R-WORK-ROUTER-1 to R-WORK-ROUTER-5.
- Previous contract: the managed block of the root router said nothing about the work store. The `docs/work/` router had one line: to find, claim, report, close, or sync work, read the work store reference, and without the CLI or a usable Store, `docs/work/` is the authority. No router told an agent to find work with the CLI when the work store is in charge, and none said when to run a sync.
- Replacement contract: the root router block holds one conditional line, and the `docs/work/` router block holds one conditional note, with the meaning of R-WORK-ROUTER-1 and R-WORK-ROUTER-2. Both hold without a Store and without the CLI. The root line also says that the files are the authority in every case where the work store is not in charge, such as a checkout that is not bound to the Store. Both name `make-docs project checkpoint` as a direct run. The work store reference holds the three moments of the checkpoint. The requirements fix the meaning of each text and not its exact words: the words live in the template, the evidence report holds the final words, which the owner accepted on 2026-12-07. One part had waited for the owner: R-WORK-ROUTER-2 keeps the owner's word "present", and the independent review of the phase found that this word is not true for a Store that is present and not in charge. So the statement of R-WORK-ROUTER-3 about a project where the files are in charge is not proven for the note.
- Rationale: an agent must meet the work store rule with no person who tells it. The owner decided on 2026-11-27 that the note lives in the `docs/work/` router and not in each work file (OD-3, option A), and that the note must hold when no work store is installed or available.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P3](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/03-routers-and-mcp-instructions.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p3-routers-and-mcp-instructions).

### 2026-11-28 — W35 R0 P3

- Date: 2026-11-28
- Coordinate: W35 R0 P3
- Affected requirement or section: `Work Store Router Discovery`, R-WORK-ROUTER-2 and R-WORK-ROUTER-3.
- Previous contract: R-WORK-ROUTER-2 fixed the words "When the work store is present, it is the authority" for the `docs/work/` note, and said that the files are the authority without the CLI or a usable Store. The independent review of the phase found that these words are false for a Store that is present and not in charge. So the statement of R-WORK-ROUTER-3 about a project where the files are in charge was not proven for the note.
- Replacement contract: the note says "When the work store is in charge", and "Otherwise, or without the CLI, these files are the authority". R-WORK-ROUTER-2 has that meaning, and it covers a checkout that is not bound to the Store. The statement of R-WORK-ROUTER-3 about a project where the files are in charge now holds for the note as it holds for the root line, and R-WORK-ROUTER-3 names the case of a Store that is present and not in charge. The note changes no work file.
- Rationale: the owner chose on 2026-11-28 to replace the word "present" in the note, with the text that the reviewer proposed, because a Store can be present and not in charge: a fresh clone, or a linked worktree. The conditional intent of the owner's first decision is kept: the note holds when no work store is installed or available.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P3](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/03-routers-and-mcp-instructions.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-review-finding-on-the-note-answered-by-the-owner).

### 2026-12-08 — W36 R0

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: `Initialization and Adoption Safety`; `Managed-Block Conflict Resolution` (the disposition list, the keep-policy paragraph, and new R-ROUTER-KEEP-1 to R-ROUTER-KEEP-3); `Discovery Without the CLI` (new R-ROUTER-KEEP-4).
- Previous contract: A kept router recorded its block hash as its project-owned baseline and was clean only while the block matched that hash and its receipt and source identity agreed. A changed block remained project-owned under the reviewed keep policy. The disposition list named "preserve it as project-owned", and the keep-policy paragraph read: "An explicit adoption keep policy or `--conflicts keep` resolves a divergent but valid block to project-owned in the per-path map." The adoption bullet of `Initialization and Adoption Safety` read: "Adoption is explicit and file-scoped. A verified canonical block may be adopted as `managed-snapshot`; existing noncanonical content is `project-owned` unless the user reviews an export-and-replace or proven-managed overwrite plan. Successful adoption records a typed receipt, before/after snapshot identifiers, digests, bounded provenance, and content references in the Store-owned installation record." Not specified: protection of an edit that equals the new template, the stale-versus-edited distinction, a per-path return to management of a kept file, the limits of a project-owned record in guarded commands, and the agent rule for out-of-date instructions without the CLI.
- Replacement contract: An edited block stays protected also when it equals the new template; a stale intact block is an upgrade, not a conflict; the adoption keep makes a block project-owned only within the PRD 05 row 4 limit, and `--conflicts keep` outside adoption carries the earlier records and keeps the block protected; a kept file can return to management only by one explicit per-path choice; a fully proved project-owned router gives no write permission, and an incomplete or inactive one is untrusted; the agentic twin never edits a managed block.
- Rationale: The accepted MD-7 design and the accepted subset of its ownership amendment (plan decision record PD-27). These are target requirements.
- Source: [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md) and the [W36 R0 Track A plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md).

### 2026-12-15 — W38 R0

- Date: 2026-12-15
- Coordinate: W38 R0
- Affected requirement or section: R-ROUTER-KEEP-1 (example and message); new R-ROUTER-KEEP-5.
- Previous contract: The message for every block that differs from its record said that it is protected because it was edited. The only reviewed choice was the conflict review of setup.
- Replacement contract: The protection is the same. A pulled file gets a true message, and the person can approve two named groups, path by path, in `make-docs update`.
- Rationale: The second computer of a person failed in every pulled project, although nobody edited a file. These are target requirements.
- Source: [One Command Updates the Whole Computer design](../designs/2026-12-15-one-command-update.md) and the [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md).

## Source Anchors

- [One Command Updates the Whole Computer design](../designs/2026-12-15-one-command-update.md)
- [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md)
- [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md)
- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [Human Experience Standard and Intent design](../designs/2026-08-28-human-experience-standard-and-intent.md)
- [W20 R0 Human Experience Standard and Intent plan](../plans/2026-08-28-w20-r0-human-experience-standard-and-intent/00-overview.md)
- [Human Experience Standard and Intent](49-human-experience-standard-and-intent.md)

- `docs/designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md`
- `docs/plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md`
- `docs/assets/archive/designs/2026-06-18-agent-instruction-file-ownership.md`
- `docs/assets/archive/plans/2026-06-18-w17-r0-agent-instruction-file-ownership/00-overview.md`
- `packages/cli/src/managed-block.ts`
- `packages/cli/src/catalog.ts`
- `packages/cli/src/planner.ts`
- `.make-docs/manifest.json`
