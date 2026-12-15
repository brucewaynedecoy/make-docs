---
title: "W38 R0 P3 — Projects"
kind: "plan"
status: "accepted"
coordinate: "W38 R0 P3"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
---

# Phase 3: Projects

## Purpose

Update each safe project, and keep every other project as it is.

## Scope

- Move the apply part of setup out of `packages/cli/src/cli.ts` into one shared function. First move it with no change in behavior and run all setup tests. Then use it in `update`.
- Check each project again right before its write.
- The failure of one project does not stop the others. A lost Store stops everything after it.
- The two named groups: files that are already new, and older text.
- The end screen, the commit command, and the text for an agent.

## Done

A1 to A38, A49 to A51, A56, A57, A62, and A64 pass. Each one has a second run that asks 0 questions and changes 0 bytes.
