# P12 correction attempt 1

One in-place targeted test run; no worktree copy or large fixture was created. The decision file and eleven pin files ran once with fresh nonempty HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, XDG_CONFIG_HOME, NPM_CONFIG_PREFIX and GITHUB_COPILOT_CONFIG_DIR. The outer temporary home was deleted after the run. All decision databases were isolated fixtures.

```sh
vitest run tests/w36-decisions.test.ts tests/mcp-derivation.test.ts tests/mcp-profiles.test.ts tests/mcp-profile-discovery.test.ts tests/mcp.test.ts tests/operation-domains.test.ts tests/p3-operation-surfaces.test.ts tests/registry-contract.test.ts tests/reorganization-verification.test.ts tests/w33-r0-p5-leaf-help.test.ts tests/w35-r0-p2-reminder.test.ts tests/w35-r0-p7-unknown-write-option.test.ts --testTimeout=60000
```

Result: 861 passed, zero failed, zero skipped, twelve files. The decision file contains 26 passing tests. The known name-catalog failures were outside this requested eleven-file pin run; their earlier base comparison is unchanged historical evidence, not a new run. Build and typecheck pass. Diff, byte parity, path validation and the isolated project checkpoint are recorded alongside this file. No commit, work claim/report/close, schema change, version change or release digest change was made. Twenty-two superseded temporary folders, including the old base extraction, were deleted. The completed A10 fixture was retained without alteration.
