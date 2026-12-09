# P7 final combined-operation pin refresh

Base: `70391dbde158f1803e15f0a09d241b33d4dbc93f`. Per the assignment, stash with untracked files, fast-forward merge the integrated branch, then apply the stash. Resolve both sides and clear conflict index entries without an ordinary commit. P10 requested/observed selection guidance and P7 round checkpoint guidance are both retained upstream, then copied byte for byte into both installed factory references.

Build prerequisites, with new isolated homes: `node scripts/copy-template-to-cli.mjs`, then `npm run build`. CLI typecheck: `npx tsc --noEmit -p packages/cli/tsconfig.json`.

Set HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, GITHUB_COPILOT_HOME, npm_config_prefix, and TMPDIR to new distinct directories under `<run>`. MAKE_DOCS_HOME is asserted nonempty. From `packages/cli`, run once:

```sh
npx vitest run <the fourteen files in test-files.txt> --testTimeout=60000 --reporter=json --outputFile=<run>/results.json
```

No full suite or 71-file rerun was performed for this refresh. The result JSON retains every failed test by name; the five later-phase catalog failures are not counted as passed. All other requested pin and P7 tests passed.

The combined pins include P7, P9, P10, and P16 surfaces: 85 operations, 91 tools, setup 27, workflow 26, factory 20, 45 writes (31 shared parsers and 14 own parsers), and 51 reminder operations. The final reminder table and MCP/P3 inventories include the release operations as well as P7's checkpoint.

Final checks: build, typecheck, path validation, diff check, no unmerged index entries, P7-only local diff, and byte parity. Project checkpoint uses isolated homes and reports no Store/synced nothing. No ordinary commit or work claim/report/close is run. No real Store or host configuration is touched.
