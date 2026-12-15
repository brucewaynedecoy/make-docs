# Releasing Make Docs

The publishable package is `@brucewaynedecoy/make-docs` in `packages/cli`. GitHub Release publication starts `.github/workflows/publish-npm.yml`. The workflow stages only this package. An npm maintainer must approve it before it becomes public.

The earlier `1.0.0-rc.1` npm release remains under Apache-2.0. New releases use the MIT license in `packages/cli/LICENSE`.

## One-time setup

1. Merge the release workflow into `main`. Confirm that `main` requires pull requests and blocks force pushes and deletion. GitHub does not require an approval or a passing check to merge a pull request.
2. Sign in to npmjs.com with an account that can manage `@brucewaynedecoy/make-docs`.
3. Open the package's **Settings → Trusted publishing** page. Add a **GitHub Actions** publisher with these exact values:
   - Organization or user: `brucewaynedecoy`
   - Repository: `make-docs`
   - Workflow filename: `publish-npm.yml`
   - Environment name: leave empty
   - Allowed actions: leave direct `npm publish` unchecked; `npm stage publish` is allowed
4. Save the setting. Check the values again. npm does not test this link when it saves it.

The workflow uses a GitHub-hosted runner, Node 24, npm 11.17.0, and a short-lived npm identity. It does not need an npm token in GitHub Secrets. npm also creates a provenance record for this public package.

## Each release

1. Update `packages/cli/package.json` to a new version. Update `package-lock.json` with it. Use a version that is absent from npm.
2. Run the required tests on one final package tarball. Save its SHA-256 digest as one lowercase hex line in `.github/release-candidates/v<package-version>.sha256`. Review that file with the package, license, docs, release notes, and open GitHub security alerts in a pull request. Declare the release pull request with a branch named `release/v<package-version>`. The head version must match the branch, be unpublished on npm and GitHub Releases, and be greater than the base version (or equal for a candidate re-pin). The **Platform safety** workflow compares the package with the digest only in this declared release pull request. Published digest files cannot change; this release may add or replace its own unpublished candidate digest. A manual run of that workflow also compares it when the input `check_release_digest` is on. Other pull requests do not change the version or the digest file. Make the release pull request the last pull request before the release, so that the digest is the digest of the final package. Resolve or assess high-severity findings before release. Read the automated check results. Merge the pull request to `main` when it is ready. GitHub does not require another maintainer's approval or a passing check.
3. Create a draft GitHub Release for tag `v<package-version>`. Point the tag at the reviewed commit on `main`. Mark a version with a hyphen, such as `2.0.3-rc.1`, as a prerelease.
4. Review the draft tag, target commit, notes, and package version. Publish the GitHub Release. Future published releases are immutable.
5. Watch the **Publish npm package** workflow. It stages the inspected package on npm. A stable version is staged with the `latest` tag only after checking that it will not move `latest` backward. A failed lookup or an unknown latest version stops staging. A prerelease is staged with `next`.
6. On npmjs.com, open **Staged Packages**. Review the staged version. To inspect the tarball, run `npm stage download <stage-id>`. Approve the stage with two-factor authentication to make it public. If the package is wrong, reject the stage. Do not report the npm release as complete while approval is pending.
7. Check the new version and dist tag with `npm view @brucewaynedecoy/make-docs versions dist-tags --json`. Check the npm package page for the provenance link to the GitHub workflow.
8. After the version is public, make the list of published texts again. In `packages/cli`, run `node --import tsx scripts/published-texts.ts`. It reads each published package from npm and writes `packages/cli/src/self/update/published-texts.json`. Commit that file in a pull request to `main` before the next release. `make-docs update` uses the list to recognize text that an earlier version shipped. To check the list, run `node --import tsx scripts/published-texts.ts --check` in `packages/cli`. It stops and names each published version that is missing. No workflow runs this check, so run it before each release too.

The workflow stops if the tag is not on `main`, the tag and package versions differ, the GitHub prerelease choice disagrees with the version, the version already exists on npm, or the built tarball differs from the reviewed digest. It builds and tests before it stages the inspected tarball. npm publishes that tarball only after a maintainer approves it. If a staged package is rejected, the published GitHub Release still exists. Use a new version and tag for a corrected release.

## After the first trusted publish works

On npmjs.com, open the package's **Settings → Publishing access** page. Select **Require two-factor authentication and disallow tokens**. Save the setting. Remove any old automation token that is no longer needed. Trusted staging and approval keep working with this setting.
