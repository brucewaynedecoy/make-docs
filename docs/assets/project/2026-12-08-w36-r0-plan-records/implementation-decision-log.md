# W36 R0 Implementation Decision Log

Mode: `decision-log`, set by the owner on 2026-12-09 for W36 R0 implementation (P1 to P16), until the Wave closes. The Store-backed MD-5 scope does not exist yet (P12 builds it), so this file holds the log.

The orchestrator settles delegated owner-type choices, logs each pick here, and continues. It still stops for: mandatory stops, merges, significant plan or backlog changes, a version or digest change, publication, and any live repair of the owner's Store, host config, or projects.

Engagement change on 2026-12-09: the orchestrator runs on Claude Opus 5.5, medium effort. Sol and Astra run at medium effort only, never high (owner, 2026-12-09). Everything else in the engagement routing is unchanged. The orchestrator keeps delegates to their listed tasks and stops side investigations.

## Log

| # | Date | Phase | Choice | Picked | Not picked | Reason | Flags |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-09 | All | Start order | Start P1, P3, P5, P6 together in separate worktrees | Run the roots one at a time | They share no code dependency; P3 Stage 3 waits for P1 and is held back. | |
