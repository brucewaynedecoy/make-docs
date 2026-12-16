---
title: "W38 R0 One-Command Update"
kind: "work"
status: "active"
coordinate: "W38 R0"
follow_on:
  route: "implementation-loop"
  next_prompt: ".make-docs/system/references/execution-workflow.md"
  why: "The backlog is the implementation queue derived from the plan and PRD contract."
  coordinate_handoff: "Carry this backlog's W/R coordinate into phase history records and commits, adding the active P coordinate for each phase."
source:
  type: "plan"
  path: "docs/plans/2026-12-15-w38-r0-one-command-update/00-overview.md"
---

# W38 R0 One-Command Update

## Purpose

This backlog builds `make-docs update` as one command for a whole computer, for version 2.2.2. It follows the [design](../../designs/2026-12-15-one-command-update.md) and the [approved plan](../../plans/2026-12-15-w38-r0-one-command-update/00-overview.md).

The owner's done test: "on each of the owner's Macs, one command and one answer. Then only the real problem projects are left."

The owner's added rule: "`make-docs update` must work from every starting point, not only from a clean old install."

## Human Experience Trace

Every row follows the [intent of the design](../../designs/2026-12-15-one-command-update.md#human-experience-intent) and the [plan](../../plans/2026-12-15-w38-r0-one-command-update/00-overview.md#human-experience-propagation).

| Impact or promise | Owning PRD | Work phase | Evidence | Implementation gate | Accepted obligation, if any |
| --- | --- | --- | --- | --- | --- |
| Direct: one screen, then one question | [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md), [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) | P1, P2 | A46, A54 | OG-1 | none |
| Direct: every starting point works, and a stop continues | [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md), [PRD 38](../../prd/38-global-store-and-project-state.md) | P2, P3 | A1 to A22 | Real published packages | none |
| Direct: edited text stays, with no false "you edited" | [PRD 15](../../prd/15-agent-instruction-ownership-and-managed-blocks.md), [PRD 18](../../prd/18-compatibility-classification-and-migration-safety.md) | P1, P3, P4 | A24, A25, A35, A61 | Second check before the write | none |
| Direct: one reason and one next step that works | [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) | P3, P4 | A53 | Each step runs against its state | none |
| Direct: restart and commit help | [PRD 07](../../prd/07-cli-command-surface-and-lifecycle.md) | P3 | A56 | Real Git repositories | none |
| Direct: a person learns about a new version | [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) | P4 | A60 | Person in a terminal only | none |

## Phase Map

The approved plan calls the phases P0 to P5. Make Docs phase numbers start at 1. P1 to P5 keep their numbers. P0 is file `06` with the coordinate `W38 R0 P6`, and it comes first.

| Order | File | Purpose |
| --- | --- | --- |
| First (P0) | [06-records-and-test-computers.md](06-records-and-test-computers.md) | Records, PRD changes, and the test computers |
| P1 | [01-read-only-plan.md](01-read-only-plan.md) | Show the real plan and change nothing |
| P2 | [02-approval-tools-and-store.md](02-approval-tools-and-store.md) | The question, all copies, and the Store |
| P3 | [03-projects.md](03-projects.md) | Update each safe project |
| P4 | [04-words-and-docs.md](04-words-and-docs.md) | Messages, guides, and the version check |
| P5 | [05-proof-and-release.md](05-proof-and-release.md) | Proof, walk, and release |

## Owner Gates

An agent never passes one of these gates for the owner. Each gate needs the owner's own words.

| Gate | When | What the owner does | What waits |
| --- | --- | --- | --- |
| OG-1 | Open. It came after P1 at first. Since 2026-12-15 it is not a gate before P2 and P3 | Runs the read-only mode on the Mini, the Air, and the Studio, and looks at the real lists | The release. Until then, nobody runs the new update on a real Mac |
| OG-2 | After the phase reviews | Approves the pull request | The pull request |
| OG-3 | After the checks of the pull request | Approves the merge | The merge |
| OG-4 | After the merge and the proof of the final package | Does the walk on each Mac, then approves the release and the npm stage | The public version and the deprecation of 2.2.1 |

### The order changed on 2026-12-15

The owner said on 2026-12-15: finish the working update now, and pause broad testing and release planning. Five demonstrations with a packed candidate come first, and another agent does the release qualification. This is row 24 of the W38 R0 decision log. From it follows row 25: OG-1 is not a gate before P2 and P3 any more, because all work stays in isolated test computers. Nobody runs the new update on a real Mac.

No gate and no case is dropped. These are still open: OG-1 to OG-4, the proof on Windows, the real upgrade on the owner's computers, and the release steps.

## Standing Rules

1. No Store schema change. No command, flag, JSON field, MCP name, error code, or config key is renamed or removed.
2. No shipped instruction text changes. If one must change, stop and tell the owner first.
3. Only the release pull request changes the package version and `.github/release-candidates/`.
4. Tests and proofs use the [fleet](../../../scripts/fleet/README.md) or another isolated folder. An empty `MAKE_DOCS_HOME` means the real Store, so a run stops when it is empty. No run touches the real Store, real projects, or real agent files. Gates OG-1 and OG-4 are the only exceptions, and the owner does them.
5. Docs and PRDs move with the code in the same commit.
6. A test names its case as `W38-A<number>`.
7. A phase starts after the review of the phase before it passes. Since the change of 2026-12-15, P2, P3, and P4 are built at the same time, and one combined review covers them.
8. A ticked task is written, and a test of this repository proves the whole task. A tick is not the pass of a review or of an acceptance case.

## Acceptance Cases

N is `npx -y @brucewaynedecoy/make-docs@latest update`. U is `make-docs update` from version 2.2.2. A state name is a builder of the fleet.

### Starting Points

Each case runs the command a second time: 0 questions and 0 changed bytes. Requirements: R-UPDATE-1, R-UPDATE-3 of [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update).

| Case | Starting point | What is left to do | Command | Questions | Fleet state |
| --- | --- | --- | --- | --- | --- |
| A1 | 2.0.9, older Store | Tools, Store, projects | N | 1 | `old-2.0.9` |
| A2 | 2.1.1 or 2.1.2, schema 9, nothing done | Tools, Store, projects | N | 1 | `old-2.1.1`, `old-2.1.2` |
| A3 | 2.2.0 or 2.2.1 installed, schema 9 still | Tools, Store, projects | N | 1 | `new-tool-2.2.0-schema-9`, `new-tool-2.2.1-schema-9` |
| A4 | 2.2.0 or 2.2.1, schema 10, one or two projects done, then gave up (the Mini now) | Tools and the other projects | N | 1 | `gave-up-2.2.0`, `mini` |
| A5 | Schema 10, one copy still 2.1.x | The old copy and the projects | N | 1 | `one-copy-behind` |
| A6 | Tool is the newest, projects are left | Projects only | U | 1 | `tool-newest` |
| A7 | Setup cancelled in one project | A normal project | N or U | 1 | `setup-cancelled` |
| A8 | Setup failed in one project | That project is listed, the rest runs | N or U | 1 | `setup-failed` |
| A9 | Updated on another Mac, then pulled | Records only | N or U | 1 | `pulled` |
| A10 | Setup cancelled after it changed some files | That project is listed, the rest runs | N or U | 1 | `stopped-setup` |
| A11 | Schema 9, with updated files pulled from another Mac | Tools, Store, projects, records | N | 1 | `schema-9-pulled` |
| A12 | One new and one old copy, in both PATH orders | The old copy and the rest | N or U | 1 | `mixed-copies-new-first`, `mixed-copies-old-first` |
| A13 | No installed copy (npx only) | Store and projects. No copy is installed | N | 1 | `npx-only` |
| A14 | A project changed its branch after the update | Its own named group | U | 1 | `branch-changed` |
| A15 | The `ursa` shape: `main` far behind its remote, several branches and more than 60 worktrees, uncommitted work, a root project that needs the person, and nested projects that are safe | The nested projects are updated on the open branch with the "pull before you commit" note. The root is listed. Worktrees are one line. When the remote changed the same files, the nested projects say "pull first" | N or U | 1 | `ursa`, `ursa-remote-changed` |
| A16 | The `ursa` shape again, after `git pull` and after a branch change | Nothing, or the named group | U | 0 or 1 | `ursa-after-pull`, `ursa-after-branch-change` |
| A17 | This command stopped after a tool, the Store, inside a project, or after project 3 | The rest. A half-written project is recovered or listed | N or U | 1 | `stopped-after-tool`, `stopped-after-store`, `stopped-in-project`, `stopped-after-project-3` |
| A18 | The old `make-docs update` was run first | The rest | old, then U | 1 | `old-update-first`, `old-update-wrong-copy` |
| A19 | Only problem projects are left | Lists them | U | 0 | `only-problems` |
| A20 | All done | Says so | U | 0 | `all-done` |
| A21 | Agents hold live work, and the Store must change | Names them, changes nothing | N or U | 0 | `live-work-schema-9` |
| A22 | Agents hold live work, and the Store is done | Skips only the busy projects | N or U | 1 | `live-work-schema-10` |

### Project Rows

Each project is in the fleet state `every-project-row`. Requirement: R-UPDATE-8 of [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update).

| Case | Found | Result | Project in the state |
| --- | --- | --- | --- |
| A23 | In the Store, folder here, safe | Updated | `safe` |
| A24 | New files are already there, from `git pull` | Only this computer's record is updated. The file does not change | `pulled` |
| A25 | Older Make Docs text with a newer record, from a branch change or `git restore` | Its own group "Older Make Docs text, cause unknown", with every path and the new text before the Yes. Only when Git has the same text committed, with no change in it. Otherwise the project needs the person | `older-text`, `restored-text` |
| A26 | Already done | Listed as done | `done` |
| A27 | Other uncommitted work in the project | Updated. The screen says that the work stays | `other-work` |
| A28 | A merge is not finished, or a managed file is in conflict | Needs you | `merge`, `file-conflict` |
| A29 | The known remote branch changed the same managed files | "Run `git pull`, then run update again" | `same-files` |
| A30 | The branch is behind its remote, and the managed files did not change there | Updated when it is safe, with the last known count and "Run `git pull` before you commit" | `behind` |
| A31 | Project with several branches | The update goes to the branch that is open now, and the screen names it | `branches` |
| A32 | Nested project with its own ID | Its own row | `family`, `family/packages/child` |
| A33 | Linked Git worktree | Its files are never written. One line with the count, a record update after a merge, or "merge the updated branch, then run update again" | `tree-listed`, `tree-unlisted` |
| A34 | An agent works in it now | Only that project is skipped, when the Store does not need a change | `busy` |
| A35 | Edited block, unverified record, foreign claim, no evidence, unfinished operation, or a recorded file that is missing | Needs you | `edited`, `unverified`, `foreign`, `no-evidence`, `failed`, `missing-file` |
| A36 | Folder gone | One line with the count. Nothing is deleted | `gone` |
| A37 | Drive not connected | Its own line | `unplugged` |
| A38 | On disk, not in the Store | Not searched. The current folder is checked. The end screen says how to add others | `unlisted` |

### Copies and Behavior

The fleet state `other-copies` has the copies of A41.

| Case | Phase | Requirement | Result |
| --- | --- | --- | --- |
| A39 | P1 | R-UPDATE-5 | The finder lists each copy one time, with its path, version, owner, and the agent tools that use it. It never lists a runner cache as a copy, and it never runs a file only because it was found |
| A40 | P2 | R-UPDATE-6 | Each npm copy changes with its own npm, in its own folder, to the exact version of the screen. The check runs that copy |
| A41 | P2 | R-UPDATE-6 | A source link, a folder that needs admin rights, a Node below 24, and a project dependency are only named, with the exact command or step |
| A42 | P2 | R-UPDATE-6 | pnpm and Bun copies use the existing delegation when the exact version works. Otherwise they are named with the command |
| A43 | P2 | R-UPDATE-6 | A copy that is newer than the target stays as it is |
| A44 | P2 | R-UPDATE-6 | On Windows, a locked file gives "close your agent apps, then run again" |
| A45 | P1 | R-UPDATE-2, R-LIFE-9 | `--dry-run` changes no byte in the home, the Store, the projects, or the agent files on schema 6, 9, and 10. The same is true for No, Ctrl+C, and a closed input in P2 |
| A46 | P2 | R-UPDATE-2 | One run asks at most one question, and npm asks none. A second run asks 0 questions and changes 0 bytes |
| A47 | P2 | R-UPDATE-4 | A newer version starts one time, before the question, with the exact version. It never goes lower. With no network, the command says so and continues |
| A48 | P2 | R-UPDATE-7 | When a copy that the rule protects cannot be updated, the run stops before the question and prints the exact command for it |
| A49 | P3 | R-UPDATE-10 | One project that fails does not stop the others. A lost Store or a failed Store change stops everything after it |
| A50 | P3 | R-INSTALL-PLAN-7, R-INSTALL-PLAN-8 | A project is written as a whole or not at all. A file that changed after the screen is not written. Bytes outside the block stay. A recorded file that is missing is not made again. The 2.0.9 changes work with and without local resource copies |
| A51 | P3 | R-HARNESS-24, R-HARNESS-25 | Agent files have the same bytes before and after. No run from npx saves a temporary path. An entry that names an npx folder is shown before the question with its repair step |
| A52 | P2 | R-UPDATE-12 | `--yes` does not approve. No terminal, `--json`, and a known agent context give the plan only. No access rule and no MCP tool can run `update` |
| A53 | P4 | R-SETUP-CLI-43, R-SETUP-CLI-44 | Each printed next step runs against its state and gives the result that it names. It has the form that the person uses, and no folder path is inside the command |
| A54 | P4 | R-SETUP-CLI-40, R-SETUP-CLI-41, R-SETUP-CLI-42 | The screens for the plan, the Store change, a pulled project, work in progress, the end, nothing to do, a Store that cannot change now, and a failed step say the right thing with real counts |
| A55 | P1 | R-SETUP-CLI-45 | `--json` gives one object on standard output and never asks. Exit codes are 0, 1, and 2 as the requirement says |
| A56 | P3 | R-SETUP-CLI-46 | The commit command names only the changed files, for each Git repository. New files get `git add` first. A file with the person's own uncommitted text gets a warning |
| A57 | P3 | R-UPDATE-11 | No commit, push, pull, fetch, or branch change happens. No record is deleted, and no copy of the tool is removed. PATH stays the same, and no process is stopped. The approved updates of copies, records, and project files are allowed |
| A58 | P2 | R-LIFE-11, R-LIFE-12 | The Store change makes and checks a backup. Live claims, running factory work, and a live setup stop it before the question and are named. The named way out of a dead lock works |
| A59 | P2 | R-LIFE-10, R-LIFE-14, R-LIFE-15 | Each npm run has a saved intent before it and a saved result after it, with no schema change, also on schema 9. The test ends the process at this exact stop: npm finished, and the result is not saved. The row then is `pending` and names the target version, the manager, the folder, and the process. The next run finds the target version in the copy, does not start npm for it, closes the row after the one Yes, and continues. Two more stops: before npm changed a file, the copy is planned again; with a copy that prints no version, npm does not run, and the run stops before the question with the exact command. With schema 6 or no Store, no row and no Store are made, and the real version of the copy decides |
| A60 | P4 | R-UPDATE-16 | Bare `make-docs` in a terminal asks npm at most once a day and shows one line for a newer version. It never asks in agent, MCP, script, or CI runs, or when the person turned it off. A failed check shows nothing |
| A61 | P4 | R-UPGRADE-CLASS-15, R-SETUP-CLI-30 | A pulled file is never called edited. The text says that the record of this computer is older, and it names `make-docs update` |
| A62 | P3 | R-MIG-2 | A project from before version 2 is listed with its next step. It adds no second question |
| A63 | P2 | R-FLEET-3 | A 2.1.x MCP server that stays open refuses the new Store and changes nothing |
| A64 | P3 | R-INSTALL-PLAN-7 | Setup and update give the same files and the same records for the same project. All setup tests pass after the move |
| A65 | P4 | R-UPDATE-1 | The README files, the upgrade guide, the release notes, and the help lead with the `npx` command for the first time and `make-docs update` after that |
| A66 | P6 | R-FLEET-1, R-FLEET-2 | The fleet builds each starting state with the real published packages, and a test proves each one. It refuses to work outside its own folder |
| A67 | P5 | R-FLEET-3 | All starting points pass on macOS and Linux, and the main rows pass on Windows, with the reviewed package file |
| A68 | P5 | R-FLEET-4 | The walk on the Mini, the Air, and the Studio counts 1 command and 1 question on each, with no false "you edited" |
| A69 | P5 | R-FLEET-5 | Public `@latest` works after the publication. The deprecation of 2.2.1 comes after that, with the `npx` command in its text |
| A70 | P1 | R-UPDATE-5, R-FLEET-2 | A test input limits the fixed search folders. In a fleet, the search lists and changes no folder outside the fleet |
| A71 | P1 | R-UPDATE-3, R-UPDATE-8 | The read-only plan names the right work for each starting point and the right group for each project row |
| A72 | P4 | R-SETUP-CLI-47 | Ctrl+C at each question of setup stops setup at once. No later question follows. The text says what changed and what did not change, and the files and the Store agree with it |

## Usage Notes

- Start with file `06`. Then read P1 to P5 in order.
- Each phase file links its PRD requirements in `## Source PRD Docs`.
- Keep evidence for acceptance in `evidence.md` of this folder. The first phase that has evidence to keep creates that file and links it here.
- No deferred obligation or Unassisted Goal Testing scenario is in scope: `not-needed-now`.

## Change History

### 2026-12-15 — W38 R0

- Kind: `edit`
- Affected scope: Owner Gates, OG-1; Standing Rules 7 and 8.
- Previous scope: OG-1 came after P1, and P2 waited for it. Each phase waited for the review of the phase before it.
- Replacement scope: OG-1 is not a gate before P2 and P3. It stays open for the release. One combined review covers P2, P3, and P4.
- Rationale: The owner wants a complete update first. All work stays in isolated test computers.
- PRD decision: `none` — no product behavior changes.
- Owner approval: 2026-12-15, rows 24 and 25 of the W38 R0 decision log.
- Source: [W38 R0 plan](../../plans/2026-12-15-w38-r0-one-command-update/00-overview.md#owner-gates)

## Intended Follow-On

This handoff is advisory-default-but-overridable: it is authoritative unless the user explicitly overrides it, and it is not a gate or precondition.

- Route: `implementation-loop`
- Next step: Start with the first applicable phase in this backlog and continue phase-by-phase.
- Why: The backlog is the implementation queue derived from the plan and PRD contract.
- Coordinate Handoff: Carry this backlog's W/R coordinate into phase history records and commits, adding the active P coordinate for each phase.
