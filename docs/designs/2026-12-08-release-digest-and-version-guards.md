---
title: "Release Digest and Version Guards"
kind: "design"
status: "draft"
follow_on:
  route: "change-plan"
  next_prompt: "../../.make-docs/system/prompts/designs-to-plan-change.prompt.md"
  why: "PRD 10 owns packaging validation and the release reference, and PRD 09 owns maintainer operations. This design adds optional maintainer-only guards inside those owners. It adds no consumer behavior and no new PRD subject."
  coordinate_handoff: "unresolved; planner must resolve before writing. Stage 1 proposal places MD-6 hardening in the same Wave as MD-1/2 and MD-7 (its Wave A). The core fix already shipped in PR #74 (merge commit 4aabf926). W35 R0 is the highest current coordinate."
---

# Release Digest and Version Guards

## Purpose

This design covers Stage 1 item MD-6. It is **[M] maintainer-only**. It applies to the release workflow of the Make Docs package in this repository. It sets no release or version rule for projects that use Make Docs.

It records two things:

1. The regression checks that keep the PR #74 fix true. PR #74 is the core fix, and it is done.
2. Three **optional** hardening guards that the owner approved as proposed documentation scope. They are new scope. Each can ship alone or not at all.

It authors no workflow code, no tests, and no change to `packages/cli/package.json` or `.github/release-candidates/`. Implementation waits for the second owner gate.

## Context

### What PR #74 fixed

Before PR #74, ordinary pull requests had to match a release digest, which pushed people to bump the version in ordinary pull requests. PR #74 (merge commit `4aabf926`, 14 checks passed) changed `.github/workflows/platform-safety.yml`:

- A pull request is a release pull request when the package version differs from the base, or a file under `.github/release-candidates/` changed. Only then does the job compare the built candidate with the reviewed digest.
- Every other pull request only reports the candidate digest: "This is not a release pull request. The digest is not compared."
- A manual run compares only when the input `check_release_digest` is on.

`RELEASING.md` ("Each release") and the repository `AGENTS.md` ("Package Version and Release Digest") say the same. Status: Proven by merge and Source.

### What the publish workflow already checks

`.github/workflows/publish-npm.yml` runs on a published GitHub Release. It checks: the tag is on `main`; the tag equals `v<package version>`; the prerelease flag agrees with a hyphen in the version; the version is not already on npm; the built tarball matches `.github/release-candidates/v<version>.sha256`. It then stages the package on npm with dist-tag `latest` for a stable version and `next` for a prerelease. A maintainer approves the stage with two-factor authentication. Status: Source.

### Gaps that remain

- **G1**: nothing stops a pull request from editing or deleting the digest file of a version that is already published. `RELEASING.md` says future published releases are immutable, but no check holds the digest evidence still.
- **G2**: the release signal is "version changed or digest file changed". So an ordinary pull request that changes the version is, by definition, a release pull request. The rule "ordinary pull requests do not change the version" cannot be enforced by that same signal. Using "any digest change means release" would be circular.
- **G3**: a stable version lower than the current npm `latest` (for example a later patch of an older line) would be staged with dist-tag `latest`. On approval, `latest` moves backward.

The [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md6-release-guard-evidence.md) keeps the source facts.

## Human Experience Intent

Impact: `indirect`

Affected humans: `maintainer` Persona: a person who reviews pull requests and releases the Make Docs package. Indirectly, `user` Persona: people who install `@brucewaynedecoy/make-docs` from npm and rely on `latest`.

Human goal or effect: release the package with evidence that cannot drift silently, without blocking normal pull requests or candidate review.

Experience promises:

- An ordinary pull request never needs a version bump or a digest file, and never fails on digest checks.
- A pull request cannot change or delete the digest evidence of a published version. The failure names the file and the version.
- Before publication, a release pull request can replace the candidate digest of its own unreleased version after review, and the check confirms it matches the final tarball.
- An ordinary pull request cannot change the package version. The failure says how to declare a release pull request.
- A stable release lower than the current `latest` stops before it is staged, with a message that says `latest` would move backward.

Complexity kept out of the human path:

- Registry and release lookups, ancestry checks, and semver precedence details.
- The difference between a draft and a published GitHub Release, except where it changes what the maintainer must do.

Evidence required:

- Automated guard tests on fixture git repositories and stubbed registry and release lookups (V1 to V18 below).
- One real release pull request run after the guards ship, read by the maintainer.
- Human Experience Review of each failure message against its promise.

## Performance Evidence Candidates

| Candidate | Base maintenance action | Performance applicability | Protected outcome | Decision informed | Canonical owner or next record |
| --- | --- | --- | --- | --- | --- |
| None | `none` | `not-needed` | None. Each guard makes at most a few registry or API calls per run. | None | None |

## Decision

### D1. Keep the PR #74 core and test it [M]

Keep the PR #74 behavior as the base. Add regression checks (V1 to V4) so that a later change cannot bring back digest comparison for ordinary pull requests or per-pull-request version bumps.

### D2. Move guard logic into a testable script [M]

Move the release decision out of inline shell into one Node script under `scripts/` (for example `scripts/release-guards.mjs`). It takes the base ref, head ref, event type, branch name, and the manual input. It prints one JSON decision and exits non-zero on a refusal. Both workflows call it. Tests drive it against fixture git repositories with stubbed lookups. The script adds no new npm dependency.

### D3. G1: published digest evidence is immutable [M, optional]

**"Published" signal.** A version `X` is published when either holds:

- npm has `@brucewaynedecoy/make-docs@X` (registry returns 200 for the version), or
- a GitHub Release for tag `vX` exists and is not a draft.

Either one is enough. A staged but rejected npm package does not exist on npm, but its GitHub Release does, so it still counts as published. That matches `RELEASING.md`: a corrected release needs a new version and tag.

**Rule.** In every pull request, list changes under `.github/release-candidates/` with `git diff --name-status <base>...<head>`. For each added, modified, renamed, or deleted file `vX.sha256`. A rename is checked on both sides: the old name as a deletion and the new name as an addition.

| Version `X` | Allowed change |
| --- | --- |
| Published | None. Fail: "`vX` is published. Its digest file `.github/release-candidates/vX.sha256` cannot change." |
| Not published, and `X` equals the head package version in a release pull request (D4) | Add or replace, if the file is one lowercase hex SHA-256 line and the built candidate matches it. |
| Not published, other cases | Fail: "Only the release pull request for `vX` can change this digest file." |

**When a lookup runs.** The published lookup runs only when the pull request needs an answer from it: it touches a digest file (D3), or it is a declared release pull request (D4 requires the version to be unpublished even when no digest file changed). An ordinary pull request that changes no digest file and no version makes no lookup.

**Lookup failure.** When a needed lookup fails (network error, rate limit, server error, or an unreadable answer), the guard fails closed for that pull request. The message says which lookup failed and to rerun the check. A 404 for the npm version and "no such release" from GitHub are answers, not failures.

**Not chosen.** Freezing a candidate digest from its first commit. A wrong candidate would then need a new version. The owner's accepted scope allows reviewed replacement before publication.

### D4. G2: explicit release intent [M, optional]

**Signal.** A pull request is a release pull request only when its head branch is named `release/v<version>`, where `<version>` is a valid semantic version. This signal is the declaration. It is not authority. The digest match in the publish workflow, the publish workflow checks, and npm stage approval stay the authority.

**Rules.**

| Pull request | Version changed vs base | Digest file changed | Result |
| --- | --- | --- | --- |
| Ordinary (not `release/v*`) | No | No | Pass. Report the candidate digest only (PR #74 behavior). |
| Ordinary | Yes | Any | Fail: "Only a release pull request changes the package version. Use a branch named `release/v<version>`." |
| Ordinary | No | Yes | Fail by D3. |
| Release `release/vX` | Head version must equal `X` | Optional | `X` must not be published (D3 signal). Head version must be greater than the base version, or equal to it for a candidate re-pin. `vX.sha256` must exist and match the built candidate. |

A digest change alone never makes a pull request a release pull request. So the old circular path is closed.

**Untrusted inputs.** The branch name, title, labels, and file names come from the pull request author. A pull request from a fork can use a `release/v*` name too; the name grants nothing and gets the same checks. A label never declares or authorizes a release. The guard runs on the `pull_request` event with read-only permissions. It never runs pull-request-controlled code under `pull_request_target` or with write or publish credentials. The workflow passes the branch name and refs to the script as environment values, never by interpolating them into shell text, and the script validates the version text before it uses it.

**What the guard is.** The guard is a check that informs review. `RELEASING.md` says passing checks and review are not enforced at merge today. This design does not claim the guard blocks a merge unless branch protection is set to require it. That setting is outside this design.

**Version change means a real release.** A version change can only merge through a release pull request for an unpublished version. After merge, `RELEASING.md` already requires the release to follow. The guard adds no semver bump-type classifier. It checks only "greater than base, unpublished, equal to the branch version".

**Manual run.** `workflow_dispatch` with `check_release_digest` on keeps comparing the head version's digest. It skips D4 because there is no pull request.

**Doc follow-up.** When D4 ships, `RELEASING.md` step 2 and the repository `AGENTS.md` section "Package Version and Release Digest" must name the branch rule. That change belongs to the implementation pull request, not to this design.

**Alternatives for the signal.**

| Signal | Why not chosen |
| --- | --- |
| A `release` label | A label can change without a new commit. The check must listen to label events and needs more permissions. |
| A pull request title prefix | Easy to change by mistake. Not tied to the version. |
| A committed release-intent file | Adds a file that must be cleaned up after each release, and it can be copied into an ordinary pull request. |
| "Version or digest changed" (today) | Circular for the version rule. |

### D5. G3: `latest` never moves backward [M, optional]

In `.github/workflows/publish-npm.yml`, before staging a stable version `X` with dist-tag `latest`:

1. Read the current `latest` from the registry (`dist-tags.latest`).
2. If the registry answers and there is no `latest` tag (the package or the tag does not exist), proceed.
3. If the lookup fails (network error, rate limit, server error, or unreadable answer), stop before staging: "Could not read the current `latest` version from npm. No package was staged. Rerun the release workflow." Never proceed as if no tag existed.
4. If `latest` is not a stable `major.minor.patch` version, the order is unknown. Stop before staging with a message that names the value.
5. Compare `X` with `latest` by major, then minor, then patch, as integers. Stable versions have no prerelease part, so no prerelease ordering is needed.
6. If `X` is lower, stop before staging: "`vX` is lower than the current latest `vL`. Publishing it with the `latest` tag would move `latest` backward. No package was staged."
7. Equal is already refused by the npm uniqueness check.

Prereleases keep dist-tag `next` and are not compared.

A backport route (for example staging a lower stable version with another dist-tag) is a separate future item. This design does not add it.

### D6. Twins [M]

This is maintainer CI. The deterministic side is the guard script and workflows. The agentic side is `RELEASING.md` and the repository `AGENTS.md` section that agents read before they touch the version or digest files. A change to either side must trigger review of the other. No shipped template asset changes.

### D7. Validation matrix (future tests; none exist yet)

| # | Case | Expected |
| --- | --- | --- |
| V1 | Ordinary pull request, no version or digest change | Pass. Digest reported, not compared. |
| V2 | Manual run, `check_release_digest` off | No compare. |
| V3 | Manual run, `check_release_digest` on, digest matches | Compare passes. |
| V4 | Manual run, input on, digest differs | Fail with the existing message. |
| V5 | Ordinary pull request changes the version | Fail (D4). |
| V6 | Ordinary pull request edits a published digest file | Fail (D3), names version. |
| V7 | Any pull request deletes a published digest file | Fail (D3). |
| V8 | `release/vX`, X unpublished, version bumped, digest matches | Pass. |
| V9 | `release/vX`, replaces the candidate digest for unpublished X, matches | Pass. |
| V10 | `release/vX`, X already published | Fail. |
| V11 | `release/vX`, head version ≠ X | Fail. |
| V12 | `release/vX`, changes another version's digest file | Fail. |
| V13 | Lookup fails while a digest file changed | Fail closed with rerun message. An ordinary pull request with no digest change makes no lookup. |
| V14 | Publish stable lower than `latest`; stable higher; no `latest`; prerelease | Stop; proceed; proceed; proceed with `next`. |
| V15 | `release/vX` with no digest file change, published lookup fails | Fail closed with rerun message (D4 needs the answer). |
| V16 | Publish stable, `latest` lookup fails; `latest` is not a stable version | Stop before staging in both cases. Nothing staged. |
| V17 | Rename `vA.sha256` to `vB.sha256`, A published | Fail (deletion side of A). |
| V18 | Fork pull request named `release/vX`; pull request with a `release` label but an ordinary branch; branch name with shell metacharacters | Same checks as any release branch; label has no effect; name handled as data and rejected when not a valid version. No write or publish credential is used. |

## Alternatives Considered

- **Do nothing beyond PR #74.** Valid. The guards are optional. Without them, the three gaps stay open and depend on review care.
- **A semver bump-type classifier.** Rejected. Out of the accepted scope and not needed for the three guards.
- **A new blanket owner gate on every release.** Rejected. Out of the accepted scope. npm stage approval already gives a human gate.
- **Put guards only in the publish workflow.** Rejected for G1 and G2. A bad digest edit or version change should fail at review time, not at release time.

## Consequences

- Release pull requests need a branch named `release/v<version>` once D4 ships. `RELEASING.md` and `AGENTS.md` must say so in the same pull request.
- CI calls the npm registry and the GitHub API only for pull requests that touch digest files or declare a release, and in the publish workflow.
- A real backport still needs a future route.
- No version or digest file changes on this branch. No consumer project behavior changes.
- PRDs to reconcile at planning: PRD 10 (release reference and guard rules) and PRD 09 (maintainer operations).

### Decision log

| ID | Choice | Alternatives | Reason | Tradeoff |
| --- | --- | --- | --- | --- |
| DL-1 | Published = on npm or a non-draft GitHub Release. | npm only; tag only. | A rejected stage still has a published GitHub Release, and `RELEASING.md` treats it as used. | Two lookups. |
| DL-2 | Branch name `release/v<version>` as release intent. | Label, title, file. | Fixed per pull request, visible, tied to the version. | Branch naming discipline. |
| DL-3 | Look up only when a digest file changes or a release is declared; fail closed when a needed lookup fails. | Always look up; fail open. | Protects evidence without blocking ordinary work. | A flaky lookup can delay a release pull request. |
| DL-6 | Unknown `latest` order stops the stage. | Treat a failed lookup as "no `latest`". | A failed read is not proof that no `latest` exists. | A registry outage delays a release. |
| DL-4 | Integer compare of stable versions. | A semver library. | No new dependency; stable versions only. | Prereleases are not compared (they use `next`). |
| DL-5 | Guard logic in a script with tests. | Inline shell. | Testable, one place for both workflows. | One more file to maintain. |

### Review 1 resolution

Review 1 found no material defect in this design. Its accepted choices stay: PR #74 is the finished core; G1 "published" means on npm or a non-draft GitHub Release, so a reviewed unreleased candidate can be replaced and a rejected stage stays immutable; G2 uses the `release/v<version>` branch as a declaration, not authority; G3 keeps `latest` from moving backward. The requested clarifications are in D3 (when a lookup runs, renames), D4 (untrusted inputs, what the guard is), D5 (lookup failure and unknown order), D7 (V15 to V18), and DL-3, DL-6. The map is the [review 1 resolution map](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/review-1-resolution-map.md).

## Design Lineage

- Update Mode: `new-doc-related`
- Prior Design Docs: [CLI Publishing](2026-04-15-cli-publishing.md)
- Reason: the publishing design set the release path. PR #74 and `RELEASING.md` changed the digest rule since then. This design records that core and adds optional guards without changing the release path.

## Intended Follow-On

- Route: `change-plan`
- Next Prompt: [designs-to-plan-change.prompt.md](../../.make-docs/system/prompts/designs-to-plan-change.prompt.md). Read `make-docs://system/prompt/designs-to-plan-change.prompt.md` with `make-docs resource read`.
- Why: PRD 10 owns packaging validation and the release reference, and PRD 09 owns maintainer operations. This design adds optional maintainer-only guards inside those owners. It adds no consumer behavior and no new PRD subject.
- Coordinate Handoff: unresolved; planner must resolve before writing. Stage 1 proposal places MD-6 hardening in the same Wave as MD-1/2 and MD-7 (its Wave A). The core fix already shipped in PR #74 (merge commit 4aabf926). W35 R0 is the highest current coordinate.

Related designs from the same Stage 1 proposal: [MCP Entry Ownership and Key Lifecycle](2026-12-08-mcp-entry-ownership-and-key-lifecycle.md) (MD-1/2) and [Upgrade Compatibility Classification](2026-12-08-upgrade-compatibility-classification.md) (MD-7). Each guard is optional; the planner may drop any of them. Planning waits for the Sol 6.1 review and the second owner gate before any code.
