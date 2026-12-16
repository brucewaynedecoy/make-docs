---
title: "W38 R0 P4 — Words and Docs"
kind: "plan"
status: "accepted"
coordinate: "W38 R0 P4"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
---

# Phase 4: Words and Docs

## Purpose

Tell people about the one command in every place where they meet an old version.

## Scope

- `upgrade-required`, the message for an older Store, `project state status`, and bare `make-docs` name `make-docs update`, but only where update fixes that folder. A linked worktree says "merge the updated branch". Other cases keep their own next step.
- The text for a pulled file: "This file has the new text, but this computer's record is older. Run make-docs update."
- Ctrl+C in setup stops setup and says what changed.
- The version check, at most once a day.
- The README files, the user guides, the help, and the draft release notes. The `npx` command comes first.

## Limits

No shipped instruction text changes, so a project that is done on 2.2.1 stays done. If a text must change, stop and tell the owner first.

## Done

A53, A54, A60, A61, A65, and A72 pass.
