#!/bin/sh
set -u
CHECK_ROOT="$1"
CHECK_OUT="$2"
cd "$CHECK_ROOT" || exit 1
CHECK_HOME=$(mktemp -d)
[ -n "$CHECK_HOME" ] && [ -d "$CHECK_HOME" ] || exit 1
export HOME="$CHECK_HOME" MAKE_DOCS_HOME="$CHECK_HOME/store" CODEX_HOME="$CHECK_HOME/codex" CLAUDE_CONFIG_DIR="$CHECK_HOME/claude" COPILOT_HOME="$CHECK_HOME/copilot" npm_config_prefix="$CHECK_HOME/npm"
node scripts/copy-template-to-cli.mjs > "$CHECK_OUT/copy.log" 2>&1
node node_modules/typescript/bin/tsc --noEmit -p packages/cli/tsconfig.json > "$CHECK_OUT/type.log" 2>&1
printf '%s\n' "$?" > "$CHECK_OUT/type.exit"
npm run build -w packages/cli > "$CHECK_OUT/build.log" 2>&1
printf '%s\n' "$?" > "$CHECK_OUT/build.exit"
for CHECK_FILE in w30-r0-p2-store-records-config-and-copies w30-r0-p3-factory-operations w36-patterns mcp-profiles mcp-profile-discovery mcp-derivation mcp operation-domains p3-operation-surfaces registry-contract w35-r0-p2-reminder w33-r0-p5-leaf-help w35-r0-p7-unknown-write-option name-catalog w33-r0-shipped-text-names ${P10_EXTRA_NAME:-}; do
 CHECK_HOME=$(mktemp -d)
 [ -n "$CHECK_HOME" ] && [ -d "$CHECK_HOME" ] || exit 1
 export HOME="$CHECK_HOME" MAKE_DOCS_HOME="$CHECK_HOME/store" CODEX_HOME="$CHECK_HOME/codex" CLAUDE_CONFIG_DIR="$CHECK_HOME/claude" COPILOT_HOME="$CHECK_HOME/copilot" npm_config_prefix="$CHECK_HOME/npm"
 node node_modules/vitest/vitest.mjs run --testTimeout=60000 "packages/cli/tests/$CHECK_FILE.test.ts" --reporter=json --outputFile="$CHECK_OUT/$CHECK_FILE.json" > "$CHECK_OUT/$CHECK_FILE.log" 2>&1
 printf '%s\n' "$?" > "$CHECK_OUT/$CHECK_FILE.exit"
done
