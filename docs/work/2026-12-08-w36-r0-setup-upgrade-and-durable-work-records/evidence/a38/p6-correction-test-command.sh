#!/bin/sh
: "${TMPDIR:?Set TMPDIR to a temporary directory}"
# Run from the repository root after p6-correction-fixture-command.sh.
TASK_FIXTURE=$(cat "${TMPDIR%/}/w36-p6-correction-fixture-path")
TASK_RUN=$(mktemp -d "${TMPDIR%/}/w36-p6-correction-run.XXXXXX")
mkdir -p "$TASK_RUN/home" "$TASK_RUN/store" "$TASK_RUN/codex" "$TASK_RUN/claude" "$TASK_RUN/copilot" "$TASK_RUN/npm"
printf '%s' "$TASK_RUN" > "${TMPDIR%/}/w36-p6-correction-run-path"
env HOME="$TASK_RUN/home" MAKE_DOCS_HOME="$TASK_RUN/store" CODEX_HOME="$TASK_RUN/codex" CLAUDE_CONFIG_DIR="$TASK_RUN/claude" XDG_CONFIG_HOME="$TASK_RUN/copilot" npm_config_prefix="$TASK_RUN/npm" W36_PUBLISHED_CLI="$TASK_FIXTURE/package/dist/index.js" W36_PUBLISHED_STORE="$TASK_FIXTURE/store/store.db" W36_CAPTURE_DIR="$PWD/docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a38" ./node_modules/.bin/vitest run --root packages/cli tests/w36-schema-ten.test.ts tests/w36-evidence-identity.test.ts tests/registry-work-ops.test.ts tests/store-table-catalog.test.ts tests/store.test.ts > "$TASK_RUN/tests.stdout" 2> "$TASK_RUN/tests.stderr"
printf '%s' "$?" > "$TASK_RUN/tests.exit"
# After correcting the three observed failures, only those cases were rechecked.
env HOME="$TASK_RUN/home" MAKE_DOCS_HOME="$TASK_RUN/store" CODEX_HOME="$TASK_RUN/codex" CLAUDE_CONFIG_DIR="$TASK_RUN/claude" XDG_CONFIG_HOME="$TASK_RUN/copilot" npm_config_prefix="$TASK_RUN/npm" W36_PUBLISHED_CLI="$TASK_FIXTURE/package/dist/index.js" W36_PUBLISHED_STORE="$TASK_FIXTURE/store/store.db" ./node_modules/.bin/vitest run --root packages/cli tests/w36-schema-ten.test.ts -t 'MD4-T7/T25|prepareStore retains|declining setup' > "$TASK_RUN/recheck.stdout" 2> "$TASK_RUN/recheck.stderr"
printf '%s' "$?" > "$TASK_RUN/recheck.exit"
env HOME="$TASK_RUN/home" MAKE_DOCS_HOME="$TASK_RUN/store" ./node_modules/.bin/tsc --noEmit -p packages/cli/tsconfig.json
# Typecheck exit: 0, no stdout/stderr.
