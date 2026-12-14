# P8 validation commands

All invocations used nonempty `HOME=<run>/home` and `MAKE_DOCS_HOME=<run>/store`; fixture tests additionally set their own temporary homes. Commands below run from `packages/cli` unless stated otherwise.

- `vitest run tests/w36-evidence-transfer.test.ts tests/w36-typed-checkpoint.test.ts --testTimeout=60000` — 52/52 before PERF-008.
- `vitest run tests/w36-evidence-transfer.test.ts --testTimeout=60000` — final expanded fixture replay, 38/38.
- `vitest run tests/w36-evidence-transfer.test.ts -t PD-13 --testTimeout=60000` — bounded read on CLI and shared MCP.
- `vitest run tests/w36-evidence-transfer.test.ts tests/w36-typed-checkpoint.test.ts tests/w36-schema-ten.test.ts` plus the twelve named operation pin files, `--testTimeout=60000` — 902 passed, 4 failed, 1 skipped. One reminder pin then fixed; its transfer/reminder recheck passed 81/81. Three remaining catalog failures reproduce on the base; the base name-catalog run had 5 failures.
- `W36_PERF_008=1 vitest run tests/w36-evidence-performance.test.ts --testTimeout=60000` — both passes and all 1,080 samples completed, one runner timeout failure at 73.49 seconds. No rerun under this budget.
- From repository root: `npm run build --workspace packages/cli`, `tsc --noEmit -p packages/cli/tsconfig.json`, `node packages/cli/dist/index.js project paths validate`, `git diff --check`.
- From repository root, in isolated homes: `node packages/cli/dist/index.js project checkpoint` — exit 0, no Store configured, nothing synced.

No whole suite, ordinary commit, work lifecycle command, or real Store was used. The base comparison used a temporary git archive of commit 43cb8cad510a23652b1a1cf5c0d17c9eb970b725 with the unchanged lockfile dependencies. No checkout was switched.
