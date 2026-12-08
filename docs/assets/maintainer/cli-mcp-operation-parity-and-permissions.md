---
title: CLI/MCP Operation Parity and Permissions
kind: guide
path: cli/mcp
persona: "maintainer"
status: draft
order: 30
tags:
  - cli
  - mcp
  - parity
  - permissions
applies-to:
  - cli
  - mcp
related:
  - "cli-development-local-build-and-install.md"
  - "../user/cli-lifecycle-managing-installations.md"
  - "../../../.make-docs/archive/legacy-playbooks/library/developer/playbooks-development-runner-architecture.md"
  - "release-packaging-validation-and-release-reference.md"
  - "../../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md"
  - "../../prd/18-compatibility-classification-and-migration-safety.md"
  - "../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md"
  - "../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md"
  - "../../prd/28-shared-agentics-installation-and-harness-exposure.md"
  - "../../prd/35-run-playbook-state-machine-and-portability.md"
  - "../../prd/30-plugin-substrate-and-workflow-bundles.md"
  - "../../prd/39-cli-command-model-and-operation-registry.md"
  - "../../prd/39-cli-command-model-and-operation-registry.md"
  - "../../plans/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-overview.md"
  - "../../work/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-index.md"
  - "../../work/2026-07-01-w18-r11-cli-command-reorganization-and-operation-registry/00-index.md"
---

# CLI/MCP Operation Parity and Permissions

## Overview

This guide is the maintainer contract for TypeScript CLI/MCP operation work. W10 R8 ships the first read-first MCP stdio surface through `make-docs mcp`; this guide defines how shipped and future MCP tools map back to existing TypeScript operation domains before maintainers document, package, or claim broader support for them.

The current implementation authority is the TypeScript package CLI. Rust is shelved indefinitely and is not a v2 prerequisite, package-validation target, MCP owner, or command-runtime peer. Future CLI, MCP, skill, plugin, and playbook surfaces must preserve the same manifest, config, asset, audit, compatibility, conflict, dry-run, backup, uninstall, and permission contracts.

## Current Boundary

Do not add MCP tools as independent behavior.

Deterministic behavior belongs in modular TypeScript operation domains under `packages/cli/src/operations/<domain>/`. Public CLI dispatch and MCP tool handlers should parse transport-specific input, call the shared domain function, and render the result. They should not own domain logic.

Since W18 R11 Phase 1, the operation registry at `packages/cli/src/operations/registry.ts` is the single source of truth for which deterministic operations exist per [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) R-REG-1. Each operation is registered once with a stable, append-only `domain.verb` or `domain.object.verb` identifier, a zod input schema, a `read`/`write` mutation classification, and a handler taking the typed input plus an injected execution context. Per-operation definition modules live under `packages/cli/src/operations/<domain>/ops/<verb>.ts` and delegate to the domain implementation; the definition module owns the identifier and contract, never the logic. Surfaces adapt transport input into the operation's typed input, call `invokeOperation`, and render the result; dry-run, write-permission, and named-approval gating are enforced uniformly by the registry dispatch from the context's `writesAllowed`, `dryRun`, and `approvals` fields, so a surface must not add its own write checks (the MCP `allowWrite` argument now only populates the context). Dependency direction is one-way and mechanically pinned by `packages/cli/tests/operation-dependency-direction.test.ts`: surfaces import the core, the core never imports a surface, and no surface imports another surface (R-CORE-2). W26 R1 gives each admitted registry operation one explicit MCP name in `MCP_TOOL_NAME_BY_OPERATION`. The name map changes presentation only. Registry definitions still supply input schema, access, and behavior. `verifyDerivedMcpToolParity()` and `tests/mcp-derivation.test.ts` check both directions. Old MCP names have no aliases. The [W26 R1 name list](../../plans/2026-10-23-w26-r1-mcp-tool-names/01-name-contract.md) gives every replacement. Never hand-add an operation tool.

The registered domains and identifiers, pinned append-only by `packages/cli/tests/registry-contract.test.ts`:

| Domain | Identifiers |
| --- | --- |
| `playbook` | `validate`, `catalog`, `resolve`, `capabilities`, `start`, `invoke`, `status`, `next`, `advance`, `gate`, `resume`, `close` (all active since the W18 R7 state-machine engine landed), plus the W18 R7 Phase 4 portability pair `run.export` and `run.import` |
| `package` | `plan`, `surface-resolve`, `write`, and — since W18 R12 — the `ship` composite, registered per the no-CLI-only-composites rule below |
| `work` | `item.resolve`, `evidence.record`, `evidence.read` — the retained work-operation slots keyed to the W18 R10 global-store project-state model |

Since W18 R12 Phase 3, the CLI registry groups (`work`, `backlog`, `lifecycle`, `factory`, and `check`; before W33 R0 the `run` root) additionally carry two presentation-layer constructs that never reach MCP, governed by the PRD 39 agent-invariance rule (R-INV-1): operation result objects, MCP tool output, and the machine-readable CLI output remain byte-identical to their prior shapes except for additive fields and flags.

- **The render layer** (`packages/cli/src/run/render.ts`): on a TTY the registry group dispatcher renders per-operation human text; `--json` and a non-TTY stdout emit the full operation result byte-identical to before, so scripts and agents observe no change without passing any flag. MCP output derives from the operation result exactly as before — the render layer is CLI-only (R-RENDER-3) and lives in the surface presentation responsibility R-CORE-1 assigns. `packages/cli/tests/run-cli-experience.test.ts` pins the byte-identity of both machine channels, and the MCP derivation parity tests pass unchanged.
- **Declared CLI spellings** (`RUN_CLI_SPELLINGS` in `packages/cli/src/run/cli.ts`): an intent-named CLI path mapped to an existing registry identifier plus a fixed execution-context overlay — `run package preview` is `package.write` under the dry-run context. A spelling mints no registry identifier and derives no MCP tool; `listRunCliSpellings` is the conformance seam pinning each spelling to its registry identifier. The complement rule stays the W18 R11 parity rule: anything that composes or mutates behavior must be a real registered operation — `package.ship` was the W18 R12 model, registered with a `write` classification and an MCP tool at that time — and a spelling must never be more than declared presentation routing. Never add an MCP tool, registry identifier, or write gate for a spelling, and never let text rendering alter what the machine channels emit.

The former conformance kit generator and ingestion step are retired under W19 R6 P3. They register no operation and derive no CLI or MCP surface. Do not use their off-registry status as current product authority. [PRD 39](../../prd/39-cli-command-model-and-operation-registry.md) owns operation admission. [PRD 28](../../prd/28-shared-agentics-installation-and-harness-exposure.md) owns static harness adapters.

The legacy `closeout`, `work`, and `lifecycle` inspection cluster — wave-status, work-phase-state, phase-plan, phase-gate, scope-guard, checkpoint, and the closeout probe/validate/history operations — is pruned by the [migrated-operations inventory disposition](../project/migrated-operations-inventory.md) and, as of W18 R11 P4, has no command surface: the legacy `operations` dispatcher is deleted and the eight pruned MCP tools are removed, with a dependency-direction guard keeping the dispatcher deleted. The internal domain functions remain in place as the recovery source for the Playbook rebuild (their retirement is the inventory's tracked follow-up), and no pruned name may ever be added to the registry — pinned by `registry-contract.test.ts` and the MCP tool-list absence test.

Every MCP capability needs:

| Requirement | Meaning |
| --- | --- |
| Operation owner | The CLI command or shared-core operation that owns the behavior. |
| Read shape | The exact read-only fields the MCP tool may report. |
| Plan shape | The dry-run or review plan emitted before any mutation. |
| Permission mode | The explicit permission gate required before a write. |
| Parity fixture | A test fixture proving the MCP path and CLI/shared-core path agree. |

Until those fields exist, the MCP capability remains a planning label, not a tool name or public API.

## MCP Tool Profiles

Use `createMakeDocsMcpServer({ profile })` to select `core`, `setup`, `workflow`, `quality`, `backlog`, or `all`. An omitted profile selects `all`. The CLI exposes the same choice through `make-docs mcp --profile <name>`. The existing `make-docs mcp` launch remains valid.

The server filters the shared descriptor list before it registers tools. A selected profile lists only its assigned ready tools. A call to a tool outside that profile fails without running its handler. `all` is the union of the five intent profiles without duplicate tools.

Direct adapter calls use `listMakeDocsMcpTools(targetRoot, { profile })` and `callMakeDocsMcpTool(name, args, { profile })`. Pass the same selected profile to both helpers. Their default is `all`. A hidden or unready name fails before argument parsing or handler execution.

Registry-derived tools retain the canonical operation's profile fields. The six hand-defined tools declare the same fields on their descriptors. A tool in more than one profile keeps one name, schema, description, handler, and access rule. Profile selection does not change operation admission, caller access, write permission, approvals, or results.

A smaller catalog reduces model-visible context only when a host connects profiles as needed or defers tool definitions. `defaultExposure` is advice. It cannot force deferred loading in the host.

For a task-focused host launch example, use [Choose MCP tools for a task](../user/cli-lifecycle-managing-installations.md#choose-mcp-tools-for-a-task). Generated host settings keep the existing command until their owning setup work changes them.

## Native Resource Profiles

Native `resources/list` and `resources/read` use the same selected profile as the server. Lists include only assigned resources. A native read outside that profile fails before resource bytes are resolved or returned. Allowed reads keep the same bytes, media type, and provenance as `all`.

The shipped catalog at `packages/docs/template/.make-docs/system-resources.catalog.json` owns `mcpResources: [{ uri, profiles }]`. Each current system URI occurs once and has a nonempty array of the five intent profile values. `all` is their exact union. The native MCP metadata check rejects missing or extra URIs, duplicates, empty assignments, and unknown profiles. It checks the complete system-provider inventory. Do not derive assignments from file names or URI paths.

Author catalog and schema changes upstream, validate their source inventory, then copy the exact validated bytes into the dogfood instance. The [System Resource Contract](../../../.make-docs/system/contracts/system-resource-contract.md#native-mcp-profiles) owns these metadata rules. A legacy or custom fixture catalog may omit the metadata for CLI use. Native MCP requires complete metadata and refuses that omission.

Profiles control native exposure. They do not grant access, alter caller identity, or change write permissions. The CLI resource inventory and canonical list/read results stay unchanged. The existing `resource_list` and `resource_read` tools remain `core` tools with their prior behavior. Local resource projections remain optional.

The future Backlog Review UI resource is reserved for `backlog` and `all`. The current system catalog does not contain its page. Its bytes, detailed UI contract, and two app tools remain owned by the separate Backlog Review package. Do not claim the app is available from this reservation.

Stdio remains selected. Add HTTP routing only for a later confirmed supported-host need. A recorded host fixture proof is context for that decision; it does not accept a new filtered-resource candidate.

## MCP Capability Map

Use this table when extending the first MCP server. Capabilities marked shipped are available through `make-docs mcp`; planned capabilities remain requirements, not public tool ids.

| MCP capability | CLI/shared-core owner | Earliest safe mode | Status | Required proof |
| --- | --- | --- | --- | --- |
| Inspect operation domains | operation registry | read-only | Shipped | The domains payload is derived from `listOperations()` — domains `playbook`/`package`/`work` with each identifier's summary, mutation classification, and active/pending status. |
| Inspect installed state | manifest loader, config loader, package metadata reader, compatibility classifier, operation-domain registry | read-only | Shipped | Manifest, selections, harnesses, skills, materialization mode, package version, config rendering labels, operation domains, and compatibility classification match CLI/shared-core output. |
| Read manifest | manifest loader | read-only | Shipped | Manifest presence and parsed manifest fields match CLI/shared-core reads. |
| Read config | config loader | read-only | Shipped | Config labels and diagnostics match CLI/shared-core reads. |
| Classify compatibility | compatibility classifier | read-only | Shipped | Compatibility state, disposition, evidence, and audit behavior match CLI/shared-core classification. |
| Plan install or sync | no-command apply planner | dry-run plan | Shipped | Planned file actions are summarized without file content or writes, and conflict review data comes from the CLI planner. |
| Run closeout/work/lifecycle helpers | pruned by the inventory disposition | n/a | Removed (W18 R11 P4) | The eight pruned MCP tools and the legacy `operations` dispatcher are gone; the workflows are rebuilt as Playbooks, with only the work item resolver and the work evidence record and read operations retaining deterministic slots. They are now `make-docs work item resolve` and `make-docs work evidence record\|read`. |
| Inspect selected agentics | selected-agentics manifest records and generated-stub resolver | read-only | Planned | Shared payload and generated harness exposure records match CLI install/audit classification. |
| Resolve system asset | accepted asset materialization resolver | read-only | Planned | Provider, immutable ref, hash set, offline expectation, and recovery guidance are visible without hidden provider state. |
| Validate project state | existing validators after they move behind CLI/shared-core operations | read-only or temp-fixture only | Planned | Validator results match CLI/shared-core output and do not mutate the target tree. |
| Plan reconfigure | reconfigure planner | dry-run plan | Planned | Selection-source and dependency behavior match CLI reconfigure dry-run semantics. |
| Plan skills sync or removal | skills command planner | dry-run plan | Planned | Selected-skill, skill-scope, and generated harness-stub behavior match CLI skills dry-run semantics. |
| Plan backup | backup audit and destination planner | read-first plan | Planned | Audit output and backup destination planning match CLI lifecycle review without copying files. |
| Plan uninstall | uninstall audit and review planner | read-first plan | Planned | Removable, preserved, skipped, and prunable path classifications match CLI lifecycle review without deleting files. |
| Run no-scripts replacement operation | future CLI/shared-core operation introduced by no-scripts migration | dry-run first | Planned | The migrated operation exists in the CLI package before MCP exposes it. |
| Inspect playbooks | playbook operation domain | read-only | Shipped | Playbook metadata, persona, stack, authority order, and runnable status match the accepted playbook contract. |
| Invoke Run Playbook model | playbook operation domain | write-gated plan/state | Shipped | The registry-derived `make_docs_playbook_start`/`make_docs_playbook_invoke` tools require `allowWrite=true`, which populates the execution context whose write gate the operation core enforces uniformly; they create the same Make Docs run state as the CLI/shared-core operation and mark support claims provisional until validation exists. |
| Inspect plugin or workflow bundle | plugin substrate and bundle metadata resolver | read-only | Planned | Plugin id, bundle id, selected payload, generated exposure, and support-claim status match plugin metadata contracts. |

If a future MCP capability does not fit the table, add the CLI/shared-core owner first. Do not let a new MCP-only behavior become the source of truth.

## Read-First Output Contract

The first MCP surface should be inspectable before it is writable. Read-only output may include:

| Output family | Required fields |
| --- | --- |
| Installed project | target path, manifest path, manifest presence, installed package version, current package/runtime version, and compatibility classification. |
| Manifest provenance | schema version, package name, package version, template/source mode, managed file hash algorithm, and hash records when available. |
| Harnesses | selected harness ids, generated instruction-router paths, and selected-agentics exposure paths when they exist. |
| Skills | selected skill ids, skill scope, shared payload records, generated harness stubs, and source-policy class when available. |
| Materialization mode | full-snapshot, provider-backed, hybrid-pinned-cache, or current bootstrap mode only after that mode is accepted by the materialization contract. |
| Config overlay | configured labels and persona text only after canonical paths, manifest keys, ids, skill names, contract names, and harness names are resolved. |
| Compatibility | classification id, disposition, evidence summary, and blocked-write reason when the state is not clean. |

MCP output must remain useful when provider-backed or cached assets are unavailable. Local bootstrap and manifest evidence must be enough for an agent to understand what is installed and what cannot safely be changed.

## Dry-Run Planning Contract

MCP plan tools must use the same plan vocabulary as the CLI surface they represent.

For install, sync, reconfigure, and skills planning, the plan must group actions by:

| Label | Meaning |
| --- | --- |
| `generate` | A selected managed file would be created. |
| `update` | A selected managed file is safe to replace or has an approved overwrite decision. |
| `skip` | A selected file would be preserved. |
| `remove` | A previously managed file or selected generated exposure would be removed. |

For backup and uninstall planning, the plan must group audit results by:

| Label | Meaning |
| --- | --- |
| `copyable` | A managed file or materialized directory can be copied into backup output. |
| `removable` | A managed file can be removed after review. |
| `preserved` | A candidate path is not safe to change automatically. |
| `skipped` | A candidate path is intentionally ignored, such as backup-root descendants. |
| `prunable` | A directory can be removed only after audited descendants are removed. |

No MCP plan may imply that a mutation has already been approved. A noninteractive MCP invocation that encounters unresolved conflicts, ambiguous ownership, or unsafe source state must stop with a reviewed-plan requirement rather than writing.

## Permission Requirements

MCP writes remain out of scope until a later implementation plan defines the permission model. That plan must choose explicit behavior for:

| Permission area | Required decision |
| --- | --- |
| Target scope | Which project root, home directory, cache directory, and generated artifact directories the server may inspect or write. |
| User approval | How the user approves a concrete plan, not just a general tool permission. |
| Noninteractive mode | Whether writes are forbidden, fail-before-write, or limited to temp fixtures. |
| Conflict handling | How reviewable managed-file diffs, modified managed files, unknown source state, and fallback paths stop or route to review. |
| Backup and uninstall | How one reviewed audit snapshot is preserved between backup and delete phases. |
| Provider/cache failure | Whether the tool falls back to local bootstrap, stops, or requires manual recovery. |
| Result evidence | Whether the run creates conformance evidence before public support wording changes. |

Until those decisions are accepted, MCP tools may inspect, validate in temp fixtures, and produce dry-run plans only.

## Parity Fixtures

Add fixture coverage before exposing or documenting an MCP capability as supported.

Required fixture families:

| Fixture family | Required assertion |
| --- | --- |
| Manifest reads | MCP and CLI/shared-core reads agree on schema version, package metadata, selected capabilities, selected harnesses, selected skills, and managed-file provenance. |
| Config interpretation | Config labels affect presentation only after canonical ids and paths are resolved. |
| Asset provenance | Provider-backed and cache-backed records expose provider, immutable ref, hash algorithm, hash set, offline expectation, and recovery guidance. |
| Compatibility classification | MCP write planning uses the same clean, modified, partial, malformed, and manual-review disposition as the CLI classifier. |
| Conflict handling | Managed-file diffs, unknown ownership, and unsafe paths stop or route to review exactly like CLI dry-run/apply behavior. |
| Dry-run output | MCP plans use the same action labels, selection-source wording, and no-write guarantees as CLI dry-run or lifecycle review. |
| Write permissions | Write attempts fail before mutation unless the later permission model authorizes the exact operation and target. |
| Runtime identity | TypeScript package invocations expose package/runtime version clearly enough for support triage. |
| Installed-product proof | Public method wording cites direct installed-product checks for each method declared by a source-owned static harness adapter. |

Package smoke tests prove package behavior. They do not prove MCP support by themselves. Direct installed-product checks must exercise each declared static adapter method.

## Live Backlog Host Proof

The production live Backlog Review path remains planned under [PRD 51](../../prd/51-backlog-review-and-reporting.md). Source delivery, identity, action, and refresh contracts exist. A bounded [host proof](../../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/02-host-and-transport-proof.md) must establish the resource, tool call, fixed agent message, capability, and selected transport behavior before product integration depends on them.

Record the selected host, transport, test-resource identity, and observed result. A protocol fixture can prove a message or resource shape. It cannot prove that a real host displayed the page or delivered the follow-up to the active conversation. Inspect the real result before making that support claim. Keep owner feedback advisory. Required host evidence and agent Human Experience Review remain separate.

The [P2 evidence](../../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/evidence.md#p2-current-evidence) covers Claude Desktop `2.16120.0` and stdio with an unshipped synthetic fixture. The host displayed `ui://make-docs/host-proof/v1.html`. The page received one read-only tool result. A fixed message reached the conversation after the host's Send action. The no-bridge page gave a clear chat fallback and disabled its actions. This is one bounded host result. Product integration and broader host support still need their own evidence.

Host acceptance of `ui/message` can create a draft. It does not establish chat delivery. Keep a required Send action under direct user control. Check the visible conversation receipt before reporting delivery. The proof created no task. Its temporary host connection was removed and prior settings were restored.

The proof must use the accepted server factory and shared access rules. It must create no second operation registry, permission model, or backlog business-logic path. Preserve stdio. Add a bounded Streamable HTTP proof only when the selected host requires it. Do not treat a proof-only resource or tool as a shipped production surface.

P2 keeps the existing SDK registry, core, and native handlers. The generic validated static-resource seam is shared. Proof registration stays in test fixtures. The default factory exposes no proof tool or UI extension. The package dry-run excludes test and proof assets. Streamable HTTP was not needed or proved. The loopback fallback check served only HTML and was not an HTTP MCP adapter.

Production live tools, UI delivery, and refresh remain later work. If live support or transport is unavailable, explain the exact effect and complete the available review in chat. A saved report still needs an explicit request. Do not claim a displayed app or a created task from a selected route alone.

## The Checkpoint, the Reminder Set, and the Server Instructions

`make-docs project checkpoint` and the MCP tool `project_checkpoint` are one registry operation, `project.checkpoint.run`. It is a write operation that checks its write access inside its handler. A caller with read access only, and an MCP call without `allowWrite: true`, gets the read steps, one line that says that the sync did not run, and no error. Do not add a second operation or a second tool for the read form.

The reminder set comes from the registry, never from a hand list. `listReminderOperationIds()` in `packages/cli/src/operations/registry.ts` returns each active operation that runs in a project and has Store read access, without the four operations that say or do the same themselves. `invokeOperation` runs the read-only sync check after the handler returns. The CLI prints the reminder line on standard error. An MCP tool result carries it as one field, in the form that also names the tool. A new operation with Store read access joins the set with no extra code.

The GitHub Copilot CLI `postToolUse` hook uses this same sync preview decision and reminder line through an immutable, lease-free Store read. It uses direct CLI authority without a project harness Store grant, as the importing hook entries do. It adds no MCP tool or write operation. After a known file-editing or shell tool call, it gives the model one JSON `additionalContext` reminder when work files wait. Run H on 2026-12-08 UTC proved model-visible output from the built hook after `bash` and Store access for its importing hook in one non-interactive macOS session. The method remains `preview` for the unproven modes and tool names. See [the setup guide](cli-maintaining-setup-and-harness-access.md) for the owned file and the tool-name filter.

The MCP server sends instructions to the host at the start of a connection. `packages/cli/src/mcp/instructions.ts` builds them from the tools that the connection lists. They tell an agent to call `project_checkpoint` when it starts work on the backlog, and after it changes a file under `docs/work/` or closes a phase. The instructions are advice. When the name catalog holds no current name for a tool of the rule, the server sends no instructions and still starts.

A write command refuses an option that its help does not list. For a command of the shared option parser, `refuseUnknownWriteOptions` in `packages/cli/src/run/cli.ts` checks the argument list against the option list of `packages/cli/src/operations/leaf-help-table.ts`, before the parser runs. So a new option of a write command must be in its help entry, or the command refuses it. A read command is not checked. An MCP tool input is checked by the schema of its tool.

## Change Checklist

Before implementing an MCP tool or CLI operation:

1. Identify the CLI/shared-core owner operation, and register it: add a per-operation definition module under `packages/cli/src/operations/<domain>/ops/` with a convention-conforming identifier, input schema, mutation classification, and handler, then extend the identifier pin in `packages/cli/tests/registry-contract.test.ts`. Identifiers are append-only; never rename or remove one.
2. Define read output and dry-run plan shape.
3. Add parity fixtures at the operation boundary.
4. Route every surface through `invokeOperation` with an execution context; never add per-surface write gating.
5. Keep writes blocked until the permission model exists.
6. Update package validation only when shipped package files change.
7. Run direct installed-product checks for each declared static method before changing public support language.
8. Keep docs explicit about which MCP surfaces are shipped and which remain planned.
9. List each option of a write command in its help entry in `packages/cli/src/operations/leaf-help-table.ts`. A write command refuses an option that its help does not list.

## Related Resources

- [Building and Installing the CLI Locally](cli-development-local-build-and-install.md)
- [Managing Installations with the Make Docs CLI](../user/cli-lifecycle-managing-installations.md#choose-mcp-tools-for-a-task)
- [Run Playbook Runner Architecture](../../../.make-docs/archive/legacy-playbooks/library/developer/playbooks-development-runner-architecture.md)
- [Packaging, Validation, and Release Reference](release-packaging-validation-and-release-reference.md)
- [Static Harness Adapters and Conformance Retirement](../../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md)
- [25 Revise CLI Separation and MCP Boundary](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md)
- [18 Revise Compatibility Audit and Migration Disposition](../../prd/18-compatibility-classification-and-migration-safety.md)
- [25 TypeScript Runtime, CLI, MCP, and Operation Boundaries](../../prd/25-typescript-runtime-cli-mcp-operation-boundaries.md#no-scripts-migration-dependency)
- [28 Revise Shared Agentics Installation Harness Redirection](../../prd/28-shared-agentics-installation-and-harness-exposure.md)
- [35 Run Playbook State Machine and Portability](../../prd/35-run-playbook-state-machine-and-portability.md#requirements)
- [30 Revise Harness Plugin Substrate Workflow Bundles](../../prd/30-plugin-substrate-and-workflow-bundles.md)
- [39 Revise CLI Command Reorganization and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md)
- [39 CLI Command Model and Operation Registry](../../prd/39-cli-command-model-and-operation-registry.md#human-experience-and-package-grammar)
- [W18 R11 CLI Command Reorganization and Operation Registry Work](../../work/2026-07-01-w18-r11-cli-command-reorganization-and-operation-registry/00-index.md)

## Future Coverage

- Blocked by: the separate Backlog Review app package.
  Update when: its UI resource and app tools pass their acceptance checks.
  Guide change: Add the available backlog page and its supported host path.
- Blocked by: a confirmed supported-host need for HTTP.
  Update when: HTTP is implemented and passes its own transport checks.
  Guide change: Add only the proved launch and fixed-route behavior.
