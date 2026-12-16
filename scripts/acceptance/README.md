# Check a packed whole-computer update

Run from the repository root on macOS or Linux with Git, tar, Node 24+, npm,
Python 3.9+, access to the public npm registry, and one free loopback port.
The driver creates real pseudo-terminals. The caller can be a CI job.
Windows still needs a ConPTY driver, Windows command shims and lock checks.
On a GitHub Linux runner, check out the commit and select Node 24 or newer.
Use this single step from the repository root. It builds its own dependencies.

```yaml
- run: node scripts/acceptance/run.mjs all
  env:
    TMPDIR: ${{ runner.temp }}
```

Run the demonstrations serially. During D4 a concurrent Make Docs install
anywhere on the host can correctly block recovery, even in another fleet.

```sh
node scripts/acceptance/run.mjs pack
node scripts/acceptance/run.mjs all
node scripts/acceptance/run.mjs D4
node --test scripts/tests/update-acceptance.test.mjs
```

Each invocation of the runner builds **committed HEAD** once. Commit product
changes before testing. It exports the source, installs locked dependencies,
increments the patch version in that private copy, and runs npm pack. The
fleet serves the resulting tarball as latest next to five integrity-pinned
published versions. The server stops when the run ends, including in pack
mode. Nothing is published. The final command tests the driver offline.

| Test | What happens | Approximate time on a Mac |
| --- | --- | --- |
| D1 | Upgrade two copies, schema 9 and four projects with a 2.1.2 MCP server open | 30 s |
| D2 | Finish the Mini with lanyard done and setup cancelled in ursa | 40 s |
| D3 | Hard links, project Skills, mixed projects and the 485-commit gap with 61 worktrees, then try the safe advice | 2 min |
| D4 | Kill and resume at four write boundaries, including an unknown npm result | 2–4 min |
| D5 | Decline, interrupt, close input, accept, then run the installed command again | 1 min |
| A72 | Interrupt first setup at each of 12 questions, including Copilot, Skills and Git hooks | 1–2 min |

Allow another 10–30 seconds for packing and registry startup. These are
estimates. Network speed and npm version matter. See `results.json` for the
measured seconds and failures. A failed case exits nonzero after the selected
tests finish. [inventory.tsv](inventory.tsv) maps A1–A72 to checks and gaps.
Use D1–D5 or A72 as the last argument to `node scripts/acceptance/run.mjs`.
Paths name additional executable tests, separate from the packed run.
The coverage column describes automation, independent of the latest verdict.
`partial` leaves the named variants open. `open` means there is no acceptance
test for the ID yet. Building a starting state alone does not test the upgrade.

## Read the evidence

The first line names a fresh temporary fleet's `evidence` folder. Start with
`results.json` (commit, SHA-256, evidence path and times), then open a case's `terminal.txt`,
`terminal.json` (keys requested, question count and exit), `changes.json`,
`before.json` and `after.json`. D1 records the old server's responses and
computer digests in `mcp.json`. The old server must refuse schema 10 without
changing the schema version, any table, projects or other files. SQLite may
create its shared-memory index and an empty WAL. A72 records the time from Ctrl+C to exit
and rejects another question, a wait over three seconds or changed files.
D4 also saves npm starts, exits and kill
points in `trace.jsonl`. Keep the fleet private. It contains disposable
credentials and local paths. To remove it later, use
`node scripts/fleet/main.mjs remove --root <parent-of-evidence>`.

The [fleet guards](../fleet/README.md#folder-safety) constrain homes, Stores,
agent settings, temporary files, npm prefixes, discovery and local Git remotes.
The observer hashes names, modes, links, contents and Git metadata. It opens
private SQLite copies with their journals, checks integrity and rows, and
verifies both installed packages and their version output. Update messages
never certify a state change. The driver checks the question and compares
bytes before answering. D3 checks advice separately and runs only fixed
commands on the disposable computers. Setup review stops at the first question.
