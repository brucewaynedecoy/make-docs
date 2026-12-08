# 28 Shared Agentics Installation and Harness Exposure

## Purpose

This document defines the current product contract for canonical shared agentic payloads and native harness exposure. Normative requirements are stated in the sections below; Requirement History is provenance only.
## Scope

This authority owns canonical shared agentic payloads and native harness exposure. Related PRDs own adjacent capabilities and are linked where a cross-boundary contract is required.
## Component and Capability Map

The requirements below define the owned components, behaviors, boundaries, and evidence expectations for this capability.
## Requirements

### Shared Agentics Store

The historical section name does not define a private Make Docs payload directory. Standard agent directories own installed Skill files; the global Store owns operational state.

Install Skill files in standard agent locations, selected by scope and harness:

| Scope and selected harnesses | Real Skill directory | Other selected access |
| --- | --- | --- |
| Project, Claude only | `.claude/skills/<name>/` | None; do not create `.agents/skills/`. |
| Project, Codex only | `.agents/skills/<name>/` | None; do not create `.claude/skills/`. |
| Project, both | `.agents/skills/<name>/` | `.claude/skills/<name>` links to it, or is a supported managed native copy. |
| Global, any selection | `~/.agents/skills/<name>/` | Selected Codex uses `~/.codex/skills/<name>` (or `CODEX_HOME/skills`); selected Claude uses its configured native Skill root, normally `~/.claude/skills/<name>`. Native access links to the canonical directory or uses a supported copy. Direct access applies only if the configured native path equals the canonical path. |

A harness that uses the real directory reads it directly. Never create a self-link or duplicate ownership entry for that same path. `none` creates no Skill directories. Preserve pre-existing unrelated content; absence checks on fresh fixtures must prove no unselected project Skill root was created.

There is no active `.make-docs/agentics/` installation layer, in the project or home. Skill source stays solely in `packages/skills/<name>/`; compiled CLI output embeds declared bytes. Installation identity, ownership, intent and recovery belong only in the global Make Docs Store. A symbolic link to a Make Docs resource URL is unsupported and is not a feature or deferred task in this correction.

### Native Harness Exposure

The native `SKILL.md` is the real entrypoint, never a generic forwarding stub. Direct canonical native directories are not duplicated or linked to themselves. Additional selected access uses an exact directory link to the real Skill path or the supported full-copy fallback. Windows symlink limits retain the existing managed-copy behavior; a copy is written directly under the selected native Skill root.

### Harness Connection Methods

- R-HARNESS-1 (MUST): each supported harness has a bounded first-party static adapter. The adapter declares a stable id and name, detection evidence, native configuration paths and methods, owned native entries, allowed Store operations, planning, apply, verification, repair, removal, blocker reasons, and useful next actions.
- R-HARNESS-2 (MUST): Codex can offer MCP or bounded verified-executable command rules. Claude Code can offer MCP or native permission rules. A method is shown only when the source-owned adapter declares it, the method is implemented, and direct product and release checks prove the installed behavior. Codex and Claude Code each also have one hook method, which is no connection method (R-HARNESS-23).
- R-HARNESS-3 (MUST): Pi can offer a first-party extension only after that extension has its own implementation, lifecycle safety, direct installed-product proof, and accepted adapter admission. A third-party MCP extension does not satisfy this contract and does not become a Make Docs dependency.
- R-HARNESS-4 (MUST): detection suggests installed harnesses but does not prove a connection or limit manual selection. Native configuration and verified receipts determine effective state.
- R-HARNESS-5 (MUST): command rules name the verified Make Docs executable and the smallest admitted command prefix for each access class. They never grant a shell wrapper, package runner, broad Make Docs command, or machine lifecycle command.
- R-HARNESS-6 (MUST): adapter planning preserves unknown and user-owned native configuration. Apply changes only exact reviewed entries. Verification reads the live native state and records a separate Store receipt for each machine and project operation.
- R-HARNESS-7 (MUST): repeat setup reports `current`, `missing`, `drifted`, `unsupported`, or `blocked` for each method. It repairs only reviewed Make Docs-owned drift and never treats elapsed time, a matching name, or a detected file as ownership proof.
- R-HARNESS-8 (MUST): Codex command rules use exact verified Make Docs executable prefixes and Codex's native allow-rule form. Real Codex proof must show that the admitted command runs outside the restricted sandbox, that a non-admitted command does not gain that access, and that exact caller and method identity reach the shared operation policy.
- R-HARNESS-9 (MUST): Claude Code native permission rules and Claude Code sandbox file access are separate controls. A Claude rules method is supported only when disposable real-harness proof shows that the exact admitted command can reach the Store without broad home-directory access. Make Docs never adds a broad `~/.make-docs` or home write allowance. If no safe narrow form is available, setup leaves the method unavailable and names MCP as the safe configured alternative when MCP is proved.
- R-HARNESS-10 (MUST): source-owned static adapter declarations are the only production method inventory. Provider, model, runtime, scenario, tuple, result-record, registry, and lab-bootstrap data do not control method selection. Tests cannot inject a second method inventory or make an undeclared method selectable.
- R-HARNESS-11 (MUST): executable verification keeps the launch path separate from the resolved package bin. A package-manager symbolic link is accepted only when its final regular executable file is the exact bin declared by the active Make Docs package manifest, stays inside the real package root, and passes mode and fingerprint checks. Broken, escaping, wrapper, runner, and mismatched paths remain blocked.
- R-HARNESS-12 (MUST): method support is classified after all prerequisites used by the plan are checked. One review cannot label the same method available and later blocked on an already known executable, package, identity, or native-configuration prerequisite. A blocker keeps its stable reason and one action that can change it.
- R-HARNESS-13 (MUST): setup offers a bounded `Generic MCP client` profile for a validated stable local client label. It records reviewed machine intent and separate project intent, produces a standard MCP server configuration object, and uses receipt-bound identity proof that a caller-controlled name or environment value cannot replace. It never guesses or edits the client's native files.
- R-HARNESS-14 (MUST): generic profile setup supports review, repeat, drift, rotation, repair, removal, and on-demand help. Normal status output never reveals secret proof. If safe proof cannot fit current Store records, implementation stops for schema authority instead of weakening caller verification.
- R-HARNESS-15 (MUST): an active agent task can read typed access state, direct the user to the exact first-party or generic MCP setup action, refresh state after setup, and retry only the affected Store-backed operation. All independent Store-free work and task context remain available.

### Current Caller Trust

- R-HARNESS-16 (MUST): machine approval and project approval are separate facts. Approval for one scope never grants the other scope. The effective method is the most restrictive valid result across static adapter admission, machine intent, project intent, live native configuration, and current executable proof.
- R-HARNESS-17 (MUST): every receipt records history, including reviewed method, operation, before and after evidence, result, and verification facts. A receipt never acts as a bearer token and cannot overrule a removed native entry, narrowed approval, changed executable, or different operation.
- R-HARNESS-18 (MUST): a native executable route resolves and verifies the executable at call time. A native entry route verifies the current Make Docs-owned entry and reviewed command boundary. Current access binds the caller, adapter, method, executable proof when applicable, native entry, and operation.
- R-HARNESS-19 (MUST): generic MCP admission remains per operation under the current accepted registry. The set may expand, contract, or consolidate through approved product work. A server tool is not admitted only because it exists.
- R-HARNESS-20 (MUST): missing approval, drift, caller mismatch, executable mismatch, or native-entry mismatch stops only the affected operation and shows one recovery action. Status is read-only. Repair or method rotation is a separate reviewed plan and never an automatic verification side effect.
- R-HARNESS-21 (MUST): GitHub Copilot CLI may offer a first-party MCP method only through a source-owned static adapter with an exact reviewed user configuration entry. The adapter must prove the active Copilot configuration home and effective entry before apply, repair, removal, or a `current` claim. It preserves other servers, unknown fields, and user-owned entries. A repository entry, custom home, duplicate name, or policy that prevents safe ownership blocks the managed method and leaves the generic MCP profile available.
- R-HARNESS-22 (MUST): the GitHub Copilot app is a separate support result. It may use the CLI or repository MCP configuration, and it also offers an app-owned MCP install path. Make Docs does not edit that app path or create a second entry by default. The app is `current` only after direct installed-app proof identifies the effective Make Docs entry and verifies current access for the active connection key, caller identity, target, profile, requested operation, and Store grant. A same-name app-owned entry or unknown effective source blocks the app claim with one review action; a CLI pass alone does not admit the app.
- R-HARNESS-23 (MUST): a first-party adapter can have one hook method, `checkpoint-hook`, beside its connection methods. It is no connection method: it is not in the connection method list of the adapter, it sets no selection and no intent, it changes no access ceiling, and it is never a caller identity. An adapter has the hook method only when a real run of its agent tool recorded the hook contract: the events, the configuration file, the entry form, the input, how the tool uses the output and the exit code, the time limits, and the support status. A page of documentation alone admits no hook method. The tools and their status: Codex has the hook method, with the support status `stable`, proven with codex-cli 0.172.0 on macOS. Claude Code has the hook method, with the support status `stable`, proven with Claude Code 2.1.332 on macOS. GitHub Copilot CLI is an exception to the rule of this requirement that a real run must record the whole hook contract, and the owner accepted that exception on 2026-12-07 (RF-73 and RF-78 of W35 R0 P7). The owner decided on 2026-11-27 that the tool gets a hook method. The owner accepted the `preview` offer with its stated gaps on 2026-12-07. The owner accepted the built tool-name set, input limit, older-file upgrade, private check command, direct CLI access rule, immutable no-write read, and two-second deadline (RF-87 to RF-93) on the same day. The independent review of W35 R0 P7 judged, before the second real run, that an offer of a method whose one write goes to a place that no run proved is against [PRD 30](30-plugin-substrate-and-workflow-bundles.md) R-ADMIT-1. A second real run of 2026-11-30 then proved that place. The owner accepted the two built proposals on 2026-12-07. The requested run H on 2026-12-08 UTC proved one real session with the built three-entry hook on a second macOS computer. Wave closeout and release remain open. As built, the tool has the hook method with the support status `preview`, from real runs of 2026-11-30 with GitHub Copilot CLI 1.0.117 on macOS. The owner approved the second run on 2026-11-30. The runs recorded part of the contract, and this requirement names each part that they did not record. The status stays `preview` while a part of the contract that this requirement names is not proven. The runs proved a hook file of a project in `.github/hooks/`, a hook file for the whole computer in `.copilot/hooks/` in the home folder, that the file for the whole computer also runs in a folder that is not trusted and that holds no hook file of its own, the file form, the events `sessionStart`, `agentStop`, and `postToolUse`, the input of each event, that each event ran in a non-interactive session with exit code 0, and that the folder of the hook command is the project folder. The runs also showed that output at a session start and at `userPromptSubmitted` does not reach the model, as plain text or as JSON. A probe with one `postToolUse` hook after one shell call proved that JSON `additionalContext` reaches the model. The session event file held `hook.end` with `output.additionalContext` and the model-visible tool result named that guidance. Run H proved that the built `sessionStart`, `postToolUse`, and `agentStop` entries ran with success flags in one non-interactive macOS session; the reminder reached the model after a `bash` call, and the importing hook used a temporary Store. No hook printed text directly to the user. The tool did not report a numeric exit code for the inner checkpoint. These parts remain unproven: how the tool uses output at the end of a turn or an exit code other than 0, time-limit behavior in a real session, an interactive session, Windows, a Linux real session, a custom tool home, whether a background process survives, a tool name other than `bash`, and a file-edit tool call. So the method of this tool differs in four ways. First, its file is `.copilot/hooks/make-docs-checkpoint.json` in the home folder. A real run proved that place on one platform, macOS, and the setup review names the parts that no run proved yet. Second, Make Docs owns that file alone: the whole file is the entry, with the keys `version` and `hooks`, and one entry for each of the three events with `type`, `bash`, and `timeoutSec`. A receipt-proven older two-entry file upgrades to three entries on the next explicit checkpoint selection. An install creates the file, with each folder that is missing. A removal deletes the file, and then each folder that the install made, when that folder is empty. So a removal gives back the state from before the install byte for byte, also when the folder of the tool or its hook folder was there before. A file at that path with no receipt, also an empty one, blocks the method and is never written over. Third, the session-start and turn-end runs import and print nothing. The `postToolUse` run changes no project or Store file. It checks only known file-editing and shell tool names, using the same sync preview decision (`previewWorkSyncFromDatabase`) and reminder line (`workReminderOf`) as the `work status` reminder, on an immutable SQLite snapshot that opens no Store session or lease. The generated command carries no caller identity, so the check uses direct CLI authority even when the project has no harness Store grant. A supplied caller identity makes it quiet. An active or stale Store lease, a maintenance lock, a nonempty WAL, an unexpected schema, or any other doubt makes it quiet. The child check has a total two-second deadline inside the native 30-second entry limit. When files wait, it prints exactly one JSON object with `additionalContext` naming `make-docs project checkpoint`; otherwise it prints nothing and exits 0. An unknown tool, absent Store, invalid input, oversized input, or check error is quiet. The command buffers at most 1 MiB of hook input. It drains any remainder and stays quiet. The native entry has no proven matcher, so the command filters `toolName`. Fourth, with a custom home folder of the tool (`COPILOT_HOME`), setup refuses the install, because the tool would not read the file. The rest of this requirement holds for the two importing events of this tool as for the two others: the command, the checkpoint events, the time limit of 30 seconds in the entry, the receipt, the eight blocking cases that apply to a file, and the refusal on Windows. The generic MCP client profile has none. The method owns one native entry, `hooks.make-docs-checkpoint`, in the hook configuration of the agent tool: `.codex/hooks.json` for Codex, and the `hooks` value of `.claude/settings.json` for Claude Code. The entry is one hook group for the native event `SessionStart`, with the matcher `startup|resume`, and one hook group for the native event `Stop`. Each group has one command with a time limit of 30 seconds. The command runs `make-docs project checkpoint --event session-start` or `make-docs project checkpoint --event turn-end`, with the recorded `node` program and the recorded Make Docs command file, and it sets the variable `MAKE_DOCS_AGENT_HOOK_RUN` to the harness ID. So each importing run is a trigger run in the foreground, under [52-work-store-and-work-queue.md](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT-16: it imports only and writes no project file. The command is one line, and it asks the shell of the agent tool for one thing only: to start the program `/bin/sh` with four arguments in single quotes. The first argument is POSIX shell text that holds no quote and no path, and the `node` program and the command file are the next arguments. So the command does not need the syntax of one shell. Real runs showed that one proven tool gives the command to `/bin/sh` and the other gives it to the login shell of the person. The command does nothing when a recorded file is gone, it runs no `make-docs` command from PATH, it sends no error text to the agent tool, and it always ends with exit code 0, which each proven tool takes as "go on". So a hook never fails and never blocks the agent tool. A hook whose recorded program moved or was removed does nothing and prints nothing until setup writes the entry again, and the machine review of each `make-docs setup system` run reports an installed hook whose programs are gone. The adapter plans, applies, verifies, repairs, and removes the entry under R-HARNESS-1, R-HARNESS-6, and R-HARNESS-7, and each apply writes a receipt into the existing receipt records of the Store under R-HARNESS-17, with no Store schema change. The adapter changes the file as text: each byte that is not a byte of the Make Docs hook groups, or of a list or an object that the entry made, stays as it is. An empty list or object of the person keeps the spaces and line breaks between its brackets. Exactly this holds for a removal. First, a file that did not change after setup comes back byte for byte, with the fingerprint of the file before setup from the receipt: each key, each empty list and object, the spacing, the line ends, and the last line break. Second, a file that setup made is removed, when nothing else is in it. Third, a repair changes only the bytes of the Make Docs hook groups, in their place, and its receipt carries on the fingerprint of the file from before the first install. So a removal after any number of repairs still gives a file that did not change otherwise back byte for byte. Fourth, when the person changed the file after setup, the removal takes out the Make Docs hook groups only: each list and each object stays, also one that the entry made and that is empty now, because nothing says who made it, and no byte of the person is lost. A list that is empty after such a removal keeps the white space that stood after the group, which is the white space of the person or one line break that the install put there. When setup made the file, each list and object that the removal left empty goes. A removal of a file that setup made leaves the folder of the file, also when setup made that folder. A hook group that holds a handler of the person beside the Make Docs handler counts as the Make Docs group, so the person does not add a handler to that group. A write of this method keeps the permission bits of a file that exists, and a file that setup makes has the mode 0600. Eight cases block the method, and the file stays as it is: an entry that looks like one of Make Docs and has no receipt, an entry that changed after its receipt, a file that is not strict JSON, a file with more than 200 lists and objects one inside the other, a file that starts with a byte order mark, a file that its owner cannot write, a file with more than one name, which is a hard link, and a file or a folder of the file that is a symbolic link. Each refusal of setup names the reason and the next step. For an entry with no receipt and for an entry that changed after its receipt, the next step is the removal by hand: the path of the file, and the instruction to delete, in the lists `hooks.SessionStart` and `hooks.Stop`, each hook group whose command holds `MAKE_DOCS_AGENT_HOOK_RUN=`. Setup never makes a read-only file writable, and it never writes through a link. Setup refuses installation and repair on Windows, where no run proves how an agent tool runs the entry. It may remove an exact receipt-proven entry with `none`. Pending recovery changes no hook file on Windows and closes the record with instructions for removal by hand. Codex runs a new or changed hook only after the person reviews and trusts it in Codex with `/hooks`, and setup says so. [07-cli-command-surface-and-lifecycle.md](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-25 owns the selection: only an explicit hook input installs a hook method. Register entries R-048 to R-050 and R-052 hold the support status and the limits. The text of this requirement about the hook groups, the lists `hooks.SessionStart` and `hooks.Stop`, and a file that the person also owns is for Codex and Claude Code. For the file of GitHub Copilot CLI, the removal by hand is to check that each command in the file holds `MAKE_DOCS_AGENT_HOOK_RUN=`, and then to delete the file.

### Manifest Ownership

`selectedSkills` remains the behavior-level selected-skill list.

`skillFiles` remains a managed-output ownership list during transition, but the schema should grow structured agentic ownership records that identify:

- selected artifact kind, name, source manifest, immutable ref, digest, trust/provenance, and scope
- canonical shared payload paths
- symlink exposure paths, link targets, link type, and fallback status
- managed copy-mirror paths and their canonical source payload
- legacy generated stub paths from earlier installs
- exposure mode, with `symlink` preferred and `copy-mirror` fallback
- harness name and path scope
- previous per-harness duplicated payloads that were migrated, preserved, or skipped

Until that schema exists, implementation may represent shared payload files and harness exposures through `skillFiles`, but it must not lose the distinction in audit, backup, uninstall, migration diagnostics, or user-visible dry-run output.

### Migration and Lifecycle Safety

Wrong-private-layout cutover is forward-resume-only: review must state before apply that rollback would recreate the forbidden private layer and is not offered. Ordinary adoption already using standard locations keeps normal resume/rollback. Older saved operations that would write a retired private root refuse safely; never execute them to restore that layer. This correction adds no new URL-backed installation mode.

Upgrade the wrong private layout through a reviewed CLI operation. The review names every old source, new standard destination, link/copy change, backup and ownership effect. Recheck exact bytes, links, scope, selected tools and Store ownership before mutation. Verify the complete destination tree and access paths before removing clean owned old files. Preserve changed, unknown or conflicting content and stop for an explicit disposition; never infer ownership from a path. Remove the retired `.make-docs/agentics/skills` tree and its ancestors only when proven empty and managed. Success must leave no active private Skill layer or unexplained legacy content. Historical backup byte copies may remain under declared backup/archive roots; they are not active installation paths. Update, removal, scope/tool changes, resume/rollback and repeated normal setup/Skills sync must use the same standard-path rules.

Audit distinguishes direct standard directories, additional native links/copies, legacy private payloads, old generated stubs and unowned user content. Link operations unlink without traversing targets. Removal prunes only reviewed empty managed parents and preserves all unrelated contents and sibling Skills. A same-path canonical/native entry has one effective ownership identity.

### Reviewed Existing-Skill Adoption

The W19 R5 requirements below record accepted product direction. The owner accepted the R5 backlog on 2026-09-09 and authorized implementation. The tasks and evidence remain pending.

- R-SKILL-ADOPT-1 (MUST): `setup skills --adopt-existing <csv>` accepts only selected, proved first-party names from the effective registry. It enables explicit review of existing copies; it does not infer ownership from names. Ordinary `setup` offers bundled Skills without adoption flags. PRD [39](39-cli-command-model-and-operation-registry.md) owns the exact grammar, including rejection of `--review` without adoption and adoption with `--remove`.
- R-SKILL-ADOPT-2 (MUST): dry-run produces a complete read-only review and digest. Show target and scope, selected tools and Skills, effective source and package identity, full existing and desired inventory, file and link identities, native exposure effects, backups, ownership changes, and blockers. Create no Store intent, backup, directory, or local marker. Non-interactive apply requires `--review <digest>` for that snapshot; `--yes` alone is insufficient. Interactive review and confirmation bind to the same facts.
- R-SKILL-ADOPT-3 (MUST): reviewed differences or missing files within the declared file set may be reconciled, with recoverable backups of replaced bytes. Unknown extra files, unsafe links, conflicting copies, or another recorded owner block adoption. Preserve the input and report the blocker and next safe action. No broad overwrite or same-name inference may bypass classification.
- R-SKILL-ADOPT-4 (MUST): under the shared operation lock, recheck target, scope, selected tools and Skills, complete file/link inventory, source and package identity, and Store ownership before required intent and mutation. A relevant change invalidates the review. Use the existing pending-operation and recovery services, not a Skill-specific state engine.
- R-SKILL-ADOPT-5 (MUST): record prospective ownership in the global Store even when desired file bytes already match. Do not claim earlier ownership without evidence. Required Store failure blocks the managed ownership change and file writes. The operation retains package version/hash evidence, scope, canonical payload, native exposure, backup references, and the reviewed ownership transition under PRD [38](38-global-store-and-project-state.md).
- R-SKILL-ADOPT-6 (MUST): after adoption, update, repeat, backup, removal, and recovery use the same managed ownership rules in project and global scope. Clean upgrades use new bundled first-party bytes even when old records name remote sources. Edited managed files remain protected conflicts. No update may depend on the old remote source being available.

### Config and Behavior Boundary

Config overlays are read through a make-docs config resolver contract, not plugin-specific or skill-specific routing maps.

Installed skills may render configured labels only after resolving canonical ids, paths, kinds, purpose ids, skill names, and harness names.

If the config resolver is not yet implemented, shared payloads and harness-exposure diagnostics must preserve canonical wording rather than inventing local config parsing.

Shared payloads may instruct agents to call make-docs CLI or MCP operations for deterministic behavior, but selected artifact discovery must remain native and inspectable without a live CLI process.

### Optional Agentics Boundary

Core Make Docs behavior is complete through project routers, system resources, CLI operations, and MCP surfaces without installed agentics. Selected Skills may improve discovery and sequencing or adapt access for a supported harness, but they must delegate deterministic behavior to the same typed operations and return the same receipts.

The first-party Unassisted Goal Testing Skill is a supported optional payload. Its shims follow [08-skills-catalog-and-distribution.md](08-skills-catalog-and-distribution.md): they adapt arguments or receipt formatting only, carry no tester qualification, anti-coaching, scenario, evidence, finding, gate, or run-state policy, and never become a correctness prerequisite.

All seven first-party Skills use the bundled delivery contract owned by PRD 08. Setup installs selected payloads into the shared content root and exposes them through the native harness paths above. The `naive-uat` adapter follows this common delivery rule without changing the shared UAT workflow or policy.

Make Docs has no general plugin, hook, extension, workflow-bundle, or Playbook-generated Skill product. It admits two bounded kinds of hook, and no other: the git hooks that setup offers for each project ([07-cli-command-surface-and-lifecycle.md](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-15), and a hook method of a first-party adapter with real capability evidence. The git hooks belong to no agent tool. The bounded first-party harness adapters in R-HARNESS are part of setup, not a third-party plugin system. Any additional adapter or method needs a traced non-Playbook purpose, an existing owning PRD, real harness capability evidence, explicit selection, and safe install and removal authority; [30-plugin-substrate-and-workflow-bundles.md](30-plugin-substrate-and-workflow-bundles.md) owns that admission boundary.

### No-Default-Skills

Bare install and default sync write no selected skill payloads and no harness exposures.

Shared agentics are written only when the user explicitly selects Skills through an accepted manifest and selection flow.
## Non-Requirements

- No generated-stub default behavior.
- No symlink-only behavior without copy-mirror fallback.
- No silent fallback from native exposure to generic stubs.
- No general third-party plugin, hook, extension, workflow-bundle, Playbook, Protocol, packaging-compiler, or generated-bundle contract. The two bounded kinds of hook of the Optional Agentics Boundary are not a general hook contract.
- No harness method that bypasses the operation access contract, explicit write permission, reviewed host change, or parity proof.
- No broader alternate-source trust redesign; PRD 08 owns the first-party bundled delivery contract.
- No automatic selected Skill or other agentic installation.
## Acceptance Criteria

- Selected project-scope skills install one shared payload plus native harness exposure.
- Selected global-scope skills install one home-scoped shared payload plus home-scoped native harness exposure.
- Bare installs write no selected agentic payloads or harness exposures.
- Manifest/dry-run output distinguishes shared payloads, symlink exposures, copy mirrors, legacy stubs, and migrated duplicated payloads.
- Modified or custom harness skills are preserved or reviewed rather than inferred as make-docs-owned.
- Backup and uninstall use one reviewed audit snapshot.
- Successful fresh installation and verified upgrade leave no active `.make-docs/agentics` layer. Project single-harness setup creates only that selected standard Skill root; legacy or unselected roots are removed only with exact managed ownership and empty-parent proof.
- Cross-platform validation proves symlink-preferred behavior and copy-mirror fallback without relying on generic stubs.
- The optional Unassisted Goal Testing Skill remains absent from default installs, delegates only to typed CLI operations, and does not duplicate testing policy.
- Core routers, resources, CLI, and MCP remain complete when no Skill is selected or exposed.
- Adoption proof covers read-only review, required digest, stale package/input/selection/ownership refusal, reviewed known-file replacement with backups, and blockers that preserve unsafe or unknown content.
- Ownership-only adoption creates the required Store record; unavailable Store and interrupted apply cannot claim success or create project-local state.
- Isolated project/global lifecycle checks cover native symlink and copy exposure, repeat, update from old first-party remote provenance without fetch, edited-file conflict, removal, and shared recovery.
- Isolated-home tests prove exact Codex and Claude Code native changes, user-entry preservation, verified-executable rules, separate machine and project receipts, drift states, and idempotent repeat setup.
- Direct installed-harness tests prove each shown connection method. Pi stays absent until its first-party extension passes the same lifecycle, adapter-admission, package, and testing gates.
- Copilot CLI and GitHub Copilot app have separate installed-client proof and support states. A managed CLI entry never implies an app pass. A same-name app-owned entry remains untouched and blocks the app claim until its effective source is reviewed.
- Each built hook method passes its adapter tests for plan, apply, verify, drift, repair, and removal, keeps each byte of an entry of another owner, and gives the file of the agent tool back byte for byte on removal. One recorded real session of each tool with a hook method shows the checkpoint at the session start and at the turn end with no prompt from the person. No hook method is installed without its explicit hook input.
- Codex rule tests prove exact-prefix and outside-sandbox behavior. Claude Code rule tests prove both permission and sandbox behavior without broad home access, or the method stays unavailable with one useful action.
## Contracts and Data

The named paths, schemas, state records, metadata fields, and evidence shapes in Requirements are normative contracts for this capability.
## Integrations

This capability integrates with the adjacent current authorities linked from Requirements and Source Anchors; those authorities remain owners of their own boundaries.
## Rebuild Notes

A rebuild must preserve the requirement identifiers, stable semantic anchors, ownership boundaries, and failure-safe behavior stated here. Implementation evidence does not silently weaken this authority.
## Requirement History

### 2026-09-18 — W22 R0

- Affected requirement or section: `Harness Connection Methods` and `Current Caller Trust`
- Previous contract: Store receipts and executable facts were part of effective state, but historical proof and current caller proof did not have one strict separation.
- Replacement contract: Receipts are history; every Store-backed call proves its current route, operation, native entry, executable when applicable, and separate approvals.
- Rationale: Copied or stale evidence must not survive a changed launch path, native rule, scope, or permission.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-14 — W19 R6 P3

- Affected requirement or section: `Harness Adapter Contract`, method inventory, and native access lifecycle.
- Previous contract: Provider, model, runtime, scenario, tuple, registry, and promoted-result data controlled harness method eligibility.
- Replacement contract: Bounded source-owned static adapters declare Codex and Claude Code methods, native entries, allowed operations, lifecycle behavior, blockers, and next actions. Tests cannot inject a second method inventory.
- Rationale: Known harness support is a reviewed product contract, not a runtime discovery problem.
- Source: [P3 design](../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md) and [P3 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/03-static-harness-adapters-and-conformance-retirement.md)

### 2026-09-12 — W19 R6

- Affected requirement or section: `Native Harness Exposure`, `Harness Connection Methods`, `Optional Agentics Boundary`, `Non-Requirements`, and `Acceptance Criteria`
- Previous contract: native exposure covered selected Skill files and excluded a current harness-adapter or extension installation contract.
- Replacement contract: setup has bounded first-party adapters for conformance-proven native methods, while Skills remain separate and no general plugin system is created.
- Rationale: users need safe Store-backed agent access in harnesses that can use MCP, native rules, or a future first-party extension.
- Source: [Unified Setup and Harness Access](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/00-overview.md)

### 2026-09-09 — W19 R5 Standard-Location Correction

- Prior requirement: private project/home `.make-docs/agentics/skills` payloads with native links/copies.
- Replacement: scope/harness-aware standard agent directories defined above, with Store-only state and reviewed old-path upgrade.
- Rationale: the coordinator repeated a rejected installation-layer assumption; the owner reported a prior Skill installation had already been removed for this same mistake. This is our correction, not a new owner clarification or URL-symlink product.
- Source: [R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md#standard-layout-correction) and [R5 phase](../work/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/01-skills-and-managed-adoption.md#standard-layout-correction).


### 2026-08-08 — Not assigned

- Affected requirement or section: `Consolidated capability ownership`
- Previous contract: Current requirements were also represented by standalone editorial PRDs 32.
- Replacement contract: The applicable current requirements are inline in this authority and its linked product owners; the standalone editorial records are retired from the active set.
- Rationale: Active PRDs own product subjects and do not preserve editorial operations as product authority.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)


### 2026-08-08 — W17 R2

- Affected requirement or section: `Document identity and current authority`
- Previous contract: The capability was represented as a standalone editorial change record whose title and structure described how the PRD set was modified.
- Replacement contract: This document now states the current canonical shared agentic payloads and native harness exposure requirements inline as product authority.
- Rationale: Active PRDs describe the current product shape; editorial operations belong in plans, work, and history.
- Source: [Shared agentics design](../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md)

### 2026-08-14 — W19 R1

- Affected requirement or section: `Shared Agentics Store; Manifest Ownership; Optional Agentics Boundary; No-Default-Skills`
- Previous contract: The shared store reserved plugin payloads and inherited Playbook-generated plugin and skills-bundle installation while treating general plugin exposure as a future selected-agentics path.
- Replacement contract: Shared installation and native exposure retain explicitly selected Skills only; core operation is complete without agentics, the first-party Naive-UAT Skill is optional and CLI-delegating, and no plugin, hook, extension, workflow bundle, Playbook-generated output, or untraced adapter is admitted.
- Rationale: Optional agentics must have a traced non-Playbook purpose and honest harness evidence, while unsupported plugin and Playbook packaging infrastructure must not remain a current product promise.
- Source: [W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [accepted W19 R1 plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

### 2026-09-03 — W19 R1 P7

- Affected requirement or section: `Optional Agentics Boundary`
- Previous contract: The shared lifecycle and native harness projection were fixed, but P7 had no payload origin for the first-party Unassisted Goal Testing Skill.
- Replacement contract: P7 uses a bundled local payload and no remote fetch for this one selected first-party Skill. The general selected-Skill delivery model stays open.
- Rationale: P7 can use the existing ownership and exposure contract without expanding the decision to all Skills.
- Source: [W19 R1 P7 work record](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/07-naive-uat-workflow-persona-and-evidence.md) and [D-005](03-open-questions-and-risk-register.md#d-005-skills-delivery-diverges-from-earlier-bundled-payload-expectations)

### 2026-09-09 — W19 R5 First-Party Skills and Managed Adoption

- Affected requirement or section: Shared Agentics Store; Reviewed Existing-Skill Adoption; Optional Agentics Boundary; Acceptance Criteria.
- Previous contract: Shared content language permitted local metadata and offered no exact reviewed adoption contract; bundled UAT was a special case.
- Replacement contract: Shared installed content paths stay unchanged, while all operational records stay in the global Store. Selected first-party adoption requires a complete digest-bound review, protected replacement, lock-time rechecks, and durable ownership even with matching bytes.
- Rationale: Allow existing copies to enter management without guessing ownership or losing user content.
- Source: [R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md) and [R5 plan](../plans/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-overview.md). The owner accepted the R5 backlog on 2026-09-09 and authorized implementation. Implementation tasks and evidence remain pending.

### 2026-09-14 — W19 R6 P2

- Affected requirement or section: `Harness Connection Methods`
- Previous contract: P1 named Codex and Claude Code rule methods but did not settle exact caller identity or Claude Code's separate sandbox control, and its support input remained test-only.
- Replacement contract: Codex exact rules and Claude permission-plus-sandbox behavior require real proof, broad home access is prohibited, and production support comes only from the central tuple registry.
- Rationale: a native file fixture does not prove that a restricted harness can safely use the Store.
- Source: [corrected W19 R6 design](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 P2 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/02-corrective-production-path-and-acceptance.md)

### 2026-09-16 — W19 R8

- Affected requirement or section: `Harness Connection Methods`
- Previous contract: First-party static adapters required a verified executable and exact native identity, but normal package-manager links could fail before resolution, known prerequisites could render as available and later blocked, and unsupported MCP clients had no bounded setup path.
- Replacement contract: Verification accepts only a safely resolved exact package bin. Method state is consistent. A bounded generic MCP profile supplies client-owned configuration output and reviewed identity. Active tasks can refresh access and retry one operation without losing Store-free progress.
- Rationale: Both first-party MCP methods were shown as available and then blocked by a generic executable error, while an agent repeated a method choice instead of recovering access.
- Source: [W19 R8 design](../designs/2026-09-16-store-access-bootstrap-and-remediation.md) and [plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)

### 2026-10-24 — W27 R0

- Date: 2026-10-24
- Coordinate: W27 R0
- Affected requirement or section: `Harness Connection Methods` and `Acceptance Criteria`
- Previous contract: Codex and Claude Code were the only first-party static adapters. Generic MCP setup could serve another local client, but it never edited that client's native files.
- Replacement contract: Copilot CLI may gain a reviewed user MCP entry through one static adapter. The Copilot app is a separate proved consumer. Its own MCP install path stays user-owned, and any unknown effective entry blocks the app support claim.
- Rationale: GitHub documents both CLI-config reuse and an independent app MCP install path. A CLI entry alone cannot prove the app's effective source.
- Source: [W27 R0 design](../designs/2026-10-24-w27-r0-github-copilot-cli-and-app-support.md) and [P1 plan](../plans/2026-10-24-w27-r0-github-copilot-support/01-contract-and-native-probe.md)

### 2026-11-28 — W35 R0 P5

- Date: 2026-11-28
- Coordinate: W35 R0 P5
- Affected requirement or section: `### Optional Agentics Boundary`; `## Non-Requirements`.
- Previous contract: "Make Docs has no general plugin, hook, extension, workflow-bundle, or Playbook-generated Skill product." No hook of any kind was admitted.
- Replacement contract: The same sentence, with two bounded kinds of hook admitted: the git hooks that setup offers for each project, and a hook method of a first-party adapter with real capability evidence. The Non-Requirements line says that these two are not a general hook contract.
- Rationale: The owner approved this change on 2026-11-27 (design OD-10, option B), with the clarification that the sentence was meant for hooks that belong to one agent tool. This phase builds the git hooks. A later phase builds the hook method of an adapter.
- Source: [W35 R0 P5](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/05-git-hooks-in-setup.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-git-hooks-in-setup).

### 2026-11-28 — W35 R0 P6

- Date: 2026-11-28
- Coordinate: W35 R0 P6
- Affected requirement or section: New R-HARNESS-23; R-HARNESS-2; `## Acceptance Criteria`.
- Previous contract: An adapter had connection methods only. The Optional Agentics Boundary admitted a hook method of a first-party adapter with real capability evidence, and no adapter had one.
- Replacement contract: A first-party adapter can have one hook method, `checkpoint-hook`, which is no connection method. Codex and Claude Code have it, each with the support status `stable` and the tool version of the real run. GitHub Copilot CLI gets one by the owner's decision and has none yet, because no real run of its hook contract exists. The method owns one native entry, runs the checkpoint as a trigger run at the session start and at the turn end, never fails or blocks the agent tool, keeps each byte of another owner, and has a receipt in the existing Store records. The entry command starts `/bin/sh` with the shell text and the two recorded programs as arguments. A removal gives an unchanged file back byte for byte, also after a repair, and keeps the permission bits. The method refuses a file with a byte order mark, a read-only file, a hard link, a file that is nested too deep, and a symbolic link, each with its next step. R-HARNESS-2 names the two tools with a hook method. The Acceptance Criteria gain one line.
- Rationale: The owner chose a hook for each agent tool with proof of support on 2026-11-27 (design OD-10 option B and OD-13, which answered owner gate OG-7), decided that such a hook always needs an explicit input, and decided on 2026-11-28 that a person who wants a foreground hook, or a hook whose output an agent can see, uses the hook of an agent tool. The name of the method, its events, its output, its time limit, the refusal on Windows, and the text edits are proposals of the builder, which the owner accepted as built on 2026-12-07. The owner accepted these choices as built on 2026-12-07.
- Source: [W35 R0 P6](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/06-agent-tool-hooks.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-agent-tool-hooks).

### 2026-11-28 — Windows Hook Recovery

- Date: 2026-11-28
- Coordinate: W35 R0 P6
- Affected requirement or section: R-HARNESS-23.
- Previous contract: Setup refused the hook method on Windows, but the general pending recovery rule could finish or undo its entry before that refusal.
- Replacement contract: Windows refuses installation and repair, closes pending hook records without writing settings, and permits only explicit removal of an exact receipt-proven entry. The review states the platform limit.
- Rationale: RF-59 is the builder's safe boundary after the Windows CI failure and code review. The owner accepted it as built on 2026-12-07. It admits no Windows hook execution support.
- Source: [P6 Windows CI repair](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-windows-ci-repair).

### 2026-11-30 — W35 R0 P7

- Date: 2026-11-30
- Coordinate: W35 R0 P7
- Affected requirement or section: R-HARNESS-23.
- Previous contract: GitHub Copilot CLI had no hook method, because no real run of its hook contract existed.
- Replacement contract: GitHub Copilot CLI has the hook method `checkpoint-hook`, with the support status `preview`. Make Docs owns one file for it alone. Its hook run prints nothing. The requirement names each part of the contract that no run proved, and the place of the machine file is one of them.
- Rationale: The owner decided on 2026-11-27 that each of the three agent tools gets a hook method, and chose on 2026-11-30 that a real run is made on a computer that has the program (question RF-36). The orchestrator made that run on 2026-11-30 and gave the builder the record. The file of its own, the silent hook run, the refusal with a custom home folder of the tool, the folder removal, and the admission with parts of the contract not proven are proposals of the builder (RF-72 to RF-78), which the owner accepted as built on 2026-12-07.
- Source: [W35 R0 P7](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md), the [record of the real run](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence/p6/third-tool-real-run.md), and the [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-hook-method-of-the-third-agent-tool).

### 2026-11-30 — W35 R0 P7 Second Real Run

- Date: 2026-11-30
- Coordinate: W35 R0 P7
- Affected requirement or section: R-HARNESS-23.
- Previous contract: The place of the hook file of GitHub Copilot CLI for the whole computer was from the help of the program and from no run, and the requirement said so.
- Replacement contract: A real run proved that place on macOS, also in a folder that is not trusted. The requirement names the smaller set of parts that no run proved. The support status stays `preview`.
- Rationale: The owner approved a second real run on 2026-11-30, and the orchestrator made it on that day. The owner accepted proposals RF-73 and RF-78 as built on 2026-12-07, with support status `preview` and the stated gaps. Run H on 2026-12-08 UTC proved the built three-entry hook, model-visible `postToolUse` output after `bash`, and access to the temporary Store for the importing hook. The method remains `preview`.
- Source: the [record of the real runs](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence/p6/third-tool-real-run.md) and the [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-second-real-run-for-the-third-agent-tool).

### 2026-12-07 — W35 R0 P7 Post Tool Reminder

- Date: 2026-12-07
- Coordinate: W35 R0 P7
- Affected requirement or section: R-HARNESS-23.
- Previous contract: The Copilot hook had two importing entries and gave the model no hook text.
- Replacement contract: A third `postToolUse` entry checks whether work files wait for sync and gives the model one JSON `additionalContext` reminder when they do. It never syncs or writes the Store or project. The support status remains `preview`.
- Rationale: The owner chose the post-tool check after a real probe proved that this event's output reaches the model. RF-87 to RF-93 retain the builder's choices for review.
- Source: [Phase 7 acceptance](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md) and the [real-run record](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence/p6/third-tool-real-run.md).

## Source Anchors

- [W19 R8 Store Access Bootstrap and Remediation](../designs/2026-09-16-store-access-bootstrap-and-remediation.md)
- [W19 R8 plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)
- [W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md)
- [W19 R1 plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

- [../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md](../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md)
- [../designs/2026-06-27-shared-agentics-native-harness-exposure-correction.md](../designs/2026-06-27-shared-agentics-native-harness-exposure-correction.md)
- [../plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md](../plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md)
- [../plans/2026-06-27-w17-r3-shared-agentics-native-harness-exposure-correction/00-overview.md](../plans/2026-06-27-w17-r3-shared-agentics-native-harness-exposure-correction/00-overview.md)
- [../work/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-index.md](../work/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-index.md)
- [08 Skills Catalog and Distribution](08-skills-catalog-and-distribution.md)
- [18 Compatibility Audit and Migration Disposition](18-compatibility-classification-and-migration-safety.md)
- [21 Tool Directory System Custom Resource Tiers](21-project-tool-directory-and-resource-tiers.md)
- [08 Skills Catalog and Distribution](08-skills-catalog-and-distribution.md)
- [34 Playbook Authoring Contract and Model](34-playbook-authoring-contract-and-model.md)
- [30 Harness Plugin Substrate Workflow Bundles](30-plugin-substrate-and-workflow-bundles.md)
- [38 Global Store and Project State](38-global-store-and-project-state.md)
- [36 Playbook Packaging Compiler and Harness Adapters](36-playbook-packaging-compiler-and-harness-adapters.md)
- [../designs/2026-06-29-playbook-packaging-and-harness-adapter-registry.md](../designs/2026-06-29-playbook-packaging-and-harness-adapter-registry.md)
- [../plans/2026-06-29-w18-r5-playbook-packaging-and-harness-adapter-registry/00-overview.md](../plans/2026-06-29-w18-r5-playbook-packaging-and-harness-adapter-registry/00-overview.md)
- [../designs/2026-06-20-playbook-contract-and-run-playbook.md](../designs/2026-06-20-playbook-contract-and-run-playbook.md)
- [../plans/2026-06-23-w18-r1-playbook-contract-run-playbook/00-overview.md](../plans/2026-06-23-w18-r1-playbook-contract-run-playbook/00-overview.md)
- [../designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md](../designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md)
- [../plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md](../plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md)
- `packages/cli/src/skill-catalog.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/planner.ts`
- `packages/cli/src/install.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/src/backup.ts`
- `packages/cli/src/uninstall.ts`
- `packages/cli/src/skills-ui.ts`
- `packages/cli/tests/skill-catalog.test.ts`
- `packages/cli/tests/install.test.ts`
- `packages/cli/tests/audit.test.ts`
- `packages/cli/tests/backup.test.ts`
- `packages/cli/tests/uninstall.test.ts`
- `scripts/smoke-pack.mjs`
