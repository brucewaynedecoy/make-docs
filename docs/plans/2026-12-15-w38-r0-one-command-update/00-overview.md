---
title: "W38 R0 One-Command Update Plan"
kind: "plan"
status: "accepted"
coordinate: "W38 R0"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
follow_on:
  route: "prd-generation"
  next_prompt: "make-docs://system/prompt/plan-to-prd-change.prompt.md"
  why: "Nine existing PRDs own the changed behavior."
  coordinate_handoff: "Carry W38 R0 into the PRD requirement history and the backlog at docs/work/2026-12-15-w38-r0-one-command-update/."
---

# W38 R0 One-Command Update Plan

## Purpose

Build the [One Command Updates the Whole Computer](../../designs/2026-12-15-one-command-update.md) design for version 2.2.2. The owner approved this plan on 2026-12-15 and chose the once-a-day version check (choice A).

## Objective

The plan is done when all of this is true:

- The owner's done test passes: "on each of the owner's Macs, one command and one answer. Then only the real problem projects are left."
- The added rule passes: "`make-docs update` must work from every starting point, not only from a clean old install." Each [starting point](../../work/2026-12-15-w38-r0-one-command-update/00-index.md#starting-points) has a passing test with the real published packages. Each test runs the command a second time: 0 questions and 0 changed bytes.
- The walk with the final package gives 1 command and 1 question on each Mac, and no false "you edited".
- The Store schema, the names of commands, flags, JSON fields, MCP tools, error codes, and config keys, and the shipped instruction text are the same as in 2.2.1. New fields and flags only add to them.

| | Today | After |
| --- | --- | --- |
| One Mac with 2 copies and 8 projects | About 10 commands, 9 to 17 questions | 1 command, 1 question |
| Three Macs | About 30 commands, 27 or more questions | 3 commands, 3 questions |

These numbers leave out the commit and push in each project on one Mac, `git pull` on each other Mac, agent restarts, and the projects that need the person.

## Human Experience Propagation

Authority: [Human Experience Contract](../../../.make-docs/system/contracts/human-experience-contract.md). Source: the [intent of the design](../../designs/2026-12-15-one-command-update.md#human-experience-intent), impact `direct`.

| Promise | Owning PRD | Human-facing surface | Work phase | Evidence | Accepted obligation, if any |
| --- | --- | --- | --- | --- | --- |
| One screen, then one question | [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update), [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md#whole-computer-update-screens) | The plan screen | P1, P2 | A46, A54, and the owner's read-only run | none |
| Works from every starting point and continues after a stop | [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update), [PRD 38](../../prd/38-global-store-and-project-state.md) | The command | P2, P3 | A1 to A22 | none |
| Edited text stays, and there is no false "you edited" | [PRD 15](../../prd/15-agent-instruction-ownership-and-managed-blocks.md), [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md) | Project groups and refusal text | P1, P3, P4 | A24, A25, A35, A61 | none |
| One reason and one working next step | [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md#whole-computer-update-screens) | The end screen | P3, P4 | A53 | none |
| The person knows to restart and how to commit | [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md#whole-computer-update-screens) | The end screen | P3 | A56 | none |
| A person learns about a new version | [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update) | One line after bare `make-docs` | P4 | A60 | none |

## Performance Evidence Plan

No performance candidate. The long fleet proof runs only for a release, so normal checks keep the scope of PERF-009.

## Coordinate Decision

- Coordinate: `W38 R0`
- Classification: `new-wave`
- Evidence: the outcome test. No plan promised one update for a whole computer. W37 R0 is the highest wave. The owner's decision log names W38 R0.
- Phase names: the approved plan calls the phases P0 to P5. Make Docs phase numbers start at 1. P1 to P5 keep their numbers. The approved phase P0 is file `06` with the coordinate `W38 R0 P6`, and it comes first.

## PRD Change Obligations

Every change has the decision `update-existing`. There is no new PRD.

| Owner | Change | Requirements |
| --- | --- | --- |
| [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) | The command, its order, approval, copies, project groups, handover, and the version check | R-SELF-2, R-SELF-3, R-MIG-2, R-TEST-4, R-UPDATE-1 to R-UPDATE-18 |
| [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) | The screens, the next steps, the JSON result, the refusal text, and Ctrl+C in setup | R-SETUP-CLI-30, R-SETUP-CLI-31, R-SETUP-CLI-39, R-SETUP-CLI-40 to R-SETUP-CLI-47 |
| [PRD 15](../../prd/15-agent-instruction-ownership-and-managed-blocks.md) | A Yes to a named group is the person's reviewed choice | R-ROUTER-KEEP-1, R-ROUTER-KEEP-5 |
| [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md) | `update` is more than a machine command, and the two named groups | R-UPGRADE-CLASS-4, R-UPGRADE-CLASS-5, R-UPGRADE-CLASS-15 to R-UPGRADE-CLASS-18 |
| [PRD 38](../../prd/38-global-store-and-project-state.md) | The read-only reader, tool records from before npm starts, an unfinished setup in one project, and the cache of the version check | R-MIN-6, R-LIFE-3, R-LIFE-9 to R-LIFE-15 |
| [PRD 05](../../prd/05-installation-profile-and-manifest-lifecycle.md) | One apply function for setup and update | R-INSTALL-PLAN-7, R-INSTALL-PLAN-8 |
| [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md) | Agent entries stay the same | R-HARNESS-24, R-HARNESS-25 |
| [PRD 10](../../prd/10-packaging-validation-and-release-reference.md) | The fleet proof, the walk, and the deprecation order | R-FLEET-1 to R-FLEET-6 |
| [PRD 03](../../prd/03-open-questions-and-risk-register.md) | The gaps and risks of this wave | D-098 to D-101, R-055 to R-057 |

Each changed PRD gets a requirement history entry. The texts say what the product must do. No text says that the new behavior is shipped.

## Phase Map

| File | Purpose |
| --- | --- |
| [06-records-and-test-computers.md](06-records-and-test-computers.md) | Approved phase P0, first: the records, the PRD changes, and the test computers |
| [01-read-only-plan.md](01-read-only-plan.md) | P1: find copies, read the Store, put projects in groups, and show the plan |
| [02-approval-tools-and-store.md](02-approval-tools-and-store.md) | P2: the question, all copies, the handover, and the Store change |
| [03-projects.md](03-projects.md) | P3: update each safe project, and the two named groups |
| [04-words-and-docs.md](04-words-and-docs.md) | P4: messages, help, guides, and the version check |
| [05-proof-and-release.md](05-proof-and-release.md) | P5: the full proof, the walk, and the release |

A phase starts after the review of the phase before it passes. This order changed on 2026-12-15: see [Owner Gates](#owner-gates).

## Owner Gates

| Gate | When | What the owner does |
| --- | --- | --- |
| OG-1 | Before any write code runs on a real computer. It came after P1 at first | Run the read-only mode on the Mini, the Air, and the Studio, and look at the real lists |
| OG-2 | Before the pull request | Approve the pull request |
| OG-3 | Before the merge | Approve the merge |
| OG-4 | Before the release | Do the walk with the final package on each Mac, then approve the release and the npm stage |

**The order changed on 2026-12-15.** The owner said: finish the working update now, and pause broad testing and release planning (row 24 of the W38 R0 decision log). From it follows row 25: OG-1 is not a gate before P2 and P3 any more, because all work stays in isolated test computers. Nobody runs the new update on a real Mac. P2, P3, and P4 are built at the same time, and one combined review covers them. Another agent does the release qualification. All four gates stay open.

## Not In This Version

Automatic commits, `git fetch` or `git pull`, a disk search, deletion of old records, updates in linked worktrees, a pick list of projects, Skill updates, an MCP tool, and updates of one computer from another.

## Risks

| Risk | Answer |
| --- | --- |
| The old `make-docs update` still fails for some people | Old versions cannot change. The `npx` command is first on every page and in the deprecation text |
| A copy in the wrong folder is updated | Own npm, own folder, exact version, then run that copy to check |
| A file changes between the screen and the write | Check again right before the write. Skip and list the project |
| Moving code out of `cli.ts` breaks setup | Move it first with no change in behavior, run all setup tests, then use it |
| A dead lock blocks the Store change | P1 proves that the named way out works |
| `npx` picks a local package inside the Make Docs source folder | Test it. The docs say to run the command from the home folder |
| `update` now does more, and old scripts call it | The release notes say so. With no terminal it shows the plan only |
| The search for copies leaves a test folder and reaches the real computer | A test input limits the fixed folders. It exists before the first test of the write path |

## Dependencies

- The published packages 2.0.9, 2.1.1, 2.1.2, 2.2.0, and 2.2.1, with pinned integrity.
- [RELEASING.md](../../../RELEASING.md) for the version, the digest, and the publication. Only the release pull request changes the version and the digest.

## Validation

- Every case of the [backlog](../../work/2026-12-15-w38-r0-one-command-update/00-index.md#acceptance-cases) has evidence or an approved limit.
- `make-docs check prd`, `make-docs project paths validate`, and `make-docs project markdown validate` add no finding.
- A Human Experience Review covers each promise with the real screens.

## Intended Follow-On

This handoff is advisory-default-but-overridable: it is authoritative unless the user explicitly overrides it, and it is not a gate or precondition.

- Route: `prd-generation`
- Next step: [plan-to-prd-change.prompt.md](make-docs://system/prompt/plan-to-prd-change.prompt.md). Read `make-docs://system/prompt/plan-to-prd-change.prompt.md` with `make-docs resource read`.
- Why: Nine existing PRDs own the changed behavior.
- Coordinate Handoff: Carry W38 R0 into the PRD requirement history and the backlog at docs/work/2026-12-15-w38-r0-one-command-update/.
