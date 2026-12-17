---
title: "39 CLI Command Model and Operation Registry"
kind: "prd"
status: "active"
source:
  type: "design"
  path: "docs/designs/2026-07-01-cli-command-reorganization-and-operation-registry.md"
---

# 39 CLI Command Model and Operation Registry

## Purpose

Accepted result: the owner accepted the implemented W19 R3 Store-state boundary on 2026-09-09. The [closed phase and evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md) record package proof, reviewed live transfer, preservation checks, final fault checks, and installed CLI status. This acceptance does not close unrelated W19 R1 work.

This document defines the current product contract for the CLI command grammar, reusable operation registry, and human/agent rendering boundary. Normative requirements are stated in the sections below; Requirement History is provenance only.
## Scope

This authority owns the CLI command grammar, reusable operation registry, and human/agent rendering boundary. Related PRDs own adjacent capabilities and are linked where a cross-boundary contract is required.
## Component and Capability Map

The requirements below define the owned components, behaviors, boundaries, and evidence expectations for this capability.
## Requirements

The requirements below are the normative authority. Their stable identifiers preserve traceability to the originating [CLI command and operation-registry design](../designs/2026-07-01-cli-command-reorganization-and-operation-registry.md), which is provenance rather than product authority.

### Scope, Boundaries, and Runtime Invariants (R-SCOPE, R-KEEP)

- R-SCOPE-1 (MUST NOT): this authority owns the top-level command structure, bare-command behavior, tool self-management, operation registry and shared core, group projections of registry operations, compatibility handling, and registry cohesion. The operation inventory owns admission and exclusion dispositions; [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) owns static harness adapters; [PRDs 10](10-packaging-validation-and-release-reference.md), [16](16-package-runtime-and-deployment-boundaries.md), and [50](50-proportionate-testing-and-human-centered-validation.md) own direct package, release, and installed-product proof; and [38-global-store-and-project-state.md](38-global-store-and-project-state.md) owns Global Store and project-state schemas. Playbooks and Protocols own no admitted current command, registry, runtime, package, or rendering surface. The frozen P3 legacy set is a staged compatibility exception and does not create a current support claim.
- R-KEEP-1 (MUST): TypeScript is the v2 runtime authority; Rust is not a design target, distribution, or parity requirement. Remote execution through `npx`, `pnpm dlx`, and `bunx` is the primary posture, with an installed binary available where a package manager requires an entry point. The installer-first no-command posture remains valid and is not replaced by a mandatory command router. MCP tools delegate to the same deterministic operation contract as equivalent CLI commands with identical reads, configuration interpretation, provenance, audit, dry-run, and write permissions; native MCP resources use the same resolver as CLI resource list/read where supported. Deterministic logic lives in modular TypeScript operation domains behind thin dispatchers and is testable without CLI or MCP transport. Project `.make-docs/config.yaml` provides declarative project intent and presentation only after canonical routing. It is never routing or machine-permission authority.
- R-KEEP-2 (MUST): lifecycle Store mutations return the `LifecycleStoreMutationReceipt` owned by [PRD 38](38-global-store-and-project-state.md#general-lifecycle-runs-and-evidence-r-ps). CLI JSON and MCP tools serialize the same receipt fields without transport-only additions or renamed fields. Read-only, failed, conflicted, unavailable, and rolled-back lifecycle operations return no success receipt.

### Top-Level Structure (R-TOP)

- R-TOP-1 (MUST): the CLI has eleven top-level groups, one per capability: `setup`, `project`, `resource`, `work`, `backlog`, `lifecycle`, `factory`, `check`, `mcp`, `update`, and `uninstall`. `setup` owns `setup`, `setup system`, `setup reconfigure`, `setup skills`, `setup backup`, `setup store`, and `setup remove`. `project` owns project state, checkouts, Personas, layout, surfaces, path hygiene, Markdown style, document relations, the project list, the doctor, and the project checkpoint. `resource` owns canonical system-resource list, read, and ensure. `work` owns work items, work evidence, and the work queue. `backlog` owns the backlog snapshot, the review cache, and the live review app. `lifecycle` owns lifecycle runs. `factory` owns the factory. `check` owns read-only validators that no other group owns: PRD authority, decomposition output, performance evidence, and Unassisted Goal Testing records. `mcp` owns the MCP server. `update` and `uninstall` own tool and machine-level self-management. `run` is not a root; its former paths are aliases under R-MIG-1. The `decision` group of R-NAME-7 owns decision scopes and the decision log of [PRD 54](54-decision-authority-and-operating-modes.md); it becomes the twelfth top-level group when its operations are admitted, and until then the CLI has the eleven groups above.
- R-TOP-2 (MUST): `setup remove` is the project-removal command; top-level `uninstall` is reserved for machine-level removal.
- R-TOP-3 (MUST): every operation lives in the group of its capability, under R-NAME. Multi-operation families use a subtree under a domain object mapping one-to-one to registry identifiers. Registry metadata explicitly maps an operation to its canonical CLI projection; the only aliases are the migration aliases of R-MIG-1.
- R-TOP-4 (MUST): `--help` or `-h` after a registry command prints that command's help and exits 0. The help has one plain-words summary, the usage line, the arguments and options that the command accepts, and whether the command can write. Help runs no operation, reads no Store, and writes nothing. A read-only command's summary ends with "Changes nothing." Each group's help lists each of its commands on one path line and one summary line, and only a command's own help names its flags. The registry's usage line for a command is its help usage line. The usage line shows an option that the command can run without in square brackets: `--request-json` is in square brackets for `decision scope show` and `decision log list`, and a message that names one of these two commands as a next step gives the command without `--request-json`. It is also in square brackets for `decision scope end` and `decision scope revoke`, which run with `--expected-version`, `--reason`, and `--request-id` alone. `decision scope start`, `decision scope change`, `decision log add`, and `decision overrule` show it as required, because their flags cannot give every needed field. Each option line of the `factory pattern` commands says what the option does. A `--help` or `-h` that is the value of a flag that takes a value is that value, not a request for help. A former path in its R-MIG-1 window prints the new command's help, then the alias notice. Tests run `--help` and `-h` on every registry command and check each command's help options against the options its parser reads.

### Command and Tool Naming (R-NAME)

- R-NAME-1 (MUST): one capability lives in one group. Every command for that capability starts with its group, and no capability spans two groups.
- R-NAME-2 (MUST): a command path is the group, then an object when needed, then the verb, such as `make-docs work evidence record` or `make-docs backlog review open`. In the `check` group the group word is the verb, so a `check` path ends with its object, such as `make-docs check prd`. Words are lower-case, and a multi-word word uses a hyphen.
- R-NAME-3 (MUST): an MCP tool name is the CLI path after `make-docs`, with spaces and hyphens replaced by underscores, such as `work_evidence_record`. No other mapping exists. A hand-defined MCP tool follows the same rule from a CLI path in its group, or from the path it would have.
- R-NAME-4 (MUST): a name has at most 26 characters. When a path would make a longer name, the CLI path gets shorter, so the path and the name still match.
- R-NAME-5 (MUST): one name catalog in code lists every operation and hand-defined tool with its current and new CLI path and MCP name. A test fails when an entry breaks R-NAME-1 to R-NAME-4, when two entries share a name, or when a PRD command list and the registry differ.
- R-NAME-6 (MUST): shipped text names only current catalog names. Shipped text is the template, this repository's installed copy of it, the first-party Skills and their installed copies, the root and package README files, `CONTRIBUTING.md`, `RELEASING.md`, `SECURITY.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `packages/cli/src/store/README.md`, the routers, the guides under `docs/assets/user/` and `docs/assets/maintainer/`, and current PRD text. A test fails when a `make-docs` command in that text is not a catalog, setup, or group path, when a code span starts with a former `run` path, or when an MCP tool name is a former catalog name. It reads commands that start with `make-docs`, `npx` with the package name, or `node <path>/dist/index.js`, with or without environment assignments first. Shipped text keeps a former name only in the table rows right after a `<!-- make-docs:former-names -->` line, or in a Requirement History or Change History section. The test does not read `docs/assets/project/`, the decision register `03-open-questions-and-risk-register.md`, plans, designs, work backlogs, history records, or archives, which keep the names they recorded. The MCP server instructions of [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) R-MCP-INSTR-1 are shipped text too. They live in source and not in a file of the scanned set, so their own test checks them: it fails when the instructions lack the current checkpoint tool, or name a tool that is not a current catalog name or that the connection does not list. The same test fails when the work store line of a router, or the trigger text of the work store reference, lacks the current checkpoint command or names a command that is not a current catalog path. The block that setup writes into a git hook file ([PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-21) is shipped text too. It lives in source, and it lands in the hook files of a person's clone. Its own test fails when the block of a hook lacks the current checkpoint command with the event of that hook. The command of the hook entry of an agent tool ([PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-HARNESS-23) is shipped text too. It lives in source, and it lands in the hook configuration of an agent tool. Its own test fails when the command of an event lacks the current checkpoint command with that event.

- R-NAME-7 (MUST): these command paths and MCP names are current names of the catalog under R-NAME-5. Work evidence: `make-docs work evidence checkpoint <unit>` (`work_evidence_checkpoint`) with `--checkpoint-id`, the status inputs, `--note`, `--resolve <finding-id>`, and `--supersede <finding-id>=<new-finding-id>`; `make-docs work evidence export` (`work_evidence_export`) with `--out <new-file>`; `make-docs work evidence import <file>` (`work_evidence_import`); `make-docs work evidence record` gains `--event-id` (MCP `eventId`); `make-docs work evidence read` gains `--history` and `--before <event-id>` (MCP `history`, `before`). Saved workflows (`factory pattern`): `make-docs factory pattern save --from-workflow <workflow> --name <name>`, `pattern list`, `pattern show <id-or-name>[@<revision>]`, `pattern export <id>@<revision> --out <new-file>`, `pattern import <file> [--name <name>]`, and `pattern remove <id>[@<revision>] [--review <digest>]` (`factory_pattern_save`, `factory_pattern_list`, `factory_pattern_show`, `factory_pattern_export`, `factory_pattern_import`, `factory_pattern_remove`); `make-docs factory workflow save` gains `--pattern <id>@<revision>` with `--review <digest>`, and, for a grant-only save, `--request-id`, the permitted selection of a `final-escalation` grant, and an optional owner answer. Factory assignments: `make-docs factory assignment start` gains `--attempt final-escalation`, `--findings <ids>`, `--reset-subject <subject-id>` (repeatable), and `--request-id`; `make-docs factory assignment save` gains `--findings <ids>` on a move to `needs-correction`, `--continues <subject-id>`, `--subject <subject-id>`, a failure code per finding, and the observed selection. Decisions: `make-docs decision scope start`, `decision scope show [--active] [--for <work>]`, `decision scope change <scope>`, `decision scope end <scope>`, `decision scope revoke <scope>`, `decision log add <scope>`, `decision log list <scope> [--before <entry>]`, and `decision overrule <scope> DL-<n> --pick <text> --reason <text> --effect <effect> [--source <reference>] [--affects <unit> ...] [--documents <path> ...] --expected-version <number> --request-id <id> --request-json <json>` (`decision_scope_start`, `decision_scope_show`, `decision_scope_change`, `decision_scope_end`, `decision_scope_revoke`, `decision_log_add`, `decision_log_list`, `decision_overrule`); every decision write takes `--request-id`, and every write except `scope start` takes the expected scope version. `decision scope start`, `decision scope change`, `decision log add`, and `decision overrule` also need `--request-json`, as R-TOP-4 says: an overrule needs the `actor` and `stopSet` fields, which no flag gives. `decision overrule` accepts one `--source`, saves it as the source of the entry, and a flag wins over the same field in `--request-json`. `decision` is a capability group under R-NAME-1; it owns decision scopes and the decision log only. [PRD 52](52-work-store-and-work-queue.md), [PRD 53](53-factory-setup-and-orchestration.md), and [PRD 54](54-decision-authority-and-operating-modes.md) own the behavior.
### Bare Command (R-BARE)

- R-BARE-1 (MUST): bare `make-docs` with no subcommand is context-aware — with no install detected in the working directory it starts a guided `setup` that asks before writing, and with an install present it shows status and help and does not auto-sync — preserving the installer-first no-command posture without forcing a command-router and without silently re-syncing an existing install.

### Setup Command Contract (R-SETUP)

- R-SETUP-1 (MUST): `make-docs setup` is the state-aware project entry for a new, current, partial, drifted, or recoverable install. Fresh setup selects Designs, Plans, PRD, and Work without a document-type question. Existing partial projects remain partial until a reviewed expansion.
- R-SETUP-2 (MUST): `make-docs setup system` is the direct machine-level harness-support entry. Project setup can invoke the same planner inline when a selected method is missing. It must not implement a second native configuration path.
- R-SETUP-3 (MUST): the project flow orders project state, harness selection, per-harness support, missing machine setup, resource placement, and final review. Project state first includes config-ID candidate discovery and any separately approved checkout-move review/apply under R-CHECKOUT. These precede editable install selections. The machine-before-project apply order still governs later setup subplans; it does not turn a path-only Store move into a machine or project-file write. Harness detection provides a hint and does not limit selection or prove support.
- R-SETUP-4 (MUST): review groups `This computer` and `This project`. Machine writes require their own approval. Each native machine change applies and verifies before project apply. Project apply may proceed after a partial machine result only when a selected MCP method is safely blocked before native mutation and no native operation is pending or unsafe. The affected harness remains pending and receives no active project integration. A pending native operation, unsafe recovery state, failed project prerequisite, or failed project write stops the affected scope.
- R-SETUP-5 (MUST): `setup reconfigure` opens the same state model with existing project intent selected. `setup skills` opens the same Skill planning service. `setup backup` and `setup remove` remain separate lifecycle flows.
- R-SETUP-6 (MUST): repeat setup reads desired machine state, project intent, live harness configuration, Store receipts, and pending operations. It does not repeat a verified change. It reports the exact incomplete or drifted part and resumes only through the owning operation.
- R-SETUP-7 (MUST): resource placement offers installed-provider use, all local resource copies, or selected resource types. The text states that provider reads need no Store permission and that local copies do not grant harness or Store access.
- R-SETUP-8 (MUST): setup exposes only methods declared by the source-owned static adapters in PRD 28. Skipping a method is valid. The result explains which Store-backed agent operations remain unavailable without saying that Store-free resource reads are unavailable.
- R-SETUP-9 (MUST): `setup` and `setup system` accept `--codex-method <none|mcp|command-rules>`, `--claude-code-method <none|mcp|permission-rules>`, and `--github-copilot-method <none|mcp>` as the canonical non-interactive method inputs. A method flag selects its harness. A selected harness with no explicit or valid saved project method fails before writes in non-interactive mode. `--yes` approves an already complete plan. It never supplies a missing choice.
- R-SETUP-10 (MUST): `--dry-run` resolves the same static adapter declarations, native state, receipts, machine intent, project intent, and pending operations as apply. It prints the exact grouped plan and writes nothing. An unavailable method fails with its exact blocker and one useful setup action.
- R-SETUP-11 (MUST): interactive project setup orders project state, harness selection, one method-and-Skills screen for each selected harness, resource placement, grouped review, machine apply and verify, project apply and verify, and one final result. `setup system` starts at the per-harness method screens and performs no project initialization.
- R-SETUP-12 (MUST): production setup reads method support only from the source-owned static adapter declarations. It never loads a provider, model, runtime, scenario, tuple, result record, or support registry to decide method eligibility. Repeat setup reports `current`, `update`, `drifted`, `blocked`, `unsupported`, or `incomplete` and does not issue a generic rerun instruction unless the rerun follows a named changed condition.
- R-SETUP-13 (MUST): `setup`, `setup reconfigure`, and `setup skills` read pending installation state for the current target checkout and any selected moved-source checkout before the first editable install question. A pending operation stops the affected new setup or move flow. Human output names the operation, saved-plan state, last safe stage, and one permitted next action. Non-interactive, JSON, and MCP results carry the same facts. The stopped flow creates no durable change. Short-lived safe-read leases may protect that inspection and must be released.
- R-SETUP-14 (MUST): grouped setup plans machine, project, Skills, and resource placement as independent reviewed subplans. Each subplan has its own state, blocker, changed condition, result, and next action. Machine apply and verify still runs first. A later subplan failure does not roll back, hide, or repeat an earlier verified result.
- R-SETUP-15 (MUST): method state is computed after every prerequisite used by its plan, including resolved package-bin identity. A method cannot appear as available and later block on an already known prerequisite in the same review. Executable failure output keeps a stable code, checked launch and resolved paths, failed rule, and one action that can change the result. It never reduces distinct faults to a reinstall loop.
- R-SETUP-16 (MUST): `setup` and `setup system` accept `--generic-mcp-client <label>` as the canonical non-interactive input for one bounded generic MCP profile. Interactive setup offers `Generic MCP client`. Machine setup records reviewed machine intent and prints the standard client-owned configuration object. Project setup records separate project intent for the same label. Make Docs does not edit unknown client files.
- R-SETUP-17 (MUST): an active agent task that receives `store-not-configured` can show the exact selected-harness or generic-client setup command, continue independent Store-free work, refresh access after setup, and retry only the affected Store-backed operation. `store-unavailable`, `store-unsafe`, and `store-denied` keep the same scoped-stop rule with their own exact action.
- R-SETUP-18 (MUST): Make Docs CLI and Store-access remediation does not require Store, MCP, a harness receipt, Store-backed lifecycle state, or successful setup in the maintainer checkout. Repository authority, direct package commands, temporary homes, and temporary Store roots remain sufficient. A missing Store is evidence, not a remediation blocker.
- R-SETUP-19 (MUST): when the same verified checkout has a completed reviewed removal and verified backup evidence, plain `make-docs setup` presents the new install plan and its router-block effects. It does not require an unexposed `backup-and-reinstall` command, manual Store edits, or quarantine of unrelated router files. Apply creates a new operation only after that plan passes current-state, ownership, path, backup, approval, and stale-state checks.
- R-SETUP-20 (MUST): platform selection and connection-method selection are separate. Setup plans a native MCP entry only for each selected harness whose reviewed method is `mcp`. A fresh Codex-only MCP selection writes only Codex's entry. A Codex-plus-GitHub-Copilot MCP selection writes both entries. Unselected native entries are not removed or changed without their own reviewed lifecycle action. Codex and GitHub Copilot may share `AGENTS.md` and `.agents/` project conventions without sharing one native MCP entry.
- R-SETUP-21 (MUST): the final setup result names project state and every selected harness state separately. A verified project with one safely blocked MCP method is a partial finish, even when that method is the only selected harness. Human and JSON output name that harness as pending, state which other work completed, and give one next action. Neither output calls the pending harness connected. A pending or unsafe native operation cannot be relabeled as manual completion.
- R-SETUP-22 (MUST): after a safe MCP configuration failure, setup offers exact client-owned manual instructions for the affected harness. The result names the target file or app settings route, entry name, server type when used by that client, verified executable command, arguments, environment fields, and any client-specific fields. The pre-apply review redacts the raw connection key. A reviewed one-time manual result may reveal a newly issued key only after it binds a pending connection to current machine and project intent. Durable records keep only its hash. Repeat status never prints the raw key. Setup verifies the effective native entry and current grant before it marks the harness configured. When safe key issue or verification is not possible, output the blocker and one recovery action instead of a nonworking snippet. Manual text does not bypass a client or organization policy block.

- R-SETUP-23 (MUST): `make-docs setup --adopt` opens an explicit separate-checkout review when valid project identity exists but no verified local installation ledger belongs to the target. It preserves that project ID. `--yes` may use valid saved project choices; it cannot fill an absent method or other missing choice. Adoption selects keep for changed valid paths by default. `--conflicts keep|overwrite` states keep or requests overwrite in non-interactive setup. Under `--adopt`, `keep` maps a changed valid path to project-owned only within the row 4 limit of [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2; a path whose earlier records are untrusted is an ownership item. Outside adoption, `keep` carries the path's earlier records (row 5) and does not make it project-owned. `overwrite` maps each admitted changed path to export-and-replace. Both show the exact path map and stop on unsafe, ambiguous, contradictory, or stale evidence. The command registers the distinct checkout only after the reviewed plan verifies.

- R-SETUP-24 (MUST): dry run performs the same conflict review and resolution as apply without writing. With the same inputs and source snapshot it reports the same ready or blocked result, affected paths, and safe next action. It cannot call unresolved `skip-conflict` actions a complete plan.
- R-SETUP-25 (MUST): plain setup detects a valid project ID with no installed record in the current Store and no local legacy installation manifest before machine or project mutation. Interactive setup requires a choice among adopt, normal setup, and cancel, then shows the selected plan. Non-interactive `setup --yes` returns blocked with `make-docs setup --adopt --yes` in `nextAction`. Dry run keeps this choice or blocked outcome and writes nothing. Only an explicit adopt choice or flag enters adoption mode. A local legacy manifest keeps its existing reviewed migration route.

- R-SETUP-26 (MUST): `setup system` and project `setup` accept `--replace-mcp-entry <harness>`, repeatable, as the only input that authorizes a replace of a protected or untrusted native MCP entry of that harness in this run; an untrusted entry also needs `--rotate-mcp`. Interactive setup asks once for that line instead. The MCP `setup_plan` input is `replaceMcpEntry`. `--yes`, `--conflicts`, `--adopt`, and a method flag never stand in for it. When an existing input already carries exactly this per-harness meaning, the catalog keeps that input and adds no duplicate ([PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-28).
- R-SETUP-27 (MUST): `setup`, `setup reconfigure`, and `setup --adopt` accept `--conflict-resolution <path>=<keep|overwrite>`, repeatable, as the explicit non-interactive disposition of one ownership item ([PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-34). The path is project-relative and is compared after the existing path normalization. A per-path disposition wins over the batch `--conflicts` policy for that path. Two different dispositions for one path refuse before any write as a usage error. `--yes` is approval only. No MCP apply tool takes this input; `setup_plan` returns the exact argument list.
- R-SETUP-28 (MUST): `setup reconfigure --yes` uses a harness's one recorded method when the project and machine records agree or only one is recorded, and still refuses when no method is recorded and no method flag is given, or when the records differ ([PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-32). The recovery command of a guarded refusal still passes every method flag.

### Setup Coordination and Scoped Stops (R-SETUP-COMP)

- R-SETUP-COMP-1 (MUST): setup is a guided coordinator over registered shared operations. It holds a short-lived review plan in memory, then records only approved operation intent, progress, results, and recovery facts through the owning journals. It creates no separate durable setup session authority.
- R-SETUP-COMP-2 (MUST): machine, project, Skill, and resource subplans keep separate approval, dependency, status, blocker, result, and next-action fields. Independent approved subplans can proceed. Dependent subplans wait for the named verified result.
- R-SETUP-COMP-3 (MUST): status is read-only. Repair, resume, and rollback are explicit reviewed operations. No setup, status, update, stop, or recovery route can add an unreviewed selection, method, permission, capability, or ownership claim.
- R-SETUP-COMP-4 (MUST): direct machine setup and repair remain callable without the Store or MCP path they create or repair. A Store access error stops only the affected operation and preserves the current task and all independent Store-free operations.

### Tool Self-Management (R-SELF)

- R-SELF-1 (MUST): `uninstall` removes the installed CLI when one is present and preserves the global Store by default. Store removal requires the separate explicit `--remove-store` choice, reviewed scope, and the safeguards in [PRD 38 R-LIFE-1](38-global-store-and-project-state.md#backup-uninstall-and-upgrade-r-life). `--yes` alone never authorizes Store removal. A remote-execution user with no global install receives a clear no-binary result; the same separate Store choice applies. Removal requires confirmation unless already authorized through explicit flags. Project removal remains only `setup remove`; tool uninstall must not remove repository content.
- R-SELF-2 (MUST): `update` updates the whole computer under [R-UPDATE](#whole-computer-update-r-update): every copy of the tool that it can prove, the Store format, and every safe project. A package runner such as `npx` runs the same flow, and it updates the installed copies too. With no installed copy, it says so, installs none, and continues with the Store and the projects. `update` stays a delegating command: the install manager that owns a copy changes it.
- R-SELF-3 (MUST NOT): neither command may guess and then execute a destructive global change; when the install method or intent is ambiguous it prints the exact command and the affected store path rather than acting. For `update`, a copy is not a guess when its path, owner, and new version are on the approved screen.

### Whole-Computer Update (R-UPDATE)

These requirements define `make-docs update` from version 2.2.2. They are target requirements. [PRD 07](07-cli-command-surface-and-lifecycle.md) owns the screens, [PRD 38](38-global-store-and-project-state.md) the Store, [PRD 18](18-compatibility-classification-and-migration-safety.md) the project classes, and [PRD 05](05-installation-profile-and-manifest-lifecycle.md) the file changes. The cases are in the [W38 R0 backlog](../work/2026-12-15-w38-r0-one-command-update/00-index.md#acceptance-cases).

- R-UPDATE-1 (MUST): one command upgrades one computer. The command for the first time is `npx -y "@brucewaynedecoy/make-docs@latest" update`, because an older installed version cannot do this work. From version 2.2.2 on, the command is `make-docs update`. The order is: read everything, stop when the Store must change and cannot change now, show one screen and ask one question, update the copies of the tool, change the Store, update the projects, show the result.
- R-UPDATE-2 (MUST): before the person answers Yes, the run changes no copy of the tool, no Store row or Store file, no project file, and no agent file. It starts no copy of the tool that it found. The version on the screen comes from the files of the copy, and the code of the plan has no way to start a copy. The run asks at most one question. It asks none when nothing is left to do, when only projects that need the person are left, or when it must stop. It never asks about a finished project. No, Ctrl+C, and a closed input change nothing.
- R-UPDATE-3 (MUST): the command reads the real state on each run and does only what is left. It saves no update session. It works from every starting point of the [W38 R0 backlog](../work/2026-12-15-w38-r0-one-command-update/00-index.md#acceptance-cases), also after it stopped at any step. A repeat after a complete run asks nothing and changes nothing. A newest tool never ends the run early when the Store or a project is left.
- R-UPDATE-4 (MUST): when npm has a newer stable version, the running version starts that exact version from npm's temporary folder before the question, and the newest code does all steps. This handover happens one time in a run and never goes to a lower version. With no answer from npm, the command says so and continues with its own version. The version on the screen is the version that it installs. After the question, nothing reads `latest` again.
- R-UPDATE-5 (MUST): the command looks for copies in PATH, nvm versions, both Homebrew folders, `/usr/local`, pnpm, Bun, Volta, fnm, asdf, mise, and the launch path of each Make Docs agent entry. On Windows it looks in the npm global folder and nvm-windows. It lists each physical copy one time. A runner cache is never a copy. It runs no file only because it found the file, and it reads no key from an agent entry. The fixed folders come from one list that a test can replace.
- R-UPDATE-6 (MUST): the command updates each npm copy with the npm of that copy, in the folder of that copy, to the exact version, one copy at a time. A copy is done only when its command file is there and leads to the program of this copy, and that program runs and prints the new version. After the Yes, each copy that counts as done or as work must print the version of its files. When the two disagree, npm does not run for that copy, it is named with its repair command, and R-UPDATE-7 protects the Store. An old copy that gives no version, with no open record, is updated. A copy with the right version and no command file is work: npm makes the file again. When the command file starts another program, the command only names the copy. A repair command never names a version below the version that the copy prints or that a stopped update wanted. pnpm and Bun copies use their manager when it can install the exact version. The command only names a source link, a folder that needs admin rights, a copy under a Node version below 24, a project dependency, and each copy that it cannot prove, and it gives the exact command or step for it. It never replaces a newer copy. A locked file on Windows gives "close your agent apps, then run again".
- R-UPDATE-7 (MUST): the Store does not change while one of these copies would stay too old to open it: the first copy on PATH, a copy that an agent entry uses, or a copy that the plan should update. When such a copy cannot be updated, the command stops before the question and prints the exact command for it. When the update of such a copy fails after the Yes, the Store and the projects stay as they are. When the Store needs no change, a failed copy is named and the projects continue.
- R-UPDATE-8 (MUST): each project is in exactly one of these groups.

| Found | Result |
| --- | --- |
| In the Store, folder here, and safe ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-16) | Updated |
| The new files are already there, for example after `git pull` | Only the record of this computer is updated, as a named group that the person approves path by path |
| Older Make Docs text with a newer record | A named group with every path and the new text, under [PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-17 |
| Already done | Listed as done |
| Other uncommitted work | Updated. The screen says that the work stays |
| An unfinished merge, or a managed file in conflict | Needs the person |
| A Git folder that Git cannot read, or a split Git index | Needs the person, with the Git step that repairs it. A folder with no Git is no problem |
| The known remote branch changed the same managed files | Needs the person: "Run `git pull`, then run update again" |
| Behind its remote, and the managed files did not change there | Updated when it is safe. The plan and the result show the last known count and say that local Git data may be stale. Before any commit step, the terminal steps and the agent prompt say to fetch, then check for divergence and for paths that overlap local work, and to stop when a check fails. Only the person can fast-forward, and only to the checked commit. After that, the planned files are checked again. The agent asks before it fetches and never merges or pulls. `update` itself runs none of these steps (R-UPDATE-11) |
| Several branches | Updated on the branch that is open now. The screen names that branch |
| Nested project with its own ID | Its own row |
| Linked Git worktree | Its files are never written. Not in the Store: one line with the count. In the Store with the new files: the same record update as after a pull. Else: "merge the updated branch, then run update again" |
| An agent works in it now | Skipped, when the Store needs no change |
| Edited block, unverified record, foreign path claim, no evidence, unfinished operation, a recorded file that is missing, or a Skill link or copy that is not the recorded one | Needs the person |
| A file that the update would change has a second name (a hard link) | Needs the person, with the steps that make it a file with one name |
| Folder gone | One line with the count |
| Drive not connected | Its own line |
| On disk, not in the Store | Not searched. The current folder or `--target` is checked, and the end screen says how to add other folders |

- R-UPDATE-9 (MUST): the command reads the Git state of a project from what the clone already knows. It uses no network for Git and never says that a project is up to date with its remote. Every count of commits says "last known". Git reads a private copy of the index ([PRD 38](38-global-store-and-project-state.md) R-LIFE-9). Trace outputs, optional locks, the network, and each program that the settings of a repository can name are off. Git changes a split index when it only reads it, so Make Docs does not read such a repository. The text of a Git error can hold private values, so it is never shown.
- R-UPDATE-10 (MUST): one project that fails does not stop the others. Each project is planned again right before its write. A project that changed after the screen is skipped and listed, with no second question. A lost Store or a failed Store change stops everything after it. The result says what is done, what failed, and what did not run.
- R-UPDATE-11 (MUST NOT): `update` never commits, pushes, pulls, fetches, or changes a branch. It never deletes a checkout record, removes a copy of the tool, changes PATH, or stops a process. It never changes agent settings, MCP entries, keys, hooks, project config, or agent tool choices. The one exception is the approved repair of a missing launch path in the Codex command rules that Make Docs owns ([PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-HARNESS-24). This repair comes after the projects. It does not run when the person stopped the run or the Store is not ready. A repair that fails, does not run, or cannot be confirmed gives exit code 1. `update` does not update Skill files. It counts the projects with older Skill files and names `make-docs setup skills`. A Skill file is older only when that is proven: Make Docs ships the Skill, the record is trusted, the bytes still match the record, and this version ships other bytes for the same path. A changed file, a Skill of another Skill manifest, a linked worktree, and a project that needs the person or is in use are not counted. The count never moves a project to another group.
- R-UPDATE-12 (MUST): only a person in a terminal can approve. `--yes` stays accepted and does not approve this upgrade. With no terminal, with `--json`, or in a known agent context, the command gives the plan only. No access rule, MCP tool, or alias can run `update`, also with `--dry-run`. The guides say openly that a terminal alone cannot prove that a person typed the answer.
- R-UPDATE-13 (MUST): each printed command has the form that the person uses. A person with no installed copy on PATH gets `npx -y "@brucewaynedecoy/make-docs@latest" ...`. A setup step is different, because setup from npx saves a temporary path in the agent entry. For a setup step, such a person first gets `npm install --global "@brucewaynedecoy/make-docs@latest"`, and then the `make-docs setup ...` command. The `setup store` commands save no path, so they keep the npx form. R-RENDER-6 owns the folder text.
- R-UPDATE-14 (MUST): `update` accepts `--dry-run` and `--json` as new options. `--dry-run` shows the whole plan and every next step, and changes nothing. [PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-45 owns the result and the exit codes.
- R-UPDATE-15 (MUST): the project list comes from the bound checkouts of the Store and the current folder. The command never searches a disk.
- R-UPDATE-16 (MUST): when a person runs bare `make-docs` in a terminal, the command asks npm at most once in 24 hours for the newest stable version. When it is newer, one line after the normal output names the version and the update command. The request names only the package, so it holds no project data. The check never runs in an agent, MCP, script, or CI run, or with no terminal. The environment value `MAKE_DOCS_UPDATE_CHECK=off` turns it off. The check waits at most one second, and a failure shows nothing and changes no exit code. A later run in the same 24 hours shows the line again from the saved version and asks nobody. Bare `make-docs` with any option does not check. [PRD 38](38-global-store-and-project-state.md) R-LIFE-13 owns the saved time and version.
- R-UPDATE-17 (MUST): an old `make-docs update` that can still run installs the new tool. The next Make Docs message then says to run `make-docs update` one more time. Make Docs does not claim that it can repair an older version.
- R-UPDATE-19 (MUST NOT): `update` never writes, replaces, or removes a file with more than one hard link, because the text under the other name would change too. In a project, such a file sends the project to the person. A Store file with a second name stops the run before the question. The command checks this in the plan and again right before the write. A package manager replaces the files of a copy of the tool itself, so this rule does not cover them.
- R-UPDATE-20 (MUST): after the Yes, the Store must be the Store of the screen: the same database file and the same schema version. The command checks this before the first change, before each package manager, before the change of the Store, and before each project. A Store that is gone, another Store, a new Store, or another schema version stops the run, and no later step starts.
- R-UPDATE-18 (MUST): the proof is cases A1 to A72 of the [W38 R0 backlog](../work/2026-12-15-w38-r0-one-command-update/00-index.md#acceptance-cases), with the real published packages and the fleet of [PRD 10](10-packaging-validation-and-release-reference.md) R-FLEET-1. A case counts the commands and the questions in a real terminal.

### The Operation Registry and Shared Core (R-REG, R-CORE, R-SURF)

- R-REG-1 (MUST): a single operation registry is the source of truth for the admitted identifier inventory and each identifier's active or pending state. Identifiers follow a `domain.verb` or `domain.object.verb` convention, lowercase, dot-separated, with hyphenated multiword segments, and remain stable while admitted. A retired identifier is recorded in compatibility provenance and is never reassigned.
- R-REG-2 (MUST): canonical CLI projections and the MCP tool list derive from the registry and are conformance-checked in both directions. Native MCP resource discovery/read additionally derive from the same resource inventory and resolver as the `resource` CLI projection where the SDK supports them.
- R-REG-3 (MUST): a pending entry records `pendingLineage`, keeps its canonical CLI and MCP projections, and returns a typed pending result. It must not claim that its handler exists. Only an active entry has an executable handler.
- R-REG-4 (MUST): every entry declares the Store, project, and host-config access metadata owned by PRD 25. Registry and adapter validation reject missing access data, a host-config read class, or a surface that grants more access than its admitted operation set.
- R-REG-5 (MUST): every MCP-ready operation definition declares explicit `mcp.profiles` with one or more known intent profiles. The derived MCP descriptor carries that assignment. Hand-defined MCP tool descriptors carry the same metadata. Profile membership is not inferred from an operation name, tool name, URI, or access class. A newly ready operation cannot enter the MCP catalog without a profile assignment.
- R-REG-6 (MUST): the `all` MCP profile is the exact deduplicated union of the intent profiles. A registry-derived tool assigned to several profiles retains one stable operation ID, name, schema, description, access fact, handler, and write policy. A hand-defined tool assigned to several profiles retains one stable name, schema, description, access fact, handler, and write policy. Filtering a profile does not modify registry admission or the shared operation core. `defaultExposure` metadata may advise a host to defer loading but is not authorization or a protocol promise.
- R-REG-7 (MUST): optional `storeAdmission` metadata permits only `required` or `optional` and defaults to `required`. Registry validation permits `optional` only for `mutates: read` with `access.store: read`. It defers outer admission under PRD 25 and grants no Store permission. A nested Store call retains its active-key, current-grant, and Store gates.
- R-REG-8 (MUST): an MCP App operation declares both a versioned `mcp.uiResourceUri` under `ui://` and `mcpResultSchema`, or neither. Registry validation rejects an incomplete pair or an unversioned UI URI. The MCP adapter validates the result with the registered schema and preserves its `content`, `structuredContent`, and `_meta` fields. It does not narrate the full client payload as generic JSON text. UI metadata changes no access fact, profile membership, handler, or write policy.
- R-REG-9 (MUST): registry metadata remains the only operation access declaration. Adapters may narrow exposure but cannot grant access.
- R-CORE-1 (MUST): deterministic logic lives in a shared operation core of modular, per-operation modules grouped by domain — never a monolith, because a single shared library does not mean a single shared file. Every active operation is a stable identifier, a typed input, a typed output, a mutation classification, and a handler that takes the input and an execution context. Surfaces adapt argv or MCP arguments into that input and adapt the output back. They contain no operation logic. Handlers return structured data and perform effects only through the injected context, which enforces dry-run, write permission, and approval uniformly across surfaces. Presentation belongs to the surface.
- R-CORE-2 (MUST): dependencies are one-way — surfaces depend on the core, the core never depends on a surface, and no surface imports another surface.
- R-CORE-3 (MUST): the shared core validates a current MCP connection key or explicit direct or native route, then checks current grants, target, operation access, write intent, and approvals before Store entry. Adapter code carries context but does not decide grants.
- R-SURF-1 (MUST): registry operations project to their canonical CLI group under R-TOP-1 and to MCP tools; read-only resource list/read also project to native MCP resources where supported. `mcp`, `update`, and `uninstall` are CLI lifecycle commands, not registry operations. `setup` is a CLI lifecycle command, except the `setup store check` and `setup store clean` registry operations of R-STORE-CMD-1. Optional skills or plugins call the same public operation contract and do not become registry surfaces.
- R-SURF-2 (MUST): the W19 R1 P3 inventory plus `performance.evidence.validate` contains 25 stable nonlegacy identifiers. All 25 are active. Later owner-admitted project-state, path-hygiene, Persona, and layout operations extend the overall registry without changing or reassigning this cohort.
- R-SURF-3 (MUST): delivery history remains explicit. W19 R1 P4 activated `project.surface.ensure`; W19 R1 P6 activated the lifecycle identifiers; W19 R1 P7 activated the UAT identifiers; and W19 R2 P4 activated `performance.evidence.validate` after the decision-only authority commit and separate implementation authority. No identifier in this cohort remains pending.
- R-SURF-4 (MUST): `work.backlog-cache.lookup` and `work.backlog-cache.write` remain separate active operations. Lookup declares Store-read and project-read access. Write declares Store-write and project-read access and requires explicit write intent. Both declare host-configuration-none access, use the shared operation core, and derive their CLI and MCP surfaces from the registry. Their registry IDs and CLI and MCP projections stay stable.

- Existing Playbook and Protocol registry entries, implementations, CLI surfaces, and MCP surfaces form a frozen compatibility baseline outside the 25 admitted nonlegacy identifiers. P3 preserves that baseline unchanged and adds no legacy behavior or support claim. P5 is the quiescence stop barrier. P8 owns the fresh trace, backup, and removal.

### Registry Evolution and Resource Operations (R-REG-EVOLVE)

- R-REG-EVOLVE-1 (MUST): registry membership can expand, contract, or consolidate through approved product authority and the normal implementation and compatibility gates. Stable admitted identifiers are never reassigned. Generic MCP admission remains per profile, method, and operation and is not a fixed feature list.
- R-REG-EVOLVE-2 (MUST): `resource.list` and `resource.read` are Store-free operations. The one exception is a `make-docs://project/<project>/` read under [PRD 52](52-work-store-and-work-queue.md) R-WORK-URI-5, which opens its own read-only Store session. An agent's project URI read uses the harness grant of the folder where the agent works, never the grant of the project that the URI names: a Store read grant there allows every project URI. When that folder is not a Make Docs project, the read is refused as `store-not-configured`, and the refusal says so without telling the person to set that folder up. The direct CLI route needs no grant. `resource.ensure` changes one named resource and cannot broaden saved selection. Any future refresh or remove operation must use the same resolver and minimum last-applied ownership contract before admission.
- R-REG-EVOLVE-3 (MUST): an MCP tool, CLI command, or native MCP resource cannot create an operation by existing alone. Registry admission, access metadata, shared-core behavior, surface parity, and package proof are all required.

### Registry Group Surface (R-RUN)

- R-RUN-1 (MUST): `run` is not a top-level group. The registry group surface is the `work`, `backlog`, `lifecycle`, `factory`, and `check` groups, and it exposes only registry operations. Each former `run` path is a hidden migration alias under R-MIG-1. It contains active `check` commands for `prd`, `decomposition`, `performance-evidence`, `uat scenario`, `uat persona`, `uat target`, `uat evidence`, `uat finding`, and `uat result`, active `work` commands for `item resolve`, `evidence record`, `evidence checkpoint`, `evidence read`, `evidence export`, `evidence import`, `status`, `sync`, `next`, `claim`, `release`, `report`, `close`, `export`, and `add`, active `backlog` commands for `snapshot`, `cache lookup`, `cache write`, `review open`, and `review refresh`, active `lifecycle` commands for `start`, `show`, `list`, `checkpoint`, `pause`, `resume`, `attach-evidence`, `complete`, `fail`, and `abandon`, and active `factory` commands for `status`, `tools save`, `workflow save`, `workflow show`, `workflow list`, `proof save`, `assignment start`, `assignment save`, `assignment list`, `restore`, `tools list`, `file-backup save`, `grant-use record`, `pattern save`, `pattern list`, `pattern show`, `pattern export`, `pattern import`, `pattern remove`, and `workflow clean`.
- R-RUN-2 (MUST NOT): wave-status, work-phase-state, phase-plan, phase-gate decision, scope-guard, closeout judgment, generation judgment, and other derivation-heavy workflow policy are not registry operations or group commands. The deterministic readiness, claim, report, close, and sync rules of [PRD 52](52-work-store-and-work-queue.md) are not workflow policy in this sense and are admitted operations.
- R-RUN-3 (MUST): lifecycle adapters preserve the PRD 38 transition matrix without transport-specific changes. `show` and `list` read every status. `checkpoint` accepts `active` and `paused`. `attach-evidence` accepts every status but cannot change status or reopen a terminal run. `pause` accepts `active`; `resume` accepts `paused`; `complete` accepts `active`; and `fail` and `abandon` accept `active` or `paused`. Terminal runs reject checkpoints and later status transitions. CLI and MCP adapters return the same typed invalid-transition outcome for the same input.
- R-RUN-4 (MUST): the work queue operations use identifiers `work.queue.status`, `work.queue.sync`, `work.queue.next`, `work.queue.claim`, `work.queue.release`, `work.queue.report`, `work.queue.close`, `work.queue.export`, and `work.queue.add`, with CLI paths `make-docs work <verb>` and MCP names `work_<verb>`. The factory operations use identifiers under `factory.*`, with CLI paths `make-docs factory <noun> <verb>` or `make-docs factory <verb>`, and MCP names that join the same words with underscores, for example `factory_workflow_save`. Exact flags follow [PRD 52](52-work-store-and-work-queue.md) and [PRD 53](53-factory-setup-and-orchestration.md). Writes use the shared write permission, `expectedVersion`, and typed Store results.
- The work domain contains one identity resolver, one evidence record-and-read pair keyed to the global-store Project State model, the backlog snapshot and cache operations, and the work queue operations owned by [PRD 52](52-work-store-and-work-queue.md). The factory domain contains only the check-and-save operations owned by [PRD 53](53-factory-setup-and-orchestration.md). No `factory` command launches, schedules, or messages an agent or tool. The PRD domain remains bounded to the read-only active-authority validator unless the owning PRDs are updated.
- The performance domain remains bounded to the active read-only evidence validator admitted by R-PERF-VALIDATE. It adds no benchmark runner, write operation, retry service, or product-decision command.

- `make-docs resource list [--type <contract|prompt|reference|template>] [--prefix <path>] [--origin <effective|local|installed>] [--format table|json]` is deterministic and URI-sorted. `make-docs resource read <make-docs://system/...> [--origin <effective|local|installed>] [--format raw|json]` emits only bytes in raw mode and the versioned metadata/content envelope in JSON mode. Both are read-only and have `store: none`; they do not open a Store session for a system resource. Both give the copy that ships with the installed version, as [PRD 07](07-cli-command-surface-and-lifecycle.md) System Resource Discovery states, and their help says so. `make-docs resource read make-docs://project/<project>/...` prints a project's quick items or backlog from the work store in raw mode, in its own read-only Store session. `make-docs resource ensure <make-docs://system/...>` is a reviewed mutation for exactly one selected local projection. All three operations use one resolver and project to MCP tools. Only list and read also back native MCP resources.
- `make-docs project surface ensure <archive|artifacts|assets>` is the canonical pending projection of `project.surface.ensure`. P4 activates the handler that creates only the selected on-demand directory and configured harness routers through a reviewed plan.

### PRD Authority Validator (R-PRD-AUTH)

- R-PRD-AUTH-1 (MUST): `prd.authority.validate` is a read-only registry operation exposed as `make-docs check prd --target-root <project>` and the derived MCP tool `check_prd`. It scans active PRD Markdown plus authority-bearing links and frontmatter fields in selected working Markdown documentation under R-PRD-AUTH-8 before downstream work consumes the PRD set. It selects source paths before opening files, then reads a bounded header before any eligible body. Store access is not required to select sources or complete this validation.
- R-PRD-AUTH-2 (MUST): active filenames and first-H1 subjects reject the case-insensitive stems `revise`, `revision`, `add`, `addition`, `enhance`, `enhancement`, `remove`, `removal`, `deprecate`, `deprecation`, `reconcile`, and `reconciliation`. Product subjects such as Update Delivery, Replacement Policy, and Migration Safety remain valid. Frontmatter and PRD-index editorial kinds reject those twelve stems plus `update`, `replace`, `replacement`, `migrate`, and `migration`.
- R-PRD-AUTH-3 (MUST): diagnostics have stable meanings:

  | Code | Failure |
  | --- | --- |
  | `PRD-AUTH-001` | Numbered active filename begins with a prohibited editorial stem. |
  | `PRD-AUTH-002` | First H1 subject begins with a prohibited editorial stem after an optional PRD number. |
  | `PRD-AUTH-003` | Active frontmatter or the PRD index's `Kind`, `Document Kind`, or `Type` cell uses a prohibited editorial kind. |
  | `PRD-AUTH-004` | Active PRD uses a retired editorial heading: `Change Type`, `Capability Addition or Enhancement`, `Affected Baseline Docs`, `Baseline Being Revised or Removed`, or `Required Baseline Annotations`. |
  | `PRD-AUTH-005` | A live authority-bearing Markdown link or Markdown frontmatter authority field treats an action-prefixed PRD as current authority. |
  | `PRD-AUTH-006` | An active product PRD uses top-level `coordinate` frontmatter as document identity. |
  | `PRD-AUTH-007` | Requested target root is missing, unreadable, or not a directory. |
  | `PRD-AUTH-008` | `docs/` or `docs/prd/` is a symlink, escapes the target project, or is otherwise unsafe. |
  | `PRD-AUTH-009` | A declared custom Markdown source is missing, is not an exact `.md` file under `docs/`, uses a glob or directory, or is unsafe or symlinked. |
  | `PRD-AUTH-010` | A selected source has present but malformed, over-limit, or role-inconsistent frontmatter, so a required check cannot be trusted. An absent header on an older selected document is not this failure. |

- R-PRD-AUTH-4 (MUST): Markdown authority enforcement applies to the PRD index `Document Map` and sections named `Source PRD Docs`, `Source PRDs`, `Source PRD Documents`, `PRD Authority`, `Product Authority`, `Current PRD Authority`, `Authoritative PRDs`, `Authoritative PRD Docs`, `Source Authority`, `Authority Sources`, or `Active Authority Baseline`. `Requirement History`, `Provenance`, `Lineage`, `Source Anchors`, `Design Provenance`, `Migration Provenance`, `Migration History`, `Historical Provenance`, and `Archive Provenance` are provenance contexts, not current authority.
- R-PRD-AUTH-5 (MUST): the validator does not select standalone JSON, JSONL, YAML, or YML files by extension or by apparent field name. Make Docs currently defines no standalone structured file as a current PRD authority source, so the eligible standalone structured set is empty. In live Markdown frontmatter, after camel/snake/hyphen normalization, the controlled authority fields remain `source(s)`, `sourcePath(s)`, `sourcePrd(s)`, `sourcePrdPath(s)`, `sourcePrdDoc(s)`, `authority/authorities`, `authorityPath(s)`, `authorityPrd(s)`, `prd(s)`, `prdPath(s)`, and `prdDoc(s)`, including nested `path(s)` under source, authority, or PRD containers. Standardized provenance containers matching R-PRD-AUTH-4 are exempt. Provenance never exempts an invalid active filename, H1, kind, retired heading, or document-level coordinate. A future standalone structured source requires a product requirement that names its bounded path or path family, schema, current-authority field, and provenance rule before a selector is added.
- R-PRD-AUTH-6 (MUST): invalid or unsafe roots fail closed before scanning. Interactive TTY output presents a human summary plus all diagnostics and remediations; `--json` and non-TTY output emit the complete structured report. Failed reports exit nonzero after printing the full result; passed reports exit zero.
- R-PRD-AUTH-7 (MUST): tests prove surgical in-place PRD updates, standardized Requirement History, and genuinely new capability PRDs pass; action filenames/H1s/kinds, retired headings, current-authority Markdown links and frontmatter fields to retired records, document-level coordinates, invalid roots, and internal or escaping scan-root symlinks fail. Fixtures prove that unrelated standalone structured evidence is not opened, even when it contains authority-like field names. R-PRD-AUTH-8 fixtures prove source-path selection, bounded header reads, frontmatter role checks, the older-document fallback, safe custom path declarations, and no file read or directory entry into stored copies under a standard plan or work package, regardless of the storage directory name. A copied `kind` and `status` header outside the source set must not grant authority. Standard working paths and an explicitly declared custom path must still receive `PRD-AUTH-005`. Positive fixtures cover legitimate leading product nouns such as Update, Replacement, and Migration. The report keeps `structuredFilesScanned`; it is zero while no standalone structured source is defined.
- R-PRD-AUTH-8 (MUST): select working Markdown by source role before content reads. A working document is the project document at a canonical Make Docs working path or at an exact custom path declared as a current validation source. A stored copy is not a working document, even when it retains the same frontmatter. `status: completed` alone does not remove a work record from the working set. PRDs own product requirements; other selected documents are checked only for claims about current PRD authority.
  - Default paths are direct numbered Markdown files in `docs/prd/`, dated design Markdown directly in `docs/designs/`, plan overview and phase Markdown directly in each dated W/R plan directory, and work index and phase Markdown directly in each dated W/R work directory. Use the shapes in the output contract. Do not recurse into other files under a plan or work package.
  - The optional `.make-docs/config.yaml` field `prd_authority.markdown_sources` adds exact project-relative `.md` paths under `docs/`. It accepts no directories or glob patterns. An absent field adds no custom source. An invalid, escaping, missing, or symlinked declared path reports `PRD-AUTH-009`. The validator does not modify project config.
  - After path selection, read a bounded YAML header before any body read. `kind` and `status` check the selected document's role where the owning contract gives them meaning. They do not alone grant or remove source status. A selected older document without frontmatter remains eligible. A present malformed, over-limit, or role-inconsistent header reports `PRD-AUTH-010`; it cannot silently remove a source or yield a passing report when a required check is incomplete.
  - Read bodies only for selected documents that can carry the relevant check. Derive the source set from repository paths and project config, not Store state. Keep root and symlink safety, authority/provenance meanings, and CLI/MCP results. `markdownFilesScanned` counts documents whose bodies receive the Markdown authority check. The report makes its selected-source coverage clear.

### Performance Evidence Validation Twin (R-PERF-VALIDATE)

- R-PERF-VALIDATE-1 (MUST): `performance.evidence.validate` is an active read-only registry operation. Its canonical projections are `make-docs check performance-evidence --target-root <project>` and the derived MCP tool `check_performance_evidence`. W19 R2 P4 activated the handler after decision-only authority commit `4b8b5956` and separate implementation authority.
- R-PERF-VALIDATE-2 (MUST): one TypeScript core inventories candidate performance language and validates only the structural and traceability facts admitted by [PRD 48](48-performance-evidence-governance.md). Missing, unreadable, unsafe, or escaping target roots fail closed. Human CLI and MCP output preserve the same complete structured result and stable diagnostics.
- R-PERF-VALIDATE-3 (MUST): the canonical Performance Evidence Governance contract carries an agentic validation method for projects where the CLI is absent or unavailable. The agent reads repository authority, reports exact evidence, observations, conclusions, limits, and next actions, and never claims that the deterministic operation ran.
- R-PERF-VALIDATE-4 (MUST): one stable rule catalog records for each rule a stable ID, fact-or-decision class, deterministic support state, agent instruction location, judgment requirement, diagnostic code, focused fixtures or tests, and parity mapping or an explicit one-sided reason.
- R-PERF-VALIDATE-5 (MUST): accepted validation evidence may record exactly one proof state: `validator-passed`, `agent-reviewed`, or `combined`. A failed, blocked, or refused deterministic result records its typed validation status and no favorable proof state. `combined` requires a passed deterministic result and a completed agent review, and it preserves both records separately. No state proves a performance outcome, certifies the other method, authorizes a run or retry, closes a finding or obligation, approves a waiver, or promotes supported scope.
- R-PERF-VALIDATE-6 (MUST NOT): either method runs a benchmark, writes or repairs project files, selects a target or remediation, makes product judgments, replenishes a budget, loops on results, or substitutes for Automated Implementation Testing, Guided Progress Review, Unassisted Goal Testing, Human Experience Review, installed-product proof, release proof, or support authority.
- R-PERF-VALIDATE-7 (MUST): repository records remain authoritative. The operation and agent method may report missing, invalid, expired, non-comparable, adjacent-mode, or unsupported evidence, but neither changes repository meaning or creates hidden state.

### Command Compatibility and Upgrade Safety (R-MIG)

- R-MIG-1 (MUST): when a command or MCP tool is renamed, its old name stays a hidden alias for two minor releases. The alias runs the same operation, prints one line that names the new command, and adds `renamedTo` to JSON results. For one more minor release, the old name returns a typed `command-renamed` result that names the new one. Then it is removed. Any other noncurrent spelling fails with guidance naming the accepted command.
- R-MIG-2 (MUST): `update`, `setup`, and `setup reconfigure` detect a pre-v2 configuration by its fingerprints and, when found, present a warning that itemizes the changes that could break on upgrade, followed by a choice between backing up and installing the latest version, which is recommended, and cancelling. `setup` and `setup reconfigure` ask that choice. `update` does not ask it, because it has one question: it lists such a project as one that needs the person, with `make-docs setup` as the next step, and it changes nothing there.
- R-MIG-3 (MUST): every admitted registry operation has one unique MCP tool name, derived from its CLI path under R-NAME-3. The registry remains the authority for operation identity, behavior, and CLI routing. Old MCP tool names are aliases only under R-MIG-1 and never appear in `tools/list`. A missing, extra, or duplicate name fails validation.
- R-MIG-4 (MUST): setup classifies and bootstraps the external Store before project mutation. Schema changes and their journal commit in one transaction. All project-operation receipts and recovery progress remain in the Store. A required Store failure stops the affected operation and returns a typed result with safe next steps. There is no local receipt projection or retry path. Recovery never replaces the whole Store after commit.
- R-MIG-5 (MUST): fresh, v1, early-v2, partial, invalid-option, interrupted, and repeated setup each returns a reachable status and one safe next action. Input failure before mutation creates no blocking operation. Repeat setup preserves independent completed subplans and resumes only incomplete work.
- R-MIG-6 (MUST): Store access results use `store-not-configured`, `store-unavailable`, `store-unsafe`, or `store-denied`. A required Store failure stops only the affected operation. It does not state that Store-free operations or the wider agent task are unavailable.
- R-MIG-7 (MUST): plain `make-docs setup` upgrades a supported schema-1 installation with exact legacy ownership evidence in one reviewed command. It does not require removal, reset, manual Store edits, or a second migration command. The immediate repeat reports no project change and only no-op file actions. Ambiguous legacy ownership stops before project mutation and names one action that can change the condition.

- R-MIG-8 (MUST): the setup plan state value `update` and the fields `keyDecision`, `keyReason`, `fieldChanges`, and `entryState` are additive; the setup JSON `schemaVersion` stays 2, and the release notes name them. The guarded refusal codes `upgrade-required`, `managed-asset-conflict`, and `managed-asset-unsafe`, and the code and status value `ledger-invalid`, replace the single router evidence message; in-repository callers that matched the old message text change with it. An older CLI that meets a Store at schema version 10 keeps its existing newer-schema refusal, which stays distinct from `upgrade-required` ([PRD 38](38-global-store-and-project-state.md) R-LIFE-8).
### Installation State Commands (R-STATE)

- R-STATE-1 (MUST): `make-docs project state status [--target-root <path>] [--json]` is read-only. The shared operation id is `project.state.status`. It reports Store availability, project and checkout binding, installed-state trust, pending or failed operation ids, migration outcome, and safe next actions. It creates no database, checkout lock, project file, import, or mutation receipt. A temporary Store access lease may protect the read and must be released without durable status state.
- R-STATE-2 (MUST): `make-docs project state recover <operation-id> --resume|--rollback [--target-root <path>] [--dry-run] [--json]` uses shared operation id `project.state.recover`. Exactly one recovery action is required. The operation must belong to the target checkout. Dry-run reports the exact proposed changes without writes. Apply uses the recorded plan, Store lock, and verified bytes; changed or unknown evidence stops mutation.
- R-STATE-3 (MUST): existing setup preview/apply owns the one-time transfer of local operational files. It shows Store records to import and exact files to remove. The status and recovery commands do not add an implicit migration or expand ownership.
- R-STATE-4 (MUST): human output names the current result, what changed, what remains, and the safe next action. JSON is a versioned typed result with the same facts. Typed failure distinguishes unavailable or unsafe Store, identity conflict, active writer, unsupported legacy input, changed content, and pending recovery. CLI and MCP derive from the same registered operation and input schema.
- R-STATE-5 (MUST): these two installation-state operations extend the historical P3 inventory. Existing identifiers and general lifecycle receipt meanings remain stable. New operation admission does not reactivate retired commands.
- R-STATE-6 (MUST): status, setup admission, and recovery use one action-selection function. A complete verified plan can offer resume and rollback. An incomplete plan cannot offer resume. A proved incomplete zero-step operation with equal ledgers and no active lock offers no-effect rollback. Ambiguous evidence names no destructive action as safe.
- R-STATE-7 (MUST): operation status output includes the stable failure code, safe summary, failed stage, and last safe next action when those facts exist. Older rows with no detail report `unknown`; they do not invent a cause. Human output leads with the problem and action. The versioned typed result preserves the same facts for CLI JSON and MCP.
- R-STATE-8 (MUST): status reports project access intent separately from Store health and policy. No intent is `store-not-configured`. Configured but unreachable state is `store-unavailable`. Unsafe Store evidence and policy denial keep their own results. Status does not bootstrap, create a receipt, or turn absence into a task-wide blocker.
- R-STATE-9 (MUST): status reports portable unregistered identity, checkout binding presence, and installed-ledger trust as separate facts. Checkout registration preview uses the same facts and names `make-docs setup --adopt` for a valid project ID with no verified local ledger. A binding without a ledger is incomplete, not installed. Both commands stay read-only and do not create a binding.

- R-STATE-10 (MUST): `make-docs project state recover` keeps its command, flags, and operation ID. Before any cleanup, lock, or replay, for a dry run and an apply, it applies the read-only recovery admission of [PRD 38](38-global-store-and-project-state.md) R-XFER-11 and returns `status: "blocked"` with no planned change, `ledgerDefect`, and the admitted next action when the requested mode is not admitted. `make-docs project state status` adds the status value `ledger-invalid`, `ledgerDefect`, and `pendingOperation.candidates`, and loads the committed ledger before it reports `ready` (PRD 38 R-XFER-12). The setup, layout, and Skills wrappers of the recovery core pass its block through. CLI and MCP derive from the same operation.
### Checkout Path Update and Safety Stop (R-CHECKOUT)

The commands and tools below are the accepted 2.0.6 target. They are absent from installed 2.0.5. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) records that implementation gap. These requirements do not claim a completed release or authorize a live repair.

- R-CHECKOUT-1 (MUST): a verified move changes only path lookup data, proved evidence/time, and a bounded completed receipt. It preserves project ID, checkout ID, ledger bytes, current ownership, prior history, and one checkout per clone or worktree. [PRD 38](38-global-store-and-project-state.md) owns identity and Store proof.
- R-CHECKOUT-2 (MUST): device, inode, path, content match, receipt, or package evidence cannot alone authorize a move. The old path must be absent. Selected identity, ownership-scoped facts, target claims, safe paths, and operation state must pass independent proof. No pending operation or active writer may be displaced. Shared instruction proof follows [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md). User text outside a valid block is not an ownership conflict.
- R-CHECKOUT-3 (MUST): a safety stop blocks only the affected move. It names the failed check, review facts, and one safe next action. It cannot rewrite identity, merge checkouts, transfer ownership, delete Store state, choose a repair, migrate a schema, or admit a denied target. Separate identity, ownership, Store-compatibility, or connection repair needs its own reviewed operation.

The registry admits these three-part IDs. Their MCP names derive from the CLI paths under R-NAME-3. Setup calls the same core operations.

| Operation ID | Canonical CLI | MCP tool | Access |
| --- | --- | --- | --- |
| `project.checkout-move.preview` | `make-docs project move preview --source-checkout <id> --target-root <path>` | `project_move_preview` | Store read; project read; host config none |
| `project.checkout-move.apply` | `make-docs project move apply --source-checkout <id> --target-root <path> --review <review-id>` | `project_move_apply` | Store write; project read; host config none |
| `project.checkout-release.preview` | `make-docs project release preview [--target-root <path>]` | `project_release_preview` | Store read; project read; host config none |
| `project.checkout-release.apply` | `make-docs project release apply --checkout <id> --review <review-id> [--target-root <path>] [--dry-run]` | `project_release_apply` | Store write; project read; host config none |

- R-CHECKOUT-4 (MUST): preview, status, dry-run, cancel, and unanswered review create no durable binding, identity, ownership, journal, or review token. Preview returns bounded versioned facts and a stateless review ID. Transient Store access leases may protect reads and must be released.
- R-CHECKOUT-5 (MUST): the review ID binds evidence format version, project ID, selected checkout ID, both exact canonical paths/comparison keys, saved ledger/evidence digests, and proved target ownership facts. Apply recomputes this input under its write lock. A different source or stale facts reject apply. Preview is not a reservation or grant.
- R-CHECKOUT-6 (MUST): apply needs a supported existing Store and source checkout, explicit source/target, reviewed decision, and write intent. MCP requires `allowWrite=true`. Non-interactive `--yes` approves only complete inputs. It cannot select a candidate, register a checkout, or adopt files. `--dry-run` checks the same input/proof without durable writes. [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md#checkout-move-operation-boundary) owns access admission.
- R-CHECKOUT-7 (MUST): move apply uses a Store-only atomic operation. It rechecks source/target claims, ownership, locks, and pending work before compare-and-update. Path, proved evidence version, and bounded completed receipt commit in one transaction. It preserves ledger bytes and project files. The generic installation wrapper cannot bootstrap config, mint identity, replace a ledger, migrate a Store schema, or create a file-recovery operation here.
- R-CHECKOUT-8 (MUST): a crash before commit leaves the original binding and no partial move. Retry after commit recognizes only the same checkout at the reviewed target with expected evidence. A later or competing change is a conflict. Retry cannot create another checkout or duplicate its receipt.
- R-CHECKOUT-9 (MUST): setup discovers config-ID candidates before path-bound manifest lookup and fresh classification. It presents the effect and choices in [PRD 07](07-cli-command-surface-and-lifecycle.md#checkout-move-review). Ambiguity needs explicit source selection and valid proof. An existing old path cannot be taken. Separate-checkout registration is a distinct project-write install/adoption action.
- R-CHECKOUT-10 (MUST): after a move, setup rereads the bound manifest and saved selections before ordinary install planning. Later setup changes need their own review and permission. A later failed or cancelled subplan cannot hide the completed move.
- R-CHECKOUT-11 (MUST): root and nested kit installs are independent explicit targets. Parent approval cannot move, adopt, or transfer pending work for nested records. A same-name project with a different ID is not a candidate.
- R-CHECKOUT-12 (MUST): move cannot widen current grants or target scope, retarget a bound MCP connection, or write host configuration. Denial names the needed connection review or admitted local route. Approval and profile exposure do not grant access.
- R-CHECKOUT-13 (MUST): path claim release preview and apply follow [PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-16 to R-CHECKOUT-19. Apply needs the checkout ID, the review ID, and write intent. `--dry-run` checks without writes. No prompt. Move preview and apply accept a released source (`--source-release <id>`, exclusive with `--source-root`) under PRD 38 R-CHECKOUT-20. Release never runs setup, adoption, registration, or move. The names are proposals that R-NAME and the name catalog test confirm.
- R-CHECKOUT-14 (MUST): status, checkout preview, move preview, and every refusal at a foreign path claim give the same `pathClaim` facts and one next action: in a build without release, the plain "no supported release in this version, nothing changed" text; otherwise the release preview when admissible, the direct CLI command for apply when the caller is MCP or native-rule, the blocker's own supported step, `make-docs setup` for the Store-only conversion of a schema version 9 Store, or a plain terminal statement. They never offer setup removal, Store clean, recovery, adoption, reconfigure, or status as the fix for the claim itself, and following them never repeats a command without a state change.

### Persona and Layout Commands (R-LAYOUT)

- R-LAYOUT-1 (MUST): the registry admits `project.persona.list`, `project.layout.preview`, `project.layout.prepare`, `project.layout.apply`, and `project.layout.verify` with the canonical projections below. These remain within the existing `project` domain; no new top-level command is introduced.
- R-LAYOUT-2 (MUST): Persona list resolves shipped defaults plus declarative config without opening or requiring the Store. It reports effective entries and display-field origin without changing config, identity, or directories. Layout preview reads its full inventory and exact mapping without mutation.
- R-LAYOUT-3 (MUST): preparation recomputes and matches the review digest before saving the full operation intent and required recovery evidence in the Store. Its `cli` or `manual` mode is explicit. It returns a Store operation ID and releases the live process lock. The pending operation still blocks conflicting managed changes.
- R-LAYOUT-4 (MUST): apply accepts only a prepared CLI-mode operation. Verify accepts only a prepared manual-mode operation. Both check the recorded source, destination, bytes, config-derived audience mapping, and link expectations before completion. Missing bytes, changed inputs, unresolved links, or unexplained leftovers leave the work incomplete.
- R-LAYOUT-5 (MUST): repeated `--map` options contain project-relative `source=destination` pairs. Traversal, unsafe aliases, invalid audience destinations, and paths outside the allowed project scope fail closed. The digest binds the inventory, mapping, relevant config, and planned link edits. A caller cannot use map syntax to bypass provenance or ownership checks.
- R-LAYOUT-6 (MUST): preparation, apply, and verification obey the shared write-permission and Store requirements. `project state status` and `project state recover` expose the same pending operation. There is no local state fallback. Manual moves receive their exact reviewed instructions only after successful preparation.
- R-LAYOUT-7 (MUST): registry state reflects actual delivery. An admitted pending entry names its delivery lineage and returns a typed pending result until its handler and parity checks exist. Package drafting alone is not an active-handler claim.

| Registry identifier | Canonical CLI |
| --- | --- |
| `project.persona.list` | `make-docs project persona list [--target-root <path>] [--json]` |
| `project.layout.preview` | `make-docs project layout preview [--map <source>=<destination>] [--target-root <path>] [--json]` |
| `project.layout.prepare` | `make-docs project layout prepare --review <digest> --mode cli\|manual [--map <source>=<destination>] [--target-root <path>] [--json]` |
| `project.layout.apply` | `make-docs project layout apply <operation-id> [--target-root <path>] [--json]` |
| `project.layout.verify` | `make-docs project layout verify <operation-id> [--target-root <path>] [--json]` |

Persona, asset, config, and runtime semantics remain owned by PRDs [47](47-persona-model.md), [22](22-project-documentation-asset-model.md), [24](24-project-configuration-and-convention-overlay.md), and [25](25-typescript-runtime-cli-mcp-operation-boundaries.md). The existing `project.surface.ensure assets` operation creates only the on-demand assets root and configured-harness routers. It does not create empty children.

### Project Doctor Commands (R-DOCTOR)

- R-DOCTOR-1 (MUST): the registry admits `project.doctor.check` and `project.doctor.fix` within the existing `project` domain. No new top-level command is introduced.
- R-DOCTOR-2 (MUST): the doctor holds one list of checks. Each check has a stable ID, a scope, plain finding text, and an optional fix. The current checks are `task-id-case` under [PRD 14](14-lifecycle-workflow-and-coverage-passes.md) R-COORD-22, `phase-status-line` under R-DOCTOR-8, and `phase-open-under-completed-index` under R-DOCTOR-9.
- R-DOCTOR-3 (MUST): `project doctor check` reads only. It reports the totals first in plain words, then each finding with its file, line, current text, and replacement. It returns a review digest that binds the findings, the exclusions, and the bytes of each file it read. A clean project returns no findings and says so.
- R-DOCTOR-4 (MUST): `project doctor fix` needs the existing project write permission, the Store write permission that the reviewed write path uses to record each change, and a review digest from `check`. An optional `--check-json` input (MCP `reviewedFiles`) carries the saved check result, so a stale-review refusal can name each changed file. `--dry-run` shows the planned changes and writes nothing. It applies only the changes that the digest names. It refuses and names any file that changed after the check. It uses the existing reviewed project write path, with its backup and conflict rules, and it reports each changed file and the undo path.
- R-DOCTOR-5 (MUST): both commands accept repeated `--exclude <path>` options with project-relative paths. Traversal and paths outside the project fail closed.
- R-DOCTOR-6 (MUST): `task-id-case` scans Markdown files under `docs/work/`. It skips `.make-docs/archive/`, history records, fenced code blocks, inline code, and link targets. It finds task checkbox lines and whole-word task references in prose, such as `t3`, `P2 t11`, and `t1–t10`.
- R-DOCTOR-8 (MUST): `phase-status-line` reads the phase files under `docs/work/`. A file has a finding when it has no front matter `status`, has at least one task line, every task line is checked, and no `Tasks` section holds an unchecked checkbox, as [PRD 52](52-work-store-and-work-queue.md) R-WORK-QUEUE-20 reads it. The fix adds `status: "completed"` to the front matter, after `kind` or `title`, or adds front matter that holds only that line. Each new line uses the line ending of the file's first line, every other line keeps its own, and a byte order mark stays. The check never proposes or writes a change to a path on the sync hold list `work.syncHold` (PRD 52 R-WORK-SYNC-17); it names each held file that would have a finding as skipped. `--exclude` leaves a path out of every check.
- R-DOCTOR-9 (MUST): `phase-open-under-completed-index` reads the phase files under `docs/work/` and the index file of each backlog. A phase file has a finding when its front matter `status` is `active` or `open` and its index status is one that [PRD 52](52-work-store-and-work-queue.md) reads as closed and done, such as `completed` or `complete`. An index status does not close its phases (PRD 52 R-WORK-QUEUE-4 and R-WORK-QUEUE-20). When the phase has at least one task line, every task line is checked, and no `Tasks` section holds an unchecked checkbox, the fix changes only the word in the status line to `completed`, keeping the key, spacing, quotes, line ending, and byte order mark. Otherwise the finding is report only, and the fix changes nothing in that file. The check never proposes or writes a change to a path on the sync hold list `work.syncHold`; it names each held phase file that would have a finding as skipped. `--exclude` leaves a path out of every check.
- R-DOCTOR-7 (MUST): the doctor has an agent twin in `make-docs://system/reference/project-doctor.md` under [PRD 06](06-template-contracts-and-generated-assets.md). Both forms find the same lines on shared fixtures. A change to either form needs a review of the other.

| Registry identifier | Canonical CLI |
| --- | --- |
| `project.doctor.check` | `make-docs project doctor check [--exclude <path>] [--target-root <path>] [--json]` |
| `project.doctor.fix` | `make-docs project doctor fix --review <digest> [--exclude <path>] [--check-json <file>] [--dry-run] [--target-root <path>] [--json]` |

### Project List and Store Maintenance Commands (R-STORE-CMD)

- R-STORE-CMD-1 (MUST): the registry admits `project.register.list` in the `project` domain, and `setup.store.check` and `setup.store.clean` in the `setup` domain. No new top-level command is introduced.
- R-STORE-CMD-2 (MUST): `project list` reads only. It follows [PRD 38](38-global-store-and-project-state.md) R-REGISTER-3 and puts each project's name first, then its ID and checkouts, and names each missing checkout folder in plain words.
- R-STORE-CMD-3 (MUST): `setup store check` reads only. It reports in plain words first the rows each fixed rule would remove with counts and space, the decision items, and each crash leftover that blocks the machine and why. It also lists each hook run file of the Store folder, and `setup store clean` removes the run files of a project whose folder is gone ([PRD 38](38-global-store-and-project-state.md) R-HOOK-STATE-10).
- R-STORE-CMD-4 (MUST): `setup store clean` follows PRD 38 R-MAINT-5. It needs the Store write permission. An interactive run asks once. A non-interactive run needs `--yes`. It needs no per-row review.
- R-STORE-CMD-5 (MUST): the three commands return the existing typed Store outcomes when the Store is absent, unavailable, unsafe, or denied.
- R-STORE-CMD-6 (MUST): `setup store check` and `setup store clean` follow PRD 38 R-STORE-8. They gain no target flag. An admitted caller gets the same Store result from any folder.
- R-STORE-CMD-7 (MUST): `setup store check --installations` reviews each `pending` or `failed` installation operation on a private copy of the Store. It changes no Store row or file, and it runs no migration, recovery, or cleanup. It prints JSON. The CLI takes evidence with `--confirmations FILE`, and `setup_store_check` takes the same entries in `confirmations` together with `installations: true`. Confirmations without the review are refused. The decision is `keep` by default. A missing folder or a temporary-looking path alone never changes it. The decision is `abandoned-fixture` only when an entry with `disposedFixture: true` and evidence text matches the project, checkout, operation, and creation time, and the Store and the disk show no lock, no existing folder, no other bound checkout of the project, no unfinished legacy recovery, and no unavailable storage. When teardown also removed parent folders, `disposedRoot` names the deleted tree, and the folder that held that tree must be reachable. Make Docs reports the evidence text and does not verify it. `unusedConfirmations` returns each entry that did not give `abandoned-fixture`.
- R-STORE-CMD-8 (MUST): `abandoned-fixture` is report-only. The operation, its steps, and its checkout stay in the Store as history, and the operation still blocks tool uninstall and Store removal. For an unfinished operation whose folder is missing or cannot be checked, no Store check surface tells a person to roll back into that folder.

| Registry identifier | Canonical CLI |
| --- | --- |
| `project.register.list` | `make-docs project list [--json]` |
| `setup.store.check` | `make-docs setup store check [--installations [--confirmations FILE]] [--json]` |
| `setup.store.clean` | `make-docs setup store clean [--yes] [--json]` |

### Skill Check Commands (R-SKILL-CHECK)

- R-SKILL-CHECK-1 (MUST): the registry admits `decomposition.output.validate` in the `check` group, and `project.relations.list`, `project.markdown-style.validate`, and `project.markdown-style.repair` in the `project` group. No new top-level command is introduced. Their CLI paths and MCP names follow R-NAME-1 to R-NAME-4 and are entries in the name catalog under R-NAME-5: `make-docs check decomposition` (`check_decomposition`), `make-docs project relations list` (`project_relations_list`), `make-docs project markdown validate` (`project_markdown_validate`), and `make-docs project markdown repair` (`project_markdown_repair`). The paths use `markdown`, not `markdown-style`, because `project_markdown_style_validate` has 31 characters. Each operation stays planned in the catalog until its handler, CLI command, MCP tool, and parity tests exist.
- R-SKILL-CHECK-2 (MUST): `decomposition.output.validate` reads only and needs the project read permission. It reports every rule of the `decompose-codebase` output contract, with a stable rule ID and a plain message for each finding. It reads task lines and task IDs through the shared work phase reader, so one reader serves each task ID rule. It reads PRD sections with its own reader, because it shares no rule with `prd.authority.validate`, and that validator has no public file or section reader.
- R-SKILL-CHECK-3 (MUST): `project.relations.list` reads only and needs the project read permission. It reports Markdown links, `related:` front matter, W/R coordinates in history records, and same-slug matches. Each relation names its kind and its source file, so a person can tell a link from a same-slug match. An optional `--path` input limits the result to one artifact and lists its inbound and outbound relations. It finds guide folders from the effective Persona set under R-LAYOUT-2, not from fixed folder names. It names each folder under `docs/assets/` that it skips because the folder is not a configured Persona or a reserved project folder.
- R-SKILL-CHECK-4 (MUST): `project.markdown-style.validate` reads only and needs the project read permission. Each finding names its rule ID, its lines, whether a fix exists, and a short preview. It skips the folders that `project paths validate` skips, `AGENTS.md` and `CLAUDE.md` routers, and files that hold a managed block (a line that is a `<!-- make-docs:begin -->` or `<!-- make-docs:end -->` marker on its own; a file that only names the marker in prose or inline code is checked), and it names each one. It exits 0 with no finding, 1 with a finding, and 2 on an error, as `project paths validate` does.
- R-SKILL-CHECK-5 (MUST): `project.markdown-style.repair` needs the existing project write permission. It makes only the fixes that `project.markdown-style.validate` marks as fixable. Without `--apply` it shows each exact change and writes nothing, as `project paths repair` does, and `--dry-run` does the same. The plain output shows the lines each change removes and adds, and `--json` also gives each file before and after. It never changes a file that `project.markdown-style.validate` skips. It reports each changed file. It exits 0 when no finding is left, 1 when a finding is left, and 2 on an error, as `project paths repair` does. A caller without write permission gets a refusal and no change.
- R-SKILL-CHECK-6 (MUST): each of the four commands prints plain words first, with totals before detail, and returns the full structured result with `--json`. The CLI and MCP return the same result for the same input.
- R-SKILL-CHECK-7 (MUST): each operation holds one rule list with a stable ID for each rule. The Skill text that is its agent form uses the same IDs. [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) R-SKILL-RUNTIME-7 owns the twin rule.

| Registry identifier | Canonical CLI | MCP tool |
| --- | --- | --- |
| `decomposition.output.validate` | `make-docs check decomposition [--target-root <path>] [--json]` | `check_decomposition` |
| `project.relations.list` | `make-docs project relations list [--path <path>] [--target-root <path>] [--json]` | `project_relations_list` |
| `project.markdown-style.validate` | `make-docs project markdown validate [--path <path>] [--target-root <path>] [--json]` | `project_markdown_validate` |
| `project.markdown-style.repair` | `make-docs project markdown repair [--apply\|--dry-run] [--path <path>] [--target-root <path>] [--json]` | `project_markdown_repair` |

### Project Checkpoint Command (R-CHECKPOINT-CMD)

- R-CHECKPOINT-CMD-1 (MUST): the registry admits `project.checkpoint.run` in the `project` group. No new top-level command is introduced. Its CLI path and MCP name follow R-NAME-1 to R-NAME-4 and are one entry in the name catalog under R-NAME-5: `make-docs project checkpoint` (`project_checkpoint`, which has 18 characters). The path ends with the verb `checkpoint`, so the ID word `run` is not in the path. The catalog entry is current.
- R-CHECKPOINT-CMD-2 (MUST): the command has three inputs. `--event <name>` (MCP `event`) accepts exactly six names: `session-start`, `files-changed`, `turn-end`, `commit`, `branch-change`, and `phase-closed`. Any other name is refused with the list of the six names. `--target-root <path>` (MCP `targetRoot`) names the project folder, and the default is the current folder. `--json` returns the full structured result. Plain output is the default: the `summary` field of the result, with the summary line first. A trigger run with nothing due prints nothing in plain output, and `--json` still prints its full result. The exit code is 0 for every result. Only a refused input, such as an unknown event name, is an error.
- R-CHECKPOINT-CMD-3 (MUST): a run with no `--event` is a direct run. A run with `--event` is a trigger run, and only a hook starts one. [PRD 52](52-work-store-and-work-queue.md) owns what each kind of run does.
- R-CHECKPOINT-CMD-4 (MUST): the sync step needs the Store write permission and the project write permission, as `make-docs work sync` does. The other steps need the Store read permission and the project read permission, as `make-docs work next` does. The operation declares the access of its sync step and the `step` Store admission of [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) R-ACCESS-17, so it checks the write access at the sync step. The CLI command gives the write permission, and the MCP tool takes it from `allowWrite`.
- R-CHECKPOINT-CMD-5 (MUST): `make-docs project checkpoint` and `make-docs lifecycle checkpoint` are two commands with two meanings. `make-docs project checkpoint` does all that is due for the work of the project. `make-docs lifecycle checkpoint` records one step of one lifecycle run. The help of each command names the other command and says in one sentence how the two differ.

- R-CHECKPOINT-CMD-6 (MUST): the checkpoint gains no input for decision scopes. Its result adds the one active-scope line of [PRD 52](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT-17.

| Registry identifier | Canonical CLI | MCP tool |
| --- | --- | --- |
| `project.checkpoint.run` | `make-docs project checkpoint [--event <name>] [--target-root <path>] [--json]` | `project_checkpoint` |

### Registry Cohesion and Operation Admission (R-SEQ)

- R-SEQ-1 (MUST): the operation core, registry, and command tree form one coherent release surface; every retained operation is behind the registry, and no parallel or half-routed dispatcher exists.
- R-SEQ-2 (SHOULD): internal modularization may be tracked independently, but the current operation-admission and exclusion inventory remains enforced throughout that work.
- R-SEQ-3 (MUST): derivation-heavy or judgment-shaped behavior does not belong in a CLI operation. The registry admits only a fact of record or a fiddly and genuinely reused canonical-identity or parse primitive; contracts, prompts, references, and templates carry durable guidance while agents apply judgment from those resources and project files. [NORTHSTAR](../assets/project/NORTHSTAR.md) records provenance and examples for the product rule.
- R-SEQ-4 (MUST): pending projections route only to the typed pending result until their named owner phase activates a handler. They are not half-routed implementations.

### Verification and Testability (R-TEST)

- R-TEST-1 (MUST): a test asserts that canonical CLI projections and the MCP tool list are both derived from or conformance-checked against the registry, with no admitted operation missing its required surface; resource tests additionally assert CLI/native-MCP URI, metadata, byte, and typed-error parity where native resources are supported.
- R-TEST-2 (MUST): a test asserts that surfaces contain no operation logic, by invoking an operation through the core without the CLI parser or MCP transport.
- R-TEST-3 (MUST): a test asserts that the `work`, `backlog`, `lifecycle`, `factory`, and `check` groups expose no `setup`, `mcp`, `update`, or `uninstall` operation and that optional agentics cannot invoke private tool lifecycle behavior.
- R-TEST-4 (MUST): a test asserts that pre-v2 detection triggers the warning-and-choice flow in `setup` and `setup reconfigure`. In `update` it triggers no question: the project is listed as one that needs the person, with its next step, and nothing in it changes (R-MIG-2). The test also asserts that `uninstall` confirms and does not delete repository content. A P3 baseline test asserts that every existing Playbook and Protocol registry entry, implementation, CLI surface, and MCP surface remains unchanged. No new legacy surface may appear.
- R-TEST-5 (MUST): tests assert the exact stable 25-identifier W19 R1 P3 and W19 R2 P4 cohort, all 25 active states, the complete extended registry inventory, no remaining pending entry, CLI-to-MCP parity in both directions, and native MCP parity for resource list/read only.
- R-TEST-6 (MUST): focused lifecycle tests assert exact CLI/MCP receipt parity for every successful Store mutation and assert that read-only, failed, conflicted, unavailable, and rolled-back operations emit no success receipt.
- R-TEST-7 (MUST): integrated and packed CLI tests cover Store bootstrap, legacy transfer, competing writers, interrupted operations, resume, rollback, unsafe Store roots, clone bindings, and repeat setup. CLI and MCP use one service and matching typed results. Assert no local operational manifest, state directory, receipt, or lock is created.
- R-TEST-8 (MUST): setup tests cover fresh, current, partial, skipped, drifted, failed, and repeated flows; separate machine and project approvals and receipts; exact native configuration preservation; Store-free resource reads; and the rule that a project failure does not roll back verified machine setup.
- R-TEST-9 (MUST): production-path tests cover both canonical method flags, missing-choice refusal, unsupported-method refusal, machine-only setup, project config writing, dry-run parity, central registry loading, repeat-state rendering, and useful blocker actions. A test-only reviewed plan cannot satisfy this requirement.
- R-TEST-10 (MUST): interactive tests compare full setup and `setup skills` frames and key results from the same state. Admission tests prove each setup entry stops before editable questions for pending work. Recovery tests prove incomplete zero-step and complete partial action selection, persisted failure detail after restart, and human/JSON/MCP parity through one extracted package.
- R-TEST-11 (MUST): persistent-install tests invoke the normal package-manager `make-docs` link and prove exact resolved package-bin identity, consistent method state, retained verifier detail, and rejection of broken, escaping, wrapper, runner, and mismatched launch paths.
- R-TEST-12 (MUST): setup tests fail each machine, project, Skills, and resource subplan in turn. An earlier verified subplan remains current and visible. Repeat setup asks only for missing or changed choices and never replays the completed result.
- R-TEST-13 (MUST): typed-access tests cover `store-not-configured`, `store-unavailable`, `store-unsafe`, and `store-denied` across human, JSON, MCP, and agent paths. Store-free work continues. An active-task case grants first-party or generic MCP access, refreshes state, retries one operation, and preserves prior task progress.
- R-TEST-14 (MUST): one exact installed package with the repository unavailable covers fresh, v1, early-v2, partial, invalid-option, interrupted, repeat, no-Store, configured-Store, first-party MCP, generic MCP, recovery, repair, and removal cases. Candidate construction and proof do not require live Store or MCP access in the maintainer checkout.
- R-TEST-15 (MUST): performance validation tests cover the shared deterministic core, CLI/MCP result parity, the installed agent method, rule-catalog mappings, explicit one-sided reasons, proof-state honesty, fail-closed paths, judgment non-capabilities, and the rule that a change to either twin requires review of the mapped twin.
- R-TEST-16 (MUST): an authentic older-package fixture uses the actual schema-1 manifest form and whole-file router bytes. It proves one-command upgrade, managed-block conversion, preserved project content, a no-op immediate repeat, and fail-closed hash and marker contradictions. One exact installed package runs the same contract on Windows, macOS, and Linux before live-project acceptance.

- R-TEST-18 (MUST): planned proof of R-NAME-7, R-SETUP-26 to R-SETUP-28, R-STATE-10, R-CHECKPOINT-CMD-6, and R-MIG-8 covers the name catalog test of R-NAME-5 for every new name, CLI and MCP parity through the shared core, authenticated MCP transport for each new or changed tool or a named narrower coverage, and the installed-package cases of the [W36 R0 validation traceability](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md). No such case has run.
- R-TEST-19 (MUST): name catalog, profile, and CLI-MCP parity proof for the release operations and the released move source, mapped as in PRD 38 R-TEST-18. No such case has run.

The seven-command structure, context-aware bare command, machine-footprint `uninstall`, remote-execution-honest self-management, registry-derived surfaces, modular shared core with one-way dependencies, canonical resource grammar, registry-only lifecycle surface, compatibility rejection, and pre-v2 detection are non-substitutable. Implementations may choose the pre-v2 fingerprint set and warning copy, install-manager detection matrix, and internal operation-core module layout without changing registered identities.

Code anchors:

- `packages/cli/src/cli.ts`
- `packages/cli/src/mcp/tools.ts`
- `packages/cli/src/operations/registry.ts`
- `packages/cli/src/operations/lifecycle/index.ts`
<a id="human-experience-and-package-grammar"></a>
## Human Experience and Compatibility Grammar

### Human Rendering and Agent Invariance

- R-INV-1 (MUST): operation result objects, MCP tool output, and machine-readable CLI output share the canonical operation-result shape and remain byte-identical across equivalent invocations, except for explicitly additive fields and flags. Human rendering never changes MCP schemas or removes an agent-reachable machine behavior.
- R-INV-2 (MUST): agent-facing results state whether failure affects one operation or the requested goal. A Store-backed operation refusal never implies that Store-free work or the whole task must stop. When access can be added, the result gives one exact setup action and supports a later scoped retry without repeating already valid choices.

### Render Layer (R-RENDER)

- R-RENDER-1 (MUST): each CLI operation adapter applies a CLI-only render layer to the canonical operation result, keyed by `OperationRenderMode`. On a TTY, the default rendering is human text appropriate to the operation; lifecycle operations report what happened, the compact current state, and any exact next command. `--json` emits the full canonical operation result. When stdout is not a TTY, the default is the same full JSON, so scripts and agents receive the machine contract without a presentation-dependent transformation.
- R-RENDER-2 (MUST): lifecycle evidence references and run metadata are summarized rather than repeated in text mode; the full bounded run record stays available via `--json` and `show --json`.
- R-RENDER-3 (MUST): MCP tool output derives directly from the canonical operation result, while native resource responses derive directly from the canonical resource resolver; the human render layer is CLI-only.
- R-RENDER-4 (MUST): a CLI command of the reminder set prints the reminder line of [PRD 52](52-work-store-and-work-queue.md) R-WORK-REMIND-1 on standard error, after its normal output, when work files wait for import after its operation ended. Standard output does not change, so `--json` output is byte-identical with and without the reminder. The line never changes an exit code. One command run prints at most one reminder line. The line shows only when the command ends with exit code 0. A command that ends with another exit code prints no reminder, also when its operation returned a refusal and the CLI set the exit code after that. `--help` of any command, `setup`, `mcp`, `update`, and `uninstall` print no reminder.
- R-RENDER-5 (MUST): the reminder set comes from the registry and never from a hand list: each active operation that runs in a Make Docs project and whose declared access includes a Store read. Four operations with such access are not in the set: `work.queue.status` and `work.queue.next`, which say the same in their own result, and `work.queue.sync` and `project.checkpoint.run`, which do the sync. An operation with Store access and no project access names no project, so it is not in the set: `setup.store.check`, `setup.store.clean`, `factory.tools.save`, and `factory.tools.list`. A test builds the set from the registry and fails when the set and the table below differ. The column "Syncs first" says whether the command runs sync before its own change, so that it shows no reminder after a good sync. The column "Shows the reminder" says when the command can show it. The set has 51 operations. 50 of them run the reminder check on each run. One, `work.backlog.snapshot`, is counted in the set and runs no reminder check of its own: it shows the reminder only when it ran with `--work-store` (`workStore: true` on MCP) and ran the sync check itself, because [PRD 51](51-backlog-review-and-reporting.md) R-BACKLOG-SNAPSHOT-24 says that the default snapshot reads no Store state. The default `make-docs backlog snapshot` shows no reminder and runs no check.
- R-RENDER-6 (MUST): a message or next action that names a command to run for a project folder never holds the folder path inside the command. A path can hold spaces, quotes, `$(...)`, backticks, or the backslashes of a Windows path, and no one quoting is safe in every shell: JSON quotes are not shell quotes, and the single quotes of a POSIX shell do not work in Windows Command Prompt. The text tells the person to go to the project folder and run the command there, and it gives the path after the command, as plain text ("Go to the project folder and run `<command>` there `<purpose>` Project folder: `<path>`"). One shared helper (`projectFolderNextAction`) makes this text for setup, `setup system`, `setup skills`, `setup reconfigure`, `project state status`, `project state recover`, `project layout prepare`, `project layout apply`, `project layout verify`, `project doctor check`, `project doctor fix`, `project move preview`, `project move apply`, `project checkout preview`, `project release preview`, `project release apply`, the Store check leftovers, a Factory access refusal, and the recovery command of a guarded operation that refuses changed or out-of-date managed files ([PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-31). Each of these commands takes the current folder as its target when it has no `--target` or `--target-root` flag, so the command works as printed in the named folder. An ID or a digest stays in the command. A relative file path that is a value (`--exclude`, `--map`, `--conflict-resolution`, or the path of `make-docs work sync --settle`) stays in the command only when it is a plain word in every shell: letters, digits, and `_ . / : @ + = -`, with no `=` and no `@` at its start, because zsh and PowerShell expand such a word. A value that starts with `-` gets `./` in front, so the command does not read it as a flag. For any other value the command shows a placeholder, and the text gives the value. When one flag has several such values, the plain values stay in the command, and the text gives each other value on its own line. A next action that the Store saves has the command first and the path last, so a cut at the length limit never cuts the command. The path ends its line: no other sentence follows it, and when one result joins several next actions, the next one starts on a new line. No command, flag, error code, or JSON field changes with this rule. A machine argument list, such as `recovery.argv`, is not a printed command: it keeps the target flag, the real path, and the package name with no added quotes. A printed command from the shared invocation helper, the first-time update command, and a printed package manager command that installs or removes the tool have double quotes around the package name, together with its version when the command gives one (`npx "@brucewaynedecoy/make-docs@<version>"`, `npm install --global "@brucewaynedecoy/make-docs@<version>"`, and the same for the other runners and package managers), because PowerShell can read a bare `@` at the start of a word as its own syntax. The evidence commands that a refused typed payload and an evidence import print (`work evidence checkpoint` and `work evidence record`) hold no shell quotes. A value that is a plain word stays in the command. Any other value becomes a numbered placeholder (`VALUE_1`, `VALUE_2`), and the text after the command gives each value on its own line, to put in as one argument with the quoting rules of the person's shell. A placeholder never has the same text as a given value. A repeated flag keeps its order. JSON never goes into the command: the command names `findings.json` (for `--findings-json`) or `payload.json` (for `--payload-json`), and the text gives the JSON to save under that name in the folder where the person runs the command. A source test fails when text in `packages/cli/src` takes a folder path into a command: through a target flag, joined strings, an argument list with a target flag, a quote function, or an argument list that the code turns into text. The test names each allowed place. One command can hold the folder path: the undo command of `project doctor fix` is `git -C "<project folder>" restore -- "<file>" ...`, so it works from any current folder. The folder and each file have double quotes. A path that double quotes do not keep safe in every shell becomes a numbered placeholder (`PATH_1`, `PATH_2`) with no quotes, and the undo instructions give the path as text on its own line. Such a path has a double quote (also a typographic one), `$`, a backtick, `%`, `!`, a control character, two backslashes together, or a backslash at its end. The step for an npm folder that needs admin rights has the same form: the person goes to the npm folder and runs the command there with `--prefix .`, and the text ends with "Npm folder: `<path>`".

#### The Reminder Set

| Registry identifier | Canonical CLI | Syncs first | Shows the reminder |
| --- | --- | --- | --- |
| `project.checkout-release.preview` | `make-docs project release preview` | No | On each run |
| `project.checkout-release.apply` | `make-docs project release apply` | No | On each run |
| `project.checkout-register.preview` | `make-docs project checkout preview` | No | On each run |
| `project.checkout-register.apply` | `make-docs project checkout apply` | No | On each run |
| `project.checkout-move.preview` | `make-docs project move preview` | No | On each run |
| `project.checkout-move.apply` | `make-docs project move apply` | No | On each run |
| `project.state.status` | `make-docs project state status` | No | On each run |
| `project.register.list` | `make-docs project list` | No | On each run |
| `project.state.recover` | `make-docs project state recover` | No | On each run |
| `project.surface.ensure` | `make-docs project surface ensure` | No | On each run |
| `project.layout.prepare` | `make-docs project layout prepare` | No | On each run |
| `project.layout.apply` | `make-docs project layout apply` | No | On each run |
| `project.layout.verify` | `make-docs project layout verify` | No | On each run |
| `project.doctor.fix` | `make-docs project doctor fix` | No | On each run |
| `work.evidence.record` | `make-docs work evidence record` | No | On each run |
| `work.evidence.checkpoint` | `make-docs work evidence checkpoint` | No | On each run |
| `work.evidence.export` | `make-docs work evidence export` | No | On each run |
| `work.evidence.import` | `make-docs work evidence import` | No | On each run |
| `work.evidence.read` | `make-docs work evidence read` | No | On each run |
| `work.backlog.snapshot` | `make-docs backlog snapshot` | No | Only with `--work-store` |
| `work.backlog-cache.lookup` | `make-docs backlog cache lookup` | No | On each run |
| `work.backlog-cache.write` | `make-docs backlog cache write` | No | On each run |
| `backlog.review.refresh` | `make-docs backlog review refresh` | No | On each run |
| `resource.ensure` | `make-docs resource ensure` | No | On each run |
| `lifecycle.start` | `make-docs lifecycle start` | No | On each run |
| `lifecycle.show` | `make-docs lifecycle show` | No | On each run |
| `lifecycle.list` | `make-docs lifecycle list` | No | On each run |
| `lifecycle.checkpoint` | `make-docs lifecycle checkpoint` | No | On each run |
| `lifecycle.pause` | `make-docs lifecycle pause` | No | On each run |
| `lifecycle.resume` | `make-docs lifecycle resume` | No | On each run |
| `lifecycle.attach-evidence` | `make-docs lifecycle attach-evidence` | No | On each run |
| `lifecycle.complete` | `make-docs lifecycle complete` | No | On each run |
| `lifecycle.fail` | `make-docs lifecycle fail` | No | On each run |
| `lifecycle.abandon` | `make-docs lifecycle abandon` | No | On each run |
| `work.queue.claim` | `make-docs work claim` | Yes | On each run |
| `work.queue.release` | `make-docs work release` | Yes | On each run |
| `work.queue.report` | `make-docs work report` | Yes | On each run |
| `work.queue.close` | `make-docs work close` | Yes | On each run |
| `work.queue.export` | `make-docs work export` | Yes | On each run |
| `work.queue.add` | `make-docs work add` | Yes | On each run |
| `factory.pattern.save` | `make-docs factory pattern save` | No | On each run |
| `factory.status` | `make-docs factory status` | No | On each run |
| `factory.workflow.save` | `make-docs factory workflow save` | No | On each run |
| `factory.workflow.show` | `make-docs factory workflow show` | No | On each run |
| `factory.workflow.list` | `make-docs factory workflow list` | No | On each run |
| `factory.proof.save` | `make-docs factory proof save` | No | On each run |
| `factory.assignment.start` | `make-docs factory assignment start` | No | On each run |
| `factory.assignment.save` | `make-docs factory assignment save` | No | On each run |
| `factory.assignment.list` | `make-docs factory assignment list` | No | On each run |
| `factory.restore` | `make-docs factory restore` | No | On each run |
| `factory.file-backup.save` | `make-docs factory file-backup save` | No | On each run |
| `factory.grant-use.record` | `make-docs factory grant-use record` | No | On each run |
| `factory.workflow.clean` | `make-docs factory workflow clean` | No | On each run |
| `decision.scope.start` | `make-docs decision scope start` | No | On each run |
| `decision.scope.show` | `make-docs decision scope show` | No | On each run |
| `decision.scope.change` | `make-docs decision scope change` | No | On each run |
| `decision.scope.end` | `make-docs decision scope end` | No | On each run |
| `decision.scope.revoke` | `make-docs decision scope revoke` | No | On each run |
| `decision.log.add` | `make-docs decision log add` | No | On each run |
| `decision.log.list` | `make-docs decision log list` | No | On each run |
| `decision.overrule` | `make-docs decision overrule` | No | On each run |


<a id="package-grammar-and-ship-r-gram"></a>
### Retired Package Grammar Boundary (R-GRAM)

- R-GRAM-1 (MUST NOT): `run package`, `package.ship`, Playbook compilation, harness-adapter packaging, and generated workflow bundles are not current CLI or MCP surfaces.
- R-GRAM-2 (MUST): npm package construction and release proof remain package-maintainer behavior under PRDs 10 and 16; they do not reserve registry identifiers or public commands.
- R-GRAM-3 (MUST): noncurrent package-operation spellings fail with migration guidance and never dispatch hidden compatibility behavior.

### Run-Id and Flag Ergonomics (R-RUNID, R-FLAG)

- R-RUNID-1 (MUST): run identifiers keep their sortable internal form, but every `--run-id` acceptor resolves an unambiguous prefix, and a `--last` alias selects the most recent run for the resolved project; an ambiguous prefix fails listing the candidates.
- R-FLAG-1 (MUST): `--repo-root` resolves the target from explicit input or the nearest valid declarative project identity/config and Store binding. A legacy local manifest is a classification input only. `--store-root` defaults to the platform user Store and rejects project-contained roots or symlink aliases under PRD 38. Neither override permits a local state fallback.
- R-FLAG-2 (SHOULD): command convenience defaults may come from `.make-docs/config.yaml`, with explicit flags always overriding; config remains presentation and convenience, never resource, operation, lifecycle, or routing authority, consistent with [24-project-configuration-and-convention-overlay.md](24-project-configuration-and-convention-overlay.md).
- R-FLAG-3 (MUST): a write command of the operation registry refuses an option that its help does not list. The refusal names the command and the option, says that the command changed nothing, and gives one next step: the `--help` of that command. It ends with exit code 1, and it comes before the command reads the Store or the project, so it writes nothing. The rule holds for each write command: a command that the shared option parser of the registry groups serves is checked against the option list of its help, before its options are parsed, and a write command with a parser of its own refuses an unknown option in that parser. So `make-docs work add "x" --dry-run` ends with an error and adds no quick item. Each option that the help of a command lists keeps its meaning. A read command of the shared option parser is not checked by this rule: it changes nothing, and it still drops an option that it does not know. An MCP tool input is checked by the input schema of its operation: each write operation of the registry has a strict input schema, so it refuses an input field that it does not know.

### Noise (R-NOISE)

- R-NOISE-1 (MUST): the Node SQLite ExperimentalWarning is suppressed by a targeted process-warning filter at CLI entry that matches only that warning; never a blanket suppression.

### Hint Retirement (R-FIX)

- R-FIX-2 (MUST): CLI rendering derives resume guidance from the current bounded lifecycle run state. It never reconstructs state from evidence references, never renders guidance for a completed, failed, or abandoned run, and never interprets legacy `playbook_runs`; this PRD owns command and presentation projection while PRD 38 owns Store schemas.

### Installed Harness Compatibility (R-SEQ)

- R-SEQ-1 (MUST): direct installed-harness checks execute only against current generated-package content and CLI grammar. No check invokes an incompatible package or command form.
- R-SEQ-2 (MUST): machine-read installed-harness evidence uses current v2 dependency-block fixtures, canonical resource and lifecycle grammar, `probe`-based checks, and `--json` output.

### Verification (R-TEST)

- R-TEST-3 (MUST): a paused lifecycle run carries only its current checkpoint guidance; a completed, failed, or abandoned run carries no resume hint; evidence references remain unchanged.
- R-TEST-4 (MUST): render invariance — `--json` output and non-TTY default output are byte-identical to canonical operation results modulo explicitly additive fields; MCP tool derivation parity holds.
- R-TEST-5 (MUST): resource grammar — list output is URI-sorted, raw read emits only bytes, JSON read returns the versioned envelope, origin selection is explicit, invalid identities fail without mutation, and native MCP parity holds where supported.
- R-TEST-6 (MUST): lifecycle grammar — start, show, list, checkpoint, pause, resume, attach-evidence, complete, fail, and abandon return typed results and successful mutation receipts; an unavailable Store returns typed `run-capture-unavailable`, proves no capture, and implies no retry, while the caller's external lifecycle workflow may continue unless its gate directly requires Store capture; Playbook/package identifiers remain absent.

Code anchors:

- `packages/cli/src/run/cli.ts`
- `packages/cli/src/operations/types.ts`
- `packages/cli/src/operations/registry.ts`
- `packages/cli/src/operations/lifecycle/index.ts`
- `packages/cli/tests/mcp-derivation.test.ts`
- `packages/cli/tests/consistency.test.ts`

## Contracts and Data

The named paths, schemas, state records, metadata fields, and evidence shapes in Requirements are normative contracts for this capability.
## Integrations

This capability integrates with the adjacent current authorities linked from Requirements and Source Anchors; those authorities remain owners of their own boundaries.
## Rebuild Notes

A rebuild must preserve the requirement identifiers, stable semantic anchors, ownership boundaries, and failure-safe behavior stated here. Implementation evidence does not silently weaken this authority.

## Reviewed Skill Adoption Commands

- R-SKILL-ADOPT-CMD-1 (MUST): only `make-docs setup skills` accepts `--adopt-existing <csv>` and the associated `--review <digest>`. Every adoption name must identify a selected first-party Skill in the effective registry. Ordinary `setup` supports the bundled Skill choices but does not gain adoption flags. Unknown or unselected names, `--review` without adoption, and adoption combined with `--remove` are invalid.
- R-SKILL-ADOPT-CMD-2 (MUST): `setup skills --adopt-existing <csv> --dry-run` is read-only, including the Store. It shows the selected Skills, scope/tools, complete existing/desired file inventory, file/link identities, source/package identity, proposed replacements and backups, ownership changes, blockers, and review digest. It creates no backup, directory, receipt, or operation intent.
- R-SKILL-ADOPT-CMD-3 (MUST): non-interactive adoption apply requires the matching `--review <digest>`; `--yes` alone is insufficient. Interactive review and confirmation bind to the same plan and do not require a duplicate confirmation. Under the operation lock, apply rechecks scope, tools, source/input bytes, complete inventory, selections, package identity, and Store ownership before mutation. Stale or incomplete review fails safely.
- R-SKILL-ADOPT-CMD-4 (MUST): reviewed differences and missing files within the known declared file set may be reconciled with recoverable preservation of replaced bytes. Unknown extras, unsafe links, conflicting copies, or another owner block adoption. Output explains the material effect and safe next action; a matching name is not ownership proof.
- R-SKILL-ADOPT-CMD-5 (MUST): completion distinguishes file changes from ownership changes. Adoption with identical desired bytes still records ownership through the existing Store operation service. Required recording failure or incomplete verification must not return an adopted/successful claim.
- R-SKILL-ADOPT-CMD-6 (MUST): expose pending work and safe recovery through existing `project state status` and `project state recover` behavior. Reuse [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) for file/exposure ownership and [PRD 38](38-global-store-and-project-state.md) for durable state. Do not add another command family or local operational fallback.

## Requirement History

### 2026-09-24 — W22 R0 P8 Authentic Schema-1 Router Reopening

- Affected requirement or section: `Command Compatibility and Upgrade Safety (R-MIG)` and `Verification and Testability (R-TEST)`
- Previous contract: Plain setup promised a reachable v1 upgrade, but the P8 proof used current managed-block routers or an already-current live project. It did not prove the direct transition from authentic schema-1 whole-file routers.
- Replacement contract: Plain setup performs that direct reviewed upgrade in one command, immediate repeat is a no-op, and an authentic older-package fixture plus one three-platform installed candidate owns the transition proof.
- Rationale: A synthetic manifest downgrade cannot prove that the public command accepts the file form shipped by an older package.
- Source: [W22 R0 P8 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/08-router-ownership-and-reviewed-reinstall-repair.md)

### 2026-09-23 — W22 R0 P8

- Affected requirement or section: `Setup Command Contract`
- Previous contract: Setup was the state-aware entry for fresh and recoverable installs, while removal and backup were separate flows, but the public command contract did not define the next plain-setup action after a completed reviewed removal.
- Replacement contract: Plain setup recognizes the completed removal and verified backup for the same checkout, shows a new reviewed install plan with exact router-block effects, and applies it without an unavailable command, manual Store edit, or unrelated-router quarantine.
- Rationale: The supported recovery entry must expose an action that can change the current condition. Internal disposition names cannot substitute for a reachable public flow.
- Source: [W22 R0 P8 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/08-router-ownership-and-reviewed-reinstall-repair.md)

### 2026-09-21 — W23 R0 P5 Cache Operation Admission

- Affected requirement or section: The Operation Registry and Shared Core; Registry Cohesion and Operation Admission.
- Previous contract: The registry contained the Store-free `work.backlog.snapshot` operation but no public operation for optional backlog-review cache lookup or writing.
- Replacement contract: P5 must activate separate `work.backlog-cache.lookup` and `work.backlog-cache.write` operations with read-only and write access classes. One shared internal cache service owns their deterministic logic. The preflight decision alone does not make either operation active.
- Rationale: The split permits least-access cache reuse and keeps Store classification, CLI, MCP, and typed fallback behavior inside the existing operation system.
- Source: Owner-accepted W23 R0 P5 preflight decision in [PRD 51](51-backlog-review-and-reporting.md) and the [P5 work record](../work/2026-09-18-w23-r0-backlog-review-and-reporting/05-incremental-review-cache-and-data-access.md).

### 2026-09-18 — W22 R0

- Affected requirement or section: `Setup Command Contract`, `Operation Registry and Shared Core`, `Installation State Commands`, `Setup Coordination and Scoped Stops`, `Registry Evolution and Resource Operations`, and `Checkout Path Update and Safety Stop`
- Previous contract: Setup, registry admission, resource operations, checkout updates, and safety stops had strong local rules but no single current rule that kept setup thin and prevented update or stop behavior from changing identity or ownership.
- Replacement contract: Setup coordinates shared operations; registry membership changes only through approved work; resource reads remain Store-free; path updates and safety stops cannot rewrite identity, ownership, or repair choices.
- Rationale: Public commands must enforce the accepted identity and authority model instead of becoming an alternate recovery writer.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-17 — W19 R2 P4 Implementation

- Affected requirement or section: `R-SURF`, `R-RUN`, `R-PERF-VALIDATE`, and `R-TEST`
- Previous contract: `performance.evidence.validate` was admitted but pending with no active handler.
- Replacement contract: `performance.evidence.validate` is active through one read-only TypeScript core, a canonical CLI command, a derived MCP tool, stable diagnostics, and the separate canonical agent method.
- Rationale: The owner supplied separate implementation authority after the decision-only admission commit.
- Source: [W19 R2 P4 work record](../work/2026-08-14-w19-r2-performance-evidence-governance/04-optional-validator-operation.md)

### 2026-09-17 — W19 R2 P4 Admission

- Affected requirement or section: `R-SURF`, `R-RUN`, `R-PERF-VALIDATE`, and `R-TEST`
- Previous contract: Performance evidence validation was outside the admitted registry inventory and had no CLI, MCP, agent-method, rule-catalog, or proof-state contract.
- Replacement contract: `performance.evidence.validate` is the twenty-fifth nonlegacy identifier and remains pending until W19 R2 P4 activates it. One deterministic core projects through CLI and MCP. Canonical installed instructions provide the agent method. Focused mapping and proof-state tests keep the two methods honest.
- Rationale: The product needs a repeatable low-cost structural check and a useful CLI-absent path without allowing either method to claim the other method ran or to make product decisions.
- Source: owner-approved W19 R2 P4 direction and the [active W19 R2 backlog](../work/2026-08-14-w19-r2-performance-evidence-governance/00-index.md)

### 2026-09-14 — W19 R6 P3

- Affected requirement or section: setup command model, method eligibility, and installed-harness compatibility.
- Previous contract: Production setup loaded dynamic support facts and could return a generic rerun action for an unavailable method.
- Replacement contract: Setup uses only PRD 28 static adapter declarations, reports exact current or blocked state, and keeps Store-free resource reads available without harness access.
- Rationale: The command model must give one executable next action and cannot depend on facts that normal setup cannot create.
- Source: [P3 design](../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md) and [P3 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/03-static-harness-adapters-and-conformance-retirement.md)

### 2026-09-15 — W19 R7

- Affected requirement or section: `Setup Command Contract`, `Installation State Commands`, and `Verification and Testability`
- Previous contract: Repeat setup reported pending work and recovery had resume and rollback modes, but setup could ask all questions before it found the pending operation and the error path could recommend resume without checking plan completeness.
- Replacement contract: All setup entries stop before questions when recovery owns the checkout. One shared action rule offers only proved actions. Safe failure detail appears in human, JSON, and MCP results, and package tests cover both recovery shapes and Skills interview parity.
- Rationale: The installed CLI collected a full interview and then gave a resume command that its own recovery service rejected.
- Source: [W19 R7 design](../designs/2026-09-15-setup-interview-and-recovery-correction.md) and [plan](../plans/2026-09-15-w19-r7-setup-interview-and-recovery-correction/00-overview.md)

### 2026-09-12 — W19 R6

- Affected requirement or section: `Top-Level Structure`, `Setup Command Contract`, `The Operation Registry and Shared Core`, `Current Run Surface`, and `Verification and Testability`
- Previous contract: setup had no machine subcommand, fresh flow was capability-led, and operation metadata carried only a broad mutation class.
- Replacement contract: `setup system` owns machine harness support, the project flow is state-aware, and registry access metadata drives Store sessions and bounded harness exposure.
- Rationale: one clear setup experience needs an exact machine boundary and truthful permission behavior for each operation.
- Source: [Unified Setup and Harness Access](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/00-overview.md)

### 2026-08-08 — Not assigned

- Affected requirement or section: `Consolidated capability ownership`
- Previous contract: Current requirements were also represented by standalone editorial PRDs 41.
- Replacement contract: The applicable current requirements are inline in this authority and its linked product owners; the standalone editorial records are retired from the active set.
- Rationale: Active PRDs own product subjects and do not preserve editorial operations as product authority.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)


### 2026-08-08 — W18 R11

- Affected requirement or section: `Document identity and current authority`
- Previous contract: The capability was represented as a standalone editorial change record whose title and structure described how the PRD set was modified.
- Replacement contract: This document now states the current CLI command grammar, reusable operation registry, and human/agent rendering boundary inline as product authority.
- Rationale: Active PRDs describe the current product shape; editorial operations belong in plans, work, and history.
- Source: [CLI command model design](../designs/2026-07-01-cli-command-reorganization-and-operation-registry.md)

### 2026-08-14 — W19 R1

- Date: 2026-08-14
- Coordinate: W19 R1
- Affected requirement or section: `Scope, Boundaries, and Runtime Invariants`, `Top-Level Structure`, `The Operation Registry and Shared Core`, `Current Run Surface`, `Registry Cohesion and Operation Admission`, `Verification and Testability`, `Human Experience and Compatibility Grammar`, and `Verification`
- Previous contract: The registry projected every operation through `run`, Playbook steps were a third surface, current grammar included Run Playbook and Playbook package compilation/ship operations, and the PRD authority validator exempted the old documentation archive path.
- Replacement contract: Canonical registry projections include top-level resource list/read, project surface ensure, and bounded lifecycle run operations; native MCP resource parity shares the resource resolver where supported; Playbook and Protocol operations/packages are absent; lifecycle mutations return typed Store receipts over general run/evidence records; and the validator's managed-archive exemption follows `.make-docs/archive/**`.
- Rationale: CLI and operation-registry authority must match the accepted smaller v2 product boundary while preserving deterministic human/agent parity.
- Source: [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

### 2026-08-17 — W19 R1 P3

- Date: 2026-08-17
- Coordinate: W19 R1 P3
- Affected requirement or section: `R-SCOPE-1`, `R-TOP-1`, `R-REG-1` through `R-REG-3`, `R-SURF-2` through `R-SURF-3`, `R-RUN-1`, `R-SEQ-4`, and `R-TEST-4` through `R-TEST-5`
- Previous contract: The registry did not state the finite active and pending inventory. The target-state legacy absence rule also did not state the safe staged compatibility exception.
- Replacement contract: P3 owns a 24-identifier nonlegacy inventory with exact active and pending states. P3 also freezes the separate legacy baseline. P4, P6, and P7 activate their handlers. P5 and P8 own the legacy stop and removal sequence.
- Rationale: The approved decisions make adapter parity finite and prevent both false handler claims and partial legacy removal.
- Source: [W19 R1 P3](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/03-operation-registry-cli-and-mcp.md)

### 2026-08-30 — W19 R1 P6

- Affected requirement or section: `Current Run Surface (R-RUN)`
- Previous contract: the registry defined the lifecycle identifiers and transport projections, but it did not state the exact paused and terminal transition behavior that both transports must preserve.
- Replacement contract: the CLI and MCP adapters share the accepted PRD 38 lifecycle matrix and return the same typed invalid-transition result.
- Rationale: one transport-neutral rule prevents CLI and MCP behavior from drifting while P6 activates the ten lifecycle operations.
- Source: accepted owner decision `P6-TRANSITIONS` in W19 R1 P6.

### 2026-08-30 — W19 R1 P6 safety design

- Affected requirement or section: `Command Compatibility and Upgrade Safety (R-MIG)` and `Verification and Testability (R-TEST)`
- Previous contract: setup detected pre-v2 state, but registry authority did not define checkpoint-9 Store classification, its atomic journal boundary, or the result of repeated project receipt-projection failure.
- Replacement contract: setup stops on unsafe Store classifications; one SQLite transaction commits the checkpoint-9 schema, version, and internal journal row; the project receipt is a recoverable journal projection; two projection failures return a typed stop result; and no operation identifier changes.
- Rationale: CLI setup must expose a deterministic failure without weakening the shared registry and MCP identity contract.
- Source: accepted owner decision `P6-SAFETY-DESIGN` in W19 R1 P6.

### 2026-09-09 — W19 R3

- Affected requirement or section: R-MIG, R-STATE, R-FLAG, R-TEST
- Previous contract: Setup projected a local checkpoint-9 receipt and retried twice. Root discovery depended on a local operational manifest. No installation state status/recovery command was defined.
- Replacement contract: Setup uses Store-only operation records. Typed project state status and recovery share CLI/MCP behavior. Target resolution uses declarative identity and Store bindings. The owner accepted this target with the work backlog on 2026-09-09 and then authorized implementation.
- Rationale: Make Docs tool state needs one Store authority. Project knowledge remains local.
- Source: [Store-owned installation and migration state design](../designs/2026-09-09-store-owned-installation-and-migration-state.md) and [W19 R3 plan](../plans/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-overview.md).

### 2026-09-09 — W19 R3 Store Cleanup Scope

- Affected requirement or section: R-SELF-1
- Previous contract: Tool uninstall removed the global Store with the CLI, including the remote-execution case without a persistent binary.
- Replacement contract: Tool uninstall preserves the Store by default. Store removal requires the separate explicit `--remove-store` choice and PRD 38's reviewed cleanup safeguards. `--yes` alone does not select Store removal.
- Rationale: CLI removal and Store deletion have separate authority. Retained installation, recovery, and legacy records must not be lost through a binary-only removal request.
- Source: [PRD 38 R-LIFE-1](38-global-store-and-project-state.md#backup-uninstall-and-upgrade-r-life), [accepted Store design](../designs/2026-09-09-store-owned-installation-and-migration-state.md), and [W19 R3 implementation evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md#implementation-evidence-running).

### 2026-09-09 — W19 R4

- Date: 2026-09-09
- Coordinate: W19 R4
- Affected requirement or section: Persona and Layout Commands (R-LAYOUT).
- Previous contract: Project commands did not define effective Persona discovery or a reviewed permanent layout change sequence.
- Replacement contract: The project domain defines Persona list and layout preview, prepare, apply, and verify with one registry contract and explicit Store-writing preparation.
- Rationale: Provide a repeatable public command path without local migration plans or ambiguous completion.
- Source: [Project Assets and Persona Discovery](../designs/2026-09-09-project-assets-and-persona-discovery.md), [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md). Delivery is tracked by the single-phase R4 backlog; runtime implementation has not started.

### 2026-09-09 — W19 R5

- Affected requirement or section: `Reviewed Skill Adoption Commands`
- Previous contract: Setup-skills selection and managed updates had no explicit review-bound adoption flags for existing unowned first-party copies.
- Replacement contract: Setup skills offers named selected-first-party adoption with a read-only digest review, bound apply, preservation/blockers, and Store-backed ownership/recovery.
- Rationale: Owners must review the combined file and ownership effect before local content becomes managed.
- Source: [First-Party Skills and Managed Adoption design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md) and [W19 R5 plan](../plans/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-overview.md).

### 2026-09-14 — W19 R6 P2

- Affected requirement or section: `Setup Command Contract` and `Verification and Testability`
- Previous contract: P1 added `setup system` and internal method selection, but `--yes` and `--dry-run` could proceed without explicit method input and production setup did not consume the central registry.
- Replacement contract: canonical per-harness method flags, one exact screen order, machine-only scope, dry-run parity, central registry loading, project intent writing, repeat state, and actionable blockers are required.
- Rationale: automation and agents need the same complete choices and results as the interactive flow.
- Source: [corrected W19 R6 design](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 P2 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/02-corrective-production-path-and-acceptance.md)

### 2026-09-16 — W19 R8

- Affected requirement or section: `Setup Command Contract`, `Command Compatibility and Upgrade Safety`, `Installation State Commands`, `Verification and Testability`, and `Human Rendering and Agent Invariance`
- Previous contract: Setup ordered machine before project work and required useful blockers, but one late subplan refusal could stop the whole group, method availability could disagree with its own executable check, Store absence could broaden into a task stop, and unsupported MCP clients had no focused path.
- Replacement contract: Setup uses independent subplans, complete prerequisite classification, exact verifier detail, `--generic-mcp-client <label>`, four typed Store access results, scoped agent retry, repeat-safe upgrade, and a Store-independent remediation rule. One exact installed package proves the full path.
- Rationale: The observed setup, focused system setup, and agent task formed a closed loop with no valid exit.
- Source: [W19 R8 design](../designs/2026-09-16-store-access-bootstrap-and-remediation.md) and [plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)

### 2026-09-18 — W19 R2 P5 Registry Reconciliation

- Affected requirement or section: `R-SURF-2`, `R-SURF-3`, `R-RUN-1`, and `R-TEST-5`
- Previous contract: Current requirements still described the original lifecycle, UAT, and project-surface operations as pending and retained obsolete active and pending counts after their owner phases activated them.
- Replacement contract: The original 24-operation cohort and `performance.evidence.validate` are all active. Later admitted operations extend the complete registry. Current tests must prove the stable cohort, the extended inventory, and no remaining pending entry.
- Rationale: Current PRD authority must match the admitted registry and its accepted implementation. Historical admission records remain unchanged.
- Source: owner-approved W19 R2 P5 final correction attempt and independent review task `01a0b4b4-1e12-7cd0-95ee-51f2305c398a`.

### 2026-09-26 — W18 R16

- Affected requirement or section: `R-PRD-AUTH-1`, `R-PRD-AUTH-3`, `R-PRD-AUTH-5`, and `R-PRD-AUTH-7`
- Previous contract: The validator read JSON, JSONL, YAML, and YML files across the project and treated their authority-like fields as possible current PRD authority.
- Replacement contract: The validator reads active PRD Markdown and supported live Markdown authority links and frontmatter fields. No standalone structured file is in scope until product authority names its path and schema.
- Rationale: Extension and field-name matching made stored project evidence part of an authority scan. The reported full-project run could not return a result.
- Source: [PRD Authority Source Scope](../designs/2026-09-26-prd-authority-source-scope.md)

### 2026-09-27 — W18 R16

- Affected requirement or section: `R-PRD-AUTH-1`, `R-PRD-AUTH-7`, and `R-PRD-AUTH-8`
- Previous contract: All Markdown under `docs/` was read to find current-authority claims. The P2 full-project run read stored Markdown evidence under `implementation-evidence/`.
- Replacement contract: Markdown under `docs/` remains eligible except paths beneath directory segments named `evidence` or `implementation-evidence`. The validator prunes those directories before traversal and reads. Standard and custom live Markdown paths remain in scope.
- Rationale: Stored evidence is not a current PRD authority source. Path selection avoids unrelated reads while preserving checks in live documents.
- Source: [PRD Authority Source Scope](../designs/2026-09-26-prd-authority-source-scope.md)

### 2026-09-28 — W18 R16

- Affected requirement or section: `R-PRD-AUTH-1`, `R-PRD-AUTH-7`, and `R-PRD-AUTH-8`
- Previous contract: P3 excluded two evidence directory names from a recursive `docs/**/*.md` scan. It did not use the existing document path shapes or generated-document frontmatter to establish source role.
- Replacement contract: Select canonical working paths and exact declared custom paths first. Then read bounded frontmatter and check the selected document's role before reading an eligible body. Preserve an older-document path when frontmatter is absent. Store state cannot grant source status.
- Rationale: Storage folder names are incidental. A copied YAML header can match a working source. Source location and metadata must work together without making unrelated stored copies eligible.
- Source: [PRD Authority Source Scope](../designs/2026-09-26-prd-authority-source-scope.md)

### 2026-10-04 — W25 R0 P4

- Date: 2026-10-04
- Coordinate: W25 R0 P4
- Affected requirement or section: `R-REG-7`, `R-REG-8`, and `The Operation Registry and Shared Core`
- Previous contract: Descriptors had no optional outer Store-admission field or paired MCP App URI and result-schema contract. Generic result narration could include the full client payload.
- Replacement contract: Required Store admission remains the default. Only read-only Store-read composites may defer outer admission. MCP App descriptors pair a versioned UI URI with a result schema. The adapter validates and preserves the strict result without generic full-payload narration.
- Rationale: Backlog open and refresh must use the existing registry, useful model-visible output, complete client data, and unchanged access policy. Optional cache reuse cannot block current source facts.
- Source: [P4 work](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/04-backlog-profile-tools-and-ui-resource.md), [PRD 25 admission contract](25-typescript-runtime-cli-mcp-operation-boundaries.md#current-caller-and-generic-mcp-admission), and [PRD 51 live MCP App requirements](51-backlog-review-and-reporting.md#live-mcp-app)

### 2026-10-23 — W26 R0 P2

- Affected requirement or section: R-REG, R-CORE, and R-SURF-4.
- Previous contract: The registry declared access, while the prior MCP caller proof chain still ran on each Store call.
- Replacement contract: The shared core checks a current connection key and grants before Store entry. Adapters only carry context. Cache operation IDs stay stable.
- Rationale: One admission path keeps profile exposure separate from authority.
- Source: [W26 access design](../plans/2026-10-09-w26-r0-shared-access-and-data-foundation/01-access-trace-and-design.md).

### 2026-10-23 — W26 R1 MCP tool names

- Affected requirement or section: R-MIG-3.
- Previous contract: MCP tool names came from a mechanical conversion of registry IDs.
- Replacement contract: Each admitted operation has one explicit, unique MCP name in a checked map. Registry IDs and CLI names stay stable. Old MCP names have no aliases.
- Rationale: The owner asked for short, clear MCP names while keeping one operation registry.
- Source: [W26 R1 name contract](../plans/2026-10-23-w26-r1-mcp-tool-names/01-name-contract.md).

### 2026-10-24 — W27 R0 P4

- Affected requirement or section: `R-SETUP-4`, `R-SETUP-9`, `R-SETUP-20` through `R-SETUP-22`.
- Previous contract: project apply began only after a valid machine result, and a single blocked selected MCP harness stopped setup before project apply. The non-interactive method list named only Codex and Claude Code.
- Replacement contract: a safe pre-mutation MCP block can leave that harness pending while reviewed project work completes. Results remain separate by project and harness. Selected methods control exact native entries, and a one-time manual path can provide a working entry for later verification.
- Rationale: a user can finish independent project setup and see the exact remaining MCP action without mistaking partial work for a connected harness.
- Source: [W27 R0 P4 setup completion plan](../plans/2026-10-24-w27-r0-github-copilot-support/04-setup-completion-and-205-readiness.md).

### 2026-10-31 — W22 R1

- Date: 2026-10-31
- Coordinate: W22 R1
- Affected requirement or section: Checkout Path Update and Safety Stop (R-CHECKOUT); Installation State Commands (R-STATE).
- Previous contract: A verified move could update path lookup facts after identity and content checks. Public stateless preview/apply commands, separate-checkout routing, and an atomic Store-only receipt were not defined.
- Replacement contract: Explicit checkout-move IDs and CLI/MCP names bind source and both paths. Apply uses Store-write/project-read access and commits path/evidence/receipt together without project or ledger mutation.
- Rationale: A renamed checkout needs a safe product path with stable identity. Setup must not fall into a fresh install or a broader installation write.
- Source: [Checkout move plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/02-setup-path-move-flow.md) and [authority work](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/01-authority-and-ownership.md).


### 2026-11-13 — W22 R2

- Date: 2026-11-13
- Coordinate: W22 R2
- Affected requirement or section: Setup Command Contract (R-SETUP); Installation State Commands (R-STATE).
- Previous contract: Setup had no explicit portable adoption flag or non-interactive conflict policy, and dry-run parity did not cover unresolved file conflicts.
- Replacement contract: `setup --adopt` and `--conflicts keep|overwrite` provide reviewed adoption choices. Dry run and apply share blockers. Status and checkout preview name the adopt route.
- Rationale: A second machine needs a safe non-interactive path with a reliable preview.
- Source: [Portable checkout adoption plan](../plans/2026-11-13-w22-r2-portable-checkout-adoption/02-prd-authority.md).

### 2026-11-21 — W29 R0 and W30 R0

- Affected requirement or section: R-RUN-1, R-RUN-2, R-RUN-4, and the work domain bound in Current Run Surface.
- Previous contract: The `run work` surface held only the identity resolver and evidence operations. No `run factory` surface existed. Readiness derivation was not a registry operation.
- Replacement contract: `run work` adds the work queue operations. `run factory` adds check-and-save factory operations that never launch, schedule, or message anything. Deterministic work queue readiness is an admitted operation.
- Rationale: The work store and the factory need one operation core for CLI and MCP callers.
- Source: [W29 R0 plan](../plans/2026-11-21-w29-r0-work-store/00-overview.md) and [W30 R0 plan](../plans/2026-11-21-w30-r0-factory/00-overview.md).

### 2026-11-22 — W29 R0 P1

- Affected requirement or section: R-RUN-4.
- Previous contract: the work queue had eight operations, ending with `work.queue.export`.
- Replacement contract: `work.queue.add` joins them. It adds a quick item, which lives only in the work store.
- Rationale: the owner chose Store-only quick items. A Store-only item has no file for sync to import, so it needs its own add operation.
- Source: [PRD 52](52-work-store-and-work-queue.md) and [W29 R0 P1 work](../work/2026-11-21-w29-r0-work-store/01-record-model-and-rule-catalog.md).

### 2026-11-22 — W31 R0

- Affected requirement or section: new `Project Doctor Commands (R-DOCTOR)`.
- Previous contract: no command checked or fixed project files as a whole.
- Replacement contract: `project doctor check` reports findings with a review digest, and `project doctor fix` applies only the reviewed changes. The first check is `task-id-case`.
- Rationale: any Make Docs project needs one reviewed way to find and fix project problems.
- Source: [Task ID case and project doctor design](../designs/2026-11-22-task-id-case-and-project-doctor.md) and [W31 R0 plan](../plans/2026-11-22-w31-r0-task-id-case-and-project-doctor/00-overview.md).

### 2026-11-22 — W32 R0

- Affected requirement or section: R-TOP-1 and new `Project List and Store Maintenance Commands (R-STORE-CMD)`.
- Previous contract: no command listed the projects that the Store knows, and no command maintained the Store.
- Replacement contract: `project list`, `setup store check`, and `setup store clean`.
- Rationale: a person can see every project and keep the Store small and healthy without reading tables.
- Source: [Store review and maintenance design](../designs/2026-11-22-store-review-and-maintenance.md) and [W32 R0 plan](../plans/2026-11-22-w32-r0-store-review-and-maintenance/00-overview.md).

### 2026-11-22 — W33 R0

- Affected requirement or section: R-TOP-1, R-TOP-3, R-RUN-1, R-RUN-4, R-MIG-1, R-MIG-3, and new `Command and Tool Naming (R-NAME)`.
- Previous contract: seven top-level commands with `run` as the operation root; each Wave placed its commands; MCP names came from a hand-picked map; renamed commands had no aliases.
- Replacement contract: eleven capability groups with `run` retired as a root; one naming rule for CLI paths and MCP names, checked by one name catalog; old names stay aliases for two minor releases, then return `command-renamed` for one more.
- Rationale: the owner rated the inconsistent command tree a very serious problem (register D-065) and chose to retire `run` and keep old names working for a set time.
- Source: [Command tree and tool names design](../designs/2026-11-22-command-tree-and-tool-names.md) and [W33 R0 plan](../plans/2026-11-22-w33-r0-command-tree-and-tool-names/00-overview.md).

### 2026-11-22 — W33 R0 P1

- Affected requirement or section: R-NAME-2 and R-RUN-1.
- Previous contract: R-NAME-2 had every path end with a verb, with no rule for `check`. R-RUN-1 called the planned factory commands active and left out the current `run work backlog snapshot`, `run work backlog-cache lookup` and `write`, and `run backlog review open` and `refresh` paths.
- Replacement contract: in the `check` group the group word is the verb, so a `check` path ends with its object, such as `make-docs check prd`. R-RUN-1 lists every current `run` path and calls the work queue and factory commands planned. The W33 R0 P1 name catalog holds every current and new name, and its test checks R-RUN-1 against it.
- Rationale: the name catalog showed that `check prd` broke R-NAME-2 as written and that R-RUN-1 differed from the registry. The owner accepted the catalog names on 2026-11-22.
- Source: [W33 R0 P1](../work/2026-11-22-w33-r0-command-tree-and-tool-names/01-name-catalog-and-rules.md) and its [evidence report](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#p1-name-catalog-and-rules).

### 2026-11-22 — W31 R0 P3

- Affected requirement or section: R-DOCTOR-4 and the doctor CLI table.
- Previous contract: `project doctor fix` needed project write permission and a digest, with no input to name changed files.
- Replacement contract: `fix` also needs Store write permission, accepts an optional `--check-json` (MCP `reviewedFiles`) to name changed files in a stale-review refusal, and has `--dry-run`.
- Rationale: the reviewed write path records each change in the Store, and the owner kept the optional input on 2026-11-22.
- Source: [W31 R0 P3 evidence](../work/2026-11-22-w31-r0-task-id-case-and-project-doctor/evidence.md).

### 2026-11-22 — W32 R0 P4

- Affected requirement or section: R-SURF-1.
- Previous contract: registry operations projected only to `resource`, `project`, or `run`, and `setup` was never a registry operation.
- Replacement contract: registry operations project to their group under R-TOP-1, and `setup store check` and `setup store clean` are registry operations under `setup`.
- Rationale: R-STORE-CMD-1 admitted the Store maintenance operations under `setup`, and R-TOP-1 retired `run` as the only operation root.
- Source: [W32 R0 P4 evidence](../work/2026-11-22-w32-r0-store-review-and-maintenance/evidence.md).

### 2026-11-23 — W33 R0 P4

- Affected requirement or section: R-SCOPE-1, R-NAME-6 (new), R-RUN-1, R-RUN-2, the R-RUN domain bound, R-PRD-AUTH-1, R-PERF-VALIDATE-1, the R-CHECKOUT table, and R-TEST-3.
- Previous contract: R-RUN-1 listed the `run` paths as active commands. R-PRD-AUTH-1 and R-PERF-VALIDATE-1 named `run` paths and `make_docs_` MCP names. The R-CHECKOUT table named `project checkout-move` and `checkout_move_*`. R-TEST-3 tested the `run` root.
- Replacement contract: R-RUN-1 lists the active and planned commands under their groups and says each former `run` path is a hidden alias. R-PRD-AUTH-1 names `make-docs check prd` and `check_prd`. R-PERF-VALIDATE-1 names `make-docs check performance-evidence` and `check_performance_evidence`. The R-CHECKOUT table names `project move` and `project_move_*`. R-TEST-3 tests the five registry groups. New R-NAME-6 holds the shipped-text test, its scanned set and exclusions, and the exact migration-table marker. The name catalog test now fails R-RUN-1 when it names a former `run` path.
- Rationale: W33 R0 P2 retired `run` as a root, so text that named it sent readers to a command that the registry no longer has (register D-065).
- Source: [W33 R0 P4](../work/2026-11-22-w33-r0-command-tree-and-tool-names/04-shipped-text-and-skills.md) and its [evidence report](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#p4-shipped-text-and-skills).

### 2026-11-23 — W33 R0 P5

- Affected requirement or section: R-TOP-4 (new).
- Previous contract: no requirement named help for one command. `--help` after most commands reached the command's own option parser and failed, for example with "`--help` requires a value.", also in released 2.0.9.
- Replacement contract: R-TOP-4 says `--help` or `-h` after any registry command prints its summary, usage, arguments, and options, exits 0, and runs nothing. Group help lists one summary line per command, with flags only in each command's own help. The registry usage line is the help usage line. A former path prints the new command's help, then the alias notice. The owner confirmed R-TOP-4 and the group help style on 2026-11-23.
- Rationale: the W33 R0 command tree promises that people find commands by capability. Help that fails on a command breaks that promise (register D-065).
- Source: [W33 R0 P5](../work/2026-11-22-w33-r0-command-tree-and-tool-names/05-acceptance.md) and its [evidence report](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#p5-acceptance).

### 2026-11-23 — W34 R0

- Affected requirement or section: R-TOP-1 and new `Skill Check Commands (R-SKILL-CHECK)`.
- Previous contract: `project` and `check` had no Markdown style, document relations, or decomposition output commands. Three first-party Skills ran Python scripts for these checks.
- Replacement contract: `project` also owns Markdown style and document relations, and `check` also owns decomposition output. R-SKILL-CHECK admits `decomposition.output.validate`, `project.relations.list`, `project.markdown-style.validate`, and `project.markdown-style.repair` with their access, inputs, output, and shared rule IDs. Their CLI paths, MCP names, registry table, and R-RUN-1 entry follow the name catalog entries that W34 R0 P1 adds.
- Rationale: the owner's rule puts Skill check logic in the CLI, with the Skill text as its agent form (register D-064).
- Source: [Skill scripts into the CLI design](../designs/2026-11-23-skill-scripts-into-the-cli.md) and [W34 R0 plan](../plans/2026-11-23-w34-r0-skill-scripts-into-the-cli/00-overview.md).

### 2026-11-23 — W34 R0 P1

- Affected requirement or section: R-RUN-1, R-SKILL-CHECK-1, R-SKILL-CHECK-5, and the new `Skill Check Commands (R-SKILL-CHECK)` table.
- Previous contract: R-SKILL-CHECK named the four operations by operation ID only. R-RUN-1 had no `decomposition` command. R-SKILL-CHECK-5 named only `--dry-run` for a repair preview.
- Replacement contract: R-SKILL-CHECK-1 names the CLI path and MCP name of each operation, and a table lists the canonical CLI and MCP tool of each, with the inputs `--path`, `--apply`, `--dry-run`, `--target-root`, and `--json`. R-RUN-1 lists `decomposition` as an active `check` command. R-SKILL-CHECK-5 says that `project markdown repair` shows the planned changes unless `--apply` is given, as `project paths repair` does. The name catalog test checks the new table against the catalog.
- Rationale: the name catalog must hold a name before a PRD line names it, so these lines land with the W34 R0 P1 catalog entries (register D-064).
- Source: [W34 R0 P1](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/01-cli-operations-and-ported-tests.md) and its [evidence report](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/evidence.md#p1-cli-operations-and-ported-tests).

### 2026-11-23 — W34 R0 P1 Review Fixes

- Affected requirement or section: R-SKILL-CHECK-2 to R-SKILL-CHECK-5.
- Previous contract: R-SKILL-CHECK-2 said that `decomposition.output.validate` reads PRD files through the reader of `prd.authority.validate`. R-SKILL-CHECK-3 to R-SKILL-CHECK-5 named no skipped folders or files, no exact repair preview, and no exit codes.
- Replacement contract: R-SKILL-CHECK-2 says that the check reads PRD sections with its own reader, because it shares no rule with `prd.authority.validate` and that validator has no public reader. This is a recorded departure from the W34 R0 plan. R-SKILL-CHECK-3 names each skipped `docs/assets/` folder that is not a Persona. R-SKILL-CHECK-4 and R-SKILL-CHECK-5 skip the `project paths validate` protected folders, router files, and files with a managed block, show each exact repair change, and use the exit codes of `project paths validate` and `project paths repair`.
- Rationale: an independent review of W34 R0 P1 found that the repair changed managed router blocks and could reach `node_modules`, that the PRD reader rule could not be met as written, and that the preview did not show the exact change (register D-064).
- Source: [W34 R0 P1](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/01-cli-operations-and-ported-tests.md) and its [evidence report](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/evidence.md#p1-cli-operations-and-ported-tests).

### 2026-11-23 — W29 R0 P4

- Affected requirement or section: R-RUN-1.
- Previous contract: R-RUN-1 listed `work status`, `sync`, `next`, `claim`, `release`, `report`, `close`, `export`, and `add` as planned `work` commands.
- Replacement contract: the nine work queue commands are active `work` commands, with MCP names `work_status` to `work_add` under R-RUN-4.
- Rationale: W29 R0 P4 admitted the nine operations in the registry.
- Source: [W29 R0 P4 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-work-queue-operations)

### 2026-11-23 — D-067 Part A

- Affected requirement or section: R-SKILL-CHECK-4.
- Previous contract: `project.markdown-style.validate` skipped files that hold a `<!-- make-docs:begin -->` managed block, and the code skipped any file whose text contained the marker anywhere.
- Replacement contract: a file is skipped only when one of its lines is a begin or end marker on its own. A file that only names the marker in prose or inline code is checked.
- Rationale: the owner chose on 2026-11-23 to skip only files that hold a real managed block (register D-067 Part A), so a skip reason states a true cause.
- Source: [D-067](03-open-questions-and-risk-register.md)

### 2026-11-23 — W29 R0 P4 Second Pass

- Affected requirement or section: R-REG-EVOLVE-2 and the `make-docs resource` command lines.
- Previous contract: `resource read` accepted only `make-docs://system/...` URIs and never opened a Store session.
- Replacement contract: `resource read` also accepts `make-docs://project/<project>/` URIs, which open their own read-only Store session. System reads stay Store-free and keep `store: none`.
- Rationale: W29 R0 P4 T10 and T11 built the project URI reads that PRD 52 R-WORK-URI-5 requires.
- Source: [W29 R0 P4 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-second-pass)

### 2026-11-23 — W29 R0 P4 Second Pass Review Fixes

- Affected requirement or section: R-REG-EVOLVE-2.
- Previous contract: R-REG-EVOLVE-2 did not say whose harness grant a project URI read uses.
- Replacement contract: the grant of the folder where the agent works decides; a Store read grant there allows every project URI; a folder that is not a project is refused clearly, with no setup step for it.
- Rationale: an independent review of the W29 R0 P4 second pass. The rule is new behavior.
- Source: [W29 R0 P4 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-second-pass-review-fixes)

### 2026-11-23 — W29 R0 P5

- Affected requirement or section: R-DOCTOR-2 and new R-DOCTOR-8.
- Previous contract: the doctor had one check, `task-id-case`.
- Replacement contract: the doctor also has `phase-status-line`, which proposes a status line for an older phase file whose tasks are all checked, and which never touches a path on the sync hold list.
- Rationale: the owner decision of 2026-11-23 on W29 R0 P4 review finding 7 asked for explicit status lines, so the all-tasks-checked fallback is needed less over time (W29 R0 P5 T10).
- Source: [W29 R0 P5 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p5-agent-twin-and-config)

### 2026-11-23 — W29 R0 P6

- Affected requirement or section: R-DOCTOR-2 and new R-DOCTOR-9.
- Previous contract: the doctor had two checks, `task-id-case` and `phase-status-line`. A phase file whose status line still said active under a completed index had no doctor check, and the work queue told it to close as superseded.
- Replacement contract: the doctor also has `phase-open-under-completed-index`. Its fix sets the status line to `completed` only when every task in the phase is checked; otherwise the finding is report only. It never touches a path on the sync hold list. The index status still does not close its phases.
- Rationale: the owner's decision of 2026-11-23 on W29 R0 P6 FOLLOW-UP-P6-CLOSED-PARENT, option B: keep the no-cascade rule, give a done phase the right next action, and give the doctor a reviewed fix for the files.
- Source: [W29 R0 P6 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#follow-ups)

### 2026-11-23 — W30 R0 P3

- Affected requirement or section: R-RUN-1.
- Previous contract: R-RUN-1 listed `factory status`, `tools save`, `workflow save`, `workflow show`, `workflow list`, `proof save`, `assignment start`, `assignment update`, `assignment list`, and `restore` as planned `factory` commands.
- Replacement contract: the ten factory commands are active `factory` commands, with MCP names `factory_status` to `factory_restore` under R-RUN-4, in the `factory` MCP profile.
- Rationale: W30 R0 P3 admitted the ten operations in the registry.
- Source: [W30 R0 P3 evidence](../work/2026-11-21-w30-r0-factory/evidence.md#p3-factory-operations)

### 2026-11-23 — W30 R0 P3 Assignment Save

- Affected requirement or section: R-RUN-1.
- Previous contract: R-RUN-1 listed `assignment update` among the active `factory` commands.
- Replacement contract: R-RUN-1 lists `assignment save`. Its MCP name is `factory_assignment_save` under R-RUN-4, with 23 characters. The name was never released, so it has no migration alias under R-MIG-1. This is new behavior: the name.
- Rationale: a native command rule refuses the word `update`, and `save` is an approved end word under R-NAME-2.
- Source: the owner's decision of 2026-11-23 on [register](03-open-questions-and-risk-register.md) D-076, option C.

### 2026-11-23 — W30 R0 Follow-Up Commands

- Affected requirement or section: R-RUN-1.
- Previous contract: R-RUN-1 listed ten active `factory` commands.
- Replacement contract: R-RUN-1 also lists `tools list`, `file-backup save`, and `grant-use record`. Their MCP names under R-RUN-4 are `factory_tools_list` (18 characters), `factory_file_backup_save` (24 characters), and `factory_grant_use_record` (24 characters), in the `factory` MCP profile. They have no migration alias under R-MIG-1. This is new behavior.
- Rationale: the owner approved three follow-up commands. A native command rule refuses the word `backup`, so the object is `file-backup`. `use` is not an approved end word under R-NAME-2, so the path ends with `record`.
- Source: the owner's decisions of 2026-11-23 on the three W30 R0 follow-ups, recorded in the [W30 R0 evidence](../work/2026-11-21-w30-r0-factory/evidence.md#follow-up-commands) and the [register](03-open-questions-and-risk-register.md) D-077.

### 2026-11-24 — W30 R0 Store Lifecycle Fixes

- Affected requirement or section: R-RUN-1.
- Previous contract: R-RUN-1 listed thirteen active `factory` commands.
- Replacement contract: R-RUN-1 also lists `workflow clean`. Its MCP name under R-RUN-4 is `factory_workflow_clean` (22 characters), in the `factory` MCP profile. It has no migration alias under R-MIG-1. This is new behavior.
- Rationale: the owner required a reviewed workflow removal. A native command rule refuses the word `remove`, and `clean` is the approved end word of a reviewed removal under R-NAME-2, as in `setup store clean`.
- Source: the owner's audit of the factory tables and the owner's decisions of 2026-11-24 (option A for each finding), recorded in the [W30 R0 evidence](../work/2026-11-21-w30-r0-factory/evidence.md#store-lifecycle-fixes).

### 2026-11-27 — W35 R0 P1

- Affected requirement or section: R-TOP-1 and new `Project Checkpoint Command (R-CHECKPOINT-CMD)`.
- Previous contract: `project` had no checkpoint command. No command did all that is due for the work of a project.
- Replacement contract: `project` also owns the project checkpoint. R-CHECKPOINT-CMD admits `project.checkpoint.run` with the CLI path `make-docs project checkpoint`, the MCP tool `project_checkpoint`, the inputs `--event` with its six names, `--target-root`, and `--json`, the direct run and the trigger run, and its access. A table lists the canonical CLI and the MCP tool. The name catalog test checks the new table against the catalog. The catalog entry is planned.
- Rationale: agents need one command that every trigger leads to. The owner chose the name and the group on 2026-11-27 (design OD-7 option A). The name catalog must hold a name before a PRD line names it, so these lines land with the W35 R0 P1 catalog entry.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P1](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/01-checkpoint-command.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p1-checkpoint-command).

### 2026-11-27 — W35 R0 P1 Operation

- Affected requirement or section: R-CHECKPOINT-CMD-1, R-CHECKPOINT-CMD-2, R-CHECKPOINT-CMD-4, and R-CHECKPOINT-CMD-5.
- Previous contract: the catalog entry of `project.checkpoint.run` was planned, and no handler, CLI command, or MCP tool existed. The section named no output rule, no exit code, no admission kind, and no help rule.
- Replacement contract: the catalog entry is current. R-CHECKPOINT-CMD-2 states the plain output, the quiet trigger run, the `--json` result of a quiet run, and exit code 0 for every result. R-CHECKPOINT-CMD-4 names the `step` Store admission of PRD 25 R-ACCESS-17 and where each surface gets the write permission. R-CHECKPOINT-CMD-5 requires that the help of each checkpoint command names the other and says how the two differ. This is new behavior. That `--json` prints the result of a quiet run is a point that no design or plan stated, and the owner kept it as built on 2026-11-27.
- Rationale: the operation, its command, its tool, and its parity tests exist. The owner chose option A of owner gate OG-1 on 2026-11-27.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P1](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/01-checkpoint-command.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p1-checkpoint-command).

### 2026-11-27 — W35 R0 P2

- Affected requirement or section: new R-RENDER-4 and R-RENDER-5, and the new table `The Reminder Set`.
- Previous contract: no command printed a line about the state of another capability. Standard error held only errors.
- Replacement contract: R-RENDER-4 states the reminder output rule: one line on standard error after the normal output, at most one for each command run, with standard output and the exit code unchanged. R-RENDER-5 states how the reminder set comes from the registry, names the eight operations with Store access that are not in it, and lists the 47 operations of the set with the six that sync first. 46 of the 47 run the check on each run. `work.backlog.snapshot` shows the reminder only with `--work-store`, so that PRD 51 R-BACKLOG-SNAPSHOT-24 holds. The line shows only when the command ends with exit code 0. The rule that `setup` prints no reminder, also when it runs an operation of the set inside, is new in this phase.
- Rationale: the reminder must reach an agent on every command that may read the Store, and it must never break JSON on standard output.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md) (OD-2 and OD-6), [W35 R0 P2](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/02-reminder-and-read-commands.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p2-reminder-and-read-commands).

### 2026-11-27 — W35 R0 P3

- Affected requirement or section: R-NAME-6.
- Previous contract: shipped text was a set of Markdown files. The test failed on a `make-docs` command that was not a catalog, setup, or group path, and on an MCP tool name that was a former catalog name. An unknown tool name passed, and no text had to name a given command.
- Replacement contract: the MCP server instructions are shipped text, and their own test checks them, because they live in source. That test is stricter for the texts of W35 R0 P3: the router lines, the trigger text of the work store reference, and the instructions must name the current checkpoint command or tool, a command must be a current catalog path, and a tool name in the instructions must be a current catalog name that the connection lists. The scan of the Markdown file set does not change.
- Rationale: the checkpoint name is written into router blocks and MCP instructions in every project, so a former or unknown name there must fail a test.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P3](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/03-routers-and-mcp-instructions.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p3-routers-and-mcp-instructions).

### 2026-11-28 — W35 R0 P5

- Date: 2026-11-28
- Coordinate: W35 R0 P5
- Affected requirement or section: R-NAME-6.
- Previous contract: The shipped-text rule named the MCP server instructions as the one shipped text that lives in source.
- Replacement contract: The git hook block is shipped text too, and a test fails when the block of a hook lacks the current checkpoint command with its event. Setup also has three new inputs, which are options and not commands: `--git-hooks`, `--no-git-hooks`, and `--git-hooks-for-new-projects <yes|no>`. The name catalog did not change.
- Rationale: A hook block names a `make-docs` command, and it stays in a person's clone after an update. So a renamed command must fail a test before it ships.
- Source: [W35 R0 P5](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/05-git-hooks-in-setup.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-git-hooks-in-setup).

### 2026-11-28 — W35 R0 P6

- Date: 2026-11-28
- Coordinate: W35 R0 P6
- Affected requirement or section: R-NAME-6.
- Previous contract: The shipped-text rule named the MCP server instructions and the git hook block as the shipped texts that live in source.
- Replacement contract: The command of the hook entry of an agent tool is shipped text too, and a test fails when the command of an event lacks the current checkpoint command with that event. The machine step of setup also has two new inputs, which are options and not commands: `--codex-hook <none|checkpoint>` and `--claude-code-hook <none|checkpoint>`. The name catalog did not change.
- Rationale: A hook entry names a `make-docs` command, and it stays in the settings of an agent tool after an update. So a renamed command must fail a test before it ships.
- Source: [W35 R0 P6](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/06-agent-tool-hooks.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-agent-tool-hooks).

### 2026-11-30 — W35 R0 P7

- Date: 2026-11-30
- Coordinate: W35 R0 P7
- Affected requirement or section: New R-FLAG-3; R-STORE-CMD-3.
- Previous contract: No requirement said what a command does with an option that it does not know. The shared option parser of the registry groups took each flag of its shared list for every command, and each other option with a value, and a command dropped what it did not read. So `make-docs work add "x" --dry-run` added the quick item and ended with exit code 0.
- Replacement contract: A write command of the registry refuses an option that its help does not list, names the option and the command, and writes nothing.
- Rationale: The owner decided on 2026-11-27 to fix register entry R-042 in this Wave. The owner did not choose the phase, and the orchestrator placed it in W35 R0 P7. The words of the refusal, the exit code, the option list of the help as the one source of the known options, and the limit to write commands are choices of the builder under P7 T16, which the owner accepted as built on 2026-12-07.
- Source: [W35 R0 P7](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md#stage-4---the-fix-for-an-unknown-option-on-a-write-command) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p7-acceptance).

### 2026-12-08 — W36 R0

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: R-TOP-1, R-SETUP-12, R-SETUP-23; new R-NAME-7, R-SETUP-26 to R-SETUP-28, R-STATE-10, R-CHECKPOINT-CMD-6, R-MIG-8, and R-TEST-18.
- Previous contract: Not specified for the new commands. The CLI had eleven top-level groups. Repeat setup reported `current`, `drifted`, `blocked`, `unsupported`, or `incomplete`. R-SETUP-23 read: "`keep` maps each changed valid path to project-owned." No replace, per-path disposition, evidence history, pattern, decision, or recovery admission input or result existed, and `setup reconfigure` required an explicit method for each harness.
- Replacement contract: The R-SETUP-23 keep follows the record outcomes of PRD 05 R-INSTALL-PLAN-2. The proposed names of the seven accepted designs are confirmed as current catalog names, with the new `decision` group; setup gains `--replace-mcp-entry` and `--conflict-resolution`; reconfigure uses one recorded method under `--yes`; recovery and status gain admission and `ledger-invalid`; the plan state `update` is additive.
- Rationale: The designs left final names to this PRD. Each name follows R-NAME-1 to R-NAME-4. These are target commands; nothing here is claimed as implemented.
- Source: The seven [W36 R0 designs](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#purpose) and the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#prd-change-obligations).

### 2026-12-08 — W36 R0 Checkout Path Claim Release and Machine Store Scope

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: Checkout Path Update and Safety Stop (two operation rows); new R-CHECKOUT-13, R-CHECKOUT-14, R-STORE-CMD-6, and R-TEST-19.
- Previous contract: Not specified. No command released a path claim, no surface named a next action for a foreign path claim, and Store maintenance commands did not state their scope.
- Replacement contract: Release preview and apply commands, a released move source, one `pathClaim` next action rule on every surface, and Store check and clean that give an admitted caller the same result from any folder.
- Rationale: The owner-requested MD-10 amendment of W36 R0. These are target commands; nothing here is claimed as implemented.
- Source: [Checkout Path Claim Release and Machine Store Scope design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

### 2026-12-09 — W36 R0 P16

- Date: 2026-12-09
- Coordinate: W36 R0 P16
- Affected requirement or section: Checkout Move Commands release rows.
- Previous contract: Proposed release-path CLI and MCP names.
- Replacement contract: `project release preview/apply` and `project_release_preview/apply`.
- Rationale: ND-11 and orchestrator decision #21 finalize names within the 26-character MCP limit; operation IDs and access are unchanged.
- Source: [P16 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p16-checkout-path-claim-release-and-reclaim).

### 2026-12-14 — Optional Request JSON and Shipped Copy in Help

- Date: 2026-12-14
- Coordinate: Not assigned
- Affected requirement or section: R-TOP-4; Resource Commands.
- Previous contract: The help usage of `decision scope show`, `decision log list`, `decision scope end`, and `decision scope revoke` showed `--request-json <json>` as required, the option lines of the `factory pattern` commands only repeated the option names ("name.", "out.", "review."), and the `scope-changed` refusal named `make-docs decision scope show --request-json '{}'`. All four commands ran without the option. The resource read help said that `--origin local` reads the project copy.
- Replacement contract: The usage of the two read commands shows `[--request-json <json>]`, and the refusal names `make-docs decision scope show`. The usage of `decision scope end` and `decision scope revoke` shows it the same way, and the other four decision commands that write keep it as required. The option lines of the `factory pattern` commands say what each option does. The parser did not change. The resource list and read help say that they give the shipped copy and what each origin does.
- Rationale: The owner approved these help corrections on 2026-12-14. Help must show what the parser accepts and what the command does.
- Source: [w33-r0-p5-leaf-help.test.ts](../../packages/cli/tests/w33-r0-p5-leaf-help.test.ts) and [w36-decisions.test.ts](../../packages/cli/tests/w36-decisions.test.ts).

### 2026-12-15 — Recovery Command, and Values That a Shell or the Parser Changes

- Date: 2026-12-15
- Coordinate: Not assigned
- Affected requirement or section: R-RENDER-6.
- Previous contract: The recovery command of a refused guarded operation still held the folder path, because the code built it from an argument list and quoted it. The doctor printed `--cache` for the input `--exclude ./--cache`, and its own parser refuses that value. A value that starts with `=` counted as a plain word, and zsh expands it. Several values that were not plain words were in one list with commas, so a comma in a value looked like two values.
- Replacement contract: The recovery command follows the rule, and its machine argument list keeps the path. A value that starts with `-` is shown with `./`. A value that starts with `=` or `@` is not a plain word. Each value that is not a plain word has its own line, and the plain values stay in the command. The source test also finds a command that comes from an argument list, from joined strings, or from a quote function.
- Rationale: A printed command must run as written, in every shell.
- Source: [w36-r0-p3.test.ts](../../packages/cli/tests/w36-r0-p3.test.ts) (the `#88` cases), [w36-r0-p4-installed-assets-part2.test.ts](../../packages/cli/tests/w36-r0-p4-installed-assets-part2.test.ts), and [w31-r0-p3-project-doctor.test.ts](../../packages/cli/tests/w31-r0-p3-project-doctor.test.ts).

### 2026-12-15 — No Folder Path Inside a Printed Command

- Date: 2026-12-15
- Coordinate: Not assigned
- Affected requirement or section: R-RENDER-6.
- Previous contract: Not specified. Many next actions printed a command with the folder path as the `--target` or `--target-root` value, in JSON quotes or in the single quotes of a POSIX shell. Only the access refusals and the absent Store next action gave the path as text after the command.
- Replacement contract: Every message and next action that names a command for a project folder gives the path as text after the command, from one shared helper. A relative file path value stays in a command only as a plain word. No command, flag, error code, or JSON field changed.
- Rationale: JSON quotes are not shell quotes, and single quotes do not work in Windows Command Prompt, so a path with `$`, a backtick, a space, or a backslash can fail or mean something else inside a command.
- Source: [w36-r0-p3.test.ts](../../packages/cli/tests/w36-r0-p3.test.ts) (the `#88` cases) and [project-folder-next-action.ts](../../packages/cli/src/project-folder-next-action.ts).

### 2026-12-15 — W38 R0

- Date: 2026-12-15
- Coordinate: W38 R0
- Affected requirement or section: R-SELF-2; R-SELF-3; R-MIG-2; R-TEST-4; new `Whole-Computer Update` (R-UPDATE-1 to R-UPDATE-18).
- Previous contract: `update` was "a detect-and-delegate wrapper over the install manager". It changed one copy to `latest`, and it reported "nothing persistent to update" for a package runner. It also asked the pre-v2 choice. Not specified: other copies, projects, approval, a result format, and how a person learns about a new version.
- Replacement contract: `update` upgrades every proved copy, the Store, and every safe project of one computer after one screen and one answer. It works from every starting point, only a person can approve it, and a pre-v2 project is listed with its next step.
- Rationale: A person with many projects had to repeat setup in each one. The owner approved one command on 2026-12-15 and chose the once-a-day check. These are target requirements.
- Source: [One Command Updates the Whole Computer design](../designs/2026-12-15-one-command-update.md) and the [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md).

### 2026-12-15 — W38 R0 P1

- Date: 2026-12-15
- Coordinate: W38 R0 P1
- Affected requirement or section: R-UPDATE-13.
- Previous contract: A person with no installed copy got each next step in the npx form, and no next step could save a temporary path.
- Replacement contract: For a setup step, a person with no installed copy first gets the install command. Each other step keeps the npx form.
- Rationale: Both old rules could not be true for a setup step: setup from npx saves the temporary path of npx in the agent entry.
- Source: [W38 R0 P1](../work/2026-12-15-w38-r0-one-command-update/01-read-only-plan.md).

### 2026-12-15 — W38 R0 P4

- Date: 2026-12-15
- Coordinate: W38 R0 P4
- Affected requirement or section: R-UPDATE-8; R-UPDATE-9; R-UPDATE-16; R-RENDER-6.
- Previous contract: Not specified: a Git folder that cannot be read, a split index, how Git reads without a write, the text for an npm folder, and what the check shows between two requests.
- Replacement contract: Unreadable Git and a split index need the person. Git reads private copies with every program and output off. An npm folder is text after the command. The saved version gives the line between two requests.
- Rationale: A look must change nothing, and a path inside a command is not safe in every shell.
- Source: [W38 R0 P4](../work/2026-12-15-w38-r0-one-command-update/04-words-and-docs.md) and [W38 R0 P1](../work/2026-12-15-w38-r0-one-command-update/01-read-only-plan.md).

### 2026-12-15 — W38 R0 P3

- Date: 2026-12-15
- Coordinate: W38 R0 P3
- Affected requirement or section: R-UPDATE-11.
- Previous contract: `update` counts old Skill files. Not specified: when a Skill file is older.
- Replacement contract: Only a proven older Skill file counts, and the count never changes the group of a project.
- Rationale: A file that a person changed is not an older file.
- Source: [W38 R0 P3](../work/2026-12-15-w38-r0-one-command-update/03-projects.md).

### 2026-12-15 — W38 R0 P3, Combined Review

- Date: 2026-12-15
- Coordinate: W38 R0 P3
- Affected requirement or section: R-UPDATE-2; R-UPDATE-6; R-UPDATE-8; new R-UPDATE-19 and R-UPDATE-20.
- Previous contract: Not specified: hard links. A copy with a stopped tool update was started before the question to ask for its version.
- Replacement contract: `update` writes no file with a second name, and it starts no found copy before the Yes. After the Yes, the command file and the real answer of each copy count, and the Store must still be the Store of the screen.
- Rationale: A write through one name changed a file in another place. Before the Yes, the command only looks.
- Source: [W38 R0 P3](../work/2026-12-15-w38-r0-one-command-update/03-projects.md) and [W38 R0 P2](../work/2026-12-15-w38-r0-one-command-update/02-approval-tools-and-store.md).

### 2026-12-16 — Quotes in Printed Commands

- Date: 2026-12-16
- Coordinate: Not assigned
- Affected requirement or section: R-RENDER-6; the command text in R-UPDATE-1 and R-UPDATE-13.
- Previous contract: The undo command of `project doctor fix` had single quotes for a POSIX shell. Not specified: the quotes of the package name and of evidence values. The code printed the package name with no quotes, and evidence values and JSON in single quotes.
- Replacement contract: The undo command has double quotes and still works from any folder, with a numbered placeholder for a path that double quotes do not keep safe. The package name has double quotes. An evidence value that is not a plain word is a numbered placeholder with the value as text, and evidence JSON goes into a file. No command, flag, error code, or JSON field changed.
- Rationale: Single quotes are not quotes in Windows Command Prompt, and PowerShell can read a leading `@` as syntax. A printed command must give the same arguments in a POSIX shell, PowerShell, and Command Prompt.
- Source: [issue #91](https://github.com/brucewaynedecoy/make-docs/issues/91), [shell-command-argv.test.ts](../../packages/cli/tests/shell-command-argv.test.ts), and [evidence-command.ts](../../packages/cli/src/store/evidence-command.ts).

### 2026-12-16 — Checks Before a Commit on a Branch That Is Behind

- Date: 2026-12-16
- Coordinate: Not assigned
- Affected requirement or section: Whole-Computer Update (R-UPDATE), the project row "Behind its remote, and the managed files did not change there".
- Previous contract: The project was updated when it was safe, with the last known count and "Run `git pull` before you commit".
- Replacement contract: The plan and the result show the last known count and say that local Git data may be stale. Before any commit step, the terminal steps and the agent prompt say to fetch, then check for divergence and for paths that overlap local work, and to stop when a check fails. Only the person can fast-forward, and only to the checked commit. After that, the planned files are checked again. The agent asks before it fetches and never merges or pulls. `update` itself still runs none of these steps.
- Rationale: The last known count can be old. A pull after the update can meet diverged branches or incoming files that overlap the new Make Docs files and other local work.
- Source: [behind-guidance.ts](../../packages/cli/src/self/update/behind-guidance.ts), [update-behind-guidance.test.ts](../../packages/cli/tests/update-behind-guidance.test.ts), and [w38-r0-p3-apply-projects.test.ts](../../packages/cli/tests/w38-r0-p3-apply-projects.test.ts).

### 2026-12-16 — Approved Repair of a Codex Launch Path

- Date: 2026-12-16
- Coordinate: Not assigned
- Affected requirement or section: R-UPDATE-11.
- Previous contract: `update` never changed agent settings.
- Replacement contract: One approved repair is allowed: the missing launch path in the Codex command rules that Make Docs owns. It runs last, and a repair that is not verified gives exit code 1.
- Rationale: One Yes can finish this repair when the owner and the replacement are proven. All other agent settings still need setup.
- Source: [issue 97](https://github.com/brucewaynedecoy/make-docs/issues/97), [agent-repair.ts](../../packages/cli/src/self/update/agent-repair.ts), [apply-agent-repair.ts](../../packages/cli/src/self/update/apply-agent-repair.ts), and [update-agent-repair.test.ts](../../packages/cli/tests/update-agent-repair.test.ts).

### 2026-12-16 — Review of Unfinished Installations

- Date: 2026-12-16
- Coordinate: Not assigned
- Affected requirement or section: R-STORE-CMD-6; the `setup.store.check` row; new R-STORE-CMD-7 and R-STORE-CMD-8.
- Previous contract: R-STORE-CMD-6 said that check and clean "keep their flags and gain no target flag". Not specified: how a person tells a deleted test project from a moved project, a disconnected drive, or an unfinished real project.
- Replacement contract: Check gains `--installations` and `--confirmations FILE`. The review is report-only, keeps every record, and needs matching outside evidence before it calls a record `abandoned-fixture`.
- Rationale: A user Store held unfinished operations for deleted test folders, and a rollback would have created the deleted files again ([open questions for issue 98](03-open-questions-and-risk-register.md#unfinished-installations-issue-98)).
- Source: [Issue 98](https://github.com/brucewaynedecoy/make-docs/issues/98) and [installation-review.test.ts](../../packages/cli/tests/installation-review.test.ts).

## Source Anchors

- [One Command Updates the Whole Computer design](../designs/2026-12-15-one-command-update.md)
- [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md)
- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [W18 R16 PRD authority source-scope plan](../plans/2026-09-26-w18-r16-prd-authority-scan-scope/00-overview.md)
- [W24 R0 MCP tool profiles design](../designs/2026-09-24-mcp-tool-profiles.md)
- [W24 R0 MCP tool profiles plan](../plans/2026-09-24-w24-r0-mcp-tool-profiles/00-overview.md)
- [W19 R8 Store Access Bootstrap and Remediation](../designs/2026-09-16-store-access-bootstrap-and-remediation.md)
- [W19 R8 plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)
- [W19 R7 setup interview and recovery correction](../designs/2026-09-15-setup-interview-and-recovery-correction.md)
- [W19 R7 plan](../plans/2026-09-15-w19-r7-setup-interview-and-recovery-correction/00-overview.md)
- [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md)
- [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
- [../designs/2026-07-01-cli-command-reorganization-and-operation-registry.md](../designs/2026-07-01-cli-command-reorganization-and-operation-registry.md)
- [../designs/2026-06-20-cli-separation-and-mcp-boundary.md](../designs/2026-06-20-cli-separation-and-mcp-boundary.md)
- [../designs/2026-06-26-typescript-cli-and-mcp-runtime-pivot.md](../designs/2026-06-26-typescript-cli-and-mcp-runtime-pivot.md)
- [../designs/2026-06-20-no-scripts-migration-and-skill-refactor.md](../designs/2026-06-20-no-scripts-migration-and-skill-refactor.md)
- [../assets/artifacts/cli-command-reorganization.md](../assets/project/cli-command-reorganization.md)
- [../assets/artifacts/migrated-operations-inventory.md](../assets/project/migrated-operations-inventory.md)
- [../assets/artifacts/NORTHSTAR.md](../assets/project/NORTHSTAR.md)
- [../plans/2026-07-01-w18-r11-cli-command-reorganization-and-operation-registry/00-overview.md](../plans/2026-07-01-w18-r11-cli-command-reorganization-and-operation-registry/00-overview.md)
- [../work/2026-07-01-w18-r11-cli-command-reorganization-and-operation-registry/00-index.md](../work/2026-07-01-w18-r11-cli-command-reorganization-and-operation-registry/00-index.md)
- [07 CLI Command Surface and Lifecycle](07-cli-command-surface-and-lifecycle.md)
- [25 CLI Separation and MCP Boundary](25-typescript-runtime-cli-mcp-operation-boundaries.md)
- [25 TypeScript Runtime CLI MCP Operation Boundaries](25-typescript-runtime-cli-mcp-operation-boundaries.md)
- [16 Package and Deployment Boundaries](16-package-runtime-and-deployment-boundaries.md)
- [05 Installation Profile and Manifest Lifecycle](05-installation-profile-and-manifest-lifecycle.md)
- [38 Global Store and Project State](38-global-store-and-project-state.md)
- `packages/cli/src/cli.ts`
- `packages/cli/src/mcp/tools.ts`
- `packages/cli/src/operations/registry.ts`
- `packages/cli/src/operations/lifecycle/index.ts`
- `packages/cli/src/operations/prd/authority.ts`
- `packages/cli/src/operations/prd/ops/authority-validate.ts`
- `packages/cli/tests/prd-authority.test.ts`
- `scripts/smoke-pack.mjs`
