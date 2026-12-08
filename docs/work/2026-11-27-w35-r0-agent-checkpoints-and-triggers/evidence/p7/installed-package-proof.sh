#!/bin/sh
# W35 R0 P7 (T1 to T3, T9): the runs of the installed package.
# It makes temporary projects, a temporary Store at a fixed path, and a temporary home folder, all below one work
# folder. It never uses the real Store, it reads no git config of the person, it changes no settings file of an
# agent tool in the real home folder, and it installs no hook outside its own folder.
#
# Usage: sh installed-package-proof.sh <work folder that does not exist yet> <make-docs command of the installed package, full path> <node program, full path>
set -eu

work=${1:?give the work folder}
cli=${2:?give the full path of the installed make-docs command}
node=${3:?give the full path of the node program}
case "$work" in /*) ;; *) echo "The work folder must be a full path." >&2; exit 2 ;; esac
[ ! -e "$work" ] || { echo "The work folder exists already: $work" >&2; exit 2; }
[ -x "$cli" ] || { echo "The make-docs command is not there: $cli" >&2; exit 2; }

mkdir -p "$work/store-parent" "$work/person" "$work/bin"
: > "$work/empty.gitconfig"
ln -s "$node" "$work/bin/node"
ln -s "$cli" "$work/bin/make-docs"

MAKE_DOCS_HOME="$work/store-parent/store"
HOME="$work/person"
USERPROFILE="$work/person"
GIT_CONFIG_GLOBAL="$work/empty.gitconfig"
GIT_CONFIG_SYSTEM="$work/empty.gitconfig"
GIT_CONFIG_NOSYSTEM=1
GIT_CEILING_DIRECTORIES="$work"
GIT_TERMINAL_PROMPT=0
PATH="$work/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export MAKE_DOCS_HOME HOME USERPROFILE GIT_CONFIG_GLOBAL GIT_CONFIG_SYSTEM GIT_CONFIG_NOSYSTEM GIT_CEILING_DIRECTORIES GIT_TERMINAL_PROMPT PATH
unset MAKE_DOCS_HARNESS_CALLER_IDENTITY MAKE_DOCS_GIT_HOOK_RUN MAKE_DOCS_HOOK_DEBUG CODEX_HOME CLAUDE_CONFIG_DIR COPILOT_HOME 2>/dev/null || :
# An empty value means the real Store, so the run stops when the value is empty.
test -n "$MAKE_DOCS_HOME"
case "$MAKE_DOCS_HOME" in "$work"/*) ;; *) echo "The Store is not in the work folder." >&2; exit 2 ;; esac

record=docs/work/2042-06-01-w1-r0-aurora
none="--no-codex --no-claude-code --no-github-copilot --no-skills"

say() { printf '\n== %s\n' "$*"; }
# Run one command, show its output with the work folder as <work>, and show its exit code.
run() {
  printf '$ %s\n' "$*" | sed "s|$work|<work>|g"
  set +e
  "$@" > "$work/out.txt" 2>&1
  code=$?
  set -e
  sed "s|$work|<work>|g" "$work/out.txt"
  printf '[exit code %s]\n' "$code"
}
json() { "$node" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=JSON.parse(s);const pick=new Function("v","return "+process.argv[1]);console.log(JSON.stringify(pick(v)));})' "$1"; }
wait_hooks() {
  n=0
  while [ "$n" -lt 150 ]; do
    busy=0
    for md_dir in "$MAKE_DOCS_HOME"/git-hook-runs/*/; do
      [ -d "$md_dir" ] || continue
      if [ -e "$md_dir/waiting.json" ] || [ -e "$md_dir/working.json" ] || [ -e "$md_dir/started.json" ]; then busy=1; fi
    done
    [ "$busy" = 1 ] || return 0
    n=$((n + 1)); sleep 0.2
  done
  echo "A background checkpoint did not end in 30 seconds." >&2
}
new_repo() {
  mkdir -p "$1"; cd "$1"
  git init -q --initial-branch=main
  git config user.name "Proof Author"; git config user.email "author@example.invalid"; git config commit.gpgsign false
}
work_files() {
  mkdir -p "$record"
  printf -- '---\ntitle: "W1 R0 Aurora"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0"\n---\n\n# W1 R0 Aurora\n' > "$record/00-index.md"
  printf -- '---\ntitle: "Phase 1: First"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0 P1"\n---\n\n# Phase 1: First\n\n## Stage 1 - Build\n\n### Tasks\n\n- [ ] T1: Build the parser.\n- [ ] T2: Write the writer.\n' > "$record/01-first.md"
  printf -- '---\ntitle: "Phase 2: Second"\nkind: "work"\nstatus: "active"\ncoordinate: "W1 R0 P2"\n---\n\n# Phase 2: Second\n\n## Stage 1 - Ship\n\n### Tasks\n\n- [ ] T1: Ship the parser.\n' > "$record/02-second.md"
}

say "The installed package"
run make-docs --version

say "T1: project aurora, set up with no agent tool and no git hook"
new_repo "$work/aurora"
make-docs setup --yes $none > "$work/setup-aurora.json"
json 'v.gitHooks && v.gitHooks.message' < "$work/setup-aurora.json"
work_files
git add -A; git commit -q -m "Add the project"

say "T1 first sync"
run make-docs project checkpoint
say "T1 case 1: nothing due, direct run and trigger run"
run make-docs project checkpoint
run make-docs project checkpoint --event commit
say "T1 case 2: one work file edited by hand"
sed -i.bak 's/- \[ \] T1: Build the parser./- [x] T1: Build the parser./' "$record/01-first.md"; rm "$record/01-first.md.bak"
run make-docs project checkpoint
say "T1 case 3: a conflict"
rev=$(make-docs work next --level task --json | json 'v.ready.concat(v.waiting).filter(u=>u.coordinate==="W1 R0 P2 T1").map(u=>u.revision)[0]')
printf 'revision of W1 R0 P2 T1: %s\n' "$rev"
run make-docs work close "W1 R0 P2 T1" --expected-version "$rev"
sed -i.bak 's/T1: Ship the parser./T1: Ship the new parser./' "$record/02-second.md"; rm "$record/02-second.md.bak"
run make-docs project checkpoint
run make-docs work sync --settle "$record/02-second.md" --keep-store
say "T1 case 5: no Store"
MAKE_DOCS_HOME="$work/store-parent/no-store"; export MAKE_DOCS_HOME; test -n "$MAKE_DOCS_HOME"
run make-docs project checkpoint
run make-docs project checkpoint --event commit
[ ! -e "$work/store-parent/no-store" ] && echo "No Store folder was made."
MAKE_DOCS_HOME="$work/store-parent/store"; export MAKE_DOCS_HOME; test -n "$MAKE_DOCS_HOME"
say "T1 case 6: a folder that is not a Make Docs project"
mkdir -p "$work/plain"; cd "$work/plain"
run make-docs project checkpoint
cd "$work/aurora"

say "T2 and handoff step 1: edit a work file, then run any Make Docs command"
sed -i.bak 's/- \[ \] T2: Write the writer./- [x] T2: Write the writer./' "$record/01-first.md"; rm "$record/01-first.md.bak"
run make-docs project state status
say "T2: work next with a marked unit (the lines of the result)"
make-docs work next | json 'v.lines' 
say "Handoff step 2: the checkpoint"
run make-docs project checkpoint
say "T2: the router lines that a fresh setup wrote, in a project with two agent tools and no connection method"
new_repo "$work/cirrus"
make-docs setup --yes --codex-method none --claude-code-method none --no-github-copilot --no-skills > "$work/setup-cirrus.json"
grep -n "project checkpoint" AGENTS.md CLAUDE.md docs/work/AGENTS.md docs/work/CLAUDE.md | cut -c1-420
cd "$work/aurora"
say "T2: the MCP server instructions of the all profile"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"proof","version":"1"}}}' | make-docs mcp --profile all 2>/dev/null | head -1 | json 'v.result && v.result.instructions'

say "R-042: a write command refuses an option that it does not know"
run make-docs work add "x" --dry-run
make-docs work next --level quick-item | json 'v.lines' 

say "T3: the machine preference is off, so setup --yes installs no git hook"
ls .git/hooks | grep -v '\.sample$' || echo "No hook file."
say "T3 and handoff step 3: the hook input installs three hooks"
make-docs setup --yes $none --git-hooks > "$work/setup-hooks.json"
json '[v.gitHooks.status, v.gitHooks.hooks.map(h=>h.name+":"+h.action), v.gitHooks.runMode]' < "$work/setup-hooks.json"
ls .git/hooks | grep -v '\.sample$'
say "T3: a commit that the hook imports"
sed -i.bak 's/# Phase 1: First/# Phase 1: The first/' "$record/01-first.md"; rm "$record/01-first.md.bak"
git add -A
run git commit -q -m "Change a work file"
wait_hooks
for md_dir in "$MAKE_DOCS_HOME"/git-hook-runs/*/; do json '[v.event, v.outcome, v.exitCode, v.output]' < "$md_dir/last.json"; done
make-docs work status | json 'v.lines'
say "P5-4: a branch change runs no hook, and the reminder line says that files wait"
sed -i.bak 's/# Phase 1: The first/# Phase 1: First again/' "$record/01-first.md"; rm "$record/01-first.md.bak"
before=$(cat "$MAKE_DOCS_HOME"/git-hook-runs/*/last.json)
run git checkout -q -b topic
wait_hooks
[ "$before" = "$(cat "$MAKE_DOCS_HOME"/git-hook-runs/*/last.json)" ] && echo "No hook run was recorded for the branch change."
run make-docs project state status
git checkout -q -- "$record/01-first.md"

say "T3: the machine preference on, and a new project"
run make-docs setup system --yes --no-codex --no-claude-code --no-github-copilot --git-hooks-for-new-projects yes --json
new_repo "$work/borealis"
make-docs setup --yes $none > "$work/setup-borealis.json"
json '[v.gitHooks.selection, v.gitHooks.status, v.gitHooks.hooks.map(h=>h.name+":"+h.action)]' < "$work/setup-borealis.json"
ls .git/hooks | grep -v '\.sample$'

say "T3: setup remove takes the hooks out"
run make-docs setup remove --yes
ls .git/hooks | grep -v '\.sample$' || echo "No hook file."

say "T3: the hook method of each agent tool that has one, in the temporary home folder"
cd "$work/aurora"
make-docs setup system --yes --codex-method none --claude-code-method none --github-copilot-method none --codex-hook checkpoint --claude-code-hook checkpoint --github-copilot-hook checkpoint --json > "$work/system-hooks.json" || :
json '[v.status, (v.hooks||[]).map(h=>h.harness+":"+h.status)]' < "$work/system-hooks.json"
ls -a "$HOME/.codex" "$HOME/.claude" "$HOME/.copilot/hooks" 2>/dev/null | sed "s|$work|<work>|g"
make-docs setup system --yes --codex-method none --claude-code-method none --github-copilot-method none --codex-hook none --claude-code-hook none --github-copilot-hook none --json > "$work/system-hooks-none.json" || :
json '[v.status, (v.hooks||[]).map(h=>h.harness+":"+h.status)]' < "$work/system-hooks-none.json"
ls "$HOME/.codex/hooks.json" "$HOME/.claude/settings.json" "$HOME/.copilot" 2>/dev/null || echo "No hook file is left in the temporary home folder."

say "P5-3: the hook run files of a project whose folder is gone, in store check and store clean"
cd "$work/plain"
make-docs setup store check | grep -A3 "Hook run files" | sed "s|/private$work|<work>|g; s|$work|<work>|g" || echo "The check lists no hook run file."
rm -rf "$work/aurora"
make-docs setup store check | grep -A3 "Hook run files" | sed "s|/private$work|<work>|g; s|$work|<work>|g"
make-docs setup store clean --dry-run --json | json '[v.dryRun, v.check.totals.hookRunFiles, v.hookRunFiles.removed.length]'
make-docs setup store clean --yes --json | json '[v.dryRun, v.hookRunFiles.removed.map(f=>f.kind), v.hookRunFiles.kept.length]'
ls "$MAKE_DOCS_HOME/git-hook-runs" 2>/dev/null || echo "No git hook run folder is left in the Store folder."

say "Done"
