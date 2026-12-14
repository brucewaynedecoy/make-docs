---
title: Decomposing an Existing Codebase
kind: guide
path: skills
persona: user
status: draft
order: 20
tags:
  - skills
  - decomposition
  - prd
  - backlog
applies-to:
  - skills
  - docs
related:
  - "skills-installing-and-managing-skills.md"
  - "workflows-how-make-docs-stages-fit-together.md"
  - "workflows-recording-evidence-and-checking-results.md"
---

# Decomposing an Existing Codebase

Use this guide to turn a codebase that exists into Make Docs documents with the `decompose-codebase` Skill. It tells you when to use the Skill, what to say to your agent, and what you get.

## What the Skill is for

Use `decompose-codebase` when the code already exists and it is the best source of truth. The agent reads the code and writes what the product does. For other starting points, see [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md).

The Skill works in two steps:

1. planning the decomposition
2. executing the approved decomposition

In normal use, planning happens first. Your approval saves the plan only. Execution starts when you ask the agent to execute the approved plan.

## Install the Skill

Select the Skill. The list that you give replaces the selected set, so name each Skill that you want to keep:

```bash
make-docs setup skills --yes --selected-skills decompose-codebase
```

Preview the installation first if needed:

```bash
make-docs setup skills --dry-run --yes --selected-skills decompose-codebase
```

Then start your agent tool again. For the other options, see [Installing and Managing Skills](skills-installing-and-managing-skills.md).

## Use two sessions

The most reliable way is to use two sessions:

1. use one session to create and review the decomposition plan
2. approve and save the plan
3. use a second session to execute the approved plan

This matters because each session has its own tools. A session that had a document index tool and a code index tool earlier does not guarantee a later session will have them too. The agent lists the tools of its session and writes them in the plan.

## Planning prompt

Use this prompt when you want the agent to read the project and show you a plan before it writes anything.

```text
Use `decompose-codebase` to plan the decomposition of this repository.

Inspect the repo and existing docs first. List the tools that this session gives you, and use a document index tool and a code index tool if you have them. Ask me only where a real preference affects the output structure. Present the decomposition plan in chat first, and do not write `docs/plans/...` until I approve it.
```

## Execution prompt

Use this prompt after you approved a plan. The Skill saves the plan as a folder, and `00-overview.md` is its first file. Replace the path in the prompt with the real path of your saved plan.

```text
Use `decompose-codebase` to execute the approved decomposition plan at `docs/plans/YYYY-MM-DD-w{W}-r{R}-<slug>/00-overview.md`.

Treat the plan as approved and proceed with decomposition rather than re-planning unless you hit a real blocker. List the tools that this session gives you, and use a document index tool and a code index tool if you have them. Generate the PRD and work outputs according to the plan. If `docs/prd` already contains active PRD content, stop and ask before archiving it.
```

## What you get

The Skill writes three kinds of documents:

| Document | Location |
| --- | --- |
| Decomposition plan | `docs/plans/` |
| PRD set | `docs/prd/` |
| Backlog to build the product again | `docs/work/` |

The PRD set has these files:

- `docs/prd/00-index.md`
- `docs/prd/01-product-overview.md`
- `docs/prd/02-architecture-overview.md`
- `docs/prd/03-open-questions-and-risk-register.md`
- `docs/prd/04-glossary.md`
- one numbered file for each part of the product, from `05-`

The tasks go in `docs/work/`, not in `docs/prd/`.

## When the project already has PRDs

A project has one PRD set in `docs/prd/`. If that folder already has PRDs, the Skill does these steps:

- It reads what is there.
- It tells you what it found.
- It asks for your approval before it moves the old set to the archive.
- If you don't approve, it stops and writes no PRD.

The Skill never replaces a PRD set without your approval.

## Tools that the Skill uses

The Skill uses index tools when the session has them. It doesn't need a particular product:

- a document index tool, to search and read the documents
- a code index tool, to find symbols and what depends on them

If the session has no index tool, the Skill reads the files directly. It installs nothing without your consent.

## Output check

Before it finishes, the Skill checks its result. It uses the first way that works:

1. the Make Docs `check_decomposition` MCP tool
2. the `make-docs check decomposition` command
3. a review by hand against the check rules of the Skill

Each finding names a rule ID, such as `decomposition.link.broken`. A review by hand says so. It doesn't claim that a Make Docs check ran. You can run the check yourself. See [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md).

## Troubleshooting

### The project already has PRDs

The Skill stops and asks before it moves anything in `docs/prd/` to the archive.

### I want execution, but the agent started planning

Use the execution prompt, and give the path of the `00-overview.md` file in the approved plan folder.

### I want the Skill in each of my projects

Install it in global scope: `make-docs setup skills --yes --skill-scope global --selected-skills decompose-codebase`.

## Related resources

- [Installing and Managing Skills](skills-installing-and-managing-skills.md)
- [How Make Docs Stages Fit Together](workflows-how-make-docs-stages-fit-together.md)
- [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md)
