# Make Docs

Make Docs helps you and your AI agents plan work, do it, and keep the project documents current. It gives each project a place for designs, plans, product requirements (PRDs), and work backlogs. A command-line tool gives people the operations, and a Model Context Protocol (MCP) server gives most of them to agents. Some actions, such as applying a project release, require a terminal.

Your project knowledge stays in your repository. Make Docs keeps its own install and work records in a Store on your computer.

## Before you install or upgrade

If this is your first install on one computer, go to [Install](#install).

**To upgrade from any older version,** close your agent apps, open a terminal, and run:

```bash
npx -y "@brucewaynedecoy/make-docs@latest" update
```

From version 2.2.2 on, the command is `make-docs update`. It shows one plan and asks one question. Then it updates each copy of the tool on this computer, the Store, and each project that is safe to update. It lists the projects that need you, with one next step for each. It never commits, and it never changes text that you wrote. Run it again at any time: it does only what is left.

- **More than one computer:** run the command on each one. After the first one, commit and push, and run `git pull` in your projects on the next computer before you update it.
- **The Store:** this is the `.make-docs` folder in your home folder, unless you set `MAKE_DOCS_HOME`. Version 2.2.3 changes it to schema 11. Make Docs makes a backup first. The change is one-way: version 2.2.2 and older can't open the Store after it. If computers share one Store folder, update every copy of the tool on each of them before you approve.

**To stay on 2.1.2:**

- Install that exact version: `npm install -g "@brucewaynedecoy/make-docs@2.1.2"`. With `npx`, use `npx "@brucewaynedecoy/make-docs@2.1.2"`.
- Don't use `@latest`, a command with no version, or `make-docs update`. Those select the newest version.

**What you wait for if you stay on 2.1.2:**

- Work evidence with history, checkpoints, export, and import. Findings stay open until you resolve them.
- Saved workflows (`factory pattern`) for the factory, checks of the model and effort that a tool supports, and one-use grants.
- Decision scopes and the decision log.
- `make-docs project release`, for a registered folder that now holds a different project.

**What 2.1.2 already has:**

- Fixes for the recovery of projects that an older version set up.
- Fixes for how setup keeps or replaces the MCP key of each agent tool.
- Clearer reports about checkouts and the Store.

[Upgrading Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-upgrade-upgrading-make-docs.md) explains the screens, what to do after a stop, and the messages you can see.

## Install

Make Docs needs Node.js 24 or newer and npm.

Install the tool:

```bash
npm install -g "@brucewaynedecoy/make-docs"
```

Then go to your project folder and run:

```bash
make-docs setup --dry-run
make-docs setup
```

Both commands ask a few questions in a terminal. The first command then shows the plan and changes nothing. The second command shows the changes to **This computer** and to **This project**, and asks you to approve each group.

To run Make Docs without an install, use `npx`:

```bash
npx "@brucewaynedecoy/make-docs@latest" setup --dry-run
npx "@brucewaynedecoy/make-docs@latest" setup
```

[Installing Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/getting-started-installing-make-docs.md) explains each choice.

## Main commands

The `make-docs` command has twelve groups. Run `make-docs <group> --help` to list the commands of a group.

| Group | Use | Learn more |
| --- | --- | --- |
| `setup` | Install, sync, or remove Make Docs in a project. Set up this computer. | [Installing Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/getting-started-installing-make-docs.md) |
| `project` | See and repair a project: state, folders, paths, and document style. | [Managing Projects and Resources](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-managing-projects-and-resources.md) |
| `resource` | List, read, or copy the Make Docs rules and templates. | [Managing Projects and Resources](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-managing-projects-and-resources.md) |
| `work` | Find the next work, claim it, report on it, and record evidence. | [Managing Work and Reviewing Backlogs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-managing-work-and-reviewing-backlogs.md) |
| `backlog` | Read the whole backlog and open the review app. | [Managing Work and Reviewing Backlogs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-managing-work-and-reviewing-backlogs.md) |
| `lifecycle` | Start, track, and finish lifecycle runs. | [Lifecycle and Decisions Reference](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-reference-lifecycle-and-decisions.md) |
| `decision` | Say which choices an agent can make, and read the decision log. | [Choosing Check-In or Decision Log](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-choosing-check-in-or-decision-log.md) |
| `factory` | Run approved work through worker and reviewer agents. | [Running the Factory](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-running-the-factory.md) |
| `check` | Check PRDs and test records. Changes nothing. | [Recording Evidence and Checking Results](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-recording-evidence-and-checking-results.md) |
| `mcp` | Serve the Make Docs tools to agents. | [Using MCP with Agents](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-using-mcp-with-agents.md) |
| `update` | Update the Make Docs tool on this computer. | [Upgrading Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-upgrade-upgrading-make-docs.md) |
| `uninstall` | Remove the Make Docs tool from this computer. | [Managing Installations](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-lifecycle-managing-installations.md) |

## What each group does

### `setup`

`setup` installs Make Docs in a project. Run it again later to sync the project with your saved choices. It also changes your choices, manages Skills, makes backups, and removes Make Docs from a project.

```bash
make-docs setup --dry-run
```

Learn more: [Installing Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/getting-started-installing-make-docs.md) and [Managing Installations](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-lifecycle-managing-installations.md).

### `project`

`project` shows the state of one project and the next safe step. Use it after you move or copy a project folder, and to find and fix unsafe paths, broken links, and Markdown style problems. The `project release` commands need 2.2.0 or later.

```bash
make-docs project state status
```

Learn more: [Managing Projects and Resources](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-managing-projects-and-resources.md).

### `resource`

System resources are the contracts, prompts, references, and templates that tell agents how to write each kind of document. `resource` lists and reads them straight from the installed tool. A copy in your project is optional.

```bash
make-docs resource list
```

Learn more: [Managing Projects and Resources](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-managing-projects-and-resources.md).

### `work`

`work` runs the work queue. It lists the work that is ready, lets one person or agent claim a piece of work, and records progress and evidence. Evidence checkpoints, export, and import need 2.2.0 or later.

```bash
make-docs work next
```

Learn more: [Managing Work and Reviewing Backlogs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-managing-work-and-reviewing-backlogs.md) and [Recording Evidence and Checking Results](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-recording-evidence-and-checking-results.md).

### `backlog`

`backlog` reads every work record into one snapshot. Use it to review the full backlog, save review notes, and open the review app.

```bash
make-docs backlog snapshot --target-root .
```

Learn more: [Managing Work and Reviewing Backlogs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-managing-work-and-reviewing-backlogs.md).

### `lifecycle`

A lifecycle run records one pass of work from start to finish. `lifecycle` starts a run, adds checkpoints and evidence, and marks the run as done, failed, or stopped.

```bash
make-docs lifecycle list
```

Learn more: [Lifecycle and Decisions Reference](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-reference-lifecycle-and-decisions.md).

### `decision`

`decision` needs 2.2.0 or later. A decision scope says which choices an agent can make without you. The decision log records each choice, so you can read it later and overrule it.

```bash
make-docs decision scope show
```

Learn more: [Choosing Check-In or Decision Log](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-choosing-check-in-or-decision-log.md).

### `factory`

The factory gives approved backlog work to worker agents, and a separate reviewer checks each result. `factory` saves the setup, shows the status, and records each assignment. Saved workflows need 2.2.0 or later.

```bash
make-docs factory status
```

Learn more: [Running the Factory](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-running-the-factory.md).

### `check`

`check` examines PRDs, decomposition output, performance evidence, and user test records. It reports problems and changes nothing.

```bash
make-docs check prd
```

Learn more: [Recording Evidence and Checking Results](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-recording-evidence-and-checking-results.md).

### `mcp`

`mcp` gives agents access to Make Docs operations. Some actions, such as applying a project release, require a terminal. A profile limits the tools to one kind of task. A tool that writes needs an explicit write setting, and some tools need one more approval by name.

```bash
make-docs mcp --profile backlog
```

Your agent tool starts this command, not you. Setup writes the entry for it, with the connection ID and the key that the command needs. To use a profile, add it to the arguments of that entry and keep the rest.

For a command that has an MCP tool, take the command after `make-docs` and change spaces and hyphens to underscores to get the tool name. For example, `make-docs check prd` is the tool `check_prd`.

Learn more: [Using MCP with Agents](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-using-mcp-with-agents.md).

### `update`

`update` updates Make Docs on this whole computer: each copy of the tool, the Store, and each project that is safe to update. It shows one plan and asks one question. Only a person in a terminal can approve it. The first time, from a version before 2.2.2, use the `npx` command in [Before you install or upgrade](#before-you-install-or-upgrade).

```bash
make-docs update --dry-run
make-docs update
```

The first command only shows the plan. When you run `make-docs` alone in a terminal, it looks for a newer version at most once a day. To turn that off, set `MAKE_DOCS_UPDATE_CHECK=off`.

Learn more: [Upgrading Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-upgrade-upgrading-make-docs.md).

### `uninstall`

`uninstall` removes the Make Docs tool from this computer. It doesn't change project files, and it keeps the Store unless you ask it to delete the Store. To remove Make Docs from one project, use `make-docs setup remove`.

```bash
make-docs uninstall
```

Learn more: [Managing Installations](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-lifecycle-managing-installations.md).

## How work moves

The usual path is **design → plan → PRD → work backlog**. After that, agents and people do the work in the backlog, review it, and record what happened.

| Directory | Purpose |
| --- | --- |
| `docs/designs/` | Record a decision and its reasons. |
| `docs/plans/` | Explain the approach before the work starts. |
| `docs/prd/` | Describe the current product. |
| `docs/work/` | Record what to do and in what order. |

You don't have to start at the first step. A project can start from a design, from an existing codebase, or from PRDs that it already has. See [How Make Docs Stages Fit Together](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-how-make-docs-stages-fit-together.md).

## What setup creates

Setup writes only the files that you approve:

```text
.make-docs/
  config.yaml          # Project name, ID, and settings
  system/              # Agent instructions and optional resource copies
docs/
  designs/             # Design decisions
  plans/               # Plans
  prd/                 # Current product requirements
  work/                # Work backlogs
AGENTS.md              # Instructions for Codex, when selected
CLAUDE.md              # Instructions for Claude Code, when selected
```

Setup keeps your edits and the files that it didn't create. When a managed file has changed, setup asks you what to do.

## Optional Skills

The package includes nine Skills. A Skill gives an agent the steps for one kind of task. A new setup installs none. Use `make-docs setup skills` to select them.

| Skill | Use |
| --- | --- |
| `archive-docs` | Archive completed project documents. |
| `backlog-review` | Review the work backlog and explain what needs attention. |
| `cleanup-docs` | Clean up project documentation. |
| `decompose-codebase` | Turn an existing codebase into PRDs and a rebuild backlog. |
| `factory` | Run a ready factory workflow on approved backlog work. |
| `factory-setup` | Set up and prove a factory workflow with your own agent tools. |
| `human-experience` | Review a result that people read or use. |
| `naive-uat` | Guide Unassisted Goal Testing, where a tester tries a goal without help. |
| `preflight` | Review a phase before the work starts. |

See [Installing and Managing Skills](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/skills-installing-and-managing-skills.md).

## Find a guide by task

<!-- vale Google.Colons = NO -->

- Install Make Docs: [Installing Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/getting-started-installing-make-docs.md)
- Take one small idea to a finished task: [Your First Project](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/getting-started-your-first-project.md)
- Understand designs, plans, PRDs, and backlogs: [How Make Docs Stages Fit Together](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-how-make-docs-stages-fit-together.md)
- Upgrade, or stay on 2.1.2: [Upgrading Make Docs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-upgrade-upgrading-make-docs.md)
- Connect an agent tool: [Setting Up Projects and Harness Access](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-setting-up-projects-and-harness-access.md) and [Using MCP with Agents](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-using-mcp-with-agents.md)
- Sync, change, back up, or remove an install: [Managing Installations](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-lifecycle-managing-installations.md)
- Move a project folder or add a checkout: [Managing Projects and Resources](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-managing-projects-and-resources.md)
- Find, claim, and close work: [Managing Work and Reviewing Backlogs](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-managing-work-and-reviewing-backlogs.md)
- Record evidence and check results: [Recording Evidence and Checking Results](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-recording-evidence-and-checking-results.md)
- Choose how often an agent asks you: [Choosing Check-In or Decision Log](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-choosing-check-in-or-decision-log.md)
- Run the factory: [Running the Factory](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/workflows-running-the-factory.md)
- Use Skills: [Installing and Managing Skills](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/skills-installing-and-managing-skills.md) and [Decomposing an Existing Codebase](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/skills-decomposing-an-existing-codebase.md)
- Look up a command: the references for [setup, projects, and MCP](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-reference-setup-projects-and-mcp.md), [work and backlog](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-reference-work-and-backlog.md), [lifecycle and decisions](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-reference-lifecycle-and-decisions.md), and [factory and checks](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/cli-reference-factory-and-checks.md)
- Read the names of plans and backlogs: [Understanding W/R/P Coordinates](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/concepts-wave-revision-phase-coordinates.md)
- Fix an error: [Troubleshooting Common Errors](https://github.com/brucewaynedecoy/make-docs/blob/main/docs/assets/user/troubleshooting-common-errors.md)

<!-- vale Google.Colons = YES -->

## Package contents

The npm package contains this README, the license, the built tool in `dist/`, the documentation template, and the Skill registry files. It doesn't contain the repository's own plans, work records, or source code.

## More help

The guides above are in the [Make Docs repository](https://github.com/brucewaynedecoy/make-docs). They describe the newest version. A guide says "2.2.0 or later" where a feature needs it. Report a problem in the [issue tracker](https://github.com/brucewaynedecoy/make-docs/issues).

## License

MIT
