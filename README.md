# Make Docs

Make Docs helps teams plan, build, and keep project documentation current with AI agents. It provides routes for designs, plans, product requirements (PRDs), and work backlogs. Its TypeScript CLI and Model Context Protocol (MCP) server use the same set of operations and system resources. Project knowledge stays in the repository. A global Make Docs Store keeps managed install and recovery records.

On npm, the package is [`@brucewaynedecoy/make-docs`](https://www.npmjs.com/package/@brucewaynedecoy/make-docs). The `latest` tag selects the current stable release. The `next` tag selects a prerelease.

## Quick start with npm

Make Docs 2.0.4 needs Node.js 24 or newer with built-in SQLite, npm, and a target project directory. Run these commands from the project directory:

```bash
npx @brucewaynedecoy/make-docs@latest setup --dry-run
npx @brucewaynedecoy/make-docs@latest setup
```

The dry run previews changes. The next command opens guided setup and asks for approval before it applies changes. See [Installing Make Docs](docs/assets/user/getting-started-installing-make-docs.md) for the full setup choices.

## Quick start from this checkout

Make Docs 2.0.4 needs Node.js 24 or newer with built-in SQLite, npm, and a target project directory. From this repository's root, replace `../your-project` with an existing project path:

```bash
npm install
npm run build -w packages/cli
node packages/cli/dist/index.js setup --target ../your-project --dry-run
node packages/cli/dist/index.js setup --target ../your-project
```

The dry run shows the proposed changes. The next command opens guided setup. Setup reviews changes to **this computer** and **this project** in separate groups when both have changes. It asks for approval before it applies each group.

A fresh setup selects all four document areas and project instructions for Codex and Claude Code. It installs no Skills unless you select them. The installed package already includes the system resources. Local copies are optional. You can select `none` for machine-level agent access and still use project instructions and resource reads.

Run bare `make-docs` to start guided setup in a project with no install. In an installed project, bare `make-docs` shows status and help. It doesn't sync files. Use `make-docs setup` to sync saved selections, `make-docs setup reconfigure` to change them, and `make-docs setup --dry-run` to preview a sync.

Use [Building and Installing the CLI Locally](docs/assets/maintainer/cli-development-local-build-and-install.md) to test this source checkout. Use [Installing Make Docs](docs/assets/user/getting-started-installing-make-docs.md) for the full setup choices and review steps.

## How work moves

The usual planning path is **design → plan → PRD → work backlog**. A team can start from a design, an existing codebase, or an active PRD set. An agent can create a full PRD set for a new product or update the relevant requirements and make a smaller backlog for a change. Implementation, review, release, and archive work then follow the approved backlog.

| Directory | Purpose | Common name |
| --- | --- | --- |
| `docs/designs/` | Record a decision and its reasons. | `YYYY-MM-DD-<slug>.md` |
| `docs/plans/` | Explain the approach before execution. | `YYYY-MM-DD-w{W}-r{R}-<slug>/` |
| `docs/prd/` | Describe the current product. | `NN-<slug>.md` |
| `docs/work/` | Record what to do and in what order. | `YYYY-MM-DD-w{W}-r{R}-<slug>/` |

A new PRD set starts with `00-index.md`, `01-product-overview.md`, `02-architecture-overview.md`, `03-open-questions-and-risk-register.md`, and `04-glossary.md`. Add requirements documents for individual subsystems as needed. See [How Make Docs Stages Fit Together](docs/assets/user/workflows-how-make-docs-stages-fit-together.md) and [Understanding W/R/P Coordinates](docs/assets/user/concepts-wave-revision-phase-coordinates.md).

## What setup creates

Setup writes only the selected project files. The default profile enables `designs`, `plans`, `prd`, and `work`. The profile keeps dependencies in order. `prd` needs `plans`, and `work` needs both `plans` and `prd`.

```text
.make-docs/
  config.yaml          # Project identity and portable settings
  system/              # Agent routes and optional local resource files
  archive/             # Project archives and history, created when needed
docs/
  designs/             # Design decisions
  plans/               # Plans
  prd/                 # Current product requirements
  work/                # Work backlogs
  assets/              # Shared and audience assets, created when needed
AGENTS.md              # Root Codex instructions when selected
CLAUDE.md              # Root Claude Code instructions when selected
```

The configured agent tools get short instruction files at the project root and in relevant directories. Make Docs creates `docs/assets/` and archive folders only when needed. Built-in `user` and `maintainer` Personas describe the intended audience. You can set display fields and add custom Personas in `.make-docs/config.yaml`.

The global Make Docs Store records installed selections, file ownership, applied hashes, operation progress, and recovery state. It lives outside the project. Make Docs doesn't create a current project-local manifest or state folder. Managed setup stops if it can't record the required Store state. You can still work on documents without running `make-docs` or recording optional state.

Setup preserves local edits and unmanaged files. It asks for review when a managed file has changed or a path conflicts. Backup and conflict copies keep content local. The Store keeps their operation records.

## CLI and MCP

The `make-docs` command has eleven top-level groups, one for each capability. Run `make-docs <group> --help` to list a group's commands and options.

| Group | Main use |
| --- | --- |
| `setup` | Install, sync, or remove Make Docs in this project. Set up this computer and check the Store. |
| `project` | See and repair this project: state, checkouts, Personas, layout, paths, and the doctor. |
| `resource` | List, read, or copy Make Docs system resources. |
| `work` | Find work items and record work evidence. |
| `backlog` | Read the backlog, use its review cache, and open the review app. |
| `lifecycle` | Start, track, and finish lifecycle runs. |
| `factory` | Run approved backlog work through workers and review. Check and save the setup, workflows, proofs, and assignments. |
| `check` | Check product requirements, performance evidence, and user test records. Changes nothing. |
| `mcp` | Serve Make Docs tools to agents over MCP. |
| `update` | Update the installed make-docs tool. |
| `uninstall` | Remove make-docs from this computer. |

To get the MCP tool name, take the command after `make-docs` and replace spaces and hyphens with underscores. For example, `make-docs check prd` is the tool `check_prd`.

The MCP server gives agents tools and resource reads from the same operation core as the CLI. System resources use stable `make-docs://system/<type>/<path>` names for contracts, prompts, references, and templates. MCP writes require an explicit write setting. Dry runs and named approvals follow the same rules as CLI operations.

## Optional skills

The npm package includes these nine first-party Skills. A fresh setup selects none. Use `make-docs setup skills` to select or manage them.

| Skill | Use |
| --- | --- |
| `archive-docs` | Archive completed project documents. |
| `backlog-review` | Review the work backlog and explain current focus and attention. |
| `cleanup-docs` | Clean up project documentation. |
| `decompose-codebase` | Map an existing codebase into a PRD set and a rebuild backlog. |
| `factory` | Run a ready factory workflow on approved backlog work when requested. |
| `factory-setup` | Set up and prove a factory workflow with your own agent tools when requested. |
| `human-experience` | Review a human-facing result when requested. |
| `naive-uat` | Guide Unassisted Goal Testing. |
| `preflight` | Review readiness before execution when requested. |

Project Skills use standard Codex or Claude Code Skill paths for the selected tools. Global Skills use a shared home location with selected tool access. The built-in Skill files come with the npm package, so installing one doesn't require a separate download. See [Installing and Managing Skills](docs/assets/user/skills-installing-and-managing-skills.md).

## System resources and customization

`packages/docs/template/` is the upstream source for shipped system resources. You can read those resources with `make-docs` even if you haven't copied them into your project. Use `make-docs resource list` and `make-docs resource read <uri>` to find and read them.

A project can select local system-resource copies under `.make-docs/system/{contracts,prompts,references,templates}/`. Edit a project-owned local override only when the project needs different rules or text. Use `docs/assets/project/` for shared project knowledge and `docs/assets/<persona>/` for audience material. Use `make-docs setup reconfigure` to change which document areas or resources Make Docs manages.

Changes to Make Docs defaults belong upstream in `packages/docs/template/`. This repository is also a consumer of that template, so maintainers then apply the upstream changes to its root `.make-docs/` and `docs/` instance. See the [maintainer operations guide](docs/assets/maintainer/maintainer-dogfood-and-maintainer-operations.md).

## Guides

<!-- vale Google.Colons = NO -->

- Start and manage an install: [Installing Make Docs](docs/assets/user/getting-started-installing-make-docs.md) and [Managing Installations](docs/assets/user/cli-lifecycle-managing-installations.md).
- Choose a work path: [How Stages Fit Together](docs/assets/user/workflows-how-make-docs-stages-fit-together.md) and [Choosing the Right Route](docs/assets/user/workflows-choosing-the-right-route-for-your-project.md).
- Use Skills: [Installing and Managing Skills](docs/assets/user/skills-installing-and-managing-skills.md) and [Decomposing an Existing Codebase](docs/assets/user/skills-decomposing-an-existing-codebase.md).
- Maintain the package: [Template Assets and Generated Routers](docs/assets/maintainer/template-assets-and-generated-routers.md), [Building the CLI Locally](docs/assets/maintainer/cli-development-local-build-and-install.md), and [Packaging and Release](docs/assets/maintainer/release-packaging-validation-and-release-reference.md).

<!-- vale Google.Colons = YES -->

## Repository layout and contributing

This repository uses npm workspaces:

```text
packages/
  cli/           # Publishable TypeScript CLI and MCP server
  docs/template/ # Upstream project template and system resources
  skills/        # Upstream first-party Skill files
docs/            # This repository's project documents and dogfood instance
scripts/         # Packaging, sync, and validation scripts
```

The CLI build uses `packages/docs/template/`. Package preparation copies that template into the tarball and embeds the declared first-party Skill files in the built tool. The tarball doesn't include this repository's own project docs, root agent instructions, or source packages.

Common maintainer checks from the repository root:

```bash
npm install
npm run build -w packages/cli
npm test -w packages/cli
npm run validate:defaults -w packages/cli
npm run smoke:pack
bash scripts/check-instruction-routers.sh
```

Read [Packaging, Validation, and Release Reference](docs/assets/maintainer/release-packaging-validation-and-release-reference.md) before release work. The instruction-router check keeps paired `AGENTS.md` and `CLAUDE.md` files aligned.

## License

MIT. See [LICENSE](LICENSE).
