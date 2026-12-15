# 24 Project Configuration and Convention Overlay

## Purpose

Accepted result: the owner accepted the implemented W19 R3 Store-state boundary on 2026-09-09. The [closed phase and evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md) record package proof, reviewed live transfer, preservation checks, final fault checks, and installed CLI status. This acceptance does not close unrelated W19 R1 work.

This document defines the current product contract for project-owned configuration and convention overlays over canonical Make Docs semantics. Normative requirements are stated in the sections below; Requirement History is provenance only.
## Scope

This authority owns project-owned configuration and convention overlays over canonical Make Docs semantics. Related PRDs own adjacent capabilities and are linked where a cross-boundary contract is required.
## Component and Capability Map

The requirements below define the owned components, behaviors, boundaries, and evidence expectations for this capability.
## Requirements

### Optional Project-Owned Config

`.make-docs/config.yaml` is project-owned declarative configuration. Presentation fields remain optional and use shipped defaults when absent. Setup preserves or adds a stable project identifier for Store binding. This identity is project knowledge, not evidence of installed ownership.

Install, reconfigure, provider refresh, package sync, cache recovery, audit, backup, and uninstall planning must preserve existing project-owned config unless a later accepted plan defines an explicit user-approved replacement flow.

### Declarative Identity and Settings

- R-CONFIG-STATE-1 (MUST): local config may hold stable project identity and desired settings that are meaningful to share, including selected capabilities, harnesses, Skills, and resource projection intent. It must not hold applied versions, effective installation facts, ownership hashes, receipts, checkpoints, checkout ids, locks, writer records, or recovery data.
- R-CONFIG-STATE-2 (MUST): setup previews and preserves existing config fields and comments when adding identity or supported desired settings. Unsupported, conflicting, or malformed config stops automatic transfer. The CLI must not replace a user's config merely to remove a local manifest.
- R-CONFIG-STATE-3 (MUST): a clone may share project identity and desired settings. Only the Store's verified checkout binding proves local installation ownership. Changes to desired settings require the normal reviewed setup path before applied state changes. Two folders that declare different `projectId` values are two projects, even with the same repository remote; Make Docs never joins them, and sharing one project across folders starts from the same declared `projectId`.

- R-CONFIG-STATE-4 (MUST): setup reads and validates the explicit target's declarative `projectId` before path-bound installation lookup or fresh-install classification. It can use that ID to find candidate Store checkout records. The ID does not prove a move, local installed ownership, or which same-project checkout the user intends.
- R-CONFIG-STATE-5 (MUST): move identity uses the valid declared project ID, not equality of the entire config file with an old checksum. Comments and unrelated desired settings do not become durable move blockers. Current config validation still rejects unsupported, malformed, contradictory, or unsafe identity input. A change after review can invalidate the reviewed snapshot without becoming a permanent ownership claim.
- R-CONFIG-STATE-6 (MUST): a path-only move reads config but does not create it, mint identity, rewrite comments or settings, add a checkout ID, or apply changed desired settings. Later setup refreshes the bound installation record and separately reviews any desired-state changes. Missing or conflicting identity follows a separately admitted repair; move apply cannot bootstrap it.
- R-CONFIG-STATE-7 (MUST): a monorepo root and an independently configured kit remain separate explicit targets with their own project and checkout identities. Parent approval cannot retarget, adopt, or change nested kit bindings. Registering a distinct checkout is a separate reviewed project-write/adoption action under [PRD 38](38-global-store-and-project-state.md#checkout-binding-and-path-update-safety-r-checkout).
- R-CONFIG-STATE-8 (MUST): explicit adoption on a new machine reads valid saved harness, method, Skill, capability, and resource choices before fresh defaults. The machine's maximum method restricts a saved method but never selects one. Missing or conflicting desired settings remain unanswered choices. Setup does not rewrite a valid project ID or mint a second one to finish adoption.
- R-CONFIG-STATE-9 (MUST): `projectName` is optional declarative identity next to `projectId`. Its form and its Store record follow [PRD 38](38-global-store-and-project-state.md) R-ID-8. Config validation refuses a `projectName` that does not match that form.

### Presentation Overlay

Presentation configuration may affect only the approved overlay fields below. Persona entries carry the stable audience mapping owned by Persona authority; all other entries in this section are presentation-only:

- Display labels for lifecycle concepts and document kinds in generated prose.
- Display labels for coordinate parts in generated prose and CLI output.
- Prompt or CLI wording that describes configured audiences, lifecycle stages, or handoff labels.
- Persona entries that follow the accepted persona schema.
- Future generator defaults for prose wording, provided generated files still satisfy their owning contracts.
- Evidence-backed labels for an optional harness integration only when that integration's owning PRD defines the canonical evidence and support status.

### Canonical Structure

Configuration must not rename or redirect canonical structure:

- Repository paths such as `docs/designs/`, on-demand `.make-docs/archive/`, `docs/assets/project/`, `docs/assets/<persona-slug>/`, `.make-docs/`, or optional resource bodies under the always-local `.make-docs/system/{contracts,prompts,references,templates}/` router skeleton.
- Frontmatter fields such as `title`, `kind`, `status`, `coordinate`, `persona`, `source`, `lifecycle`, or `follow_on`.
- `kind` values, lifecycle departure slugs, source type values, route identifiers, prompt paths, skill names, harness names, manifest keys, operation ids, resource types, or `make-docs://system/<type>/<posix-relative-path>` identities.
- Bounded lifecycle run stages, statuses, receipt fields, evidence types, or failure codes.
- Persona schema keys or primitive values.
- W/R/P lineage as the machine-readable coordinate contract.

### PRD Authority Markdown Sources

- R-CONFIG-PRD-AUTH-1 (MUST): optional project-owned `.make-docs/config.yaml` may declare `prd_authority.markdown_sources` as a list of exact, repository-relative `.md` file paths under `docs/`. This list adds custom working Markdown sources to the default paths in PRD 39. It does not accept directory entries, glob patterns, archive paths, symlinks, or paths that resolve outside the target project. An absent list adds no custom source.
- R-CONFIG-PRD-AUTH-2 (MUST): `prd.authority.validate` reads this declaration without changing it. It reports invalid entries as validation failures. It does not infer entries from document text, copied frontmatter, Store records, installed-package ownership, or past lifecycle evidence. The same selection and result apply when the validator runs against an initialized target project with no local CLI installation or Store access.
- R-CONFIG-PRD-AUTH-3 (MUST): setup and managed updates preserve this project-owned declaration under R-CONFIG-STATE-2. A project adds or removes an exact custom source through its normal reviewed config edit. Removing an entry changes the validator's coverage and must be visible in guidance and the validation report.

For example, a project can add one custom working document without adding the whole directory:

```yaml
prd_authority:
  markdown_sources:
    - docs/history/current.md
```

### Persona Configuration

Configured Persona entries follow [PRD 47](47-persona-model.md#persona-schema) and retain `slug`, `label`, `description`, and `primitive`. `slug` is the stable value; `label` and `description` are display fields; `primitive` is either `user` or `maintainer`. Either audience role can be filled by a person or an agent.

Resolve shipped `user -> user` and `maintainer -> maintainer` entries first, then merge configured entries by slug. An absent or empty/comment-only config, absent `personas`, or empty list retains both defaults. An explicit null or wrong-type config value or Persona value is invalid and produces a diagnostic. Custom entries extend the set. Built-in entries can override display fields while retaining their fixed slug and primitive; omitted display fields inherit defaults. Custom entries require all four fields.

Reject duplicate or unsafe slugs, reserved `project`, invalid primitives, malformed entries, and built-in removal or reclassification. Do not rewrite config on error. Keep project comments and unrelated fields. The former shipped `developer` and `agent` values are migration inputs, not new implicit defaults. Ambiguous custom meanings require a reviewed choice. Ordinary file authoring without the CLI can continue, but it must not claim that invalid custom config was resolved.

Where its owning contract requires `persona` frontmatter, store the effective slug. Directory placement remains secondary discovery structure.

### Effective Persona Discovery

The shared config resolver in `packages/cli/src/config.ts` supplies the effective entries and the origin of their display fields to all consumers. `make-docs project persona list` reads this result without creating or opening the Store, minting project identity, changing config, or creating directories. It works before `docs/assets/` exists and reports malformed config clearly.

The always-present `docs/` router states the two defaults, `docs/assets/project/`, and `.make-docs/config.yaml`, with a canonical resource pointer. The docs router also declares the exact selected asset-router filenames with an `Asset router files:` line. This bounded declaration is routing guidance, not a second installation record. An agent without the CLI can use the declaration, shared rules, and valid local config for ordinary file authoring and the required root routers. It must not infer harnesses from its own actor type or read raw Store tables. Missing or invalid router declarations require an explicit project choice before router creation; ordinary content can continue. Missing tooling does not authorize substitute operational state in the project. Command syntax and CLI/MCP parity belong to PRDs [39](39-cli-command-model-and-operation-registry.md#persona-and-layout-commands-r-layout) and [25](25-typescript-runtime-cli-mcp-operation-boundaries.md#asset-and-config-boundaries).

### Coordinate Labels

Coordinate configuration is presentation-only. A project may prefer words such as batch, revision, phase, milestone, or stage in generated prose, but tooling still stores and validates canonical coordinate metadata.

A configured prefix-style label may influence generated explanations of filenames or coordinates. It must not cause generators to create structurally different filenames, directory names, or frontmatter.

### Rendering Surfaces

CLI, MCP, plugin, and skill surfaces consume presentation fields as rendering input. Declarative identity and desired settings use their typed setup contracts. Config does not rename routes or supply operational authority. Commands, validators, resource resolvers, lifecycle handlers, and package-template checks resolve canonical paths and identifiers before applying configured labels to user-visible text. [25-typescript-runtime-cli-mcp-operation-boundaries.md](25-typescript-runtime-cli-mcp-operation-boundaries.md) applies this rule to CLI/MCP parity: config cannot change operation inputs, stable system-resource URIs, resolver precedence, or returned resource bytes. [08-skills-catalog-and-distribution.md](08-skills-catalog-and-distribution.md), [28-shared-agentics-installation-and-harness-exposure.md](28-shared-agentics-installation-and-harness-exposure.md), and [30-plugin-substrate-and-workflow-bundles.md](30-plugin-substrate-and-workflow-bundles.md) apply the same boundary to optional agentics: labels appear only after canonical ids, payload paths, harnesses, and source provenance resolve. [14-lifecycle-workflow-and-coverage-passes.md](14-lifecycle-workflow-and-coverage-passes.md) applies the rule to lifecycle review: labels may affect presentation only after canonical target, stage, status, verdict, handoff owner, and receipt data resolve.

### Harness Capability Records

The Playbook-oriented `harnessCapabilities` section and its capability ids are not current configuration authority. Existing values are compatibility inputs that migration preserves or removes only through the reviewed config-preservation path; they never activate behavior.

The project harness-integration schema is separate from `harnessCapabilities`. It records desired harness selection and, for each harness, whether the project inherits, narrows, or disables machine-approved connection methods. An optional agentics capability may add presentation for evidence-backed support only through its owning PRD and validated loader, after canonical operation, lifecycle stage, harness, provenance, and support status resolve. Unknown capabilities are never guessed, and config never creates a workflow model, resource type, operation, lifecycle transition, package format, or support claim.

- R-CONFIG-HARNESS-1 (MUST): `.make-docs/config.yaml` may store project-owned harness selection, selected Skills, resource placement, and per-harness connection intent as declarative desired state.
- R-CONFIG-HARNESS-2 (MUST): project configuration can inherit, narrow, or disable a machine-approved method. It cannot grant a method, Store permission, command rule, extension, or MCP installation that is not valid at machine scope.
- R-CONFIG-HARNESS-3 (MUST): applied harness configuration, receipts, executable fingerprints, verification results, drift, and recovery data remain in the Store. Live harness-native configuration remains the permission authority.
- R-CONFIG-HARNESS-4 (MUST): effective access is the intersection of valid machine intent, live native configuration, verified Store receipt, and project intent. The more restrictive valid state wins.
- R-CONFIG-HARNESS-5 (MUST): setup preserves unknown fields and user-owned harness entries. Malformed, conflicting, or unsafe known entries stop automatic change and receive a reviewable diagnostic.
- R-CONFIG-HARNESS-6 (MUST): the production project setup flow writes the reviewed harness selection and connection intent through one comment- and unknown-key-preserving `.make-docs/config.yaml` writer. Dry-run shows the exact change. A skipped machine method can write `disable` or preserve the current project choice, as reviewed. Setup never requires a test helper or manual file edit to create valid project intent.

### Work and Factory Settings

- R-CONFIG-WORK-1 (MUST): an optional top-level `work` block holds shared work store intent: `projection` (`on` or `off`, default `on`) for the `docs/work/` repo copy, `syncHold` for the repository-relative work folders or files that sync never writes or removes, and `tracker` for the selected tracker connection name and its field map. [PRD 52](52-work-store-and-work-queue.md) owns their meaning. The local store is the only v1 connection.
- R-CONFIG-WORK-2 (MUST): an optional top-level `factory` block holds portable workflow choices, which people read as the shared settings ([PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90): each workflow's type and type version; the roles it needs, with each role's job, the capabilities it needs, what it returns, and the context kinds it gets; its round limit and other limits; its gates and added escalation events; its optional steps such as preflight; its integration owner role; and its human channel kind. [PRD 53](53-factory-setup-and-orchestration.md) owns their meaning, and its never-log list applies to the whole block.
- R-CONFIG-WORK-3 (MUST): neither block holds grants, tool bindings, task handles, machine IDs, machine paths, digests, receipts, claims, locks, proof results, or secrets. Those stay in the Store or in the tools that own them. Validation rejects them in either block. The one exception is the `digest` field of a workflow's `pattern` pin (R-CONFIG-WORK-5): it holds the manifest digest of a definition revision, which names the definition and proves nothing about a tool, a machine, or a run. Validation accepts a digest only in that field; a digest anywhere else in either block is still refused. In the `work` block, it names each such key and what it holds, and it refuses a field map value that looks like a key or a token.
- R-CONFIG-WORK-4 (MUST): Make Docs writes these blocks only through the same comment- and unknown-key-preserving config writer that setup uses, after the person reviews the change. Dry run shows the exact change. An absent block keeps the defaults: repo copies on, no tracker map beyond the local store, and no factory workflow.
- R-CONFIG-WORK-5 (MUST): a workflow entry of the `factory` block can hold an optional `pattern` pin with three fields: `id` (the pattern ID), `revision` (a positive integer), and `digest` (the revision's manifest digest). A workflow without `pattern` resolves exactly as before. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-77 owns its meaning. The pin is definition only: it holds no grant, binding, proof, or secret, and only a reviewed `factory workflow save --pattern` writes it.

### Interaction Settings

- R-CONFIG-INTERACTION-1 (MUST): an optional top-level `interaction` block holds a project's question style and stop categories for agents ([PRD 54](54-decision-authority-and-operating-modes.md) R-OPMODE-3 and R-OPMODE-4). `question_style` can hold `one_at_a_time` (boolean), `max_options` (a positive integer; absent means real alternatives only, with no fixed count), `recommendation_first` (boolean), and `include_background` (boolean). `stop_categories` is a list of entries, each with an `id` (lower-case kebab-case, unique in the list), a one-line `description`, and `enforcement` (`mandatory` or `advisory`). The block has no `default_mode` key and holds no mode, scope, grant, or permission. An absent block keeps the product defaults: the shipped preflight question style and no stop category. A present block with an unknown key, a wrong type, or a duplicate `id` is an error that names the field. These are configurable project choices, never a universal floor, and the shipped template sets none of them. A factory pattern can carry the same values as preference text, and they reach this block only through the person's explicit save.

### Validation

Validation must reject structural rename attempts, including attempts to rename `persona`, redefine `kind` values, replace route identifiers, redirect canonical paths, or change primitive names.

Validation must cover absent config, absent and empty Persona lists, inherited built-ins, valid custom extensions, built-in label/description overrides, attempted built-in removal or reclassification, reserved and unsafe slugs, invalid primitive values, duplicate persona slugs, invalid structural rename attempts, legacy Playbook-oriented harness capability inputs as non-activating compatibility data, generated prose that uses configured labels, CLI output that applies labels without changing routing, package-template parity, dogfood parity, local config preservation, and unchanged behavior for canonical metadata readers.

Validation must also cover the `pattern` pin and the `interaction` block: their absent forms keep today's behavior, and each invalid form names its field. An absent `resourceProjection` is not an explicit empty selection: it means that config states no desired selection, and [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) R-RESOURCE-STATE-6 resolves the effective selection. A present `resourceProjection`, also `[]`, is the desired value and wins over the ledger's last applied selection; an invalid value refuses before any write and never falls back to the ledger.

### Source-First Templates

If a default config template is introduced, it starts in `packages/docs/template/`, is copied through the accepted package-preparation path, and is dogfooded into repo-root `docs/` or `.make-docs/` only through planned template work.
### Resource Selection and Applied Ownership

- R-CONFIG-RESOURCE-1 (MUST): project config is the only desired-setting authority for selected resources, capabilities, harnesses, and Skills. Selected local resource bytes are repository content. Neither a Store ledger nor a receipt can silently change that intent or those bytes.
- R-CONFIG-RESOURCE-2 (MUST): the Store records only reviewed applied results and minimum last-applied ownership. A clone or worktree inherits project identity, desired settings, and repository content, but it receives a distinct checkout identity and no inherited local ownership.
- R-CONFIG-RESOURCE-3 (MUST): setup can apply a reviewed difference between desired and applied state. Status reports that difference without changing either side. Ensure, refresh, remove, repair, or migration cannot broaden selection or rewrite project intent as a side effect.
- R-CONFIG-RESOURCE-4 (MUST): when resource intent is absent, explicit adoption may propose the complete, unambiguous local resource-type set as the reviewed choice for this checkout. Adoption of a legacy config must keep that config unchanged and record the applied choice in the Store. New installs save an explicit choice to config. A partial or unclear set requires explicit input. Local files alone do not become an applied Store receipt or authority to overwrite.

## Non-Requirements

- No structural path, filename, metadata-key, route-id, prompt-path, skill-name, contract-name, harness-name, manifest-key, or coordinate-model rename.
- No configuration-driven change to setup or reconfiguration command ownership; [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md) owns the public command surface.
- No requirement to backfill all existing docs with config-rendered prose.
- No permission for plugins, skills, or MCP surfaces to use configured labels as schema authority.
- No activation from legacy `harnessCapabilities` records and no permission for compatibility records to rename operation ids, resource URIs, route ids, lifecycle states, harness ids, or manifest keys.
- No project configuration that expands machine trust or replaces live harness-native permission authority.
- No permission for config to define Playbook- or Protocol-specific metadata, operations, packages, or lifecycle authority.
## Acceptance Criteria

- `.make-docs/config.yaml` has a documented schema and loader boundary, and every current reader and writer uses that boundary.
- Config readers preserve canonical routing and metadata behavior when config is absent, valid, or invalid.
- Structural rename attempts produce diagnostics rather than alternate schemas.
- Persona discovery works with no config, no assets directory, and no Store. Validation covers the two defaults, custom extensions, safe overrides, invalid entries, and unknown frontmatter slugs. A no-CLI reader can find the same defaults and config boundary in the always-present docs router.
- Legacy harness capability records do not activate behavior or become an alternate routing schema. The separate project harness-integration fields can only narrow verified machine support.
- Effective harness access tests cover inheritance, narrowing, disablement, missing machine trust, native-config drift, Store-receipt drift, unknown fields, and preservation of user-owned entries.
- Fresh, repeat, dry-run, failed-machine, and failed-project setup tests prove that the production writer records only the reviewed harness intent and never erases comments or unrelated config.
- Resource and lifecycle surfaces may consume reviewed presentation or harness hints without treating config as URI, resolver, operation, state-machine, receipt, or support-claim authority.
- Package and dogfood validation prove any default config template follows source-first copy rules and local config preservation.
## Contracts and Data

The named paths, schemas, state records, metadata fields, and evidence shapes in Requirements are normative contracts for this capability.
## Integrations

This capability integrates with the adjacent current authorities linked from Requirements and Source Anchors; those authorities remain owners of their own boundaries.
## Rebuild Notes

Implementation evidence: the installed 2.0.5 CLI does not yet satisfy the checkout-move repair contract. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) remains open. These requirements define the expected 2.0.6 behavior; they do not claim code, package, or live-repair proof.

A rebuild must preserve the requirement identifiers, stable semantic anchors, ownership boundaries, and failure-safe behavior stated here. Implementation evidence does not silently weaken this authority.
## Requirement History

### 2026-09-18 — W22 R0

- Affected requirement or section: `Declarative Identity and Settings`, `Harness Capability Records`, and `Resource Selection and Applied Ownership`
- Previous contract: Project config owned declarative settings, but desired resource state and Store-applied ownership were not fully separated for clones, worktrees, and repair.
- Replacement contract: Project config and repository content own intent and selected bytes; the Store owns only reviewed local applied results for one checkout.
- Rationale: Portable project intent must not inherit or conflict with another checkout's machine-local ownership.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-12 — W19 R6

- Affected requirement or section: `Declarative Identity and Settings`, `Harness Capability Records`, `Validation`, `Non-Requirements`, and `Acceptance Criteria`
- Previous contract: project config could name selected harnesses but did not have a current schema for per-harness connection intent.
- Replacement contract: a separate harness-integration schema can inherit, narrow, or disable verified machine support without activating legacy `harnessCapabilities` or granting new trust.
- Rationale: project choices must be shareable while machine permission and applied evidence remain local and verifiable.
- Source: [Unified Setup and Harness Access](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/00-overview.md)

### 2026-08-08 — W16 R2

- Affected requirement or section: `Document identity and current authority`
- Previous contract: The capability was represented as a standalone editorial change record whose title and structure described how the PRD set was modified.
- Replacement contract: This document now states the current project-owned configuration and convention overlays over canonical Make Docs semantics requirements inline as product authority.
- Rationale: Active PRDs describe the current product shape; editorial operations belong in plans, work, and history.
- Source: [Configuration overlay design](../designs/2026-06-20-configuration-and-convention-overlay.md)

### 2026-08-14 — W19 R1

- Date: 2026-08-14
- Coordinate: W19 R1
- Affected requirement or section: `Presentation Overlay`, `Canonical Structure`, `Persona Configuration`, `Rendering Surfaces`, `Harness Capability Records`, `Validation`, `Non-Requirements`, and `Acceptance Criteria`
- Previous contract: Configuration carried Playbook selection, execution, concurrency, packaging, and handoff hints and recognized Playbook plus old archive/artifact/library paths, metadata, and ids as canonical structures.
- Replacement contract: Config remains a presentation overlay over canonical resource URIs, operation ids, lifecycle stages/statuses, receipts, and accepted on-demand archive/artifact/persona-asset paths; legacy Playbook-oriented harness capability values do not activate behavior and no replacement schema is minted here; and Playbooks and Protocols define no metadata, configuration, operation, or package authority.
- Rationale: Project-owned configuration must not recreate the retired workflow product model or fork the accepted resource and lifecycle contracts.
- Source: [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

### 2026-09-09 — W19 R3

- Affected requirement or section: Optional Project-Owned Config; Declarative Identity and Settings; Rendering Surfaces
- Previous contract: Config was optional and mainly a presentation/Persona overlay. Stable project identity lived in the operational manifest.
- Replacement contract: Config carries portable declarative identity and desired settings. Applied installation facts and checkout bindings remain Store-only. At package acceptance on 2026-09-09, implementation had not started. The owner later accepted the delivered result recorded in the W19 R3 phase closeout.
- Rationale: Make Docs tool state needs one Store authority. Project knowledge remains local.
- Source: [Store-owned installation and migration state design](../designs/2026-09-09-store-owned-installation-and-migration-state.md) and [W19 R3 plan](../plans/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-overview.md).

### 2026-09-09 — W19 R4

- Date: 2026-09-09
- Coordinate: W19 R4
- Affected requirement or section: Persona Configuration; Effective Persona Discovery; Validation.
- Previous contract: Configured entries used agent, maintainer, or user primitives without a guaranteed merge of two built-ins or pre-assets discovery.
- Replacement contract: Defaults are fixed user and maintainer mappings. Custom entries extend them; safe display overrides inherit omitted fields. Store-free discovery and the docs router expose the same effective rules.
- Rationale: Make defaults discoverable with missing config, assets, CLI, or Store while preserving declarative ownership.
- Source: [Project Assets and Persona Discovery](../designs/2026-09-09-project-assets-and-persona-discovery.md), [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md). Delivery is tracked by the single-phase R4 backlog; runtime implementation has not started.

### 2026-09-14 — W19 R6 P2

- Affected requirement or section: `Harness Capability Records`
- Previous contract: project harness intent had a reader and validation rules, but the setup contract did not require the production flow to write the reviewed value.
- Replacement contract: project setup writes exact reviewed `harnessIntegrations` state through one preserving writer and proves its repeat and failure behavior.
- Rationale: a shareable project choice is not a product capability if only tests or manual edits can create it.
- Source: [corrected W19 R6 design](../designs/2026-09-12-unified-setup-and-harness-access.md) and [W19 R6 P2 plan](../plans/2026-09-12-w19-r6-unified-setup-and-harness-access/02-corrective-production-path-and-acceptance.md)

### 2026-09-28 — W18 R16

- Affected requirement or section: `R-CONFIG-PRD-AUTH-1` through `R-CONFIG-PRD-AUTH-3`
- Previous contract: Project config did not declare custom Markdown paths for PRD authority validation.
- Replacement contract: Project config may list exact custom working Markdown files. The validator uses that repository-owned list with its default source paths and gives the same result without Store access.
- Rationale: Custom working files need a positive source declaration. Copied frontmatter and optional Store records cannot identify the working copy.
- Source: [PRD Authority Source Scope](../designs/2026-09-26-prd-authority-source-scope.md)

### 2026-10-31 — W22 R1

- Date: 2026-10-31.
- Coordinate: W22 R1.
- Affected requirement or section: `Declarative Identity and Settings`.
- Previous contract: config held portable project identity and desired settings, while the Store alone proved local checkout ownership. Preservation of comments and fields applied during reviewed config writes.
- Replacement contract: setup uses valid config identity before path-bound lookup. Outside comments/settings are not durable move identity. Path-only apply reads config without creating or rewriting it, and root/kit or separate-checkout actions retain their own explicit scopes.
- Rationale: make the existing project-knowledge boundary govern moved installs as well as normal setup.
- Source: [move plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/02-setup-path-move-flow.md) and [setup work phase](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/02-setup-path-move-flow.md).

### 2026-11-13 — W22 R2

- Date: 2026-11-13
- Coordinate: W22 R2
- Affected requirement or section: Declarative Identity and Settings; Resource Selection and Applied Ownership.
- Previous contract: Config owned desired settings, but adoption defaults and absent resource choice were not defined.
- Replacement contract: Adoption reads valid saved methods and selections. A complete local resource set may become the reviewed selection for this checkout. If a legacy config has no resource selection, adoption keeps its bytes and records the applied selection in the Store. New installs save an explicit resource selection in config.
- Rationale: A cloned project should keep its declared choices without treating local bytes as prior Store ownership.
- Source: [Portable checkout adoption plan](../plans/2026-11-13-w22-r2-portable-checkout-adoption/02-prd-authority.md).

### 2026-11-21 — W29 R0 and W30 R0

- Affected requirement or section: `Work and Factory Settings` (R-CONFIG-WORK-1 to R-CONFIG-WORK-4).
- Previous contract: Config had no `work` or `factory` key, and the validator rejected unknown top-level keys.
- Replacement contract: Optional `work` and `factory` blocks hold portable work store and workflow intent. They hold no machine state, grants, or secrets, and use the preserving config writer.
- Rationale: Teammates and other machines need the same work and workflow intent, while machine bindings and permissions stay local.
- Source: [W29 R0 plan](../plans/2026-11-21-w29-r0-work-store/00-overview.md) and [W30 R0 plan](../plans/2026-11-21-w30-r0-factory/00-overview.md).

### 2026-11-22 — W29 R0 P1

- Affected requirement or section: R-CONFIG-STATE-9.
- Previous contract: `projectId` was the only project identity in config.
- Replacement contract: config may also hold a short `projectName` under PRD 38 R-ID-8.
- Rationale: project resource URIs need a readable name for the project.
- Source: [PRD 52](52-work-store-and-work-queue.md) and [W29 R0 P1 work](../work/2026-11-21-w29-r0-work-store/01-record-model-and-rule-catalog.md).

### 2026-11-23 — W29 R0 P4

- Affected requirement or section: R-CONFIG-WORK-1.
- Previous contract: the `work` block held `projection` and `tracker`, and the config validator did not accept a `work` key yet.
- Replacement contract: the `work` block also holds `syncHold`, a list of work folders or files under `docs/work/` or `.make-docs/archive/work/` that a person holds, so sync never writes or removes them. The config validator accepts the `work` block and checks it against the work block contract.
- Rationale: the owner chose on 2026-11-23 that the sync hold list lives in project config as paths that a person sets (W29 R0 P4 T19).
- Source: [W29 R0 P4 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-work-queue-operations)

### 2026-11-23 — W29 R0 P5

- Affected requirement or section: R-CONFIG-WORK-3.
- Previous contract: the `work` block refused any key it did not accept with the same message, and the field map accepted any value in the field name form.
- Replacement contract: validation names each state or secret key in the `work` block with its own words (`work-block-state-field`), and refuses a field map value that looks like a key or a token.
- Rationale: W29 R0 P5 T4. A person who pastes a digest or a token into the block learns why it does not belong there.
- Source: [W29 R0 P5 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p5-agent-twin-and-config)

### 2026-11-23 — W30 R0 Factory Owner Review

- Affected requirement or section: R-CONFIG-WORK-2.
- Previous contract: the `factory` block held each workflow's type, roles, capability needs, limits, optional steps, and added escalation events.
- Replacement contract: the block also holds the type version, each role's job, returns, and context kinds, the round limit, the gates, the integration owner role, and the human channel kind. These fields are the portable definition that the factory's resolved plan joins with the Store binding. The PRD 53 never-log list applies to the whole block. This is new behavior.
- Rationale: the owner approved the resolved workflow plan on 2026-11-23. The portable half of the plan must live in committed config.
- Source: [Factory design](../designs/2026-11-21-factory.md) and [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-55.

### 2026-12-08 — W36 R0

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: `Work and Factory Settings` (R-CONFIG-WORK-3 and new R-CONFIG-WORK-5); new `Interaction Settings` (R-CONFIG-INTERACTION-1); `Validation`.
- Previous contract: R-CONFIG-WORK-3 refused every digest in the `work` and `factory` blocks with no exception. Otherwise not specified. A workflow could name only a type file, config held no question style or stop categories, and the Validation section did not say how an absent `resourceProjection` differs from `[]`.
- Replacement contract: A workflow can pin a pattern revision, and the pin's manifest digest is the one digest that the `factory` block accepts; every other R-CONFIG-WORK-3 refusal stays; an optional `interaction` block holds a project's question style and stop categories with no mode key; an absent `resourceProjection` states no desired selection, while a present one, also `[]`, wins over the ledger.
- Rationale: The accepted MD-3, MD-8, and MD-7 designs. The key name `interaction` is confirmed here, as the plan asked. These are target requirements.
- Source: [Portable Factory Patterns design](../designs/2026-12-08-portable-factory-patterns-and-model-routing.md#using-a-pattern), [Check-In and Decision-Log Modes design](../designs/2026-12-08-check-in-and-decision-log-modes.md#project-configuration), [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md), and the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#prd-change-obligations).

### 2026-12-08 — W36 R0 Checkout Path Claim Release and Machine Store Scope

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: R-CONFIG-STATE-3 (one sentence added).
- Previous contract: R-CONFIG-STATE-3 said a clone may share project identity and desired settings, and that only the Store's verified checkout binding proves local installation ownership. It did not say that the same remote is not shared identity.
- Replacement contract: Different declared `projectId` values are two projects, even with the same repository remote.
- Rationale: The owner-requested MD-10 amendment of W36 R0. These are target requirements; nothing here is claimed as implemented.
- Source: [Checkout Path Claim Release and Machine Store Scope design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

## Source Anchors

- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md)
- [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
- [../designs/2026-06-20-configuration-and-convention-overlay.md](../designs/2026-06-20-configuration-and-convention-overlay.md)
- [../plans/2026-06-23-w16-r2-configuration-convention-overlay/00-overview.md](../plans/2026-06-23-w16-r2-configuration-convention-overlay/00-overview.md)
- [../work/2026-06-23-w16-r2-configuration-convention-overlay/00-index.md](../work/2026-06-23-w16-r2-configuration-convention-overlay/00-index.md)
- [../designs/2026-06-20-no-scripts-migration-and-skill-refactor.md](../designs/2026-06-20-no-scripts-migration-and-skill-refactor.md)
- [../plans/2026-06-23-w16-r3-no-scripts-migration-skill-refactor/00-overview.md](../plans/2026-06-23-w16-r3-no-scripts-migration-skill-refactor/00-overview.md)
- [../designs/2026-06-20-skill-purpose-registry-and-alternate-skills-manifest.md](../designs/2026-06-20-skill-purpose-registry-and-alternate-skills-manifest.md)
- [../plans/2026-06-23-w17-r1-skill-purpose-registry-alternate-skills-manifest/00-overview.md](../plans/2026-06-23-w17-r1-skill-purpose-registry-alternate-skills-manifest/00-overview.md)
- [25 TypeScript Runtime CLI MCP Operation Boundaries](25-typescript-runtime-cli-mcp-operation-boundaries.md)
- [08 Skills Catalog and Distribution](08-skills-catalog-and-distribution.md)
- [28 Shared Agentics Installation Harness Redirection](28-shared-agentics-installation-and-harness-exposure.md)
- [30 Harness Plugin Substrate Workflow Bundles](30-plugin-substrate-and-workflow-bundles.md)
- [14 Lifecycle Workflow and Coverage Passes](14-lifecycle-workflow-and-coverage-passes.md)
- [21 Tool Directory System Custom Resource Tiers](21-project-tool-directory-and-resource-tiers.md)
- [22 Project Documentation Asset Model](22-project-documentation-asset-model.md)
- [47 Persona Model](47-persona-model.md)
- [23 Generated Metadata Lifecycle Handoffs](23-generated-document-metadata-and-lifecycle-handoffs.md)
- [../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md](../designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md)
- [../plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md](../plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md)
- [../designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md](../designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md)
- [../plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md](../plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md)
- [../designs/2026-06-20-coverage-pass-extensions-and-adversarial-review.md](../designs/2026-06-20-coverage-pass-extensions-and-adversarial-review.md)
- [../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/00-overview.md](../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/00-overview.md)
- `packages/cli/src/cli.ts`
- `packages/cli/src/profile.ts`
- `packages/cli/src/types.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/install.ts`
- `packages/cli/src/catalog.ts`
- `packages/cli/src/rules.ts`
- `packages/cli/src/wizard.ts`
- `packages/cli/src/skills-ui.ts`
