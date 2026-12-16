---
title: Building and Installing the CLI Locally
path: cli/development
persona: "maintainer"
status: draft
order: 10
tags:
  - build
  - testing
  - smoke-pack
applies-to:
  - cli
related:
  - "cli-maintaining-setup-and-harness-access.md"
  - "cli-mcp-operation-parity-and-permissions.md"
  - ../user/cli-lifecycle-managing-installations.md
  - "maintainer-docs-assets-and-runtime-state-boundaries.md"
  - "maintainer-dogfood-and-maintainer-operations.md"
  - "release-packaging-validation-and-release-reference.md"
  - "../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md"
---

# Building and Installing the CLI Locally

## Overview

This guide is the local development entry point for the `make-docs` CLI. It is intentionally narrow: build the CLI, run the test and router-validation paths that matter during development, and exercise local install flows through built or packed artifacts.

For setup adapters, receipts, and support evidence, use [Maintaining Setup and Harness Access](cli-maintaining-setup-and-harness-access.md). For maintainer-specific dogfood work, use [Dogfood and Maintainer Operations](maintainer-dogfood-and-maintainer-operations.md). For packaging and release procedure, use [Packaging, Validation, and Release Reference](release-packaging-validation-and-release-reference.md). For path-boundary questions around `docs/assets/**` versus `.make-docs/**`, use [Docs Assets and Runtime State Boundaries](maintainer-docs-assets-and-runtime-state-boundaries.md).

This guide covers the current TypeScript npm package, including the CLI and the read-first MCP stdio server exposed through `make-docs mcp`. MCP work must preserve the same installer, manifest, audit, backup, uninstall, dry-run planning, and operation-domain contracts before maintainers document any broader support surface.

## Prerequisites

| Requirement | Notes |
| --- | --- |
| Node.js `>=24.0.0` | Required for workspace install, build, tests, and the Store. |
| npm | Used for workspace scripts and local pack/install checks. |
| repo-root install | Run `npm install` once from the repo root. |

## Local Build Paths

Use the repo root unless a command explicitly says otherwise.

```bash
npm install
npm run build -w packages/cli
```

For fast iteration against source without rebuilding every change:

```bash
npm run dev -w packages/cli -- setup --target "$(mktemp -d)"
```

For built-artifact checks, prefer:

```bash
npm run build -w packages/cli
node packages/cli/dist/index.js --help
```

## Core Validation Commands

Run the smallest command set that matches the change:

| If you changed | Run |
| --- | --- |
| TypeScript logic, planner, installer, wizard, profile rules | `npm test -w packages/cli` |
| template-owned defaults or profile-aware generated assets | `npm run validate:defaults -w packages/cli` |
| instruction routers or copied router content | `bash scripts/check-instruction-routers.sh` |
| packaged install behavior without registry access | `npm run smoke:pack:local` |
| cold package-runner behavior or release-sensitive packaging | `npm run smoke:pack` |

These commands are the local development baseline for L12:

```bash
npm test -w packages/cli
npm run validate:defaults -w packages/cli
bash scripts/check-instruction-routers.sh
npm run smoke:pack:local
```

`npm run smoke:pack:local` proves the local tarball and packed CLI path. It does not prove `npx`, `pnpm dlx`, or `bun x` installation. Use `npm run smoke:pack:runners` for those package runners. Use `npm run smoke:pack` for the complete release gate. Both runner commands require package registry access.

### Keep Tests Out of the Real Store

Run the CLI tests with `npm test -w packages/cli`, or run Vitest from the repo root. The root `vitest.config.ts` loads the CLI config, so both ways run `packages/cli/tests/setup.ts`. That file gives each worker a temporary home, Store, and set of agent tool folders. Child processes inherit them. Don't run the CLI tests with another `--config` that leaves this setup file out. Without it, a test that stops halfway can leave an unfinished installation in your real Store.

When a test builds its own environment for a child process, keep the temporary `HOME` and `USERPROFILE`, also when it removes `MAKE_DOCS_HOME`. `packages/cli/tests/store-isolation.test.ts` proves this with two separate sentinel Stores that must not change.

To review a record that a test may have left in a Store, see [Review unfinished installations](../user/cli-lifecycle-managing-installations.md#review-unfinished-installations). The review only reports.

## Local Install Entry Paths

Use one of these depending on what you need to prove.

### Built CLI from `dist/`

Best for normal local behavior checks:

```bash
npm run build -w packages/cli
TEST_DIR="$(mktemp -d)"
node packages/cli/dist/index.js setup --dry-run --target "$TEST_DIR"
node packages/cli/dist/index.js setup --target "$TEST_DIR"
```

### `npm link`

Best when you want a shell-level `make-docs` command backed by your local build:

```bash
cd packages/cli
npm run build
npm link
make-docs --help
```

Remove the global link when finished:

```bash
npm unlink -g make-docs
```

### Packed tarball

Best when you need the publish-shaped artifact:

```bash
cd packages/cli
npm run prepack
npm pack
```

Then test one real packaged invocation:

```bash
TARBALL="$(ls brucewaynedecoy-make-docs-*.tgz | tail -n 1)"
TEST_DIR="$(mktemp -d)"
npm exec --yes --package "./$TARBALL" -- make-docs setup --target "$TEST_DIR"
```

## When To Leave This Guide

- If you are re-seeding repo-root `docs/` from `packages/docs/template/`, move to [Dogfood and Maintainer Operations](maintainer-dogfood-and-maintainer-operations.md).
- If you are deciding whether a file belongs in `docs/assets/**` or `.make-docs/**`, move to [Docs Assets and Runtime State Boundaries](maintainer-docs-assets-and-runtime-state-boundaries.md).
- If you are planning Rust or MCP work, move to [CLI/MCP Operation Parity and Permissions](cli-mcp-operation-parity-and-permissions.md) before adding bridge commands, read tools, dry-run planners, or write tools.
- If you are validating tarball contents, smoke-pack expectations, release checks, or publish procedure, move to [Packaging, Validation, and Release Reference](release-packaging-validation-and-release-reference.md).

## Related Resources

- [Maintaining Setup and Harness Access](cli-maintaining-setup-and-harness-access.md)
- [Docs Assets and Runtime State Boundaries](maintainer-docs-assets-and-runtime-state-boundaries.md)
- [Dogfood and Maintainer Operations](maintainer-dogfood-and-maintainer-operations.md)
- [CLI/MCP Operation Parity and Permissions](cli-mcp-operation-parity-and-permissions.md)
- [Packaging, Validation, and Release Reference](release-packaging-validation-and-release-reference.md)
