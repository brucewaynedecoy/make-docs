---
title: Choosing Check-In or Decision Log
kind: guide
path: workflows
persona: user
status: draft
order: 50
tags:
  - decisions
  - check-in
  - decision-log
  - scopes
applies-to:
  - cli
  - work
related:
  - "cli-reference-lifecycle-and-decisions.md"
  - "workflows-managing-work-and-reviewing-backlogs.md"
  - "workflows-running-the-factory.md"
---

# Choosing Check-In or Decision Log

## Overview

Use this guide to choose how often your agent asks you questions while it works. It needs Make Docs 2.2.0 or later.

There are two modes:

| Mode | What the agent does | Good for you when |
| --- | --- | --- |
| `check-in` | It asks you about each choice that is yours, when the choice comes up. | You are near, or the work is new and you want to steer it. |
| `decision-log` | It makes the kinds of choices that you gave to it, writes each one in a log with its reason, and continues. You read the log later. | You want to step away, and the choices are easy to change later. |

`check-in` is the usual mode. An agent uses `decision-log` only after you ask for it.

## What a mode can't change

A mode changes only how often the agent asks. It gives no new permission.

- A stop that your project marks as mandatory comes to you in both modes.
- The agent decides only the kinds of choices that you named. For any other choice of yours, it asks.
- An action that needs your approval, such as a merge, still needs it.

## Start decision-log mode

1. Tell your agent in plain words. Name three things: the work, the kinds of choices, and the end.

   > For phase W1 R0 P2, decide the design choices and log them. Still stop for security. This ends when the phase closes.

2. The agent records a decision scope. A scope is a record of the permission that you gave: which choices, for which work, until when. The agent then repeats it to you in one line:

   ```text
   decision-log for Release notes until the target closes. I settle design. I still stop for security, mandatory stops.
   ```

3. The agent starts work. It doesn't ask you to confirm again.

Give the scope an end that Make Docs can check, such as "when the phase closes" or a time. To go back to `check-in`, say so at any time. To take the permission back at once, say "revoke the scope".

## Read the scopes and the log

To see the active scopes of the project, with the mode and the kinds of choices of each one:

```bash
make-docs decision scope show --active
```

To see which scopes apply to one unit, and which one governs it:

```bash
make-docs decision scope show --for "W1 R0 P2"
```

To read the log of one scope, use the scope ID from the output above. It starts with `ds-`.

```bash
make-docs decision log list <scope>
```

Each entry has a number, such as `DL-2`. It shows the subject, the pick, the option that was not picked, and the reason. The list holds the latest 50 entries. For older entries, add `--before <number>` with the smallest entry number shown.

When a new session starts, the agent runs `make-docs project checkpoint`. If a scope is active, the last line of the result names it, so the new session continues with the same permission.

## Overrule a logged choice

You can replace any logged choice with yours.

1. Choose the effect on work that is already done. You must choose before the agent saves the overrule. "Future only" changes the pick from now on. "Rework needed" also names the units and the documents that must change, and the agent proposes the repair. Make Docs rolls nothing back on its own.

2. Tell your agent the entry, your choice, and the effect:

   > Overrule DL-2. Use one long list, because the release is small. Apply it to future work only.

3. The agent records the overrule as a new entry and confirms it:

   ```text
   DL-3 saved. One long list (future-only).
   ```

The old entry stays in the log, without a change. The [end report](#read-the-end-report) adds `Superseded by DL-3.` to the old entry.

## Read the end report

When the scope ends, the agent gives you a report. It starts with what needs your decision. Then it lists each choice that is done and that you can reverse:

```text
Scope ended.
Release notes
Needs your decision
Check for pending stops outside this log.
Done, reversible
DL-2 — Layout of the release notes · Pick: Group by feature · Background: The notes can be one list or grouped · Option not picked: One long list · Reason: Easier to scan · Superseded by DL-3.
DL-3 — Layout of the release notes · Pick: One long list · Background: The release is small · Option not picked: Group by feature · Reason: The release is small. · Effect: future-only · Reverse with an overrule of DL-3.
```

You can also end a scope yourself:

```bash
make-docs decision scope end <scope> --expected-version 1 --reason "The owner ended it." --request-id end-1
```

`--expected-version` is the `"version"` value that `make-docs decision scope show` prints. A scope that ended never opens again. Start a new one.

## If it fails

| What you see | Meaning | What to do |
| --- | --- | --- |
| `scope-changed` | The scope changed after you read it. | Run `make-docs decision scope show`, check what the scope allows now, and use the new version. |
| `not-delegated` | The agent tried to log a kind of choice that you did not give to it, or a stop applies. Nothing was saved. | Answer the question that the agent asks, or add that kind of choice to the scope. |
| `scope-exists` | An active scope already covers the same work. | Ask the agent to change that scope. |
| `scope-ended` or `scope-revoked` | The scope is closed. | Start a new scope. |
| `scope-end-missing` | The new scope has no end that Make Docs can check. | Name an end, such as a time. |
| The agent says that it could not read the scope state | The Store isn't usable on this computer. | The agent uses `check-in`. To fix the Store, run `make-docs project state status`. |

With no usable Store, your words in the chat still apply. The agent puts the full log in its end report, and tells you that it could not save the log.

## Related resources

- [Lifecycle and Decisions Reference](cli-reference-lifecycle-and-decisions.md)
- [Managing Work and Reviewing Backlogs](workflows-managing-work-and-reviewing-backlogs.md)
- [Running the Factory](workflows-running-the-factory.md)
