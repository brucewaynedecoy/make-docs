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
| 5 | 2026-12-09 | P3 | Should the foreign path claim gate refuse `project list` | No: add `project.register.list` to the diagnostic set | Refuse every operation except check, clean, and the three diagnostics | `project list` is how a person finds the claim holder; refusing it blocks the recovery path. Narrow change, easy to reverse. | |
| 6 | 2026-12-09 | P3 | Who runs MD10-D10 at EB8 (agent runs with and without the CLI) | The orchestrator runs it as a separate agent-run test after the P3 fixes | Defer it to P14 | No platform limit blocks it; keeping it in P3 avoids moving a case between phases. | |
| 7 | 2026-12-09 | P6 | Subject key for a schema 9 evidence row whose target has no recoverable W/R/P coordinate and no `work_units` row (design gap found in P6 review) | Resolve in order: the `work_units` row (its coordinate, else its store ID); then the existing `coordinateForPath`; else a stable fallback key `legacy-target:<sha256 of the project-relative target path>`. The migration never refuses for this reason. | (a) Refuse the migration (the first build): locks the person out, because the new CLI will not open a schema 9 Store. (b) Key by the old row ID: splits one target's evidence into many subjects. | Schema 9 accepted these rows, the design says every row becomes one event, and a digest keeps paths out of keys while staying stable and unique per target. Background: P6 review finding 1. | |
| 8 | 2026-12-09 | P1, P2 | Where to fix the minor P1 re-review finding (writable native file in a read-only parent folder gets no manual offer) | Move it to P2, which owns the native Codex writer | Fix it in P1 now | It is not a regression (2.1.0 behaves the same), P2 rewrites that write path, and the orchestrator writes no code. | |
| 9 | 2026-12-09 | All | 7 `name-catalog.test.ts` failures on the branch | Leave them; each later W36 phase that adds a named operation must make its name pass, and P14/P15 must show the file green | Patch the test or the PRDs now | They come from the approved PRD text naming operations that W36 builds later; changing either would hide real coverage. | |
