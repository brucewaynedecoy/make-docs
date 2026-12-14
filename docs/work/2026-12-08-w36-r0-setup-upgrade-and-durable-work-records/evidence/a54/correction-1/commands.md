# P8 correction attempt 1

Nonempty isolated environment: HOME=<run>/home, MAKE_DOCS_HOME=<run>/store. Tests use their own temporary homes and clean them. No worktree copy.

From packages/cli:
- vitest run tests/w36-evidence-transfer.test.ts tests/w36-typed-checkpoint.test.ts --testTimeout=60000 — 62 passed before characterization.
- W36_PERF_008=1 vitest run tests/w36-evidence-performance.test.ts --testTimeout=600000 — one authorized invocation, two internal passes, one passing test, 56.82 seconds, 1,080 samples.
- vitest run tests/w36-evidence-transfer.test.ts tests/w36-typed-checkpoint.test.ts tests/w36-schema-ten.test.ts tests/mcp-derivation.test.ts tests/mcp-profiles.test.ts tests/mcp-profile-discovery.test.ts tests/mcp.test.ts tests/operation-domains.test.ts tests/p3-operation-surfaces.test.ts tests/registry-contract.test.ts tests/reorganization-verification.test.ts tests/w33-r0-p5-leaf-help.test.ts tests/w35-r0-p2-reminder.test.ts tests/w35-r0-p7-unknown-write-option.test.ts tests/name-catalog.test.ts --testTimeout=60000 --maxWorkers=2 — 927 passed / 3 known base failures / 1 external-fixture skip.

From repository root: npm run build --workspace packages/cli; tsc --noEmit -p packages/cli/tsconfig.json; node packages/cli/dist/index.js project paths validate; git diff --check; isolated node packages/cli/dist/index.js project checkpoint. No full suite, commit, or work claim/report/close.
