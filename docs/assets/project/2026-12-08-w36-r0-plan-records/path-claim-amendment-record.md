---
title: "W36 Path Claim Amendment Record"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# W36 Path Claim Amendment Record

This record keeps why and how the W36 R0 plan, PRDs, and backlog were amended in place for MD-10, path claim release and machine Store scope. It is non-authoritative project material. The [MD-10 design](../../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md) owns the decisions; the [W36 plan](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md), the PRDs, and the [W36 backlog](../../../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-index.md) own the current contract and work.

Author: design sub-agent, Claude Opus 5.5, under the root orchestrator. No child agent. Date: 2026-12-08. Branch `fix/upgrade-codex-factory-compatibility`, base `4aabf926`.

## Owner Direction and Significant-Change Record

The owner's direction, quoted exactly from the latest handoff:

> "Please check whether your W36 plan covers this case. If not, add it. Do not act on brucewaynedecoy/waypoint unless I ask. This is evidence for your planning."

- The W36 plan did not cover the case. This amendment adds a product capability (path claim release) that the plan did not name. Under the [Wave model](../../../../.make-docs/system/references/wave-model.md#owner-gates) significant-deviation test, that is a significant change to an unfinished Wave. The owner's direction above is the pivot choice: amend W36 R0 in place. The plan and backlog are not yet committed, so no revision Wave and no `## Change History` entry is needed. No repeat approval of documentation scope is asked.
- Adding P16 and restructuring P3 inside the amended scope is routine (BD-12, BD-13). The agent decides it.
- The second implementation approval is still unfulfilled. It covers P1 to P16. Its gate on the root phases P1, P3, P5, and P6 propagates to every dependent phase, including P16. No new human wait is added to P14 or P15.
- No access to the reported projects (either one), their moved backup, their subprojects, or project-specific Store records occurred. No command, Store read, UI, or board action touched them.

## Lifecycle Position

The W36 PRD set had passed review 3 and the backlog was written. New owner-reported evidence showed a product gap with no supported recovery. This amendment revisits design, then plan, then PRDs, then backlog for one bounded item, under the lifecycle straddle rule. MD-1/2 to MD-8 contracts and cases are not reopened.

## Inputs

| Input | SHA-1 | Use |
| --- | --- | --- |
| `<temp-dir>/w36-claim-release-design-r2-<id>/draft.md` | `5a372189c85a2f8246c9e672fb15444aafdff710` | Accepted revision 2 text |
| `<temp-dir>/w36-claim-release-design-r2-<id>/finding-resolution.md` | `eecfd0b85ad2b0235bc0d52a417ee8d57a5234bf` | F1 to F6 resolution map |
| `<temp-dir>/w36-claim-release-design-r2-<id>/decision-map.md` | `73dd61d3aebbb858b7282d512bbcac88a4e15e2f` | Decision options and picks |
| `<temp-dir>/w36-claim-release-design-r2-<id>/source-evidence.md` | `699e4e5e1e54421aff2e9ad80f52e95e9ed49c74` | Source facts and reader inventory |
| `<temp-dir>/w36-claim-review1-sol-<id>/review.md` | `c1fb576771f8b9e11dadf69ecf16c2d7b113d988` | Review 1 (F1 to F6) |
| `<temp-dir>/w36-claim-review2-sol-<id>/review.md` | `a698153e877a1785a75510907b8565afbb93f0ff` | Review 2 (one blocker, B1; integration checklist) |

## Reported Facts (redacted, generic)

R1 to R5 are reported by the owner and not reproduced. Two projects A and B have different project IDs and the same Git remote. A's folder was moved aside; B was cloned at the same path P. The local Store still binds P to A. Status names no action; previews block with no candidates; Store clean does not help; Store check from the home folder refuses. Hypotheses H1 and H2 are in the design and stay hypotheses.

## Source Evidence Summary

Source facts at base `4aabf926` (S): `root_path` is `NOT NULL UNIQUE`; several readers pass it to path code; status reads a Store without `context.storeRoot` and returns early on legacy and tool operation branches; the harness policy maps ownership refusals to "run status"; the registry loses the explicit target flag; MCP authority comes from the target folder's config; launch classification decides `direct-cli` versus `native-rule`; setup runs checkout discovery before the conversion call, and the checkpoint-9 migration records quiescence through `bindCheckout`. The design lists the file and line of each.

Reader inventory: 30 readers of `installation_checkouts` from one finite scan. Each has a schema 10 rule (bound rows only, released display, or unchanged). Correction from review 2: the name refusal reader (`findOtherProjectWithName`) also feeds `checkoutPaths` into `storedRootMatches`, so it is a path reader, not display-only. P16 T1 repeats the inventory at the branch head and adds a source test. The scan is finite, not certified complete.

## Review Integration Map

| Finding | Disposition | Where integrated |
| --- | --- | --- |
| F1 representation and old clients | Resolved: explicit schema 10 state, nullable active path, retained release history; no fake path sentinel | Design K.1; PRD 38 R-DB-8, R-MIN-2, R-CHECKOUT-18, R-CHECKOUT-19, R-MAINT-9; plan 03; backlog P6 T14, T15 |
| F2 exact-claim authority | Resolved: apply only on an admitted direct-cli launch; MCP and native-rule denied with the CLI command | Design K.2; PRD 25 R-MOVE-ACCESS-7 |
| F3 machine scope | Resolved: Store scope, explicit containment target, and authorization context kept apart | Design Part S; PRD 38 R-STORE-4, R-STORE-8; PRD 25 R-ACCESS-20; PRD 39 R-STORE-CMD-6 |
| F4 reclaim and retry | Resolved: typed released source, generation compare-and-swap, historical replay reported apart | Design K.5 to K.8; PRD 38 R-CHECKOUT-2, R-CHECKOUT-18, R-CHECKOUT-20 |
| F5 schema-aware recovery | Resolved; review 2 blocker B1 fixed in this integration (below) | Design D.4, K.9; PRD 38 R-DB-8; PRD 07 R-SETUP-CLI-39; backlog P6 T5, A110; P16 T9, A117 |
| F6 PRD and backlog integration | Resolved: free IDs, surgical replacements, actual backlog edits, counts | This record; plan, PRDs, backlog |

### Sole blocker fix (review 2 B1, F5 normal path)

The accepted revision 2 left the setup conversion order to "prove or fix later" in P16 T9. Integration replaced that with an explicit contract. Setup's schema 9 to 10 conversion is a Store-only prerequisite: select and admit the Store; review and run its Store-only migration under the existing bootstrap and exclusive coordination; commit its Store-scoped journal row, receipt, and version; only then evaluate the target's checkout identity and project state. The conversion binds neither project, updates no register row, writes no project quiescence or project receipt record, and changes no project file. It needs no project config ownership at the target and no project receipt as a precondition. It does not depend on releasing the claim first. After conversion the foreign claim is unchanged, and setup names the release preview when it is admissible. The existing Store access, backup, schema, write guard, and transaction guards stay. No workaround, bypass, or recovery cleanup is added. This removes the self-blocking cycle.

Placement: PRD 38 R-DB-8 (the conversion sentence, under the existing R-DB-5 prerequisite), PRD 07 R-SETUP-CLI-39, plan 03 Migration Procedure, backlog P6 T5 and A110 (owner of the order), P16 T9 and A117 (end-to-end run of MD10-K16; W36-I14 in P15). No new task was added for it.

### Bounded review notes applied

1. Reader map: row 12 corrected above; R-CHECKOUT-19 says display strings never feed path comparison.
2. Retry table: K.6 row 1 is the normal state of a bound checkout with no receipt; row 8 is limited to inconsistent committed release state. K.5 keeps the ordinary R-DB-8 `request-id-conflict` refusal for a reused review digest with a changed checkout ID.
3. Authority wording: an admitted direct-cli launch, including headless execution where existing authority covers it; a TTY proves nothing; no caller identity stripping; no new native maintenance route (`setup` stays out of command-rule generation; MD10-S7 expects the existing outcome).
4. Field precision: R-MIN-2 splits the nullable active path and key from retained verification facts, and names the NULL-key backfill as the one exception to migration equality.
5. Conditional claims: preview reports saved reclaim prerequisites, not a guarantee. MD10-K17 forbids access derived from a released row, not an explicit target whose path equals a former root. Published 2.1.0 and 2.1.1 behavior stays required package evidence.

## Decision Log

The design's decision log (DO-1 to DO-11) holds the product decisions. Backlog decisions:

- BD-12: add P16 (Track B; depends on P6 and P3; P15 depends on P16). Routine inside the amended scope.
- BD-13: P3 keeps T6 and moves it to a new final Stage 6; new tasks are T7 to T12. No task ID changes meaning.

## Deferred and Out of Scope

- MD-9 recovery coordination cleanup, rollback, and session equality stay deferred, unresolved, and outside W36. The Store-only conversion and the release contract do not implement any of that mechanism. PRD 38 R-DB-3 stays the session baseline.
- No live release, migration, or repair of any real Store or project is authorized.
- No board item was created. The Rex guide at this time shows no board command, so this record is the durable tracking entry. `MD-10` stays a plan-local label.

## Case Map

50 design cases (MD10-D1 to D11, S1 to S13, K1 to K26) and 2 plan integration cases (W36-I14, W36-I15), as in [plan 08](../../../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md#md-10-d1-to-d11-s1-to-s13-k1-to-k26). No case was added during integration. Totals: 303 design and 15 integration, 318 mapped. No case has run.
