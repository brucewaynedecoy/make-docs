---
title: "One Command Updates the Whole Computer"
kind: "design"
status: "accepted"
coordinate: "W38 R0"
follow_on:
  route: "change-plan"
  next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md"
  why: "PRD 39, 07, 38, 18, 15, 05, 28, 10, and 03 already own the command, its screens, the Store, the classifier, and the release proof. This design changes behavior inside those owners."
  coordinate_handoff: "W36 R0 shipped the upgrade classifier and Store schema 10. No wave promised one update for a whole computer, so the outcome test gives the new wave W38 R0."
source:
  type: "manual-request"
---

# One Command Updates the Whole Computer

## Purpose

This design makes `make-docs update` upgrade everything on one computer: each installed copy of the tool, the Store, and each project that is safe to update. The person sees one screen and answers one question. The owner approved the plan on 2026-12-15.

## Context

Make Docs 2.2.1 tells a person to run `make-docs setup` in each project. A person with two copies of the tool and eight projects runs about 10 commands and answers 9 to 17 questions on each computer. No test ever had more than one project, so nobody saw this before the release.

### What the owner asked for

The owner gave these rules on 2026-12-15:

- "One command does the whole upgrade on a computer: `make-docs update` (option A). Not a new separate command."
- "It must: (1) update the tool and find other old copies on the same computer; (2) back up and convert the Store if needed; (3) update every project on that computer; (4) show one plan and ask one question; (5) never overwrite files that a person edited; skip problem projects and list them at the end with the next step."
- "Done test: on each of the owner's Macs, one command and one answer. Then only the real problem projects are left."
- "2.2.1 is deprecated on npm after the new version is public."

The owner then added this rule, which is part of the done test: "`make-docs update` must work from every starting point, not only from a clean old install." It names three groups: not upgraded, stopped halfway, and the other cases, such as a newest tool with projects left, a cancelled or failed setup, and a project that was updated on another Mac and then pulled. It also says: "each step checks the real state and does only what is left. Finished projects are not asked about or changed again. Running the command again is always safe and continues the work."

### Facts that decide the design

The published packages gave these results in an isolated folder.

| Fact | Effect |
| --- | --- |
| 2.1.2 `update` installs the new tool and stops. 2.2.1 `update` refuses on a schema 9 Store. 2.1.2 `update` refuses on a schema 10 Store | An old `make-docs update` cannot do the new work. The first command must be an `npx` command that runs the newest code |
| With two copies, the old `update` can change the other copy and still say "completed" | Each copy needs its own npm, its own folder, and a check |
| `setup` through `npx` writes the temporary npx folder into an agent entry. An update in place leaves the agent files the same, byte for byte | `update` never runs the machine step of setup |
| After `git pull` of a project that another computer updated, 2.2.1 says "you edited the Make Docs block". A change to an older branch gives the same false text | Pulled files and older text each need their own reviewed group |
| One dead setup lock stops setup in every other project, also when the Store is at schema 10 | One old failure must not block the other projects |
| A project with a merge conflict outside the Make Docs block still has the state `upgrade-required` | The classifier alone cannot find an unfinished merge. The command must also read the Git state |
| A 2.0.9 project with no local resource copies gets 10 changed files and no new file. With all local resource copies, it gets 24 changed files and 8 new files | New files are needed only for projects with local resource copies |

## Human Experience Intent

Impact: `direct`

Affected humans: people who use Make Docs in several projects, on one or more computers.

Human goal or effect: bring a whole computer to the newest Make Docs with one command and one answer, and know exactly what is left.

Experience promises:

- One screen shows every copy, the Store change, and every project before anything changes. One question follows.
- The command works from every starting point and continues after a stop. A second run does only what is left.
- Text that a person edited stays the same. Make Docs never says "you edited" when a pull or a branch change caused the difference.
- Each project that needs the person has one reason and one next step that works.
- The end screen tells the person to restart the agent apps, and how to commit only the Make Docs files.
- A person learns about a new version when they run `make-docs`, and can turn that off.

Complexity kept out of the human path:

- Which npm owns which copy, the Store schema, ownership records, locks, and receipts.

Evidence required:

- A count of commands and questions in a real terminal from each starting point, with the real published packages.
- The read-only run on the owner's three Macs, and a walk with the final package on each Mac before the npm approval.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None. The long proof runs only for a release, so [PERF-009](../work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md#perf-009) keeps its scope | None | None |

## Decision

### The first time and later

The first-time command is `npx -y @brucewaynedecoy/make-docs@latest update`. It runs the newest code at once. From 2.2.2 on, the command is `make-docs update`. When npm has a newer version, that command starts the exact newer version from npm's temporary folder before the question. It does this one time and never goes to a lower version.

### Seven steps

1. Read everything and change nothing.
2. Stop early when the Store must change and cannot change now.
3. Show one screen and ask one question.
4. Update each copy of the tool, one at a time, and check it.
5. Change the Store if needed, with a verified backup.
6. Update each safe project, and check it again right before the write.
7. Show what is done and what needs the person.

### The rules

- The command reads the real state each time. It saves no update session.
- A project is updated as a whole or not at all. One bad project never stops the others.
- The one Yes also approves two named groups, path by path: files that are already new after a pull, and older Make Docs text that Git has committed.
- `update` changes no agent setting, MCP entry, key, hook, project config, or agent tool choice. It never commits, pushes, pulls, fetches, deletes a record, removes a copy, changes PATH, or stops a process.
- Only a person in a terminal can approve. `--yes` stays accepted and does not approve this upgrade. A terminal alone cannot prove that a person typed the answer, and the guides say so.
- When a person runs `make-docs` in a terminal, it asks npm at most once a day for a new version and shows one line. This is the owner's choice A of 2026-12-15. Three parts of it are NEW details that the owner's choice does not name: the switch `MAKE_DOCS_UPDATE_CHECK=off`, the time limit of one second, and the cache file `update-check.json` in the Store folder. The file holds no project data, and a person can delete it at any time.
- Before npm starts, the command saves what it will do, and it saves the result after that. A run that stopped can then be compared with the real version of the copy. npm never runs again while the result of the old run is not known.

The [plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md) gives the phases. The PRDs give the exact requirements. [PRD 39](../prd/39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update) owns the command, and [PRD 07](../prd/07-cli-command-surface-and-lifecycle.md#whole-computer-update-screens) owns the screens.

### New ideas

The owner approved these parts with the plan. None of them was in a PRD, a design, or the owner's first list: the handover to the newest version, the update of installed copies from `npx`, the group for older text, the "behind its remote" note and the "pull first" row, the line for a drive that is not connected, the commit command and the text for an agent, the version check, and the walk as a release step.

These details came after that approval, so they are also marked NEW: the switch, the time limit, and the cache of the version check.

### The order of the gates

The first plan had the owner's read-only run on three Macs before any write code. On 2026-12-15 the owner said: finish the working update now, and pause broad testing and release planning (row 24 of the W38 R0 decision log). From it follows row 25: that run is not a gate before the write code any more, because all work stays in isolated test computers. Nobody runs the new update on a real Mac. The read-only run and the walk on each Mac stay open, and both come before the npm approval.

## Alternatives Considered

| Alternative | Why not |
| --- | --- |
| A new separate command | The owner chose `update` |
| Change the Store first | A failed npm run would then leave every old copy without a Store that it can open |
| Name the other copies and update only the running one | An old copy stops working after the Store change. The person would get one more task for each copy |
| Update the good files of a mixed project | Guarded commands would still refuse, and the person would see a half result |
| Treat text that equals the new version as never edited | It changes R-ROUTER-KEEP-1, which protects a person's file. The reviewed group gives the same result with one Yes |
| Let `--yes` approve | An agent can add `--yes`. The owner's rule is that no agent can approve an update of Make Docs |
| Version 2.3.0 | Version 2.3.0 ends the old names that 2.1.0 replaced, on the day of an "easy upgrade" |
| Search the disk for projects | It is slow, it finds old copies, and a project with no record needs the person anyway |

## Consequences

- Old versions keep their old `update`. Make Docs cannot change them. The README, the release notes, the upgrade guide, and the npm deprecation text must lead with the `npx` command.
- `update` now does more. A script with no terminal gets the plan and exit code 2, and nothing changes. The release notes must say so.
- Setup and update must use one shared apply function, so code moves out of `packages/cli/src/cli.ts` with no change in behavior.
- A search for copies in fixed system folders can leave a test folder. It needs a test input before a test can run the write path.
- Each release gets one more step: a walk on real computers.
- Commits, automatic pulls, Skill updates, updates in linked worktrees, an MCP tool, and the deletion of old records stay out of 2.2.2.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](make-docs://system/prompt/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: The change stays inside existing PRD owners.
- Coordinate Handoff: W36 R0 shipped the upgrade classifier and Store schema 10. No wave promised one update for a whole computer, so the outcome test gives the new wave W38 R0.

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [Upgrade Compatibility Classification](2026-12-08-upgrade-compatibility-classification.md)
- Reason: That design repairs one project at a time. This design uses its classifier for every project on a computer.
