---
title: "W36 R0 P1 Shared MCP Key Lifecycle"
kind: "history"
status: "complete"
date: "2026-12-09"
client: "T3 Code"
model: "gpt-6.1-sol"
coordinate: "W36 R0 P1"
repo: "make-docs"
summary: "Setup keeps one MCP key per Store and harness, checks the owner in the matcher, adds the update plan state and the manual-entry offer gate, and passed the cross-provider phase review after one correction."
---

# W36 R0 P1 Shared MCP Key Lifecycle

## Changes

Implemented the [P1 backlog](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-shared-mcp-key-lifecycle.md): one key decision (`keep`, `mint`, `rotate`, or `none`) per Store and harness before the adapter plan, an owner check in the MCP connection matcher with a timing-safe comparison, the additive `update` plan state with `keyDecision`, `keyReason`, and `fieldChanges` (keys always `<redacted>`) in setup JSON schema version 2 and in the MCP `setup_plan` and `setup_status` machine rows, the missing-and-unwritable manual-entry offer gate, and the no-CLI harness access rule written upstream in `packages/skills/` and the template, then copied byte for byte. Targeted regression passed 126 with 2 conditional skips, the CLI and MCP transport file passed 17 of 17 including the published 2.1.0 fixtures, and a key-leak scan of the Store, JSON output, and stderr found no key. The independent cross-provider review (Claude Opus 5.5) failed the first build on absolute paths in an evidence file; correction attempt 1 fixed it and four minor findings, and the re-review passed. One minor finding (the parent folder of a writable native file can be read-only) is not a regression and moves to P2. P14 owns the Human Experience Review. No performance check applies.

## Documentation

### Project

| Path | Description |
| --- | --- |
| [P1](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-shared-mcp-key-lifecycle.md) | Completed T1 to T12 and recorded closeout. |
| [Evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p1-shared-mcp-key-lifecycle-and-manual-offer-gate) | Inventory, case results, release notes input, and review outcome. |

### Maintainer

| Path | Description |
| --- | --- |
| [Harness capability matrix](../../system/references/harness-capability-matrix.md) | Key keep and rotate rules. |

### User

None this session.
