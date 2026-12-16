---
title: "W38 R0 P1 — Read-Only Plan"
kind: "plan"
status: "accepted"
coordinate: "W38 R0 P1"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
---

# Phase 1: Read-Only Plan

## Purpose

Show the real plan of a computer and change nothing. The owner can then look at the real lists before any write code runs.

## Scope

- Find the copies of the tool: PATH, nvm versions, both Homebrew folders, `/usr/local`, pnpm, Bun, Volta, fnm, asdf, mise, and the path in each Make Docs agent entry. On Windows: the npm global folder and nvm-windows.
- Read Stores at schema 6, 9, and 10 with a new reader that opens, locks, cleans, and repairs nothing. The Store readers of today write small session rows, and schema 6 has no project names.
- Put each project in one group of the [project table](../../work/2026-12-15-w38-r0-one-command-update/00-index.md#project-rows).
- Carry the hashes of all managed texts that earlier versions shipped.
- Add `update --dry-run` and `update --json`, and the screens for the plan, nothing to do, and a Store that cannot change now.

## Order

1. Write the list of fixed search folders as one input that a test can limit. Nothing else in this phase runs in a fleet before this exists.
2. Build the reader and prove that every byte is equal before and after.
3. Build the copy finder, the project groups, and the screens.
4. Prove that the named way out of a dead lock works.

## Done

A39, A45, A55, A70, and A71 pass. Gate OG-1 is not a part of this phase since 2026-12-15. It stays open for the release ([Owner Gates](00-overview.md#owner-gates)).
