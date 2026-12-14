---
title: Understanding W/R/P Coordinates
kind: guide
path: concepts
persona: user
status: draft
order: 20
tags:
  - coordinates
  - wave
  - revision
  - phase
applies-to:
  - docs
  - workflow
related:
  - "workflows-how-make-docs-stages-fit-together.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "getting-started-your-first-project.md"
---

# Understanding W/R/P Coordinates

## Overview

A coordinate is the short name of a piece of work, such as `W1 R0 P2`. Plans, work backlogs, and commands use it. This page tells you how to read a coordinate and how a new one is chosen.

Read `W1 R0 P2` as "wave 1, revision 0, phase 2".

## The parts

| Part | Name | Meaning |
| --- | --- | --- |
| `W1` | Wave | One piece of work with its own plan. It can be a full build or one small change. New work gets the next wave number. |
| `R0` | Revision | `R0` is the first version of a wave, and it is the usual one. A higher number is a large redo of finished work. |
| `P2` | Phase | One numbered step in the plan or the backlog of the wave. |
| `T1` | Task | One check box in a phase file. Stages, if a phase has them, use `S`. |

A longer coordinate names a smaller unit. `W1 R0` is a whole backlog. `W1 R0 P2 T1` is one task.

## Where you see coordinates

| Place | Example |
| --- | --- |
| Plan folder | `docs/plans/2026-11-25-w1-r0-first-release/` |
| Work folder | `docs/work/2026-11-25-w1-r0-first-release/` |
| Phase file in the work folder | `02-ship.md` is phase 2 |
| Command | `make-docs work close "W1 R0 P2 T1" --expected-version 1` |
| Commit subject | `feat: [W1 R0 P2] First Release - Ship` |

A folder name has the wave and the revision. The phase is the number of the file in the folder.

Designs and PRDs have no coordinate. A design file has a date in its name. The PRD set in `docs/prd/` always describes the product as it is now.

## When a new wave starts

A new wave starts when a request adds a result that no earlier plan promised. What matters is the result, not which code changes. A small wave is fine.

The first work in a project is `W1 R0`. The next new work is `W2 R0`.

## When work that you already planned changes

Your agent finds the wave whose plan promised the result that changes. What it does next depends on the state of that work:

| State of the work | What happens |
| --- | --- |
| Not finished, and the change fits the plan | The agent edits the backlog that you have. The coordinate stays. |
| Not finished, and the change moves the goal, the scope, or the approach | The agent asks you: change the plan now, or finish the wave first. |
| Finished | The agent adds a new phase with the next number to the same wave and revision. |
| Finished, and the change is a large redo | The agent asks you to approve a new revision, such as `W1 R1`. It gets its own plan and its own backlog. |

A change is a large redo when one of these is true:

- It reverses an approach that the plan chose.
- It must do the results of two or more finished phases again.
- It needs its own design, or a plan with more than one phase.

A phase is finished when its work is done, closed out, and committed.

## Give a coordinate to an agent

- If you know the coordinate, say it: "Do the next task of W1 R0 P2."
- If you don't know it, describe the work. The agent finds the coordinate, and asks you when the choice is yours.
- Don't guess a part that you don't know. `W1 R0` alone is a valid coordinate.

To list the coordinates of the ready work, run `make-docs work next`. See [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md).

## Changes to a saved plan

After a plan or a backlog is committed, each change to its scope gets an entry in a `## Change History` section at the end of the plan overview or the work index. The entry says what changed, why, and who approved it. A ticked task is progress, so it needs no entry.

## Common questions

### Is `R0` an error?

No. `R0` is the first version of a wave. Most waves never get a different revision.

### Why do designs and PRDs have no coordinate?

A design says what you want, at one date. The PRD set says what the product does now. Neither one is a piece of work to track, so neither one needs a wave number.

### What if I know the wave and the revision, but not the phase?

Use only what you know. Don't invent a phase number.

### Where are the full rules?

Your agent reads them from Make Docs. To read them yourself, run:

```bash
make-docs resource read make-docs://system/reference/wave-model.md
```

## Related resources

- [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Your First Project](getting-started-your-first-project.md)
