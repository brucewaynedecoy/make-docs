<!-- make-docs:begin -->
# Agent Instructions

- When asked to create documentation for this project that is not `README.md`, read the same-named instruction file in `docs/` before writing.
- For documentation lifecycle order or skip/reorder/revisit decisions, use a valid local `.make-docs/system/references/lifecycle.md` first. If that body is absent, read `make-docs://system/reference/lifecycle.md` with `make-docs resource read`, and surface departures from the default arc.
- For governed work and material task updates, decisions, recommendations, error or limit reports, and completion replies, use the applicable lifecycle guidance plus valid local bodies for `.make-docs/system/contracts/human-experience-contract.md` and `.make-docs/system/references/human-experience.md`. If a body is absent, read its matching `make-docs://system/contract/human-experience-contract.md` or `make-docs://system/reference/human-experience.md` resource with `make-docs resource read`.
- A project can use Make Docs without Store access. If a Store-backed operation reports `store-not-configured`, `store-unavailable`, `store-unsafe`, or `store-denied`, stop only that operation, report its exact action, and continue independent Store-free work. Refresh access and retry only that operation after setup or repair. When the task repairs Make Docs setup, MCP, or Store access, missing Store or MCP access is evidence and must not block the repair.
- When the work store is in charge of this project's work (`make-docs work status` says which side is), find work with `make-docs work next`, not with file searches, and run `make-docs project checkpoint` after you change a file under `docs/work/` and after you close a phase. Otherwise, or without the CLI, the `docs/work/` files are the authority.
- Before staging or committing changes, use a valid local `.make-docs/system/contracts/commit-message-convention.md` first. If that body is absent, read `make-docs://system/contract/commit-message-convention.md` with `make-docs resource read`.
- Do not infer optional Skills, plugins, Playbooks, Protocols, or unavailable policy from this router.
- When a command reports out-of-date, conflicting, or unsafe managed instructions, never edit the managed block or an ownership record. Preserve the reported files, show the refusal and its printed recovery command, and ask the person to run that command and review its plan. An unsafe path or unreadable installation record has no automatic setup repair; preserve the output and follow its stated next action. Independent content work can continue.
- For cadence/reports, read local `.make-docs/system/references/operating-modes.md`, else `make-docs://system/reference/operating-modes.md` when available. Without CLI in decision-log, put the full log (pick, option not picked, reason, how to reverse) in the end report, say durable capture was unavailable, and write no project file for it. Without CLI, say the Store cannot be read; give `make-docs project state status` in this checkout; never change identity/folders to repair a path claim.
<!-- make-docs:end -->

# Maintainer Dogfooding — Upstream First, Then Dogfood

This repository is the Make Docs **maintainer repo** and, at the same time, a **dogfood instance** of Make Docs. Do not author Make Docs system resources or default assets in this repo's own installed instance. Author them **upstream** in the shipped template source of truth at `packages/docs/template/` (which mirrors `.make-docs/` and `docs/`), then **dogfood** them **downstream** into this repo's installed instance at `./.make-docs/` and `./docs/`.

`packages/docs/template/` is the single upstream authority. The `packages/cli/` package does not maintain its own template; it pulls `packages/docs/template/` in only at build time.

Project artifacts this repo authors as a Make Docs *consumer* — designs, plans, PRDs, work backlogs, local guides, history, archives, and artifacts under `docs/` — are dogfood/project content and are edited in place here, not upstream. Full contract: `docs/designs/2026-06-19-template-package-and-dogfood-source-of-truth-contract.md`.

# Deterministic and Agentic Business Logic

Before working on implementing or updating any Make Docs business logic (either deterministic or agentic), please review the guidelines in `docs/assets/project/developing-deterministic-agentic-twins.md`.

# Package Version and Release Digest

Do not change the version in `packages/cli/package.json` or a file in `.github/release-candidates/` in an ordinary pull request. Only a release pull request declared by branch `release/v<version>` changes them, as `RELEASING.md` says. Its head version must match the branch, be unpublished, and be greater than the base (or equal for candidate re-pinning). It may add or replace only its own unpublished digest. Published digest evidence cannot change. These checks inform review; they require branch protection to block merge. The **Platform safety** workflow compares the package with the reviewed digest only in such a pull request. A manual run of that workflow also compares it when the input `check_release_digest` is on.
