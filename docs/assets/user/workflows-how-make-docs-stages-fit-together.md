---
title: How Make Docs Stages Fit Together
kind: guide
path: workflows
persona: user
status: draft
order: 10
tags:
  - workflow
  - stages
  - routes
  - prd
  - backlog
applies-to:
  - docs
  - workflow
related:
  - "getting-started-your-first-project.md"
  - "skills-decomposing-an-existing-codebase.md"
  - "concepts-wave-revision-phase-coordinates.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "getting-started-installing-make-docs.md"
---

# How Make Docs Stages Fit Together

## Overview

Make Docs has four kinds of documents. This page tells you what each one is for, and which ones you need for the work that you have now.

You don't always start at the first one. Where you start depends on what you already have: a new idea, code with no documents, or documents that are already good.

## The four stages

| Stage | Its job | What you get |
| --- | --- | --- |
| Design | Say what you want and why. | One design file in `docs/designs/` |
| Plan | Choose how to do the work, and in which steps. | One plan folder in `docs/plans/` |
| PRD | Say what the product must do now. | The PRD set in `docs/prd/` |
| Work | Turn the requirements into tasks. | One work backlog in `docs/work/` |

The usual order is design, plan, PRD, work. A plan normally comes before the PRDs and the backlog change. If the agent skips a stage or changes the order, it tells you and records the reason.

```mermaid
flowchart TD
    A["New idea"] --> D["Design"]
    D --> P["Plan"]
    B["Code with no documents"] --> P
    C["Good PRDs, one change"] --> P
    P --> F["Write a full PRD set"]
    P --> G["Change the PRDs that you have"]
    F --> N1["Full work backlog"]
    G --> N2["New or changed backlog tasks"]
```

A plan leads to one of two results:

- **A full PRD set.** The agent writes all PRDs of the product. Use this for a new product, or for code that has no good documents.
- **A change to the PRDs that you have.** The agent edits only the PRDs that own the changed requirements. The agent keeps the current requirement in the main text and records the previous version in Requirement History when the change is important to understand. Use this for most work on a product that already has PRDs.

## Choose your route

| You have | You need | Route | You get |
| --- | --- | --- | --- |
| A new idea | The first PRD set | [Route 1](#route-1-start-from-a-new-idea): design, plan, full PRD set | A full PRD set and a full backlog |
| Code with missing or old documents | PRDs that describe what the code does now | [Route 2](#route-2-start-from-code-that-exists): read the code, plan, full PRD set | A full PRD set and a backlog to build the product again |
| Good PRDs | One change to the product | [Route 3](#route-3-change-a-product-that-has-prds): plan the change, edit the PRDs | Edited PRDs, and new or changed backlog tasks |
| A plan or a backlog for the same work | To continue or correct that work | [Route 4](#route-4-continue-work-that-you-started) | A changed plan or backlog. The PRDs change only if the requirements change. |

If you can't tell, ask these questions in order:

1. Does the project have PRDs that you trust? If yes, use Route 3 or Route 4.
2. If not, what is the better source: your idea, or the code? Your idea is Route 1. The code is Route 2.
3. Do the requirements change? If only the plan or the tasks change, use Route 4.

## Route 1: start from a new idea

Use this route when nothing says yet what the product must do.

1. Ask your agent for a design.
2. Ask for a plan, and approve it. Your approval saves the plan only.
3. Ask the agent to execute the approved plan. It writes the PRDs and the work backlog.

For each step with an example, see [Your First Project](getting-started-your-first-project.md).

## Route 2: start from code that exists

Use this route when the code is the best source of truth, and the documents are missing, old, or not complete.

1. Ask your agent to plan a decomposition of the codebase, and approve the plan. Your approval saves the plan only.
2. Ask the agent to execute the approved plan.
3. The agent reads the code and writes a full PRD set from it.
4. The agent writes a backlog that can build the product again.

This route uses the `decompose-codebase` Skill. See [Decomposing an Existing Codebase](skills-decomposing-an-existing-codebase.md).

## Route 3: change a product that has PRDs

Use this route to add a feature, to make a feature better, or to change or remove a requirement. This is the usual route for a product that you already work on.

1. Tell your agent the change. For a large change, ask for a design first.
2. Ask for a plan of the change, and approve it. Your approval saves the plan only.
3. Ask the agent to execute the approved plan.
4. The agent edits the PRDs that own the changed requirements. It doesn't write the whole set again.
5. The agent adds tasks to a backlog. It uses a new backlog for new work. It changes the backlog that you have when the change belongs to work that you already planned.

## Route 4: continue work that you started

Sometimes the requirements don't change. You only continue a plan, or correct a plan or a backlog.

Keep the same plan and the same backlog, and tell your agent what to change. Don't change the PRDs unless a requirement changes.

Which backlog the agent changes depends on the state of the work:

| State of the work | What the agent does |
| --- | --- |
| Not finished, and the change fits the plan | It edits the backlog that you have. |
| Not finished, and the change moves the goal, the scope, or the approach | It asks you: change the plan now, or finish the work first. |
| Finished | It adds a new phase to the same backlog. For a large redo, it asks you to approve a separate revision with its own plan. |

For the rules and the names, see [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md).

## Where the coordinates fit

A plan folder and a work folder have a coordinate in their names, such as `w1-r0`. It says which piece of work they belong to. Designs and PRDs have no coordinate: a design has a date, and the PRD set is always the current one.

See [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md).

## Common questions

### Do I always need a design first?

No. If the code is the source of truth, start with Route 2. If the project has good PRDs and the change is small, start with a plan.

### The project has code and PRDs. Do I decompose it?

Usually not. If the PRDs are still correct enough, change them with Route 3. Decompose only when you can't trust them.

### Does each change write the whole PRD set again?

No. Most work edits only the PRDs that own the changed requirements.

### When do I get a full backlog?

When the route writes a full PRD set, or when you ask for one.

### I only want to correct an earlier plan or backlog. Which route?

Route 4. It doesn't write the PRDs again.

## Related resources

- [Your First Project](getting-started-your-first-project.md)
- [Decomposing an Existing Codebase](skills-decomposing-an-existing-codebase.md)
- [Understanding W/R/P Coordinates](concepts-wave-revision-phase-coordinates.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Installing Make Docs](getting-started-installing-make-docs.md)
