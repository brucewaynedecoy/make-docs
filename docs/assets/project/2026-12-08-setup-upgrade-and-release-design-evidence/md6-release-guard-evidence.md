---
title: "MD-6 Release Guard Evidence"
date: "2026-12-08"
kind: "reference"
status: "draft"
---

# MD-6 Release Guard Evidence

Evidence for [Release Digest and Version Guards](../../../designs/2026-12-08-release-digest-and-version-guards.md). Maintainer-only. Status words are defined in the [folder index](README.md).

## PR #74 core

| Fact | Status |
| --- | --- |
| PR #74 merged as `4aabf926` with 14 checks passed. | Reported (Stage 1 proposal) |
| `.github/workflows/platform-safety.yml` sets `release=true` when the head package version differs from `HEAD^1`, or when `git diff HEAD^1 HEAD -- .github/release-candidates` is not empty. | Source |
| When `release` is not true, the job prints "This is not a release pull request. The digest is not compared." | Source |
| When `release` is true, it reads `.github/release-candidates/v<version>.sha256` and fails with "The reviewed candidate digest is missing or invalid." or "The package candidate differs from the reviewed digest." | Source |
| A manual run sets `release` from the input `check_release_digest` (default off). | Source |
| `RELEASING.md` "Each release" and the repository `AGENTS.md` section "Package Version and Release Digest" state the same rule. | Source |

## Publish workflow

| Fact | Status |
| --- | --- |
| `.github/workflows/publish-npm.yml` checks the tag is an ancestor of `origin/main`, tag equals `v<version>`, prerelease flag agrees with a hyphen in the version, and the version is not on npm (registry 404). | Source |
| It builds, tests, packs, and checks the tarball against the reviewed digest. | Source |
| It stages with dist-tag `next` for a prerelease and `latest` otherwise, with no comparison to the current `latest`. | Source |
| `RELEASING.md`: future published releases are immutable; a rejected stage needs a new version and tag. | Source |

## Current digest files

`.github/release-candidates/` holds `v2.0.6` to `v2.0.9`, `v2.1.0`, and `v2.1.1`. Status: Source. Their contents are not copied.

## Limits

- No guard exists yet. All V-cases in the design are future tests.
- This record changes no workflow, version, or digest file.
