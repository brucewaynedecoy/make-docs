# Release Guards (Backlog Phase P5)

## Purpose

Plan the maintainer-only MD-6 work from [Release Digest and Version Guards](../../designs/2026-12-08-release-digest-and-version-guards.md). It changes this repository's release workflow only. It sets no rule for projects that use Make Docs.

## Scope

1. Regression checks V1 to V4 that keep the PR #74 behavior: ordinary pull requests report the digest and do not compare; a manual run compares only with `check_release_digest` on.
2. One Node script under `scripts/` (proposed `scripts/release-guards.mjs`) with no new npm dependency. Inputs: base ref, head ref, event type, branch name, manual input. Output: one JSON decision; non-zero exit on refusal. Both workflows call it. Inputs come in as environment values, never interpolated into shell text.
3. Three optional guards, each its own task, each droppable without effect on the others (PD-4):
   - G1 published digest immutability (D3), with the published signal npm-or-non-draft-release and fail-closed lookups only when needed.
   - G2 explicit release intent by branch `release/v<version>` (D4).
   - G3 `latest` never moves backward in `publish-npm.yml` (D5).
4. When G2 ships, the same pull request updates `RELEASING.md` step 2 and the repository `AGENTS.md` section "Package Version and Release Digest" (twin rule, D6).

## Rules For This Phase

- No change to `packages/cli/package.json` version or to `.github/release-candidates/` in P5. Fixtures use temporary git repositories.
- The guard runs on `pull_request` with read-only permissions. Nothing runs under `pull_request_target` or with write or publish credentials.
- The guard informs review. It is not described as a merge block unless branch protection requires it; that setting is outside this plan.

## Acceptance

Planned evidence (EB7): V1 to V18 on fixture git repositories with stubbed npm and GitHub lookups. After merge, the maintainer reads one real release pull request run; that read belongs to the next real release, not to this phase's close. HX Review of each failure message in P14.

## Dependencies

None in code. P5 can land in any order relative to P1 to P4.
