---
title: "W38 R0 P5 — Proof and Release"
kind: "plan"
status: "accepted"
coordinate: "W38 R0 P5"
source:
  type: "design"
  path: "docs/designs/2026-12-15-one-command-update.md"
---

# Phase 5: Proof and Release

## Purpose

Prove the final package, walk it as a person, and release it.

## Scope

- All starting points on macOS and Linux, and the main rows on Windows, with the reviewed package file from the local npm server.
- An old MCP server of a 2.1.x version stays open during the update.
- A new step in [RELEASING.md](../../../RELEASING.md): each release does the walk.
- The owner gates OG-2, OG-3, and OG-4.

## The walk

1. Use the final package on the Mini first. Count 1 command and 1 question.
2. Commit and push there. Run `git pull` on the Air and the Studio. Then run the command there and count again.
3. Look for a false "you edited". There must be none.

## Release order

The walk comes before the npm approval. Test public `@latest` right after the publication. Then deprecate 2.2.1 with the `npx` command in the text.

## Done

A67 to A69 pass and the new version is public.
