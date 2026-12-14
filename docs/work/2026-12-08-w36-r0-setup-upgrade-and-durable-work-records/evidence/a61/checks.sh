#!/bin/sh
set -u
CHECK_ROOT="$1"
CHECK_OUT="$2"
cd "$CHECK_ROOT" || exit 1
CHECK_HOME=$(mktemp -d)
export HOME="$CHECK_HOME" MAKE_DOCS_HOME="$CHECK_HOME/store" CODEX_HOME="$CHECK_HOME/codex" CLAUDE_CONFIG_DIR="$CHECK_HOME/claude" COPILOT_HOME="$CHECK_HOME/copilot" npm_config_prefix="$CHECK_HOME/npm"
node scripts/copy-template-to-cli.mjs > "$CHECK_OUT/copy.log" 2>&1
node node_modules/typescript/bin/tsc --noEmit -p packages/cli/tsconfig.json > "$CHECK_OUT/type.log" 2>&1
printf '%s\n' "$?" > "$CHECK_OUT/type.exit"
npm run build -w packages/cli > "$CHECK_OUT/build.log" 2>&1
printf '%s\n' "$?" > "$CHECK_OUT/build.exit"
node node_modules/vitest/vitest.mjs run --testTimeout=60000 packages/cli/tests/w30-r0-p2-store-records-config-and-copies.test.ts packages/cli/tests/w30-r0-p3-factory-operations.test.ts packages/cli/tests/w36-patterns.test.ts packages/cli/tests/mcp-profiles.test.ts packages/cli/tests/mcp-profile-discovery.test.ts packages/cli/tests/mcp-derivation.test.ts packages/cli/tests/mcp.test.ts packages/cli/tests/operation-domains.test.ts packages/cli/tests/p3-operation-surfaces.test.ts packages/cli/tests/registry-contract.test.ts packages/cli/tests/w35-r0-p2-reminder.test.ts packages/cli/tests/w33-r0-p5-leaf-help.test.ts packages/cli/tests/w35-r0-p7-unknown-write-option.test.ts packages/cli/tests/name-catalog.test.ts ${P10_EXTRA_TEST:-} --reporter=json --outputFile="$CHECK_OUT/results.json" > "$CHECK_OUT/test.log" 2>&1
printf '%s\n' "$?" > "$CHECK_OUT/test.exit"
