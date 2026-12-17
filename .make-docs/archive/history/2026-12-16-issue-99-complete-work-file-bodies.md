---
title: "Issue 99 Complete Work File Bodies"
kind: "history"
status: "completed"
date: "2026-12-16"
client: "Claude Code"
model: "claude-fable-5-2"
provider: "Anthropic"
repo: "make-docs"
branch: "t3/md223-issue-99"
summary: "Documented Store schema 11, which holds work files above 65,536 characters."
---

# Issue 99 Complete Work File Bodies

## Changes

This session documented the change for [issue #99](https://github.com/brucewaynedecoy/make-docs/issues/99). The code and the tests were already in the working tree, and this session did not change them.

| Area | Summary |
| --- | --- |
| Limit | Make Docs 2.2.2 and older skip a work file above 65,536 characters. The parser limit is gone, and Store schema 11 removes the length checks on work text, gate and dependency lists, blockers, and unit ID lists in the sync ledger and conflicts. |
| Upgrade | Schema 9 and 10 convert to 11 in one transaction, after a verified backup. Schema 11 needs Make Docs 2.2.3 or later. |
| Skipped files | The conversion imports no work file. `make-docs work sync` in each project can import the files that an older version skipped. Sync stops a file that has a conflict, and that file stays out until a person settles the conflict. |
| Rollback | A failure before the commit keeps the old Store. After the commit there is no downgrade. A restore of the backup loses later Store writes. |

## Documentation

### Project

| Path | Description |
| --- | --- |
| [packages/cli/src/store/README.md](../../../packages/cli/src/store/README.md) | Schema 11, its conversion, backup names, and restore limits |
| [PRD 38](../../../docs/prd/38-global-store-and-project-state.md) | New R-DB-9 and R-LIFE-17, the version rules that name schema 11, and the requirement history entry |
| [PRD 03](../../../docs/prd/03-open-questions-and-risk-register.md#d-102-a-large-work-file-stays-out-of-the-work-store) | New D-102 for the skipped files |
| [README.md](../../../README.md) and [packages/cli/README.md](../../../packages/cli/README.md) | The Store change and the oldest version that can open it |

### Maintainer

None this session.

### User

| Path | Description |
| --- | --- |
| [Upgrading Make Docs](../../../docs/assets/user/cli-upgrade-upgrading-make-docs.md) | Schema 11, the backup, the restore limit, and the sync step for skipped files |
| [Installing Make Docs](../../../docs/assets/user/getting-started-installing-make-docs.md) | The oldest version that can open the Store |
| [Managing installations](../../../docs/assets/user/cli-lifecycle-managing-installations.md) and [setup reference](../../../docs/assets/user/cli-reference-setup-projects-and-mcp.md) | Example output with schema 11 |
| [Troubleshooting](../../../docs/assets/user/troubleshooting-common-errors.md) | The two Store version messages |
