# Fleet: test computers for the whole-computer update

These tools make small test computers for the W38 R0 work. Each computer has its own home, Store, install folders, agent files, and Git projects. The real published Make Docs packages 2.0.9, 2.1.1, 2.1.2, 2.2.0, and 2.2.1 make every state. The [W38 R0 backlog](../../docs/work/2026-12-15-w38-r0-one-command-update/00-index.md#starting-points) names the acceptance case of each state.

## Use

| Task | Command |
| --- | --- |
| List the states | `node scripts/fleet/main.mjs list` |
| Build one state and look at it | `node scripts/fleet/main.mjs build mini --root <temporary folder>/make-docs-fleet-look` |
| Remove that fleet | `node scripts/fleet/main.mjs remove --root <temporary folder>/make-docs-fleet-look` |
| Fast checks of the tools | `node --test scripts/tests/fleet-tools.test.mjs` |
| Prove every state (about 10.5 minutes on a Mac with 10 cores) | `npm run test:fleet` |
| Prove some states | `MAKE_DOCS_FLEET_STATES=mini,pulled npm run test:fleet` |

Add `--candidate <package file>` to `build`, or set `MAKE_DOCS_FLEET_CANDIDATE` for the tests, to serve a new package as `latest`. The candidate needs a version that is not published. Without it, `build` serves 2.2.1 as `latest`. The long test then makes a stand-in: the files of 2.2.1 with the version 2.2.2-fleet.1. So a test can see which states have the newest copy and which still have 2.2.1.

The first run gets the published packages from npm and checks each one against its pinned integrity. The tools need Git, Node 24 or newer, and a free local port. States that use a real terminal also need Python 3 on macOS or Linux. `fleet-tools.test.mjs` is part of `npm run test:smoke-harness`. The long test is not part of a pull request check.

## What the long test proves

[fleet-proof.mjs](../tests/fleet-proof.mjs) looks at each state from outside. It uses fixed facts and never a fact that the builder gives about itself: the full list of projects, the files of each installed copy against the published package, the SHA-256 of the managed files, the Git state (branch, staged and unstaged changes, commits, and branches), the version in each Store record, and who holds the setup lock. Some tests break a state on purpose and show that the proof then fails.

## Use in a test

```js
import { Fleet } from '../fleet/fleet.mjs';
import { buildState } from '../fleet/states.mjs';

const fleet = new Fleet({ root: fixedFolder, candidate });
const { computer } = buildState(fleet, 'mini');
const before = computer.snapshot();
const run = computer.terminal(['update'], { npx: 'latest', otherwise: '\r' });
assert.equal(run.questions.length, 1);
fleet.remove();
```

- `computer.makeDocs(args, { copy, npx, stop })` runs one copy or `npx`. `stop: { project, after, mode }` ends the process right before a project write: `kill` acts as a power loss, and `fail` gives a disk error.
- `computer.terminal(args, { answers, otherwise })` runs a real terminal, sends keys, and returns the questions. Without `otherwise`, a question with no answer ends the run and is in `unexpected`.
- `computer.snapshot()` gives a digest of every file, for a check that nothing changed.
- `computer.storeFacts()` reads the Store with SQLite. No Make Docs code runs.
- `fleet.setRegistry({ tags, deprecated, mode })` changes what npm sees. `mode: 'no-make-docs'` turns Make Docs off. `fleet.makeDocsRequests()` lists each request for Make Docs.

## Folder safety

- A fleet works only in a folder with a name that starts with `make-docs-fleet`, inside the system temporary folder, outside every Git repository. It refuses a folder with files that no fleet made.
- `assertInside` in [guard.mjs](guard.mjs) is the one check. Every write, removal, and work folder goes through it right before the use. It resolves the real path, and it refuses a path outside the fleet, a link in the path, and a `..`. Only the functions of that file change files.
- Names are simple names, and versions are real version numbers.
- A fleet removes only a folder with its own marker file that names this folder.
- Each command gets its environment from a short list. The home, the Store, npm, Git, and agent folders must all be inside the fleet. An empty value stops the command before any file is made, also for a run in a terminal.
- Each Git command uses `git -C` with a full path that was checked. Before it, the fleet asks Git for the real Git folder, the common folder, the work folder, and each remote. All of them must be inside the fleet.
- Each install folder has its own copy of Node and npm, so `npm install -g` can change only that folder.

## Limit the search for copies

A fleet cannot hide fixed system folders from a command that looks for them by their full path, such as `/opt/homebrew` or `/usr/local`. `make-docs update --dry-run` and `make-docs update --json` do that search. Two environment values limit it:

| Value | Effect |
| --- | --- |
| `MAKE_DOCS_UPDATE_SEARCH_LIMIT` | The search for copies and agent entries reads nothing outside this folder. It checks each link before it follows it. |
| `MAKE_DOCS_UPDATE_SEARCH_ROOT` | The fixed system folders start here, so `/opt/homebrew` becomes `<root>/opt/homebrew`. Without it, they start at the limit. It must be inside the limit. |

Each value must be the full path of a folder that exists, and not a whole drive. A value that cannot be used stops the command with exit code 1 before it reads anything. It never means "search the whole computer".

The fleet does not set these values by itself yet. Set the limit in the test before the command runs, and after the last `orderPath`, because `orderPath` makes a new environment:

```js
computer.env.MAKE_DOCS_UPDATE_SEARCH_LIMIT = computer.root;
```

The limit is only for this search. It does not limit the projects in the Store or Git. The published packages up to 2.2.1 do not know these values. Never run a command with this search in a fleet without the limit.

## States made by hand

Two facts in `every-project-row` come from a direct change of the test Store, because no published command makes them: the folder on a drive that is not connected, and the unverified records.
