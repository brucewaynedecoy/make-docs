# P12 passing-review integrated-head check

Integrated base: `0aefa32663d92b53f98a8e4d4f5bbd6eef81d4b4`. The requested `git stash -u`, `git merge --ff-only fix/upgrade-codex-factory-compatibility`, and `git stash pop` sequence fast-forwarded this checkout without conflicts. No worktree or fixture copy was made. The CLI diff adds only the decision group; P4 implementation, routers, lifecycle guidance and evidence remain in HEAD. Count/help/registry/profile pins retain all integrated phases and P12.

The test files below ran exactly once in place from `packages/cli`, using new nonempty isolated HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, XDG_CONFIG_HOME, NPM_CONFIG_PREFIX and GITHUB_COPILOT_CONFIG_DIR. The small temporary environment was removed after the run.

```sh
vitest run tests/w36-decisions.test.ts tests/mcp-derivation.test.ts tests/mcp-profiles.test.ts tests/mcp-profile-discovery.test.ts tests/mcp.test.ts tests/operation-domains.test.ts tests/p3-operation-surfaces.test.ts tests/registry-contract.test.ts tests/reorganization-verification.test.ts tests/w33-r0-p5-leaf-help.test.ts tests/w35-r0-p2-reminder.test.ts tests/w35-r0-p7-unknown-write-option.test.ts --testTimeout=60000
```

Result: 862 passed, zero failed, zero skipped, twelve files; 27 decision tests and eleven pin files. Build and typecheck pass. This does not rerun the known name-catalog cases or claim full-suite, installed-candidate, authenticated transport or EB8 proof. Final path validation, byte parity and isolated checkpoint are recorded separately. No schema, version, digest, ordinary commit or work claim/report/close change was made.
