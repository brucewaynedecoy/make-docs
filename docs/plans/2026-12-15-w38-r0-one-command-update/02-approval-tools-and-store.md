---
title: "W38 R0 P2 — Approval, Tools, and Store"
kind: "plan"
status: "accepted"
coordinate: "W38 R0 P2"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
---

# Phase 2: Approval, Tools, and Store

## Purpose

Ask the one question, update every copy, and change the Store.

## Scope

- The question, with every refusal for a run that is not a person in a terminal.
- The handover to a newer version before the question.
- Each npm copy with its own npm, its own folder, and the exact version. The check runs that copy.
- pnpm and Bun through the existing delegation, where the exact version works.
- Tool records with no schema change. The intent is saved before npm starts and the result after it, also on a schema 9 Store. An older Store or no Store gets no record, and the real version of the copy decides.
- The Store change, with the verified backup of today.
- The rule for an unfinished setup in one project. It also applies before the tool update, because that step refuses today.

## Stops to test

After each copy, after npm finished but before its result was saved (also on schema 9), after the intent was saved but before npm changed a file, and after the Store change. After a stopped tool update, compare the saved target, the manager, and the real version first. Never repeat an npm run with an unknown result.

## Done

A40 to A44, A46 to A48, A52, A58, A59, and A63 pass.
