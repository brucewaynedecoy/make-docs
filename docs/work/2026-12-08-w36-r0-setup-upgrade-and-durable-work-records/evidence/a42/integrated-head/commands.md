# P7 integrated-head refresh verification

Base: `b12d921860c83705b1a2dfbb92494b5e0ad45a1a`. The requested stash, fast-forward merge, and stash application were performed. Conflicts preserve P9 patterns and the shared legacy-evidence writer alongside P7. Conflict index entries were cleared without a commit. The retained diff contains P7 source, tests, twins, and evidence only.

Preparation, with new isolated homes: `npm ci --ignore-scripts --no-audit --no-fund`, `node scripts/copy-template-to-cli.mjs`, then `npm run build`. The baseline is a `git archive` snapshot of the new HEAD, with its own generated template and CLI build; only dependencies are shared.

Every run has new nonempty HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, GITHUB_COPILOT_HOME, npm_config_prefix, and TMPDIR directories. Scratch and pointer files are under the caller's TMPDIR. No real Store or host configuration was used.

From `packages/cli`, execute the files in `half1-files.txt`, then `half2-files.txt`:

```sh
npx vitest run <half-file-list> --testTimeout=60000 --reporter=json --outputFile=<run>/half<n>.json
```

These are the requested 71 files, run once on the refreshed candidate in two sequential halves of 36 and 35, with the configured two workers. No full suite was run. Explicit shorter test annotations still apply; the two timing failures each also fail on this base.

Baseline comparison selects current failed cases plus the previous 53 remaining failed cases, using their test titles with `--testNamePattern <title-regexp> --testTimeout=60000 --reporter=json`, in two halves of the affected files. Three renamed fresh-Store tests are explicitly mapped and checked separately with one worker and the same timeout. The result JSON gives the status on both sides for all 55 comparison cases.

Focused checks before the broad run: P7 writer, identity, P9 patterns, MCP derivation/profiles/discovery, name catalog, operation domains, registry contract/admissions, and leaf help: 631 passed, 5 later-phase catalog failures. Reminder/unknown-write count checks: 3 passed. The combined inventories are 83 operations, 89 ready tools, workflow profile 26, factory profile 20, and 44 write commands. The reminder set has 49 operations.

Final checks use isolated homes: CLI typecheck, project paths validation, project checkpoint, diff check, and upstream/dogfood byte parity. No work claim/report/close or ordinary commit is performed. Project checkpoint with an unconfigured isolated Store can sync nothing and is not real work-store capture.
