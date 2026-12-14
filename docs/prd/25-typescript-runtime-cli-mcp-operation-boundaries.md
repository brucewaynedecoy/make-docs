# 25 TypeScript Runtime, CLI, MCP, and Operation Boundaries

## Purpose

This document defines the current product contract for the TypeScript runtime and the separation among CLI presentation, MCP exposure, and reusable operations. Normative requirements are stated in the sections below; Requirement History is provenance only.
## Scope

This authority owns the TypeScript runtime and the separation among CLI presentation, MCP exposure, and reusable operations. Related PRDs own adjacent capabilities and are linked where a cross-boundary contract is required.
## Component and Capability Map

The requirements below define the owned components, behaviors, boundaries, and evidence expectations for this capability.
## Requirements

### Remote Execution and Installer Posture

`npx @brucewaynedecoy/make-docs`, `pnpm dlx @brucewaynedecoy/make-docs`, and `bunx @brucewaynedecoy/make-docs` / `bun x @brucewaynedecoy/make-docs` are first-class remote execution paths for v2.

The package CLI remains installer-first for project install, sync, reconfigure, selected-skills maintenance, backup, uninstall, and package-delivered template validation. Persistent local CLI installation is supported where package managers provide it, but it is not the primary user posture or a prerequisite for ordinary v2 usage.

The no-command workflow remains meaningful and must not be replaced by an `init`/`update` command-router model.

### TypeScript Runtime Ownership

The TypeScript package CLI owns v2 install, maintenance, deterministic operation, validation, migration, and MCP server behavior.

The TypeScript implementation must expose reusable operation domains that CLI commands and MCP tools share. Public command dispatch may remain thin, but the domain logic must be testable without invoking the full CLI parser or MCP transport.

### Rust Shelving

Rust is not a v2 runtime requirement. Future work must not require Rust parity, Homebrew/Crates packaging, same-command npm/Rust coexistence, or PATH-order runtime selection before v2 can ship.

Historical references to earlier Rust planning may remain only where they describe completed past work or superseded decisions.

### Product Roles

Installer-maintainer role:

- install, sync, reconfigure, selected-skills maintenance, backup, uninstall, audit review, compatibility classification, package/template validation, and future migration flows;
- TypeScript-owned for v2.

Agent automation role:

- deterministic inspection, validation, asset resolution, generation preparation, script-replacement helpers, and typed access to make-docs contracts for agents;
- TypeScript CLI/MCP-owned for v2, with shared operation-domain behavior.

### Required MCP Surface

MCP must ship as part of v2. It is TypeScript-owned and packaged with the same runtime authority as the CLI.

MCP tools must not define a second behavior model. Each MCP tool must delegate to the same deterministic operation domain used by the CLI command or shared core operation it represents.

System-resource discovery and reads are an MCP resource surface, not only a tool surface. The CLI commands `make-docs resource list`, `make-docs resource read <uri>`, and `make-docs resource ensure <uri>` are canonical. Each operation projects to an MCP tool. Native MCP `resources/list` and `resources/read` expose the same stable `make-docs://system/<type>/<posix-relative-path>` inventory and bytes as resource list/read where the SDK supports native resources. Native MCP resources do not provide resource ensure.

Parity includes manifest reads, config interpretation, resource identity and provenance, audit classification, compatibility classification, conflict handling, dry-run output, and write permissions.

`make-docs mcp` exposes hand-defined installed-state, manifest, config, compatibility, and install-plan reads plus exactly one derived MCP tool for every admitted operation-registry identifier. Derived tools call the same operation core as the identifier's canonical CLI projection; mutating operations require `allowWrite=true`, and `dryRun` plus named approvals ride the shared execution context.

Packed-package validation executes the generated tarball through `npx --package`, `pnpm dlx`, and `bun x --package` in isolated temporary roots before support claims rely on remote package-runner behavior.

### MCP Profile Exposure

- R-MCP-PROFILE-1 (MUST): one Make Docs CLI, operation registry, operation core, resource resolver, and access policy serve all MCP profiles. Profile selection narrows exposure only. It does not grant Store, project, or host-configuration access or change operation inputs, outputs, write gates, approvals, or typed errors.
- R-MCP-PROFILE-2 (MUST): the intent profiles are `core`, `setup`, `workflow`, `quality`, `backlog`, and `factory`. `core` covers installed state, manifest, config, common system resources, and operation-domain discovery. `setup` covers install, sync, repair, compatibility, and layout. `workflow` covers lifecycle, project-state context, and work evidence. `quality` covers PRD, performance-evidence, UAT, and related validation. `backlog` covers backlog snapshots, the backlog review cache, the work queue, and the Backlog Review MCP App. `factory` covers factory setup, tool list, workflow, workflow removal, proof, assignment, file backup, grant use, status, and copy restore operations. A tool or resource may belong to more than one intent profile.
- R-MCP-PROFILE-3 (MUST): `all` is the exact deduplicated union of the six intent profiles for ready tools and native MCP resources. `make-docs mcp` defaults to `all` over stdio and preserves the existing single-server connection. `make-docs mcp --profile core|setup|workflow|quality|backlog|factory|all` selects a filtered stdio server. Unknown profiles fail before startup with the allowed choices.
- R-MCP-PROFILE-4 (MUST): each ready tool and native MCP resource has an explicit nonempty profile assignment. `tools/list` and `resources/list` return only assigned entries for a selected profile. Calls and reads outside that profile fail without running the hidden tool or exposing the hidden resource bytes. An allowed resource returns the same bytes and provenance in each profile and in `all`. CLI resource operations keep their full canonical inventory.
- R-MCP-PROFILE-5 (MUST): the `backlog` profile includes `work.backlog.snapshot`, `work.backlog-cache.lookup`, and `work.backlog-cache.write` regardless of the cache's Store access. It owns the Backlog Review UI resource. When the app operations `backlog.review.open` and `backlog.review.refresh` are admitted, their MCP tools use explicit names from the checked name map and belong to `backlog` and `all`. The app's owning authority defines their detailed behavior. Profile membership does not change cache write access.
- R-MCP-PROFILE-6 (MUST): the same server factory may serve fixed Streamable HTTP paths `/mcp/core`, `/mcp/setup`, `/mcp/workflow`, `/mcp/quality`, `/mcp/backlog`, `/mcp/factory`, and `/mcp/all` where a supported MCP App or host needs HTTP. Stdio remains supported. Transport and route selection do not bypass caller identity, operation admission, authorization, or write permission. Local HTTP binds to loopback by default; public deployment needs separate authority.
- R-MCP-PROFILE-7 (SHOULD): hosts that support tool search or deferred loading should use them with short, task-specific profile descriptions. A profile reduces model-visible context only when the host selectively connects or defers definitions. About ten functions per namespace is a design target, not a protocol limit. Profile metadata does not force a host to defer tools.
- R-MCP-PROFILE-8 (MUST): the work queue tools `work_status`, `work_sync`, `work_next`, `work_claim`, `work_release`, `work_report`, `work_close`, `work_export`, and `work_add` belong to `backlog`, `workflow`, and `all`. The factory tools belong to `factory` and `all`. [PRD 52](52-work-store-and-work-queue.md) and [PRD 53](53-factory-setup-and-orchestration.md) own their behavior. Profile membership does not change write permission or Store access.
- R-MCP-PROFILE-9 (MUST): the project doctor tools `project_doctor_check` and `project_doctor_fix` belong to `quality`, `setup`, and `all`. [PRD 39](39-cli-command-model-and-operation-registry.md) R-DOCTOR owns their behavior. `project_doctor_check` reads only. `project_doctor_fix` needs the existing project write permission and Store write permission.
- R-MCP-PROFILE-10 (MUST): `project_list` belongs to `core` and `all`. `setup_store_check` and `setup_store_clean` belong to `setup` and `all`. [PRD 39](39-cli-command-model-and-operation-registry.md) R-STORE-CMD owns their behavior. `project_list` and `setup_store_check` read only. `setup_store_clean` needs the Store write permission.
- R-MCP-PROFILE-11 (MUST): `check_decomposition` belongs to `quality` and `all`. `project_relations_list` belongs to `workflow` and `all`. `project_markdown_validate` belongs to `setup`, `quality`, and `all`. `project_markdown_repair` belongs to `setup` and `all`. [PRD 39](39-cli-command-model-and-operation-registry.md) R-SKILL-CHECK owns their behavior. `check_decomposition`, `project_relations_list`, and `project_markdown_validate` read only and need the project read permission. `project_markdown_repair` needs the existing project write permission.
- R-MCP-PROFILE-12 (MUST): `project_checkpoint` belongs to `backlog`, `workflow`, and `all`, as the work queue tools do. [PRD 39](39-cli-command-model-and-operation-registry.md) R-CHECKPOINT-CMD owns its command, and [PRD 52](52-work-store-and-work-queue.md) owns its behavior. Its sync step needs the Store write permission and the project write permission. Its other steps need the Store read permission and the project read permission. Profile membership does not change write permission or Store access. The tool checks its write access at its sync step under R-ACCESS-17, so a call without the write permission (`allowWrite`), and a caller with read access only, get the read steps and a result that says the sync did not run. Its tool description says so.

- R-MCP-PROFILE-13 (MUST): the work evidence tools `work_evidence_record`, `work_evidence_checkpoint`, `work_evidence_read`, `work_evidence_export`, and `work_evidence_import` belong to `workflow` and `all`. `work_evidence_record` takes `eventId`; `work_evidence_read` takes `history` and `before`. [PRD 52](52-work-store-and-work-queue.md) R-WORK-EVIDENCE owns their behavior. Profile membership does not change write permission or Store access.
- R-MCP-PROFILE-14 (MUST): the factory pattern tools `factory_pattern_save`, `factory_pattern_list`, `factory_pattern_show`, `factory_pattern_export`, `factory_pattern_import`, and `factory_pattern_remove` belong to `factory` and `all`. `factory_workflow_save` takes `pattern` and `review` for a pattern pin, and, for a grant-only save, `requestId`, `permittedSelection` on a `final-escalation` grant, and an optional `ownerAnswer`. `factory_assignment_start` takes `attempt`, `findings`, `resetSubject`, and `requestId`; `factory_assignment_save` takes the observed selection and `findings`. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-76 to R-FACTORY-84 own their behavior.
- R-MCP-PROFILE-15 (MUST): the decision tools `decision_scope_start`, `decision_scope_show`, `decision_scope_change`, `decision_scope_end`, `decision_scope_revoke`, `decision_log_add`, `decision_log_list`, and `decision_overrule` belong to `workflow` and `all`. Every write takes `requestId`, and every write except `decision_scope_start` takes the expected scope version. [PRD 54](54-decision-authority-and-operating-modes.md) owns their behavior. Profile membership does not change write permission or Store access.
- R-MCP-PROFILE-16 (MUST): upgrade compatibility has one classifier for the CLI and MCP ([PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-1). `project_surface_ensure`, `resource_ensure`, `project_layout_apply`, and `project_paths_repair` refuse a stale, conflicted, or unsafe project with the same code, message, `compatibility` object, and recovery as their CLI commands, before any write. `setup_compatibility_check`, `project_state_status`, `setup_status`, and the plan output of `setup_plan` show the same classification and write nothing. Each asset's `recordedSourceVersion` follows [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) R-RESOURCE-STATE-5. `setup_plan` returns, for each MCP harness, `keyDecision`, `keyReason`, `fieldChanges` with redacted keys, and `entryState`, and accepts the explicit replace input of [PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-28. It returns each ownership item with `missingProof`, the allowed dispositions, and the exact argument list for the CLI apply. No MCP apply tool is added for ownership dispositions; existing MCP mutations keep their approval and `allowWrite` behavior.
- R-MCP-PROFILE-17 (MUST): a ledger defect keeps each surface's own envelope and shares the `ledger-invalid` code or status value, the `ledgerDefect` object (`rule`, `recordPath`), and its meaning. The four guarded tools and `setup_compatibility_check` return `ok: false`, `code: "ledger-invalid"`, `compatibility: null`, `ledgerDefect`, and `recovery: null`, unless a `recovery-required` refusal fires first. `project_state_status` returns its top-level `status`, `nextAction`, `ledgerDefect` for the committed ledger, and `pendingOperation.candidates`. `setup_status` and `setup_manifest_read` report the manifest part as `present: true`, `manifest: null`, and `ledgerDefect`, `setup_status` reports its compatibility part as `null`, and neither reports a usable installation. `project_state_recover` applies the same read-only recovery admission as the CLI, for a dry run and an apply ([PRD 38](38-global-store-and-project-state.md) R-XFER-11), returns the blocked result with `ledgerDefect` and the admitted next action, and gives the same admission proof. These are output values, never stored fields. Store access failures carry the `cause` of PRD 38 R-STORE-7 in every surface.
- R-MCP-PROFILE-18 (MUST): each new or changed MCP tool of R-MCP-PROFILE-13 to R-MCP-PROFILE-17 gets one authenticated transport proof with a fixture key in an isolated home, through a real MCP SDK client over stdio. Where a tool is not covered, the evidence names the narrower transport coverage and the shared-operation proof. In-process parity is never reported as transport coverage. These cases are planned, not run.
- R-MCP-PROFILE-19 (MUST): `project_release_preview` and `project_release_apply` belong to the `setup` profile and to `all`, with deferred exposure, like the checkout move tools. A call outside the selected profile is refused under R-MCP-PROFILE-4. Authenticated transport proof covers both and the released-source move.
### MCP Server Instructions

- R-MCP-INSTR-1 (MUST): the MCP server sends server instructions in its answer to a connection when the connected profile lists the tools `project_checkpoint`, `work_status`, and `work_next`. The instructions are one short work rule with this meaning. An agent that starts work on the project's backlog calls `project_checkpoint` with no event. The agent adds the write permission (`allowWrite`) only when its task may change the project's files. So the rule gives no standing order to write: an agent that only reads or reviews calls the tool without the write permission and gets the read steps and a result that says the sync did not run (R-MCP-PROFILE-12). When the work store is in charge, and `work_status` says which side is, the agent finds work with `work_next` and not with file searches, and calls `project_checkpoint` with the write permission after it changes a file under `docs/work/` and after it closes a phase. Without a usable Store, the `docs/work/` files are the authority, and `project_checkpoint` says so and changes nothing. The rule has the meaning of the root router rule of [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md) R-WORK-ROUTER-1, with tool names in place of commands and with the write permission named. This requirement fixes the meaning of the rule and not its words. The [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-lines-for-the-owner-a38) holds the final words, which the owner accepted on 2026-12-07.
- R-MCP-INSTR-2 (MUST): a profile that does not list every tool of the work rule sends no work rule. The server decides this from the tools that the connection lists, and not from the profile name. With the profiles of R-MCP-PROFILE-8 and R-MCP-PROFILE-12, the `all`, `backlog`, and `workflow` profiles send the rule, and the `core`, `setup`, `quality`, and `factory` profiles send no instructions.
- R-MCP-INSTR-3 (MUST): the instructions name only tools that the connection lists. Each tool name comes from the name catalog of [PRD 39](39-cli-command-model-and-operation-registry.md), so a renamed tool changes the text. When the catalog does not hold one of the three operations as a current name, the server sends no instructions and starts as before: advice text never stops the server. The name test of PRD 39 R-NAME-6 is the guard for that case. The instructions name no CLI command and no event name. So an agent that obeys them makes a direct run of the checkpoint under [PRD 52](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT. The instructions are the text adapter of the `session-start` event.
- R-MCP-INSTR-4 (MUST): the instructions are advice to the host and its agent. They change no tool, tool input, tool result, access rule, or write permission, and R-MCP-PROFILE-1 holds. A host may show them, pass them to its agent, or drop them. A call of `project_checkpoint` without the write permission still gets the result of R-MCP-PROFILE-12.

### Current MCP Surface

The current MCP surface must:

- name every tool by [PRD 39](39-cli-command-model-and-operation-registry.md) R-NAME-3, as its CLI path after `make-docs` with underscores, and keep a renamed tool's old name as a hidden alias only under PRD 39 R-MIG-1;
- inspect installed project state, manifest provenance, package runtime metadata, config labels, operation domains, and compatibility classification through the same loaders used by the CLI;
- list, read, and ensure peer `contract`, `prompt`, `reference`, and `template` resources with the same URI normalization, local-projection trust checks, installed-provider fallback, bytes, media types, and typed failures as the canonical CLI resource operations;
- use native MCP resource discovery/read where supported without creating a second registry, resolver, or content representation;
- produce dry-run install/sync plans from the CLI planner before mutation;
- expose exactly one MCP tool for every admitted registry operation, with its unique name derived from its CLI path under PRD 39 R-NAME-3 and its description, input shape, mutation classification, and pending status from the registry definition;
- route every admitted tool through the shared operation core so input validation, pending-lineage refusal, dry-run behavior, named approvals, and write gating cannot diverge by surface;
- require `allowWrite=true` for every mutating tool while allowing `dryRun=true` to exercise the same operation without writes; and
- prove registry-to-MCP parity in both directions so no admitted operation lacks a tool and no tool invents an unregistered operation.

New projection mutations, deterministic validators, and no-scripts replacements may join the MCP tool surface only after a CLI/shared-core operation and its permission, parity, and package-validation evidence exist.

- R-MCP-REMIND-1 (MUST): when the reminder of [PRD 52](52-work-store-and-work-queue.md) R-WORK-REMIND-1 applies to a tool call of the reminder set of [PRD 39](39-cli-command-model-and-operation-registry.md) R-RENDER-5, the tool result carries it as the one field `reminder` of the result object, beside the field `result`. The field names the command and the tool, in the form of the first line of `work next`, because a caller with MCP only cannot run the command: `Work files wait for sync. Run: make-docs project checkpoint (MCP tool: project_checkpoint)`. The result object is sent as text in `content` and as `structuredContent`, so a host that reads only one of the two gets the reminder. The field is absent when no reminder applies. It is also absent when the tool call fails with an error, and when the tool result is a refusal (`result: "refused"` or `accepted: false`), as a CLI command that does not end with exit code 0 prints no reminder. The canonical operation result in `result` does not change, so PRD 39 R-RENDER-3 holds.
- R-MCP-REMIND-2 (MUST): a tool whose operation declares a fixed result schema (`mcpResultSchema`) carries no reminder field, and its result still passes its schema. `backlog_review_refresh` is the only such tool in the reminder set. Its CLI command prints the reminder line as the other commands of the set do.

### Development Contract

- Operations project to the canonical CLI group declared by registry metadata under [PRD 39](39-cli-command-model-and-operation-registry.md) R-TOP-1. CLI/MCP parity is derived from or conformance-checked against the operation registry rather than maintained by hand. Modular operation domains use the shared operation core's typed contracts, injected execution context for uniform dry-run, write-permission, and approval gating, and one-way surface-to-core dependencies; [39-cli-command-model-and-operation-registry.md](39-cli-command-model-and-operation-registry.md) owns the public grammar and registry.

Deterministic logic must live in modular TypeScript operation domains, not skill-local scripts and not monolithic catch-all files.

Operation modules should mirror CLI/MCP command domains as closely as practical. New deterministic behavior requires focused operation tests and CLI/MCP parity expectations.

The modular operation-domain source organization remains, but public command exposure follows [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md): CLI operations appear only at their registry-derived canonical path, and each admitted MCP tool uses its explicit name from the checked name map. Operation identifiers remain stable.

Current support claims cover validated registry-derived canonical CLI paths and their matching MCP tools, canonical CLI/native-MCP resource reads, mutating operations protected by shared `allowWrite`, dry-run, and approval gates, and packed-package execution through npm, pnpm, and Bun package runners. New projection, adversarial-review, migration link-rewrite, or other operation domains must add their own operation contract, permission proof, and package validation before support claims broaden.

Playbooks and Protocols have no runtime, registry, compiler, package, or MCP surface. Deterministic workflow assistance is expressed through focused operations and the peer system-resource types rather than a separate workflow product model.

### Operation Access Contract

- R-ACCESS-1 (MUST): every admitted operation declares `access.store`, `access.project`, and `access.hostConfig` as `none`, `read`, or `write`, except that `hostConfig` permits only `none` or `write`. This metadata is part of the operation definition and is not inferred from a command name or transport.
- R-ACCESS-2 (MUST): the operation runner opens no Store session when `access.store` is `none`. `resource.list` and `resource.read` use `store: none`, `project: read`, and `hostConfig: none`; their installed-provider path remains available without a harness integration method. A system-resource read never opens a Store session. A `make-docs://project/<project>/` read under [PRD 52](52-work-store-and-work-queue.md) R-WORK-URI-5 opens one read-only Store session itself, after the harness check for Store read, and a native MCP `resources/read` of such a URI uses the same handler and sends the MCP connection, as a tool call does. An agent's project URI read uses the harness grant of the folder where the agent works, never the grant of the project that the URI names: a Store read grant there allows every project URI. When that folder is not a Make Docs project, the read is refused as `store-not-configured`, and the refusal says so without telling the person to set that folder up. The direct CLI route needs no grant.
- R-ACCESS-3 (MUST): CLI, MCP, command-rule, and first-party extension adapters invoke the same operation core. An adapter exposes only the operations admitted for its harness and connection method. MCP is one adapter method, not a universal harness requirement.
- R-ACCESS-4 (MUST): command-rule generation uses the verified Make Docs executable and the smallest admitted command prefixes. It never approves shell wrappers, package runners, `setup system`, update, uninstall, backup, removal, or another broader command family.
- R-ACCESS-5 (MUST): host configuration writes require a separate system approval and an adapter-owned planner. The planner preserves unknown and user-owned entries, verifies the exact applied result, and records a Store receipt. For TOML, preservation includes valid repeated arrays of tables, repeated key names in separate array elements, and repeated nested normal-table paths under separate elements. Duplicate keys inside one element, duplicate normal-table headers, and normal-table versus array-table conflicts remain blocked. Project setup cannot use its project approval as host-write authority.
- R-ACCESS-6 (MUST): one shared policy admits each Store-backed operation. MCP supplies a connection ID and setup-generated key. The policy validates the key against active machine config, then checks current machine and project grants, target scope, declared operation access, write intent, and approvals. A key selects a connection; it grants no access. Direct CLI uses its explicit local operator route. Native rules use a host-proved launch fact.
- R-ACCESS-7 (MUST): supported first-party setup installs the MCP connection key in the owned native entry without a human or agent carrying it between calls. Generic setup prints a client-owned configuration object with the same key form. A label, path, receipt, package hash, or environment value without a current key match grants no access.
- R-ACCESS-8 (MUST): no project Store or harness intent is a valid `store-not-configured` state. It is distinct from configured-but-unavailable, unsafe, and denied state. An operation with `access.store: none` never checks those states and remains available without Store or harness setup.
- R-ACCESS-9 (MUST): a Store-backed operation returns one typed `store-not-configured`, `store-unavailable`, `store-unsafe`, or `store-denied` result with the affected operation and one safe next action when one exists. The runner stops only that operation. It does not declare the wider agent task blocked and does not create a local fallback, queued write, or false success.
- R-ACCESS-10 (MUST): a generic MCP client uses a reviewed bounded identity that cannot be granted by a caller-controlled label, executable path, environment value, or rule match alone. Machine intent and project intent remain separate and the effective ceiling remains the most restrictive valid result. Make Docs prints a standard configuration object but does not edit unknown client files.
- R-ACCESS-11 (MUST): remediation of the Make Docs CLI, Store bootstrap, migration, or harness-access path can proceed from repository and package authority without Store, MCP, harness-receipt, or Store-backed lifecycle access in the maintainer checkout. Isolated temporary Store roots prove Store behavior. No production check is weakened and no project-local operational state is added.
- R-ACCESS-20 (MUST): a machine-scoped Store operation follows [PRD 38](38-global-store-and-project-state.md) R-STORE-8. The registry keeps whether a target was supplied explicitly. The direct CLI route loads no project config for it. MCP and native-rule routes use the explicit target, else the current folder, only as the authorization context; Store containment applies only to an explicit target. No native command rule is added for it.

### Current Caller and Generic MCP Admission

- R-ACCESS-12 (MUST): every Store-backed MCP call checks the active connection key and current machine and project grants and target. It does not require per-call executable, native-entry, receipt, or package verification. Managed replacement issues a new key and disables the old key. Explicit remove or disable rejects the old key on the next Store call. Installation drift alone is reported by setup or status and does not change a current grant.
- R-ACCESS-13 (MUST): a generic MCP client can call only operations that the current accepted operation registry admits for that profile. An operation is not admitted only because the MCP server exposes it. The admitted set may expand, contract, or consolidate through approved product work; this rule is not a feature freeze.
- R-ACCESS-14 (MUST): Store-free operations do not require a harness receipt, caller proof, or Store session. A receipt, path, environment value, package digest, or client label cannot widen access.
- R-ACCESS-15 (MUST): a failed key, grant, target, Store, or policy check stops only the affected operation and returns its failed check and one safe next action. Verification never repairs state. Repair is a separate reviewed operation.
- R-ACCESS-16 (MUST): CLI, machine-readable output, MCP, command-rule, permission-rule, and first-party extension routes use the same operation policy and typed result. Surface-specific adapters can narrow access but cannot change business meaning or bypass the platform, Store, identity, or recovery contracts.
- R-ACCESS-17 (MUST): Store admission defaults to `required`. A read-only composite operation may declare `storeAdmission: optional` only with `mutates: read` and `access.store: read`. This defers outer Store admission so its Store-free source work can run first. Any nested Store operation still verifies the active connection key, current grants, target, operation, and Store policy and opens its own Store session. Optional admission grants no Store permission. Optional cache denial or failure cannot erase successful current source facts or authorize a cache write. A write operation whose write is one step may declare `storeAdmission: step`, only with `mutates: write`, `access.store: write`, project access, and no host configuration access. Its declared access is the access of its write step. The registry then skips exactly three things before the handler: the refusal when the surface did not allow writes, the caller check against the declared access, and the outer Store session. It still runs every other check: the admission check of the declaration, the pending refusal, the named approvals, the input schema, the target resolution when the operation declares one, and the guard that refuses a production Store operation with no explicit route on the CLI and MCP surfaces. The handler does the three skipped things itself. It checks its read access first, as `work status` does, and it checks the write access and the surface write permission at the step that needs them. It opens its own Store session. It opens a write session only when the write step runs: the caller has the write access, the surface allowed writes, and the run is one that writes. In every other case it opens a read session. So a `branch-change` run of `project.checkpoint.run` opens a read session also for a caller with write access, because that run imports nothing. A caller without the write access, and a call from a surface that did not allow writes, get the read steps, no change, and a result with exit code 0 that says the write step did not run. A caller with no Store access gets the Store-free result. Step admission grants no Store permission. Only an operation that declares it gets it: for every other operation the registry refuses what it refused before, and a test proves both. `project.checkpoint.run` is the only operation that declares it.
- R-ACCESS-18 (MUST): MCP profile membership and tool listing do not grant access. Cache lookup needs Store read and project read. Cache write needs Store write, project read, and explicit surface write intent. Optional cache refusal preserves successful source facts.
- R-ACCESS-19 (MUST): setup migration preserves current grants and unrelated entries. Grant changes and key disablement take effect on the next Store call. Deleting a native or client-owned configuration file alone does not disable an active key; setup provides explicit remove and disable actions.

### Checkout Move Operation Boundary

The following operations are accepted for the 2.0.6 target. They are unavailable in installed 2.0.5. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) tracks implementation and package proof. [PRD 39](39-cli-command-model-and-operation-registry.md#checkout-path-update-and-safety-stop-r-checkout) owns public names. [PRD 38](38-global-store-and-project-state.md) owns identity, evidence, and Store state.

| Operation | Store | Project | Host config | Mutation |
| --- | --- | --- | --- | --- |
| `project.checkout-move.preview` | read | read | none | read-only |
| `project.checkout-move.apply` | write | read | none | selected Store binding/evidence and bounded completed receipt |
| `project.checkout-release.preview` | read | read | none | read-only |
| `project.checkout-release.apply` | write | read | none | selected claim state, one release record, and the request receipt |

- R-MOVE-ACCESS-1 (MUST): setup, direct CLI, and MCP call the same registered operations. Preview returns stateless facts and an evidence-derived review ID. It creates no durable review row, journal, binding, identity, or project file. Temporary Store read leases do not become move state.
- R-MOVE-ACCESS-2 (MUST): apply needs explicit write intent and the exact reviewed source and target. MCP requires `allowWrite=true`. The shared core checks the existing connection key, current machine/project grants, declared access ceiling, and allowed target roots. A review ID selects facts. It grants no permission.
- R-MOVE-ACCESS-3 (MUST): an MCP connection bound to the old path cannot retarget itself or widen its roots to admit the new path. A denied target stops only the move and names the needed connection review or admitted local CLI route. The move cannot edit native entries, host settings, keys, or grants. Direct CLI uses its normal local operator admission.
- R-MOVE-ACCESS-4 (MUST): apply recomputes reviewed facts under the write lock. They include project/source checkout IDs, both exact canonical paths and comparison keys, saved ledger/evidence digests and version, and target ownership proof. Source switches and stale or unsafe facts reject apply. Bare `--yes` cannot choose a source.
- R-MOVE-ACCESS-5 (MUST): move uses a dedicated Store-only transaction. The generic installation wrapper cannot bootstrap identity, write config, replace the ledger, adopt files, migrate a Store schema, or register another checkout within move apply. An unsupported Store or evidence schema returns a typed scoped stop. A compatibility or separate-checkout action needs its own review and access.
- R-MOVE-ACCESS-6 (MUST): CLI human output, CLI JSON, and MCP carry the same selected source, review state, failed check, exact effect, and next action. Path binding, proved evidence, and completed receipt commit together. Retry cannot change another record or duplicate completion.
- R-MOVE-ACCESS-7 (MUST): path claim release and released-source move use the shared core and the parity rules of R-MOVE-ACCESS-1, R-MOVE-ACCESS-2, and R-MOVE-ACCESS-6. Release preview is admitted on every route that admits Store read and project read for the target. Release apply is admitted on an admitted direct-cli launch, including headless execution where existing authority covers it. On the MCP and native-rule routes it returns `store-denied` before any write, names the holder project and checkout, and gives the exact direct CLI command, because the target folder's grant belongs to its own project and no admitted grant names the holder. A review ID, `allowWrite`, the occupant's grant, a matching remote, a missing folder, or a terminal does not grant authority over the holder's claim, and a caller never drops its harness identity to change route. A refusal for a foreign path claim passes the core's `pathClaim` next action through and does not name status in its place.


### Asset and Config Boundaries

MCP must not expose hidden provider state as the only way to understand a repository. Local declarative config and the always-present documentation routers keep the project understandable. Installation ownership and operational records belong only to the global Store under [PRD 38](38-global-store-and-project-state.md); a local manifest is not required or restored. Local system-resource bodies remain optional.

The resource resolver accepts stable system-resource URIs and the `make-docs://project/` URIs of [PRD 52](52-work-store-and-work-queue.md). A project URI reads the work store read-only and never uses a projection. For system-resource URIs, the resolver resolves a trustworthy selected local projection before the installed provider, and rejects traversal, invalid type segments, stale or divergent projected content, and unavailable provider state with typed errors. Projection provenance records provider, version or immutable ref, hash algorithm, hash set, local path, ownership state, offline expectation, and recovery guidance.

The shared Persona resolver reads shipped defaults and valid declarative config without Store access. `project.persona.list` and `project.layout.preview` are read-only operations. Persona discovery performs no bootstrap or directory creation. Layout preview binds its inventory, map, config-derived audience resolution, and planned link edits in the returned review digest.

`project.layout.prepare`, `project.layout.apply`, and `project.layout.verify` reuse the Store installation journal, checkout identity, lock, and recovery contracts. Preparation saves the full reviewed intent before any CLI move or instructed manual move. It releases the live process lock while the durable pending operation blocks conflicting managed writes. Application or verification records completion only after the saved source, destination, bytes, and link expectations match. Missing Store access stops required state-writing work; no project-local plan cache or parallel migration engine is permitted.

Ordinary project-owned asset authoring remains possible without the CLI. The docs router and config expose the destination and audience rules. This permission does not authorize unreviewed legacy cleanup or local tool-state capture. CLI and MCP project the same operation inputs, results, read/write classification, dry-run behavior, and approval boundary. [PRD 39](39-cli-command-model-and-operation-registry.md#persona-and-layout-commands-r-layout) owns exact command grammar.

Configuration supplies declarative identity, desired settings, audience mappings, and approved presentation fields. It cannot rename canonical paths, resource URIs, operation identifiers, lifecycle states, or harness identifiers. `packages/cli/src/config.ts` and `packages/cli/src/operations/project/` are the shared runtime owners.

### Naive-UAT Operation Boundary

- The reusable Naive-UAT system workflow remains available through first-class contracts, prompts, references, and templates. Where that workflow invokes deterministic behavior, it uses canonical typed TypeScript CLI operations; equivalent MCP exposure delegates to the same operation definitions and returns identical typed results rather than a second implementation.
- The TypeScript registry owns only the deterministic seams required by current authority: scenario identity/version validation, Persona resolution/defaulting, installed-target and evidence-reference validation, lifecycle run/checkpoint operations, and finding/result receipt validation. [PRD 46](46-naive-end-user-acceptance-testing.md) and [PRD 47](47-persona-model.md) remain authoritative for selecting exactly one configured Persona mapped to `user` or `maintainer`, defaulting omitted input to canonical `user`, and governing UAT policy plus scenario/evidence semantics.
- P3 registers `uat.scenario.validate`, `uat.persona.resolve`, `uat.target.validate`, `uat.evidence-reference.validate`, `uat.finding.validate`, and `uat.result.validate` as pending with `pendingLineage: W19 R1 P7`. Their CLI paths use `make-docs check uat scenario`, `make-docs check uat persona`, `make-docs check uat target`, `make-docs check uat evidence`, `make-docs check uat finding`, and `make-docs check uat result`. Each operation projects to an MCP tool. A pending entry must return a typed pending result and must not claim that its handler exists.
- The UAT workflow reuses `lifecycle.start`, `lifecycle.show`, `lifecycle.list`, `lifecycle.checkpoint`, `lifecycle.pause`, `lifecycle.resume`, `lifecycle.attach-evidence`, `lifecycle.complete`, `lifecycle.fail`, and `lifecycle.abandon`. It does not define a second lifecycle operation set.
- Canonical append-only `NUAT-###` scenario identity and version authority remains in the active PRD that owns the primary external outcome; rendered or executed evidence remains project evidence bound to that exact version or digest and never becomes operation-registry authority.
- A first-party Naive-UAT Skill, when selected, is an optional access adapter whose shims delegate to the same typed CLI operations and may adapt arguments or receipt formatting only. It contains no UAT policy, scenario authority, evidence semantics, state machine, or correctness-only behavior.

### First-Party Skill Runtime Boundary

- R-SKILL-RUNTIME-1 (MUST): the bundled first-party Skills use the same typed CLI/shared-core behavior as other callers. Their instructions may guide selection, review, and sequencing, but must not add a private state engine or duplicate deterministic installation, adoption, or UAT policy. PRDs [08](08-skills-catalog-and-distribution.md) and [16](16-package-runtime-and-deployment-boundaries.md) own the source and bundle contract.
- R-SKILL-RUNTIME-2 (MUST): `preflight`, `factory`, `factory-setup`, and `human-experience` require explicit invocation. Installing them does not activate them, activate a sibling Skill, or add a required lifecycle gate. Their portable references must work without this maintainer repository or personal mirrors. `preflight` includes its own Store guidance.
- R-SKILL-RUNTIME-3 (MUST): ordinary review and project work may continue when the CLI or optional capture is unavailable, with a truthful unavailable result. Skills must not write directly to the Store, create local fallback state, or queue a substitute capture. Required CLI-managed installation and adoption state must succeed before managed changes, as owned by PRD [38](38-global-store-and-project-state.md).
- R-SKILL-RUNTIME-4 (MUST): `factory` runs accepted project work within accepted project authority. It records setup, assignments, proofs, and backups only through the typed factory and work operations, which save them in the Store. It cannot replace PRDs or backlogs or authorize implementation by itself. Authority comes from the accepted backlog, the scope the person gives, and the person's Store-only grants. `factory-setup` saves setup only through the same operations. `human-experience` must preserve the difference between agent evidence review and lived human review. The `naive-uat` adapter keeps its stable name, shared workflow, and existing testing policy.
- R-SKILL-RUNTIME-5 (MUST): reviewed adoption is an extension of `setup skills` through the existing installation and operation services. Ordinary `setup` offers bundled choices without adoption flags. PRD [39](39-cli-command-model-and-operation-registry.md) owns exact command validation; PRD [28](28-shared-agentics-installation-and-harness-exposure.md) owns eligibility and review. This change adds no independent Skill installer or MCP write authority.
- R-SKILL-RUNTIME-6 (MUST): the work store readiness, claim, report, close, and sync rules and the factory readiness, escalation, and acceptance rules each have a CLI form and an agent form in a system resource. A change to one form requires a review of the other in the same change set. The work store agent form lets a project without the CLI keep using `docs/work/` as the authority. The factory has no agent form for saving: without the CLI and a usable Store, factory setup stops and says why.
- R-SKILL-RUNTIME-7 (MUST): when a first-party Skill check has a Make Docs operation, the Skill text tells the agent to use the MCP tool when the session has it, otherwise the CLI command, otherwise the agent form in the Skill text by hand. A manual result says that it is a manual review, uses the proof state `agent-reviewed`, and does not claim that a Make Docs check ran. The agent installs nothing without the person's consent, and a manual repair needs the person's agreement first. Each operation and its agent form share one rule ID list, and a test fails when an ID exists on one side only. A change to a rule on one side needs a review of the other side in the same change set. [PRD 39](39-cli-command-model-and-operation-registry.md) R-SKILL-CHECK owns the operations.

These W19 R5 requirements record accepted direction. The owner accepted the R5 backlog on 2026-09-09 and authorized implementation. Implementation tasks and evidence remain pending.

### No-Scripts Migration Dependency

The no-scripts migration must move deterministic logic into TypeScript operation domains first, then expose it through ordinary CLI commands and MCP tools. Existing system scripts may remain only as thin wrappers after an equivalent CLI/MCP-backed operation exists.

Skills that currently depend on standalone scripts must be rewritten in the same migration window so they call the CLI/MCP boundary instead of carrying independent deterministic logic.

#### Domain and Script Classification

- A deterministic fact-of-record or a fiddly, genuinely reused canonical-identity or parse primitive belongs in a focused TypeScript operation behind the stable registry. Derivation, judgment, and generation that an agent can perform correctly from contracts, prompts, references, templates, and project files do not become registry operations.
- Selected-skill prose, references, examples, metadata, and routing may remain skill assets, but they never become the sole owner of deterministic Make Docs behavior. A first-party Skill ships no Python and no hand-written script. A file in a Skill `scripts/` folder is a generated bundle of CLI source under [PRD 08](08-skills-catalog-and-distribution.md) R-SKILL-BUNDLE-7. The Skill text is the agent form of each Skill check under R-SKILL-RUNTIME-7. Custom user scripts remain custom and outside this migration unless explicitly brought into scope by a later PRD.
- Each retained operation exposes deterministic inputs, outputs, read-only or dry-run behavior where applicable, provenance, and error semantics shared by CLI and MCP. Modules align with operation domains and remain testable without the CLI parser or MCP transport.

#### Performance Evidence Validation Twin

- The admitted `performance.evidence.validate` operation is a read-only deterministic twin of the canonical agent instructions in the Performance Evidence Governance contract. The operation is projected through the CLI and MCP from one TypeScript core and one structured result.
- The agentic method remains available when the CLI is absent or unavailable. It reads repository authority, applies the canonical instructions, reports its evidence and limits, and does not become a registry operation.
- One stable rule catalog maps every rule to its fact-or-decision class, deterministic support state, agent instruction location, judgment requirement, diagnostic code, and focused fixtures or tests. A one-sided rule requires an explicit reason.
- An earned proof state is `validator-passed`, `agent-reviewed`, or `combined`. A failed, blocked, or refused deterministic result records its typed status and earns no favorable proof state. The proof state reports which method supplied accepted evidence. It does not certify the other method, prove a performance outcome, authorize execution, or promote a support claim.
- Focused parity checks fail when a deterministic rule or agent instruction changes without review of its mapped twin, when a one-sided rule lacks a mapping or reason, when CLI and MCP results differ, or when installed resources omit the agent method.

#### Operation-First Migration Sequence

1. Add the shared operation or system-resource replacement and its focused tests.
2. Update manifest, planner, audit, backup, uninstall, and installer behavior for both old and new asset shapes.
3. Rewrite affected first-party skills in the same window so their guidance routes to the accepted replacement rather than a skill-local helper.
4. Remove a helper from registry, template, dogfood, or harness mirrors only after both replacement and skill rewrite are present.
5. Validate install, selected skills, audit, package, template synchronization, CLI/MCP parity, and managed removal before acceptance.

The lifecycle-critical first migration cluster is `closeout-commit`, `closeout-phase`, `work-on-wave`, and `work-on-phase`. Their later registry retirement does not relax stale-install cleanup: no acceptance checkpoint may leave an explicitly selected first-party skill requiring a missing helper or replacement.

#### Managed Removal and MCP Safety

- Removed helper scripts are classified through managed ownership and compatibility rules, never deleted as anonymous files. Audit, backup, uninstall, and migration distinguish managed old skill scripts, managed wrappers, locally modified managed files, and custom scripts; every removal plan is reviewable before mutation.
- MCP exposes the same modular operation domains as CLI surfaces and never a second implementation. Writes require explicit permission plus parity proof. Rust implementation and Rust parity are not v2 requirements.

[25-typescript-runtime-cli-mcp-operation-boundaries.md](25-typescript-runtime-cli-mcp-operation-boundaries.md) is the concrete migration contract for this dependency. It defines the required operation-first sequence, same-window first-party skill rewrites, managed old-script and wrapper classification, and validation gates before standalone helper scripts are removed or downgraded.

[08-skills-catalog-and-distribution.md](08-skills-catalog-and-distribution.md) supplies the skills-manifest metadata contract that MCP or plugin surfaces must reuse. MCP and plugin tools may present purpose-led choices, but they must use one effective manifest, canonical purpose ids, resolved skill names, and the same source-policy validation as the CLI.

[28-shared-agentics-installation-and-harness-exposure.md](28-shared-agentics-installation-and-harness-exposure.md) supplies the selected-agentics store and native harness exposure primitive that MCP or plugin surfaces must reuse. Discovery, dry-run planning, and installed-state inspection can read manifest ownership records, symlink exposures, and copy mirrors without a live CLI process, but deterministic writes still delegate to CLI/shared-core operations.

[30-plugin-substrate-and-workflow-bundles.md](30-plugin-substrate-and-workflow-bundles.md) supplies optional plugin substrate only where a traced non-Playbook consumer and evidence-backed harness contract survive recovery. Plugin entrypoints may call accepted CLI/MCP/shared-core operations, but they must not implement independent manifest, config, audit, backup, uninstall, generation, validation, or lifecycle routing behavior; workflow bundles have no authority in this PRD.

Bounded lifecycle operations use the Store's general `runs` and `run_evidence` records, share typed inputs/outputs and receipts across CLI and MCP tools, and preserve lifecycle stages, statuses, checkpoints, evidence references, and failure codes without Playbook-specific state. An unavailable Store yields ancillary `run-capture-unavailable` when the underlying operation can otherwise complete; operations that directly require Store mutation fail with their typed Store error.

[14-lifecycle-workflow-and-coverage-passes.md](14-lifecycle-workflow-and-coverage-passes.md) supplies the optional adversarial-review coverage-pass contract that future CLI, MCP, plugin, skill, or agent surfaces must reuse if they expose adversarial review. Those surfaces must delegate deterministic candidate validation, verdict mapping, history idempotency, and support-claim checks to accepted operation contracts; no CLI or MCP write surface is implied by adversarial review.
## Non-Requirements

- No Rust implementation, Rust parity plan, Homebrew/Crates packaging, or PATH-order runtime model for v2.
- No MCP write surface without explicit permission and parity proof.
- No direct MCP asset source policy outside the accepted materialization contract.
- No replacement of the no-command npm workflow with `init` or `update`.
- No broader alternate-source trust redesign, plugin runtime implementation parity, or per-bundle public UX in this change. PRD 08 owns the settled first-party bundled delivery contract.
- No CLI or MCP adversarial-review surface unless a later plan explicitly selects it and proves parity.
- No monolithic or surface-owned operation logic; the current modular shared operation domains serve CLI and MCP adapters, which preserve permission and parity boundaries without importing one another.
- No CLI, MCP, config, skill, or plugin surface may introduce new Playbook- or Protocol-specific metadata, operations, state, packages, or routing authority. P3 freezes every existing legacy registry entry, implementation, CLI surface, and MCP surface as a staged compatibility exception. P5 is the quiescence stop barrier. P8 owns the fresh trace, backup, and removal.
- No MCP resource surface may diverge from canonical CLI resource identity, resolver precedence, bytes, media types, or typed errors.
## Acceptance Criteria

- Public docs preserve the no-command npm workflow and explicit lifecycle commands.
- TypeScript package CLI behavior remains the v2 implementation authority for install, maintenance, deterministic operations, and MCP.
- `npx`, `pnpm dlx`, and `bunx` / `bun x` package execution paths are treated as first-class validation targets.
- MCP tools have one shared operation contract with CLI/shared-core behavior and must ship in v2.
- CLI resource list/read/ensure and their MCP tools use one resolver. Native MCP resource discovery/read where supported expose the same stable URI inventory and bytes as CLI list/read.
- Operation definitions carry the complete access contract. Tests prove that `store: none` operations do not open the Store and that each adapter exposes only its admitted operation set.
- Command-rule and MCP setup tests prove separate host approval, exact native-file preservation, verified executable identity, and the absence of broad or unsafe command grants. Codex TOML tests include a valid repeated-array-table file with repeated nested normal tables and prove dry run, apply, repeat, repair, receipt-bound removal, and byte-for-byte restoration of user-owned content.
- Real-harness tests prove that each shown native route reaches the operation policy with the exact caller and method identity. A wrong, absent, copied, or cross-method identity fails without a Store-backed operation.
- Pending P4, P6, and P7 registrations carry exact phase lineage and do not claim that handlers exist.
- Existing legacy Playbook and Protocol registry, implementation, CLI, and MCP surfaces remain unchanged through P3. P3 adds no legacy behavior or support claim.
- MCP writes require explicit permission and registry-parity proof.
- MCP profile tests prove assignment completeness, the exact `all` union, unchanged contracts and access behavior across shared tools, scoped native resources, and compatibility of the existing one-server configuration.
- Context and startup or discovery measurements name the host mode and method; they do not claim savings from endpoint count alone.
- Bounded lifecycle operations use general run/evidence records and return surface-neutral typed receipts without Playbook-specific state.
- Operation-domain logic is modular, testable without the parser or MCP transport, and mirrored by CLI/MCP command domains where practical.
- Performance evidence validation preserves one read-only TypeScript core across CLI and MCP, one canonical agent method in installed resources, one mapped rule catalog, and distinct proof states that prevent either method from certifying the other.
- Validation covers CLI/MCP parity, noninteractive/dry-run behavior, provider/cache failure behavior, package-runner behavior, and direct installed-product checks for each method declared by a source-owned static harness adapter before public support language changes.
## Contracts and Data

The named paths, schemas, state records, metadata fields, and evidence shapes in Requirements are normative contracts for this capability.
## Integrations

This capability integrates with the adjacent current authorities linked from Requirements and Source Anchors; those authorities remain owners of their own boundaries.
## Rebuild Notes

A rebuild must preserve the requirement identifiers, stable semantic anchors, ownership boundaries, and failure-safe behavior stated here. Implementation evidence does not silently weaken this authority.
## Requirement History

### 2026-09-18 — W22 R0

- Affected requirement or section: `Required MCP Surface`, `Operation Access Contract`, and `Current Caller and Generic MCP Admission`
- Previous contract: Receipts, executable facts, and registry-derived MCP exposure could still be read as sufficient current caller authority or a fixed generic MCP feature set.
- Replacement contract: Current access is proved per call and per operation; receipts remain history; generic MCP admission follows approved registry policy that can change through product work.
- Rationale: Stale evidence must not grant access, and the safety rule must not freeze future deterministic operation design.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-17 — W19 R2 P4 Admission

- Affected requirement or section: `Domain and Script Classification`, `Performance Evidence Validation Twin`, and `Acceptance Criteria`
- Previous contract: Deterministic operations and agent judgment had a general separation, but performance evidence validation was not admitted and had no shared rule-catalog or proof-state contract.
- Replacement contract: W19 R2 P4 may implement one read-only deterministic operation through CLI and MCP plus one canonical agent method for CLI-absent projects. A stable catalog maps the twins, and distinct proof states prevent cross-certification.
- Rationale: Deterministic checks reduce repeated cost and improve repeatability, while the agent method preserves useful validation where the CLI is unavailable and handles questions that require judgment.
- Source: owner-approved W19 R2 P4 direction and the [active W19 R2 backlog](../work/2026-08-14-w19-r2-performance-evidence-governance/00-index.md)

### 2026-09-14 — W19 R6 P3

- Affected requirement or section: caller identity, operation access, and installed-harness validation.
- Previous contract: Dynamic conformance evidence helped determine method support and did not require one direct installed-product exercise for each declared method.
- Replacement contract: Operation metadata and verified caller identity keep Store access narrow. Every declared static adapter method needs direct installed-product proof, while Store-free reads need no Store session.
- Rationale: Runtime authority must enforce the exact operation boundary without a separate dynamic support gate.
- Source: [P3 design](../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md) and [P3 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/03-static-harness-adapters-and-conformance-retirement.md)

### 2026-09-12 — W19 R6

- Affected requirement or section: `Development Contract`, `Operation Access Contract`, `Asset and Config Boundaries`, and `Acceptance Criteria`
- Previous contract: operations declared read or write mutation behavior, and MCP was the main stated agent adapter, but Store, project, and host-config access were not separate metadata.
- Replacement contract: every operation declares three access dimensions, all harness methods use the same operation core, and adapter setup grants only the smallest proved native access.
- Rationale: setup needs exact permission facts without forcing MCP on harnesses that use another native method.
- Source: [Unified Setup and Harness Access](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/00-overview.md)

### 2026-08-08 — Not assigned

- Affected requirement or section: `Consolidated capability ownership`
- Previous contract: Current requirements were also represented by standalone editorial PRDs 26.
- Replacement contract: The applicable current requirements are inline in this authority and its linked product owners; the standalone editorial records are retired from the active set.
- Rationale: Active PRDs own product subjects and do not preserve editorial operations as product authority.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)


### 2026-08-08 — W10 R6

- Affected requirement or section: `Document identity and current authority`
- Previous contract: The capability was represented as a standalone editorial change record whose title and structure described how the PRD set was modified.
- Replacement contract: This document now states the current TypeScript runtime and the separation among CLI presentation, MCP exposure, and reusable operations inline as product authority.
- Rationale: Active PRDs describe the current product shape; editorial operations belong in plans, work, and history.
- Source: [CLI and MCP boundary design](../designs/2026-06-20-cli-separation-and-mcp-boundary.md)

### 2026-08-08 — W10 R7–R8

- Affected requirement or section: `First MCP Surface` and `Non-Requirements`
- Previous contract: W10 R7 explicitly deferred code modularization and MCP implementation to W10 R8.
- Replacement contract: The current TypeScript runtime uses modular shared operation domains behind separate CLI and MCP adapters, and this PRD requires explicit permission gating plus CLI/MCP parity proof before any MCP write exposure.
- Rationale: Phase sequencing is implementation provenance; active requirements state the present modular boundary and its proof obligations inline.
- Source: [W10 R7 runtime pivot](../plans/2026-06-26-w10-r7-typescript-cli-mcp-runtime-pivot/00-overview.md) and [W10 R8 operation domains and MCP runtime](../plans/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-overview.md)

### 2026-08-14 — W19 R1

- Date: 2026-08-14
- Coordinate: W19 R1
- Affected requirement or section: `Required MCP Surface`, `Current MCP Surface`, `Development Contract`, `Asset and Config Boundaries`, `No-Scripts Migration Dependency`, `Non-Requirements`, and `Acceptance Criteria`
- Previous contract: CLI/MCP parity was tool-centric, provider assets lacked a stable peer-resource surface, and Playbook execution and packaging owned runtime operation domains and state.
- Replacement contract: CLI resource list/read and native MCP resource discovery/read where supported share one resolver and stable peer-resource URIs; local projection is optional and provenance-aware; bounded lifecycle operations use general run/evidence records and typed receipts; and Playbooks and Protocols have no runtime or operation authority.
- Rationale: The TypeScript runtime boundary must expose one deterministic contract across human and agent surfaces without reintroducing the retired workflow product model.
- Source: [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

### 2026-09-09 — W19 R4

- Date: 2026-09-09
- Coordinate: W19 R4
- Affected requirement or section: Asset and Config Boundaries.
- Previous contract: Local manifest/config/router bootstrap was described as mandatory, and no shared layout preview/prepare/apply/verify boundary existed.
- Replacement contract: Declarative config and routers remain local; installation state remains in Store. Persona discovery and layout preview are read-only. Prepared layout changes reuse the Store journal and recovery contract.
- Rationale: Remove conflicting local-state guidance and make manual and CLI migration share exact verification.
- Source: [Project Assets and Persona Discovery](../designs/2026-09-09-project-assets-and-persona-discovery.md), [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md). Delivery is tracked by the single-phase R4 backlog; runtime implementation has not started.

### 2026-09-09 — W19 R5 First-Party Skills and Managed Adoption

- Affected requirement or section: First-Party Skill Runtime Boundary; Non-Requirements.
- Previous contract: The runtime boundary delegated deterministic behavior but left general Skill delivery unresolved.
- Replacement contract: Bundled Skills stay thin, portable, and optional; the three promoted guidance Skills require explicit invocation. setup skills adoption reuses CLI-owned Store operations; ordinary setup receives no adoption flags.
- Rationale: Preserve workflow authority and Store-only state while making the Skills portable.
- Source: [R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md) and [R5 plan](../plans/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-overview.md). The owner accepted the R5 backlog on 2026-09-09 and authorized implementation. Implementation tasks and evidence remain pending.

### 2026-09-14 — W19 R6 P2

- Affected requirement or section: `Operation Access Contract`
- Previous contract: P1 created a caller identity and placed it in MCP configuration, but it did not define an equivalent proved identity path for command and permission rules.
- Replacement contract: every native route supplies exact caller and method identity, and a route without a harness-proved identity stays unavailable.
- Rationale: a rule that starts the right executable is not enough to prove which reviewed harness method called it.
- Source: [corrected W19 R6 design](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 P2 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/02-corrective-production-path-and-acceptance.md)

### 2026-09-16 — W19 R8

- Affected requirement or section: `Operation Access Contract`
- Previous contract: Each operation declared its Store effect and exact first-party caller identity, but no project intent could be treated as a generic access failure and agent handling could broaden one Store refusal into a task stop. Unsupported MCP clients had no bounded identity path.
- Replacement contract: No project Store intent is a valid `store-not-configured` state. Four typed access results stop only the affected operation. Store-free work continues. Generic MCP uses reviewed bounded identity, and CLI/Store remediation never depends on the surface under repair.
- Rationale: Setup could not grant access, agents could not fail gracefully, and the only suggested repair returned to the same blocked path.
- Source: [W19 R8 design](../designs/2026-09-16-store-access-bootstrap-and-remediation.md) and [plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)

### 2026-09-16 — W19 R8 P1 correction

- Affected requirement or section: `Operation Access Contract` and `Acceptance Criteria`
- Previous contract: Native configuration preservation did not state how a bounded TOML writer must handle repeated arrays of tables. The Codex writer used flat global path sets and blocked the second valid array element.
- Replacement contract: The planner preserves separate array-table elements and resolves assignments and nested normal tables against the current element. It permits repeated names across elements and keeps duplicates or table-kind conflicts inside one container blocked.
- Rationale: Live W19 R2 setup used 21 valid `[[skills.config]]` elements and exposed a false conflict that blocked Codex MCP planning.
- Source: [W19 R8 correction design note](../designs/2026-09-16-store-access-bootstrap-and-remediation.md#p1-correction--codex-toml-array-tables) and [P1 correction stage](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/01-store-access-bootstrap-and-remediation.md#stage-5---codex-toml-array-table-correction)

### 2026-10-04 — W25 R0 P4

- Date: 2026-10-04
- Coordinate: W25 R0 P4
- Affected requirement or section: `R-ACCESS-17` and `Current Caller and Generic MCP Admission`
- Previous contract: Every Store-read operation required outer Store admission before its handler could perform independent source work.
- Replacement contract: Required admission remains the default. A read-only Store-read composite can defer only outer admission. Its nested Store call retains the existing current-caller and Store gates. Available source facts remain available when optional cache access fails.
- Rationale: Backlog refresh must read current project facts before one optional exact cache lookup. Cache reuse must not make a Store-free current review depend on Store setup or access.
- Source: [P4 work](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/04-backlog-profile-tools-and-ui-resource.md) and [PRD 51 live MCP App requirements](51-backlog-review-and-reporting.md#live-mcp-app)

### 2026-10-23 — W26 R0 P2

- Affected requirement or section: R-ACCESS-6, R-ACCESS-7, R-ACCESS-12, and R-ACCESS-15.
- Previous contract: Store-backed MCP calls checked a caller identity, adapter version, executable hash, native entry, and Store receipt on each call.
- Replacement contract: Store-backed MCP calls check an active connection key and current machine and project grants. Setup and status keep installation checks.
- Rationale: The prior proof chain blocked an installed connection after an unrelated package or host change. Current grants and a revocable key provide a smaller call-time boundary.
- Source: [W26 access design](../plans/2026-10-09-w26-r0-shared-access-and-data-foundation/01-access-trace-and-design.md).

### 2026-10-23 — W26 R1 MCP tool names

- Affected requirement or section: Current MCP Surface.
- Previous contract: The registry definition supplied each derived tool name.
- Replacement contract: A checked map supplies one unique MCP name for each admitted operation. The registry still supplies the operation behavior and other tool fields.
- Rationale: The owner asked for shorter tool names without changing operation IDs.
- Source: [W26 R1 name contract](../plans/2026-10-23-w26-r1-mcp-tool-names/01-name-contract.md).

### 2026-10-31 — W22 R1

- Date: 2026-10-31
- Coordinate: W22 R1
- Affected requirement or section: Checkout Move Operation Boundary; Required MCP Surface.
- Previous contract: The shared access contract declared Store, project, and host ceilings and one operation core. It did not specify move projections or source-bound review facts.
- Replacement contract: Move preview is Store-read/project-read. Move apply is Store-write/project-read with host-config none, explicit intent, stateless review, and unchanged caller ceilings. It cannot use project-write setup fallbacks.
- Rationale: A path repair must not become a permission or host-configuration repair through an adapter.
- Source: [Checkout move plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/02-setup-path-move-flow.md) and [authority work](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/01-authority-and-ownership.md).


### 2026-11-21 — W29 R0 and W30 R0

- Affected requirement or section: R-MCP-PROFILE-2, R-MCP-PROFILE-3, R-MCP-PROFILE-6, R-MCP-PROFILE-8, R-SKILL-RUNTIME-1, R-SKILL-RUNTIME-2, R-SKILL-RUNTIME-4, R-SKILL-RUNTIME-6.
- Previous contract: Five intent profiles. `factory` was an execution and review aid that kept worker status only in the selected tool and saved no setup or assignments.
- Replacement contract: Six intent profiles, including `factory`. Work queue tools join `backlog` and `workflow`. `factory` and `factory-setup` record setup, assignments, proofs, and backups only through typed operations in the Store, and still cannot authorize implementation by themselves. Shared work store and factory rules have a CLI form and an agent form.
- Rationale: Saved, proved setup and durable assignments let work survive crashes and lost replies without a workflow engine.
- Source: [Work store design](../designs/2026-11-21-work-store.md) and [factory design](../designs/2026-11-21-factory.md).

### 2026-11-22 — W29 R0 P1

- Affected requirement or section: the resource resolver paragraph and R-MCP-PROFILE-8.
- Previous contract: the resolver accepted only stable system-resource URIs, and the work queue had eight MCP tools.
- Replacement contract: the resolver also accepts `make-docs://project/` URIs, which read the work store read-only through the same CLI and MCP surfaces. `work_add` joins the work queue tools.
- Rationale: quick items live only in the work store, and the owner asked to read them by URI.
- Source: [PRD 52](52-work-store-and-work-queue.md) and [W29 R0 P1 work](../work/2026-11-21-w29-r0-work-store/01-record-model-and-rule-catalog.md).

### 2026-11-22 — W31 R0

- Affected requirement or section: new R-MCP-PROFILE-9.
- Previous contract: no MCP tool checked or fixed project files.
- Replacement contract: `project_doctor_check` and `project_doctor_fix` belong to `quality`, `setup`, and `all`.
- Rationale: agents need the same doctor as people.
- Source: [Task ID case and project doctor design](../designs/2026-11-22-task-id-case-and-project-doctor.md) and [W31 R0 plan](../plans/2026-11-22-w31-r0-task-id-case-and-project-doctor/00-overview.md).

### 2026-11-22 — W32 R0

- Affected requirement or section: new R-MCP-PROFILE-10.
- Previous contract: no MCP tool listed projects or maintained the Store.
- Replacement contract: `project_register_list` in `core` and `all`; `setup_store_check` and `setup_store_clean` in `setup` and `all`.
- Rationale: agents need the same commands as people.
- Source: [Store review and maintenance design](../designs/2026-11-22-store-review-and-maintenance.md) and [W32 R0 plan](../plans/2026-11-22-w32-r0-store-review-and-maintenance/00-overview.md).

### 2026-11-22 — W33 R0

- Affected requirement or section: `Current MCP Surface` and R-MCP-PROFILE-10.
- Previous contract: tool names came from a hand-picked map with no aliases, and the project list tool was `project_register_list`.
- Replacement contract: every tool name is derived from its CLI path, renamed tools keep hidden aliases for the migration window, and the project list tool is `project_list`.
- Rationale: one naming rule for commands and tools (register D-065).
- Source: [Command tree and tool names design](../designs/2026-11-22-command-tree-and-tool-names.md) and [W33 R0 plan](../plans/2026-11-22-w33-r0-command-tree-and-tool-names/00-overview.md).

### 2026-11-22 — W33 R0 P1

- Affected requirement or section: R-MCP-PROFILE-10.
- Previous contract: R-MCP-PROFILE-10 put `project_list` in `core` and `all` but still said that `project_register_list` reads only.
- Replacement contract: R-MCP-PROFILE-10 says that `project_list` and `setup_store_check` read only. The W33 R0 P1 name catalog test checks that every tool name in the R-MCP-PROFILE requirements is a current or new catalog name.
- Rationale: the name catalog showed the stale tool name. The owner accepted the catalog names on 2026-11-22.
- Source: [W33 R0 P1](../work/2026-11-22-w33-r0-command-tree-and-tool-names/01-name-catalog-and-rules.md) and its [evidence report](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#p1-name-catalog-and-rules).

### 2026-11-22 — W31 R0 P3

- Affected requirement or section: R-MCP-PROFILE-9.
- Previous contract: `project_doctor_fix` needed only project write permission.
- Replacement contract: it also needs Store write permission.
- Rationale: the reviewed write path records each change in the Store.
- Source: [W31 R0 P3 evidence](../work/2026-11-22-w31-r0-task-id-case-and-project-doctor/evidence.md).

### 2026-11-23 — W33 R0 P4

- Affected requirement or section: `Current MCP Surface`, `Development Contract`, the PRD tool lists, and the R-MCP-PROFILE check.
- Previous contract: the MCP surface took each name from a checked name map, operations projected to the `resource`, `project`, or `run` subtree, the UAT tool paths were `make-docs run uat ...`, and the name catalog test accepted a former tool name in the R-MCP-PROFILE lines.
- Replacement contract: each tool name derives from its CLI path under PRD 39 R-NAME-3, operations project to their PRD 39 R-TOP-1 group, the UAT paths are `make-docs check uat ...`, and the name catalog test fails an R-MCP-PROFILE line that names a former tool name.
- Rationale: W33 R0 P2 derived every name from the CLI path, so the old text named a map and paths that no longer exist.
- Source: [W33 R0 P4](../work/2026-11-22-w33-r0-command-tree-and-tool-names/04-shipped-text-and-skills.md) and its [evidence report](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#p4-shipped-text-and-skills).

### 2026-11-23 — W34 R0

- Affected requirement or section: new R-SKILL-RUNTIME-7 and `Domain and Script Classification`.
- Previous contract: Skills could ship helper scripts beside the CLI, and thin compatibility wrappers could stay after an equivalent shared operation existed. No rule set the order of the MCP tool, the CLI command, and the agent form for a Skill check.
- Replacement contract: a first-party Skill ships no Python and no hand-written script. A Skill check uses the MCP tool, then the CLI command, then the agent form by hand, and a manual result says so and uses `agent-reviewed`. Each check and its agent form share one rule ID list, and a test fails on a one-sided ID. The MCP profile membership of the four new tools (R-MCP-PROFILE-11) follows the name catalog entries that W34 R0 P1 adds.
- Rationale: one home for Skill check logic (register D-064).
- Source: [Skill scripts into the CLI design](../designs/2026-11-23-skill-scripts-into-the-cli.md) and [W34 R0 plan](../plans/2026-11-23-w34-r0-skill-scripts-into-the-cli/00-overview.md).

### 2026-11-23 — W34 R0 P1

- Affected requirement or section: new R-MCP-PROFILE-11.
- Previous contract: no requirement named the MCP profiles of the four Skill check tools.
- Replacement contract: R-MCP-PROFILE-11 puts `check_decomposition` in `quality` and `all`, `project_relations_list` in `workflow` and `all`, `project_markdown_validate` in `setup`, `quality`, and `all`, and `project_markdown_repair` in `setup` and `all`, and names the read or write access of each. A W34 R0 P1 test checks that the profile lists in code match this line.
- Rationale: the four tools landed in W34 R0 P1, and each ready tool needs an explicit profile under R-MCP-PROFILE-4 (register D-064).
- Source: [W34 R0 P1](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/01-cli-operations-and-ported-tests.md) and its [evidence report](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/evidence.md#p1-cli-operations-and-ported-tests).

### 2026-11-23 — W29 R0 P4 Second Pass

- Affected requirement or section: R-ACCESS-2.
- Previous contract: `resource.read` was Store-free for every URI.
- Replacement contract: `resource.read` still declares `store: none`, so the runner opens no Store session and system-resource reads stay Store-free. Only a project URI read opens its own read-only Store session after the harness check for Store read.
- Rationale: PRD 52 R-WORK-URI-5 routes project URIs through `resource read`. Keeping the declared access unchanged keeps harness command rules and Store-free system reads as they are.
- Source: [W29 R0 P4 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-second-pass)

### 2026-11-23 — W29 R0 P4 Second Pass Review Fixes

- Affected requirement or section: R-ACCESS-2.
- Previous contract: R-ACCESS-2 did not say whose harness grant a project URI read uses, and a native MCP read of a project URI sent no MCP connection.
- Replacement contract: the grant of the folder where the agent works decides, and a Store read grant there allows every project URI. A folder that is not a project is refused as `store-not-configured`, without a setup step for that folder. Native project URI reads send the MCP connection.
- Rationale: an independent review of the W29 R0 P4 second pass found that a read of another project from a folder with no project told the person to run setup in that folder. The rule is new behavior.
- Source: [W29 R0 P4 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-second-pass-review-fixes)

### 2026-11-23 — W30 R0 Follow-Up Commands

- Affected requirement or section: R-MCP-PROFILE-2.
- Previous contract: the `factory` profile covered factory setup, workflow, proof, assignment, status, and copy restore operations.
- Replacement contract: the `factory` profile also covers `factory_tools_list`, `factory_file_backup_save`, and `factory_grant_use_record`. They belong to `factory` and `all` under R-MCP-PROFILE-8. This is new behavior.
- Rationale: the owner approved three follow-up commands, which [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-69 to R-FACTORY-71 own.
- Source: the owner's decisions of 2026-11-23 on the three W30 R0 follow-ups, recorded in the [W30 R0 evidence](../work/2026-11-21-w30-r0-factory/evidence.md#follow-up-commands) and the [register](03-open-questions-and-risk-register.md) D-077.

### 2026-11-24 — W30 R0 Store Lifecycle Fixes

- Affected requirement or section: R-MCP-PROFILE-2.
- Previous contract: the `factory` profile covered thirteen factory tools.
- Replacement contract: the `factory` profile also covers `factory_workflow_clean`, the reviewed workflow removal. It belongs to `factory` and `all` under R-MCP-PROFILE-8. This is new behavior.
- Rationale: the owner required a reviewed workflow removal, which [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-73 owns.
- Source: the owner's audit of the factory tables and the owner's decisions of 2026-11-24 (option A for each finding), recorded in the [W30 R0 evidence](../work/2026-11-21-w30-r0-factory/evidence.md#store-lifecycle-fixes).

### 2026-11-27 — W35 R0 P1

- Affected requirement or section: new R-MCP-PROFILE-12.
- Previous contract: the tool `project_checkpoint` did not exist, so no profile held it.
- Replacement contract: R-MCP-PROFILE-12 puts `project_checkpoint` in `backlog`, `workflow`, and `all`, and names the access of its sync step and of its other steps. The profile membership is new in the W35 R0 plan. The tool is planned until its name catalog entry is current.
- Rationale: each ready tool needs an explicit profile under R-MCP-PROFILE-4. The checkpoint serves the same work as the work queue tools, so it has the same profiles.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P1](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/01-checkpoint-command.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p1-checkpoint-command).

### 2026-11-27 — W35 R0 P1 Step Admission

- Affected requirement or section: R-ACCESS-17 and R-MCP-PROFILE-12.
- Previous contract: Store admission was `required` or, for a read-only composite operation, `optional`. Each admission kind that allowed a write checked the declared write access, and the surface write permission, before the handler ran. So one operation could not hold two access levels, and a caller with read access only got the `store-denied` refusal from a write operation. R-MCP-PROFILE-12 called the tool planned.
- Replacement contract: a write operation whose write is one step may declare `storeAdmission: step`. Its handler checks the write access and the surface write permission at that step, as `work status` checks its read access. The registry skips exactly three things for it: the surface write check, the caller check, and the outer Store session. Every other check before the handler stays, and so does the guard that refuses a production Store operation with no explicit route. A caller with read access only, and an MCP call without the write permission (`allowWrite`), get the read steps, a line that says the sync did not run, and exit code 0. The admission is narrow: only an operation that declares it gets it, it needs `mutates: write` with Store write access, and `project.checkpoint.run` is the only operation that declares it. R-MCP-PROFILE-12 states the result of a call without the write permission, and the tool is current. This is new behavior.
- Rationale: the owner chose option A of owner gate OG-1 on 2026-11-27: one new access rule in place of two operations. The owner was told that, with option A, an MCP call without the write permission gets the read result and not a refusal, and that consequence is part of the answer. The checkpoint stays one registry operation with one MCP tool, as the design requires.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md) (owner decisions), the [W35 R0 plan](../plans/2026-11-27-w35-r0-agent-checkpoints-and-triggers/00-overview.md#owner-decisions) (OG-1), [W35 R0 P1](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/01-checkpoint-command.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p1-checkpoint-command).

### 2026-11-27 — W35 R0 P2

- Affected requirement or section: `Current MCP Surface`, new R-MCP-REMIND-1 and R-MCP-REMIND-2.
- Previous contract: a derived tool result held the fields `tool`, `source`, `operation`, `access`, `mcpReady`, and `result`, and nothing about the work files.
- Replacement contract: a tool result of the reminder set carries the reminder as the field `reminder` of the result object, in `content` and in `structuredContent`, only when it applies. The field names the command and the `project_checkpoint` tool. A tool result that is an error or a refusal carries none. A tool with a fixed result schema carries none. The field is new behavior.
- Rationale: an agent that works only through MCP must learn that the store is out of date. A fixed result schema must stay valid.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md) (OD-2 and OD-6), [W35 R0 P2](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/02-reminder-and-read-commands.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p2-reminder-and-read-commands).

### 2026-11-27 — W35 R0 P3

- Affected requirement or section: new `MCP Server Instructions`, with R-MCP-INSTR-1 to R-MCP-INSTR-4.
- Previous contract: the MCP server gave a connection only its name and its version. It sent no server instructions in any profile.
- Replacement contract: the server sends one short work rule as server instructions when the connected profile lists `project_checkpoint`, `work_status`, and `work_next`. The rule tells an agent that starts work on the backlog to call `project_checkpoint`, as a direct run, and to add the write permission only when its task may change the project's files. A profile without those tools sends no instructions, and a catalog without a current name for one of them sends none and does not stop the server. The instructions name only listed tools, take each name from the name catalog, and change no tool, access rule, or result. The requirements fix the meaning of the rule and not its exact words: the evidence report holds the final words, which the owner accepted on 2026-12-07. Server instructions are new behavior. The independent review of the phase on 2026-11-27 changed two points before the commit: the first text told every agent to pass the write permission at the start of every session, and a missing catalog name stopped the server.
- Rationale: an agent that connects through MCP must meet the work store rule with no person who tells it. The design's event table makes these instructions the adapter of `session-start`.
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P3](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/03-routers-and-mcp-instructions.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p3-routers-and-mcp-instructions).

### 2026-12-08 — W36 R0

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: `MCP Profile Exposure` (new R-MCP-PROFILE-13 to R-MCP-PROFILE-18).
- Previous contract: Not specified. No evidence history, factory pattern, or decision tools existed; `setup_plan` returned no key decision, entry state, or ownership items; the compatibility, status, and recovery tools had no `ledger-invalid` placement or recovery admission parity.
- Replacement contract: The new tools have fixed profiles; the guarded tools and diagnostics share one classifier and refusal with the CLI; `setup_plan` returns key decisions, entry states, and ownership items with exact arguments and gets no apply tool; each surface places `ledger-invalid` in its own envelope; `project_state_recover` admits exactly as the CLI; each changed tool gets authenticated transport proof or a named narrower coverage.
- Rationale: The accepted MD-1/2, MD-7, MD-4, MD-3, and MD-5 designs. These are target requirements.
- Source: [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md) D4, [Work Evidence History design](../designs/2026-12-08-work-evidence-history.md), [Portable Factory Patterns design](../designs/2026-12-08-portable-factory-patterns-and-model-routing.md), [Scoped Decision Authority design](../designs/2026-12-08-scoped-decision-authority-and-log.md), and the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/07-coverage-maintenance-and-acceptance.md).

### 2026-12-08 — W36 R0 Checkout Path Claim Release and Machine Store Scope

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: Checkout Move Operation Boundary (two operation rows); new R-ACCESS-20, R-MOVE-ACCESS-7, and R-MCP-PROFILE-19. R-ACCESS-12 is unchanged.
- Previous contract: Not specified. No release operation existed, and machine-scoped Store operations took the current folder as their target.
- Replacement contract: Release preview on every admitted read route; release apply only on an admitted direct-cli launch, with an MCP and native-rule denial that names the exact command; machine-scoped Store operations keep target, containment, and authorization context apart; release tools in the `setup` and `all` profiles.
- Rationale: The owner-requested MD-10 amendment of W36 R0. No new permission, role, or prompt. These are target requirements; nothing here is claimed as implemented.
- Source: [Checkout Path Claim Release and Machine Store Scope design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

### 2026-12-09 — W36 R0 P16

- Date: 2026-12-09
- Coordinate: W36 R0 P16
- Affected requirement or section: R-MCP-PROFILE-19.
- Previous contract: Proposed tool names `project_release_path_preview` and `project_release_path_apply`.
- Replacement contract: `project_release_preview` and `project_release_apply`, derived from `project release preview` and `project release apply`; operation IDs and access remain unchanged.
- Rationale: The proposed preview exceeds R-NAME-4's 26-character limit. One shortened family keeps the commands consistent.
- Source: [P16 implementation evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p16-checkout-path-claim-release-and-reclaim).

## Source Anchors

- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [W24 R0 MCP tool profiles design](../designs/2026-09-24-mcp-tool-profiles.md)
- [W24 R0 MCP tool profiles plan](../plans/2026-09-24-w24-r0-mcp-tool-profiles/00-overview.md)
- [W19 R8 Store Access Bootstrap and Remediation](../designs/2026-09-16-store-access-bootstrap-and-remediation.md)
- [W19 R8 plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)
- [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md)
- [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
- [../designs/2026-06-20-cli-separation-and-mcp-boundary.md](../designs/2026-06-20-cli-separation-and-mcp-boundary.md)
- [../designs/2026-06-26-typescript-cli-and-mcp-runtime-pivot.md](../designs/2026-06-26-typescript-cli-and-mcp-runtime-pivot.md)
- [../plans/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-overview.md](../plans/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-overview.md)
- [../plans/2026-06-26-w10-r7-typescript-cli-mcp-runtime-pivot/00-overview.md](../plans/2026-06-26-w10-r7-typescript-cli-mcp-runtime-pivot/00-overview.md)
- [../plans/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-overview.md](../plans/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-overview.md)
- [../work/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-index.md](../work/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-index.md)
- [../work/2026-06-26-w10-r7-typescript-cli-mcp-runtime-pivot/00-index.md](../work/2026-06-26-w10-r7-typescript-cli-mcp-runtime-pivot/00-index.md)
- [../work/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-index.md](../work/2026-06-26-w10-r8-typescript-cli-operation-domains-and-mcp-runtime/00-index.md)
- [07 CLI Command Surface and Lifecycle](07-cli-command-surface-and-lifecycle.md)
- [16 Package and Deployment Boundaries](16-package-runtime-and-deployment-boundaries.md)
- [17 System Asset Materialization Contract](17-system-asset-materialization-and-local-bootstrap.md)
- [18 Compatibility Audit and Migration Disposition](18-compatibility-classification-and-migration-safety.md)
- [21 Tool Directory System Custom Resource Tiers](21-project-tool-directory-and-resource-tiers.md)
- [24 Configuration Convention Overlay](24-project-configuration-and-convention-overlay.md)
- [25 TypeScript Runtime CLI MCP Operation Boundaries](25-typescript-runtime-cli-mcp-operation-boundaries.md)
- [08 Skills Catalog and Distribution](08-skills-catalog-and-distribution.md)
- [28 Shared Agentics Installation Harness Redirection](28-shared-agentics-installation-and-harness-exposure.md)
- [30 Harness Plugin Substrate Workflow Bundles](30-plugin-substrate-and-workflow-bundles.md)
- [14 Lifecycle Workflow and Coverage Passes](14-lifecycle-workflow-and-coverage-passes.md)
- [../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md](../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md)
- [../plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md](../plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md)
- [../designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md](../designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md)
- [../plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md](../plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md)
- [../designs/2026-06-20-coverage-pass-extensions-and-adversarial-review.md](../designs/2026-06-20-coverage-pass-extensions-and-adversarial-review.md)
- [../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/00-overview.md](../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/00-overview.md)
- `packages/cli/src/cli.ts`
- `packages/cli/src/profile.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/install.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/src/backup.ts`
- `packages/cli/src/uninstall.ts`
- `packages/cli/src/rules.ts`
- `scripts/smoke-pack.mjs`
