---
title: "Phase 7: Acceptance"
kind: "work"
status: "draft"
coordinate: "W35 R0 P7"
source:
  type: "prd"
  path: "docs/prd/03-open-questions-and-risk-register.md"
---

# Phase 7: Acceptance

## Purpose

Prove the Wave on the installed package, update the guides, and bring the result to the owner. It depends on P1 to P6. P6 may have ended after its first stage. It also fixes the fault of [register entry R-042](../../prd/03-open-questions-and-risk-register.md), removes the branch change hook, and fixes the fault of register entry R-051, each before the package proof.

## Overview

This phase runs every Wave test on the packed package, records the agent sessions that the [design](../../designs/2026-11-27-agent-checkpoints-and-triggers.md) asks for, updates the user and maintainer guides, and completes a Human Experience Review of each promise in the [index](00-index.md#human-experience-trace). Then it checks the final package digest and brings the acceptance gate to the owner. The owner chose version 2.1.1 on 2026-11-27 (owner gate OG-8, answered), and [P1](01-checkpoint-command.md) set it. It adds no behavior, with one exception: [Stage 4](#stage-4---the-fix-for-an-unknown-option-on-a-write-command) makes a write command refuse an option that it does not know (register entry R-042). The owner decided on 2026-11-27 to fix R-042 in this Wave. The owner did not choose the phase. The orchestrator placed it in P7. On 2026-11-30 the owner gave two more exceptions. [Stage 5](#stage-5---the-removal-of-the-branch-change-hook) removes the branch change hook, so Make Docs installs three git hooks (the owner's answer to P5-4). [Stage 6](#stage-6---the-fix-for-a-failed-connection-method) gives the connection methods of machine setup the rule of the hook method (register entry R-051, which the owner placed in this phase). So this phase builds product code, and it needs its own independent review and a digest record under standing rule 10. Any other finding returns to the phase that owns the code.

The [standing rules](00-index.md#standing-rules) of the index hold in this phase.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. Every promise in the index trace, reviewed on the real output, the real router text, and the real setup review.
- Intended human outcome: the owner reads one review that says, for each promise, what was seen, what it shows, and its limits, and can try the result in three short steps.
- Human-facing surface or indirect effect: the checkpoint output, the reminder line, the router lines, the setup hook review, and the guides.
- Implementation work: test runs, recorded sessions, guide updates, the Human Experience Review, the register update, and the evidence report. Stage 4 adds one change to how a write command treats an option that it does not know, with its tests. Stage 5 takes the hook after a branch change out of setup, and Stage 6 changes what machine setup does with a change of a connection method that did not finish, each with its tests.
- Evidence source or testing type selected under current authority: the full test suite on the maintainer machine and on Linux, the fixed test list on Linux, macOS, and Windows under [standing rule 12](00-index.md#standing-rules), `npm run smoke:pack`, the installed runs, and the Human Experience Review result as a Guided Progress Review.
- Executor: the validating agent prepares it. The orchestrator starts the workflow run and the agent tool sessions under standing rules 11 and 12. The owner reviews the result and answers the gate.
- Accepted obligation or deferral route: none.

Authority: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | selected | The full suite on the maintainer machine and on Linux, the fixed test list with this Wave's hook tests on Linux, macOS, and Windows, `npm run smoke:pack`, and the installed package runs. Stage 4 adds the tests for an option that a write command does not know. Stage 5 adds the tests for three hooks and for an old block, and Stage 6 adds the tests for a connection method that did not finish. |
| Performance Testing | not-needed-now | [P2](02-reminder-and-read-commands.md) and [P4](04-git-hook-proofs.md) own `PERF-006` and `PERF-007`. This phase reuses their results unless the evidence fingerprint changed. |
| Guided Progress Review | selected | The owner sees the Human Experience Review result. |
| Unassisted Goal Testing | not-needed-now | The recorded agent sessions show whether an agent reaches the checkpoint with no prompt. No current decision needs an unassisted human run. |

## Source PRD Docs

- [52 Work Store and Work Queue](../../prd/52-work-store-and-work-queue.md): the requirements that P1 and P2 add and change
- [39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md): R-NAME-6 and the requirements that P1 and P2 add. Stage 4 T18 adds the rule for an option that a command does not know, here or in PRD 07.
- [25 TypeScript Runtime, CLI, MCP, and Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): the requirements that P1 and P3 add
- [15 Agent Instruction Ownership and Managed Blocks](../../prd/15-agent-instruction-ownership-and-managed-blocks.md): the requirements that P3 adds
- [07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md), [28 Shared Agentics Installation and Harness Exposure](../../prd/28-shared-agentics-installation-and-harness-exposure.md), [30 Plugin Substrate and Workflow Bundles](../../prd/30-plugin-substrate-and-workflow-bundles.md), and [38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): the requirements that P5 and P6 add and change
- [16 Package Runtime and Deployment Boundaries](../../prd/16-package-runtime-and-deployment-boundaries.md)
- [03 Open Questions and Risk Register](../../prd/03-open-questions-and-risk-register.md)

## Source Obligations, Scenarios, And Findings

- `O-###`: none
- `NUAT-###`: none
- Findings: the register entries that P1, P2, P4, P5, and P6 added. [Register entry R-042](../../prd/03-open-questions-and-risk-register.md), which Stage 4 fixes and T19 closes. Register entry R-051, which Stage 6 fixes.

## Stage 1 - Package proof

### Tasks

- [x] T1: Pack the CLI and install the package in a temporary folder. With a temporary `MAKE_DOCS_HOME` at a fixed, checked path, run the six checkpoint cases and compare each result with the source tests. Check that the tarball holds no Python file. Compute the SHA-256 digest of the tarball and compare it with `.github/release-candidates/v2.1.1.sha256`.
- [x] T2: With the installed package of T1 and the same temporary Store, run the Phase 1 triggers: one command with the reminder, `work next` with a marked unit, a fresh setup that writes the router lines, and the MCP instructions for the `all` profile.
- [x] T3: With the installed package of T1 and the same temporary Store, run the Phase 2 triggers: the git hook setup with the machine preference off and on, a commit that the hook imports, the removal, and each built hook method.
- [ ] T4: Run `npm run smoke:pack` and the full test suite on the maintainer machine. Then record the last workflow run of the pull request under [standing rule 12](00-index.md#standing-rules). That run gives the full suite on Linux only, and the fixed test list, with the hook tests that P4 T8 and P5 T14 added, on Linux, macOS, and Windows. The full suite does not run on macOS or Windows in the workflow, and the record says so. Record known failures.
- [ ] T5: Record the agent sessions that the design asks for. [Standing rule 11](00-index.md#standing-rules) says who starts each session. For each first-party agent tool, a session starts cold in a practice project, changes a work file, and reaches the checkpoint with no prompt from the person. The record names who started the session and which trigger did it: the router rule, the MCP instructions, the reminder, a git hook, or an agent tool hook. A tool with no session is a recorded limit with the reason "no proof gathered", not a pass.
- [ ] T6: Check each PRD that the [plan](../../plans/2026-11-27-w35-r0-agent-checkpoints-and-triggers/00-overview.md#existing-prds-to-update) names against the code, and run `make-docs check prd` and `make-docs check performance-evidence`. Record the state of `PERF-006` and `PERF-007`.

### Acceptance criteria

- A70: Every validation item in the [plan](../../plans/2026-11-27-w35-r0-agent-checkpoints-and-triggers/00-overview.md#validation) has recorded evidence or a named limit.
- A71: Each recorded agent session names its trigger, and each tool that was not run is named as a limit.
- A72: The installed package gives the same results as the source tests for the six checkpoint cases, with no Python file in the tarball and no read or write of the real Store. The installed runs of T2 and T3 each have a recorded result.

### Dependencies

- P1 to P6.
- Stage 4.
- Stage 5.
- Stage 6.
- Stage 8.
- Stage 9.

## Stage 2 - Guides and review

### Tasks

- [x] T7: Update the guides under the guide contract and the coverage-pass contract. `docs/assets/user/workflows-trying-the-work-store-and-factory.md` gains the checkpoint, the reminder line, and the git hooks. `docs/assets/user/cli-setting-up-projects-and-harness-access.md` gains the git hook offer, the machine preference, and removal. `docs/assets/maintainer/cli-maintaining-setup-and-harness-access.md` and `docs/assets/maintainer/cli-mcp-operation-parity-and-permissions.md` gain the hook record, the reminder set, and the MCP server instructions. Each guide names only current commands and no vendor beyond what the guide already names in the same way.
- [x] T8: Complete a Human Experience Review for each of the six promises in the index trace. Review the real checkpoint output, the real reminder line, the real setup hook review, and the real router lines, as a person who has not read the design. Record observations, a conclusion, and limits for each promise.
- [x] T9: Give the owner a short optional experience handoff: in a practice project with a temporary Store, edit a work file and run any Make Docs command; run `make-docs project checkpoint`; then turn the hooks on and make a commit. Say what to notice at each step. Run each step as written before the owner gets it.

### Acceptance criteria

- A73: The four guides describe the result, the shipped-text test passes, and no guide names a command that the name catalog does not hold.
- A74: The Human Experience Review records a conclusion and its limits for each of the six promises.
- A75: The handoff has three steps, each with its exact command and what to notice. The evidence shows that each step ran as written in a practice project with a temporary Store. A missing owner response does not block the phase.

### Dependencies

- Stage 1.

## Stage 3 - Register, final digest check, and acceptance

### Tasks

- [x] T10: Update the [risk register](../../prd/03-open-questions-and-risk-register.md). Close what the Wave settled, with the evidence. Keep the risk of one project store with many branches open, because the Wave does not remove it.
- [ ] T11: Make the final digest check. The owner chose version 2.1.1 on 2026-11-27 (OG-8, answered), and each phase commit recorded the digest under standing rule 10. Pack the final tarball from the last commit of the Wave, and check that its SHA-256 digest equals the one line in `.github/release-candidates/v2.1.1.sha256`. Check that the step "Match the reviewed candidate digest" passes in the last workflow run of the pull request. Change no digest file of a released version.
- [ ] T12: Add the P7 section to `evidence.md`, write the history record for this phase, and check that each earlier phase has one.
- [ ] T13: Bring owner gate OG-9 to the owner with one recommendation. The gate blocks the Wave closeout and any release, and case A79 holds that stop, so no gate bullet stands under this stage. The choice: the owner reads the Human Experience Review and the evidence report and accepts the Wave, or names what must change. After acceptance, set the index status to complete. The release steps of `RELEASING.md` belong to the owner: the draft GitHub Release, its publication, and the npm stage approval. Run no release or publish action without separate owner authority.

### Acceptance criteria

- A76: The register shows each closed and each open item of the Wave, with its evidence.
- A77: The digest file `.github/release-candidates/v2.1.1.sha256` holds the digest of the final tarball, the package candidate check passes in the pull request run, and no digest file of a released version changed.
- A78: `evidence.md` has a P7 section, and each of the seven phases has a history record under `.make-docs/archive/history/`.
- A79: The owner answers OG-9 for the Wave as a whole, and the evidence records the answer and its date. The 2026-12-07 acceptance of builder proposals answers part of the gate; this case remains open.

### Dependencies

- Stage 2.

## Stage 4 - The fix for an unknown option on a write command

This stage was added on 2026-11-27, after the owner decided to fix [register entry R-042](../../prd/03-open-questions-and-risk-register.md) in this Wave. The owner did not choose the phase. The orchestrator placed it in P7. The stage has the next free numbers, so no earlier task or case number changed, and its number says nothing about its place in the order: Stage 1 waits for it, so that the package proof runs on the fixed code. This stage is the one part of this phase that builds product code. So this phase needs its own independent review before its commit under [standing rule 8](00-index.md#standing-rules), and a new digest record under [standing rule 10](00-index.md#standing-rules), before T1 compares the digest. The standing rules hold: each test uses a temporary Store at a fixed, checked path.

The fault: `make-docs work add "x" --dry-run` adds the quick item to the work store and ends with exit code 0. The help of the command does not list `--dry-run`. The [P2 evidence](evidence.md#p2-known-limits) holds the proof. Only `work add` was checked.

### Tasks

- [x] T14: Find why the CLI accepts an option that a work write command does not know. Name the code that takes the option and the code that drops it, and record the cause in the P7 section of `evidence.md`.
- [x] T15: Check every other write command of the operation registry for the same fault: run each one with an option that its help does not list, with a temporary Store, and record for each command whether it refused the option or ran. List the result for each command in the evidence report. A command that ran is a finding of this stage.
- [x] T16: Make each write command refuse an option that it does not know. The refusal names the option and the command, gives one useful next step, ends with an error exit code, and writes nothing to the Store or to the project. Change no option that a command's help lists. Review the agent form of each changed command under the [twins guide](../../assets/project/developing-deterministic-agentic-twins.md), and record whether it needs a change.
- [x] T17: Add tests. One test fails on the code before T16 for `make-docs work add "x" --dry-run`: after T16 the command ends with an error and the work store holds no new item. One test covers every write command of the registry with an option that it does not know, and proves that no Store record and no project file changed. One test proves that each option that a help text lists still works.
- [x] T18: Find the PRD that owns the rule. A search on 2026-11-27 found no requirement that says what a command does with an option that it does not know. [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) owns the command model and the operation registry, and [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) owns the setup commands. Add the rule and a `W35 R0 P7` Requirement History entry to the PRD that owns it.
- [x] T19: Close [register entry R-042](../../prd/03-open-questions-and-risk-register.md) when the fix has landed and the tests of T17 pass. Record the result in the P7 section of `evidence.md`, and update the R-042 lines in the P2 section of the evidence report.

### Acceptance criteria

- A79a: The evidence report names the cause: which code takes an option that a work write command does not know, and why no error follows.
- A79b: The evidence report lists every write command of the registry with its result before the fix. No write command is left out.
- A79c: `make-docs work add "x" --dry-run` ends with an error that names the option, and the work store holds no new item. The test fails on the code before T16.
- A79d: Each write command of the registry refuses an option that it does not know, with a clear message and with no write to the Store or the project. Each option that a help text lists still works.
- A79e: The PRD that owns the rule holds it, with a `W35 R0 P7` Requirement History entry, and `make-docs check prd` passes. The evidence records the twin review of T16.
- A79f: The risk register shows R-042 as closed, with a link to the evidence. This phase has an independent review of the product code, and the digest file holds the digest of the package with the fix.

### Dependencies

- P1 to P6.

## Stage 5 - The removal of the branch change hook

This stage was added on 2026-11-30, after the owner answered question P5-4: remove the branch change hook. Make Docs installs three git hooks (`post-commit`, `post-merge`, and `post-rewrite`), not four, and the reminder line still tells a person that files wait. The stage has the next free numbers, so no earlier task or case number changed. Stage 1 waits for it. This stage builds product code, under the same review and digest rules as Stage 4. No released version installed a git hook: only builds of this branch wrote a block into `post-checkout`. The standing rules hold: each hook test runs in a temporary repository with a temporary home folder and a temporary Store.

### Tasks

- [x] T20: Take `post-checkout` out of the hooks that setup installs. The block text, the review, the question, the help, and the result of setup name three hooks. Keep the block of each other hook byte for byte. Remove the event `branch-change` from the hook code only where nothing else uses it, and say in the evidence where it stays and why.
- [x] T21: Decide and build what setup does in a project that holds the block of an earlier build in `post-checkout`, and say plainly in the evidence what happens. A block of another owner in that file never changes, and such a file never refuses the hooks.
- [x] T22: Add tests: a fresh install, the old block with and without the hook input, the old block in a file of another tool, a changed old block, an old block with no record, `setup remove`, and a branch change with a waiting file and the reminder line. Change each earlier test that names four hooks. Put each new test file that proves platform behavior in both fixed lists of the platform workflow.
- [x] T23: Update PRD 07, PRD 38, and PRD 52, each with a `W35 R0 P7` Requirement History entry. Update the work store reference, template first, with the byte-identical installed copy, and each guide that names four hooks.
- [x] T24: Record in the P7 section of `evidence.md` each behavior of this stage that no owner decision covers, as a proposal for the owner.

### Acceptance criteria

- A79g: Setup installs three git hooks. A fresh install writes no `post-checkout` file, and the review, the help, and the interactive question name three hooks and no branch change.
- A79h: A `post-checkout` file of another tool never refuses the hooks, and setup and `setup remove` change no byte of it.
- A79i: In a project with the old block, a setup run with no hook input keeps the block, changes no hook file, and names the command that takes it out. The old block still ends with exit code 0 and prints nothing.
- A79j: The hook input takes the old block out and leaves the three other blocks byte for byte. It removes the file only when Make Docs created it and it holds nothing else. An old block that a person changed, or that no record covers, goes out only by the hook input, with a backup of its text.
- A79k: `make-docs setup remove` takes the old block out with the other blocks and the record. After a branch change with a waiting file, no hook runs, and the reminder line of the next Make Docs command says that files wait.
- A79l: The PRDs, the work store reference with its byte-identical copy, and the guides name three hooks. `make-docs check prd` passes. The evidence lists each new behavior as a proposal.

### Dependencies

- P1 to P6.

## Stage 6 - The fix for a failed connection method

This stage was added on 2026-11-30, after the owner chose to fix [register entry R-051](../../prd/03-open-questions-and-risk-register.md) in this Wave, in Phase 7. The stage has the next free numbers, so no earlier task or case number changed. Stage 1 waits for it. This stage builds product code, under the same review and digest rules as Stage 4. The standing rules hold: each test gives setup a temporary home folder and a temporary Store, and no test changes a settings file of the person.

The fault is in the released version 2.1.0. Machine setup saves a pending machine operation before it writes a native file. When the write fails, nothing ends that record. Then each later run can end with `recovery` with no end, and a later run with the method `none` can install the method of the failed run. The [P6 evidence](evidence.md#the-connection-methods-on-main) holds the runs.

### Tasks

- [x] T25: Give the connection methods of `make-docs setup system` the rule of the hook method ([PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-25): a failed apply ends its pending record when the native file did not change, and a later run finishes a written change only with the same explicit method, and takes it out otherwise. Keep the Windows refusal of the hook method and each other behavior. Change no Store table, column, version, or migration.
- [x] T26: Add the two cases of R-051 as tests for each method that reaches the fault: Codex `command-rules`, Codex `mcp`, and Claude Code `mcp`. Add a test that a run with the method `none` never installs a method. Put the test file in both fixed lists of the platform workflow.
- [x] T27: Add the rule to PRD 07 with a `W35 R0 P7` Requirement History entry. Review the agent form under the [twins guide](../../assets/project/developing-deterministic-agentic-twins.md), and record whether it needs a change.
- [x] T28: Update register entry R-051 with what is fixed and what is left, and record the result in the P7 section of `evidence.md`.

### Acceptance criteria

- A79m: The evidence names the cause: which code keeps the pending record after a failed write, and which code writes a native file from that record in a later run.
- A79n: Case 1, for each of the three methods: the file changes between the review and the apply. No later run is locked, and no later run installs a method that it did not select.
- A79o: Case 2, for each of the three methods: the folder cannot be written at the apply. The record ends in that run. A later run with the method `none` installs nothing, and a later run with the same method installs it.
- A79p: A change that was written with no complete record: a later run with the same explicit method finishes it. A later run with another method, or with `none`, takes the entry out again and says so in one line.
- A79q: A run with the method `none` never installs a method, for each of the three methods and in each state of the pending record.
- A79s: A change that replaced an older `mcp` entry and did not finish, for each of the three agent tools: a later run with `none` takes the Make Docs entry out whole, writes no placeholder in the place of a key, and says the true state with the next command. A later run with the same explicit method finishes the change. This case was added on 2026-11-30, from finding M1 of the independent review.
- A79t: A run with another home folder than the run of the record keeps the record and changes no file, for a connection method and for a hook method. The next run with the right home folder settles the change. Added on 2026-11-30, from the re-check.
- A79u: When the person removed the entry or the file after the write, the line says that no Make Docs entry is there, and it does not ask the person to review one. Added on 2026-11-30, from the re-check.
- A79r: PRD 07 holds the rule with a `W35 R0 P7` Requirement History entry. Register entry R-051 says what is fixed and what is left. The tests of P6 for the hook method and its Windows refusal still pass.

### Dependencies

- P1 to P6.

## Stage 8 - The hook run files in store check and store clean

This stage was added on 2026-11-30, after the owner answered question P5-3: add the hook run files to `make-docs setup store check` and `make-docs setup store clean` in Phase 7. The stage has the next free numbers, so no earlier task or case number changed. Stage 1 waits for it. This stage builds product code, under the same review and digest rules as Stage 4. It changes no Store table, column, version, or migration.

The run files are files in the Store folder: a run folder `git-hook-runs/<digest>/` for the git hooks of one checkout, and a mark file `agent-hook-runs/<digest>.json` for the hook of an agent tool. When a project folder is deleted with no `setup remove`, its run files stay.

### Tasks

- [x] T29: List each hook run file in `make-docs setup store check`, with what clean would do and why. Make `make-docs setup store clean` remove the run files of a project whose folder is proven to be gone, in the review and confirm flow of the clean. Never remove the run files of a checkout that is there or that cannot be checked from this computer. Never remove a run folder while a run can be live. Say in the evidence how "gone" is known for each kind, and what cannot be proven.
- [x] T30: Add tests in temporary folders with a temporary Store, with no short time bound, and put the test file in both fixed lists of the platform workflow. Prove that the CLI and the MCP form give the same result.
- [x] T31: Add the rule to PRD 38 with a `W35 R0 P7` Requirement History entry, and update PRD 39, the guides, and the register. Review the agent form under the [twins guide](../../assets/project/developing-deterministic-agentic-twins.md), and record whether it needs a change.

### Acceptance criteria

- A79v: `make-docs setup store check` lists each hook run file with its outcome and its reason, and it changes nothing. The run files of a project whose folder is there are kept.
- A79w: The run files of a project go only when its folder is proven to be gone: the project folder is missing, and the folder that held it is there. Each of these keeps them: a folder that cannot be checked, a project folder whose parent folder is missing too, as for a drive that is not connected, run files whose project folder is not known, a run that can be live, and a file of another owner or an entry that is no plain file in the run folder. So a project that was removed together with its parent folder keeps its small run files until the Store is removed.
- A79x: A dry run of the clean and the interactive review show each run file before the clean removes it. A clean with no terminal needs `--yes`. The clean checks each entry again right before its removal.
- A79y: The CLI and the MCP form give the same lists. PRD 38 holds the rule with a `W35 R0 P7` Requirement History entry, and `make-docs check prd` passes.

### Dependencies

- P1 to P6.

## Stage 9 - Post tool reminder for the third agent tool

The owner chose a `postToolUse` check after run G proved that its JSON `additionalContext` reaches the model. This stage is a P7 addition on 2026-12-07. It leaves the existing `sessionStart` and `agentStop` entries in place. The owner accepted the seven built choices in RF-87 to RF-93 on 2026-12-07. Run H on 2026-12-08 UTC proved the built three-entry hook in one non-interactive macOS session.

### Tasks

- [x] T32: Add the third entry to the Make Docs-owned hook file. Make it check the existing read-only reminder path after a known file-editing or shell tool call, without a sync or write.
- [x] T33: Test installation, upgrade of a receipt-proven two-entry file, removal with `none`, waiting and non-waiting output, absent Store, unknown tool names, and the no-write boundary.
- [x] T34: Reconcile PRD 28 and PRD 38, guides, roadmap, release notes, run-G evidence, and the owner proposal register.
- [x] T35: Record a real session with the built three-entry hook and its Store access finding under standing rule 11.

### Acceptance criteria

- A79z: Setup writes three native entries in one receipt-owned file. An explicit repeat upgrades an older two-entry file and `none` removes it.
- A79aa: After a covered tool call, the check emits one JSON `additionalContext` line naming `make-docs project checkpoint` when work files wait. It emits nothing when none wait, the Store is absent or busy, input is invalid or too large, or the tool name is unknown. It opens no Store session, creates no lease or other file, removes nothing, and writes no project or Store file. It uses direct CLI authority and a two-second internal deadline.
- A79ab: Run G proves model-visible probe output through `postToolUse`. Run H proves that the built three-entry hook ran in one non-interactive macOS session, the reminder reached the model after `bash`, and the importing hook used the temporary Store. The support status stays `preview`. PRD 28 and PRD 38, the guides, the release notes, and RF-87 to RF-93 retain the unproven limits.

### Dependencies

- Stage 7.

Evidence: [P7 Stage 9](evidence.md#p7-stage-9-the-post-tool-reminder-a79z-to-a79ab).

### Closeout Notes

- State on 2026-11-30: built on the maintainer machine, and not complete. The independent review, the phase commit, the pull request run, and owner acceptance are not done.
- Tasks that stay open, and why. T4: `npm run smoke:pack:local` passed, and `npm run smoke:pack` did not run, because the program `bun` is not on the `PATH` of the builder's shell. The workflow run on record is for the commit before this phase. T5: no agent session was started, because standing rule 11 gives the sessions to the orchestrator. T6: `make-docs check prd` passes, and the builder checked only the PRDs that this phase changed against the code. T11: the final digest check needs the last commit of the Wave and its pull request run. T12: the P7 section and the history record of P7 exist, and P1 to P6 have no history record. T13: the builder did not bring owner gate OG-9.
- Four testing decisions: Automated Implementation Testing `selected` and done on the maintainer machine. The [evidence](evidence.md#p7-checks) holds the counts. The five new test files are in both fixed lists of the platform workflow, and they ran on macOS only. Performance Testing `not-needed-now`: no measurement ran. Guided Progress Review `selected` and not done: the owner has not seen the Human Experience Review. Unassisted Goal Testing `not-needed-now`.
- Performance evidence: none. `PERF-006` and `PERF-007` were not run again. `make-docs check performance-evidence` gives the same 128 diagnostics as on the commit before this phase.
- Human Experience Review: written by the builder on the real output of the installed package, for each of the six promises. The [evidence](evidence.md#the-human-experience-review-of-p7) holds it with its limits. No person looked at a terminal.
- Optional experience handoff: three steps, each run as written with the installed package. The [evidence](evidence.md#the-optional-experience-handoff) holds them.
- What blocks a release: OG-9 remains open. The owner accepted RF-73 and RF-78 on 2026-12-07, keeping the third hook as `preview` with its stated gaps. The requested [run H](evidence/p6/third-tool-real-run.md#built-three-entry-hook-on-a-second-macos-computer-requested-2026-12-07) was recorded on 2026-12-08 UTC. The final digest and pull request checks remain open. Leaving the pull request in draft, merging it, and releasing are still the owner's acts.
- Second set of owner answers of 2026-11-30: RF-79 is an owner decision, and Stage 8 holds the answer to P5-3. The [index](00-index.md#owner-answers-of-2026-11-30) holds each one.
- The independent review of 2026-11-30 gave "pass after the listed fixes". The [evidence](evidence.md#the-fixes-after-the-independent-review-of-p7) holds each finding and its fix.
- Explicit human acceptance gate: the owner accepted all remaining builder proposals on 2026-12-07. OG-9 remains open because the owner did not expressly accept the Wave as a whole. Case A79 and T13 stay open. The [evidence](evidence.md#owner-acceptance-of-2026-12-07) records the exact answer.
- Evidence report: [P7 Acceptance](evidence.md#p7-acceptance).
- Phase / capability status: Stage 4, Stage 5, and Stage 6 are built and tested on macOS. Stage 2 is done. Stage 1 and Stage 3 are done in part. A79a to A79f: done, with the independent review still to come for A79f. A79g to A79y: done on macOS. A70, A71, A76 to A79: not done in full, as the open tasks above say. A72 to A75: done.
- The hook method of the third agent tool: built in this phase on 2026-11-30, after the real run for question RF-36, as the work of [P6](06-agent-tool-hooks.md) T1, T5, T6, and T7 for that tool. The [evidence](evidence.md#the-hook-method-of-the-third-agent-tool) holds what was built. Run H later met P6 T2 and T8 for that tool; the method remains `preview`.
- The 2026-12-07 addition: run G proved that a probe `postToolUse` hook gives the model JSON `additionalContext`. Stage 9 added the read-only entry and tests. Run H on 2026-12-08 UTC met P6 T2 and T8, P7 T35, and A79ab. RF-87 to RF-93 were accepted by the owner on 2026-12-07. The support status remains `preview` because other contract limits remain unproven.
- Owner answers of 2026-11-30: the [index](00-index.md#owner-answers-of-2026-11-30) holds them. Question P5-3 is answered, and Stage 8 holds its work. P5 T10: The owner wrote "close T10" on 2026-11-30, as approval of the command `make-docs work close "W35 R0 P5 T10" --outcome superseded` on the real Store. The orchestrator ran it. It changed nothing, because the Store held no unit of this project (`"units": 0`), and the command needs `--expected-version`. T10 stays open in the work file. RF-86 was decided by the owner on 2026-12-07: leave the box open until their Store holds this Wave, then close it as `superseded`. The [evidence](evidence.md#the-close-of-p5-t10) holds the finding that a work file has no form for that outcome.
