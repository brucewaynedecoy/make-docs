---
title: Installing and Managing Skills
kind: guide
path: skills
persona: user
status: draft
order: 10
tags:
  - skills
  - cli
  - agents
applies-to:
  - cli
  - skills
related:
  - "skills-decomposing-an-existing-codebase.md"
  - "cli-lifecycle-managing-installations.md"
  - "workflows-running-the-factory.md"
  - "workflows-recording-evidence-and-checking-results.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
---

# Installing and Managing Skills

## Overview

A Skill is a set of instructions that teaches your agent one kind of task. Make Docs has nine Skills. This guide tells you what each one does, when to use it, and how to install, change, and remove Skills.

Skills are optional. Make Docs installs no Skill until you select it.

## Before you begin

You need:

- Make Docs installed, and `make-docs setup` done in the project. See [Installing Make Docs](getting-started-installing-make-docs.md).
- Claude Code, Codex, or GitHub Copilot CLI. Make Docs writes Skill files for these agent tools.

## The nine Skills

| Skill | What it does | Use it when |
| --- | --- | --- |
| `decompose-codebase` | Reads a codebase and writes a plan, a full PRD set, and a backlog to build the product again. | You have code, and the documents are missing or old. See [Decomposing an Existing Codebase](skills-decomposing-an-existing-codebase.md). |
| `backlog-review` | Reads all work records and reports what matters now, what needs your attention, and a good order. It changes no record. | You want one clear picture of the backlog. See [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md). |
| `factory-setup` | Finds your agent tools, asks you a few questions, proves that the tools work, and saves a factory workflow. | You want agents to do backlog work for you, and you have no workflow yet. See [Running the Factory](workflows-running-the-factory.md). |
| `factory` | Runs a saved workflow: one agent builds, a different agent reviews, defects go back, and you accept the result. | A workflow is ready, and approved work waits in the backlog. |
| `preflight` | Reviews one phase before work starts, and helps you make the choices that the phase needs from you. It does none of the work. | A phase is next, and you want no open questions when the work starts. |
| `naive-uat` | Runs a user test: a fresh tester gets only a goal, and a facilitator records what happens. | You want to know if a new user can reach a goal with no help. See [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md). |
| `human-experience` | Reviews a result for the person who uses it: is it clear, and can the person finish the task? | A message, a page, or a document must be easy to use. |
| `cleanup-docs` | Finds and fixes Markdown style problems in `docs/`, such as broken line wraps and missing blank lines. | Your documents look uneven, or a style check reports findings. |
| `archive-docs` | Moves old documents to the archive, marks a document as deprecated, finds stale documents, or reports what an archive would change. | Finished or old documents fill the working folders. |

Four Skills start only when you name them: `preflight`, `factory`, `factory-setup`, and `human-experience`. To install one of them doesn't start it.

### How to ask for a Skill

Name the Skill in your request. For example:

> Use the backlog-review skill. What do I work on next?

> Use the preflight skill on W1 R0 P2.

> Use the archive-docs skill. Show me what an archive of the finished plans changes. Don't move anything yet.

> Use the cleanup-docs skill to check the documents in docs/designs.

## Install Skills

1. Run this command in the project folder:

   ```bash
   make-docs setup skills
   ```

2. Select the Skills that you want. The list shows each Skill and the agent tools that can use it.

3. Read the plan, and approve it.

4. Start your agent tool again. It then finds the new Skills.

To see the plan and write nothing, add `--dry-run`:

```bash
make-docs setup skills --dry-run
```

### Select Skills with no questions

Use `--selected-skills` with `--yes`. The list that you give replaces the selected set.

```bash
# One Skill
make-docs setup skills --yes --selected-skills decompose-codebase

# Two Skills
make-docs setup skills --yes --selected-skills factory-setup,factory

# All nine
make-docs setup skills --yes --selected-skills all

# No Skill
make-docs setup skills --yes --selected-skills none
```

## Where the Skill files go

| Scope | Agent tools | Folder |
| --- | --- | --- |
| Project | Claude Code only | `.claude/skills/<name>/` in the project |
| Project | Codex or GitHub Copilot CLI | `.agents/skills/<name>/` in the project |
| Project | Claude Code and one of the others | `.agents/skills/<name>/` in the project. Claude Code gets a link or a copy in `.claude/skills/<name>`. |
| Global | Any | `.agents/skills/<name>/` in your home folder. Each selected agent tool gets a link or a copy in its own Skill folder. |

### Choose project or global scope

- **Project** scope puts the Skills in the project. Teammates get them with the repository. This is the usual scope.
- **Global** scope puts the Skills in your home folder. Each project on this computer can use them.

```bash
make-docs setup skills --yes --skill-scope project
make-docs setup skills --yes --skill-scope global
```

Preview with `--dry-run` before you change the scope.

### Leave an agent tool out

Add a flag for each agent tool that gets no Skills: `--no-codex`, `--no-claude-code`, or `--no-github-copilot`.

```bash
# Claude Code only
make-docs setup skills --yes --no-codex --no-github-copilot

# No Skills for Claude Code
make-docs setup skills --yes --no-claude-code
```

## Remove Skills

To remove one Skill, select the set again without it. To remove all Skills that Make Docs installed:

```bash
make-docs setup skills --remove --dry-run
make-docs setup skills --remove
```

This removes only Skill files. The other project files stay.

## Take over a copy that already exists

Sometimes a folder already holds a copy of a Make Docs Skill that Make Docs didn't install. Make Docs doesn't change that copy until you review it.

1. Preview the change. Name the Skill in both options:

   ```bash
   make-docs setup skills --target . --selected-skills preflight --adopt-existing preflight --dry-run
   ```

2. Read the plan: the file changes, the backups, and each blocker. Copy the review digest.

3. Apply the plan with the same options and the digest:

   ```bash
   make-docs setup skills --target . --selected-skills preflight --adopt-existing preflight --review <review-digest> --yes
   ```

Make Docs backs up each file that it replaces. It stops when it finds files that it doesn't know, unsafe links, or a different owner. Don't delete files to force the change. Move or fix what the plan names, and preview again.

## Use your own Skill list

To install from your own list of Skills, give its file with `--skill-manifest`. With this option, `all` means all Skills in your file.

```bash
make-docs setup skills --yes --skill-manifest ./skills.manifest.json --selected-skills all
```

## If it fails

| What you see | Meaning | What to do |
| --- | --- | --- |
| The agent doesn't know the Skill | The Skill is not selected, or the agent tool did not start again. | Run `make-docs setup skills --dry-run` and read `Selected skills`. Then start the agent tool again. |
| A Skill that you expected is not installed | Make Docs installs only the Skills that you select. | Run `make-docs setup skills` and select it. |
| The Skill is not in the project folder | The scope is global, so the files are in your home folder. | Nothing. To move them, run `make-docs setup skills --yes --skill-scope project`. |
| "Changed files kept for your review:" | You changed a Skill file. Make Docs kept your file. | Read the file. Then delete it or keep it. |
| "Conflicts were staged for manual review:" | You changed a Skill file, and Make Docs has new text for it. | Compare the two files and keep the text that you want. |
| The review digest doesn't match | Something changed after the preview. Nothing was applied. | Run the `--dry-run` command again and use the new digest. |
| A Store error stops the command | Make Docs can't record the change, so it writes no Skill file. | Run `make-docs project state status` and do its `Next:` step. |

To change the other parts of an install, use `make-docs setup` or `make-docs setup reconfigure`. See [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md).

## Related resources

- [Decomposing an Existing Codebase](skills-decomposing-an-existing-codebase.md)
- [Running the Factory](workflows-running-the-factory.md)
- [Recording Evidence and Checking Results](workflows-recording-evidence-and-checking-results.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Managing Installations with the Make Docs CLI](cli-lifecycle-managing-installations.md)
