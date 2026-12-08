---
title: "Phase 6: Agent Tool Hooks"
kind: "work"
status: "draft"
coordinate: "W35 R0 P6"
source:
  type: "prd"
  path: "docs/prd/28-shared-agentics-installation-and-harness-exposure.md"
---

# Phase 6: Agent Tool Hooks

## Purpose

Reach an agent that never commits, where its agent tool can run a hook. The owner chose design OD-10 option B, and decided on 2026-11-27 that each of the three agent tools that setup supports gets a hook method (design OD-13). It depends on P1 for the command and on P5 for the PRD 28 sentence.

## Overview

The agent tools are the three that setup supports today: Codex, Claude Code, and GitHub Copilot CLI. The owner states, from the owner's own check, that each of them supports hooks, and that for GitHub Copilot CLI the hook support is the vendor's hook support for that harness, in preview. This is the owner's statement of 2026-11-27. It answered owner gate OG-7 early: all three get a hook method. Stage 1 records the real hook contract of each tool, with one real run and its honest support status. The record no longer decides whether a tool gets a hook method. Stage 2 builds a hook method for each of the three. If the builder cannot find a real, usable hook contract for a tool, the task stops and asks the owner. It does not drop the tool silently. The [design](../../designs/2026-11-27-agent-checkpoints-and-triggers.md) records no result of its own about hook support. A hook method of an adapter is new.

The [standing rules](00-index.md#standing-rules) of the index hold in this phase.

## Human Experience Outcome

- Impact and governing promise or preserved boundary: `direct`. A person does not need to tell an agent to sync, also for an agent that never commits, where its tool supports a hook.
- Intended human outcome: the owner reads one table that says, for each agent tool, what its hook contract is, what a real run showed, and its support status. A person who selects a hook method in setup sees what it adds and where, and gets the tool's configuration back as it was on removal.
- Human-facing surface or indirect effect: the hook contract table, the method screen of setup for a tool with a hook method, and the removal plan.
- Implementation work: the hook contract runs, the hook method of each of the three adapters, and its tests.
- Evidence source or testing type selected under current authority: real runs in each agent tool, adapter tests for each built method, and a Guided Progress Review of the hook contract table.
- Executor: the orchestrator starts each agent tool session under [standing rule 11](00-index.md#standing-rules). The implementing agent writes the records and builds. The owner sees the hook contract table in the phase report, and answers a stop for a tool when one happens.
- Accepted obligation or deferral route: none.

Authority: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md).

## Current Testing Decisions

| Testing type | Current decision | Decision record or `not-needed-now` reason |
| --- | --- | --- |
| Automated Implementation Testing | selected | Adapter tests for plan, apply, verify, repair, and removal of each built hook method. |
| Performance Testing | not-needed-now | A hook method runs the checkpoint that `PERF-007` measured. A hook at the end of a turn that adds a wait a person notices is recorded as a finding. |
| Guided Progress Review | selected | The owner sees the hook contract table in the phase report. |
| Unassisted Goal Testing | not-needed-now | No current decision needs an unassisted human run. |

## Source PRD Docs

- [28 Shared Agentics Installation and Harness Exposure](../../prd/28-shared-agentics-installation-and-harness-exposure.md): R-HARNESS-1, R-HARNESS-17, R-HARNESS-20, `Optional Agentics Boundary`. This phase adds R-HARNESS-23.
- [30 Plugin Substrate and Workflow Bundles](../../prd/30-plugin-substrate-and-workflow-bundles.md): R-ADMIT-1, R-ADMIT-2, R-ADMIT-4, R-ADMIT-5, R-SELECT-4, R-SELECT-5
- [25 TypeScript Runtime, CLI, MCP, and Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md): R-ACCESS-3, R-ACCESS-5, R-ACCESS-16
- [07 CLI Command Surface and Lifecycle](../../prd/07-cli-command-surface-and-lifecycle.md): R-SETUP-CLI-2, R-SETUP-CLI-7, R-SETUP-CLI-8
- [38 Global Store and Project State](../../prd/38-global-store-and-project-state.md): R-HARNESS-STATE-1 to R-HARNESS-STATE-6

## Source Obligations, Scenarios, And Findings

- `O-###`: none
- `NUAT-###`: none
- Findings: the access runs of [P4](04-git-hook-proofs.md) T10.

## Stage 1 - Capability evidence

The stage keeps its name. Its purpose changed on 2026-11-27: it records the hook contract that the builder needs, and it no longer decides whether a tool gets a hook method.

### Tasks

- [x] T1: For each of the three first-party adapters in `packages/cli/src/harness-access/registry.ts` (Codex, Claude Code, and GitHub Copilot CLI), record the real hook contract that the builder needs, as PRD 28 and PRD 30 R-ADMIT-1 require. Record the events: whether the tool runs a command when a session starts, when a turn ends, or both. Record the configuration file and its place, and whether Make Docs can own one entry there and keep every other entry. Record the input that the hook receives, how the tool uses the hook result, and the install and removal steps. Make one real run in the tool, in a temporary project with a temporary Store. A page of documentation alone is not a contract record. Record the honest support status of the hook support, for example "preview". [Standing rule 11](00-index.md#standing-rules) says who starts each session. Record which tool ran which proof. If no real, usable hook contract is found for a tool, stop this task and ask the owner, with what was tried. Do not drop the tool silently, and do not build for it before the owner answers.
- [x] T2: For each of the three tools, find whether a checkpoint that the hook starts passes that tool's Store access rules: write, read only, or nothing. Record what a person sees in each case.
- [x] T3: Write the hook contract table in `evidence.md`: one row for each tool, with what was run, what was seen for `session-start` and for `turn-end`, the configuration path, the input that the hook receives, how the hook result is used, the install and removal steps, the ownership finding, the access finding, the support status, and the limits. Add one column that says who started the session. Owner gate OG-7 is answered, so this task brings no gate. The phase report shows the table to the owner. The generic MCP client profile gets no hook method.
- [x] T4: Record in the [risk register](../../prd/03-open-questions-and-risk-register.md) the support status and the limits of the hook support of each tool, for example a hook contract in preview that can change. If T1 stopped for a tool, record what was tried, the owner's answer, and its date.

### Acceptance criteria

- A63: Each of the three adapters has a hook contract row with one real run, the support status, and the name of who started the session. No row rests on documentation alone. For a tool with no usable hook contract, T1 stopped, the owner was asked, and the evidence records the owner's answer and its date.
- A64: The hook contract table is complete, with one row for each adapter, the events that each row supports, the configuration file and its place, the input that the hook receives, how the hook result is used, and the install and removal steps. The phase report shows it to the owner.
- A65: The register holds the support status and the limits of the hook support of each tool. No tool is without a hook method unless the owner said so in answer to a stop.

### Dependencies

- P1.

## Stage 2 - Hook methods

Owner gate OG-7 is answered: each of the three agent tools gets a hook method. So this stage starts when Stage 1 and P5 are done, and T5 to T8 run for each of the three tools. The "not needed" closing rule changed on 2026-11-27. The builder never closes a task of this stage as not needed by its own choice. Only the owner's answer to a stop under T1 can take a tool out. If the owner's answer takes out every tool, do only T9, close each of T5 to T8 with `make-docs work close <task> --outcome superseded`, and record the owner's answer in the closeout notes. Do not close them as `cancelled`. Readiness counts only the outcomes `done` and `superseded` as met (`WORK_DEPENDENCY_MET_OUTCOMES` in `packages/cli/src/operations/work/work-store/catalog.ts`), and a unit that depends on a cancelled unit waits with the reason `dependency-cancelled`.

### Tasks

- [x] T5: For each of the three tools, add a hook method to its adapter, from the hook contract that T1 recorded. The method fires `session-start`, `turn-end`, or both, as the contract supports, and runs `make-docs project checkpoint --event <name>`, so each run is a trigger run. The method declares one owned native entry, planning, apply, verification, repair, and removal (PRD 28 R-HARNESS-1), and writes a receipt that records its history (R-HARNESS-17). It uses the separate system approval and the adapter-owned planner of PRD 25 R-ACCESS-5, and keeps unknown and user-owned entries.
- [x] T6: Show the hook method in setup for each of the three tools, with its support status. The person selects it by an explicit input, in every mode. It is off by default. The machine preference for git hooks never installs it (the owner's answer to OG-5, design OD-11). A hook method is an extra choice beside the one connection method of an agent tool ([PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-10, PRD 28 R-HARNESS-2). It does not replace that method or count as it. A non-interactive run with no hook input adds no hook method. The review says what the hook runs and when.
- [x] T7: Add adapter tests for each built method: plan, apply, verify, drift, repair, and removal, with entries of another owner kept byte for byte. Add a test that a hook run with no Store, no Make Docs project, or no `make-docs` command does nothing and does not fail the tool's action.
- [x] T8: Record one real session for each built method: the session starts or a turn ends, and the checkpoint runs with no prompt from the person.
- [x] T9: Update [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md) with new R-HARNESS-23 for the hook method, the tools that have one, and the support status of each, and [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) only if the method screen needs a new rule, each with a `W35 R0 P6` Requirement History entry. If the owner's answer to a stop took a tool out, PRD 28 names that tool and says so in one sentence. Add the P6 section to `evidence.md`, with the owner's statement of 2026-11-27 that answered OG-7, and each owner answer to a stop with its date.

### Acceptance criteria

- A66: Each built hook method passes its adapter tests, and removal leaves the tool's configuration byte-identical to its state before setup.
- A67: A hook method is selectable for each of the three tools, is off by default, and appears in the setup review with what it runs, when, and its support status. It is installed only by an explicit input. With the machine preference for git hooks on, a setup run with no hook input for an agent tool installs no hook method.
- A68: Each recorded session shows the checkpoint at the event with no prompt from the person, and names the trigger.
- A69: `make-docs check prd` passes, and PRD 28 names each tool with a hook method and its support status. The evidence records the owner's statement of 2026-11-27 that answered OG-7.

### Dependencies

- Stage 1.
- P5.

### Closeout Notes

- The stop for one tool: T1 stopped for GitHub Copilot CLI on 2026-11-28. The program of the tool is not on the maintainer machine, so no real run of its hook contract exists, and nothing was built for it. The owner answered on 2026-11-30 (question RF-36): a real run of the 7 steps is made on a computer that has the program. The orchestrator made the run on 2026-11-30, and the [record](evidence/p6/third-tool-real-run.md) holds it. P7 built the hook method of the tool from that record on 2026-11-30, and the [evidence](evidence.md#the-hook-method-of-the-third-agent-tool) holds what was built and what no run proved. The [evidence](evidence.md#the-stop-for-the-third-agent-tool) holds what was tried, what the vendor's documentation says, question RF-36 with two options, and the exact steps for a real run. Register entry R-048 holds the stop.
- State on 2026-11-30: T1, T4, T5, T6, and T7 are done for all three tools and checked. T2 and T8 stay open for the third tool: no run shows whether the shell of its hook may use the Store, and no real session ran the built method. The state at the end of P6 was:
- Tasks that stay open because of the stop: T1, T2, T4, T5, T6, T7, and T8. Each one is done for Codex and for Claude Code, and it waits for the third tool. A checked box in this file would close the task as done for all three tools, so the builder left each box open. The register records the owner's answer of 2026-11-30 with its date. T3 and T9 are done and checked: the table has its row for each tool, and the row of the third tool states the stop.
- Four testing decisions: Automated Implementation Testing `selected` and done on the maintainer machine for the two built methods. Three test files prove the platform facts, and both fixed lists of the platform workflow hold them: `packages/cli/tests/w35-r0-p6-agent-hook-method.test.ts` (87 tests), `packages/cli/tests/w35-r0-p6-agent-hook-run.test.ts` (20 tests), and `packages/cli/tests/w35-r0-p6-setup-agent-hooks.test.ts` (81 tests), after the two fix passes. One test of each file runs only in a CI run. The tests ran on macOS only. Linux and Windows wait for the pull request run. The hook run tests and one command line test are skipped on Windows, where setup refuses the method. No test starts an agent tool. Performance Testing `not-needed-now`: no measurement ran as a performance result. Guided Progress Review `selected` and not done: the owner has not seen the hook contract table. Unassisted Goal Testing `not-needed-now`.
- Performance evidence: none. The evidence holds one side measure: a turn end with no changed work file took about 0.05 seconds in this repository. A session start always runs the checkpoint in the foreground, and its time grows with the work files (register entries R-047 and R-050). This is recorded as a finding, as the testing decision asks.
- Human Experience Review: not done. The surfaces for the owner are in the [evidence](evidence.md#p6-agent-tool-hooks): the hook contract table, the setup review of a selected hook method, the lines that a hook run can print, and the removal by the input `none`. No run used a real terminal, and no person started a session by hand.
- Optional experience handoff: none.
- Explicit human acceptance gate: the owner accepted the built RF-37 to RF-59 choices and the 20 points of new behavior on 2026-12-07. The earlier answer to RF-36 remains. The requested real session ran on 2026-12-08 UTC as [run H](evidence/p6/third-tool-real-run.md#built-three-entry-hook-on-a-second-macos-computer-requested-2026-12-07). Owner gate OG-3 did not open: the receipt of a hook method is a row of the existing receipt records, with no new table, column, version, or migration. That is a finding, and not an owner decision.
- Evidence report: [P6 Agent Tool Hooks](evidence.md#p6-agent-tool-hooks).
- Phase / capability status: all three tools have a built hook method and one recorded real session. Codex and Claude Code remain `stable`; GitHub Copilot CLI remains `preview`. Run H on 2026-12-08 UTC showed that the third tool's importing hook could use the temporary Store and that its post-tool reminder reached the model after `bash`; no hook printed text directly to the user. T2, T8, and A68 are met for that tool. The independent review of the second fix pass, the package digest, and the platform run were recorded separately. The Wave remains open.
- The fix pass: an independent review of the first build found three faults that must be fixed and five that should be fixed. The [evidence](evidence.md#the-fix-pass-after-the-independent-review-of-p6) holds each finding, its fix, and its test. A failed hook change no longer locks machine setup, and no run installs a hook without its explicit input. A removal gives an unchanged file back byte for byte with the same mode. A hook run with no usable Store writes no mark, and the marks are in the Store folder. The entry command starts `/bin/sh` with its text and its two programs as arguments, because one real session showed that one tool runs a hook command with the login shell of the person. The proposals RF-46 to RF-54 hold each new rule. Register entry R-051 holds a fault of the same kind in the connection methods of `main`, which this phase did not change. The owner chose on 2026-11-30 to fix it in this Wave, and [P7 Stage 6](07-acceptance.md#stage-6---the-fix-for-a-failed-connection-method) holds the fix.
- The second fix pass: a second independent review found three more faults that must be fixed. The [evidence](evidence.md#the-second-fix-pass-of-p6) holds each finding, its fix, and its test. A run of machine setup in each folder settles an unfinished hook change. A repair works for each order of the events in the file, and a removal after a repair gives the file back byte for byte. Each refusal names its next step, and the top status of the result is true to a hook that is blocked or failed. The proposals RF-55 to RF-58 hold the new rules, and RF-48 is the first point for the owner.
- The 2026-12-07 P7 addition: a real probe run proved that `postToolUse` JSON `additionalContext` reaches the model after a shell call. P7 Stage 9 added a third entry that only checks whether work files wait for sync. This is not a real session with the built hook, so T2 and T8 remain open for this tool. The method remains `preview`. RF-87 to RF-93 are builder proposals for its details.
- A63, A64, A65: the table has its three rows, and two of them rest on real runs. A63 and A65 pass in full only with the owner's answer for the third tool and its date.
- A66, A67: done for the two built methods, by the tests named above.
- A68: done for the two built methods, by one real session each with the entry command of the fix pass.
- A69: `make-docs check prd` passes. PRD 28 R-HARNESS-23 names each tool, says which has a hook method, and gives its support status. The evidence records the owner's statement of 2026-11-27 that answered OG-7.
