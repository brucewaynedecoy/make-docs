# Run from the checkout root. Every state operation uses isolated homes.
runroot=$(mktemp -d)
mkdir -p "$runroot/home" "$runroot/store" "$runroot/codex" "$runroot/claude" "$runroot/config" "$runroot/npm"
export HOME="$runroot/home" MAKE_DOCS_HOME="$runroot/store" CODEX_HOME="$runroot/codex" CLAUDE_CONFIG_DIR="$runroot/claude" XDG_CONFIG_HOME="$runroot/config" npm_config_prefix="$runroot/npm"
node_modules/.bin/vitest run --root packages/cli tests/w36-patterns.test.ts tests/name-catalog.test.ts tests/w30-r0-p3-factory-operations.test.ts
node_modules/.bin/tsc --noEmit -p packages/cli/tsconfig.json
node packages/cli/dist/index.js project paths validate
node packages/cli/dist/index.js project checkpoint
# Installed proof: set P9_TARBALL to the freshly packed package, then run:
# python docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a57/p9-installed-transfer.py
