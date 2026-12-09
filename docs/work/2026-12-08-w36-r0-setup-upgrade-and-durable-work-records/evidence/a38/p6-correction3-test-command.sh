#!/bin/sh
: "${TMPDIR:?Set TMPDIR to a temporary directory}"
# Run from the repository root; all scratch locations use the caller's TMPDIR.
TASK_RUN=$(mktemp -d "${TMPDIR%/}/w36-p6-correction3-run.XXXXXX")
mkdir -p "$TASK_RUN/home" "$TASK_RUN/store"
printf '%s' "$TASK_RUN" > "${TMPDIR%/}/w36-p6-correction3-run-path"
env HOME="$TASK_RUN/home" MAKE_DOCS_HOME="$TASK_RUN/store" ./node_modules/.bin/tsc --noEmit -p packages/cli/tsconfig.json
# Typecheck exit 0, no output.
env HOME="$TASK_RUN/home" MAKE_DOCS_HOME="$TASK_RUN/store" make-docs project paths validate --target "$PWD" > "$TASK_RUN/paths.stdout" 2> "$TASK_RUN/paths.stderr"
printf '%s' "$?" > "$TASK_RUN/paths.exit"
sh docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a38/p6-correction-fixture-command.sh
TASK_FIXTURE=$(cat "${TMPDIR%/}/w36-p6-correction-fixture-path")
mkdir -p "$TASK_RUN/codex" "$TASK_RUN/claude" "$TASK_RUN/copilot" "$TASK_RUN/npm"
env HOME="$TASK_RUN/home" MAKE_DOCS_HOME="$TASK_RUN/store" CODEX_HOME="$TASK_RUN/codex" CLAUDE_CONFIG_DIR="$TASK_RUN/claude" XDG_CONFIG_HOME="$TASK_RUN/copilot" npm_config_prefix="$TASK_RUN/npm" W36_PUBLISHED_CLI="$TASK_FIXTURE/package/dist/index.js" W36_PUBLISHED_STORE="$TASK_FIXTURE/store/store.db" W36_CAPTURE_DIR="$PWD/docs/work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence/a38" ./node_modules/.bin/vitest run --root packages/cli tests/w36-schema-ten.test.ts tests/w36-evidence-identity.test.ts tests/registry-work-ops.test.ts tests/store-table-catalog.test.ts tests/store.test.ts > "$TASK_RUN/tests.stdout" 2> "$TASK_RUN/tests.stderr"
printf '%s' "$?" > "$TASK_RUN/tests.exit"
# One five-file run: exit 0; 89 passed, 0 failed, 0 skipped.
