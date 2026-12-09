

## MD-10 Amendment

Date: 2026-12-08. Author: design sub-agent, Claude Opus 5.5, under the root orchestrator. No child agent.

Source: the owner direction and the significant-change record in the [path claim amendment record](../2026-12-08-w36-r0-plan-records/path-claim-amendment-record.md). Design: [Checkout Path Claim Release and Machine Store Scope](../../../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

Edits (no existing task checked, claimed, renumbered, or given a new meaning):

- `00-index.md`: sixteen phases; Track A and Track B bullets; release unit with P16; MD-10 approval row; standing rules 9 and 10; six Human Experience rows; phase map, dependency graph, requirement coverage, case coverage, and handoffs.
- P3: Stages 4 and 5 (T7 to T12, A105 to A108); T6 moved to the new Stage 6 (A109); A16 no longer carries the phase review clause.
- P6: T5 carries the Store-only conversion order (review 2 blocker B1); new T14 and T15 (claim state); new A110.
- P16 (new file): 4 stages, T1 to T12, A111 to A118.
- P14: T18 and A119; T3, T4, T8, T9, T13, T14 extended. P15: dependency on P16; T15 and A120; T2, T3, T5, T10, T11 extended.
- `evidence.md`: P3, P6, P14, P15 planned lines; new P16 section.

Backlog decisions: BD-12 adds P16 (Track B; depends on P6 and P3; P15 depends on P16; P14 ancestors stay P1 to P5). BD-13 keeps T6 and moves it to P3 Stage 6. The second owner implementation approval still gates the root phases P1, P3, P5, and P6, and so every dependent phase, including P16. No new human wait is added to P14 or P15.

Checks after the edits (document checks only; no runtime proof):

| Step | Result |
| --- | --- |
| File counts | 18 files, 16 phases, 67 stages, 206 unchecked tasks, 0 checked, A1 to A120 unique, 50 `MD10-` case rows and 15 `W36-I` rows in plan 08, 62 Human Experience rows in the index and the plan |
| `project checkpoint` (MCP, write allowed) | 6 files imported (`00-index.md`, P3, P6, P14, P15, P16); 0 conflicts; 0 files written; no W36 unit is ready |
| `work status` (MCP) | Authority `store`, schema 9; "Sync check: the files and the store match." |
| `backlog snapshot --work-store` (Store-free read) | W36 record with 16 phases and 206 tasks; no W36 diagnostic |

The 291 Store unit figure is the file count (2 + 16 + 67 + 206). The checkpoint reports imported files, not a unit count, so 291 is not claimed as a Store fact.
