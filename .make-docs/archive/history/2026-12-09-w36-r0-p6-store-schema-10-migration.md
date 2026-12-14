---
title: "W36 R0 P6 schema 10 migration and event core"
kind: "history"
status: "complete"
date: "2026-12-09"
client: "T3 Code"
model: "gpt-6.1-sol"
coordinate: "W36 R0 P6"
---

# W36 R0 P6 schema 10 migration and event core

## Changes

Implemented [P6](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/06-store-schema-10-migration.md) through its builder-owned tasks: shared digest fixtures, the complete one-step schema 10 inventory, verified migration backup and rollback, baseline evidence and legacy correction subjects, checkout claim state, receipt-first composite writes, immutable events, findings and current projections, compat evidence writes, and Store-only setup conversion before target identity admission. Catalog, compatibility tables, rollback markers and scoped deletion include the new records; whole-Store backups include them automatically. No package version, release digest, commit, work claim/report/close operation or real Store access occurred.

The published 2.1.1 package created the isolated schema 9 fixture; its tarball SHA-256 and reproduction are in the evidence report. All 76 distinct targeted tests pass in their final relevant runs; the strengthened migration/backup rerun passes 13/13, the CLI typecheck passes, and diff check passes. Automated evidence covers the owned EB1 cases only. Performance remains P8 and Human Experience Review remains P15. The planned schema 10 minimum reader is 2.2.0, recorded in the journal and release input. Existing phase baselines receive promoted aliases when the Store already holds their phase IDs; events keep their first-write keys.

The independent cross-provider review (Claude Opus 5.5) took four rounds and three corrections, all inside the attempt limit: the migration first refused unresolvable legacy coordinates, then subject keys could change over time; decisions #7 and #10 settled the key order (existing key, `work_units` row, `coordinateForPath`, then a `legacy-target:` digest), chosen inside the write transaction. Review 4 passed with no findings and 89 of 89 tests on the published 2.1.1 fixture. P6 cannot ship without P7 to P13 and P16. Isolated project checkpoint reports no configured Store and synced nothing; no real work-store synchronization is claimed.

### Correction attempt 1

Fixed the six findings from the failed independent review: the shared subject resolver follows decision log #7 and never refuses unconventional phase names; subject history stays out of the default projection; repoRoot compatibility is preserved; minimum-reader text comes from the newest readable journal; setup and preparation retain the conversion report; and proof now includes exact commands, environment values and output. MD4-T7 covers multiple phases and aliases, and the inventory test checks its indexes.

The five P6-related files ran once with 79 passes and 3 failures. The three corrected cases passed a targeted recheck (the other 16 cases in that file were skipped). CLI typecheck and diff check passed. The initial failure output is preserved beside the recheck; no single all-green full-set run is claimed. No commit or real Store access occurred. T13 remains unchecked for orchestrator review and closure.

## Documentation

### Project

| Path | Description |
| --- | --- |
| [PRD 52](../../../docs/prd/52-work-store-and-work-queue.md) | Link-only digest clarifications for R-WORK-EVIDENCE-2 and R-WORK-EVIDENCE-4. |
| [PRD 38](../../../docs/prd/38-global-store-and-project-state.md) | Link-only digest clarification for R-XFER-10. Existing R-MIN rows already govern the new schema. |
| [P6](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/06-store-schema-10-migration.md) | Finished builder tasks and closeout notes; independent review remains unchecked. |
| [P6 evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p6-store-schema-10-migration-and-evidence-event-core) | Published-package fixture identity, case results, picks and evidence limits. |
| [Release input](../../../docs/assets/project/2026-12-09-w36-r0-p6-schema-ten-release-input.md) | Minimum reader version and release-unit boundary. |

### Maintainer

None this session.

### User

None this session.
