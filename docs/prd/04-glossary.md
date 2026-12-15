# 04 Glossary

## Purpose

This glossary defines the typed and operational vocabulary used across the active `make-docs` PRD set. The most important terms come directly from the CLI contracts in `packages/cli/src/types.ts`, the profile and manifest logic in `packages/cli/src/profile.ts` and `packages/cli/src/manifest.ts`, the static asset pipeline in `packages/cli/src/rules.ts` and `packages/cli/src/catalog.ts`, and the lifecycle boundary in `packages/cli/src/audit.ts`.

## Terms

| Term | Meaning | Key anchors |
| --- | --- | --- |
| System resource | A reusable Make Docs-owned `contract`, `prompt`, `reference`, or `template` with stable identity, typed content, provider provenance, and CLI/MCP availability independent of project-local projection. The four resource types are peers. | [PRD 17](17-system-asset-materialization-and-local-bootstrap.md), [PRD 21](21-project-tool-directory-and-resource-tiers.md), [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) |
| Contract | A normative system resource that defines reusable behavior, constraints, or validation rules. | [PRD 06](06-template-contracts-and-generated-assets.md), [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) |
| Prompt | A first-class system resource containing reusable workflow or agent instructions. A Prompt is not hidden inside a Reference, Skill, CLI implementation, plugin, or package. | [PRD 06](06-template-contracts-and-generated-assets.md), [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) |
| Reference | An explanatory system resource containing guidance or workflow context without becoming the normative Contract or executable behavior. | [PRD 06](06-template-contracts-and-generated-assets.md), [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) |
| Template | A reusable authored output shape delivered as a system resource. | [PRD 06](06-template-contracts-and-generated-assets.md), [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) |
| System-resource URI | The stable identity `make-docs://system/<type>/<posix-relative-path>`, where `<type>` is singular `contract`, `prompt`, `reference`, or `template`. It identifies logical content rather than an installation path. | [PRD 17](17-system-asset-materialization-and-local-bootstrap.md), [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) |
| Project-resource URI | The identity `make-docs://project/<project>/<family>/...` of a record of one named project. `.../tasks/` lists its quick items, `.../tasks/<n>` names one, and `.../backlog/W29/R0/P1/` names a backlog unit. A read uses the work store read-only. | [PRD 52](52-work-store-and-work-queue.md), [PRD 21](21-project-tool-directory-and-resource-tiers.md) |
| Resource provider | The installed machine/package source that lists and reads immutable Make Docs system resources when a trustworthy project-local resource does not supply the selected identity. | [PRD 17](17-system-asset-materialization-and-local-bootstrap.md), [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) |
| Project doctor | The `make-docs project doctor check` and `make-docs project doctor fix` commands. `check` reads the project and reports findings with a review digest. `fix` applies only the reviewed changes. The first check is `task-id-case`. | [PRD 39](39-cli-command-model-and-operation-registry.md), [PRD 14](14-lifecycle-workflow-and-coverage-passes.md) |
| Project register | The Store table `project_register`, with one row per project: ID, name, and first and last seen times. `make-docs project list` reads it. | [PRD 38](38-global-store-and-project-state.md), [PRD 39](39-cli-command-model-and-operation-registry.md) |
| Store maintenance | `make-docs setup store check` and `make-docs setup store clean`. `check` reports what fixed rules would remove and what needs a decision. `clean` backs up the Store and removes only what fixed rules prove safe. | [PRD 38](38-global-store-and-project-state.md), [PRD 39](39-cli-command-model-and-operation-registry.md) |
| Store write guard | Triggers on every Store table that call a function only Make Docs connections register, so other programs cannot write the Store by accident. | [PRD 38](38-global-store-and-project-state.md) |
| Project projection | An optional local materialization of selected system-resource bodies under `.make-docs/system/{contracts,prompts,references,templates}/`. The configured-harness router skeleton and typed directories are always local. Resource list/read availability does not require projected bodies. | [PRD 17](17-system-asset-materialization-and-local-bootstrap.md), [PRD 21](21-project-tool-directory-and-resource-tiers.md) |
| Resource provenance | Typed evidence identifying a resource's logical identity, origin/provider, package version or immutable reference, ownership class, local path when applicable, and content digest. A matching digest proves bytes, not trust or managed ownership. | [PRD 17](17-system-asset-materialization-and-local-bootstrap.md), [PRD 18](18-compatibility-classification-and-migration-safety.md) |
| Router | A small harness-appropriate instruction surface that directs readers or agents to stable resource identities and typed CLI/MCP operations without duplicating policy or performing hidden mutation. | [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md), [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) |
| Playbook | Not a current Make Docs v2 product capability, document kind, asset family, operation family, execution model, packaging surface, or support claim. Playbook-named project content and Store data are handled only through conservative legacy classification and compatibility rules. | [PRD 34](34-playbook-authoring-contract-and-model.md), [PRD 35](35-run-playbook-state-machine-and-portability.md), [PRD 38](38-global-store-and-project-state.md) |
| Protocol | Not a current Make Docs v2 capability or compatibility promise and not a replacement name or placeholder for Playbooks. Protocol-named content is treated only as legacy or unknown input under current compatibility authority. | [PRD 34](34-playbook-authoring-contract-and-model.md), [PRD 18](18-compatibility-classification-and-migration-safety.md) |
| General run | A lightweight current-state record in the Global Store's `runs` relation. Make Docs v2 admits only `lifecycle` as `run_type`; wave, phase, operation, UAT, and local labels remain bounded metadata. | [PRD 38](38-global-store-and-project-state.md), [PRD 39](39-cli-command-model-and-operation-registry.md) |
| Run evidence | A bounded, non-authoritative reference in `run_evidence` that points to project-relative or sanitized external evidence with stable identity, kind, optional digest, and timestamp. It does not store evidence payloads or prove the underlying lifecycle outcome. | [PRD 38](38-global-store-and-project-state.md) |
| Persona | An audience identity with `slug`, `label`, `description`, and `primitive`. Fixed built-ins are `user` and `maintainer`; custom Personas map to one of those two primitives. Humans and agents can fill either role. Audience does not prove tester qualification. | [PRD 47](47-persona-model.md), [PRD 46](46-naive-end-user-acceptance-testing.md) |
| Shared project assets | Non-authoritative material used across audiences under content-driven `docs/assets/project/`. The reserved `project` path is not a Persona. | [PRD 22](22-project-documentation-asset-model.md) |
| Effective Persona set | The two shipped defaults merged by slug with valid configured display overrides and custom entries. Missing or empty configuration keeps both defaults. | [PRD 24](24-project-configuration-and-convention-overlay.md), [PRD 47](47-persona-model.md) |
| Reviewed layout operation | A CLI-prepared Store record that binds the source inventory, destination map, expected content, link repairs, and recovery checks for CLI or manual execution. | [PRD 18](18-compatibility-classification-and-migration-safety.md) |
| Automated Implementation Testing | Agent-run or automated proof that changed behavior satisfies focused assertions and has not caused a relevant regression. It uses focused, expanded, or release-grade scope under current authority. | [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Performance Testing | Agent-coordinated evidence that answers an accepted performance decision for the current maturity, risk, and support scope. | [PRD 48](48-performance-evidence-governance.md), [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Guided Progress Review | A short prepared path that lets an owner, maintainer, or developer experience and understand meaningful progress with agent guidance. It is never a hard gate. | [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Unassisted Goal Test | A qualified human attempt to understand and complete a meaningful goal from allowed public or starting information without private coaching. It is advisory by default. | [PRD 46](46-naive-end-user-acceptance-testing.md), [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Human Experience Review | A review lens that checks evidence and the built result against accepted experience promises. It can reuse evidence from suitable testing or expert review and is not a fifth core testing type. | [PRD 49](49-human-experience-standard-and-intent.md), [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Gate effect | One explicit testing effect: `blocking-current-work`, `blocking-claim-only`, `advisory`, `informational`, or `not-applicable`. | [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Not needed now | A valid testing decision that evidence cannot change a current product, implementation, release, or human decision. It is not a failed test or a deferred obligation. | [PRD 45](45-deferred-obligation-governance.md), [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Thin Skill | An explicitly selected optional access adapter whose shims only adapt arguments or format receipts while delegating to the same typed Make Docs CLI operations. It owns no policy, resource copies, state machine, evidence semantics, or correctness behavior. | [PRD 08](08-skills-catalog-and-distribution.md), [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md), [PRD 46](46-naive-end-user-acceptance-testing.md) |
| Active PRD set | The current live PRD namespace rooted at `docs/prd/`, with a fixed core of `00` through `04` plus adaptive subsystem/reference docs `05+` as required by `.make-docs/system/contracts/output-contract.md`. | `.make-docs/system/contracts/output-contract.md`, `README.md` |
| Capability | One of `designs`, `plans`, `prd`, or `work`. Capabilities are the top-level docs families the installer can enable or disable. | `Capability` in `packages/cli/src/types.ts` |
| Effective capability | The runtime-enabled form of a capability after prerequisite enforcement. A capability can remain selected but ineffective when its dependencies are disabled. | `CAPABILITY_DEPENDENCIES` and `resolveCapabilityState` in `packages/cli/src/profile.ts` |
| Harness | One of `claude-code` or `codex`. Harness selection controls which root instruction file is active and which skill install roots are used. | `Harness` in `packages/cli/src/types.ts`; `getDesiredSkillAssets` in `packages/cli/src/skill-catalog.ts` |
| Instruction kind | The file-level harness marker, either `AGENTS.md` or `CLAUDE.md`. Active instruction kinds expand across root, docs, and asset routers. | `InstructionKind` and `getActiveInstructionKinds` in `packages/cli/src/types.ts`; `getDesiredAssets` in `packages/cli/src/catalog.ts` |
| Install selections | The raw user intent captured before capability resolution: capabilities, harnesses, skill enablement, skill scope, and explicitly selected skill names. Prompt starters, document templates, and references are invariant managed assets for their owning capabilities and are not selection fields. | [05-installation-profile-and-manifest-lifecycle.md](05-installation-profile-and-manifest-lifecycle.md), [08-skills-catalog-and-distribution.md](08-skills-catalog-and-distribution.md) |
| Install profile | The resolved installation state produced from selections, including `capabilityState`, `effectiveCapabilities`, and a stable `profileId`. | `InstallProfile` in `packages/cli/src/types.ts`; `resolveInstallProfile` in `packages/cli/src/profile.ts` |
| Profile ID | The deterministic hash of the resolved install profile. It lets later syncs compare precise profile state rather than a vague installed/not-installed flag. | `resolveInstallProfile` in `packages/cli/src/profile.ts` |
| Install manifest | The Store-owned applied installation record, including selections, ownership, hashes, and managed files. `.make-docs/manifest.json` is legacy transfer input only. | [PRD 38](38-global-store-and-project-state.md), [PRD 05](05-installation-profile-and-manifest-lifecycle.md) |
| Resolved asset | The normalized unit of desired installer output. Each asset carries `relativePath`, `assetClass`, `sourceId`, and final `content`. | `ResolvedAsset` in `packages/cli/src/types.ts`; `getDesiredAssets` in `packages/cli/src/catalog.ts` |
| Scoped-static asset | A copied asset that still participates in profile-aware inclusion rules. Most references, templates, and prompts are installed this way. | `getDesiredAssets` in `packages/cli/src/catalog.ts`; `readPackageFile` in `packages/cli/src/utils.ts` |
| Managed instruction block | The delimited make-docs-owned region inside any installed `AGENTS.md` or `CLAUDE.md`; manifest hashes and updates apply to the block body, while text outside the markers is user-owned. | `renderManagedBlock`, `parseManagedBlock`, and `upsertManagedBlock` in `packages/cli/src/managed-block.ts`; manifest records in `packages/cli/src/manifest.ts`; `createInstallPlan` in `packages/cli/src/planner.ts` |
| Planned action | The unit of installer or skills-only work in an `InstallPlan`. Internal action types include `create`, `generate`, `update`, `update-conflict`, `noop`, `remove-managed`, `skip`, and `skip-conflict`; final user-facing plan output renders them as `generate`, `update`, `skip`, or `remove`. `skip` records an explicit preserve decision, while `skip-conflict` is an internal unresolved or preserved-conflict marker rather than a final operation label. | `PlannedAction` and `InstallPlan` in `packages/cli/src/types.ts`; `createInstallPlan` in `packages/cli/src/planner.ts`; `getRenderedActions` in `packages/cli/src/cli.ts`; `getRenderedSkillActions` in `packages/cli/src/skills-ui.ts` |
| Conflict staging | The non-destructive behavior where generated replacements for locally modified managed files are written under `.make-docs/conflicts/<run-id>/...` instead of overwriting the user’s copy. | `applyInstallPlan` in `packages/cli/src/install.ts`; `createRunId` in `packages/cli/src/utils.ts` |
| Skill scope | Whether installed skills live in the target project or in the user’s home directory. Global installs later surface in audit and backup as `_home/...` paths. | `getDesiredSkillAssets` in `packages/cli/src/skill-catalog.ts`; `createAuditPathMetadata` in `packages/cli/src/manifest.ts` |
| Managed skill file | A skill asset tracked separately from ordinary scaffold files inside `manifest.skillFiles`. Skills-only operations depend on that split. | `InstallManifest` in `packages/cli/src/types.ts`; `applySkillsOnlyInstallPlan` in `packages/cli/src/install.ts`; `createSkillsOnlyInstallPlan` in `packages/cli/src/planner.ts` |
| Audit report | The shared lifecycle classification that partitions managed state into `removableFiles`, `prunableDirectories`, `preservedPaths`, and `skippedPaths`. | `AuditReport` in `packages/cli/src/types.ts`; `createAuditReport` in `packages/cli/src/audit.ts` |
| Prunable directory | A directory the audit engine can prove will be empty after approved removals, allowing uninstall to remove it safely. | `classifyPrunableDirectories` in `packages/cli/src/audit.ts` |
| Dogfood surface | The repo-root `docs/` tree used by this project to exercise the same template contracts and workflows it ships to consumers. | `README.md`, `packages/docs/README.md`, `packages/cli/src/utils.ts` |
| Prepack bundle | The packaged CLI state after `prepack` copies `packages/docs/template/` into `packages/cli/template/` and builds the CLI output. | `packages/cli/package.json`, `scripts/copy-template-to-cli.mjs` |
| Smoke-pack | The end-to-end packaged validation script that proves prepack, tarball creation, installer behavior, skills, backup, and uninstall still agree. | `scripts/smoke-pack.mjs` |
| Content-fragment feature | A possible future feature that could build Markdown from structured content fragments. It is a current non-goal, has no reserved package, and requires a new accepted design and owning PRD authority before implementation. | [PRD 01](01-product-overview.md), [PRD 03](03-open-questions-and-risk-register.md) |
| Deferred obligation | An accepted required outcome that cannot be completed at its current work coordinate and therefore has an owner, trigger, target coordinate, dependencies, exit criteria, status, and durable `O-###` identity. | [PRD 45](45-deferred-obligation-governance.md) |
| Orphan finding | An accepted incomplete outcome that is neither completed nor represented by a valid deferred obligation with a future consumption route. | [R-OBL-AUDIT](45-deferred-obligation-governance.md#r-obl-audit-phase-close-orphan-audit) |
| Orphan audit | The mandatory, non-persona-scoped phase-close classification of accepted incomplete outcomes as completed, obligated, rejected, superseded, or unresolved blockers. | [PRD 45](45-deferred-obligation-governance.md) |
| Phase complete | The current phase passed its gate, has no orphaned accepted outcomes, and its work is done, closed out, and committed. Deployment is extra evidence only; deployed or done but uncommitted work is not complete. This says nothing stronger about the whole capability. | [PRD 45](45-deferred-obligation-governance.md), [PRD 14](14-lifecycle-workflow-and-coverage-passes.md#coordinate-selection-and-amendment) |
| Capability partial | Some accepted capability outcomes are delivered while other accepted outcomes remain represented by active or deferred obligations. | [PRD 45](45-deferred-obligation-governance.md) |
| Capability complete | Every accepted outcome for the capability is fulfilled or intentionally terminated with authoritative rationale. | [PRD 45](45-deferred-obligation-governance.md) |
| Capability status unverified | The available evidence is insufficient to classify the capability as partial or complete. | [PRD 45](45-deferred-obligation-governance.md) |
| Naive tester | Compatibility term for a qualified human or isolated agent with no private path or answer knowledge. Current human-facing language uses the executor of an Unassisted Goal Test. | [PRD 46](46-naive-end-user-acceptance-testing.md) |
| Naive end-user UAT | Historical and compatibility name for Unassisted Goal Testing. Existing `R-NUAT-*` and `NUAT-###` identities remain valid, but current activation and gate rules come from PRDs 46 and 50. | [PRD 46](46-naive-end-user-acceptance-testing.md), [PRD 50](50-proportionate-testing-and-human-centered-validation.md) |
| Installed product | The product surface a real user would actually receive and use, including its supported setup path and user-facing instructions, rather than source code, internal fixtures, or a developer-only shortcut. | [R-NUAT-SCOPE](46-naive-end-user-acceptance-testing.md#r-nuat-scope-qualified-tester-and-installed-product) |
| User-observable slice | A product increment that a real user can meaningfully perceive, attempt, understand, or complete through an installed product workflow. | [PRD 46](46-naive-end-user-acceptance-testing.md) |
| Tester packet | The minimum installed-product access, user-facing instructions, scenario goal, setup, safety boundaries, and evidence-capture directions given to a naive tester. | [PRD 46](46-naive-end-user-acceptance-testing.md) |
| Operator view | Facilitator/developer-only scenario information such as setup, teardown, safety intervention, evidence handling, and requirement traceability that must not leak expected steps or answers to the tester. | [R-NUAT-SCENARIO](46-naive-end-user-acceptance-testing.md#r-nuat-scenario-scenario-identity-and-artifact-contract) |
| Anti-coaching | The rule that a tester packet cannot reveal internal terms, architecture, hidden steps, expected answers, or workaround instructions that compensate for product discoverability failures. | [R-NUAT-GOAL](46-naive-end-user-acceptance-testing.md#r-nuat-goal-real-world-goals-and-anti-coaching) |
| Unassisted result: clear | The person understood and attempted the goal without material hidden help or material friction that changes the current decision. | [R-NUAT-EVIDENCE](46-naive-end-user-acceptance-testing.md#r-nuat-evidence-setup-outcomes-findings-and-reproducibility) |
| Unassisted result: friction | The attempt exposed confusion, excess effort, a wrong mental model, weak recovery, or another material human-experience issue. | [R-NUAT-EVIDENCE](46-naive-end-user-acceptance-testing.md#r-nuat-evidence-setup-outcomes-findings-and-reproducibility) |
| Unassisted result: blocked | The product or environment prevented a valid attempt. It does not by itself prove product acceptance or failure. | [R-NUAT-EVIDENCE](46-naive-end-user-acceptance-testing.md#r-nuat-evidence-setup-outcomes-findings-and-reproducibility) |
| Unassisted result: invalid-run | Coaching, prior private knowledge, broken setup, evidence loss, or another validity failure prevents a human conclusion. | [R-NUAT-EVIDENCE](46-naive-end-user-acceptance-testing.md#r-nuat-evidence-setup-outcomes-findings-and-reproducibility) |
| Support-scope cell | One specific product-surface and support-context combination—such as platform, interface, input mode, or accessibility basis—that needs its own evidence when Make Docs makes a support claim for it. | [R-NUAT-SCOPE-MATRIX](46-naive-end-user-acceptance-testing.md#r-nuat-scope-matrix-cross-platform-visual-and-accessibility-scope) |
| Project State | The operational project-scoped state surface that may hold execution progress and evidence pointers while repository artifacts retain semantic authority. | [PRD 38](38-global-store-and-project-state.md) |
| Project State evidence reference | A non-authoritative operational pointer, identifier, timestamp, or run record that helps locate execution evidence; repository requirements, scenarios, findings, and terminal rationales remain the product authority. | [R-NUAT-STATE](46-naive-end-user-acceptance-testing.md#r-nuat-state-repository-and-evidence-boundary) |
| Wave | A self-contained unit of work, with coordinate `W{W}`, that defines the scope of that work. It can be a full build, one domain slice, or one change request. Its plan is the statement of work. | [PRD 14](14-lifecycle-workflow-and-coverage-passes.md#coordinate-selection-and-amendment) |
| Lineage Wave | The existing Wave whose plan promised the outcome that a request changes. | [PRD 14](14-lifecycle-workflow-and-coverage-passes.md#coordinate-selection-and-amendment) |
| Revision Phase | The next unused `P` in the same W/R that changes the result of a completed Phase. It carries no other coordinate marker. | [PRD 14](14-lifecycle-workflow-and-coverage-passes.md#coordinate-selection-and-amendment) |
| Revision Wave | The next unused `R` of a Wave. It is a change order that revisits or rearchitects a substantial part of completed work, with its own plan and work backlog. `R0` is the base revision. | [PRD 14](14-lifecycle-workflow-and-coverage-passes.md#coordinate-selection-and-amendment) |
| Change History | The dated, non-normative record of scope edits in a committed plan or work backlog. It follows the requirement-history shape. | [PRD 14](14-lifecycle-workflow-and-coverage-passes.md#coordinate-selection-and-amendment), [PRD 51](51-backlog-review-and-reporting.md) |
| Work store | The local, Store-backed record of a project's work: waves, revisions, phases, stages, tasks, quick items, their status, dependencies, links, claims, and assignment references. When the machine has a usable Store, it is the work authority. Without one, `docs/work/` is the authority. | [PRD 52](52-work-store-and-work-queue.md), [PRD 38](38-global-store-and-project-state.md) |
| Repo copy (of work) | The `docs/work/` files that Make Docs writes from the work store in the current backlog format. Sync imports edits to them. Copies are on by default and can be turned off in config. | [PRD 52](52-work-store-and-work-queue.md), [PRD 24](24-project-configuration-and-convention-overlay.md) |
| Ready unit | A work unit whose dependencies are closed and that has no live claim, no open blocker, no unsettled sync conflict, and an open parent. | [PRD 52](52-work-store-and-work-queue.md) |
| Claim | A time-limited hold on one work unit by one claimant. The claimant renews it at each check. Another claimant can take an expired claim only after it checks the old task handle. | [PRD 52](52-work-store-and-work-queue.md), [PRD 53](53-factory-setup-and-orchestration.md) |
| Quick item | A task-level work unit made directly from a request, with no design, plan, or PRD. It lives only in the work store, has a plain project number such as `7` (written `task 7` in human text), and is routed like any other unit. | [PRD 52](52-work-store-and-work-queue.md), [PRD 53](53-factory-setup-and-orchestration.md) |
| Factory | The opt-in, tool-agnostic area of Make Docs that saves and proves a person's agent tool setup and runs ready work through workers, review, and correction. It has no workflow engine. The person's own tools do the work. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Workflow | One named way that a project runs work with the Factory: one entry under `factory.workflows` in project config, with its Store records. Text for people says "a workflow" and "the project's workflows", never "a factory" or "the project's factory". "The factory" stays as the actor, for example "the factory gives work to workers". | [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90 |
| Front desk | The factory role that talks to the person through the workflow's human channel and turns requests into work units or quick items. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Foreman | The factory role that takes ready work, chooses the team, assigns jobs, judges results, accepts units inside the given scope, and escalates. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Builder | The factory role that does one bounded job and returns the actual result and its evidence. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Reviewer | The factory role that checks a candidate against the requirements. It never reviews work it built. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Workflow type | A shipped or project-owned reference resource that defines a factory workflow's roles, capability needs, steps, limits, and result. v1 ships build then review, lead and specialists, and staged backlog. | [PRD 53](53-factory-setup-and-orchestration.md), [PRD 06](06-template-contracts-and-generated-assets.md) |
| Human channel | The one saved way a factory workflow sends a message to the person and receives the answer. The last resort is wait in session. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Escalation floor | The fixed minimum set of events that always reach the person: an action outside the granted authority, a scope change, a stopped correction loop, a missing tool or permission, and work ready to accept. A workflow can add events but cannot remove these. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Grant | One person's Store-only permission on one machine for a factory action outside the default authority, such as a merge, deploy, publish, or spend. Its scope is `once`, `run`, or `standing`, and it can have an expiry time. It is never committed. | [PRD 53](53-factory-setup-and-orchestration.md), [PRD 38](38-global-store-and-project-state.md) |
| Resolved plan | The internal name of the record that the CLI generates for one factory workflow by joining its config entry, its Store binding, and its workflow type. The Store keeps it as immutable revisions with a digest. Each assignment names the revision it runs under. It is data, not a program, and it is not a plan under `docs/plans/`. Text for people describes it in prose, for example "the workflow plan" or "the current plan". Literal fields such as `--plan-digest` and the plan revision fields keep their names. | [PRD 53](53-factory-setup-and-orchestration.md), [PRD 38](38-global-store-and-project-state.md) |
| Correction round | One return of work to its builder after review found an issue. The CLI counts rounds per correction subject and refuses a round past the plan's limit. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Evidence event | One immutable work evidence record for one unit and kind, with its event ID, payload digest, origin, and original recorded time. A new record never removes or changes an earlier one. | [PRD 52](52-work-store-and-work-queue.md), [PRD 38](38-global-store-and-project-state.md) |
| Current view | The rebuildable projection of evidence events that the default `work evidence read` shows: the newest applied value of each kind, the notes list, and the findings. | [PRD 52](52-work-store-and-work-queue.md), [PRD 38](38-global-store-and-project-state.md) |
| Unit alias | A Store record that joins an older unit key, such as a coordinate, to the unit's current canonical key, written when the work store takes charge of a unit or moves it. | [PRD 52](52-work-store-and-work-queue.md), [PRD 38](38-global-store-and-project-state.md) |
| Finding | A tracked issue on a unit, opened by a review with a finding ID and closed only by a resolution that names it. An open finding blocks closeout. | [PRD 52](52-work-store-and-work-queue.md) |
| Correction subject | One issue that a reviewer sends back for correction, rooted in a finding. Its round count and final allowance survive takeovers, resumes, new roles, parts, plan revisions, and aliases. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Pattern | The internal name of a saved workflow: an immutable, definition-only factory workflow shape in the Store, with revisions and digests, that can be pinned by a workflow and moved between installations. It holds no tool, proof, grant, or permission. The name stays in technical requirements and in every literal name, such as `factory pattern`, `--pattern`, and `factory_patterns`. | [PRD 53](53-factory-setup-and-orchestration.md), [PRD 38](38-global-store-and-project-state.md) |
| Saved workflow | The name that people read for a pattern. The first use in one file or help family is "saved workflows (`factory pattern`)". It never means a workflow that a project saved with `factory workflow save`; that is a workflow. | [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90, [PRD 38](38-global-store-and-project-state.md) |
| Shared settings | The name that people read for the portable definition of a workflow, which lives in the `factory:` block of project config. The first use in one file or help family is "shared settings (the `factory:` block in `.make-docs/config.yaml`)". | [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90, [PRD 24](24-project-configuration-and-convention-overlay.md) |
| Your setup | The name that people read for the machine binding of a workflow: this computer's part, which the Store keeps. The first use in one file or help family is "your setup (this computer's part, in the Store)". The internal names are machine binding and saved binding. | [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90, [PRD 38](38-global-store-and-project-state.md) |
| Launch reservation | The `offered` assignment, grant use, and allowance that `factory assignment start` records before an agent launch. It never tells the foreman to launch by itself. | [PRD 53](53-factory-setup-and-orchestration.md) |
| Decision scope | An owner's recorded delegation of named choice categories for one run, coordinate, or named piece of work, with extra stops, a mode, and an end. It is not a grant and adds no permission. | [PRD 54](54-decision-authority-and-operating-modes.md) |
| Decision log | The append-only, numbered list of owner answers, agent decisions, overrules, and scope changes of one decision scope (`DL-1`, `DL-2`, and so on). | [PRD 54](54-decision-authority-and-operating-modes.md) |
| Governing set | The applicable decision scopes for a piece of work that have no other applicable scope inside them. A category is delegated only when every scope of the set delegates it. | [PRD 54](54-decision-authority-and-operating-modes.md) |
| Check-in | The operating mode in which an agent asks owner-type choices as they come up, in the project's question style. It is the fallback when no instruction or readable scope applies. | [PRD 54](54-decision-authority-and-operating-modes.md) |
| Decision-log | The operating mode in which an agent settles owner-type choices in delegated categories, logs each with its reason and the option not picked, and sends one end report. Mandatory stops still reach the owner. | [PRD 54](54-decision-authority-and-operating-modes.md) |
| Key decision | The per-harness setup result for an MCP key: `keep`, `mint`, `rotate`, or `none`, with a reason code. A valid key for this Store and harness is kept. | [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) |
| Upgrade-required | The refusal code of a guarded command when every managed asset is trusted and intact but at least one differs from the running package's template. Its recovery is one copyable `setup reconfigure` command. | [PRD 18](18-compatibility-classification-and-migration-safety.md), [PRD 07](07-cli-command-surface-and-lifecycle.md) |
| Ownership item | One path in setup's per-path resolution map whose ownership records fail the shared ownership rule. It needs an explicit per-path disposition. | [PRD 18](18-compatibility-classification-and-migration-safety.md), [PRD 05](05-installation-profile-and-manifest-lifecycle.md), [PRD 07](07-cli-command-surface-and-lifecycle.md) |
| Return to management | An explicit per-path adoption that makes Make Docs manage a kept or untrusted file from now on as a new baseline. History before it is unavailable. | [PRD 05](05-installation-profile-and-manifest-lifecycle.md), [PRD 07](07-cli-command-surface-and-lifecycle.md) |
| Record repair | A record-only restore of managed metadata. It is offered only when independent evidence meets its bar; until then it is not built. | [PRD 18](18-compatibility-classification-and-migration-safety.md), [PRD 05](05-installation-profile-and-manifest-lifecycle.md) |
| Carried record | A file or router record that a kept or unresolved path keeps unchanged in a new ledger, except the three router source fields that the loader requires. It never gains trust. | [PRD 05](05-installation-profile-and-manifest-lifecycle.md) |
| Ledger defect | A committed or candidate installation ledger that fails the unchanged ledger loader. It is reported as `ledger-invalid`, not as an ownership state. | [PRD 18](18-compatibility-classification-and-migration-safety.md), [PRD 38](38-global-store-and-project-state.md) |
| Candidate ledger | The exact ledger that the terminal commit of a recovery mode would publish: the saved after-ledger for resume, or the saved before-ledger for rollback. Recovery admits a mode only when its candidate loads. | [PRD 38](38-global-store-and-project-state.md) |
| Checkpoint (project) | `make-docs project checkpoint`, one command that does all that is due for the work of a project: it finds who is in charge, syncs the work files, names each conflict, lists each claim that ended or ends soon, and lists the next ready work. It is not the lifecycle checkpoint. | [PRD 52](52-work-store-and-work-queue.md), [PRD 39](39-cli-command-model-and-operation-registry.md) |
| Checkpoint (lifecycle) | `make-docs lifecycle checkpoint`, which records one step of one lifecycle run. It is not the project checkpoint. | [PRD 38](38-global-store-and-project-state.md), [PRD 39](39-cli-command-model-and-operation-registry.md) |
| Direct run | A run of the project checkpoint with no event. A person or an agent starts it. It runs the same two-way sync as `make-docs work sync` and always gives its result. | [PRD 52](52-work-store-and-work-queue.md) |
| Trigger run | A run of the project checkpoint with an event. Only a hook starts it. It imports changed work files, writes and removes no project file, and is quiet when nothing is due. | [PRD 52](52-work-store-and-work-queue.md) |
| Event (checkpoint) | The name of what happened before a trigger run: `session-start`, `files-changed`, `turn-end`, `commit`, `branch-change`, or `phase-closed`. Every event runs the project checkpoint. | [PRD 39](39-cli-command-model-and-operation-registry.md), [PRD 52](52-work-store-and-work-queue.md) |
| Path claim | A bound checkout row whose platform path key matches a folder. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-16 |
| Foreign path claim | A path claim whose project ID differs from the valid `projectId` that the folder declares now. Status, previews, and refusals report it as one `pathClaim` object with one next action. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-16, [PRD 39](39-cli-command-model-and-operation-registry.md) R-CHECKOUT-14 |
| Claim holder | The project of a foreign path claim's checkout row. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-16 |
| Occupant | The project that a folder with a foreign path claim declares. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-16 |
| Path claim release | One reviewed Store change that frees a foreign path claim's path lookup and keeps every record of the holder. It never sets up, adopts, renames, or merges. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-17, R-CHECKOUT-18 |
| Released checkout | A checkout row in claim state `released`. It claims no path; its former path lives only in release history. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-18, R-CHECKOUT-19 |
| Claim generation | The counter on a checkout row that each release and reclaim increases, used for compare-and-swap and to tell an old replay from the current state. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-18 |
| Reclaim | Binding a released checkout again through checkout move with a typed released source, only with the full move proof. | [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-20 |
| Machine-scoped Store operation | A Store operation whose declared access is `project: none`, such as `setup store check` and `setup store clean`. It takes a containment target only when the caller names one. | [PRD 38](38-global-store-and-project-state.md) R-STORE-8, [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) R-ACCESS-20 |

## Requirement History

### 2026-09-09 — W19 R4 Asset and Persona Recovery

- Affected requirement or section: `Terms` — Persona, Install manifest, Shared project assets, Effective Persona set, Reviewed layout operation.
- Previous contract: Persona was described only as a configured identity, and Install manifest still named a project-local file.
- Replacement contract: Two fixed audience defaults merge with custom entries; shared project material has a reserved path; reviewed layout progress and installation records live in the Store.
- Rationale: Align stable vocabulary with current owners and remove stale local-state and asset-discovery guidance. This records the R4 draft target, not completed runtime work.
- Source: [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md).

### 2026-11-19 — W28 R0

- Affected requirement or section: `Terms` — Phase complete.
- Previous contract: One row defined Phase complete as a phase that passed its gate with no orphaned accepted outcomes (PRD 45). A second row defined it as work that is done, closed out, and committed or deployed (PRD 14).
- Replacement contract: One row requires both conditions, and deployment is extra evidence only. Deployed or done but uncommitted work is not complete.
- Rationale: The two rows could disagree about the same phase. The owner chose one definition that requires both conditions, and a commit.
- Source: [W28 R0 work](../work/2026-11-18-w28-r0-wave-revision-rules/07-schema-version-and-completion-rules.md).

### 2026-11-21 — W29 R0 and W30 R0

- Affected requirement or section: `Terms` — Work store, Repo copy (of work), Ready unit, Claim, Quick item, Project-resource URI, Factory, Front desk, Foreman, Builder, Reviewer, Workflow type, Human channel, Escalation floor, Grant.
- Previous contract: No shared terms existed for Store-backed work records or saved agent orchestration.
- Replacement contract: The glossary defines the work store and factory vocabulary owned by PRD 52 and PRD 53.
- Rationale: The new capability owners need one stable vocabulary across PRDs, plans, and work.
- Source: [W29 R0 plan](../plans/2026-11-21-w29-r0-work-store/00-overview.md) and [W30 R0 plan](../plans/2026-11-21-w30-r0-factory/00-overview.md).

### 2026-11-22 — W31 R0

- Affected requirement or section: `Terms` — Project doctor.
- Previous contract: no shared term for a project-wide check and fix.
- Replacement contract: the glossary defines the project doctor owned by PRD 39.
- Rationale: plans, work, and guides need one name for it.
- Source: [Task ID case and project doctor design](../designs/2026-11-22-task-id-case-and-project-doctor.md) and [W31 R0 plan](../plans/2026-11-22-w31-r0-task-id-case-and-project-doctor/00-overview.md).

### 2026-11-22 — W32 R0

- Affected requirement or section: `Terms` — Project register, Store maintenance, Store write guard.
- Previous contract: no shared terms for these Store parts.
- Replacement contract: the glossary defines them, owned by PRD 38 and PRD 39.
- Rationale: plans, work, and guides need one name for each.
- Source: [Store review and maintenance design](../designs/2026-11-22-store-review-and-maintenance.md) and [W32 R0 plan](../plans/2026-11-22-w32-r0-store-review-and-maintenance/00-overview.md).

### 2026-11-23 — W30 R0 Factory Owner Review

- Affected requirement or section: `Terms` — Grant, Resolved plan, Correction round.
- Previous contract: Grant had no scope. No term named the joined workflow record or the round count.
- Replacement contract: Grant has a scope and an optional expiry. Resolved plan and Correction round are defined. This is new behavior.
- Rationale: the owner approved scoped grants, correction rounds, and the resolved workflow plan on 2026-11-23.
- Source: [Factory design](../designs/2026-11-21-factory.md) and [PRD 53](53-factory-setup-and-orchestration.md).

### 2026-11-27 — W35 R0 P1

- Affected requirement or section: `Terms` — Checkpoint (project), Checkpoint (lifecycle), Direct run, Trigger run, Event (checkpoint).
- Previous contract: "checkpoint" meant only a step of a lifecycle run. No term named the project checkpoint, its two kinds of run, or its events.
- Replacement contract: the glossary defines the two checkpoints and says that each is not the other. It defines the direct run, the trigger run, and the six events. This is new behavior.
- Rationale: two commands end with the word `checkpoint`, so plans, work, and guides need one name for each.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P1](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/01-checkpoint-command.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p1-checkpoint-command).

### 2026-12-08 — W36 R0

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: `Correction round`; twenty new terms from `Evidence event` to `Candidate ledger`.
- Previous contract: A correction round was counted on each assignment. The new terms were not defined.
- Replacement contract: A correction round is counted per correction subject. The new evidence, factory, decision, setup, and upgrade terms are defined with their owning PRDs.
- Rationale: The accepted W36 designs and their PRD owners use these terms.
- Source: The [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#prd-change-obligations).

### 2026-12-08 — W36 R0 Checkout Path Claim Release and Machine Store Scope

- Affected requirement or section: `Terms` — path claim, foreign path claim, claim holder, occupant, path claim release, released checkout, claim generation, reclaim, machine-scoped Store operation.
- Previous contract: Not specified.
- Replacement contract: The nine terms above, as PRD 38, PRD 39, and PRD 25 use them.
- Rationale: The owner-requested MD-10 amendment of W36 R0.
- Source: [Checkout Path Claim Release and Machine Store Scope design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

### 2026-12-14 — Factory Words for People

- Date: 2026-12-14
- Coordinate: Not assigned
- Affected requirement or section: `Terms` — Workflow, Saved workflow, Shared settings, Your setup, Resolved plan, Pattern.
- Previous contract: The glossary defined only the internal names Pattern and Resolved plan. No term named a workflow, the portable definition, or the machine binding in the words that people read.
- Replacement contract: Workflow, Saved workflow, Shared settings, and Your setup are defined with the internal name that each one maps to and with its first-use form. Pattern and Resolved plan are marked as internal names that stay valid in technical requirements and in literal names.
- Rationale: The owner approved the plain Factory words on 2026-12-14. Text for people and technical requirements need one map between the two sets of names.
- Source: [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90 and its history entry of the same date.

## Source Anchors

- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [Proportionate Testing and Human-Centered Validation](50-proportionate-testing-and-human-centered-validation.md)
- [Unassisted Goal Testing](46-naive-end-user-acceptance-testing.md)
- [Performance Evidence Governance](48-performance-evidence-governance.md)
- [Human Experience Standard and Intent](49-human-experience-standard-and-intent.md)

- `docs/prd/45-deferred-obligation-governance.md`
- `docs/prd/46-naive-end-user-acceptance-testing.md`
- `docs/designs/2026-07-27-deferred-obligations-and-anti-orphan-governance.md`
- `docs/designs/2026-07-27-true-naive-end-user-acceptance-testing.md`

- `.make-docs/system/contracts/output-contract.md`
- `README.md`
- `packages/cli/src/types.ts`
- `packages/cli/src/profile.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/catalog.ts`
- `packages/cli/src/planner.ts`
- `packages/cli/src/install.ts`
- `packages/cli/src/skill-catalog.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/package.json`
- `scripts/copy-template-to-cli.mjs`
- `scripts/smoke-pack.mjs`
- `docs/prd/17-system-asset-materialization-and-local-bootstrap.md`
- `docs/prd/21-project-tool-directory-and-resource-tiers.md`
- `docs/prd/25-typescript-runtime-cli-mcp-operation-boundaries.md`
- `docs/prd/38-global-store-and-project-state.md`
- `docs/prd/47-persona-model.md`
- `docs/designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md`
- `docs/plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md`
