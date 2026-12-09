# P7 correction 1 verification

All invocations use new, nonempty isolated homes. `<repo>`, `<base>`, and `<run>` are portable path placeholders. Source baseline: `b2ee73769c09872166da0509bf7c82ec9f29b7c5`, extracted with `git archive`; only dependencies are shared. The baseline has its own generated CLI/template files.

Before either source tree is tested, from its root:

```sh
node scripts/copy-template-to-cli.mjs
npm run build
```

For each candidate half, set HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, GITHUB_COPILOT_HOME, npm_config_prefix, and TMPDIR to distinct directories beneath `<run>/half<n>`. Assert MAKE_DOCS_HOME is nonempty. From `packages/cli`, run:

```sh
npx vitest run <the files in p7-correction1-half1-files.txt> --testTimeout=60000 --reporter=json --outputFile=<run>/half1.json
npx vitest run <the files in p7-correction1-half2-files.txt> --testTimeout=60000 --reporter=json --outputFile=<run>/half2.json
```

The halves run sequentially with the configured two workers. Explicit shorter test/hook timeout annotations remain in force; the requested CLI timeout does not override them.

Baseline comparison: use new isolated directories for each half. Run the files containing failed cases, in two sequential halves, with `--testNamePattern <regexp-of-the-failed-test-titles> --testTimeout=60000 --reporter=json`. `run-cli.test.ts` and `store-verification.test.ts` were already rerun in full on the built baseline (13 passed, 2 failed); those results are reused. Every candidate full-run failure has an explicit baseline status in the result JSON. A preliminary anchored name filter selected no tests and is excluded from the evidence.

Rechecks, with isolated homes and `--testTimeout=60000 --maxWorkers=1`:

- `tests/w36-typed-checkpoint.test.ts tests/w36-evidence-identity.test.ts tests/registry-work-ops.test.ts`, with TMPDIR deliberately set to the platform's short temporary-path spelling to exercise returned path preservation: 25 passed.
- `tests/mcp.test.ts tests/operation-domains.test.ts tests/registry-contract.test.ts tests/w33-r0-p5-leaf-help.test.ts`: 449 passed after the final mutating-operation inventory pin was added.
- The three timing cases in `backup.test.ts`, `cli.test.ts`, and `skill-adoption-store.test.ts`, selected by test title: 3 passed.

The initial unbuilt first-half run (661 passed, 77 failed) lacked generated package files. Its second half was stopped. That run is excluded from the qualified 71-file counts.

Final checks: CLI `tsc --noEmit`, `make-docs project paths validate`, `git diff --check`, and byte parity of the upstream factory run loop with both installed copies. Project checkpoint uses a new isolated MAKE_DOCS_HOME and records no real Store synchronization.
