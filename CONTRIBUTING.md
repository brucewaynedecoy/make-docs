# Contributing to Make Docs

Thanks for helping improve Make Docs. Open an issue before starting a large change so maintainers can agree on its scope.

## Make a change

1. Fork the repository and create a branch for your change.
2. Make the smallest useful change. Update the relevant docs and tests.
3. Run `npm ci`, `npm run build`, `npm test`, and `npm run validate:defaults` from the repository root.
4. Open a pull request against `main`. Explain the change and list the checks you ran.

Make Docs keeps the published CLI in `packages/cli` and its shipped template in `packages/docs/template`. Changes to shipped Make Docs resources belong in the template first. The maintainer repo also uses an installed copy of that template. See [AGENTS.md](AGENTS.md) for that source rule.

Pull requests run automated checks. Code owners may review and ask for changes. GitHub does not require an approving review or a passing check to merge. A maintainer decides when a change is ready. Outside contributor workflows need maintainer approval before they run.

Maintainers can follow [RELEASING.md](RELEASING.md) to publish a new npm version.

## Check documentation prose

Install Vale 3.30.0 and run these commands from the repository root:

```sh
vale --no-global sync
vale --no-global --no-exit CONTRIBUTING.md
```

Replace `CONTRIBUTING.md` with the relative path to your document. The root `.vale.ini` enables Vale and Google for the root guides and agent instructions, guides under `docs/assets/`, designs, plans, product requirements, work records, and package Markdown, including shipped docs and skill sources. Archives, test fixtures, generated Markdown, and installed copies of shipped docs and skills are out of scope. `vale sync` downloads the style to `.github/vale/`. That directory also holds the project vocabulary, which is tracked in Git. With Vale on your `PATH` and the style synced, pi-lens uses its built-in Vale runner.

The **Documentation prose** check attaches a `vale-report` for changed, in-scope Markdown files on pull requests. It checks each changed file in full. To scan all tracked, in-scope Markdown, run **Documentation prose** manually from the **Actions** tab. Findings are advisory during the pilot. If a rule recommends a change that would make a passage worse, bring the passage and rule name to review before adding an exception.

## Report a security issue

Do not open a public issue for a suspected security flaw. Follow [SECURITY.md](SECURITY.md) instead.
