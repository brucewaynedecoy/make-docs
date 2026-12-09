# P12 EB1 commands and environment

Base: `43cb8cad510a23652b1a1cf5c0d17c9eb970b725`.

Install dependencies with `npm ci --ignore-scripts`; copy the template with `node scripts/copy-template-to-cli.mjs`; build with `npm run build -w packages/cli`; typecheck with `npx tsc --noEmit -p packages/cli/tsconfig.json`.

Tests run from `packages/cli` with a fresh nonempty temporary directory for each of HOME, MAKE_DOCS_HOME, CODEX_HOME, CLAUDE_CONFIG_DIR, XDG_CONFIG_HOME, NPM_CONFIG_PREFIX and GITHUB_COPILOT_CONFIG_DIR. Individual decision fixtures create their own temporary database and migrate only that database. No empty MAKE_DOCS_HOME is used. Decision adapter fixtures stub harness admission, exercise both public dispatch adapters, and make no authenticated transport claim.

```sh
vitest run tests/w36-decisions.test.ts tests/mcp-derivation.test.ts tests/mcp-profiles.test.ts tests/mcp-profile-discovery.test.ts tests/mcp.test.ts tests/operation-domains.test.ts tests/p3-operation-surfaces.test.ts tests/registry-contract.test.ts tests/reorganization-verification.test.ts tests/w33-r0-p5-leaf-help.test.ts tests/w35-r0-p2-reminder.test.ts tests/w35-r0-p7-unknown-write-option.test.ts tests/name-catalog.test.ts --testTimeout=60000
```

The base comparison extracts the exact HEAD tree into a temporary fixture, links dependencies, copies its template, and runs only `tests/name-catalog.test.ts` with the same isolated environment and timeout. Its five failures match the candidate failures by full test name. Earlier development runs are superseded. An initial pin launch without the outer HOME isolation was stopped and excluded; qualified runs use the explicit environment above.

No full suite, performance run, ordinary commit, work lifecycle command, version change, release digest change, or real Store mutation was performed. EB8 MD5-A10 and the independent cross-provider review remain orchestrator work. Project paths validation and project checkpoint use fresh isolated homes and the built CLI; the checkpoint cannot sync a real Store.
