---
title: "Work Tracker Gaps Wave Proposal"
date: "2026-12-01"
kind: "reference"
status: "draft"
---

# Work Tracker Gaps Wave Proposal

**Proposal only. Not scheduled, not decided, not committed.** Nothing here changes a PRD, a plan, a work backlog, the register, or any code. This file is seed material for Tyler to approve, reshape, or drop. It follows the pattern of the W35 roadmap seed, `docs/assets/project/2026-11-27-checkpoint-events-and-store-first-roadmap.md` (in PR #69, not yet on `main`; link it by relative path once it merges): a dated, non-authoritative asset that becomes authority only when it lands in a design, a plan, a PRD, and a work backlog.

**Wave number caveat.** The `W36` number below holds only while PR #69 stays W35 and no other Wave opens first. Recheck it at plan time.

Written 2026-12-01 from `main` at `b50f9d4` (merge of PR #68) and the W35 branch of draft PR #69. Every repo path below is relative to the repo root and was read, not recalled.

## Proposed Wave Id

**`W36 R0` (proposed).** Mark it `W?? (proposed)` until a plan opens it.

How the number was checked:

| Place | Highest Wave | Evidence |
| --- | --- | --- |
| `main` (`docs/plans/`, `docs/work/`) | W34 | `docs/plans/2026-11-23-w34-r0-skill-scripts-into-the-cli` is the last plan. PRs #67 and #68 are merged. |
| Open PR #69 (`docs/w35-store-authority-and-agent-reminders`) | W35 | `docs/plans/2026-11-27-w35-r0-agent-checkpoints-and-triggers/` and the matching work directory. It also uses decision D-082. |
| Other open branches | None | Only Dependabot branches remain. |

So the next free Wave is W36, but only while PR #69 stays W35 and no other Wave opens first. Recheck with the wave-model scan at plan time ([wave-model.md](../../../.make-docs/system/references/wave-model.md), Decision Procedure step 2).

The decision procedure also says to ask the owner when an unfinished Wave could absorb the outcome. W35 R0 is unfinished, but its outcome (checkpoints and triggers) is a different outcome from every gap here, so this is new work, not an extension. Gap 6 reworks how W32 R0 and W29 R0 handled the schema upgrade. It adds a capability they did not promise, so it still passes the outcome test. A Revision (`R1+`) is not warranted, because no completed phase must be redone. See [Split option](#split-option) for a smaller shape.

Numbers this proposal would take if approved (all provisional, assigned at adoption):

| Kind | Latest used (main / W35 branch) | Proposed |
| --- | --- | --- |
| Decisions in `docs/prd/03-open-questions-and-risk-register.md` | D-081 / D-082 | D-083 onward |
| Open questions | Q-026 / Q-027 | Q-028 onward (one per open design question below that Tyler leaves open) |
| Risks | R-038 / R-052 | R-053 onward |
| PRD file | 53 | 54, `docs/prd/54-work-tracker-gaps.md` (new subject), plus in-place updates to PRDs 52, 38, 25, 39, 24 |
| Requirement IDs | `R-WORK-STORE-n`, `R-WORK-QUEUE-n`, `R-WORK-SYNC-n`, `R-WORK-URI-n` in PRD 52 | `R-TRACKER-<AREA>-n` in PRD 54, for example `R-TRACKER-TYPE-1`, `-ASSIGN-`, `-EVENT-`, `-WEB-`, `-ADOPT-`, `-UPGRADE-` |
| Store schema | v9 on main and on the W35 branch | v10 (provisional; W35 adds no migration today) |

## Goal

Make the Work Store a good **shared, local tracker for Tyler and his AI agents**, in a way that keeps what Make Docs already does better than the lightweight trackers (phases, dependencies and gates, the ready queue, claims, multi-project URIs, CLI and MCP parity), and closes six gaps:

1. an editable local web view with list and Kanban toggles;
2. categories or types on items;
3. standing assignees with a managed list of agents;
4. a way for agents and bots to react to changes (change log, subscription, SSE, or webhooks);
5. a lighter adoption path for projects with no make-docs docs or Store binding;
6. a safer Store upgrade story.

## Non-Goals

- Not a hosted or multi-user SaaS tracker. Local first. Any network listener binds to loopback by default.
- Not a replacement for W/R/P. Phases, dependencies, gates, and the ready queue stay the base. New fields are additive.
- Not connections to other trackers. The `work.tracker` contract from W29 stays as is. This proposal does not add a Backlog.md, Flux, or IssueDeck adapter.
- Not the "server" or "gateway" of the W35 roadmap (`docs/assets/project/2026-11-27-checkpoint-events-and-store-first-roadmap.md`, in PR #69) as a whole. Gap 1 needs a local HTTP surface. This proposal asks whether that is the same server (Q1 below) and does not design the wider server.
- Not Store-first designs, plans, and archives. Work records only.
- Not a change to the claim lease rules (30-minute default, takeover handle check). Assignees are a separate, standing concept next to claims. The one possible exception is the person override in Q3. Today the Store refuses it (R-WORK-QUEUE-8, R-WORK-QUEUE-10), so it is in scope only if Tyler chooses it.
- No code, no migration, no PRD edit now.

## What Exists Today (Base to Keep)

| Strength | Where it lives |
| --- | --- |
| W/R/P units: wave, revision, phase, stage, task, quick item | `packages/cli/src/store/work-store-schema.ts` (`work_units.kind`), [PRD 52](../../prd/52-work-store-and-work-queue.md) |
| Dependencies, gates, blockers | `work_dependencies`, `gates_json`, `blockers_json` in the same schema |
| Ready queue (`work next`) with a reason for each waiting unit | `packages/cli/src/operations/work/work-queue/readiness.ts`, design [Work Store](../../designs/2026-11-21-work-store.md) |
| Claims as leases, with a takeover handle check | `work_claims`, `WORK_CLAIM_POLICY` in `packages/cli/src/operations/work/work-store/catalog.ts` (`defaultTtlSeconds: 30 * 60`), R-WORK-QUEUE-6 to -10 |
| Multi-project URIs | `make-docs://project/<project>/tasks/<n>` and `.../backlog/W29/R0/P1/T3`, R-WORK-URI-1 to -7, `operations/work/work-store/project-uri.ts` |
| CLI and MCP parity | One operation registry (`packages/cli/src/operations/registry.ts`, `name-catalog.ts`). `work_status` to `work_add` MCP tools in the `backlog` and `workflow` profiles. [Twins guide](developing-deterministic-agentic-twins.md). |
| Two-way repo copy with a conflict stop | R-WORK-SYNC-*, `operations/work/work-store/sync.ts`, `work.projection` config |
| Store safety: write guard, backup before migration, newer-schema refusal | `packages/cli/src/store/database.ts` (`storeWriteGuardStatements`, `createVerifiedStoreBridgeBackup`, `StoreSchemaNewerError`) |
| A work-free adoption of the Store: a Store-less project keeps `docs/work/` as the authority | R-WORK-STORE-2, `operations/work/work-queue/files-fallback.ts` |

## Comparison Tools (Verified Against Public Pages on 2026-12-01)

Dev Projects supplied the one-line comparisons. I checked each against the tool's public page. Where a page differs from the summary, it is flagged. Nothing else about these tools is claimed here.

| Tool | Source | What the page shows | Differs from the hand-off? |
| --- | --- | --- | --- |
| Backlog.md | [github.com/MrLesk/Backlog.md](https://github.com/MrLesk/Backlog.md/) and its [CLI instructions](https://github.com/MrLesk/Backlog.md/blob/main/CLI-INSTRUCTIONS.md) | Markdown task files, terminal Kanban (`backlog board`), local web UI (`backlog browser`, binds `127.0.0.1:6420` by default, drag and drop, task edit forms, "real-time updates across all views"), MCP, assignees and labels, `task_list` filters by assignee, labels, status, milestone. Milestones and dependencies. | The README lists no webhooks, which agrees. It does show a web UI with real-time updates, so "no live UI" would be wrong. |
| Flux | [github.com/sirsjg/flux](https://github.com/sirsjg/flux) | Tasks in one JSON file synced through a git branch, multi-project Kanban, epics, task dependencies, P0 to P2 priorities, `flux ready`, CLI with MCP parity, MCP with 25+ tools including webhooks, signed and retried webhooks, SSE live updates, task comments as agent memory, local server locked when exposed beyond localhost. | The page shows priorities and SSE, which the hand-off did not mention. I found no category or type field on its page, which agrees with "no categories". |
| IssueDeck | [github.com/xq520mmy/IssueDeck](https://github.com/xq520mmy/IssueDeck) | FastAPI plus SQLite, dashboard with list and Kanban, per-project `kinds`, statuses, custom fields, relationships (`blocks`, `blocked_by`), signed lifecycle webhooks, Agent Work Sessions (which agent works on which item), MCP over a separate stdio process that calls the REST server, token scopes (`read`, `agent`, `admin`). | The page shows Work Sessions and relationships, which the hand-off did not mention. I found no phase concept, which agrees. |

Takeaway used below: all three put a loopback web UI, a type or kind or label field, and an assignee or agent identity on the first screen. Two have signed webhooks. None of the three has phases with gates and a ready queue that checks them, which is what Make Docs keeps.

## Gap 1: Editable Local Web View With List and Kanban Toggles

**Current state.**

- Reading is by CLI, MCP, and URI. The `backlog review` command and the live MCP App (design [Live Backlog Review MCP App](../../designs/2026-09-24-live-backlog-review-mcp-app.md), W25 R0; widget code in `packages/cli/src/mcp/widget/`) show a review of the backlog. The static report is a single HTML file ([2026-09-18-w23-r0-backlog-review-report-prototype.html](2026-09-18-w23-r0-backlog-review-report-prototype.html)). The widget refreshes and sends bounded requests to the connected agent. It does not edit work records.
- The MCP server is stdio only (`packages/cli/src/mcp/server.ts` uses `StdioServerTransport`). Make Docs has no long-running process today.
- Writes exist as operations. `work report`, `work claim`, `work release`, and `work close` change an existing unit, each with an `expectedVersion` check. `work add` creates a quick item and has no version check, because no unit exists yet.

**Proposed approach.**

- A command that starts a **loopback-only** HTTP server over the same operation registry, for example `make-docs work serve` (name to settle in the W33 command tree; MCP twin: a `work_serve_status` read tool that reports the address and state, since a stdio tool cannot host the listener itself). No second implementation path: the web view calls the same typed operations as CLI and MCP, the way W24 and W25 shared one tool path.
- Views: a list view and a Kanban view with a toggle. Kanban columns are the work statuses already in the schema (`draft`, `open`, `in-progress`, `blocked`, `closed`). Filters by project, category (gap 2), assignee (gap 3), and readiness.
- Edits go through existing writes. Edits to an existing unit send its expected version. Creating a quick item calls `work add`, which has no version check.
- Card moves map to operations. A move to `open`, `in-progress`, or `blocked` calls `work report`. A move to `closed` calls `work close` and asks for the outcome (`done`, `cancelled`, or `superseded`). No operation sets `draft` today, so the `draft` column is read-only.
- Edits to file-backed units flow to `docs/work/` through the existing two-way sync, but only for fields the file format can show. A status the file cannot show (such as a task's `in-progress`), progress notes, blocker and gate changes stay in the Store only (R-WORK-QUEUE-8). The view must show which edits are Store-only. The file format and conflict stop stay as W29 defined them.
- Claims: R-WORK-QUEUE-8 says a unit with a live claim changes only through its holder. The web view must show the claim and refuse or route the edit. See Q3.
- Safety: bind `127.0.0.1` only, a per-run token, Host and Origin checks against DNS rebinding, no CORS, CSRF protection on writes, and the existing Store write permission model. Never serve claim IDs (R-WORK-QUEUE-19).
- Live updates for the open page come from the change log (gap 4), through SSE.
- Agent form (twins guide, rule 3): a short reference section stating that without the CLI there is no web view, and what an agent can do instead (the URI reads and `docs/work/` files). The twin of a UI is thin, and the proposal says so rather than inventing one.

**Rough phases.** Read-only list and Kanban over existing reads. Then edits for status, quick-item create, and notes. Then claims and conflict display. Then SSE.

**Risks.** A long-running process is new for Make Docs (start, stop, port, failure). The W35 roadmap already names this under "The server". Q1 asks whether to share one design.

## Gap 2: Categories or Types on Items

**Current state.**

- `work_units.kind` is the structural kind (`wave`, `revision`, `phase`, `stage`, `task`, `quick-item`), not a category. There is no category, label, or priority column (`packages/cli/src/store/work-store-schema.ts`).
- A quick item has a title, an optional body, and a link to the request (`WorkAddRequestSchema` in `operations/work/work-store/schemas.ts`; `work add` input in `operations/work/work-queue/operations.ts`).
- Quick items live only in the Store, with no repo copy (R-WORK-QUEUE-3), so a new field on them cannot break the `docs/work/` byte-for-byte round trip. File-backed units are different: R-WORK-STORE-8 keeps the file format fixed.

**Proposed approach.**

- Add a `category` to quick items first (a short slug such as `bug`, `research`, `work`, `idea`, `chore`). Store column in schema v10, with an R-MIN row in [PRD 38](../../prd/38-global-store-and-project-state.md) before the column exists, as W23 R0 P5 and W29 R0 P2 did.
- A managed category list per project, as config intent in `.make-docs/config.yaml` (for example `work.categories`), under [PRD 24](../../prd/24-project-configuration-and-convention-overlay.md) rules (config holds intent only, no state). Defaults ship with Make Docs. An unknown category is refused with the list of valid ones.
- `work add --category`, `work report --category`, `work next --category`, and a `tasks` URI filter. MCP tools get the same fields. The `tasks` URI renderer stays single (R-WORK-URI-7), now showing the category.
- File-backed units (waves to tasks): out of the first slice. They would need a file syntax that round-trips. See Q4.

**Rough phases.** Record model and rule catalog entry. Schema column and Store service. Operations, filters, CLI and MCP parity. Agent twin text in `make-docs://system/reference/work-store.md`.

## Gap 3: Standing Assignees With a Managed List of Agents

**Current state.**

- A claim names a `claimant` (free text, 1 to 256 characters) and has a time limit. Default 30 minutes, 20 minutes to 24 hours (`WORK_CLAIM_POLICY`, R-WORK-QUEUE-7). One live claim per unit (`work_claims.unit_store_id UNIQUE`). An expired claim is taken over only after a task handle check.
- Nothing validates `claimant` against a list. Nothing records who a unit **belongs to** between claims. `work next` does not filter by person or agent.
- The factory already has a machine tool registry (`factory_machine_tools` with `tool_kind` including `agent-harness`, in `packages/cli/src/store/factory-store-schema.ts`, design [Factory](../../designs/2026-11-21-factory.md)). It is opt-in, proof-gated, and about launching workers, not about who owns work.

**Proposed approach.**

- A **managed assignee list**: an entry has a short id (`claude`, `codex`, `grok-bot`, `tyler`), a display name, a kind (`agent` or `person`), and optional aliases. The list lives in the Store (machine-wide or per project, see Q5) and can be seeded from config intent.
- A **standing assignee** on a unit (quick items first; see Q4 for file-backed units). It is independent of claims. A claim is "I am working on it now, and my lease runs out". An assignee is "this is theirs".
- Commands: `work assign <unit> --to <id>`, `work unassign`, `work assignee add | list | remove`, `work next --assignee <id>`, and a `make-docs://project/<project>/assignees/<id>/tasks/` read. MCP twins for each. A chat answers "tasks assigned to X" with one call.
- Claims and assignees interact by a small rule set that Tyler must choose (Q6): for example, a claim by someone other than the assignee warns, or is refused unless forced.
- `claimant` can be checked against the list in a strict mode, off by default so existing callers keep working.

**Rough phases.** Rules and record model. Schema (assignee table, unit column) and Store service. Operations and filters. Claim interaction. Agent twin and parity fixtures.

## Gap 4: Webhooks, Change Subscription, or SSE

**Current state.**

- No webhook or subscription exists. I searched `docs/` and `packages/cli/src` for "webhook" and found only an unrelated evidence line (`docs/work/2026-11-21-w30-r0-factory/evidence.md`).
- Make Docs has no change feed. Each command syncs at start (R-WORK-SYNC). The W35 branch adds six checkpoint **event names** (`session-start`, `files-changed`, `turn-end`, `commit`, `branch-change`, `phase-closed`), but those fire a checkpoint command. They are not notifications of work changes.
- The W35 roadmap seed lists a config-driven event registry as its first item, with a safety rule that the registry names only Make Docs operations, never a free shell command.

**Proposed approach (lowest risk first).**

1. A **change log**: an append-only table of work events with a monotonic sequence number (`unit-created`, `unit-updated`, `status-changed`, `claimed`, `released`, `closed`, `assigned`, `sync-imported`, `sync-conflict`, and so on). The Store service appends one in the same transaction as each write. This is the one piece every later form needs.
2. A **pull** command and tool: `work events --since <sequence>` with filters, and the MCP twin `work_events`. It works with stdio MCP and no server. An agent that checkpoints (W35) can poll it. This alone lets "agents and bots react to changes" without a listener.
3. A **stream**: `work watch` prints events as lines until stopped, and the web server (gap 1) exposes the same log over **SSE** with `Last-Event-ID` resume.
4. **Webhooks**: a subscription list in the Store (URL, event filter, a secret held outside the project, signing with HMAC-SHA256), an outbox table, and delivery with retry. Because the CLI is short-lived, delivery needs a deliverer: either the web server process, a `work webhooks deliver` run by a scheduler or checkpoint, or both. The W35 rule "a trigger never blocks or fails the action that fired it" would apply.
5. Security: loopback and private-address rules for targets (SSRF), no secrets in config or logs (Make Docs already keeps never-log lists for factory records), `https` or loopback only by default, and a per-subscription kill switch.

**Open dependency.** The change log and the W35 event list should share names and a registry. Q2 asks how.

**Rough phases.** Event model and rules. Schema and append. Pull tools. Watch and SSE. Subscriptions and outbox. Delivery and security review.

## Gap 5: Lighter Adoption Path for Projects Without Make-Docs Docs or a Store Binding

**Current state.**

- Work commands find their project through `.make-docs/config.yaml` and its project ID (`resolveProjectIdentity` in `packages/cli/src/store/project-identity.ts`, used by `writeWorkStore` for `work add`). A folder with no config is `no-manifest` and has no project.
- Binding a project to the Store is a `make-docs setup` job: managed routers, `docs/` layout, harness access. For someone who only wants a tracker, that is heavy. PR #68 now writes `projectName` into a new project's config at setup, which helps URIs but still starts from setup.
- Without a usable Store the only authority is the `docs/work/` files, and quick items cannot be added at all (R-WORK-QUEUE-3, `files-fallback.ts`).
- Every project URI already names its project and nothing resolves from the current folder (R-WORK-URI-1). That is the hook for a folder-free project.

**Proposed approach.** Two layers, either or both (Q7).

- **A. Store-only tracker project, no files.** `make-docs work project add <name>` registers a project in the Store (the `project_register` table from W32 already holds `project_id` and a unique `project_name`). Work operations accept `--project <name>` (and the MCP tools a `project` argument) instead of a folder. No `docs/`, no routers, no config in any repo. Quick items, categories, assignees, events, and the web view all work against it.
- **B. Minimal binding for a folder.** `make-docs work init` writes only a small `.make-docs/config.yaml` (project ID, project name, `work.projection: off`) and nothing else. It never creates `docs/` or routers. A later full `setup` upgrades it in place.
- A short user guide, `docs/assets/user/`, "Use Make Docs as a tracker only", and a ten-line snippet an agent can paste into any project's `AGENTS.md` that names the project URI and the three commands to use. The twin rule applies: the agent form says what to do when there is no CLI (nothing durable; use the files of the project).
- Boundary kept: a project with a configured Store is not required to adopt docs, and a project with docs is not required to enable the tracker.

**Rough phases.** Contract (what a tracker-only project is and is not). Project add and `--project` resolution. Optional minimal init. Guide and agent snippet. Acceptance on a fresh folder with no git.

## Gap 6: Safer Store Upgrade Story

**Current state.**

- The Store is one machine-wide SQLite file. `CURRENT_STORE_SCHEMA_VERSION = 9` in `packages/cli/src/store/database.ts`. Migrations are append-only and each runs in one transaction with the version bump.
- Before a migration, a verified backup is written next to the database (`createVerifiedStoreBridgeBackup`, name `store.db.bridge-v<from>-to-v<to>-<uuid>.backup`). A receipt row records the migration. Mode `0600` (R-WRITE-GUARD-5).
- A newer schema is refused by an older CLI: `StoreSchemaNewerError`, `schema-newer`, "The Store uses schema version N, but this CLI supports up to version M." So a machine that upgrades from schema 6 to 9 through any 2.1 CLI command locks out every 2.0.x CLI on that machine, for **all** projects, because the Store is machine-wide.
- The way back is manual: restore the backup file. That also drops every write made since the upgrade, such as work store records and claims. The W32 R0 maintenance design describes backing up and "how to restore it" for `setup store clean`, but there is no `restore` operation in the registry (`setup.store.check` and `setup.store.clean` only; `packages/cli/src/operations/name-catalog.ts`).
- `work export` can write work as files, but only to a new folder (R-WORK-STORE-10), and it has no Store-wide or factory export.

**Proposed approach.** A bundle of small, separately reviewable pieces (Q8 picks the depth):

- **Preview.** A read-only `setup store check --upgrade` (or `setup store upgrade --plan`) that says: current and target schema, what each pending migration adds, the backup path it would write, which projects and tools are affected, and the plain sentence "2.0.x CLIs cannot read this Store afterward." An explicit confirmation before a first migration in interactive use. Non-interactive runs need a flag, as `setup store clean` needs `--yes`.
- **Named, tested restore.** `setup store restore` (CLI and MCP twin) that lists the verified backups, shows what would be lost (rows written after the backup), and restores one after a fresh backup of the current file.
- **Portable archive.** `setup store export` and `import` of the project data that the Store alone holds (work units, claims, assignees, events, factory records), in a versioned, human-readable form. This makes a downgrade a documented path: export, restore the old Store, keep the archive. It also supports the case where repo copies are off and the Store is the only copy (W29 consequence).
- **Additive-only rule and compatibility window.** A written rule that migrations from now on only add tables and columns, plus a stated support window for how many older CLI versions can still **read** the Store. This needs a design decision, because older CLIs refuse any newer schema by design, and the shipped 2.0.x CLIs cannot be changed. Options are in Q8.
- **Warn at the edge.** When a project's declared tool version or last-seen CLI is older than the Store schema, `setup status` says so.

**Rough phases.** Rules and options settled. Preview. Export and import. Restore. Window and guard rules. Acceptance with a real 2.0.x binary against a v9 and v10 Store.

## Cross-Cutting Rules

- **Twins.** Each new command has an operation id, a CLI path, an MCP tool, and an agent form in `make-docs://system/reference/work-store.md` or a new reference. A rule catalog entry on each side, and a parity fixture, as W29 R0 P5 did (the `WORK-RULE-nnn` catalog). A change to one triggers review of the other ([twins guide](developing-deterministic-agentic-twins.md)).
- **Store safety.** Every new table has write guard triggers, an R-MIN row first, an append-only migration, and the existing backup. No second database file (W29 design rejected one; Q8 notes the one case where Tyler may want to reopen that).
- **No Store, no loss.** A project can use Make Docs without Store access. New features say plainly what they do without a Store, which for most of them is nothing.
- **Human Experience Intent.** The design must state `Impact: direct`, the maintainer and owner as affected humans, plain promises (for example "ask for the tasks assigned to Claude and get a list in one call"), and the complexity kept out of the human path. Evidence: a person who has not read the design runs the web view, assigns an item, and sees an agent react to it.
- **Performance.** Event append, change-log reads, and the web view on a large backlog are performance candidates. Existing note: the sync check costs about 250 ms for 463 work files (`PERF-004-R1`). A watcher or web view that polls makes the "fast path" question from W29 current again.
- **Files stay compatible.** Nothing changes the `docs/work/` format for teammates without the new fields.

## Rough Phases for the Whole Wave

| Phase | Name | Covers | Depends on |
| --- | --- | --- | --- |
| P1 | Contract, record model, rule catalog | Categories, assignees, events, project-only mode, upgrade rules; R-MIN rows; fixtures; decisions from the open questions | Tyler's answers |
| P2 | Upgrade safety first | Preview, restore, export and import, compatibility rule (gap 6) | P1 |
| P3 | Schema v10 and Store service | Category and assignee columns, assignee list, event log tables, write guards | P1, P2 (so the first upgrade to v10 uses the safer path) |
| P4 | Categories and assignees | Operations, filters, URIs, CLI and MCP parity (gaps 2, 3) | P3 |
| P5 | Change log and pull | `work events`, `work watch` (gap 4, forms 1 to 3 without a server) | P3 |
| P6 | Tracker-only adoption | `work project add`, `--project`, optional minimal init, guide (gap 5) | P3 |
| P7 | Local web view | Loopback server, list and Kanban, edits, SSE (gap 1) | P4, P5, Q1 |
| P8 | Webhooks | Subscriptions, outbox, delivery, security review (gap 4, form 4) | P5, P7 or a deliverer |
| P9 | Agent twins, parity, acceptance | Reference text, package and installed proofs, no-Store run, Human Experience review | All |

Putting upgrade safety at P2, before the schema moves again, is deliberate: this Wave would otherwise repeat the one-way move that gap 6 complains about.

### Split Option

The Wave is large (nine phases, a new HTTP surface, a new network feature). A cleaner shape, if Tyler prefers smaller Waves (the wave model allows small Waves):

- **W36 R0, tracker data:** P1 to P6 and P9 for them (categories, assignees, change log and pull, tracker-only adoption, upgrade safety). No new listener.
- **W37 R0, tracker surfaces:** the web view and webhooks, designed together with the server that the W35 roadmap plans (Q1).

## Open Design Questions for Tyler

Each question has a recommended default. Tyler said earlier to go with recommendations on settled questions, but none of these has been decided, so they are listed once, here.

1. **Same server or separate?** The W35 roadmap plans a server that serves interactive apps and dashboards from Store data. Should the editable web view, SSE, and webhook delivery be that server (design it first or together), or a small standalone `work serve` now that the roadmap server may later absorb? *Recommended: a small standalone, loopback-only `work serve` now, with an interface the roadmap server can adopt, so gap 1 does not wait.*
2. **One event system or two?** W35 adds six checkpoint events and the roadmap proposes a config registry. Should work-change events (the new change log) use the same event names and registry, or stay a separate Store log with its own names? *Recommended: a separate append-only Store log now, with names chosen to be mappable to the roadmap registry later.*
3. **Who may edit a claimed item in the web view?** R-WORK-QUEUE-8 lets only the claim holder change a claimed unit. Should a person in the web view be able to force-release or edit a claimed item (with a visible override record), or must they wait for expiry? An override changes the claim rules (R-WORK-QUEUE-8, R-WORK-QUEUE-10), so choosing it moves that change into scope. *Recommended: allow an explicit, logged person override that releases the claim, never a silent edit.*
4. **Which units get categories and assignees?** Quick items only (Store-only, no file format risk), or also waves to tasks (which need a syntax that round-trips in `docs/work/`)? Also one category per item, or several labels? Is priority wanted? *Recommended: quick items first, one category per item, no priority field yet, file-backed units in a later Revision after a syntax is approved.*
5. **Where does the assignee list live?** Machine-wide (the same `claude` and `codex` everywhere), per project, or machine-wide with per-project overrides? Should it reuse the factory's `factory_machine_tools` registry or be a small separate list? *Recommended: machine-wide list with optional link to a factory tool id, separate from factory so the tracker works without the factory.*
6. **How do claims and assignees interact?** Should a claim by someone other than the assignee warn, refuse, or pass? Should `work next` prefer the caller's assigned items? *Recommended: warn and show the assignee, refuse only with a setting turned on.*
7. **Tracker-only adoption: files or no files?** Store-only projects named by `--project` (no folder at all), a minimal config file, or both? *Recommended: both, with the minimal file as the default for a folder, and Store-only for chat and bot use.*
8. **How far should the upgrade story go?** (a) preview, named restore, and clear wording only; (b) also an export and import archive; (c) also a real downgrade command; (d) also a compatibility window rule, or moving the tracker tables into a separate database file so a 2.0.x CLI can still read the installation Store. Option (d)'s separate file reverses a W29 design rejection, so it needs an explicit decision. *Recommended: (b), with the additive-only rule, and no downgrade command or second database file.*
9. **Webhook safety stance.** Loopback and HTTPS only, or allow any URL? Where do secrets live? Is delivery allowed only while the server runs, or also from checkpoints? Should webhooks be dropped from this Wave and left to the pull and SSE forms? *Recommended: pull and SSE in this Wave; webhooks in the second Wave with loopback and HTTPS only, secrets outside the project, delivery from the server process.*
10. **One Wave or two?** Keep one W36 R0 with nine phases, or split as above. *Recommended: split.*
11. **Name and place of the commands.** `work serve`, `work assign`, `work events`, `work project add` are working names. They need a place in the W33 command tree and tool names ([design](../../designs/2026-11-22-command-tree-and-tool-names.md)). *Recommended: settle in the design phase, not now.*
12. **Release target.** The Store would move to v10 and add a listener. Is that a 2.2.0 minor or later? *Recommended: 2.2.0 or later, not 2.1.x.*
13. **Do the comparison tools matter beyond ideas?** Should any of them become a tracker connection under `work.tracker`, or is borrowing ideas enough? *Recommended: ideas only for now.*

## Where This Lands If Approved

Per repo conventions (read from `AGENTS.md`, `docs/AGENTS.md`, `docs/designs/AGENTS.md`, `docs/assets/AGENTS.md`, and the wave model):

| Step | Path | Notes |
| --- | --- | --- |
| 1. Seed (this document, kept as direction only) | `docs/assets/project/YYYY-MM-DD-work-tracker-gaps-wave-proposal.md` | `docs/assets/project/` is the shared, non-authoritative home. Same pattern as `2026-11-27-checkpoint-events-and-store-first-roadmap.md` on PR #69. Date it the day it is committed, never backdate. Front matter like that file (`title`, `date`, `kind: "reference"`, `status: "draft"`). |
| 2. Design (to schedule it) | `docs/designs/YYYY-MM-DD-work-tracker-gaps.md` | Made through the design workflow (`request-to-design` prompt), with `coordinate: "W36 R0"` and `follow_on.route: "change-plan"` as W29 and W35 did. Questions above become the grill. |
| 3. Plan | `docs/plans/YYYY-MM-DD-w36-r0-work-tracker-gaps/00-overview.md` plus `01-` to `09-` phase files | Through `designs-to-plan-change.prompt.md`. The Wave number is rechecked here. |
| 4. PRD | `docs/prd/54-work-tracker-gaps.md`, plus in-place updates to `52`, `38`, `25`, `39`, `24`, `04`, and `00-index.md` | Requirement IDs `R-TRACKER-*`. |
| 5. Register | `docs/prd/03-open-questions-and-risk-register.md` | Q-028+ for open questions, D-083+ for decisions, R-053+ for risks. The register is updated first when work starts, as the router says. |
| 6. Work | `docs/work/YYYY-MM-DD-w36-r0-work-tracker-gaps/00-index.md` plus phase files | Through `prd-to-work-*`. |
| Upstream first | `packages/docs/template/` for any shipped resource (for example the `work-store` reference text), then dogfood into `.make-docs/` and `docs/` | Maintainer dogfooding rule in `AGENTS.md`. |

The Store schema, MCP tools, and commands also touch `packages/cli/src/store/`, `packages/cli/src/operations/work/`, `packages/cli/src/operations/name-catalog.ts`, and `packages/cli/src/mcp/`.

## Why This Is Not Scheduled

This is a proposal from a comparison of local trackers. Tyler is going with Backlog.md for ursa-major-mac for now (per the Dev Projects hand-off), so nothing here blocks him. No gap here is an accepted obligation, so the deferred-obligation register does not apply. The proposal gains authority only after the steps in the table above. The next free Wave number can change before then.
