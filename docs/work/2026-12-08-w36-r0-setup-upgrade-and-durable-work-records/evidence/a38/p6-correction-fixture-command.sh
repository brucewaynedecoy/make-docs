#!/bin/sh
: "${TMPDIR:?Set TMPDIR to a temporary directory}"
set -eu
TASK_FIXTURE=$(mktemp -d "${TMPDIR%/}/w36-p6-correction-fixture.XXXXXX")
export HOME="$TASK_FIXTURE/home" MAKE_DOCS_HOME="$TASK_FIXTURE/store"
export CODEX_HOME="$TASK_FIXTURE/codex" CLAUDE_CONFIG_DIR="$TASK_FIXTURE/claude"
export XDG_CONFIG_HOME="$TASK_FIXTURE/copilot" npm_config_prefix="$TASK_FIXTURE/npm"
mkdir -p "$HOME" "$MAKE_DOCS_HOME" "$CODEX_HOME" "$CLAUDE_CONFIG_DIR" "$XDG_CONFIG_HOME" "$npm_config_prefix" "$TASK_FIXTURE/project"
npm pack @brucewaynedecoy/make-docs@2.1.1 --silent --pack-destination "$TASK_FIXTURE" > "$TASK_FIXTURE/pack.stdout"
tar -xzf "$TASK_FIXTURE/brucewaynedecoy-make-docs-2.1.1.tgz" -C "$TASK_FIXTURE"
shasum -a 256 "$TASK_FIXTURE/brucewaynedecoy-make-docs-2.1.1.tgz" > "$TASK_FIXTURE/sha256.stdout"
node "$TASK_FIXTURE/package/dist/index.js" setup --target "$TASK_FIXTURE/project" --yes --no-codex --no-claude-code --no-github-copilot --no-skills --project-resources none --no-git-hooks > "$TASK_FIXTURE/setup.stdout" 2> "$TASK_FIXTURE/setup.stderr"
printf '%s' "$TASK_FIXTURE" > "${TMPDIR%/}/w36-p6-correction-fixture-path"
