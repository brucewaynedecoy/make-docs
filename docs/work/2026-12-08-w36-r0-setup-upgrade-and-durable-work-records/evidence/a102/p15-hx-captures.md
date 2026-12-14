# W36 P15 · Practice transcripts for A102

The 34 terminal results and one MCP reply below come from the built CLI on macOS during the T11 review, starting at `cf929150`. Each surface was captured once. **03, 12 and 19 show the earlier text that exposed a problem.** Use the correction beside each for the guide. The other groups include changes already built when they ran.

Run each group in its own disposable shell. Use the integrated build as `make-docs` on PATH. The harness invoked its Node entry point directly. The shell blocks under numbered headings give equivalent commands from the indicated fixture directory. Unnumbered blocks prepare fixtures. Replace generated IDs, versions, timestamps, snapshots and digests with values from your own run. The example values belong together only in these fixtures. Never reuse a review digest or grant in another checkout.

Terminal formatting escapes and CRLF were normalized. `<practice>` stands for a temporary root. `fixture-home` denotes the temporary home within each fixture. The claim credential is represented by `"$CLAIM_ID"`. Setup credentials stay in the practice environment. All other output, including setup's version label and error codes, is preserved.

## Start a practice shell

Use a fresh home for each installation. Run this in a shell with the candidate already on PATH.

```sh
practice=$(mktemp -d) || exit 1
export HOME="$practice/fixture-home" MAKE_DOCS_HOME="$practice/fixture-home/.make-docs"
export NPM_CONFIG_PREFIX="$practice/prefix" NPM_CONFIG_USERCONFIG="$practice/npmrc"
export CODEX_HOME="$HOME/.codex" CLAUDE_CONFIG_DIR="$HOME/.claude" COPILOT_HOME="$HOME/.copilot" XDG_CONFIG_HOME="$HOME/.config"
mkdir -p "$HOME" "$NPM_CONFIG_PREFIX" "$practice/project"
touch "$NPM_CONFIG_USERCONFIG"
cd "$practice/project" || exit 1
```

For the factory, scope and checkout examples, use the corresponding project name in place of `project` in both shell paths and initialize each empty fixture with this command. The migration example has its own setup below.

```sh
make-docs setup --yes --target . --project-resources none --no-skills --codex-method mcp --claude-code-method none --github-copilot-method none
```

## MD-4 · Upgrade, save and recover

Start in an empty `manual` fixture. Use published 2.1.1 only for this preparation. The review used a separate installation of that version. The equivalent local prefix below keeps the candidate on PATH for 01 onward.

```sh
npm install --global --prefix "$practice/published" --ignore-scripts @brucewaynedecoy/make-docs@2.1.1
old="$practice/published/bin/make-docs"
"$old" setup --yes --target . --project-resources none --no-skills --no-git-hooks --codex-method none --claude-code-method none --github-copilot-method none --json
wave=docs/work/2042-06-01-w1-r0-wave
mkdir -p "$wave"
printf '%s\n' '# Wave' > "$wave/00-index.md"
printf '%s\n' '---' 'coordinate: "W1 R0 P1"' '---' '# Build' '' '- [ ] T1: Update the guide.' > "$wave/01-build.md"
"$old" work evidence record "$wave/01-build.md" --kind draft --payload-json '{"title":"Practice"}' --json
```

### 01 · Convert the practice Store

```sh
make-docs setup --yes --target . --project-resources none --no-skills --no-git-hooks --codex-method none --claude-code-method none --github-copilot-method none
```

Exit code `0`.

```text
Store schema 9 requires migration to schema 10. A verified Store backup is created before conversion. Records overwritten before this upgrade cannot be recovered. No project files change in this step.
1 evidence rows converted; 0 legacy correction subjects. Records that were overwritten before this upgrade cannot be recovered.
Backup: <practice>/evidence/fixture-home/.make-docs/store.db.bridge-v9-to-v10-124adf92-7e5e-4bf4-8bc4-ae3172fe934c.backup (sha256:29e9becc4be9a4218b06b24ab2c8e7967e2914eccc12810bca5223b55e0c610d)
│
◇  This computer ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
│                                                                                                                                                              │
│  Codex detection: not-detected (No native entry found)                                                                                                       │
│  Claude Code detection: not-detected (No native entry found)                                                                                                 │
│  GitHub Copilot CLI detection: not-detected (No native entry found)                                                                                          │
│  Detection is a hint. It does not prove support or limit your choice.                                                                                        │
│                                                                                                                                                              │
│  Codex mcp: available; Codex mcp is a product-owned setup method. Next: Review this method, then apply the grouped setup plan; native file                   │
│  <practice>/evidence/fixture-home/.codex/config.toml; owned native entries                      │
│  mcp_servers.make_docs.                                                                                                                                      │
│  Codex command-rules: available; Codex command-rules is a product-owned setup method. Next: Review this method, then apply the grouped setup plan; native    │
│  file <practice>/evidence/fixture-home/.codex/rules/make-docs.rules; owned native entries       │
│  make-docs.command-rules.                                                                                                                                    │
│  Claude Code mcp: available; Claude Code mcp is a product-owned setup method. Next: Review this method, then apply the grouped setup plan; native file       │
│  <practice>/evidence/fixture-home/.claude.json; owned native entries mcpServers.make-docs.      │
│  Claude Code permission-rules: blocked; Claude Code does not select or preserve the exact receipt-bound Make Docs command for permission-rule matching.      │
│  Next: Use Claude Code MCP setup while Make Docs evaluates a shorter safe command carrier; native file                                                       │
│  <practice>/evidence/fixture-home/.claude/settings.json; owned native entries                   │
│  permissions.allow.make-docs.                                                                                                                                │
│  GitHub Copilot CLI mcp: available; GitHub Copilot CLI mcp is a product-owned setup method. Next: Review this method, then apply the grouped setup plan;     │
│  native file <practice>/evidence/fixture-home/.copilot/mcp-config.json; owned native entries    │
│  mcpServers.make-docs.                                                                                                                                       │
│  Generic MCP client: available; Make Docs prints a standard configuration and does not edit client-owned files. Next: rerun setup with                       │
│  `--generic-mcp-client <label>`.                                                                                                                             │
│                                                                                                                                                              │
│  No native harness method is selected.                                                                                                                       │
│  Choosing none makes no native file changes.                                                                                                                 │
│  Resource reads need no Store access.                                                                                                                        │
│                                                                                                                                                              │
│  Hooks of agent tools: each one is off until you give its explicit hook input. No preference installs one.                                                   │
│  Codex checkpoint-hook: off. `make-docs setup system --codex-hook checkpoint` installs it in                                                                 │
│  <practice>/evidence/fixture-home/.codex/hooks.json. Support status: stable in the agent tool.  │
│   Proven with codex-cli 0.172.0 on macOS. No proof on Linux or Windows.                                                                                      │
│  Claude Code checkpoint-hook: off. `make-docs setup system --claude-code-hook checkpoint` installs it in                                                     │
│  <practice>/evidence/fixture-home/.claude/settings.json. Support status: stable in the agent    │
│  tool. Proven with Claude Code 2.1.332 on macOS. No proof on Linux or Windows.                                                                               │
│  GitHub Copilot CLI checkpoint-hook: off. `make-docs setup system --github-copilot-hook checkpoint` installs it in                                           │
│  <practice>/evidence/fixture-home/.copilot/hooks/make-docs-checkpoint.json. Support status:     │
│  preview in the agent tool. Proven with GitHub Copilot CLI 1.0.117 on macOS. No proof on Linux or Windows. Real runs on macOS proved the project and         │
│  machine hook file places, and a probe proved that postToolUse additionalContext reaches the model. One real session on macOS ran the built hook: the        │
│  reminder reached the model after a shell tool call, and the importing hooks used the Store. No run proved these parts yet: an interactive session, an exit  │
│   code other than 0, the time limit, what the tool does with output at the end of a turn, whether a background process survives, Windows, a custom home      │
│  folder of the tool, and a file-editing tool call.                                                                                                           │
│                                                                                                                                                              │
│  Global intent file: <practice>/evidence/fixture-home/.make-docs/config.json                    │
│  - Effect: no global harness intent change.                                                                                                                  │
│                                                                                                                                                              │
│  Git hooks for new projects: no answer, which means No                                                                                                       │
│  - Effect: no change to this preference.                                                                                                                     │
│                                                                                                                                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
│
◇  This project ────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
│                                                                                                                               │
│  Target: <practice>/evidence/manual              │
│  Mode: existing install sync                                                                                                  │
│  Installation record: global Make Docs Store (found or verified for transfer)                                                 │
│  Installed version: 2.1.1                                                                                                     │
│  Package version: @brucewaynedecoy/make-docs 2.1.1                                                                            │
│  Compatibility state: clean-v2-provider-backed                                                                                │
│  Installed assets: upgrade-required                                                                                           │
│  Disposition: sync                                                                                                            │
│  Selection source: saved manifest selections plus command-line flags                                                          │
│  Project surface: designs, plans, prd, work                                                                                   │
│  Project name: manual                                                                                                         │
│  Local resource projection: none                                                                                              │
│  Resource provider reads need no Store access.                                                                                │
│  Local copies reduce CLI dependence. They do not grant harness or Store access.                                               │
│  Safety stops: none                                                                                                           │
│  Document kind labels: design=design, plan=plan, prd=PRD, work=work, history=history, guide=guide                             │
│  Lifecycle labels: design=design, plan=plan, prd=PRD, work=work, implementation=implementation, history=history, guide=guide  │
│  Coordinate labels: wave=Wave, revision=Revision, phase=Phase                                                                 │
│  Persona labels: user=User, maintainer=Maintainer                                                                             │
│  Managed files evaluated: 24                                                                                                  │
│  Already current: 22                                                                                                          │
│  Changes planned: 2                                                                                                           │
│  Generate: 0                                                                                                                  │
│  Update: 2                                                                                                                    │
│  Skip: 0                                                                                                                      │
│  Remove: 0                                                                                                                    │
│                                                                                                                               │
├───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
│
◇  Planned file operations ─╮
│                           │
│  - update: AGENTS.md      │
│  - update: CLAUDE.md      │
│                           │
├───────────────────────────╯
Git hooks: none installed in this run (--no-git-hooks).

Synced make-docs 2.1.1 in <practice>/evidence/manual.
```

### 02 · Append a note

```sh
make-docs work evidence checkpoint docs/work/2042-06-01-w1-r0-wave/01-build.md --checkpoint-id draft-1 --note 'Checked the heading'
```

Exit code `0`.

```text
{
  "status": "recorded",
  "result": [
    "draft-1:note:1"
  ],
  "checkpointId": "draft-1",
  "retrySafe": true
}
Work files wait for sync. Run: make-docs project checkpoint
```

### 03 · Reuse the checkpoint ID for a different note

```sh
make-docs work evidence checkpoint docs/work/2042-06-01-w1-r0-wave/01-build.md --checkpoint-id draft-1 --note 'Checked the index'
```

Exit code `1`.

```text
checkpoint-id-conflict: The components differ. Nothing was saved.
```

**Guide correction (53fe417c).** Retry `draft-1` only with the original unit and values. For a different note, choose a new `--checkpoint-id`. The failed write is absent from the history below.

### 04 · Read the retained history

```sh
make-docs work evidence read docs/work/2042-06-01-w1-r0-wave/01-build.md --history
```

Exit code `0`.

```text
{
  "projectId": "9c865aad-8d22-4cfa-8e55-2738b66e9a16",
  "events": [
    {
      "project_id": "9c865aad-8d22-4cfa-8e55-2738b66e9a16",
      "seq": 2,
      "event_id": "draft-1:note:1",
      "unit_key": "2042-06-01-w1-r0-wave#W1 R0 P1",
      "wave_slug": "2042-06-01-w1-r0-wave",
      "phase_path": "docs/work/2042-06-01-w1-r0-wave/01-build.md",
      "target_coordinate": null,
      "evidence_kind": "notes",
      "schema": "typed",
      "payload": {
        "text": "Checked the heading"
      },
      "payload_digest": "sha256:c3192abeec34a9227e5a8e6d99ee721494b2f6a94e2175ee357c50725b335c82",
      "origin": "checkpoint",
      "checkpoint_id": "draft-1",
      "checkout_id": null,
      "legacy_repo_root": null,
      "recorded_at": "2026-12-13T09:14:37.598Z",
      "source_seq": null,
      "merge": "applied"
    },
    {
      "project_id": "9c865aad-8d22-4cfa-8e55-2738b66e9a16",
      "seq": 1,
      "event_id": "legacy:f4669f09fc1151aa608a5478d0f07843",
      "unit_key": "2042-06-01-w1-r0-wave#W1 R0 P1",
      "wave_slug": "2042-06-01-w1-r0-wave",
      "phase_path": "docs/work/2042-06-01-w1-r0-wave/01-build.md",
      "target_coordinate": "W1 R0 P1",
      "evidence_kind": "draft",
      "schema": "free-form",
      "payload": {
        "title": "Practice"
      },
      "payload_digest": "sha256:bde5577764603ca9e340cee785faac0cd324f9afca229c3f4ea0f3eb55e1762b",
      "origin": "legacy-baseline",
      "checkpoint_id": null,
      "checkout_id": null,
      "legacy_repo_root": "<practice>/evidence/manual",
      "recorded_at": "2026-12-13T09:14:36.812Z",
      "source_seq": null,
      "merge": "applied"
    }
  ],
  "total": 2,
  "before": null
}
Work files wait for sync. Run: make-docs project checkpoint
```

### 05 · Export a copy

```sh
make-docs work evidence export --out practice.json
```

Exit code `0`.

```text
{
  "status": "exported",
  "events": 2,
  "file": "<practice>/evidence/manual/practice.json"
}
Work files wait for sync. Run: make-docs project checkpoint
```

### 06 · Import the same copy

```sh
make-docs work evidence import practice.json
```

Exit code `0`.

```text
{
  "status": "imported",
  "addedEvents": 0,
  "units": [
    {
      "unit": "2042-06-01-w1-r0-wave#W1 R0 P1",
      "kind": "draft",
      "mode": "continue",
      "anchor": 1,
      "reason": "the file states that it continues this Store’s current record; this Store checked its copies and its order",
      "kept": {
        "title": "Practice"
      },
      "imported": {
        "title": "Practice"
      },
      "command": "make-docs work evidence record 'W1 R0 P1' --kind 'draft' --payload-json '{\"title\":\"Practice\"}'",
      "currentChanged": false,
      "viewReason": "the file states that it continues this Store’s current record; this Store checked its copies and its order"
    },
    {
      "unit": "2042-06-01-w1-r0-wave#W1 R0 P1",
      "kind": "notes",
      "mode": "continue",
      "anchor": 2,
      "reason": "the file states that it continues this Store’s current record; this Store checked its copies and its order",
      "kept": {
        "text": "Checked the heading"
      },
      "imported": {
        "text": "Checked the heading"
      },
      "command": "make-docs work evidence checkpoint 'W1 R0 P1' --note 'Checked the heading'",
      "currentChanged": false,
      "viewReason": "New note events append in source order regardless of lineage."
    }
  ],
  "changedUnits": [],
  "historyOnlyUnits": [],
  "summary": "Continuation describes what the file states, never proven history. Imported records bring no permission."
}
Work files wait for sync. Run: make-docs project checkpoint
```

## MD-3 · Check tool choices

Use a fresh `project` fixture. These records describe a simulated tool in a disposable Store. No external worker ran. Never use simulated proof on a live workflow. Create `docs/assets/project/factory/workflows/fixture-flow.md` with this body.

```md
# Fixture workflow

Type version: 1

## Roles

| Role | Job |
| --- | --- |
| builder | Build |
```

Add the following `factory` mapping to the existing project config, preserving its identity. This shows the valid starting values.

```json
{
  "factory": {
    "workflows": {
      "ship": {
        "type": "fixture-flow",
        "typeVersion": 1,
        "roles": {
          "builder": {
            "job": "Fix one issue",
            "capabilities": [
              "read-write-files"
            ],
            "returns": "Result and evidence",
            "context": [],
            "selection": {
              "provider": "fixture-provider",
              "model": "fixture-model",
              "effort": "standard"
            }
          },
          "fixer": {
            "job": "Fix one issue",
            "capabilities": [
              "read-write-files"
            ],
            "returns": "Result and evidence",
            "context": [],
            "selection": {
              "provider": "fixture-provider",
              "model": "fixture-model",
              "effort": "standard"
            }
          }
        },
        "finalEscalation": {
          "enabled": true,
          "selection": {
            "provider": "fixture-provider",
            "model": "fixture-model",
            "effort": "extended"
          }
        },
        "humanChannel": "wait-in-session"
      }
    }
  }
}
```

Save the following array and object as `tools.json` and `binding.json` respectively. In a fresh run use the actual listing time and proof time of the practice tool.

```json
[
  {
    "toolId": "tool-a",
    "expectedVersion": null,
    "kind": "agent-harness",
    "label": "Fixture tool",
    "state": "available",
    "reportedVersion": "1",
    "selectionCatalog": [
      {
        "provider": "fixture-provider",
        "model": "fixture-model",
        "efforts": [
          "standard",
          "extended"
        ],
        "source": "fixture-listing",
        "observedAt": "2026-12-13T09:16:59.515Z",
        "toolVersion": "1"
      }
    ],
    "capabilities": [
      "read-write-files"
    ],
    "proofs": [
      {
        "capabilityId": "read-write-files",
        "method": "Fixture write/read",
        "toolVersion": "1",
        "provedAt": "2026-12-13T09:17:00.182Z",
        "result": "proved",
        "notCovered": []
      }
    ]
  }
]
```

```json
{
  "roles": {
    "builder": "tool-a",
    "fixer": "tool-a"
  },
  "worktreeMethod": "none",
  "channelRef": null,
  "wakeMethod": "person",
  "wakeRef": null,
  "knownLosses": []
}
```

The harness registered the tool through `factory_tools_save`. The CLI equivalent and the setup commands for the assignment use the same practice project. Keep the returned claim ID private in `CLAIM_ID`.

```sh
make-docs lifecycle start --stage implementation --run-id run-1 --checkpoint fixture --repo-root . --json
make-docs work add 'Fix issue' --target-root . --json
make-docs work claim 1 --claimant foreman --expected-version 1 --task-handle run-1 --target-root . --json
make-docs factory tools save --tools-json tools.json
```

Set the builder model to `missing` for 10.

### 10 · Reject an unlisted model

```sh
make-docs factory workflow save ship --target-root . --binding-json binding.json
```

Exit code `1`.

```text
Refused for project project (8d2c58dd-f441-43a8-b3df-5441333cb95b). Selection for builder is not in the catalog.
Listed: fixture-provider / fixture-model. Efforts: standard, extended.
Next: Read the bound tool's listing and save its catalog.
Reason code: model-not-in-catalog. Nothing changed.
```

Restore `fixture-model` and set only the builder effort to `missing` for 11.

### 11 · Reject an unsupported effort

```sh
make-docs factory workflow save ship --target-root . --binding-json binding.json
```

Exit code `1`.

```text
Refused for project project (8d2c58dd-f441-43a8-b3df-5441333cb95b). Effort for builder is not supported.
Listed: fixture-provider / fixture-model. Efforts: standard, extended.
Next: Choose an effort listed for this selection.
Reason code: effort-not-supported. Nothing changed.
```

## MD-3 · Transfer a pattern

Restore `standard` and save the binding. The pattern case used a separate source with the same workflow. In the assignment project, run just the workflow save and proof steps before continuing to 13. The harness used `factory_workflow_save`, `factory_proof_save`, `factory_pattern_save` and `factory_pattern_export`. Equivalent preparation after a successful practice test follows. Set `PLAN_DIGEST` from workflow save and `PATTERN_ID` from pattern save.

```sh
make-docs factory workflow save ship --target-root . --binding-json binding.json --json
make-docs factory proof save ship --target-root . --outcome passed --test-task 'Write/read fixture' --plan-digest "$PLAN_DIGEST" --path worker --path review
make-docs factory pattern save --from-workflow ship --name Portable --target-root . --json
make-docs factory pattern export "$PATTERN_ID@1" --out portable.json
```

Copy only `portable.json` to a second initialized practice project. Run 12 there under its own home.

### 12 · Import the pattern in another installation

```sh
make-docs factory pattern import portable.json
```

Exit code `0`.

```text
Imported. Pattern fp-96503007-3468-49f0-9011-dc6cd0cd58cd, revision 1.
Patterns hold no tools, proofs, grants, final-attempt permission, or test results. To use it here, run make-docs factory workflow save <workflow> --pattern fp-96503007-3468-49f0-9011-dc6cd0cd58cd@1, then prove destination tools, save local grants if needed, and run the test task.
```

**Guide correction (c69b7680).** The old instruction omitted the required project selection. Review this command from the destination project. Use the import result for the pattern ID and revision. Review the plan before applying it.

```sh
make-docs factory workflow save ship --target-root . --pattern fp-96503007-3468-49f0-9011-dc6cd0cd58cd@1
```

## MD-3 · Stop one issue and reserve a final attempt

Return to the first factory project with its valid binding and passed practice proof. The assignment fixture used MCP to record a defects-found checkpoint (`work_evidence_checkpoint`, high finding `F1`, “First issue”). It reserved the builder with `factory_assignment_start` and recorded launching, running and returned through `factory_assignment_save`. Three cycles of needs-correction for F1, running and returned left version 13. Use the current assignment ID, its version and your private claim. These are commands at that boundary, not instructions to start a real worker.

### 13 · Request a fourth correction

```sh
make-docs factory assignment save fa-904d738dabab4a2c9290d1a34495e6d8 --target-root . --expected-version 13 --claim-id "$CLAIM_ID" --request-id fourth --status needs-correction --reason defects-found --findings F1
```

Exit code `1`.

```text
Refused for project project (8d2c58dd-f441-43a8-b3df-5441333cb95b). round-limit-reached: First issue reached 3 rounds. Escalate floor event 3. Nothing was saved.
Next: Pause this issue and report it to the owner once. Other issues can continue.
Reason code: round-limit-reached. Nothing changed.
```

The harness cancelled that returned assignment with reason `round-limit-reached`. The next requests use the current plan, binding digest and freshly observed final selection. Never copy a stale snapshot.

### 14 · Stop before an unapproved final attempt

```sh
make-docs factory assignment start 1 --target-root . --workflow ship --role builder --run-id run-1 --claim-id "$CLAIM_ID" --attempt final-escalation --findings F1 --snapshot-json '{"planRevision":1,"planDigest":"9c954d3f1b85ac1e9f18542561030ed5cd38b2dd5f584c7325401849c0e5f18c","bindingDigest":"a44f06340a3191867c79c7855729658aed679046cc80c841052f40751c8eb5f4","selection":{"provider":"fixture-provider","model":"fixture-model","effort":"extended"},"available":true,"catalogEntry":{"provider":"fixture-provider","model":"fixture-model","efforts":["standard","extended"],"source":"fixture-listing","observedAt":"2026-12-13T09:16:59.515Z","toolVersion":"1"}}' --request-id before-grant
```

Exit code `1`.

```text
Refused for project project (8d2c58dd-f441-43a8-b3df-5441333cb95b). No grant names the action final-escalation.
Next: Check for existing authorization first. If none applies, ask the owner once about a final attempt for F1 (3 rounds) with fixture-provider / fixture-model / extended. Save permission with make-docs factory workflow save before retrying.
Reason code: grant-missing. Nothing changed.
```

Only after explicit authorization for this practice issue, the harness saved a one-use grant through `factory_workflow_save`. Save this object as `grants.json` for the equivalent CLI operation.

```json
{
  "add": [
    {
      "action": "final-escalation",
      "scope": "once",
      "grantedBy": "Owner",
      "permittedSelection": {
        "provider": "fixture-provider",
        "model": "fixture-model",
        "effort": "extended"
      }
    }
  ]
}
```

```sh
make-docs factory workflow save ship --target-root . --request-id approve-final --grants-json grants.json
```

### 15 · Reserve the authorized final attempt

```sh
make-docs factory assignment start 1 --target-root . --workflow ship --role builder --run-id run-1 --claim-id "$CLAIM_ID" --attempt final-escalation --findings F1 --snapshot-json '{"planRevision":1,"planDigest":"9c954d3f1b85ac1e9f18542561030ed5cd38b2dd5f584c7325401849c0e5f18c","bindingDigest":"a44f06340a3191867c79c7855729658aed679046cc80c841052f40751c8eb5f4","selection":{"provider":"fixture-provider","model":"fixture-model","effort":"extended"},"available":true,"catalogEntry":{"provider":"fixture-provider","model":"fixture-model","efforts":["standard","extended"],"source":"fixture-listing","observedAt":"2026-12-13T09:16:59.515Z","toolVersion":"1"}}' --request-id after-grant
```

Exit code `0`.

```text
Reserved an assignment for task 1 (builder, part main) in project project (8d2c58dd-f441-43a8-b3df-5441333cb95b), checkout <practice>/factory/project.
Tool tool-a, status offered, under plan revision 1, lifecycle run run-1. Round count 3.
Final attempt reserved for F1. The grant was used. No tool has launched yet.
Assignment ID: fa-9d3e9b860c0f432fbb6358019310737c. Version 1.
```

## MD-3 · Recognize Store access failures

These independent fixtures each have the named access condition in place before the read. The harness simulated the same-process case with the caller PID. Use the read command for diagnosis. Leave lock files and permissions alone.

### 16 · Store readable with lock creation denied

```sh
make-docs factory tools list
```

Exit code `1`.

```text
Make Docs cannot access the Store at <practice>/factory/fixture-home/.make-docs/store-access.lock. This process needs read and write access to the Store directory and its SQLite support files. No project files changed. Only operation 'factory.tools.list' stopped. Independent Store-free work can continue. Next: Run the command where writes to the Store folder are allowed, or allow that folder.
```

### 17 · Other live writer

```sh
make-docs factory tools list
```

Exit code `1`.

```text
Make Docs waited 30 seconds to wait for Store maintenance at <practice>/access-17/fixture-home/.make-docs/removal.lock. Process 29526 is still active. Started 2026-12-13T09:18:30.190Z. No project files changed. Only operation 'factory.tools.list' stopped. Independent Store-free work can continue. Next: Wait and run again.
```

### 18 · Unverifiable owner

```sh
make-docs factory tools list
```

Exit code `1`.

```text
Make Docs cannot verify the Store owner at <practice>/access-18/fixture-home/.make-docs/removal.lock. The lease owner record is unreadable. No project files changed. Only operation 'factory.tools.list' stopped. Independent Store-free work can continue. Next: Run make-docs setup store check. Never delete the lock by hand.
```

### 19 · Unsafe link

```sh
make-docs factory tools list
```

Exit code `1`.

```text
Unsafe Store path: <practice>/access-19/fixture-home/.make-docs/removal.lock. Make Docs refused it. Symbolic links are not allowed for Store state. No project files changed. Correct the unsafe path and run the command again. Only operation 'factory.tools.list' stopped. Independent Store-free work can continue. Next: Restore access to the configured Make Docs Store, then retry only this operation.
```

**Guide correction (77c77e6f).** The unsafe path instruction is authoritative. The generic restore-access fallback now uses the specific action “Correct the unsafe path and run the command again.”

### 19b · Same-process lock

```sh
make-docs factory tools list
```

Exit code `1`.

```text
Make Docs waited less than 1 second to open a Store session at <practice>/access-19b/fixture-home/.make-docs/removal.lock. This process already owns the exclusive Store lock. No project files changed. Only operation 'factory.tools.list' stopped. Independent Store-free work can continue. Next: Finish the enclosing Store operation before opening another Store session. Never delete the lock by hand.
```

## MD-5 and MD-8 · Start, resume, change and end a scope

Use the `aurora` project with these two files. Sync once before starting.

```sh
wave=docs/work/2042-06-01-w1-r0-aurora
mkdir -p "$wave"
cat > "$wave/00-index.md" <<'INDEX'
---
title: "W1 R0 Aurora"
kind: "work"
status: "active"
coordinate: "W1 R0"
---

# W1 R0 Aurora
INDEX
cat > "$wave/01-first.md" <<'PHASE'
---
title: "Phase 1: First"
kind: "work"
status: "active"
coordinate: "W1 R0 P1"
---

# Phase 1: First

## Stage 1 - Build

### Tasks

- [ ] T1: Build the parser.
- [ ] T2: Write the writer.
PHASE
make-docs work sync --json
```

### 20 · Start a decision scope

```sh
make-docs decision scope start --request-id parser-start --request-json '{"name":"Parser layout","target":{"kind":"coordinate","coordinate":"W1 R0 P1"},"delegation":["design"],"alsoStop":["security"],"mode":"decision-log","end":[{"kind":"target-closed"}],"source":{"reference":"practice brief","summary":"Choose the parser layout","time":"2026-12-13T09:15:16.130Z"},"ownerLabel":"Owner"}'
```

Exit code `0`.

```text
decision-log for Parser layout until the target closes. I settle design. I still stop for security, mandatory stops.
```

Read the active scope ID and version using `make-docs decision scope show --active --request-json '{}' --json`. Substitute them below. An entry number and a scope version count different things.

### 21 · Log the delegated choice

```sh
make-docs decision log add ds-166684ab-a894-41f7-ab5a-3657fa10f717 --expected-version 1 --request-id layout --request-json '{"work":{"coordinate":"W1 R0 P1"},"subject":"Parser layout","background":"The guide has a narrow sidebar","pick":"Two columns","optionNotPicked":"One column","reason":"Keep the example next to its explanation","actor":{"kind":"agent","label":"Writer"},"stopSet":{"mandatory":[],"levelOne":[]},"basis":"scope-delegation","kind":"agent-decision","category":"design"}'
```

Exit code `0`.

```text
DL-2 saved.
```

### 22 · Record a change for future work

```sh
make-docs decision overrule ds-166684ab-a894-41f7-ab5a-3657fa10f717 DL-2 --expected-version 1 --request-id mobile --request-json '{"work":{"coordinate":"W1 R0 P1"},"subject":"Parser layout","background":"The guide has a narrow sidebar","pick":"One column","optionNotPicked":"Two columns","reason":"Fit narrow screens","actor":{"kind":"owner","label":"Owner"},"stopSet":{"mandatory":[],"levelOne":[]},"basis":"owner","basisSource":"practice brief","overruleEffect":"future-only"}'
```

Exit code `0`.

```text
DL-3 saved. One column (future-only).
```

### 23 · Resume work from the practice project

```sh
make-docs project checkpoint
```

Exit code `0`.

```text
Checkpoint: nothing is due. The work files and the work store match.
Checkout: <practice>/scope/aurora.
Ready work (1). Next:
  W1 R0 P1: Phase 1: First (docs/work/2042-06-01-w1-r0-aurora/01-first.md)
Claim the first one: make-docs work claim W1 R0 P1 --claimant <name> --expected-version 1
decision-log for Parser layout; ends: target-closed; 2 logged picks; stops: security; future choices: DL-3: One column.
```

### 24 · Change the stops

```sh
make-docs decision scope change ds-166684ab-a894-41f7-ab5a-3657fa10f717 --expected-version 1 --request-id stops --request-json '{"reason":"Ask before changing terminology","actor":"owner","alsoStop":["security","naming"]}'
```

Exit code `0`.

```text
Scope updated.
```

### 25 · Try to end an older scope version

```sh
make-docs decision scope end ds-166684ab-a894-41f7-ab5a-3657fa10f717 --expected-version 1 --request-id finish --request-json '{"reason":"Design recorded","actor":"owner"}'
```

Exit code `1`.

```text
scope-changed: Scope Parser layout is now at version 2. Run make-docs decision scope show --request-json '{}' and check the current authority before retrying. Nothing was saved.
```

### 26 · Read current authority

```sh
make-docs decision scope show --request-json '{"scopeId":"ds-166684ab-a894-41f7-ab5a-3657fa10f717"}'
```

Exit code `0`.

```text
Parser layout: active. Version 2. Mode: decision-log. Delegated: design. Stops: security, naming, mandatory stops.
```

### 27 · End the reviewed version

```sh
make-docs decision scope end ds-166684ab-a894-41f7-ab5a-3657fa10f717 --expected-version 2 --request-id finish --request-json '{"reason":"Design recorded","actor":"owner"}'
```

Exit code `0`.

```text
Scope ended.
Parser layout
Needs your decision
Check for pending stops outside this log.
Done, reversible
DL-2 — Parser layout · Pick: Two columns · Background: The guide has a narrow sidebar · Option not picked: One column · Reason: Keep the example next to its explanation · Superseded by DL-3.
DL-3 — Parser layout · Pick: One column · Background: The guide has a narrow sidebar · Option not picked: Two columns · Reason: Fit narrow screens · Effect: future-only · Reverse with an overrule of DL-3.
```

### 28 · Start a separate check-in scope

```sh
make-docs decision scope start --request-id wording --request-json '{"name":"Parser wording","target":{"kind":"coordinate","coordinate":"W1 R0 P1"},"delegation":[],"alsoStop":[],"mode":"check-in","end":[{"kind":"target-closed"}],"source":{"reference":"practice brief","summary":"Choose the parser layout","time":"2026-12-13T09:15:16.130Z"},"ownerLabel":"Owner"}'
```

Exit code `0`.

```text
check-in for Parser wording until the target closes. No choices are delegated. I still stop for mandatory stops.
```

Use the new scope ID for the revoke.

### 29 · Revoke before any choice

```sh
make-docs decision scope revoke ds-f0e4e2d1-56f1-40e0-991b-415288393f56 --expected-version 1 --request-id revoke --request-json '{"actor":"owner","reason":"The owner will handle wording"}'
```

Exit code `0`.

```text
Delegation revoked.
Parser wording
Needs your decision
Check for pending stops outside this log.
Done, reversible
No choices logged.
```

## MD-10 · Release one claim and review the next step

Use a new `atlas` project. The supported case has saved ownership proof from two previously reviewed checkout moves, first to `intermediate` and then back. In each moved folder use `make-docs project move preview --target-root .` and, with approval, the selected checkout ID, source root and review digest for `project move apply`.

Set up `harbor` separately in another practice installation. Preserve the original `atlas` folder as `saved-atlas` and put a copy of `harbor` in its former place. Return to the first home and run 30–32 from the replacement folder. Never change a project ID to create a collision. A general repair request gives no release permission.

### 30 · Review the claim before releasing this path

```sh
make-docs project release preview --target-root .
```

Exit code `0`.

```text
Path claim release: ready
This Store binds the folder to project 94e2dd52-339e-4767-8765-cc8e6e1f0616 (checkout b6e06487-1777-41a0-a3eb-c347b3605be6); the folder declares 1b41c386-6622-4944-b747-cde09e516e49. Release changes one path lookup and keeps every project record and file. Reclaim needs saved ledger and readable evidence, plus independent ownership proof at the new folder. Otherwise register separately. If you changed projectId in this folder's config by hand, do not release. Change it back instead. If the person's current instruction asks to release this claim, run in a terminal: make-docs project release apply --checkout "b6e06487-1777-41a0-a3eb-c347b3605be6" --review cb7aaa0cfd7a3caa982031e05f9deac7790d6ff17889cc2de234cf84a3d7faec --target-root "<practice>/release/atlas". Otherwise ask them.
```

### 31 · Try the same reviewed apply through authenticated MCP

```sh
make-docs mcp --profile setup
```

Send this `tools/call` through the SDK after connecting with the practice setup credentials. The server stays open across requests.

```json
{
  "name": "project_release_apply",
  "arguments": {
    "targetRoot": ".",
    "checkoutId": "b6e06487-1777-41a0-a3eb-c347b3605be6",
    "reviewDigest": "cb7aaa0cfd7a3caa982031e05f9deac7790d6ff17889cc2de234cf84a3d7faec",
    "allowWrite": true
  }
}
```

Exit code N/A for a tool call. MCP returned `isError: true`. The client closed the session after reading this text.

```text
{
  "code": "store-denied",
  "message": "This caller is not admitted to release project 94e2dd52-339e-4767-8765-cc8e6e1f0616, checkout b6e06487-1777-41a0-a3eb-c347b3605be6. Run this in a terminal: make-docs project release apply --checkout \"b6e06487-1777-41a0-a3eb-c347b3605be6\" --review cb7aaa0cfd7a3caa982031e05f9deac7790d6ff17889cc2de234cf84a3d7faec --target-root \"<practice>/release/atlas\"",
  "reason": "claim-holder-not-admitted",
  "nextAction": "This caller is not admitted to release project 94e2dd52-339e-4767-8765-cc8e6e1f0616, checkout b6e06487-1777-41a0-a3eb-c347b3605be6. Run this in a terminal: make-docs project release apply --checkout \"b6e06487-1777-41a0-a3eb-c347b3605be6\" --review cb7aaa0cfd7a3caa982031e05f9deac7790d6ff17889cc2de234cf84a3d7faec --target-root \"<practice>/release/atlas\""
}
```

The practice owner authorized release of this exact claim. Apply from a terminal only after verifying both IDs and the reviewed digest. Adoption is a separate decision.

### 32 · Release and read the separate adoption follow-up

```sh
make-docs project release apply --checkout b6e06487-1777-41a0-a3eb-c347b3605be6 --review cb7aaa0cfd7a3caa982031e05f9deac7790d6ff17889cc2de234cf84a3d7faec --target-root .
```

Exit code `0`.

```text
Path claim release: completed
Release ID: 5f34ba2d-a897-4a5d-b5e2-2e2cb62b38fd
Follow-up: portable-unregistered.
Project files: unchanged.
Current checkout: released.
Run make-docs setup --adopt to register this checkout.
```

Switch to `saved-atlas` in the same installation. For 33b the practice owner separately authorized reclaim of the verified checkout using the new move review.

### 33 · Review a supported reclaim in the moved folder

```sh
make-docs project move preview --source-checkout b6e06487-1777-41a0-a3eb-c347b3605be6 --target-root .
```

Exit code `0`.

```text
Checkout move: ready
Target: <practice>/release/saved-atlas
Project ID: 94e2dd52-339e-4767-8765-cc8e6e1f0616
Released checkout: b6e06487-1777-41a0-a3eb-c347b3605be6. Release ID: 5f34ba2d-a897-4a5d-b5e2-2e2cb62b38fd.
Available: yes
Review: 2d380c35282f8cd24577e5a781e56fc9d139c50f8e688ce78e5db99ce6118869
Next: Review the checkout, target and digest. Only with explicit approval, run make-docs project move apply --source-checkout "b6e06487-1777-41a0-a3eb-c347b3605be6" --source-release "5f34ba2d-a897-4a5d-b5e2-2e2cb62b38fd" --review 2d380c35282f8cd24577e5a781e56fc9d139c50f8e688ce78e5db99ce6118869 --target-root "<practice>/release/saved-atlas"
```

### 33b · Reclaim the verified checkout

```sh
make-docs project move apply --source-checkout b6e06487-1777-41a0-a3eb-c347b3605be6 --source-release 5f34ba2d-a897-4a5d-b5e2-2e2cb62b38fd --review 2d380c35282f8cd24577e5a781e56fc9d139c50f8e688ce78e5db99ce6118869 --target-root .
```

Exit code `0`.

```text
Checkout move: completed
Target: <practice>/release/saved-atlas
Project ID: 94e2dd52-339e-4767-8765-cc8e6e1f0616
Checkout ID: b6e06487-1777-41a0-a3eb-c347b3605be6
Project files: unchanged
Next: Continue setup for this target.
```

## MD-10 · Retained name and missing ownership proof

Start over with two independent projects both named `atlas`. Omit the earlier reviewed moves. Preserve the first folder as `saved-atlas` and copy the other project into its old location. Use the first home for 34–36. The practice authorization covers only the listed release. The name stays with the first project.

### 34 · Review a collision with the retained name

```sh
make-docs project release preview --target-root .
```

Exit code `0`.

```text
Path claim release: ready
This Store binds the folder to project 3f6886c4-1767-4c64-8772-18281682c24b (checkout a5d0a1bc-88f7-4fcd-8b9b-55d60aec3fcf); the folder declares 01901331-d83c-437a-9e79-5c6ecc447437. Release changes one path lookup and keeps every project record and file. Reclaim needs saved ledger and readable evidence, plus independent ownership proof at the new folder. Otherwise register separately. If you changed projectId in this folder's config by hand, do not release. Change it back instead. Project 3f6886c4-1767-4c64-8772-18281682c24b keeps the name atlas. If the person's current instruction asks to release this claim, run in a terminal: make-docs project release apply --checkout "a5d0a1bc-88f7-4fcd-8b9b-55d60aec3fcf" --review d670a02a3dd19920981852c6ccae509b0a1acaa692d5640c4894facd4c2c68c5 --target-root "<practice>/name/atlas". Otherwise ask them.
```

### 35 · Release the path while the name is held

```sh
make-docs project release apply --checkout a5d0a1bc-88f7-4fcd-8b9b-55d60aec3fcf --review d670a02a3dd19920981852c6ccae509b0a1acaa692d5640c4894facd4c2c68c5 --target-root .
```

Exit code `0`.

```text
Path claim release: completed
Release ID: e7b9dfaa-2d7a-4eb2-a251-08e946e96ebf
Follow-up: portable-unregistered.
Project files: unchanged.
Current checkout: released.
Adoption will stop on the name. Change or remove .make-docs/config.yaml field projectName, then run make-docs setup --adopt.
```

Switch to `saved-atlas`. Read the status even when the preview command exits successfully.

### 36 · Check a moved folder without prior ownership proof

```sh
make-docs project move preview --source-checkout a5d0a1bc-88f7-4fcd-8b9b-55d60aec3fcf --target-root .
```

Exit code `0`.

```text
Checkout move: blocked
Target: <practice>/name/saved-atlas
Project ID: 3f6886c4-1767-4c64-8772-18281682c24b
Released checkout: a5d0a1bc-88f7-4fcd-8b9b-55d60aec3fcf. Release ID: e7b9dfaa-2d7a-4eb2-a251-08e946e96ebf.
Available: no
Blocker: The source lacks a saved ledger or ownership proof.
Next: Checkout a5d0a1bc-88f7-4fcd-8b9b-55d60aec3fcf cannot be bound again here. Its records stay. To use this folder for project 3f6886c4-1767-4c64-8772-18281682c24b, register a separate checkout. Run make-docs project checkout preview --target-root "<practice>/name/saved-atlas".
```
