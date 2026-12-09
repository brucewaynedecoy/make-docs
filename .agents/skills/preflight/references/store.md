# Existing Make Docs Store

Use this reference only when the assignment needs saved lifecycle progress or resumes an existing run. It does not activate another skill. Short reviews need no saved run.

## Keep the Existing Boundary

Use supported Make Docs lifecycle operations. Let Make Docs resolve the normal Store path. Let the CLI resolve the project identity from its supported configuration and global Store. Do not create installation records, update Make Docs, write SQL, or add a state directory to make optional capture work.

Save only a short progress marker and references to existing evidence. Keep substantive decisions, requirements, and accepted outcomes in the applicable project documents. Keep worker status and task handles in the selected tool. Use its existing task history to recover permission and context. Do not store prompts, transcripts, task graphs, permission ledgers, or a hidden tracker in metadata. Leave metadata unused for this skill.

Use the installed CLI help and the applicable project instructions if a command or boundary is unclear. Follow the current assignment and approval scope for any repair or change to Make Docs. A missing capability is not permission to change the installation.

## Save and Read Progress

The CLI form is `make-docs lifecycle <verb> --repo-root <project>`. The same operations may be exposed through the active MCP tool. Use the actual tool schema. Do not treat the CLI version alone as capability proof.

| Need | CLI arguments after the common form |
| --- | --- |
| Find current runs | `list` has no further arguments. |
| Read a run | `show --run-id <id>` |
| Start a run | `start --stage <actual-stage> --checkpoint <short-progress>` |
| Save a checkpoint | `checkpoint --run-id <id> --expected-version <current-version> --checkpoint <short-progress>` |
| Pause or resume | `pause` or `resume`, with run ID and current expected version. |
| Link existing evidence | `attach-evidence --run-id <id> --expected-version <current-version> --evidence-id <id> --kind <kind> --project-path <relative-file>` |
| Finish the run | `complete`, `fail`, or `abandon`, with run ID and current expected version, only when the actual outcome calls for it. |

The table's first column names the need; each verb replaces `<verb>` in the common form. Supply arguments as separate values or quote them safely for the shell. Read the returned run ID rather than inventing a second identity system.

There is one `lifecycle` run type. Use its actual stage: `design`, `plan`, `prd`, `work`, `implementation`, `release`, `archive`, or `retrospective`. There is no `preflight` or `factory` stage. Do not create a run for an informal review merely to fit it to a stage.

A checkpoint is one string of at most 256 characters. For example: `Phase 4 import: implementation reviewed; owner review remains.` Use a recognizable work title or existing coordinate. Read the current version before a write. On a version conflict, inspect the changed run and reconcile the affected work; do not blindly retry.

Evidence is a bounded reference, not content. `show` returns links; read the actual sources before judging them. Use an existing project-relative evidence path, or `--external-reference <https-url>` instead of `--project-path`. External query strings and fragments are stripped; check that the saved link still identifies the evidence. Do not create operational note files just to attach them.

## Inspect the Result

A successful mutation returns `status: captured` and a Store receipt. Check the structured result and read back important changes. **Exit 0 alone is insufficient:** an unavailable Store can return `status: run-capture-unavailable` with no save. Report that outcome. Do not retry automatically or create a fallback store.

Capture failure need not stop repository work that does not require capture. If durable recovery is essential and unsupported, pause that part and explain the gap. Never claim state was saved or work accepted without the relevant evidence.

On resume, compare the checkpoint with current documents, files, and task history. A saved status is not permission. If those sources cannot recover an essential decision or assignment, report what is missing instead of extending storage.

## Capability and Failure Limits

Check the available CLI or tool schema in the current environment. Past checks in another repository do not prove present capability. If the CLI is absent or optional capture fails, report that no state was recorded and continue ordinary work that does not require it. Do not write directly to the Store, queue a future capture, or create local operational state.

Installation, upgrade, migration, and other managed CLI writes require their Store records. Those operations must stop safely when the required records cannot be saved. Optional lifecycle capture does not weaken that rule.

## Harness Access Without the CLI

Without the CLI, never write or copy an MCP connection key. Never add a `make_docs` table or definition or a second Make Docs server entry when one exists in any form. Report whether the entry is missing, owned and current, owned and needs an update, changed by the person, untrusted, malformed, or unsupported. Name the native file and line when known, explain the problem in plain words, and ask the person to run `make-docs setup system` to review the safe next step. Offer no manual paste for an occupied entry. A normal path update keeps a valid key for this Store and harness; a key change must explain why and say to restart the client. Changes to these rules require review of both this guidance and the shared CLI/MCP setup planner.

## Decision authority

Follow `make-docs://system/reference/decision-authority.md` for bounded scopes and the decision log. Repeat clear scoped owner words once; do not ask to confirm them. Read effective status and governing scopes before relying on delegation. The most specific scopes govern; incomparable delegations intersect and every applicable stop applies. A scope never grants permission or demotes lifecycle approvals, wave owner gates, or factory floor events. Routine choices retain their existing authority. Record owner answers with their source; existing-authority entries name their source. Ended or revoked delegation never returns after a target reopens.

A capture failure stops only capture. Continue independently authorized work, keep the entry and end report in the conversation, and say once that durable capture was unavailable. Without the CLI, write no local operational file and never claim a Store record exists. On resume, read scopes and logs first; never infer scope state from an unreadable Store. At end, report results, open owner decisions, reversible picks with background, options not taken, reasons and reversal, then convenience picks with redo cost. Overrules require an explicit effect; only named rework units get findings.
