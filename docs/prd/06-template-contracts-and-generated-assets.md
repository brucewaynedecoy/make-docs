# 06 Template Contracts and Generated Assets

## Purpose

This subsystem owns the shipped documentation template, the contract/prompt/reference/template resources under `packages/docs/template/.make-docs/`, the exact configured bootstrap routers, the on-demand archive and assets-root routers under `packages/docs/template/`, and the static asset catalog that decides which template files become managed consumer artifacts. The canonical authoring tree is `packages/docs/template/`; `packages/cli/template/` is a packaged copy produced by `scripts/copy-template-to-cli.mjs`, and the installed package resource provider is the default runtime source.

The CLI no longer dynamically renders scaffold documents. What is in `packages/docs/template/` is what gets copied into the target project, with install selections controlling only which paths are included. Agent instruction files are the only special reconciliation case: every installed `AGENTS.md` and `CLAUDE.md` is still sourced from the template bytes, but the manifest hashes and updates operate on the make-docs managed block so user text outside the markers survives.

## Scope

- Covered here: the template tree under `packages/docs/template/`, static path selection in `packages/cli/src/rules.ts`, asset construction in `packages/cli/src/catalog.ts`, template resolution in `packages/cli/src/utils.ts`, managed-block hashing in `packages/cli/src/manifest.ts`, and planner reconciliation in `packages/cli/src/planner.ts`.
- The shipped surface is the consumer tree described in `README.md` and `packages/docs/README.md`: the installed provider exposes product-owned `contract`, `prompt`, `reference`, and `template` bodies; configured-harness routers are always installed at the project root, `docs/`, `.make-docs/`, `.make-docs/system/`, and all four typed system directories; the resolved effective profile and its dependencies control capability-local routers at `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/`; on-demand `docs/assets/` has configured-harness root routers and none below it; an explicitly selected projection may add resource bodies under `.make-docs/system/{contracts,prompts,references,templates}/`; Make Docs-managed archive/provenance records use on-demand `.make-docs/archive/**`; non-authoritative source and analysis inputs use on-demand `docs/assets/project/**`; persona-scoped reader assets and testing evidence use on-demand `docs/assets/<persona-slug>/**` and are routed from `docs/assets/`; and operational installation state stays in the external Store while approved conflict content copies can remain under `.make-docs/conflicts/<run-id>/`.
- Not covered here: skill payload packaging under `packages/cli/src/skill-catalog.ts`, lifecycle backup/uninstall semantics, or the authored contents of PRDs, plans, and work backlogs that consume these contracts.

## Component and Capability Map

- The Human Experience Contract and Human Experience Reference are peer system resources that carry the canonical standard and its application guidance. See [PRD 49](49-human-experience-standard-and-intent.md).

- Contracts, prompts, references, and templates are peer system-resource types. Each resource has stable identity `make-docs://system/<type>/<posix-relative-path>` independent of its installed-provider or optional local-projection origin.
- Maintainer-facing shipped resources that define this four-type authority use plain words where possible. Each necessary special term is explained at first use. A term is also defined in [PRD 04](./04-glossary.md) only when it is stable product vocabulary.
- Configured project-root, documentation-root, documentation-capability, `.make-docs/`, `.make-docs/system/`, typed-system-directory, and on-demand archive/assets-root `AGENTS.md` or `CLAUDE.md` routers are template-sourced managed-block files for supported harnesses. `docs/assets/` is on demand and its routers are root-only for the configured harnesses. Routers at `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/` are capability-local and exist only for document types enabled by the resolved effective profile and its dependencies. [15-agent-instruction-ownership-and-managed-blocks.md](./15-agent-instruction-ownership-and-managed-blocks.md) owns their block-scoped behavior.
- The product has no dynamic scaffold renderer or `buildable` asset concept. Rebuilders must not introduce generated router, reference, or template content unless a future PRD explicitly changes the product contract.
- Shipped work-backlog guidance is authored template-first, projected into the package, then dogfooded at the repository root; root `docs/` copies and installed skill projections do not replace `packages/docs/template/` as the source for template-owned work guidance.
- Machine-served installed resource bodies are the default. Local resource-body materialization under the always-local `.make-docs/system/**` router skeleton is optional, selection-scoped, and provenance-aware. Mutable authored docs, overlays, local config, skills, and plugins are not provider-resolved system resources, per [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md).
- [22-project-documentation-asset-model.md](./22-project-documentation-asset-model.md) owns the canonical project documentation asset destinations and on-demand directory contract. Shipped routers describe `.make-docs/archive/`, `docs/assets/project/`, and `docs/assets/<persona-slug>/` without requiring empty placeholder trees. `.make-docs/archive/` and `docs/assets/` receive configured-harness root routers only when created. Persona subdirectories receive no managed routers. [47-persona-model.md](./47-persona-model.md) owns the machine-readable audience target for persona-scoped reader assets and testing evidence. Template-owned routers follow upstream authoring -> package projection -> root dogfood order.
- Generated templates must carry common `title`, `kind`, and `status` frontmatter plus conditional `follow_on`, `source`, `lifecycle`, `coordinate`, and `persona` metadata when required by [23-generated-document-metadata-and-lifecycle-handoffs.md](./23-generated-document-metadata-and-lifecycle-handoffs.md).
- Any default config template starts in the template source, and generated prose may use configured labels only while preserving canonical metadata and required body contracts under [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md).
- Playbooks and Protocols are not current product resources or generated-asset kinds and must not be introduced by the template, catalog, provider, projection, or dogfood copy.

### Invariant Managed Asset Contract

- Every shipped contract, prompt, reference, and template is an invariant provider resource whenever its owning capability surface is installed. The provider inventory remains complete even when no local resource bodies are selected.
- Static asset rules and the catalog must include every resource belonging to the effective capability surface on install, sync, and reconfigure. Optional resource-body selection may choose none, a resource type, or the full system set; it never removes a router. Divergent local projected content enters the explicit managed-file conflict flow owned by PRD 05 instead of changing provider availability.
- No template, rule, catalog, renderer, or manifest schema may reintroduce `prompts`, `templatesMode`, or `referencesMode` as current selection fields.

### Template Ownership and Mutation Order

Human Experience resources and every changed design, plan, PRD, work, coverage, and UAT resource follow the same upstream-first order, package projection, affected dogfood reseed, and installed-package proof.

- Template-owned files include the unconditional project-root, `docs/`, `.make-docs/`, `.make-docs/system/`, and typed-system-directory instruction routers; profile-controlled capability-local `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/` routers; on-demand archive/assets-root instruction routers; shipped workflow references; shipped templates; shipped prompt starters; starter documentation structure; and static helper files recorded by the installer as managed assets.
- Project-owned files include generated designs, plans, PRDs, work backlogs, persona-scoped reader assets, history records, artifact review content, overlays, and local config. Repo-root location does not convert them into template-owned assets.
- On-demand `.make-docs/archive/`, `docs/assets/project/`, and `docs/assets/<persona-slug>/` paths are directory-contract surfaces. Archive and assets-root routers may be template-owned. Persona subdirectories have no managed routers and use the root-only `docs/assets/` router. Local records remain project-owned or explicitly managed according to the owning contract. Operational state stays in the external Store; local archive/provenance records are never reseeded through `docs/`.
- Shipped asset mutation order is: edit `packages/docs/template/`; update rules, catalog, validation, and manifest expectations when the managed set changes; refresh `packages/cli/template/` through copy/prepack; reseed only affected template-owned dogfood files; then validate the root dogfood and representative packed-package install before claiming the asset is shipped.
- Conformance-lab assets, generated run evidence, and other maintainer-only material do not enter the shipped template, dogfood reseed, or bundled template unless a later current PRD explicitly promotes a subset.
- Performance Evidence Governance adds exactly four peer system resources: the `performance-evidence-governance.md` contract, `performance-coverage.prompt.md` prompt, `performance-evidence.md` reference, and `performance-evidence-profile.md` template. They are authored in the matching `packages/docs/template/.make-docs/system/{contracts,prompts,references,templates}/` family, copied into `packages/cli/template/` only through copy/prepack, and dogfooded only when the corresponding resource or router is selected.
- Performance-facing instruction routers remain thin: they point to the governing contract and expose the coverage prompt or profile template only when a performance candidate exists. Routers, lifecycle templates, and this delivery PRD do not duplicate the substantive applicability, profile, evidence, outcome, budget, expiry, or escalation policy owned by [PRD 48](./48-performance-evidence-governance.md).

- The physical source of truth is `packages/docs/template/`. Root instructions live at `packages/docs/template/AGENTS.md` and `packages/docs/template/CLAUDE.md`; docs routers and managed project-asset routers live under `packages/docs/template/docs/**`; authoritative contracts, prompts, references, and templates live in their upstream template resource families and are indexed into the installed provider with stable resource URIs.
- Install profile resolution starts in `packages/cli/src/profile.ts`, where `prd` depends on `plans` and `work` depends on both `plans` and `prd`. `defaultSelections()` enables documentation capabilities and harnesses but disables skills by default.
- Rule-based path selection happens in `packages/cli/src/rules.ts`. Prompt starters, reference files, templates, and capability routers are selected by path. These rules never rewrite file content.
- Harness and directory router expansion happens in `packages/cli/src/types.ts` and `packages/cli/src/catalog.ts`. Enabled harnesses become active instruction kinds (`AGENTS.md`, `CLAUDE.md`). Each supported instruction kind receives the unconditional foundation at the project root, `docs/`, `.make-docs/`, `.make-docs/system/`, and all four typed system directories. The resolved effective profile and its dependencies add only the matching `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/` routers. An all-four effective profile has 12 unconditional or capability surfaces per harness, so two supported harnesses produce 24 router files before on-demand surfaces. First-created archive or assets-root surfaces receive on-demand routers. Persona subdirectories do not receive routers. Unsupported router shapes are reported rather than invented.
- Asset materialization happens in `packages/cli/src/catalog.ts`. `buildAsset()` reads template bytes through `readPackageFile()`, marks scaffold assets as `scoped-static`, assigns a `file:<path>` source id, and returns sorted `ResolvedAsset[]` entries.
- Validation is built into the subsystem. `packages/cli/tests/consistency.test.ts` asserts that desired scaffold assets match packaged template bytes, that every template file is covered by the static asset pipeline, and that every template `AGENTS.md` / `CLAUDE.md` has a valid managed block.

## Contracts and Data

The Human Experience Contract uses stable URI `make-docs://system/contract/human-experience-contract.md`. The Human Experience Reference uses stable URI `make-docs://system/reference/human-experience.md`. Both use the existing stable URI and optional projection model. They do not create a new resource type or a mandatory project projection.

- Project-root, `docs/`, `.make-docs/`, `.make-docs/system/`, and typed-system-directory instruction routers remain unconditional bootstrap surfaces. `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/` routers are capability-local and follow the resolved effective profile and its dependencies. The installed provider supplies resource bodies without local snapshots, and any selected body projection must retain trustworthy provenance rather than silently replacing package bytes; [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md) owns the detailed contract.
- Repo-root authored docs are not product-owned merely because they live under `docs/`; existing dogfood/template installs use reviewed migration dispositions rather than path-only ownership assumptions under [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md).
- Shipped template-owned assets are authored in `packages/docs/template/` first, copied into `packages/cli/template/` only through the package preparation path, and then dogfooded into repository-root `.make-docs/` or `docs/` under review.
- Product-owned contracts, prompts, references, and templates are package-provider resources. Only explicitly selected local resource bodies belong beside the always-local routers under `.make-docs/system/{contracts,prompts,references,templates}/`; deterministic runtime helpers remain package code rather than a fifth content-resource type. Project documentation and managed archival surfaces use the on-demand destinations divided by [21-project-tool-directory-and-resource-tiers.md](./21-project-tool-directory-and-resource-tiers.md).
- The Performance Evidence Governance resource set uses the stable peer URIs `make-docs://system/contract/performance-evidence-governance.md`, `make-docs://system/prompt/performance-coverage.prompt.md`, `make-docs://system/reference/performance-evidence.md`, and `make-docs://system/template/performance-evidence-profile.md`. The installed provider remains the default source; an explicitly selected project-local projection may materialize the same bytes under the matching `.make-docs/system/{contracts,prompts,references,templates}/` path, but project-authored profiles, results, work, and evidence never become shipped defaults.
- The governing contract and [PRD 48](./48-performance-evidence-governance.md) own substantive performance policy. Templates and prompts progressively disclose only qualification, canonical-profile linkage, finite budget and stop references, and outcome/evidence handoff fields; they must not prefill targets, universal counts, or statistical recipes.
- The [managed project asset model](./22-project-documentation-asset-model.md) assigns Make Docs-managed archive/provenance records to `.make-docs/archive/**`, non-authoritative inputs to `docs/assets/project/**`, and persona-scoped reader assets and testing evidence to `docs/assets/<persona-slug>/**`; old archive, artifact, library, and workflow-shaped paths are migration inputs, and system resources remain governed by PRD 21.
- Template changes preserve YAML as the canonical machine-readable layer while keeping required body sections for readers under [23-generated-document-metadata-and-lifecycle-handoffs.md](./23-generated-document-metadata-and-lifecycle-handoffs.md).
- Template selection and package copy remain canonical path operations; config may affect display labels in generated text but must not generate alternate schemas, filenames, or frontmatter keys, per [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md).
- Static template validation must fail or report drift when a resource lacks a valid type/path identity, maps to a URI outside `make-docs://system/<type>/<posix-relative-path>`, or differs between the upstream template, packaged provider inventory, and declared projection bytes.

- Template content is authoritative. If a scaffold document needs different text, edit `packages/docs/template/` first, re-seed `packages/cli/template/`, and then dogfood the same template-owned file into repo-root `docs/` when appropriate.
- Install selections are path selection only. Capabilities and harnesses may include or exclude template files, but they must not generate alternate file bodies.
- `ResolvedAsset` carries `relativePath`, `assetClass`, `sourceId`, and final `content`. Scaffold assets use static template content and `file:<path>` provenance.
- All installed instruction-router files are managed-block files. Manifest hashing for any `AGENTS.md` or `CLAUDE.md` path records the block body; updates replace only the block; user text outside markers is preserved.
- Stale instruction-router files are removable only when the managed block still matches the manifest and no user content exists outside the block, or when a legacy full-file hash proves the file is clean. Locally modified legacy routers remain conflicts.
- Non-instruction managed files keep whole-file hash ownership and whole-file overwrite/skip behavior.

## Integrations

- [PRD 49](49-human-experience-standard-and-intent.md) owns Human Experience semantics. This PRD owns the upstream resources, package projection, affected dogfood reseed, and installed parity.

- Packaging integration is deliberate and two-stage. `packages/docs/README.md` describes `packages/docs/template/` as the shippable docs package, `scripts/copy-template-to-cli.mjs` copies that tree into `packages/cli/template`, and `packages/cli/package.json` includes the bundled `template/` directory in published CLI artifacts.
- Consumer-install integration uses the same static asset catalog for first install, sync, and reconfigure. The planner decides create, update, noop, removal, and conflict behavior; it does not ask the catalog to synthesize alternate content.
- Dogfood integration is manual by design. Repository-root `.make-docs/` and `docs/` are downstream dogfood instances of the template, but `packages/docs/template/` remains the source of truth for template-owned files.
- Validation integration spans code and docs: static template parity, instruction-router blocks, smoke-pack packaging, and router-pair checks all need to pass when template-owned files change.
- Performance governance integrates through [PRD 48](./48-performance-evidence-governance.md) and the accepted W19 R2 design and plan: this subsystem ships and projects the four resources and thin routers, while PRD 48 remains the single current owner of their substantive product semantics.

## Rebuild Notes

- Preserve the static-template contract. A rebuild should keep `packages/docs/template/` as the single content source and keep `packages/cli/template/` as the packaged copy.
- Do not reintroduce dynamic scaffold rendering, `renderBuildableAsset()`, `isBuildablePath()`, renderer-only helper constants, or `buildable` scaffold assets.
- Preserve path selection separately from content ownership. Capability and harness decisions choose paths; they do not mutate the bytes of selected scaffold files.
- Preserve managed-block semantics for every installed `AGENTS.md` / `CLAUDE.md` file, not just root instructions.
- When adding or renaming any template-owned asset, update `packages/docs/template/`, `packages/cli/src/rules.ts`, `packages/cli/src/catalog.ts` only if path selection changes, the consistency tests, the packaging sync path, and the manual re-seed guidance in `packages/docs/README.md`.
- Historical design and plan docs may still describe generated routers or hidden namespaces. Treat this PRD as product authority and current code plus `packages/docs/template/**` as implementation evidence; reconcile any drift through authoritative PRD maintenance rather than allowing implementation to override the contract.

## Reference

The Human Experience Reference is a peer system reference. It explains the canonical standard, principles, impact choices, evidence modes, examples, and common errors without creating a second normative source.

- The authoritative system-resource files for this subsystem live under `packages/docs/template/`; the package provider exposes peer contract, prompt, reference, and template inventories, while configured-harness routers and explicitly selected resource-body projections are installed through the planner/apply pipeline.
- Static asset selection and materialization are governed by `packages/cli/src/rules.ts`, `packages/cli/src/catalog.ts`, `packages/cli/src/utils.ts`, and the manifest persistence layer in `packages/cli/src/manifest.ts`.
- The packaged delivery boundary remains `packages/docs/template/` during authoring and `packages/cli/template/` after `scripts/copy-template-to-cli.mjs` prepares the CLI tarball.

## Deferred-Obligation and UAT Asset Boundaries

Naive end-user UAT keeps one durable workflow contract delivered through peer system resources and, where selected, a thin first-party Skill adapter that delegates deterministic work to typed CLI operations. The peer system resources are authored in the upstream template authority at `packages/docs/template/`; the optional Skill adapter is authored in `packages/skills/naive-uat/` under PRD 08; installed-provider copies, optional resource bodies under the always-local `.make-docs/system/**` router skeleton, and repository dogfood copies remain downstream, and no Playbook- or Protocol-shaped wrapper survives. Any future deferred-obligation-specific system resources follow the same upstream and projection boundary only after their owning authority accepts them.

The authority and state boundaries are owned by [R-OBL-AUTH](45-deferred-obligation-governance.md#r-obl-auth-authority-chain-and-backlinks), [R-OBL-STATE](45-deferred-obligation-governance.md#r-obl-state-repository-and-project-state-boundary), and [R-NUAT-FUTURE](46-naive-end-user-acceptance-testing.md#r-nuat-future-documentation-first-and-future-automation). Any future deterministic CLI or validator is explicitly later work and must consume those documentation contracts rather than redefining them.

## Template Source Authority

The Human Experience Contract and Reference are authored under `packages/docs/template/.make-docs/`. Package, install, upgrade, reconfigure, manifest, and dogfood behavior must preserve existing ownership and conflict rules. Installed-product evidence must prove that packaged resources, generated artifacts, and agent discovery match upstream authority.

`packages/docs/template/` is the upstream authoring authority for shipped Make Docs system resources and default assets. Generated package copies and the repository dogfood instance are downstream projections and must not become competing sources of truth.

## Proportionate Testing Resource Authority

The upstream template must ship one common testing contract and reference, body-record guidance, lifecycle and prompt routing, and concise managed-router discovery for [PRD 50](50-proportionate-testing-and-human-centered-validation.md).

The resource set must:

- expose exactly four core testing types without activating all four by default;
- carry current-decision, maturity, scope, executor, gate, effort, stop, evidence, and rerun semantics;
- preserve PRD 48 as the detailed Performance Testing owner;
- preserve PRD 46 as the detailed Unassisted Goal Testing owner;
- preserve PRD 49 as the built-result Human Experience owner and review lens;
- support short non-gate Guided Progress Review instructions;
- keep testing decisions in document bodies for the first release; and
- require neither a Skill nor a new runtime command.

Author these resources first under `packages/docs/template/`. Then use the reviewed dogfood and installed-package paths. Routers must point to authority instead of copying it.

### Asset Layout Delivery Proof

R-ASSET-TEMPLATE-1 (MUST): ship concise discovery of `user`, `maintainer`, the shared `docs/assets/project/` path, and `.make-docs/config.yaml` in always-present documentation routing. Project asset routers are on demand and root-only. Do not include empty project, Persona, testing, Library, Playbook, archive, or artifact child scaffolds under `docs/assets/`.

R-ASSET-TEMPLATE-2 (MUST): static router variants or selection must expose exactly the reviewed configured-harness filenames through PRD 15. Keep template bytes authoritative; do not add a dynamic scaffold renderer. Test source, generated package, unpacked tarball, fresh install, upgrade, repeat, and dogfood inventories, including empty directories. Remove obsolete directory construction as well as obsolete files. Current required typed system-router directories remain valid.

## First-Party Skill Source Boundary

R-SKILL-SOURCE-1 (MUST): first-party Skill authoring belongs under `packages/skills/<name>/` and follows [PRD 08](08-skills-catalog-and-distribution.md). The docs template remains the source for system contracts, references, prompts, templates, and instruction routers. It must not retain a competing `naive-uat` Skill author tree under `.make-docs/agentics/skills/`. The CLI build reads registry-declared files directly from `packages/skills/<name>/` and embeds their bytes in generated CLI build output. Packaging consumes that compiled output. No separate replicated Skill source or payload tree may exist under `packages/cli` or `packages/docs`, including ignored, temporary, or generated mirrors; do not create `packages/cli/skills/`. The compiled artifact containing embedded bytes and genuine project/global CLI-installed copies remain allowed.

R-SKILL-SOURCE-2 (MUST): the complete registry-declared UAT Skill payload must be present in its canonical Skill source and embedded CLI artifact before obsolete template source files and their empty parents are retired. Source promotion itself does not delete installed content. The retired private UAT payload is moved only through the reviewed standard-location upgrade, with bytes and ownership preserved. Installed ownership and changes follow [PRD 28](28-shared-agentics-installation-and-harness-exposure.md).

R-SKILL-SOURCE-3 (MUST): system workflow resources retain their stable identities and authority. Moving a Skill's authoring source must not duplicate UAT policy in the Skill, make it required, or change the shared CLI operations under [PRD 46](46-naive-end-user-acceptance-testing.md).

## Resource Projection Ownership

- R-PROJECTION-1 (MUST): the repository owns desired resource selection and all selected local resource bytes. The installed package owns immutable provider bytes and the provider catalog. The Store owns only the minimum last-applied ownership record needed to verify, refresh, remove, and recover a managed local projection.
- R-PROJECTION-2 (MUST): each last-applied record names the stable resource URI, target path, applied content digest and algorithm, provider identity, provider version or immutable reference, apply time, and recovery reference. Device, inode, size, and file time may guard one read or mutation window, but they do not prove durable ownership.
- R-PROJECTION-3 (MUST): resource list and read use one deterministic resolver and remain Store-free. CLI, machine-readable output, MCP tools, and native MCP resources return the same URI, bytes, origin meaning, and typed errors.
- R-PROJECTION-4 (MUST): ensure changes one named resource only and cannot broaden saved selection. Refresh cannot overwrite a local edit without a specific reviewed replacement or adoption action. Removal deletes a path only when its current bytes still match the last-applied owned digest. Changed content is preserved and reported.
- R-PROJECTION-5 (MUST): a clone or worktree receives repository content and desired selection but never inherits another checkout's applied Store ownership. Store absence stops only Store-backed ensure, refresh, removal, or recovery. It does not stop list, read, or independent repository work.
- R-PROJECTION-7 (MUST): explicit adoption of a separate checkout compares each selected local resource with verified shipped provider bytes. An exact match may gain a new local managed projection record. A differing body stays project-owned under the reviewed keep policy. Export-and-replace needs a separate reviewed resolution and cannot claim that the old body was managed. Adoption records new checkout ownership only; it cannot copy another checkout's applied digest or receipt.
- R-PROJECTION-6 (MUST): resolution order is explicit project override, then verified selected local projection, then verified installed provider. A source cannot silently replace a higher-priority source or turn a Store receipt into project-content authority.

## Work Store and Factory Resource Set

- R-WORK-RESOURCE-1 (MUST): the work store agent twin uses stable URI `make-docs://system/reference/work-store.md`. It states the readiness, claim, report, close, sync, conflict, and checkpoint rules of [PRD 52](52-work-store-and-work-queue.md) for an agent that edits `docs/work/` files without the CLI, and the tracker connection contract. Its `Checkpoint` section says when to run `make-docs project checkpoint`, what it does in order, its two kinds of run, what "nothing is due" means, and what an agent does by hand when the CLI is missing. It names itself as the agent form of the matching CLI operations.
- R-WORK-RESOURCE-2 (MUST): the factory rules use stable URI `make-docs://system/contract/factory-contract.md`. The three shipped workflow types use `make-docs://system/reference/factory/workflows/build-then-review.md`, `make-docs://system/reference/factory/workflows/lead-and-specialists.md`, and `make-docs://system/reference/factory/workflows/staged-backlog.md`. [PRD 53](53-factory-setup-and-orchestration.md) owns their meaning.
- R-WORK-RESOURCE-3 (MUST): these resources use the existing contract and reference types, the installed provider, and the optional projection model. They add no resource type, no mandatory projection, and no Playbook- or Protocol-shaped surface. They are authored in `packages/docs/template/` first, then projected into the package and this repository's dogfood instance in that order.
- R-WORK-RESOURCE-4 (MUST): examples in the factory resources describe tools only by capability. They name no app, harness, provider, or multiplexer as a default or requirement.
- R-WORK-RESOURCE-5 (MUST): the work index and work phase templates stay stable enough for the work store parser and writer to round-trip current files byte for byte. A template change that alters parsed structure needs a matching parser and writer change and round-trip proof in the same change set.

## Task ID Form and Project Doctor Resource

- R-TASK-RESOURCE-1 (MUST): the work phase template, the output contract, the execution workflow, the wave model, and the docs and work routers write task IDs as `T` and a number, under [PRD 14](14-lifecycle-workflow-and-coverage-passes.md) R-COORD-22. No shipped template-owned file shows a lower-case task ID.
- R-TASK-RESOURCE-2 (MUST): the project doctor agent twin uses stable URI `make-docs://system/reference/project-doctor.md`. It explains each doctor check of [PRD 39](39-cli-command-model-and-operation-registry.md) R-DOCTOR for an agent without the CLI. It uses the existing reference type, the installed provider, and the optional projection model, and it is authored in `packages/docs/template/` first.
- R-WORK-RESOURCE-1 (MUST): the work store agent twin uses stable URI `make-docs://system/reference/work-store.md` under [PRD 52](52-work-store-and-work-queue.md) R-WORK-STORE-6 and R-WORK-QUEUE-11. It uses the existing reference type, the installed provider, and the optional projection model, in the `workflow` and `backlog` resource profiles. It is authored in `packages/docs/template/` first, and the bundled and dogfood copies have the same bytes.

## Setup, Upgrade, Evidence, Factory, and Decision Twin Resources

These requirements name the shipped text that carries the agentic twin of the setup, upgrade, evidence, factory, and decision capabilities. They are target requirements: no shipped template, reference, router, or Skill text changes until the implementation phases that own it, and each change is authored upstream first.

- R-TWIN-RESOURCE-1 (MUST): the shipped text that tells an agent how to handle harness access without the CLI carries the native entry rule of [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-CODEX-ENTRY-7. The implementation phase finds the owning shipped text and names it in its evidence.
- R-TWIN-RESOURCE-2 (MUST): the shipped router and reference text that tells an agent what to do when managed instructions look out of date carries the rule of [PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-12 and [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md) R-ROUTER-KEEP-4, within the existing short-router budget.
- R-TWIN-RESOURCE-3 (MUST): two new references carry the decision authority and operating mode rules of [PRD 54](54-decision-authority-and-operating-modes.md) R-DECISION-18, with the proposed stable URIs `make-docs://system/reference/decision-authority.md` and `make-docs://system/reference/operating-modes.md`. They use the existing reference type, the installed provider, and the optional projection model, and add no resource type. `make-docs://system/reference/human-experience.md` points to the question style. No router line points to the operating modes reference by default; a router line is added only by a reviewed decision under the rule that routers do not infer unavailable policy.
- R-TWIN-RESOURCE-4 (MUST): the factory contract `make-docs://system/contract/factory-contract.md` holds the sections Saved Workflows, Saved Records, Workflow Plan, Capability Catalog, Assignments, Correction Rounds, Limits, Grants, and Escalation, to carry [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-76 to R-FACTORY-87; its floor event list does not change. Its text for people uses the plain words of [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90. The three shipped workflow type files keep their bytes under the same requirement. The first-party `factory-setup`, `factory`, and `preflight` Skill references that state the same rules change with it under [PRD 08](08-skills-catalog-and-distribution.md) delivery. Examples describe tools by capability only.
- R-TWIN-RESOURCE-5 (MUST): `make-docs://system/reference/work-store.md` states that work evidence is append-only, that a retry passes the same event or checkpoint ID, and the CLI-free rule of [PRD 52](52-work-store-and-work-queue.md) R-WORK-EVIDENCE-10, with R-WORK-RESOURCE-1 otherwise unchanged.
- R-TWIN-RESOURCE-6 (MUST): each resource of R-TWIN-RESOURCE-1 to R-TWIN-RESOURCE-5 is authored in `packages/docs/template/` or `packages/skills/` first, then projected into the package and this repository's dogfood instance, with the parity checks of R-WORK-RESOURCE-3. A change to a rule's deterministic side triggers review of its resource, and the reverse.

## Requirement History

### 2026-09-18 — W22 R0

- Affected requirement or section: `Invariant Managed Asset Contract`, `Template Ownership and Mutation Order`, and `Resource Projection Ownership`
- Previous contract: Projection selection, projected bytes, provider provenance, manifest state, and applied ownership could be read as one combined managed-asset authority.
- Replacement contract: The repository owns selected content and intent, the package owns provider bytes, and the Store owns only minimum last-applied ownership for safe local change.
- Rationale: The split keeps project behavior portable while preserving safe verify, refresh, remove, and recovery behavior.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-09 — W19 R5 Standard Skill Locations

- Prior requirement: a private Make Docs Skill installation layer.
- Replacement: standard scope/harness directories and reviewed legacy upgrade under [PRD 28](28-shared-agentics-installation-and-harness-exposure.md).
- Rationale: correct the coordinator's repeated installation-layer error; source, installed files and Store state remain distinct.
- Source: [R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md#standard-layout-correction).


### 2026-08-08 — Not assigned

- Affected requirement or section: `Consolidated capability ownership`
- Previous contract: Current requirements were also represented by standalone editorial PRDs 11, 19.
- Replacement contract: The applicable current requirements are inline in this authority and its linked product owners; the standalone editorial records are retired from the active set.
- Rationale: Active PRDs own product subjects and do not preserve editorial operations as product authority.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)


### 2026-08-08 — Not assigned

- Affected requirement or section: `Cross-cutting capability annotations`
- Previous contract: Later capability decisions were recorded as nested Change Notes that pointed to standalone editorial PRDs.
- Replacement contract: Current requirements remain inline in this owning PRD and related product authorities are linked by product subject.
- Rationale: The active PRD set must describe current product authority rather than the editorial operation that produced it.
- Source: [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)

### 2026-08-14 — W19 R1

- Date: 2026-08-14
- Coordinate: W19 R1
- Affected requirement or section: `Purpose`, `Scope`, `Component and Capability Map`, `Invariant Managed Asset Contract`, `Template Ownership and Mutation Order`, `Contracts and Data`, `Reference`, and `Deferred-Obligation and UAT Asset Boundaries`
- Previous contract: Shipped prompts, references, and templates were treated as mandatory local snapshot families alongside Playbook assets and archive/artifact/library directories beneath `docs/assets/**`, with no stable cross-surface resource identity or installed-provider-first contract.
- Replacement contract: Contracts, prompts, references, and templates are peer package-provider resources with stable `make-docs://system/<type>/<posix-relative-path>` identity; local projection and archive/artifact/persona-asset directories are optional and on demand at their accepted targets; Naive UAT uses upstream system resources and a thin optional Skill adapter; Playbooks and Protocols are absent; and `packages/docs/template/` remains upstream of the package and root dogfood projections.
- Rationale: Template and generated-asset authority must match the accepted v2 product boundary before implementation derives catalogs, manifests, or projection behavior.
- Source: [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)

### 2026-08-15 — W19 R1

- Date: 2026-08-15
- Coordinate: W19 R1
- Affected requirement or section: `Component and Capability Map`
- Previous contract: The four peer resource types had no plain-language rule for their maintainer-facing shipped resources.
- Replacement contract: Maintainer-facing shipped resources that define the four-type authority use plain words where possible, explain each necessary special term at first use, and add a term to PRD 04 only when it is stable product vocabulary.
- Rationale: Q-021 records the owner's bounded P1 decision. The wider repository sweep and coverage-pass policy remain open.
- Source: [Q-021 bounded P1 decision](./03-open-questions-and-risk-register.md#q-021-maintainer-facing-terminology-needs-a-plain-language-rule-and-glossary-backing)

### 2026-08-28 — W20 R0

- Affected requirement or section: `Component and Capability Map`, `Contracts and Data`, `Integrations`, and `Human Experience Resource Authority`.
- Previous contract: The template package delivered peer contracts, references, prompts, and templates, but it did not own Human Experience resources.
- Replacement contract: The template package now owns stable Human Experience Contract and Reference resources, optional projection, upstream-first delivery, dogfood parity, and installed-resource proof.
- Rationale: A product-wide standard must have one stable authority and must reach installed agents without policy copies or package drift.
- Source: [W20 R0 Human Experience Standard and Intent plan](../plans/2026-08-28-w20-r0-human-experience-standard-and-intent/00-overview.md)

### 2026-08-28 — W21 R0

- Affected requirement or section: component map, contracts and data, integrations, and testing resource authority.
- Previous contract: The template package delivered specialist naive-UAT and performance resources, but it did not own one common testing standard or Guided Progress Review resource path.
- Replacement contract: The upstream template must deliver the PRD 50 testing contract, reference, body-record guidance, prompts, templates, and thin router pointers while preserving specialized PRD 46, PRD 48, and PRD 49 resources.
- Rationale: Agents need one normal discovery path for proportionate testing without requiring a Skill or copying policy into routers.
- Source: [W21 R0 Proportionate Testing and Human-Centered Validation plan](../plans/2026-08-28-w21-r0-proportionate-testing-and-human-centered-validation/00-overview.md)

### 2026-09-02 — W19 R1 P4 Documentation Surface Recovery

- Affected requirement or section: `Scope`, `Requirements`, `Template Source Authority`, and `Rebuild Notes`
- Previous contract: Template authority did not separate the unconditional foundation from capability-local documentation routers and allowed managed routers below `docs/assets/`.
- Replacement contract: Template authority owns the unconditional foundation, profile-controlled capability-local routers, one root-only `docs/assets/` router, on-demand archive and artifact routers, and no Persona subtree routers.
- Rationale: D-030 found that the P4 authority and closeout omitted required documentation surfaces.
- Source: [D-030](./03-open-questions-and-risk-register.md#d-030-w19-r1-documentation-surface-router-topology-was-omitted)

### 2026-09-09 — W19 R4 Asset and Persona Recovery

- Affected requirement or section: `Asset Layout Delivery Proof` and current asset, bootstrap, migration, or storage statements in this owner.
- Previous contract: The template contract included an unconditional assets root, separate artifact routers, and stale local-manifest wording. Prior dated records retain their historical claims.
- Replacement contract: Shared material uses `docs/assets/project/`; audience assets use on-demand Persona children; archives remain `.make-docs/archive/`. Short routing exposes defaults and configured harness files without a CLI. Reviewed layout moves use the R3 Store service and verify content and links. Existing local-state prose is aligned with the completed R3 boundary.
- Rationale: Finish the missed consolidation requirement and remove active instructions that can restore legacy paths. This is the W19 R4 draft implementation target, not a runtime completion claim.
- Source: [asset and Persona design](../designs/2026-09-09-project-assets-and-persona-discovery.md); [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md).

### 2026-09-09 — W19 R5

- Affected requirement or section: `First-Party Skill Source Boundary; Deferred-Obligation and UAT Asset Boundaries`
- Previous contract: The optional UAT adapter was authored and bundled through the docs template, while other Skills had a separate source and delivery path.
- Replacement contract: The UAT adapter shares the canonical packages/skills authoring and bundled first-party delivery model; template-owned system resources remain separate.
- Rationale: One source owner prevents stale duplicate adapters without changing installed content roots.
- Source: [First-Party Skills and Managed Adoption design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md) and [W19 R5 plan](../plans/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-overview.md).

### 2026-11-13 — W22 R2

- Date: 2026-11-13
- Coordinate: W22 R2
- Affected requirement or section: Resource Projection Ownership.
- Previous contract: A clone inherited no local Store ownership, but a new checkout adoption rule for local resource bodies was not defined.
- Replacement contract: Adoption may manage exact shipped matches in the new checkout and keeps differing bodies project-owned unless export-and-replace is reviewed.
- Rationale: A portable projection must retain project bytes and gain only proved local ownership.
- Source: [Portable checkout adoption plan](../plans/2026-11-13-w22-r2-portable-checkout-adoption/02-prd-authority.md).

### 2026-11-21 — W29 R0 and W30 R0

- Affected requirement or section: `Work Store and Factory Resource Set`.
- Previous contract: No work store or factory resources existed. Work templates had no round-trip stability rule.
- Replacement contract: One work store reference, one factory contract, and three workflow type references use existing types and projection. Work templates stay round-trip stable for the work store parser.
- Rationale: The work store and the factory need shared rules for agents without the CLI.
- Source: [Work store design](../designs/2026-11-21-work-store.md) and [factory design](../designs/2026-11-21-factory.md).

### 2026-11-22 — W31 R0

- Affected requirement or section: new `Task ID Form and Project Doctor Resource`.
- Previous contract: shipped templates, contracts, references, and routers wrote task IDs with a lower-case `t`, and no doctor reference existed.
- Replacement contract: shipped files write `T`, and `make-docs://system/reference/project-doctor.md` is the doctor's agent twin.
- Rationale: one coordinate form everywhere, and one doctor path for projects without the CLI.
- Source: [Task ID case and project doctor design](../designs/2026-11-22-task-id-case-and-project-doctor.md) and [W31 R0 plan](../plans/2026-11-22-w31-r0-task-id-case-and-project-doctor/00-overview.md).

### 2026-11-23 — W29 R0 P5

- Affected requirement or section: new R-WORK-RESOURCE-1.
- Previous contract: PRD 52 named `make-docs://system/reference/work-store.md`, but no resource requirement owned it.
- Replacement contract: the work store agent twin is a shipped reference in the `workflow` and `backlog` profiles, authored upstream first.
- Rationale: W29 R0 P5 T1 and T5.
- Source: [W29 R0 P5 evidence](../work/2026-11-21-w29-r0-work-store/evidence.md#p5-agent-twin-and-config)

### 2026-11-27 — W35 R0 P1

- Affected requirement or section: R-WORK-RESOURCE-1.
- Previous contract: the work store agent twin stated the readiness, claim, report, close, sync, and conflict rules and the tracker connection contract. It had no checkpoint rules.
- Replacement contract: the agent twin also states the checkpoint rules of PRD 52 R-WORK-CHECKPOINT in a `Checkpoint` section, with the rule IDs `WORK-RULE-055` to `WORK-RULE-065`. This is new behavior.
- Rationale: the checkpoint has a CLI form, so it needs its written agent form under the same twin rule (PRD 52 R-WORK-STORE-6 and R-WORK-QUEUE-11).
- Source: [Agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md), [W35 R0 P1](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/01-checkpoint-command.md), and its [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p1-checkpoint-command).

### 2026-12-08 — W36 R0

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: new `Setup, Upgrade, Evidence, Factory, and Decision Twin Resources` (R-TWIN-RESOURCE-1 to R-TWIN-RESOURCE-6).
- Previous contract: Not specified. No shipped resource carried the MCP entry, upgrade, evidence history, pattern, correction subject, decision scope, or operating mode rules for an agent without the CLI.
- Replacement contract: Named shipped text carries each agentic twin, with two new references for decision authority and operating modes under proposed names, all authored upstream first.
- Rationale: The accepted designs require deterministic and agentic twins. These are target requirements; the shipped text changes only in its implementation phase.
- Source: The [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md#prd-change-obligations) and its phase files.

### 2026-12-14 — Factory Contract Section Names

- Date: 2026-12-14
- Coordinate: Not assigned
- Affected requirement or section: R-TWIN-RESOURCE-4.
- Previous contract: The requirement named the factory contract sections for patterns, saved records, and the resolved plan, and set no words for the contract text.
- Replacement contract: The requirement names the sections Saved Workflows, Saved Records, Workflow Plan, Capability Catalog, Assignments, Correction Rounds, Limits, Grants, and Escalation, says that the contract text uses the plain words of PRD 53 R-FACTORY-90, and says that the three shipped workflow type files keep their bytes. The rules of the contract did not change.
- Rationale: The owner approved the plain Factory words on 2026-12-14. The requirement must name the sections that the shipped contract has.
- Source: [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-90 and its history entry of the same date.

## Source Anchors

- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [Human Experience Standard and Intent design](../designs/2026-08-28-human-experience-standard-and-intent.md)
- [W20 R0 Human Experience Standard and Intent plan](../plans/2026-08-28-w20-r0-human-experience-standard-and-intent/00-overview.md)
- [Human Experience Standard and Intent](49-human-experience-standard-and-intent.md)

- [Accepted recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md)
- [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
- [Accepted Performance Testing Guardrails design](../designs/2026-08-12-performance-testing-guardrails.md)
- [W19 R2 Performance Evidence Governance plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md)
- [PRD 48 — Performance Evidence Governance](./48-performance-evidence-governance.md)
- `README.md`
- `packages/docs/README.md`
- `packages/docs/template/`
- `packages/cli/template/`
- `scripts/copy-template-to-cli.mjs`
- `packages/cli/package.json`
- `packages/cli/src/types.ts`
- `packages/cli/src/profile.ts`
- `packages/cli/src/rules.ts`
- `packages/cli/src/catalog.ts`
- `packages/cli/src/utils.ts`
- `packages/cli/src/planner.ts`
- `packages/cli/src/install.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/tests/consistency.test.ts`
- `packages/cli/tests/install.test.ts`
- `docs/prd/22-project-documentation-asset-model.md`
- `docs/prd/23-generated-document-metadata-and-lifecycle-handoffs.md`
- `docs/prd/24-project-configuration-and-convention-overlay.md`
