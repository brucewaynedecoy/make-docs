# W36 R0 Implementation Decision Log

Mode: `decision-log`, set by the owner on 2026-12-09 for W36 R0 implementation (P1 to P16), until the Wave closes. The Store-backed MD-5 scope does not exist yet (P12 builds it), so this file holds the log.

The orchestrator settles delegated owner-type choices, logs each pick here, and continues. It still stops for: mandatory stops, merges, significant plan or backlog changes, a version or digest change, publication, and any live repair of the owner's Store, host config, or projects.

Engagement change on 2026-12-09: the orchestrator runs on Claude Opus 5.5, medium effort. Sol and Astra run at medium effort only, never high (owner, 2026-12-09). Everything else in the engagement routing is unchanged. The orchestrator keeps delegates to their listed tasks and stops side investigations.

## Log

| # | Date | Phase | Choice | Picked | Not picked | Reason | Flags |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-09 | All | Start order | Start P1, P3, P5, P6 together in separate worktrees | Run the roots one at a time | They share no code dependency; P3 Stage 3 waits for P1 and is held back. | |
| 2 | 2026-12-09 | P5 | How a release pull request is declared | A `release/v<version>` branch name, checked against the package version | A label or a manual workflow input | The branch name is visible in every PR event without extra permissions, and the guard can name the fix in one line. | |
| 3 | 2026-12-09 | P5 | Which optional guards to build | All three (G1 digest immutability, G2 release intent, G3 no backward `latest`) | Build only the required regression | The design rates all three as cheap and each closes a real release mistake. | |
| 4 | 2026-12-09 | All | How reviewed builder work reaches the branch | The orchestrator copies the reviewed worktree diff into the main checkout and commits it there | Builders commit in their worktrees | The sandbox does not let the orchestrator write inside builder worktrees, and the main checkout is where the Store binding lives. | |
