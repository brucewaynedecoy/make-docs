---
title: "W38 R0 P6 — Records and Test Computers"
kind: "plan"
status: "accepted"
coordinate: "W38 R0 P6"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
---

# Phase 6: Records and Test Computers

## Purpose

This is the approved phase P0. It comes first. It puts the approved plan into the repository and builds the test computers for the later phases.

## Scope

- The design, this plan, the backlog, and the PRD changes with IDs for requirements and cases.
- The [fleet](../../../scripts/fleet/README.md): a local npm server for the real published packages and a later candidate, install folders with their own npm, Git remotes in a folder, and a builder for each starting state.
- One test that proves each state. It is not part of a normal pull request check.

No product code changes in this phase.

## Done

A66 passes: each state of A1 to A38 is what its name says, the fast checks run with the smoke harness, and the records pass the document checks.
