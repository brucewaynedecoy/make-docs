---
title: "W35 R0 P7 Acceptance Build"
kind: "history"
status: "completed"
date: "2026-11-30"
client: "T3 Code"
model: "Claude Fable 5.2"
coordinate: "W35 R0 P7"
repo: "make-docs"
branch: "docs/w35-store-authority-and-agent-reminders"
---

# W35 R0 P7 Acceptance Build

## Changes

This session built Phase 7 of W35 R0 and did not close it. The independent review, the phase commit, the pull request run, the agent sessions, and owner acceptance (owner gate OG-9) are not done.

The owner answered five points on 2026-11-30, and the backlog index holds them. Make Docs installs three git hooks (`post-commit`, `post-merge`, and `post-rewrite`) and none after a branch change. The fix for register entry R-051 is in this phase. The orchestrator made a real run for the third agent tool on the same day, and this session built the hook method of that tool from its record: one file that Make Docs owns alone, the setup input `--github-copilot-hook`, and a hook run that prints nothing. The place of that file for the whole computer is from the help of the program and from no run, and the setup review says so. The owner keeps the proposals of P5, with one condition on the record move. Question P5-3 stays open.

Three parts of this phase changed product code. Stage 4 makes a write command refuse an option that its help does not list, which closes register entry R-042: before, 26 write commands took an unknown option and dropped it. Stage 5 takes `post-checkout` out of the hooks that setup installs and builds the path for a project that holds an old block there. Stage 6 gives the connection methods of machine setup the rule of the hook method: a failed apply ends its pending record when the native file did not change, and a later run finishes a written change only with the same explicit method, and takes it out otherwise. No Store table, column, version, or migration changed.

The session also ran the installed package with a temporary Store, updated four guides, wrote a Human Experience Review of the six promises, and recorded the three-platform result of pull request 69 for the code before this phase. An independent review then gave "pass after the listed fixes", and this session made those fixes: the undo of a connection method checks its result before it writes and never writes a placeholder key, a run in each project folder settles an unfinished change, and each write operation has a strict input schema. The owner then gave a second set of answers. RF-79 is an owner decision. This session added the hook run files to `make-docs setup store check` and `make-docs setup store clean` (question P5-3). A second real run, which the owner approved, proved the machine place of the hook file of the third agent tool, and the texts say so now. The evidence lists the proposals RF-60 to RF-86. RF-73 and RF-78 block a release with owner gate OG-9 until the owner decides them. No history record exists for P1 to P6 of this Wave, and this session did not write them.

```text
packages/cli/
├── src/git-hooks.ts                                    (three hooks, the retired hook file)
├── src/setup-git-hooks.ts                              (result words for an old block)
├── src/setup-system.ts                                 (the settle rule of a connection method)
├── src/harness-access/native.ts                        (classify and undo an unfinished change)
├── src/harness-access/registry.ts, contract.ts         (the hook method of the third agent tool)
├── src/store/agent-hook-runs.ts                        (a hook run that prints nothing)
├── src/store/hook-run-files.ts, maintenance.ts         (hook run files in store check and clean)
├── src/run/cli.ts                                      (refusal of an unknown option)
├── src/cli.ts                                          (help and question name three hooks)
├── src/operations/work/work-store/catalog.ts           (rule text)
├── tests/w35-r0-p7-retired-branch-hook.test.ts         (new)
├── tests/w35-r0-p7-connection-method-recovery.test.ts  (new)
├── tests/w35-r0-p7-unknown-write-option.test.ts        (new)
├── tests/w35-r0-p7-third-tool-hook.test.ts             (new)
└── tests/w35-r0-p7-store-hook-run-files.test.ts        (new)
packages/docs/template/.make-docs/system/references/work-store.md  (three hooks, with the installed copy)
.github/workflows/platform-safety.yml                   (five test files in both fixed lists)
.github/release-candidates/v2.1.1.sha256                (the digest of the package of this phase)
```

## Documentation

### Project

| Path | Description |
| --- | --- |
| [P7 work](../../../docs/work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md) | New Stage 5 and Stage 6, the task state, and the closeout notes. |
| [Backlog index](../../../docs/work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/00-index.md) | The owner answers of 2026-11-30 and a Change History entry. |
| [Evidence report](../../../docs/work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md) | The P7 section: the causes, the tests, the installed runs, the platform runs of P5 and P6, the Human Experience Review, and the list for the owner. |
| [Register](../../../docs/prd/03-open-questions-and-risk-register.md) | R-042 is closed. R-048 holds the owner's answer. R-051 holds the fix and what is left. |
| [PRD 07](../../../docs/prd/07-cli-command-surface-and-lifecycle.md), [PRD 38](../../../docs/prd/38-global-store-and-project-state.md), [PRD 39](../../../docs/prd/39-cli-command-model-and-operation-registry.md), [PRD 52](../../../docs/prd/52-work-store-and-work-queue.md) | Three hooks, the new R-SETUP-CLI-26, the new R-FLAG-3, and, with [PRD 28](../../../docs/prd/28-shared-agentics-installation-and-harness-exposure.md), the hook method of the third agent tool, each with a `W35 R0 P7` Requirement History entry. |

### Maintainer

| Path | Description |
| --- | --- |
| [Maintaining Setup and Harness Access](../../../docs/assets/maintainer/cli-maintaining-setup-and-harness-access.md) | The settle rule of a pending machine change, and the git hooks with their Store record. |
| [CLI/MCP Operation Parity and Permissions](../../../docs/assets/maintainer/cli-mcp-operation-parity-and-permissions.md) | The checkpoint, the reminder set, the MCP server instructions, and the rule for an unknown option. |

### User

| Path | Description |
| --- | --- |
| [Setting Up Projects and Harness Access](../../../docs/assets/user/cli-setting-up-projects-and-harness-access.md) | The git hook offer, the machine preference, removal, the hook of an agent tool, and the recovery rule. |
| Trying the Work Store and the Factory (retired; its content is now in [Managing Work and Reviewing Backlogs](../../../docs/assets/user/workflows-managing-work-and-reviewing-backlogs.md)) | Three new scenarios for the 2.1.1 build. |
