# Check a packed whole-computer update

Run from the repository root on macOS or Linux with Git, tar, Node 24+, npm,
Python 3.9+, access to the public npm registry, and one free loopback port.
The driver creates real pseudo-terminals. The caller can be a CI job.
Use a non-root account for the protected prefix. A42 uses pnpm and Bun from
PATH with isolated homes. An absent manager is reported as `not run`.
A44 needs Windows and is separate on that platform.

**Use one runner per host.** An install in another fleet can block a plan
on this computer. Split work across separate VMs or computers.

```sh
node scripts/acceptance/run.mjs --list all
node scripts/acceptance/run.mjs pack
node scripts/acceptance/run.mjs all
node scripts/acceptance/run.mjs matrix
node scripts/acceptance/run.mjs A3
node scripts/acceptance/run.mjs A28,A38
node scripts/acceptance/run.mjs matrix 1/2
node scripts/acceptance/run.mjs matrix 2/2
node scripts/acceptance/run.mjs demos
node scripts/acceptance/run.mjs D4
node --test scripts/tests/update-acceptance.test.mjs
```

`all` runs the packed tests. `matrix` or `A71` checks all starting states.
`demos` selects D1–D5 and A72. An ID selects every case for that ID.
A comma list takes the union. The optional one-based `i/n` splits the selected
cases in round-robin order. Add `--list` first to see the jobs without packing.
A28 and A38 share one computer. D1, D2 and the large D3 repository reuse
their matrix starts in `all`. The destructive interruptions get fresh copies.
The final command exercises the driver, scheduler and SQLite controls offline.

By default each invocation builds **committed HEAD** once. It exports the
source, installs locked dependencies, increments the patch version in that
private copy and runs npm pack. The fleet serves the tarball as latest next
to five integrity-pinned published versions. Nothing is published. The server
stops when the run ends, including in pack mode.

To use the same candidate on several hosts, transfer the tarball from
`pack` and set both variables below. Use its independently recorded digest.
The runner verifies the bytes before installing them and records the runner
commit separately. Check out the corresponding sources for A65.

```sh
export MAKE_DOCS_FLEET_CANDIDATE="$CANDIDATE_PATH"
export MAKE_DOCS_FLEET_SHA256="$REVIEWED_SHA256"
node scripts/acceptance/run.mjs all 1/2
```

A Linux job after checkout and Node setup can run the following step.
For parallel jobs, download the same reviewed package, set both variables
above and append the part number to the command.

```yaml
- run: node scripts/acceptance/run.mjs all
  env:
    TMPDIR: ${{ runner.temp }}
```

| Test | What happens | Approximate time on a Mac |
| --- | --- | --- |
| Matrix | Plan, dry run, terminal approval or refusal and unchanged repeat. A41 checks the no-Store plan only | 15–70 s per start, about 2 min for the shared project fixture |
| A42 | Real manager installation, exact delegation and version check | 20 s per manager |
| A64 | Restore identical starting bytes between setup and update | 70 s |
| A65 | Check READMEs, guides, notes and help from the packed CLI | 5–10 s |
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
Use the ID after `matrix` in the inventory as the argument to the runner.
Paths name separate tests. Allow roughly 25–40 minutes for a serial packed run,
depending on network and filesystem speed. This estimate excludes release
qualification. Each part reports one line per exercised ID. Combine all parts
before claiming coverage. Shared case times count toward multiple IDs.
One failed shared case fails its IDs. A skipped platform or manager is
visible in the case detail and never counts as a pass.

`full` describes executable coverage. `partial` names the remaining gap.
`not run here` needs another platform. `release step` requires the release
operator. None of these labels certifies a particular build.

## Release checks

- **A67** runs the same reviewed tarball and digest on macOS and Linux with
  `all`. Archive the result summaries and check every part, including A42
  with both managers available. Run the setup regression tests and the fleet
  proofs named in the inventory. On Windows use Node 24+, Git, npm, tar,
  PowerShell and ConPTY with `node-pty` resolvable by Node. Set the two package
  variables and run `node scripts/acceptance/run.mjs A44`. This holds real
  locks during approval and checks the close-and-retry advice. Record the
  remaining main Windows rows separately. A44 alone cannot qualify Windows.
- **A68** is the owner-led walk on the Mini, Air and Studio. Record each
  starting version and Store, the displayed project groups, command and
  question counts, changed files and records. Check one command, one question,
  no false edit warnings and an unchanged repeat on each computer. Keep
  personal details out of shared evidence.
- **A69** follows publication. Verify public latest resolves to the reviewed
  release. In a disposable older installation run
  `npx -y "@brucewaynedecoy/make-docs@latest" update`, verify the resulting
  versions, Store and projects, then repeat with `make-docs update`.
  Only after success and explicit release approval, deprecate 2.2.1 with
  the first command in the message. Verify the published message with
  `npm view @brucewaynedecoy/make-docs@2.2.1 deprecated`.

## Read the evidence

The first line names a fresh temporary fleet's `evidence` folder. Start with
`results.json` (commit, SHA-256, evidence path and times), then open a case's `terminal.txt`,
`terminal.json` (keys requested, question count and exit), `changes.json`,
`before.json` and `after.json`. D1 records the old server's responses and
computer digests in `mcp.json`. The old server must refuse schema 11 without
changing the schema version, any table, projects or other files. SQLite may
create its shared-memory index and an empty WAL. In a combined run look under
`matrix/<state>/first` and `repeat` for the shared terminal evidence.
A72 records the time from Ctrl+C to exit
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
