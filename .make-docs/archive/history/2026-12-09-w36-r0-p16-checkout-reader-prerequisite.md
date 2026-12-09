---
title: "P16 released checkout readers and schema prerequisite"
kind: "history"
status: "partial"
date: "2026-12-09"
client: "T3 Code"
model: "gpt-6.1-sol"
coordinate: "W36 R0 P16"
---

# P16 released checkout readers and schema prerequisite

## Changes

Repeated the SQL reader inventory, added an accessor source guard, filtered physical-path readers to bound rows, separated released display labels from name comparisons, marked released checkout list entries, and strengthened release-state consistency checks. The implementation and evidence remain partial; [P16](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/16-checkout-path-claim-release.md) is not closed.

An isolated first release test found that P6's schema declares a non-null evidence digest while the approved design permits release without saved evidence. The unverified operation draft was removed. [P6 T16](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/06-store-schema-10-migration.md#change-history) records the required schema-owner correction; no schema workaround was made. Release/reclaim and their twin update wait for that repair. Existing shipped guidance remains accurate for the unsupported operation.

See the [P16 evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p16-checkout-path-claim-release-and-reclaim) for tests, baseline comparison and pending package/platform/agent boundaries. Isolated checkpoint reports files authority and syncs nothing. No real Store, host configuration, version, release digest, work claim/report/close operation or commit was changed. Automated testing remains required; performance, guided progress review and unassisted goal testing remain not-needed-now. Human Experience Review remains P15.


## Documentation

### Project

| Path | Description |
| --- | --- |
| [P16](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/16-checkout-path-claim-release.md) | Reader inventory completion and partial closeout notes. |
| [P6](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/06-store-schema-10-migration.md) | T16 records the nullable evidence schema prerequisite. |
| [Index](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-index.md) | Change history records the prerequisite returned to P6. |
| [Evidence](../../../docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p16-checkout-path-claim-release-and-reclaim) | Focused proof, regression comparison and unrun boundaries. |

### Maintainer

None this session.

### User

None this session.
