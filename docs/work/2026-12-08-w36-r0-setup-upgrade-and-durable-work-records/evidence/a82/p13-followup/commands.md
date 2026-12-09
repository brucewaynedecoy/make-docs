# P13 integrated followup

Base: `8ecf103a`. Dependency preparation: `npm ci --no-audit --no-fund` with a disposable npm cache. Candidate build: template copy script, then `npm run build`. Typecheck: `tsc --noEmit -p packages/cli/tsconfig.json`.

Selected command, from packages/cli:

```sh
vitest run tests/config.test.ts tests/consistency.test.ts tests/mcp-derivation.test.ts tests/mcp-profile-discovery.test.ts tests/mcp-profiles.test.ts tests/mcp.test.ts tests/name-catalog.test.ts tests/operation-domains.test.ts tests/p3-operation-surfaces.test.ts tests/registry-contract.test.ts tests/reorganization-verification.test.ts tests/resource-mcp-profiles.test.ts tests/template-links.test.ts tests/w33-r0-p5-leaf-help.test.ts tests/w35-r0-p1-checkpoint-core.test.ts tests/w35-r0-p1-checkpoint-surfaces.test.ts tests/w35-r0-p2-reminder.test.ts tests/w35-r0-p3-routers-and-mcp-instructions.test.ts tests/w35-r0-p4-git-hook-facts.test.ts tests/w35-r0-p4-hook-checkpoint.test.ts tests/w35-r0-p4-sync-race.test.ts tests/w35-r0-p5-git-hook-block.test.ts tests/w35-r0-p5-hook-background.test.ts tests/w35-r0-p5-hook-end-to-end.test.ts tests/w35-r0-p5-hook-ownership.test.ts tests/w35-r0-p5-hook-wait-limit.test.ts tests/w35-r0-p5-setup-git-hooks.test.ts tests/w35-r0-p5-setup-offer.test.ts tests/w35-r0-p5-test-path-guard.test.ts tests/w35-r0-p6-agent-hook-method.test.ts tests/w35-r0-p6-agent-hook-run.test.ts tests/w35-r0-p6-setup-agent-hooks.test.ts tests/w35-r0-p7-connection-method-recovery.test.ts tests/w35-r0-p7-retired-branch-hook.test.ts tests/w35-r0-p7-store-hook-run-files.test.ts tests/w35-r0-p7-third-tool-hook.test.ts tests/w35-r0-p7-unknown-write-option.test.ts tests/w36-decisions.test.ts --testTimeout=60000
```

All tests use a nonempty isolated HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, XDG_CONFIG_HOME and NPM_CONFIG_PREFIX under one disposable temporary root. Base comparisons rerun only failing assertions. Adapter coverage does not claim authenticated MCP transport or EB8 execution.

Final changed-file rerun: `vitest run tests/w35-r0-p1-checkpoint-surfaces.test.ts tests/w35-r0-p3-routers-and-mcp-instructions.test.ts --testTimeout=60000`. Candidate template/build restored after base comparison. Final build and typecheck pass. The first base filter matched no tests; the corrected title filter ran all thirteen failing assertions (7 failed, 6 passed). Excluded assertions are reported as skipped by Vitest.
