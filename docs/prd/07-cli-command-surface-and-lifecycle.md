# 07 CLI Command Surface and Lifecycle

## Purpose

This subsystem owns the project-facing review and execution flows behind the current `make-docs` operator surface: context-aware bare setup, `setup`, `setup reconfigure`, `setup skills`, `setup backup`, and `setup remove`. [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md) owns the complete command grammar, registry-derived `run` surface, MCP exposure, and machine-level `update` and `uninstall`; this PRD owns the wizard, selection, plan/apply, and safety-first shared-audit behavior that those project lifecycle commands invoke.

The user-facing contract is broader than a thin command parser. `runCli`, `validateParsedArgs`, and the removed-command validation helpers in `packages/cli/src/cli.ts` define interactive boundaries, pre-mutation review, and legacy-command rejection; `LifecycleRenderer` and `createClackLifecycleRenderer` in `packages/cli/src/lifecycle-ui.ts` summarize lifecycle risk.

## Scope

This document covers:

- top-level command parsing, validation, dispatch, and help text in `Command`, `ParsedArgs`, `parseArgs`, `validateParsedArgs`, `runCli`, and `printHelp` in `packages/cli/src/cli.ts`
- the interactive selection wizard, review loop, and conflict-resolution prompts in `runSelectionWizard`, `renderWizardReviewSummary`, and `promptForManagedFileConflictResolutions` in `packages/cli/src/wizard.ts`
- lifecycle rendering and confirmation checkpoints in `LifecycleRenderer` and `createClackLifecycleRenderer` in `packages/cli/src/lifecycle-ui.ts`
- project backup and removal execution behavior behind `setup backup` and `setup remove` in `runBackupCommand` and `runUninstallCommand` in `packages/cli/src/backup.ts` and `packages/cli/src/uninstall.ts`
- the shared audit model that decides removable, preserved, skipped, and prunable paths in `createAuditReport` and `classifyPrunableDirectories` in `packages/cli/src/audit.ts`
- the public CLI promises captured by tests in `packages/cli/tests/cli.test.ts`, `packages/cli/tests/wizard.test.ts`, `packages/cli/tests/backup.test.ts`, `packages/cli/tests/uninstall.test.ts`, and `packages/cli/tests/lifecycle.test.ts`

This document does not re-specify the full install asset catalog, manifest schema, or skill-packaging internals. Those are only covered here where they change the user-visible command surface, selection semantics, or lifecycle safety contract, for example when `runCli` delegates through `runSkillsCommand` in `packages/cli/src/cli.ts` or when `createAuditReport` in `packages/cli/src/audit.ts` consults manifest- and profile-derived expectations.

Code anchors:

- `packages/cli/src/cli.ts` — `runCli`, `parseArgs`, `validateParsedArgs`, `printHelp`
- `packages/cli/src/wizard.ts` — `runSelectionWizard`, `renderWizardReviewSummary`, `promptForManagedFileConflictResolutions`
- `packages/cli/src/lifecycle-ui.ts` — `LifecycleRenderer`, `createClackLifecycleRenderer`
- `packages/cli/src/backup.ts` — `runBackupCommand`, `prepareBackupExecution`, `executePreparedBackup`
- `packages/cli/src/uninstall.ts` — `runUninstallCommand`, `UninstallReviewPlan`
- `packages/cli/src/audit.ts` — `createAuditReport`, `classifyPrunableDirectories`

## Component and Capability Map

### Public command model

- The [current command taxonomy](./39-cli-command-model-and-operation-registry.md) has eleven top-level groups, one per capability: `setup` with `setup system`, `setup reconfigure`, `setup skills`, `setup backup`, `setup store`, and `setup remove`; `project` for project-surface operations; `resource` with `resource list`, `resource read`, and `resource ensure`; `work`, `backlog`, `lifecycle`, `factory`, and `check` for registry operations; `mcp`; and top-level `update` and `uninstall` for machine-footprint tool self-management. Bare `make-docs` starts guided setup when no install is present and otherwise shows status and help without auto-sync. A renamed command keeps its old spelling only as a hidden migration alias under PRD 39 R-MIG-1; review, confirmation, and lifecycle-safety semantics apply under these spellings.

The root parser and help system must present that taxonomy directly, route only registry-admitted operations below their groups, and reject every noncurrent spelling that is not a migration alias with guidance naming the accepted command. Implementation and test anchors from the pre-PRD 39 parser are provenance, not command authority; their historical taxonomy is recorded only under Requirement History.

The existing Playbook and Protocol CLI and MCP surfaces are a staged compatibility exception. P3 freezes those surfaces and adds no legacy behavior or support claim. P5 is the quiescence stop barrier. P8 owns the fresh trace, backup, and removal.

### Interactive wizard and review flow

- [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md) owns prompt, template, and reference wizard questions and review rows.
- [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) owns skill selection and review language; no required/default/optional category contract exists.
- Full setup validates whether each saved or changed selection belongs to its owning subplan before final review. It does not collect a Skill, harness, machine, project, or resource choice that the selected entry cannot apply or route.
- Machine, project, Skills, and resource placement are separate reviewed subplans inside one ordered setup result. Their statuses, blockers, and next actions remain visible independently.

### Checkout Move Review

The checkout-move flow below is the accepted 2.0.6 contract. The installed 2.0.5 tool does not yet provide this review. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) remains open until implementation and installed-package proof pass.

- R-SETUP-MOVE-1 (MUST): setup validates target config and reads its project ID before path-bound manifest lookup and fresh-project classification. The ID finds candidate checkouts. It does not alone prove a move or grant ownership.
- R-SETUP-MOVE-2 (MUST): setup calls the shared read-only preview in [PRD 39](39-cli-command-model-and-operation-registry.md#checkout-path-update-and-safety-stop-r-checkout). Before editable install selections, the review names the project, selected checkout, old path, current path, and exact effect. A recognizable moved install is not presented as fresh.
- R-SETUP-MOVE-3 (MUST): the choices are `Move this existing install here`, `Register a separate checkout`, and `Cancel`. An unsafe choice is unavailable with its reason and one safe next action. Setup cannot guess a source from a name, timestamp, first matching row, or `--yes`.
- R-SETUP-MOVE-4 (MUST): an existing old path cannot lose its checkout record to another path. Ambiguous records need explicit source selection and valid independent proof. Pending work, active writers, competing claims, unsafe paths, unsupported schemas, and invalid identity stop only the affected move. The result names the failed check and safe recovery or review route. Discovery does not migrate a Store or rewrite identity.
- R-SETUP-MOVE-5 (MUST): status, preview, dry-run, cancel, and unanswered review create no durable binding, journal, review token, identity, ownership, or project-file change. Short-lived Store access leases may protect reads and must be released. Direct and guided callers use the same proof and result.
- R-SETUP-MOVE-6 (MUST): a path-only move uses the Store-only atomic operation in [PRD 38](38-global-store-and-project-state.md). It preserves project files, config bytes, ledger bytes, project and checkout IDs, prior history, and host settings. A later setup approval does not widen move access.
- R-SETUP-MOVE-7 (MUST): `Register a separate checkout` leaves the move flow for a separate reviewed install/adoption action with project-write admission. It keeps the project ID and creates a new checkout ID and ownership record. It cannot automatically move an absent source, copy source pending work, or claim unproved files.
- R-SETUP-MOVE-8 (MUST): after the move, setup rereads the bound manifest and saved selections before ordinary setup planning. Later project, machine, Skill, or resource edits need their own applicable review and approval. Later failure or cancel preserves the completed move result and names the exact remaining action.
- R-SETUP-MOVE-9 (MUST): each explicit target uses its own config and checkout. Parent approval cannot move or adopt nested kit records. A repeated move recognizes completion under the shared proof rules. It cannot mint identity or duplicate the receipt.
- R-SETUP-MOVE-10 (MUST): human and JSON results distinguish move candidate, completed move, separate-checkout route, cancelled, and blocked states. The user can identify the effect and next action without knowing the Store schema. Agent Human Experience Review follows the [canonical contract](../../.make-docs/system/contracts/human-experience-contract.md). Guided Progress Review stays optional and advisory under [PRD 50](50-proportionate-testing-and-human-centered-validation.md).


### Interactive Selection Contract

- Fresh setup defaults to machine-served contract, prompt, reference, and template bodies with no eager project snapshot. It installs Designs, Plans, PRD, and Work without a document-type question. Existing partial projects keep their current document families until the user reviews an expansion. Setup always plans the configured-harness router foundation at the project root, `docs/`, `.make-docs/`, `.make-docs/system/`, and the four typed system directories. It keeps `docs/assets/` and its configured-harness root routers on demand. It creates no shared, Persona, testing, or legacy-family child until content needs that path. Shared inputs use `docs/assets/project/`; audience assets use `docs/assets/<persona-slug>/`; archive remains `.make-docs/archive/`. The always-present docs router exposes default audiences, config, and exact selected asset-router filenames before the assets root exists.
- The retired `--no-prompts`, `--templates`, and `--references` spellings remain invalid rather than aliases. Non-interactive setup/reconfigure accepts only the canonical explicit projection input defined by the command model or valid saved project config intent and never silently broadens a projection choice outside explicit adoption review.
- A portable checkout uses valid saved config choices before fresh defaults. If resource intent is absent, explicit adoption may offer a complete and unambiguous local four-type projection for review. A partial local set needs a choice. Saved project harness methods are preselected only when valid and permitted by machine intent; a machine maximum is a bound, not a selected method.
- Full-install and skills-only selection surfaces present one explicitly selectable skill list. They do not render `Default`, `Optional`, `Required skills`, or `Optional skills` categories; every skill row is selectable and deselectable; and the highlighted detail panel plus bottom selected-skill summary and instructions remain. Both entry points use one source-owned interaction model and renderer. The same effective manifest, saved selection, scope, harness support, and trust data must produce the same list, detail panel, selected summary, instructions, words, keys, cancellation result, and saved selection.
- Non-interactive opt-in selection, including `--selected-skills all`, may install first-party skills. The CLI has no `--optional-skills` alias and performs no compatibility migration for deprecated skill-selection state.

- R-SETUP-CLI-1 (MUST): the interactive project flow shows project state, harness selection, support methods for each harness, any missing machine setup, system-resource placement, and one exact grouped review. It does not ask for document types on a fresh project.
- R-SETUP-CLI-2 (MUST): each harness method is described by the access it grants and the operations it enables. The CLI does not describe MCP as required for all harnesses. It shows only methods that the source-owned static harness adapter declares and that direct product and release checks prove.
- R-SETUP-CLI-3 (MUST): the review groups effects under `This computer` and `This project`. Machine writes require a separate approval. Apply completes and verifies the machine operation before it starts the project operation.
- R-SETUP-CLI-4 (MUST): `setup system` opens the machine portion directly. Project setup may open the same flow inline. `setup reconfigure` and `setup skills` use the same state and planning services. Backup and removal remain separate flows.
- R-SETUP-CLI-5 (MUST): harness detection assists the user but never limits the supported list or counts as installed support. A skipped method remains a valid choice, and the review explains the resulting agent limits without describing Store-free resource reads as blocked.
- R-SETUP-CLI-6 (MUST): the resource placement step offers the installed provider, all local copies, or selected resource types. It explains that local copies improve portability and direct file access. It does not say that copies grant Store access or harness permission.
- R-SETUP-CLI-7 (MUST): after harness selection, the flow presents one method-and-access screen for each selected harness. That screen includes the harness's optional Skills. The project resource step follows all harness screens. The final review then separates computer and project changes.
- R-SETUP-CLI-8 (MUST): a method is selectable only when the source-owned static adapter declares it and the method is implemented. Setup does not use a provider, model, runtime, scenario, tuple, result record, or support registry as an eligibility gate. An unavailable method remains visible only when its reason and one useful next action help the person. The action must change a condition or open the owning setup path. It must not only rerun the same blocked command.
- R-SETUP-CLI-9 (MUST): apply writes the reviewed project harness selection to `.make-docs/config.yaml` through the config-preserving writer. A repeat reads the saved project choice, live native state, Store receipt, and pending operation. It reports current, drifted, blocked, unsupported, or incomplete state before it asks for a change.
- R-SETUP-CLI-10 (MUST): non-interactive setup requires one explicit connection method for every selected harness when machine setup is requested. Missing, conflicting, or unsupported method input fails before writes. `--dry-run` uses the same resolution and prints the exact machine and project plan. `--yes` is approval only. It never selects `none` or another method. For the git hooks, the machine preference is the explicit selection when it is on.
- R-SETUP-CLI-11 (MUST): `setup`, `setup reconfigure`, and `setup skills` inspect pending Store work for the target checkout before the first editable question. A pending operation stops the new setup flow and reports its operation type, saved-plan state, last safe stage, and one permitted next action. The stopped flow writes no project file, durable Store row, backup, or native configuration. Transient Store access leases do not count as durable setup state.
- R-SETUP-CLI-12 (MUST): full setup can apply a reviewed Skill change. It must not collect a valid selected-Skill change and reject that change only after the interview. The focused command can limit its final plan to Skill changes without using a second interview contract.
- R-SETUP-CLI-13 (MUST): for explicit portable-checkout adoption, non-interactive setup may use a valid saved project method when the machine already permits it. If no valid saved or command-line method exists for a selected harness, setup stops before writes. The explicit adopt choice selects keep by default; `--conflicts` can state keep or request overwrite. The planner expands that policy into the frozen per-path review map. Interactive dry run collects or displays the same conflict resolutions as apply, then reports the same blocked or ready result without writing.
- R-SETUP-CLI-14 (MUST): plain `make-docs setup` with a valid project ID, no installed record in this Store, and no local legacy manifest stops before any write. Interactive setup offers `Adopt this checkout`, `Continue with normal setup`, and `Cancel`, then shows the plan for the selected path. Plain `setup --yes` returns blocked and names `make-docs setup --adopt --yes` in `nextAction`. Dry run offers the same choice or blocked result without writing. Plain setup never silently treats the checkout as fresh. A local legacy manifest keeps its reviewed migration route.
- R-SETUP-CLI-15 (MUST): setup handles three git hooks for one project, and only after a person selected them. The hooks are `post-commit`, `post-merge`, and `post-rewrite`. Each one runs `make-docs project checkpoint --event commit`, which imports. Setup installs no hook after a branch change, and it writes no block into `post-checkout`. After a branch change no checkpoint runs, and the reminder line of the next Make Docs command tells a person that files wait ([PRD 52](52-work-store-and-work-queue.md) R-WORK-REMIND). A hook starts the checkpoint in the background and returns, so git does not wait, and a hook in that mode prints nothing, in every case. Only when the last background run of the checkout did not end does a hook run the checkpoint in the foreground ([PRD 52](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT-15). The hook after a rewrite runs for each rewrite, also for an amended commit. Make Docs sets no machine-wide git hooks path, and it puts no hook setting in project config.
- R-SETUP-CLI-16 (MUST): before setup writes a hook file, it shows the hook review: each of the three hook paths, what setup does with that file, what the block runs, the command that a hook runs, the limits of the hooks, and the exact block of each hook. The review states the run mode in plain words: that each hook starts the checkpoint in the background, that the person sees nothing from a hook, and where the person finds the result, which is `make-docs work status` and the reminder line of the next Make Docs command. It states the foreground fallback and when it applies, the bound of each wait for the Store in each mode, and the folder in the Store folder that holds the facts of the hook runs of this checkout. A dry run shows the same review, and the JSON result holds each path and each exact block, the run mode (`runMode`), the fallback (`runFallback`), and that folder (`runStateDir`). A run with no selection writes no hook file and no hook record.
- R-SETUP-CLI-17 (MUST): the machine step of setup asks one machine preference: whether Make Docs installs the git hooks automatically in each new project on this computer. "No" is selected first when global config holds no answer. `make-docs setup system` shows the question in each interactive run, with the current value selected first. The same flow inline in project setup asks it only when global config holds no answer yet. `make-docs setup system --git-hooks-for-new-projects <yes|no>` sets it in a non-interactive run, and no other command takes that input. `--yes` alone never changes the preference, and no answer leaves global config with no preference, which means "No". The machine review shows the change under `This computer`. A change writes one value of global config ([PRD 38](38-global-store-and-project-state.md) R-HOOK-STATE-7). Turning the preference on installs no hook in any project by itself, and turning it off removes no hook that a project has. An update of Make Docs never turns the preference on and never installs a hook by itself. The preference concerns the git hooks only: it never installs a hook that belongs to one agent tool.
- R-SETUP-CLI-18 (MUST): setup installs the git hooks only by one of three selections. First: the hook input `--git-hooks` of `make-docs setup` or `make-docs setup reconfigure`, with the machine preference on, off, or absent, in a new project and in an older project. Second: an explicit "yes" to the offer of an interactive project setup. Third: the machine preference, when it is on, in a new project. `--no-git-hooks` installs no hook in that run and holds over the preference. `--git-hooks` with `--no-git-hooks` fails before any write. A setup with no terminal and no `--yes` installs no hook. `--dry-run` uses the same resolution and prints the exact hook plan. With the preference off or absent, `make-docs setup --yes` with no hook input installs no hook and says so in one line that names `make-docs setup --git-hooks`.
- R-SETUP-CLI-19 (MUST): the machine preference installs the git hooks automatically only in a new project. A new project is a fresh setup target with no config file, as for the project name in [PRD 38](38-global-store-and-project-state.md) R-ID-8. Every other project is an older project, also a checkout that setup adopts. With the preference on, `make-docs setup --yes` with no hook input installs the four hooks in a new project, and its plan names each hook path. In an older project it installs no hook and says so in one line. An older project gets the hooks only by the hook input or by an explicit "yes" in an interactive setup of that project.
- R-SETUP-CLI-20 (MUST): the interactive offer is for one project. It shows the hook review and then asks. "No" is selected first when the preference is off or absent, and in an older project also when it is on. "Yes" is selected first when the preference is on and the project is new, and the person still confirms. A project that has the hooks, each with a current block, gets no question: setup reports the state. A run that keeps a block under R-SETUP-CLI-23 gets no question either. When setup must refuse the git hooks under R-SETUP-CLI-21, it installs no hook, says why in one line, and the rest of the setup run goes on.
- R-SETUP-CLI-21 (MUST): Make Docs adds one marked block to a hook file that is a shell script, right after the first line of the file, and keeps every other byte and the file mode. The block runs in a subshell, so it changes no variable and no folder of the script, it does not read the input of the hook, and an `exec` or an `exit` further down cannot skip it. Setup creates a hook file that does not exist, with `#!/bin/sh` as its first line and the executable mode. Setup names an existing hook file that is not executable and does not change its mode. Setup refuses the git hooks, with one reason and no change to any hook file, at the first of these checks that holds: the git setting `core.hooksPath` is set in any scope, or git uses another hooks folder than the one of the clone; the hooks folder or a hook file is a symbolic link; a hook file is not a shell script; a hook file starts another program on itself, which is a line that is not a comment and holds `exec` and `$0` as one word, because that program reads the whole file and a block of shell text would break it; a hook file holds a damaged Make Docs block. A hook file is a shell script when it holds no null byte and its first line starts with `#!` and names `sh`, `bash`, `dash`, `ksh`, or `zsh`, directly or through `env`. Make Docs knows no other hook tool by name, and the hook review says so.
- R-SETUP-CLI-22 (MUST): a hook never fails and never blocks a git action. The block ends with exit code 0 after any exit code of the checkpoint, and it prints nothing but the standard output of the checkpoint command when that command ended with exit code 0. In the background mode that command starts the checkpoint and prints nothing, so the block prints nothing in every case. In the foreground fallback it prints nothing when nothing is due, when the `make-docs` command is not found, when no usable Store exists or the shell may not use it, when the folder holds no Make Docs project, in a checkout that is not bound to the Store, and after the wait limit of [PRD 52](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT-14. The block runs the recorded command first: the `node` program and the Make Docs command file at the two paths that setup recorded in the block. That is the version that wrote the block, so it knows the events and the wait limit of a git hook. Only when that file or that `node` program is gone does the block run `make-docs` from PATH. The hook review names the recorded command. The block adds the folder of the recorded `node` program to the end of PATH for the call. It gives the checkpoint the project folder, from the top folder of the work tree, so a project in a subfolder of the repository works, and so do two projects in one repository. The hooks after a commit and after a checkout do nothing while the git folder of the work tree holds `rebase-merge`, `rebase-apply`, `MERGE_HEAD`, `CHERRY_PICK_HEAD`, or `BISECT_LOG`. The hooks after a merge and after a rewrite do not read these marks. The block hides the error output of the checkpoint call. A person who sets `MAKE_DOCS_HOOK_DEBUG` to any value for one git command sees that error output of a foreground run, and the hook still ends with exit code 0. A background run prints nothing with that variable too, and the file of its last run in the Store folder holds its error output. The block sets one variable, `MAKE_DOCS_GIT_HOOK_RUN`, to ask the command for the background start. A person does not set it. The variable changes only a checkpoint call with the event `commit` or `branch-change` and with no `--json`. Each other command, a checkpoint call with another event, and a call with `--json` run as without it.
- R-SETUP-CLI-23 (MUST): the Store records the exact block of each hook for the clone ([PRD 38](38-global-store-and-project-state.md) R-HOOK-STATE-1). One case of a write follows from the shared hook files: when setup writes the hooks for one project of a clone, by the hook input, by an explicit "yes", or by the machine preference in a new project, it writes each of the three blocks of the clone again. So an unedited block of an older version, or a block that must name one more project folder, is brought up to date in that run, also when another project of the same clone selected it before. The plan names each such hook file with the state `outdated` and the action `replace-block` before the write. A block that a person changed is kept, as this requirement says below. Repeat setup reports each hook file as current, missing, or drifted, names a current block for which a newer block is ready, and names a block that no record of this clone covers. Without the hook input, and without an explicit "yes" in an interactive setup, repeat setup changes no hook file. With one of them, the reviewed plan names each change, and setup then writes only the Make Docs block of a file. Two kinds of block need more: a block that a person changed (drifted), and a block that no record of this clone covers. Make Docs never replaces or records such a block unless the person gave the hook input `--git-hooks`. An explicit "yes" in an interactive setup and the machine preference are not enough. Without the hook input, setup keeps such a block, changes no hook file and no hook record in that run, asks no hook question, and says so in one line that names `make-docs setup --git-hooks`. One kept block keeps each hook file as it is, as one refused hook file refuses each one. With the hook input, the plan names each such block before the write, setup keeps the old text of each block that it replaces in a file below `.make-docs/backup/` of the project, and the result names that file. A block with the same bytes and no record is recorded with no byte change and no backup. Setup takes over the record of a clone at another folder only by the same input, and the plan names that record and its folder ([PRD 38](38-global-store-and-project-state.md) R-HOOK-STATE-5). The file `post-checkout` is a retired hook file: setup installs no block there, and it reads the file only for an old Make Docs block. Such a block follows the rules of this requirement. A setup run with no hook input, and with no explicit "yes" in an interactive setup, keeps it, changes no hook file, and names it with the command `make-docs setup --git-hooks`. With one of the two, the reviewed plan names the file, and setup takes the old block out and takes its entry out of the record. It removes the file only when the record says that Make Docs created it and the file holds nothing else. An old block that a person changed, or that no record of this clone covers, goes out only by the hook input, with a backup of its text. A `post-checkout` file that is a link, is not a shell script, or holds damaged markers counts as a file with no block: it never refuses the hooks, and setup changes no byte of it. `make-docs setup remove` takes an old block out with the other blocks, while the record names it.
- R-SETUP-CLI-24 (MUST): `make-docs setup remove` names what it does with each hook file before its final approval. It removes only a block that still matches the recorded bytes, and it keeps a changed block with a report that says how to remove it by hand. It removes a hook file that Make Docs created only when the file holds nothing else. In a clone with more than one bound checkout that selected the hooks, it removes the blocks only in the last such checkout. Until then it takes this checkout out of the record, reports that the blocks stay, and names each checkout that keeps them. When the project folder of this checkout must go out of a block, it writes that block again and says so. With the last blocks it removes the Store record. A changed block that it keeps has no Store record after that, and a later setup keeps it under R-SETUP-CLI-23. It names each checkout of the record whose recorded folder is gone. When no other bound checkout remains and git lists a work tree of the clone that can be such a checkout at a new folder, it keeps the blocks and the record, and names that work tree. It leaves a block that no record of this clone covers, and names it. It never takes over and never deletes the record of a clone at another folder. A hook problem never fails the removal of the project. When this checkout leaves the record, `setup remove` also takes out the files of the hook runs of this checkout from the Store folder ([PRD 38](38-global-store-and-project-state.md) R-HOOK-STATE-8).
- R-SETUP-CLI-25 (MUST): the hook method of an agent tool ([PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-HARNESS-23) is an extra choice beside the one connection method of that tool (R-SETUP-CLI-10). It does not replace that method, and it does not count as it. It is off by default, in every mode. Only an explicit hook input of `make-docs setup system` plans it: `--codex-hook <none|checkpoint>`, `--claude-code-hook <none|checkpoint>`, and `--github-copilot-hook <none|checkpoint>`. The value `checkpoint` installs the hook entry. The value `none` removes the hook entry that a receipt proves, and only that entry. A run with no hook input for a tool plans no hook method for it, installs none, and removes none, also with `--yes`, in a dry run, and in an interactive run, which asks no hook question. The machine preference for git hooks (R-SETUP-CLI-17) never installs a hook of an agent tool, and no other preference does. A hook input with another setup command is refused before any write, and so is the value `checkpoint` together with the skip flag of the same tool. The machine review says, for each included tool with a hook method, that its hook is off, and it names the hook input, the file, and the support status. For a tool with no hook method it says that none is available. With a receipt in the Store, the review says that the hook is installed and names its two programs, and it reports a hook whose programs are gone. The result holds the same line for a hook whose programs are gone in `notices`, so a run with no terminal gets it too. For a selected hook method the review shows the native file, the owned entry, the exact entry command of each event with the two fixed paths that it names, when the agent tool runs it, that a moved or removed program stops the hook until setup runs again, what a run does, the time limit, the support status with the tool version of the real run, what the person must do in the agent tool after setup, and the input that removes the entry. The result of `make-docs setup system` holds one item for each hook input in `hooks`, with the same facts and one status: `planned`, `installed`, `removed`, `unchanged`, `blocked`, or `failed`. A hook input always gets its item, also when the hook work did not run because a machine change of a connection method is unfinished, and the item then says so. The top `status` of the result is true to the hook items. With a hook that is `blocked` or `failed`, it is `partial` when a connection method of the same run is configured, and it is `failed` or `blocked` when the run did nothing else. A top status `blocked`, `recovery`, or `partial` of the connection methods stays. `failedCondition` and `nextAction` then name the hook. A hook that is `installed`, `removed`, or `unchanged`, and a run with no hook input, do not change the top status. The exit code of `make-docs setup system` is 0 for each of these results, as for a connection method that is blocked or needs recovery: a script reads `status`. Setup applies the hook methods after the connection methods, under the same reviewed machine approval ([PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) R-ACCESS-5). An install and a repair of a hook entry use the pending machine operation record of the Store, as a connection method does. A removal with `none` uses no pending record: it is one replacement of the file, and then one line in the receipt history. A hook method that is blocked or that failed does not undo or block a connection method, and it changes no selection and no intent. A hook change that fails ends its own pending record in the same run when the file did not change, and the result says that the same hook input reviews a new plan. When a run stops after the write and before the record is complete, the pending record stays, and the next run of machine setup settles it first, with or without a hook input, and says so in one line, in the review and in the field `notices` of the result. The hook entry is an entry of the computer and of no project, so a run in each folder settles it, and the line names the folder of the run that did not finish. The same holds for a pending record of a connection method (R-SETUP-CLI-26). The settle step runs before the review and asks no question, because it only takes back a write of setup that no completed run confirmed. The line says exactly what setup removed, from which file, and why. A dry run settles nothing, and its notice and its hook item say the same thing: what a run that is not a dry run does first. The file changes only when the Store takes the end of the record: while another process holds the Store, setup changes no file, ends with `recovery`, and the next run settles the change. The rule: when the entry is not in the file, the record ends as failed with no change. When the entry is in the file and the run has the explicit input `checkpoint` for the same tool, setup finishes the change. When the entry is in the file and the run has no such input, setup takes the entry out again, back to the entry from before the change, and the record ends as failed with no change. When setup cannot tell or cannot take the entry out, the record ends as failed with an unknown change, setup changes no file, and the line says how to remove the entry by hand. So a recovery never installs a hook that the current run did not ask for, and an unfinished hook change never blocks a later run. With no receipt in the Store, the input `none` removes nothing and says how to remove the entry by hand. On Windows, `checkpoint` is refused, including a pending change. The settle step closes a pending hook record without writing the settings file: as no change when the entry is absent, otherwise as an unknown change, with instructions for removal by hand. It never finishes or undoes a hook change there. The input `none` may still remove an exact receipt-proven entry; no input changes no hook file. The review names the Windows limit instead of saying the entry runs. A dry run leaves both the record and the settings file alone.
- R-SETUP-CLI-26 (MUST): a connection method of `make-docs setup system` follows the same rule as the hook method of R-SETUP-CLI-25 for a machine change that did not finish. A failed apply ends its own pending machine operation record in the same run when the native file did not change, and the result says that no unfinished change is recorded and that a new run reviews a new plan. When the Store does not take the end of the record, the record stays, and the next run settles it first. When a run stops after the write and before the record is complete, the record stays, and the next run of machine setup settles it first, before its review, and says so in one line in the review and in the field `notices` of the result. The rule: when the entry of the change is not in the file, the record ends as failed with no change, and setup writes nothing from that record. When the entry is in the file and the run has the same explicit method for the same agent tool, setup finishes the change: it checks the entry, saves the receipt, completes the record, saves the selection, and ends with `configured`. When the entry is in the file and the run has another method, the method `none`, or no method for that tool, setup takes the entry out again, and the record ends as failed with no change. Setup makes the new text of the file in memory and checks it before any write, so a step that cannot give a sound text writes nothing. When the change added an entry where none was, the file has no Make Docs entry after that, and a file that setup created, and that did not change since the write, is removed. When the change replaced an older Make Docs entry, setup puts the older entry back only when it can make it exactly. For the method `mcp` it cannot: the pending record holds the value of an entry with no connection key. Then setup takes the Make Docs entry out of the file whole, each other entry of the file stays, and the line says that the tool has no Make Docs entry of that method now and names the one command that installs it again. A file can get other line ends or other spacing by such a write, so the line says that each other entry stayed, and not that nothing else changed. Setup never writes a placeholder in the place of a key. When setup cannot tell, because the entry in the file is not the reviewed one, the record ends as failed with an unknown change, setup changes no file, and the line names the file and the next step. When the step that takes the entry out fails, the record ends as failed with an unknown change, and the line says that the entry of the change can still be in the file. It does not say that no file changed. When the change replaced an older entry and the file holds no Make Docs entry now, or the file is gone, the record ends as failed with an unknown change, setup changes no file, and the line says that no entry is there and names the command that installs the method again. It does not ask the person to review an entry. A run with another home folder than the run of the record, or with another adapter, cannot read the file of the record: it keeps the record, reads and changes no file, ends with `recovery`, and says the reason and the next step in one line. The next run with the right home folder settles the change. The same holds for a pending record of a hook method (R-SETUP-CLI-25). So a recovery never installs a method that the current run did not select, a run with the method `none` never installs a method, and an unfinished change never locks a later run, in the folder of the first run or in another project folder: the native file is a file of the computer, so a run in each project folder settles the record, and its line names the folder of the run that did not finish. The input checks of the run come before the settle step: a run that ends with an input error, such as an included tool with no method, settles nothing, and the record and the entry stay for the next run. The file changes only when the Store takes the end of the record: while another process holds the Store, setup changes no file and ends with `recovery`, and the next run settles the change. After the settle step the run goes on with its own inputs, with two exceptions. A run that finished the change ends there, and a hook input of that run did not run. For the method `mcp`, when the entry is not in the file, the run ends with `recovery` one time and installs nothing, because the reviewed connection key is lost and a new key needs a new review. A dry run settles nothing, ends with `recovery`, and says what a run that is not a dry run does first. The permission rules of an agent tool are a set of strings in a list that the person also owns: for that method only an unchanged file counts as "not in the file", and each other state counts as "cannot tell".

### Conflict Review Contract

- When reviewable selected-file diffs exist, the CLI reports the frozen classification and ownership/provenance evidence for each affected path before collecting a disposition.
- Review may group paths for navigation, but each file resolves to preserve as project-owned, export then replace, overwrite only when clean managed ownership is proven, skip, or stop. Append-merge is not ownership evidence, and no batch action erases file-scoped provenance.
- Interactive review produces the complete per-path resolution map and exact mutation plan before apply. Non-interactive execution fails on unresolved, incomplete, ambiguous, or contradictory evidence rather than inferring ownership, overwrite, preservation, or removal.
- An explicit `--adopt` review uses a preserve policy for changed valid local content by default. `--conflicts keep|overwrite` states or changes the non-interactive policy. The planner expands the selected policy to each affected path and shows the map. Outside adoption, `overwrite` uses export-and-replace where the snapshot permits it. During adoption, batch overwrite requires prior local proof of clean managed ownership. Dry run uses the same map and blocker result as apply; it does not call unresolved `skip-conflict` actions a ready plan.
- After successful adoption, plain `setup --dry-run --json` uses saved choices and returns an unblocked clean sync plan when no selected file has changed. The plan contains no new archive or assets router conflict. It reports `noop` for every selected file, including kept project-owned files.

Interactive selection is a first-class capability, not just a prompt wrapper. The next implementation replaces the present capability, harness, options, and review wizard with the state-aware flow in R-SETUP-CLI. Existing wizard code is a migration input, not authority for the replacement screen order. Reconfigure begins from saved intent, and review remains a mutable checkpoint that can return to any applicable setup section before approval.

### Plan review, confirmation, and apply orchestration

- Conflict review is provenance-first across divergent selected paths, with an explicit file-scoped disposition inside any navigation group. The active conflict flow has no generic user-facing `Update` action; [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md) owns the planner/apply contract.
- Agent instruction files use the delimited managed-block inline-routing model owned by [15-agent-instruction-ownership-and-managed-blocks.md](./15-agent-instruction-ownership-and-managed-blocks.md), preserving user and project-specific content outside the block rather than claiming whole-file overwrite/skip ownership.

After selections are resolved, the CLI freezes compatibility classification, computes an install plan, collects required file-scoped conflict resolutions, rejects plans with no effective capabilities, prints target, mode, manifest and provenance state, selection source, exact actions, backup/rollback boundary, and only then applies writes while holding the lifecycle lock. Apply may proceed only against the approved snapshot.

Final user-facing planned operations use four verbs: `generate` means a missing selected file will be created, `update` means an existing selected file will be overwritten from the desired content after any required resolution, `skip` means the user explicitly chose to preserve the existing file, and `remove` means a previously managed file will be removed because it is no longer selected. Review-only conflict states must be resolved before the final plan is presented; they are not surfaced as a separate final operation label.

The generic post-plan confirmation is conditional. When the wizard has already collected review-and-apply intent, `runCli` sets its local `skipApplyConfirm` state in `packages/cli/src/cli.ts`, so the CLI does not immediately ask the user to confirm a second time. Interactive sync flows that did not use the wizard still show the plan and then use `getApplyConfirmationMessage` for confirmation.

Prompting is also the boundary between interactive and non-interactive conflict handling. Interactive runs may collect the accepted file-scoped dispositions for reviewable diffs; non-interactive runs fail when a disposition or ownership/provenance claim is unresolved instead of guessing.

When apply succeeds, `writeApplyCompletionSummary` in `packages/cli/src/cli.ts` varies completion language by mode and surfaces staged conflict files for manual review. That behavior matches the install/readme promise that conflicting replacements are staged rather than overwritten in `README.md` and `packages/cli/README.md`.

A verified machine subplan remains complete when a later project, Skill, or resource subplan fails. Repeat setup does not replay that machine change. It asks only for missing or changed choices and reports the exact independent part that remains. A subplan failure cannot convert a valid earlier result into `no files changed` for the whole reviewed group.

### Lifecycle commands

`make-docs setup backup` starts a named workflow, prepares one audit snapshot, renders a review summary, optionally prompts once, then copies only audited files and materializes prunable directories into a dated backup tree through `runBackupCommand`, `prepareBackupExecution`, `executePreparedBackup`, and `resolveBackupDestinationPlan` in `packages/cli/src/backup.ts`. New backup trees must live under `.make-docs/backup/**`, while legacy root `.backup/**` remains protected state. `packages/cli/tests/backup.test.ts` verifies that originals stay in place, same-day backups promote to ordinal form, and global skill paths land under `_home/`.

`make-docs setup remove` is deliberately two-checkpoint and destructive for the current project. `runUninstallCommand` in `packages/cli/src/uninstall.ts` shows a warning, requests warning approval, loads one audit report, renders the `UninstallReviewPlan`, requests final approval, optionally performs backup from the already-prepared audit, and only then removes files and prunes directories. `packages/cli/tests/uninstall.test.ts` verifies warning-stage and final-stage cancellation semantics. Top-level `make-docs uninstall` is a separate machine-footprint self-management command owned by PRD 39.

`setup`, `setup reconfigure`, `update`, `setup remove`, and top-level `uninstall` classify before mutation and fail closed on missing, malformed, incomplete, ambiguous, contradictory, newer-unknown, or corrupt authority. Destructive plans acquire the project or machine lifecycle lock, record required backup and rollback metadata in the global Store before the first write, remove only verified clean managed assets or blocks, preserve project-owned, modified, mixed, unknown, archive, project-documentation, and opaque legacy state, and prune only proven-empty safe directories. Project removal does not implicitly delete Store rows; Store cleanup is a separate reviewed action.

Project setup admission is plan-aware. It offers resume only for a complete verified plan that can resume. It offers rollback for an incomplete plan only when rollback is proved safe. A proved zero-step, equal-ledger, unlocked operation can finish as a no-effect rollback. An ambiguous operation gives no destructive command as safe. These rules apply before the wizard and use the same Store service as `project state status` and `project state recover`.

### System Resource Discovery

- `make-docs resource list [--type <contract|prompt|reference|template>] [--prefix <path>] [--origin <effective|local|installed>] [--format table|json]` lists resources sorted by stable URI. The default effective view applies project overrides first, then verified managed snapshots, then the installed-machine provider, and reports origin as `project-override`, `managed-snapshot`, or `installed-machine`.
- `make-docs resource read <make-docs://system/...> [--origin <effective|local|installed>] [--format raw|json]` reads exactly one resource. Raw format emits only resource bytes; JSON includes the content plus stable URI, type, origin, provider/package identity, version or immutable ref, digest, local path when applicable, and provenance state.
- `make-docs resource ensure <make-docs://system/...>` creates or refreshes the selected local projection for exactly one resource through the reviewed managed-file path. It never broadens the saved projection selection.
- Resource list and read are read-only, deterministic, and Store-free. They require no command rule, MCP server, extension, or Store permission. Resource ensure is a reviewed Store-backed mutation. Invalid URIs, unknown types, not-found resources, unavailable installed providers, and incomplete, ambiguous, or contradictory local provenance have distinct nonzero diagnostics and machine-readable error kinds; there is no network fallback.
- Resource URI and prefix paths use normalized POSIX separators. Local resolution stays beneath the explicit project or installed-provider root, rejects traversal, absolute substitution, Windows drive/UNC ambiguity, platform case collision, and symlink escape, treats bytes as data, and never executes a resource or referenced script.
- Each resource operation projects to an MCP tool. Native MCP `resources/list` and `resources/read`, where supported, delegate to `resource.list` and `resource.read`. Native MCP resources do not provide `resource.ensure`.

Lifecycle presentation is mediated through `LifecycleRenderer` in `packages/cli/src/lifecycle-ui.ts`, not hard-coded into backup or uninstall. `createClackLifecycleRenderer` emits semantic workflow summaries, explicit safer alternatives, and prompt guidance; `packages/cli/tests/lifecycle.test.ts` pins the renderer boundary.

### Shared audit engine

Backup and uninstall share one audit contract. `createAuditReport` in `packages/cli/src/audit.ts` returns the `AuditReport` shape defined in `packages/cli/src/types.ts`, including `removableFiles`, `prunableDirectories`, `preservedPaths`, and `skippedPaths`; `runBackupCommand` and `runUninstallCommand` build on that same shape.

When a manifest exists, `classifyManifestPresent` and `classifyManifestRecord` in `packages/cli/src/audit.ts` treat Store-ledger-owned project files and skill files as candidates, but remove instruction files only when the managed block still matches the manifest and no user content exists outside the block, or when a legacy full-file hash proves the file is clean. Without a manifest, `classifyManifestMissing` and `classifyFallbackRecord` use the default profile, canonical static template assets, and known project/home skill roots while preserving ambiguous paths rather than guessing.

Directory pruning is leaf-first and conservative. `classifyPrunableDirectories` only proposes directories whose remaining contents can be proven empty after audited removals in `packages/cli/src/audit.ts`, while backup-root guardrails prevent lifecycle operations from recursing into `.make-docs/backup/**` or legacy root `.backup/**`. Prune only reviewed empty managed Skill parents. Retire old private-layout parents during verified upgrade only when no unmanaged descendants remain. [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) owns selected-agentics lifecycle safety, [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) owns plugin cleanup, and [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) owns machine-level state lifecycle. The preservation tests in `packages/cli/tests/lifecycle.test.ts` and `packages/cli/tests/uninstall.test.ts` lock down those guarantees.

Code anchors:

- `packages/cli/src/cli.ts` — `runCli`, `printPlan`, `renderNoopExplanation`, `getApplyConfirmationMessage`, `writeApplyCompletionSummary`
- `packages/cli/src/wizard.ts` — `runSelectionWizardWithRenderer`, `promptForManagedFileConflictResolutions`
- `packages/cli/src/lifecycle-ui.ts` — `LifecycleRenderer`, `createClackLifecycleRenderer`
- `packages/cli/src/backup.ts` — `runBackupCommand`, `prepareBackupExecution`, `executePreparedBackup`, `resolveBackupDestinationPlan`
- `packages/cli/src/uninstall.ts` — `runUninstallCommand`, `UninstallReviewPlan`
- `packages/cli/src/audit.ts` — `createAuditReport`, `classifyManifestPresent`, `classifyManifestRecord`, `classifyPrunableDirectories`

## Contracts and Data

- Any provider-backed or hybrid pinned-cache path must be explicit, explain provider outage recovery locally, and route on-demand writes through the same review and managed-file conflict safety as ordinary install; [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md) owns the mode and provenance details.
- Ordinary setup/reconfigure may recommend `backup-and-reinstall`, but it must not perform that destructive disposition implicitly. Migration flows surface `sync`, `migrate`, `migrate-with-review`, `backup-and-reinstall`, or `manual-review-required` before apply under [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md).
- Shipped harness behavior remains Codex and Claude Code. [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md) owns their static adapters. [PRD 30](./30-plugin-substrate-and-workflow-bundles.md) owns admission of any future harness integration. [PRDs 10](./10-packaging-validation-and-release-reference.md), [16](./16-package-runtime-and-deployment-boundaries.md), and [50](./50-proportionate-testing-and-human-centered-validation.md) own direct package, release, and installed-product proof.
- MCP tools delegate to the same TypeScript operation-domain contracts as CLI surfaces rather than defining a second behavior model; [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) owns that runtime boundary.
- First-party helper behavior moves into tested modular TypeScript CLI/shared-core operations before standalone scripts are removed or reduced to thin wrappers, and CLI commands plus MCP tools share those operation semantics.
- `setup skills` and every full-install skill-selection surface use one effective skills manifest per run, interpret `all` and `none` against that manifest, preserve resolved `selectedSkills` behavior, and reject untrusted alternate manifests before mutation under [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md).
- `setup skills` command, dry-run, review, `setup backup`, and `setup remove` output distinguish canonical shared payloads, native harness exposures, symlink links, managed copy mirrors, legacy generated stubs, and custom harness files; bare installs remain skill-free, and managed copy-mirror fallback is available when symlink creation is unavailable or disabled under [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md).
- `setup backup` output, `setup remove --backup` behavior, audit exclusions, and smoke-pack proof use `.make-docs/backup/**` for new backup writes, preserve legacy root `.backup/**`, and prune reviewed empty managed Skill directories (including obsolete private-layout parents during upgrade) only when audit proves them safe under [38-global-store-and-project-state.md](./38-global-store-and-project-state.md).
- The root parser implements the eleven-group tree: project lifecycle under `setup`, project-surface operations under `project`, read-only resource discovery under `resource`, registry operations under `work`, `backlog`, `lifecycle`, `factory`, and `check`, MCP serving under `mcp`, and machine-footprint `update` and `uninstall` that never guess before destructive global change. `update`, `setup`, and `setup reconfigure` detect pre-v2 state and require classification plus backup or cancellation. Selection resolution, wizard behavior, lifecycle permissions, the shared audit snapshot, and backup naming remain active under the [current command model](./39-cli-command-model-and-operation-registry.md).

The root command contract must encode the PRD 39 tree and retain the established flag partitions: `--backup` belongs only to `setup remove`, `--remove` belongs only to `setup skills`, selection flags are invalid on other lifecycle commands, and selected skill identifiers must be known registry entries. `Command`, `InstallIntent`, `ParsedArgs`, `parseArgs`, and `validateParsedArgs` in `packages/cli/src/cli.ts` are implementation seams for that contract, not an independent source of command spellings.

The selection-resolution contract is “saved manifest first, then CLI overrides.” `resolveSelections` clones either manifest selections or defaults, and `describeSelectionSource` emits the user-facing provenance string; both live in `packages/cli/src/cli.ts`. A subtle but important rule is that `--no-skills` clears selected skills but does not blindly rewrite stored skill scope, which is preserved across reconfigure.

The wizard contract is explicit and testable. `RunSelectionWizardOptions`, `WizardRenderer`, and `WizardReviewAction` separate the state machine from the terminal renderer. Capability selection leaves at least one capability enabled, harness selection leaves at least one harness selected, and the options step carries skill enablement, skill scope, explicitly selected skills, and optional local system-resource projection. Resource content stays machine-served when no projection is selected.

Project lifecycle commands use a shared permission model: `setup backup` and `setup remove` map `--yes` to `"allow-all"` and default to `"confirm"`. Non-interactive `setup` and `setup reconfigure` are also contractual: interactive apply requires a TTY, and lifecycle confirmations throw actionable “re-run with --yes” errors when no TTY is present. The existing CLI and lifecycle tests preserve those permission semantics while the parser adopts the current spellings.

The shared audit data contract is the backbone of lifecycle safety. `AuditReport` in `packages/cli/src/types.ts` returns `mode`, `targetDir`, `manifestPath`, `removableFiles`, `prunableDirectories`, `preservedPaths`, and `skippedPaths`. `PrepareBackupExecutionOptions` and `PreparedBackupExecution` in `packages/cli/src/backup.ts` freeze the copy plan, while `UninstallReviewPlan` and `runUninstallCommand` in `packages/cli/src/uninstall.ts` freeze and execute project-removal review state. That is what lets `make-docs setup remove --backup` reuse one audit snapshot instead of re-auditing between copy and delete, as enforced by `packages/cli/tests/uninstall.test.ts`.

Backup destination naming is also contractual. `resolveBackupDestinationPlan` in `packages/cli/src/backup.ts` produces a dated backup root under `.make-docs/backup/**`, promotes the plain directory to `-01` when a later same-day run occurs, and keeps incrementing zero-padded ordinals. Legacy root `.backup/**` is excluded from new ordinal calculation. The determinism is pinned in `packages/cli/tests/backup.test.ts` and `packages/cli/tests/lifecycle.test.ts`.

Code anchors:

- `packages/cli/src/cli.ts` — `Command`, `InstallIntent`, `ParsedArgs`, `parseArgs`, `validateParsedArgs`, `resolveSelections`, `describeSelectionSource`
- `packages/cli/src/wizard.ts` — `RunSelectionWizardOptions`, `WizardRenderer`, `WizardReviewAction`
- `packages/cli/src/backup.ts` — `PrepareBackupExecutionOptions`, `PreparedBackupExecution`, `resolveBackupDestinationPlan`
- `packages/cli/src/uninstall.ts` — `UninstallReviewPlan`, `runUninstallCommand`
- `packages/cli/src/lifecycle-ui.ts` — `LifecycleRenderer`
- `packages/cli/src/types.ts` — `AuditReport`

## Integrations

The CLI command surface is tightly integrated with the install pipeline. `setup` and `setup reconfigure` load project state, build an install plan with `planInstall`, and then apply it with `applyInstallPlan`. The lifecycle described here therefore depends on manifest fidelity and plan/apply semantics even though those deeper install internals are documented elsewhere; the context-aware bare command invokes guided setup only when no install exists.

Skills are exposed through the distinct `setup skills` project-lifecycle boundary rather than mixed into the main apply path. Its dedicated loader and registry validation preserve skills-only planning, so `make-docs setup skills --remove` can operate without creating a new manifest and can use skills-specific output language.

The wizard and audit logic both depend on the profile/capability graph. `normalizeWizardSelections` and `buildCapabilityChecklistState` in `packages/cli/src/wizard.ts` use the same normalized selection model that `createAuditReport` in `packages/cli/src/audit.ts` relies on for fallback classification, so “what can be selected” and “what fallback mode considers canonical” are intentionally aligned. If those graphs diverge, both the wizard surface and lifecycle safety would drift.

Terminal UX is implemented through prompt/rendering libraries but intentionally abstracted behind renderer interfaces. The wizard uses `WizardRenderer` and `createClackWizardRenderer` in `packages/cli/src/wizard.ts`, while backup and uninstall use `LifecycleRenderer` and `createClackLifecycleRenderer` in `packages/cli/src/lifecycle-ui.ts`. The tests assert behavior at the renderer boundary in `packages/cli/tests/wizard.test.ts` and `packages/cli/tests/lifecycle.test.ts`, which keeps prompt-library churn from redefining the subsystem contract.

The command surface also integrates with the README and packaged CLI help, but [PRD 39](./39-cli-command-model-and-operation-registry.md) is the spelling and taxonomy authority. README text, help output, parser behavior, and tests must conform to that authority; archived designs, plans, and pre-cutover implementation matrices remain provenance only and cannot restore a noncurrent spelling or alias.

Code and documentation anchors:

- `packages/cli/src/cli.ts` — `runCli`, `runSkillsCommand`
- `packages/cli/src/install.ts` — `planInstall`, `applyInstallPlan`
- `packages/cli/src/wizard.ts` — `WizardRenderer`, `createClackWizardRenderer`, `buildCapabilityChecklistState`
- `packages/cli/src/lifecycle-ui.ts` — `LifecycleRenderer`, `createClackLifecycleRenderer`
- `packages/cli/src/audit.ts` — `createAuditReport`
- `README.md`
- `packages/cli/README.md`
- `docs/assets/archive/designs/2026-04-18-cli-help-backup-and-uninstall.md`
- `docs/assets/archive/plans/2026-04-18-w7-r0-cli-help-backup-and-uninstall/00-overview.md`

## Rebuild Notes

- Rebuilders must preserve the command and lifecycle boundaries and the current simplified selection surface; legacy wizard option groupings are not part of the current contract.
- Bare `make-docs` is context-aware: it begins guided `setup` with no install present and otherwise shows status and help without auto-sync. `update` performs detect-and-delegate tool self-management beside machine-footprint `uninstall`; project removal is only `setup remove`. Rebuilders preserve flag partitions, the shared audit snapshot, and conservative ownership rules under these spellings.

Any clean-room rebuild must preserve the context-aware bare command and the distinct top-level `update` command. It must not restore the retired install-or-sync bare-command behavior or introduce an `init` alias.

Do not collapse the wizard review and the generic apply confirmation into one unconditional prompt. `runCli` intentionally uses its local `skipApplyConfirm` state in `packages/cli/src/cli.ts` so the wizard review is the apply checkpoint for first install and reconfigure, while `getApplyConfirmationMessage` remains the checkpoint for interactive sync flows that skipped the wizard. `packages/cli/tests/cli.test.ts` pins the no-double-confirm behavior. This is easy to regress if the implementation is simplified without understanding why `skipApplyConfirm` exists.

Preserve the flag partitions. `setup backup` and `setup remove` are project lifecycle operations, not alternate install modes, so they reject content-selection flags. `setup skills` is a sibling boundary, not a flag on the main `setup` command, so `--remove` and skill selectors stay constrained to that path.

Preserve the shared audit snapshot between project backup and removal. `make-docs setup remove --backup` audits once, backs up from that prepared state, then deletes from the same reviewed snapshot. Re-auditing between those phases would change the reviewed contract after the user has already approved it.

Preserve conservative ownership rules. `classifyManifestRecord` and `classifyFallbackRecord` in `packages/cli/src/audit.ts` remove root instruction files only on canonical-content or fingerprint match; `.make-docs/backup/**` and legacy root `.backup/**` are always excluded from destructive lifecycle operations; and `classifyPrunableDirectories` proposes parent directories only when they are proven empty. The preservation cases in `packages/cli/tests/lifecycle.test.ts` and `packages/cli/tests/uninstall.test.ts` should be treated as safety invariants, not incidental tests.

Command-surface drift belongs in Requirement History and the shared risk register. Active rebuild requirements, README/help guidance, and tests must use the PRD 39 grammar; neither pre-cutover code nor archived design and plan artifacts are command authority.

Code and documentation anchors:

- `packages/cli/src/cli.ts` — `runCli`, local `skipApplyConfirm`, `getApplyConfirmationMessage`
- `packages/cli/src/uninstall.ts` — `runUninstallCommand`, `UninstallReviewPlan`
- `packages/cli/src/audit.ts` — `createAuditReport`, `classifyPrunableDirectories`
- `README.md`
- `packages/cli/README.md`
- `docs/assets/archive/designs/2026-04-18-cli-help-backup-and-uninstall.md`
- `docs/assets/archive/plans/2026-04-18-w7-r0-cli-help-backup-and-uninstall/00-overview.md`

## Setup Composition and Store-Free Use

- R-CLI-SETUP-1 (MUST): setup is one guided plan, review, apply, verify, and recover coordinator over the same shared operations used by direct CLI and MCP routes. It does not own a separate durable setup state machine.
- R-CLI-SETUP-2 (MUST): discovery and status are read-only. They cannot repair, adopt, migrate, widen a selection, create durable Store state, or change native host configuration. Existing short-lived Store access leases may protect safe reads and must be released. They create no binding, review row, journal, or receipt.
- R-CLI-SETUP-3 (MUST): machine, project, Skill, and resource work remain separate reviewed subplans with separate effects, approvals, dependencies, results, and next actions. An independent approved subplan can complete when another subplan is blocked. A dependent subplan waits for its named prerequisite to apply and verify.
- R-CLI-SETUP-4 (MUST): apply records intent before each write and uses the shared operation journal for progress, resume, and rollback. Repair is an explicit reviewed plan. Repeat setup with no requested or detected change is a content and state no-op.
- R-CLI-SETUP-5 (MUST): direct machine setup and repair cannot depend on the Store, MCP, harness receipt, or access route that they create or repair. Failure to establish one route stops only that route and does not block resource reads or other declared Store-free work.
- R-CLI-SETUP-6 (MUST): setup cannot add a capability, Skill, resource selection, harness method, or command permission that was not shown in the review. Human output names the project, current state, affected action, and one safe next action before receipt, operation, or checkout identifiers.

## Requirement History

### 2026-09-18 — W22 R0

- Affected requirement or section: `Interactive wizard and review flow`, `Plan review, confirmation, and apply orchestration`, `Lifecycle commands`, and `Setup Composition and Store-Free Use`
- Previous contract: Setup composed several valid flows, but its boundary could still be read as a second state machine and a closed recovery dependency.
- Replacement contract: Setup is a thin coordinator over shared operations with separate subplans, read-only status, explicit repair, scoped stops, and Store-free continuation.
- Rationale: A blocked access route must not erase valid work or require that same route for repair.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-14 — W19 R6 P3

- Affected requirement or section: `Interactive Selection Contract` and harness method support.
- Previous contract: Setup used dynamic provider, model, runtime, scenario, tuple, registry, and result facts to decide whether a harness method was selectable.
- Replacement contract: Setup shows only methods declared by source-owned static adapters and proved by direct installed-product and release checks. Blocked methods name one useful next action.
- Rationale: The dynamic gate made safe installed methods unavailable and could not be satisfied by normal setup.
- Source: [P3 design](../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md) and [P3 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/03-static-harness-adapters-and-conformance-retirement.md)

### 2026-09-15 — W19 R7

- Affected requirement or section: `Interactive Selection Contract` and `Lifecycle commands`
- Previous contract: Full and focused Skills setup shared selection and planning ideas, but the contract did not require one exact interaction renderer or an early pending-operation stop before editable questions.
- Replacement contract: Both paths use one Skills interaction contract. All project setup entries inspect pending checkout state before questions. Recovery advice is derived from saved plan evidence and a proved zero-effect operation can close through explicit rollback.
- Rationale: The installed CLI showed different Skills interviews and recommended resume for an incomplete plan that recovery rejects.
- Source: [W19 R7 design](../designs/2026-09-15-setup-interview-and-recovery-correction.md) and [plan](../plans/2026-09-15-w19-r7-setup-interview-and-recovery-correction/00-overview.md)

### 2026-09-12 — W19 R6

- Affected requirement or section: `Public command model`, `Interactive Selection Contract`, and `System Resource Discovery`
- Previous contract: setup used a capability-first wizard, had no machine setup subcommand, and did not state the Store-free resource-read boundary in the setup experience.
- Replacement contract: `setup` is a state-aware project and harness flow, `setup system` owns machine support, fresh projects use all four document families, and resource placement is distinct from harness permission.
- Rationale: users need one coherent setup path that can complete required machine support without implying that every Make Docs read needs privileged access.
- Source: [Unified Setup and Harness Access](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/00-overview.md)

### 2026-09-09 — W19 R5 Standard Skill Locations

- Prior requirement: private Make Docs Skill payload roots or generic shared-root installation guidance.
- Replacement: the scope/harness standard-location matrix and safe old-path upgrade in [PRD 28](28-shared-agentics-installation-and-harness-exposure.md).
- Rationale: remove the coordinator's repeated private-layer assumption. Standard agent paths own files; the Store owns state.
- Source: [R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md#standard-layout-correction).


### 2026-08-08 — Not assigned

- Affected requirement or section: `Consolidated capability ownership`
- Previous contract: Current requirements were also represented by standalone editorial PRDs 11, 12.
- Replacement contract: The applicable current requirements are inline in this authority and its linked product owners; the standalone editorial records are retired from the active set.
- Rationale: Active PRDs own product subjects and do not preserve editorial operations as product authority.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)

### 2026-08-08 — W18 R11

- Affected requirement or section: `Public command model`, `Lifecycle commands`, `Contracts and Data`, `Integrations`, and `Rebuild Notes`
- Previous contract: The pre-cutover implementation exposed top-level `reconfigure`, `skills`, `backup`, and project-level `uninstall`, rejected top-level `update`, and treated the implementation help/test matrix as canonical.
- Replacement contract: [PRD 39](./39-cli-command-model-and-operation-registry.md) owns the five-command tree, uses `setup reconfigure`, `setup skills`, `setup backup`, and `setup remove` for project lifecycle, requires top-level `update` and machine-level `uninstall`, derives `run` and MCP exposure from the operation registry, and provides no compatibility aliases.
- Rationale: Active requirements must teach the clean-break v2 command grammar while preserving the existing wizard, selection, conflict-review, shared-audit, permission, and confirmation invariants under their current command paths.
- Source: [39 CLI Command Model and Operation Registry](./39-cli-command-model-and-operation-registry.md)


### 2026-08-08 — Not assigned

- Affected requirement or section: `Cross-cutting capability annotations`
- Previous contract: Later capability decisions were recorded as nested Change Notes that pointed to standalone editorial PRDs.
- Replacement contract: Current requirements remain inline in this owning PRD and related product authorities are linked by product subject.
- Rationale: The active PRD set must describe current product authority rather than the editorial operation that produced it.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)

### 2026-08-14 — W19 R1

- Affected requirement or section: `Public command model`, `Interactive Selection Contract`, `Conflict Review Contract`, `Plan review, confirmation, and apply orchestration`, `Lifecycle commands`, `System Resource Discovery`, and `Contracts and Data`
- Previous contract: The CLI exposed five top-level families, omitted first-party system-resource list/read commands, treated prompt/template/reference assets as nonselectable eager content, and reduced conflicts mainly to overwrite or skip without the recovered provenance and rollback boundary.
- Replacement contract: The seven-command tree adds `project` operations plus read-only `resource list` and `resource read`, defaults setup to machine-served resources with explicit optional projection during setup/reconfigure, binds file-scoped conflict decisions to one frozen classification snapshot, and makes backup, rollback, update, project removal, and machine uninstall fail closed while preserving uncertain, project-owned, and opaque legacy state.
- Rationale: Recovery requires one inspectable command surface that exposes installed resources without local duplication and never converts ownership uncertainty into destructive automation.
- Source: [Accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

### 2026-09-02 — W19 R1 P4 Documentation Surface Recovery

- Affected requirement or section: `Interactive Selection Contract`
- Previous contract: Setup and reconfigure planned the system-router skeleton but did not enumerate the full documentation-router topology.
- Replacement contract: Setup and reconfigure always plan the unconditional foundation, derive capability-local documentation routers from the resolved effective profile and its dependencies, keep one root-only `docs/assets/` router, and keep archive, artifact, and Persona testing surfaces on demand.
- Rationale: D-030 found that the P4 authority and closeout omitted required documentation surfaces.
- Source: [D-030](./03-open-questions-and-risk-register.md#d-030-w19-r1-documentation-surface-router-topology-was-omitted)

### 2026-09-09 — W19 R4

- Date: 2026-09-09
- Coordinate: W19 R4
- Affected requirement or section: Current product scope, command footprint, and package state boundary.
- Previous contract: The current body retained eager assets-root or local-manifest footprint language and, where applicable, the separate docs/artifacts destination.
- Replacement contract: Installation state is Store-owned. Assets and their configured-harness root routers are on demand; shared inputs use docs/assets/project and audience assets use effective Persona slugs. Always-present documentation exposes defaults without the CLI.
- Rationale: Keep overview, command, and package consumers aligned with their current asset, config, Persona, and Store owners.
- Source: [Project Assets and Persona Discovery](../designs/2026-09-09-project-assets-and-persona-discovery.md), [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md), [Store ownership](38-global-store-and-project-state.md). Runtime R4 implementation has not started.

### 2026-09-14 — W19 R6 P2

- Affected requirement or section: `Interactive Selection Contract`
- Previous contract: P1 described the new screen order but did not require production evidence loading, project intent writing, explicit non-interactive method input, or a useful blocker action.
- Replacement contract: setup uses central evidence, presents a complete per-harness screen, writes reviewed project intent, keeps approval separate from selection, and reports repeat and blocker state with an actionable next step.
- Rationale: the installed setup must complete the user goal, not only render component state in tests.
- Source: [corrected W19 R6 design](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 P2 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/02-corrective-production-path-and-acceptance.md)

### 2026-09-16 — W19 R8

- Affected requirement or section: `Interactive wizard and review flow` and `Plan review, confirmation, and apply orchestration`
- Previous contract: Setup ordered machine work before project work, but a late invalid Skill or project choice could block the whole grouped result after the user completed the interview.
- Replacement contract: Setup validates each choice before final review and uses independent machine, project, Skills, and resource subplans. A verified earlier subplan remains complete and visible when a later subplan blocks. Repeat setup asks only for missing or changed choices.
- Rationale: The installed CLI collected valid MCP selections and then changed nothing because the existing-project Skills path rejected a late selection.
- Source: [W19 R8 design](../designs/2026-09-16-store-access-bootstrap-and-remediation.md) and [plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)

### 2026-10-31 — W22 R1

- Date: 2026-10-31
- Coordinate: W22 R1
- Affected requirement or section: Checkout Move Review; R-SETUP-CLI-11.
- Previous contract: setup had pending-work admission and separate subplan results. It did not define a pre-classification move review or a distinct Store-only move result.
- Replacement contract: setup discovers project-ID candidates before fresh classification. It reviews move, separate-checkout, and cancel choices through shared operations. A move and later install changes keep separate permissions and results.
- Rationale: a renamed project needs to retain context and ownership without fresh-install choices or a false conflict on user text.
- Source: [Checkout move plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/02-setup-path-move-flow.md) and [authority work](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/01-authority-and-ownership.md).


### 2026-11-13 — W22 R2

- Date: 2026-11-13
- Coordinate: W22 R2
- Affected requirement or section: Interactive Selection Contract; Conflict Review Contract.
- Previous contract: Fresh defaults and explicit non-interactive method input did not define a portable checkout path. Dry run could report a ready plan while apply stopped on the same conflict.
- Replacement contract: Adoption starts from valid saved project choices, expands reviewed conflict policies per path, and gives dry run the same conflict result as apply.
- Rationale: A person must see the same choices and blockers before and during apply.
- Source: [Portable checkout adoption plan](../plans/2026-11-13-w22-r2-portable-checkout-adoption/02-prd-authority.md).

### 2026-11-23 — W33 R0 P4

- Date: 2026-11-23
- Coordinate: W33 R0 P4
- Affected requirement or section: Current command taxonomy and root parser implementation note.
- Previous contract: seven top-level commands with registry operations under `run`, and no compatibility aliases.
- Replacement contract: eleven top-level groups with registry operations under `work`, `backlog`, `lifecycle`, `factory`, and `check`. A renamed command keeps its old spelling only as a hidden migration alias under PRD 39 R-MIG-1.
- Rationale: W33 R0 P2 built the eleven groups (register D-065).
- Source: [W33 R0 P4](../work/2026-11-22-w33-r0-command-tree-and-tool-names/04-shipped-text-and-skills.md) and its [evidence report](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#p4-shipped-text-and-skills).

### 2026-11-28 — W35 R0 P5

- Date: 2026-11-28
- Coordinate: W35 R0 P5
- Affected requirement or section: New R-SETUP-CLI-15 to R-SETUP-CLI-24; R-SETUP-CLI-10.
- Previous contract: Setup installed no git hook, and the machine step asked only one connection method for each agent tool. `--yes` was approval only. `setup remove` changed no file outside the project and its managed Skill paths.
- Replacement contract: Setup handles four git hooks for one project, shows each hook path and the exact block before it writes, and installs them only by the hook input, by an explicit answer in interactive setup, or by the machine preference in a new project. The machine step asks the preference question. R-SETUP-CLI-10 gains: "For the git hooks, the machine preference is the explicit selection when it is on." `setup remove` removes only a block that still matches its record, and only in the last bound checkout of the clone. Only the hook input replaces a block that a person changed or records a block with no record, with a backup of a replaced block.
- Rationale: The owner decided the git hooks, their opt-in form, and the machine preference on 2026-11-27 (design OD-1, OD-11, and OD-12; owner gates OG-5 and OG-10), with the scope and the meaning of "new project" later on that day, and the run mode on 2026-11-28: the foreground run at owner gate OG-4, and on the same day the background run with a foreground fallback, which replaced it (OD-P5-1 to OD-P5-5). The other details of these requirements are recommendations R1, R2, and R4 to R11 of the plan and proposals from W35 R0 P4, which the owner accepted as built on 2026-12-07.
- Source: [W35 R0 P5](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/05-git-hooks-in-setup.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-git-hooks-in-setup).

### 2026-11-28 — W35 R0 P6

- Date: 2026-11-28
- Coordinate: W35 R0 P6
- Affected requirement or section: New R-SETUP-CLI-25.
- Previous contract: The machine step of setup had one connection method for each agent tool, the generic MCP profile, and the machine preference for git hooks. It installed no hook of an agent tool.
- Replacement contract: `make-docs setup system` has two hook inputs, `--codex-hook` and `--claude-code-hook`, each with the values `none` and `checkpoint`. Only such an input installs or removes the hook method of an agent tool. The machine review shows each hook that is off or installed and the full plan of each selected one, with the exact entry command, and the result holds one item for each hook input. A failed hook change never locks machine setup, and no run installs a hook without its explicit input, also after a failed run.
- Rationale: The owner decided on 2026-11-27 that a hook that belongs to one agent tool always needs an explicit input, in every mode, that it is off by default, and that the machine preference for git hooks never installs it (the answer to owner gate OG-5, design OD-11). The names of the inputs, the value `none` as the removal input, the place of the inputs in the machine step only, and the result item are proposals of the builder, which the owner accepted as built on 2026-12-07.
- Source: [W35 R0 P6](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/06-agent-tool-hooks.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-agent-tool-hooks).

### 2026-11-28 — Windows Hook Recovery

- Date: 2026-11-28
- Coordinate: W35 R0 P6
- Affected requirement or section: R-SETUP-CLI-25.
- Previous contract: Setup refused the hook method on Windows, but the general pending recovery rule could finish or undo its entry before that refusal.
- Replacement contract: Windows refuses installation and repair, closes pending hook records without writing settings, and permits only explicit removal of an exact receipt-proven entry. The review states the platform limit.
- Rationale: RF-59 is the builder's safe boundary after the Windows CI failure and code review. The owner accepted it as built on 2026-12-07. It admits no Windows hook execution support.
- Source: [P6 Windows CI repair](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-windows-ci-repair).

### 2026-11-30 — W35 R0 P7

- Date: 2026-11-30
- Coordinate: W35 R0 P7
- Affected requirement or section: R-SETUP-CLI-15, R-SETUP-CLI-16, R-SETUP-CLI-23, and R-SETUP-CLI-25; new R-SETUP-CLI-26.
- Previous contract: Setup handled four git hooks, with a hook after a branch change in `post-checkout` that ran `make-docs project checkpoint --event branch-change` and only reported. Only the hook method of an agent tool had the rule for a machine change that did not finish. A connection method kept its pending machine operation record after a failed apply, each later run resumed that record, and a resume could write a native file that the later run did not select.
- Replacement contract: Setup handles three git hooks and installs none after a branch change. An old Make Docs block in `post-checkout` goes out by the hook input or an explicit "yes", and by `setup remove`. `make-docs setup system` has a third hook input, `--github-copilot-hook`, for the hook method of GitHub Copilot CLI ([PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-HARNESS-23). A connection method follows the rule of the hook method: a failed apply ends its pending record when the native file did not change, a later run finishes a written change only with the same explicit method for the same tool, and takes it out otherwise.
- Rationale: The owner decided on 2026-11-30 to remove the branch change hook (question P5-4), and to fix the fault of register entry R-051 in this Wave, in Phase 7. What setup does with an old block in `post-checkout`, and each detail of the settle step of a connection method, are proposals of the builder (RF-60 to RF-69), which the owner accepted as built on 2026-12-07.
- Source: [W35 R0 P7](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md) and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p7-acceptance).

## Source Anchors

- [W19 R8 Store Access Bootstrap and Remediation](../designs/2026-09-16-store-access-bootstrap-and-remediation.md)
- [W19 R8 plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)
- [W19 R7 setup interview and recovery correction](../designs/2026-09-15-setup-interview-and-recovery-correction.md)
- [W19 R7 plan](../plans/2026-09-15-w19-r7-setup-interview-and-recovery-correction/00-overview.md)
- `docs/designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md`
- `docs/plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md`
- `packages/cli/src/cli.ts`
- `packages/cli/src/wizard.ts`
- `packages/cli/src/lifecycle-ui.ts`
- `packages/cli/src/backup.ts`
- `packages/cli/src/uninstall.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/tests/cli.test.ts`
- `packages/cli/tests/wizard.test.ts`
- `packages/cli/tests/backup.test.ts`
- `packages/cli/tests/uninstall.test.ts`
- `packages/cli/tests/lifecycle.test.ts`
- `README.md`
- `packages/cli/README.md`
- `docs/prd/25-typescript-runtime-cli-mcp-operation-boundaries.md`
- `docs/prd/08-skills-catalog-and-distribution.md`
- `docs/prd/28-shared-agentics-installation-and-harness-exposure.md`
- `docs/prd/38-global-store-and-project-state.md`
- `docs/designs/2026-06-20-cli-separation-and-mcp-boundary.md`
- `docs/designs/2026-06-20-no-scripts-migration-and-skill-refactor.md`
- `docs/designs/2026-06-20-skill-purpose-registry-and-alternate-skills-manifest.md`
- `docs/designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md`
- `docs/plans/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-overview.md`
- `docs/plans/2026-06-23-w16-r3-no-scripts-migration-skill-refactor/00-overview.md`
- `docs/plans/2026-06-23-w17-r1-skill-purpose-registry-alternate-skills-manifest/00-overview.md`
- `docs/plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md`
- `docs/assets/archive/designs/2026-04-18-cli-help-backup-and-uninstall.md`
- `docs/assets/archive/plans/2026-04-18-w7-r0-cli-help-backup-and-uninstall/00-overview.md`
