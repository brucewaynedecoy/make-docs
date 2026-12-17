# 03 Open Questions and Risk Register

## Purpose

This document centralizes confirmed drift, unresolved product-contract questions, resolved decisions, clean-room rebuild risks, and closeout findings across install/profile state, template assets, CLI command routing, skills distribution, dogfood operations, and release packaging. The current system is the combined behavior of `docs/prd/01-product-overview.md`, `docs/prd/02-architecture-overview.md`, `packages/cli/src/cli.ts:77-244`, `packages/cli/src/catalog.ts:64-85`, `packages/cli/src/skill-catalog.ts:33-138`, `packages/cli/src/utils.ts:33-55`, and `scripts/smoke-pack.mjs:60-246`, so drift in any one layer can mislead contributors or break packaged behavior.

The fixed-core overview layer now exists, but this living register still carries the unresolved cross-cutting gaps those overview docs intentionally call out, especially where current code, current READMEs, packaged artifacts, and future-facing workspace plans do not yet agree. Agents should update this file directly for newly discovered or resolved gaps instead of creating separate questions, decisions, risks, gaps, or architecture-decision files unless the user explicitly asks for a new convention.

This file also contains the canonical deferred-obligation register for accepted outcomes that cannot be completed at their current work coordinate. Deferred obligations are governed by [PRD 45](45-deferred-obligation-governance.md); ordinary open questions, options, and unaccepted bets remain in their existing sections and are not obligations.

The existing drift, question, decision, and risk sections use `Open`, `Confirming`, `Deferred`, and `Closed`; `Closed` requires an explicit recorded resolution. The deferred-obligation section uses its separate lifecycle from PRD 45: `Deferred`, `Active`, `Fulfilled`, `Cancelled`, and `Superseded`.

This register also tracks cross-cutting workflow, lifecycle, contract, and product-evolution decisions and risks that reach beyond the CLI, install, and packaging surface, including items not yet scoped to a specific wave.

Current asset and Persona repair is tracked by [D-032](#d-032-project-asset-consolidation-and-persona-discovery-remain-incomplete). Current operational state follows PRD 38 and closed D-031. Dated controls and earlier path choices in this register retain their historical meaning; they do not override the current owning PRD or restore a superseded destination.

## Deferred Obligations

This is the authoritative, append-only register for accepted-but-incomplete Make Docs outcomes. IDs use `O-###` and are never reused. Records may be corrected or enriched in place, but terminal records remain present for traceability.

Allowed statuses are `Deferred`, `Active`, `Fulfilled`, `Cancelled`, and `Superseded`. `Fulfilled`, `Cancelled`, and `Superseded` are terminal and require terminal evidence or rationale. A phase cannot be declared complete until every accepted incomplete outcome is either completed or represented here with an owner, activation trigger, target work coordinate, and exit criteria.

### O-001 Adversarial-Review Coverage Contract

| Field | Value |
|---|---|
| Capability or obligation | Add adversarial review as an explicit, reusable coverage-pass and execution-contract concern, independent of any one agent harness. |
| Source authority | [R-020](#r-020-w18-r3-adversarial-review-surface-exposure-predates-the-new-playbook-cli-and-state-architecture), [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md), the [W18 R3 P2 plan](../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/02-adversarial-pass-contract.md), and the [W18 R3 P2 work authority](../work/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/02-adversarial-pass-contract.md). |
| Owner | Make Docs product and maintainer governance. |
| Target work coordinate | `W18 R3 P2`; the architecture-independent split remains routed through its existing plan and work files. |
| Activation trigger | The owner authorizes the split W18 R3 P2 contract slice for execution. PRD reconciliation alone does not authorize implementation. |
| Routing disposition | `update-routing`: retain the unimplemented P2 obligation at its original coordinate and use the linked plan/work authority; do not treat the completed surrounding wave chronology as fulfillment. |
| Dependencies | The current coverage-pass contract and the adversarial-review extension requirements in [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md). |
| Exit criteria | The upstream coverage contract defines adversarial-review enumeration and recording, the maintainer dogfood projection is synchronized, and repository-authoritative validation passes. |
| Related acceptance scenarios | None. This contract work is not itself a user-observable product slice; later user-facing exposure is tracked separately by O-002. |
| Status | `Deferred`. |
| Cancellation or supersession rationale | `None`. |
| Last reviewed | `2026-08-08`, active-PRD authority repair. |

### O-002 Adversarial-Review Playbook Exposure

| Field | Value |
|---|---|
| Capability or obligation | Historical proposal to expose adversarial review through Make Docs Playbook execution, packaging, and conformance surfaces. |
| Source authority | [R-020](#r-020-w18-r3-adversarial-review-surface-exposure-predates-the-new-playbook-cli-and-state-architecture), [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md), the W18 R3 P3 [surface-exposure plan](../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/03-optional-surface-exposure.md), the P4 [closeout plan](../plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/04-template-history-validation-closeout.md), and the accepted [W19 R1 product-boundary design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md). |
| Owner | Make Docs product and maintainer governance. |
| Target work coordinate | None. The W18 R3 P3-P4 [P3](../work/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/03-optional-surface-exposure.md) and [P4](../work/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/04-template-history-validation-closeout.md) files remain non-executable provenance. |
| Activation trigger | None under current v2 authority. Any future reusable adversarial-review exposure must be separately designed against retained system resources and typed operations without presuming Playbook, Protocol, plugin, or package surfaces. |
| Routing disposition | `superseded`: retain the surface-neutral adversarial-review outcome in O-001 and PRD 14; cancel only the Playbook-specific exposure obligation. |
| Dependencies | None. |
| Exit criteria | Met by the accepted W19 R1 boundary, which removes Make Docs Playbook and Protocol capabilities while preserving the surface-neutral adversarial-review contract under PRD 14. |
| Related acceptance scenarios | None; no current Playbook-specific user-observable slice remains. |
| Status | `Superseded`. |
| Cancellation or supersession rationale | The accepted W19 R1 boundary removes Make Docs Playbook execution, packaging, conformance, plugin, and adapter surfaces; O-001 retains the independent adversarial-review contract outcome. |
| Last reviewed | `2026-08-14`, W19 R1 PRD reconciliation. |

### Initial Migration Dispositions

The following conservative review prevents historical register content from being silently reclassified. Only R-020 contains accepted incomplete outcomes that meet the obligation contract today.

| Existing record | Disposition | Rationale |
|---|---|---|
| D-009 | Closed in place, not migrated. | The owner approved retirement of `packages/content/`. Rendered JSON content fragments are a current non-goal. |
| Q-004 | Closed in place, not migrated. | The owner approved removal of the unused package instead of keeping a reserved placeholder. |
| Q-015 | Closed in place, not migrated. | The accepted W19 R1 boundary removes Make Docs Playbook execution, so an interactive Playbook run mode is not a current product option. |
| Q-016 | Remains an open question, not migrated. | Its outcome and trigger are not yet accepted strongly enough to create an obligation. |
| Q-017 | Remains an open question, not migrated. | It is a policy decision still awaiting owner resolution. |
| Q-020 | Closed in place, not migrated. | The accepted W19 R1 boundary removes Make Docs Playbook authoring, so further imposed Playbook section structure is not a current product decision. |
| R-020 | Split remains historical: O-001 is retained and O-002 is superseded. | PRD 14 continues to own the surface-neutral adversarial-review contract; the Playbook-specific exposure obligation ended with the accepted W19 R1 boundary. |

New candidates must be classified when they are discovered: create an obligation only when the outcome is required, or record why the candidate remains an option, question, risk, or non-requirement.

Maintainer-dogfood capability status is currently `Capability status unverified`. The first implementation-phase orphan audit must retain that classification until repository records and Project State evidence support `Capability partial` or `Capability complete`.

## Confirmed Drift

### D-001 README Wording Understates the Live Idempotent Sync Model

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | None yet | Align README wording with the planner and CLI output model. |

**Issue**: `README.md:124` and `packages/cli/README.md:75` say managed files are updated in place without distinguishing exact matches, but `packages/cli/src/planner.ts:157` plans `noop` for exact matches and `packages/cli/src/cli.ts:1143` reports them as `Already current`.

**Why it matters**: Contributors can misread the installer as more write-heavy than it really is.

**Recommendation**: Rewrite the affected README text to describe exact-match no-op behavior and update-only-when-needed behavior.

**To close**: README text matches the current planner behavior and focused CLI tests still pass.

### D-002 Public Command Guidance Lags the Shipped Command Taxonomy

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Current command authority is inline in [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) and [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md). W18 R11 landed the five-command tree and aligned the package README, maintainer README, lifecycle UI strings, template-owned guidance, and dogfood library guides. A 2026-08-08 closeout scan of `README.md`, `packages/cli/README.md`, `packages/docs/template/`, `docs/assets/library/`, and `.make-docs/` found no live use of the retired `make-docs operations` or `make-docs init` spellings; remaining occurrences are explicitly historical withdrawal records. | None. Future command changes require in-place maintenance of the owning PRDs and upstream-first updates for template-owned guidance. |

**Issue**: At discovery, `packages/cli/src/cli.ts:894-1019` exposed `skills`, `backup`, and `uninstall`, while public documentation still framed the product mostly as install/reconfigure/dry-run and discussed removed `init` or `update` paths.

**Why it matters**: Operator docs and design lineage can point people toward commands the parser no longer accepts.

**Recommendation**: Bring public docs and package README command examples in line with the no-command install flow, explicit lifecycle commands, and CLI/MCP boundary wording.

**To close**: Public command docs only describe accepted command paths or clearly label archived command history as historical.

### D-003 Template and Reference Mode Labels Promise More Than the Selector Enforces

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md) makes prompt, template, and reference assets invariant managed assets. The current wizard and rules expose no `templatesMode` or `referencesMode` choices, and `assertNoRemovedAssetFields` in `packages/cli/src/manifest.ts:410-420` rejects both legacy fields as no longer supported. | None. Preserve the invariant asset contract and explicit stale-manifest rejection. |

**Issue**: Historically, the wizard exposed `templatesMode` and `referencesMode` choices while the rules implemented only a narrower behavior. Those public choices and fields are now removed.

**Why it matters**: The user-visible control surface was broader than the live implementation.

**Recommendation**: Keep the simplified invariant asset model and reject stale manifests that attempt to restore the removed fields.

**To close**: Current wizard, manifest, rules, README, and tests agree on asset-selection behavior.

### D-004 ResolvedAsset Asset Classes Are Both Live

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | `packages/cli/src/types.ts:180` declares both live legacy values. `packages/cli/src/catalog.ts:30` emits only `scoped-static`. `packages/cli/src/skill-catalog.ts:289`, the reviewed Skill paths, and plugin-substrate records emit `static`. P2 preserves both values and defines a separate system-resource type and URI contract. | None for P2. Q-003 keeps later legacy taxonomy cleanup open. |

**Issue**: The prior drift text treated `static` as unused because it compared only `packages/cli/src/catalog.ts:30`, which emits `scoped-static`, with the full union. The reviewed Skill paths and plugin-substrate records also use `static`, including `packages/cli/src/skill-catalog.ts:289`.

**Why it matters**: Removing either live value in P2 would regress the legacy install catalog. Reusing those values for P2 would also blur the new system-resource identity contract.

**Recommendation**: Preserve both legacy values. Use the separate `contract`, `prompt`, `reference`, and `template` system-resource types and stable `make-docs://system/...` URIs for P2.

**To close**: Closed by current type and catalog evidence that both values are live. Q-003 owns any later cleanup.

**Resolution**: The earlier mismatch was an incomplete catalog reading, not a live type-versus-behavior drift. P2 makes no legacy asset-class change.

### D-005 Skills Delivery Diverges From Earlier Bundled-Payload Expectations

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Seven first-party Skills are embedded from their sole package sources. Installation must use the scope/harness standard-location matrix in PRD 28, never a private `.make-docs` Skill layer. | Resolved by W19 R5 final delivery and real reviewed cutover; see the central evidence. Owner phase acceptance remains separate. |

**Issue**: The coordinator wrongly retained the private `.make-docs/agentics/skills` installation layer. The owner reported a prior Skill installation had already been removed for this same mistake. The earlier closure relied on proof of that wrong layout and was reopened. The corrected final delivery now resolves the defect.

**To close**: The [central evidence](../work/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/evidence.md) proves all seven embedded payloads; standard scope/harness directories; no unselected project Skill root; reviewed old-to-standard upgrade with preserved edits and backups; Store-only ownership and recovery; and true normal setup/Skills sync/adoption repeat. Successful cutover leaves no active private Skill tree or unexplained legacy content. Fresh public review and owner phase acceptance remain separate gates.

**Prior private-layout disposition (superseded)**

The prior closure below is historical proof of the wrong layout, not current acceptance.



| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W19 R5 ships all seven declared first-party Skills from embedded CLI bytes, without a network or maintainer-checkout fallback. Final offline, upgrade, adoption, preservation, installed recovery and cross-command repeat proof meet this drift's criteria. | Keep the [central evidence](../work/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/evidence.md) bound to candidate `6e46d754…f4d1fade`. Fresh-context review and owner phase acceptance remain separate and do not inherit closure from this row. |

**Issue**: The former delivery gap is resolved. Two late checks found missing fresh-process recovery registration and noncanonical ownership metadata after normal setup. Both were fixed and verified before this disposition.

**Why it matters**: A user can install any first-party Skill alone from the package and adopt existing copies without losing edits or creating local installation state.

**Resolution (2026-09-09)**: The final artifact passed all 21 strict offline selection/exposure cases and exact source/embedded/archive/installed byte checks. Isolated tests cover prior-source upgrades, edited content and owned removal. The real maintainer adoption preserves eleven originals, including eight verified backups. Five fresh CLI/MCP recovery cases pass against extracted and installed output. Real normal setup and Skills sync followed by adoption review and exact repeat retain all 18 ownership entries without changes. Source authority remains `packages/skills/<name>/`; no duplicate package Skill trees or first-party fallback remain.

**Scope of closure**: This resolves bundled delivery and its ownership lifecycle. The quiet full suite passed 1196/1196 tests across 78 files. This closure does not claim fresh agent review, lived human validation, phase acceptance, or permission to close/commit the phase. Those gates remain in the work backlog.

**Prior disposition retained on 2026-09-09 (non-normative)**

The following text records the earlier decision state. It does not override the current disposition above.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 08](./08-skills-catalog-and-distribution.md), and [PRD 30](./30-plugin-substrate-and-workflow-bundles.md) narrow the current boundary: Make Docs has no general or untraced plugin product, plugin namespace, or workflow-bundle delivery surface. Explicitly selected Skills remain a separate agentic asset class, and the first-party Unassisted Goal Testing Skill is only a thin CLI-delegating access adapter. D-005 remains open solely for the long-term selected-Skill payload delivery choice, not for plugin metadata or packaging. | Decide bundled-local, remote-pinned, or dual-mode selected-Skill delivery within the trust, provenance, lifecycle, and CLI/shared-core boundaries owned by PRDs 08, 25, and 28; do not introduce a plugin product or make a Skill a second workflow authority. |

**Issue**: The current selected-Skill registry and resolver can use packaged metadata with external payload sources, while earlier design material described bundled payloads. The unresolved choice is how selected Skill payloads are delivered within the retained Skills product boundary.

**Why it matters**: Packaging, offline behavior, release validation, and security expectations depend on the selected-Skill delivery model, but that decision must not preserve retired plugin metadata, namespaces, or untraced agentic packaging.

**Recommendation**: Choose remote-pinned, bundled-local, or dual-mode fallback as the explicit selected-Skill contract under [PRD 08](./08-skills-catalog-and-distribution.md), keep deterministic behavior in the CLI/shared core under [PRD 25](./25-typescript-runtime-cli-mcp-operation-boundaries.md), and keep exposure and lifecycle ownership under [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md).

**To close**: PRD 08, registry, resolver, package contents, release validation, and lifecycle tests reflect one selected-Skill delivery model, with no current plugin product and no Skill-local policy fork.

**W19 R1 P7 disposition**: For W19 R1 P7 only, the selected first-party Unassisted Goal Testing Skill ships as a bundled local payload. Setup installs it through the canonical shared lifecycle and native harness projection. No remote fetch is required. The general Skill delivery question remains open.

**W19 R1 P9 disposition (reconciled 2026-09-15)**: The owner selected no optional integrations for P9. D-005 is now closed by W19 R5. Q-001 and Q-007 do not block this `none` selection. The bundled `naive-uat` Skill remains available unchanged. Current core, first-party Skill, static-adapter, and direct installed-product evidence closes checkpoint 12 as `not applicable`. This choice adds no integration or support claim.

**Prior discussion and resolutions (retained)**

- Prior status: `Open`.
- Prior decision: Selected-skill category behavior is superseded by [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md), package ownership is narrowed by [16-package-runtime-and-deployment-boundaries.md](./16-package-runtime-and-deployment-boundaries.md), skills are explicitly outside the system asset modes in [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md), [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) permits preserving selected skills during migration only when manifest/file evidence is trustworthy, [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) requires deterministic first-party skill behavior to be available from the CLI package/shared-core boundary rather than only remote or skill-local script payloads, [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) defines purpose metadata and alternate-manifest source policy without choosing bundled-local versus remote-fetch delivery, [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) decides shared local placement and native harness exposure without choosing bundled-local versus remote-fetch delivery, and [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) adds plugin source/provenance/trust metadata without choosing skills delivery; the skills delivery model decision remains open.
- Prior follow-up: Decide and document the long-term skills delivery contract.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: Runtime behavior comes from `loadSkillRegistry`, `loadEffectiveSkillRegistry`, and `loadSkillRegistryFromPath` in `packages/cli/src/skill-registry.ts:105-155`, plus `resolveSkillSource` and the remote-fetch helpers in `packages/cli/src/skill-resolver.ts:42-68` and `247-287`; together they load a packaged registry and may fetch skill payloads remotely. Earlier design material such as `docs/assets/archive/designs/2026-04-16-cli-skill-installation.md` described bundling skill payloads into the CLI package.

**Why it matters**: Packaging, offline behavior, release validation, and security expectations depend on which model is actually intended.

**Recommendation**: Choose remote-fetch, bundled-local, or dual-mode fallback as the explicit product contract and align release validation around it.

**To close**: Registry, resolver, package metadata, release docs, and tests all reflect the selected model.

### D-006 Packaged README and Maintainer README Do Not Match the Current Tarball Allowlist

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W10 R1 Phase 3 ran `npm pack --dry-run --json --ignore-scripts` against `packages/cli` on 2026-06-24 and verified the tarball-root boundary as `LICENSE`, `README.md`, `dist/`, `package.json`, `skill-registry.json`, `skill-registry.schema.json`, and `template/`; `README.md`, `packages/cli/README.md`, and `packages/cli/src/README.md` now describe that package boundary and exclude repo-root `docs/`, root `AGENTS.md`, root `CLAUDE.md`, source workspaces, scripts, and scratch planning material. | Closed by W10 R1 Phase 3 dry-run pack evidence and package-surface README cleanup. |

**Historical issue**: Before W10 R1 Phase 3, the package READMEs described tarball-root `docs/`, `AGENTS.md`, and `CLAUDE.md` even though the package allowlist shipped only `dist`, `template`, registry files, and `README.md`. The current allowlist is documented at `packages/cli/src/README.md:197-200`.

**Why it matters**: Maintainers and consumers can reason about the wrong package contents.

**Recommendation**: Treat `packages/cli/package.json` and pack/smoke behavior as authoritative, then revise README package-surface guidance.

**To close**: `npm pack --dry-run` output and README package-surface descriptions agree.

### D-007 Dogfood Re-Seeding Remains Manual Without a Freshness Proof

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 06](./06-template-contracts-and-generated-assets.md), [PRD 09](./09-dogfood-and-maintainer-operations.md), and [PRD 10](./10-packaging-validation-and-release-reference.md) settle the freshness model: shipped bytes originate in `packages/docs/template/`, only affected template-owned dogfood files are reseeded, project-owned files are excluded, and targeted parity plus packed-package checks prove the exact surfaces expected to match. Broad project-content parity is not a current requirement. | None. PRDs 06, 09, and 10 own ongoing scoped reseed and validation requirements. |

**Issue**: The former record treated broad dogfood asset parity as missing proof even though current authority distinguishes template-owned shipped bytes from project-owned repository content.

**Why it matters**: A broad parity rule would erase the ownership boundary, while a missing scoped check could still allow a shipped template-owned file to drift.

**Recommendation**: Use PRD 09's reviewed scoped reseed and targeted exact-match evidence, with PRD 10 package proof, rather than routing through retired project-content defaults.

**To close**: Closed by the current template-ownership, scoped-reseed, and validation contracts in PRDs 06, 09, and 10.

**Resolution**: W19 R1 removed obsolete broad project-content parity assumptions, and the current owners define reviewable freshness proof only for template-owned bytes expected to match.

**Prior discussion and resolutions (retained, non-normative)**

- Prior status: `Open`.
- Prior decision: Manual re-seeding remains intentional for now; [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) requires existing dogfood/template installs to be classified by ownership evidence rather than path alone; [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md) requires targeted parity checks for files expected to match exactly; [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) may use dogfood freshness as scenario evidence without replacing parity checks; [21-project-tool-directory-and-resource-tiers.md](./21-project-tool-directory-and-resource-tiers.md) adds `.make-docs/**` tool resources to future dogfood proof; [22-project-documentation-asset-model.md](./22-project-documentation-asset-model.md) adds reader-facing guide/playbook parity and archive-migration proof.
- Prior follow-up: Add or improve parity, migration-classifier, conformance scenario, tool-directory, reader-facing asset, and archive checks that prove dogfood freshness without removing reviewability.

The following pre-W19 R1 discussion is retained as non-normative historical context and does not override the current disposition.

**Issue**: `packages/docs/README.md:86-121` makes manual re-seeding an intentional maintainer workflow, but no automated check proves repo-root `docs/assets/**` still matches `packages/docs/template/docs/assets/**` after template edits.

**Why it matters**: The dogfood surface can drift silently between template changes and re-seed passes.

**Recommendation**: Keep manual propagation, but add focused parity tests for contract files that should remain identical.

**To close**: A focused check catches stale dogfood template/reference copies after package-template edits.

### D-008 Historical Hidden-Dot Paths Remain Easy to Mistake for Current Routing

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 21](./21-project-tool-directory-and-resource-tiers.md), and [PRD 22](./22-project-documentation-asset-model.md) now define the current target information architecture: an always-local router skeleton with optional peer system-resource bodies under `.make-docs/system/{contracts,prompts,references,templates}/**`, compatibility archive under `.make-docs/archive/**`, project artifacts under `docs/artifacts/**`, and Persona-scoped UAT evidence under `docs/assets/<persona-slug>/testing/**`. Historical hidden-dot, Library, Playbook, Protocol, guide, breadcrumb, and prior archive/history paths are migration inputs or lineage only, not target homes. | None. Keep historical references explicitly framed as lineage and preserve ambiguous or user-owned legacy content until an authorized migration disposition succeeds. |

**Issue**: Historical records name hidden-dot and retired asset paths that could otherwise be mistaken for current routing.

**Why it matters**: Contributors need one current target map without losing the provenance required to migrate or preserve legacy content safely.

**Recommendation**: Use PRDs 21 and 22 for current routing. Treat Library and other retired paths only as bounded migration inputs, and retain historical references only with explicit lineage framing.

**To close**: Closed by the accepted W19 R1 boundary and the current PRD 21 and PRD 22 target-path contracts.

**Resolution**: W19 R1 replaced the earlier Library/Playbook-bearing asset map with PRD 22's current target information architecture while retaining legacy paths only for compatibility classification, preservation, and migration evidence.

**Prior discussion and resolutions (retained)**

- Prior status: `Open`.
- Prior decision: [21-project-tool-directory-and-resource-tiers.md](./21-project-tool-directory-and-resource-tiers.md) makes `.make-docs/**` the explicit tool directory and keeps historical `docs/.references/`, `docs/.templates/`, and `docs/assets/config/manifest.json` paths non-current; [22-project-documentation-asset-model.md](./22-project-documentation-asset-model.md) keeps managed project documentation assets under `docs/assets/{archive,artifacts,library,playbooks}/` plus on-demand `docs/assets/archive/history/**` rather than treating all `docs/assets/**` content as tool resources.
- Prior follow-up: Add clearer historical disclaimers or repair active links that imply hidden-dot paths, top-level artifact/archive roots, old guide/breadcrumb/history roots, or broad `docs/assets/**` tool-resource ownership are live.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: Current routing is settled, but migration and history records still name `docs/.references/`, `docs/.templates/`, and `docs/assets/config/manifest.json`; without explicit historical framing, those records and their links remain easy to misread as current authority.

**Why it matters**: Contributors can accidentally treat migration history as live contract.

**Recommendation**: Ensure active docs consistently point tool resources at `.make-docs/**`, managed project documentation assets at `docs/assets/{archive,artifacts,library,playbooks}/` plus on-demand `docs/assets/archive/history/**`, and archived docs as clearly historical when linked.

**To close**: Active docs no longer imply hidden-dot paths are current; historical links remain only as lineage.

### D-009 Future packages/content Boundary Is Undefined

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner approved retirement of the unused `packages/content/` package on 2026-09-02. Rendered JSON content fragments are a current non-goal. | Remove the package and all active reservation claims. A future content-fragment feature requires a new accepted design and owning PRD authority before implementation. |

**Closure evidence**: Before retirement, the repository README reserved `packages/content/`, but the package had no selector or command/help surface. The package and its active reservation were removed under this decision.

**Why it matters**: Future content fragments still have no shipping or ownership contract.

**Recommendation**: Remove the unused package. Do not reserve its name or directory.

**Closure proof**: The active package, workspace link, lockfile entry, and reservation claims are absent. Historical records can keep their original references. Any future content-fragment work starts with a new accepted design and owning PRD authority.

### D-010 Skills Authoring and Release Guidance Is Thin Relative to Runtime Dependence

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | `packages/skills/README.md` now documents the skill authoring, registry, mirror, and validation flow. | No further package-level authoring guidance follow-up is required for this gap. |

**Issue**: `packages/skills/README.md` is minimal, while the runtime depends on the structure of `packages/skills/archive-docs/`, `packages/skills/decompose-codebase/`, `packages/skills/closeout-commit/`, and `packages/skills/closeout-phase/` via `packages/cli/skill-registry.json`, `packages/cli/src/skill-catalog.ts:90-138`, and `packages/cli/src/skill-resolver.ts:40-226`.

**Why it matters**: Adding or changing a skill still relies too much on tribal knowledge across registry, assets, and packaging steps.

**Recommendation**: Add a maintainer guide or package README section that describes source-of-truth files, registry updates, mirrors, and validation.

**To close**: New skill authors can follow one repo-native guide from package files through registry, tests, dogfood mirrors, and release checks.

**Resolution**: Closed by the `packages/skills/README.md` authoring flow added with the `work-on-phase` skill. The README now names the package source tree, `agents/openai.yaml`, `references/`, `scripts/`, `packages/cli/skill-registry.json`, `.agents` and `.claude` dogfood mirrors, focused CLI tests, build, and pack smoke checks.

### D-011 PRD 05 Still Carries the Pre-W14 R2 Conflict Model

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | PRD 05 now carries the W14 R2 managed-file conflict lifecycle annotation. | No further PRD 05 conflict-model follow-up is required for W14 R2 P5. |

**Issue**: `docs/prd/05-installation-profile-and-manifest-lifecycle.md` described the pre-W14 R2 conflict model after [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md) superseded instruction-specific review with batch-first overwrite/skip review for divergent selected managed files.

**Why it matters**: PRD 05 remains important lifecycle context, so stale planner/apply language could make manifest hash mismatches look like proof of local modification or imply that unresolved selected diffs can still apply.

**Recommendation**: Keep PRD 05 aligned with the shipped P5 behavior: manifest hash mismatch is only review evidence, selected desired diffs require explicit resolution, and non-interactive runs fail when reviewable diffs are unresolved.

**To close**: Closed by the W14 R2 P5 PRD reconciliation updates to PRD 05 and former PRD 13.

**Resolution**: PRD 05 now records the selected managed-file review boundary and former PRD 13 now covers prompts, desired skill assets, and generic selected managed files in addition to instructions, references, and templates.

### D-012 Authoritative Layer Encodes Structure but Not Lifecycle Ordering

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Resolved by the lifecycle anchor, whose corrected current path is `.make-docs/system/references/lifecycle.md`, its explicit default ordering and departure rules, and the current lifecycle and handoff authority in [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md). The shipped routers and stage outputs direct agents through the documentation-first arc without making it an inflexible runtime gate. | None. Preserve the lifecycle anchor, stage handoffs, and explicit departure recording through normal PRD and template maintenance. |

**Issue**: Routers and contracts encode where artifacts live but not the order stages run. The design → plan → PRD → work → implement sequence was stated only in projected `.make-docs/system/prompts/` starters, which `.make-docs/system/prompts/AGENTS.md` marks as non-authoritative, so an agent could land on a plan and jump straight to implementing.

**Why it matters**: Agents silently skip PRD and work-backlog generation, breaking the documentation-first pipeline make-docs exists to enforce.

**Recommendation**: Add an always-read lifecycle anchor (default ordering, "implementation derives from a work backlog," surface-departures-not-silent) plus per-stage `## Intended Follow-On` handoffs.

**To close**: The anchor and handoffs ship and an agent reading any stage output is nudged to the next stage without a hard gate.

### D-013 W16 Design Docs Trail the Re-Scoped Plan

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 22](./22-project-documentation-asset-model.md), [PRD 34](./34-playbook-authoring-contract-and-model.md), [PRD 46](./46-naive-end-user-acceptance-testing.md), and [PRD 47](./47-persona-model.md) supersede the stale W16 direction: Library is a migration input rather than target information architecture; Make Docs has no Playbook or Protocol product, managed asset, or implementation backlog; and every activated Naive-UAT execution uses one configured `user`- or `maintainer`-primitive Persona, defaults to canonical `user`, and retains separately qualified tester isolation. | None. Preserve W16 design and plan language as dated provenance; current work must use the W19 R1 design/plan and owning PRDs without reviving Playbook/Protocol or Library target assumptions. |

**Issue**: Dated W16 materials encode superseded Library, Playbook, and Persona/UAT assumptions that must not direct current implementation.

**Why it matters**: Historical rationale remains useful provenance, but treating it as current authority would recreate product surfaces and storage targets removed by W19 R1.

**Recommendation**: Keep the dated materials unchanged as history and use the accepted W19 R1 design/plan plus PRDs 22, 34, 46, and 47 as current authority.

**To close**: Closed by the accepted W19 R1 recovery boundary and its reconciled owning PRDs.

**Resolution**: W19 R1 retained the historical W16 lineage but replaced its current direction with a no-Playbook/Protocol product boundary, migration-only Library handling, and paired Persona-scoped UAT authority.

**Prior discussion and resolutions (retained)**

- Prior status: `Closed`.
- Prior decision: [22-project-documentation-asset-model.md](./22-project-documentation-asset-model.md), [47-persona-model.md](./47-persona-model.md), [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md), and [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md) reconcile the drift: playbooks occupy the managed asset namespace and may be persona-scoped content, deferred skills remain outside the base coverage-pass contract, and adversarial review is optional coverage-pass behavior rather than a mandatory gate or default shipped surface.
- Prior follow-up: No design-doc drift follow-up remains; implement the selected backlogs and keep any future coverage-pass extension reconciled through [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md).

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: The lifecycle-playbook design previously framed a playbook as a single operating manual rather than a persona-scoped output type, and the coverage-pass design listed the four-skill refactor as active rather than deferred.

**Why it matters**: Design docs carry rationale; if they contradict the active plan, contributors inherit the wrong intent.

**Recommendation**: Keep the dated reconciliation notes and use the accepted persona, playbook, and optional adversarial-review PRDs as the active authority for future implementation.

**To close**: Closed by PRD 22, former PRD 29, and former PRD 31.

### D-014 W16 R0 Product Assets Authored in the Dogfood Instead of the Template Source

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The W16 source-order defect was resolved by reverse-seeding the missing shipped bytes and restoring parity. The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 06](./06-template-contracts-and-generated-assets.md), and [PRD 09](./09-dogfood-and-maintainer-operations.md) now own the general rule: author shipped routers, peer system resources, templates, and default project structure upstream in `packages/docs/template/`, then reseed only reviewed template-owned dogfood files. Project-authored designs, plans, PRDs, work, evidence, and other repository content remain in place. | None. Current upstream-first and scoped-reseed requirements replace the W16 asset-specific routing. |

**Issue**: The completed W16 work initially authored shipped product bytes in the dogfood instead of the upstream template authority.

**Why it matters**: Shipped bytes that exist only in the dogfood do not reach consuming projects, while treating project-authored repository content as reseed input would violate ownership.

**Recommendation**: Follow PRD 06's upstream-first mutation order and PRD 09's reviewed scoped reseed; do not infer shipped ownership from a repo-root path.

**To close**: Closed by the completed W16 reverse-seed and the current PRD 06 and PRD 09 ownership contracts.

**Resolution**: The original W16 bytes were restored upstream, and W19 R1 replaces the asset-specific follow-up named in retained history with the general upstream-template and scoped-dogfood contract.

**Prior discussion and resolutions (retained, non-normative)**

- Prior status: `Closed`.
- Prior decision: W16 R0 product assets were authored in repo-root dogfood `docs/` instead of `packages/docs/template/docs/`; resolved by reverse-seeding the template from the dogfood and restoring parity. [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md) makes the template-first correction an active v2 requirement, PRD 21 applies the same source-of-truth rule to future `.make-docs/**` tool resources, PRD 22 applies it to future shipped reader-facing guide/playbook defaults, PRD 24 applies it to any future default config template, and [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md) applies it to any future shipped adversarial-review prompt, reference, playbook, starter, plugin, CLI, MCP, or conformance asset.
- Prior follow-up: Sync `.make-docs/manifest.json` via reconfigure to track the newly managed template assets and preserve template-first authoring for future reader-facing, default config, and adversarial-review assets.

The following pre-W19 R1 discussion is retained as non-normative historical context and does not override the current disposition.

**Issue**: The W16 R0 plan and work backlog specified building product assets (the coverage-pass contract, `lifecycle.md`, router/contract/template edits, starter prompts, and the artifacts router) directly in repo-root `docs/`. The implementing agent followed those paths, so the source-of-truth template `packages/docs/template/docs/**` was left missing assets that existed only in the dogfood — the dogfood/template parity gap D-007 warns about.

**Why it matters**: `packages/docs/template/docs/**` is what ships to consuming projects. Product assets that exist only in the dogfood are not shipped, and the two layers silently diverge.

**Recommendation**: Author product assets in the template first, then re-seed to the dogfood. Keep repo-root `docs/designs/`, `docs/plans/`, `docs/prd/`, `docs/work/`, and make-docs's own content (the lifecycle playbook, migrated `docs/assets/artifacts/**` seed material, library docs, and archive history records) dogfood-only unless a later phase explicitly promotes template-owned bytes.

**To close**: Template and dogfood agree on the W16 product assets, and the plan and work-backlog specs reflect the template-first flow.

**Resolution**: The W16 product assets were reverse-seeded from the dogfood into `packages/docs/template/docs/**` (the contract, `lifecycle.md`, the references and templates edits, the root routers, and the artifacts routers); `diff -rq` confirms parity, with only make-docs's own history, archive, guide, playbook, and artifact content remaining dogfood-only. The W16 R0 plan and work-backlog index now state the template-first authoring and re-seed flow.

### D-015 Generated Dependency Checks Probe the Source Prose Instead of the Dependency

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed by the 2026-07-03 W18 R8 UAT (Test 2, step 2.1–2.3). The root fix is chosen in [the W18 R12 remediation design](../designs/2026-07-03-playbook-authoring-ergonomics-and-cli-experience-remediation.md) and carried as effective requirements in [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md): the `## Dependencies` registry becomes a fenced YAML block whose entries carry an explicit optional `probe` field — the executable the generated check verifies — defaulting to the dependency `id`, and `source` returns to pure human provenance prose that nothing parses. The contract revision is a clean v2 break (user decision — nothing built on v1 was ever distributed): the v1 table parser is deleted rather than deprecated, so no legacy-scrape path survives and no legacy-table default is needed; old-form documents fail with pointed diagnostics naming the v2 block shape. W18 R12 backlog [Phase 1](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/01-playbook-contract-v2.md) landed the contract half on 2026-07-03: the fenced `dependencies` block parses to a model whose entries expose the resolved `probe` (declared value or the `id` default, validated against the executable-token pattern by PB-DEP-030), the v1 table parser is deleted so no legacy-scrape path survives at the parser, and parser-level coverage includes probe defaulting plus the UAT repro shape (`git` with source `system install of git` resolving probe `git`) at 879/879. Backlog [Phase 2](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/02-compiler-probe-and-hint-retirement.md) landed the compiler half on 2026-07-03, meeting the end-to-end close bar: `executableToken` and every `source`-derived probe path are deleted from `materialization.ts`, generated `cli` and `package-manager` checks probe the model's resolved `probe` via `command -v`, machine reference derivation for the `skill`, `plugin`, `mcp`, `external-service`, and `playbook` kinds targets the same resolved probe (with the recorded `reference`-locator exception, which generates no check and consumes `source` verbatim as a locator because the probe token pattern cannot express paths or URLs), a search-verified invariant confirms no code path under `packages/cli/` parses dependency `source` for machine meaning, and compiler fixtures pin the regression with `source` prose that does not begin with the binary name — including the UAT repro passing end-to-end at 885/885. | Closed at W18 R12 P2. Keep check generation and machine reference derivation on the model's resolved `probe` only, never re-derive a token from `source` or any prose field, and keep the adversarial-provenance compiler fixtures as the standing regression guard. |

**Issue**: The generated `cli` and `package-manager` dependency-check scripts probe the first word of the dependency's `Source` column — `executableToken` in `packages/cli/src/operations/playbook-packaging/materialization.ts` — instead of the dependency `ID`. A `git` dependency whose Source reads `system install` generates a check for a binary named `system`, which exits 1 despite git being installed. The unit tests missed it because every fixture's Source text happened to start with the binary name.

**Why it matters**: Generated packages ship dependency checks that fail on installed dependencies whenever the author's provenance prose does not lead with the binary name — a false-negative that blocks package use and erodes trust in generated output. The root cause is structural: machine meaning (the probe target) living in narrative prose, which the playbook contract itself forbids.

**Recommendation**: Land the W18 R12 `probe` field as the root fix within the clean v2 contract break, and require regression fixtures whose `source` prose does not begin with the binary name.

**To close**: Generated `cli` and `package-manager` checks probe the declared `probe` (or the dependency `id` when absent), nothing parses `source` for machine meaning anywhere, and the UAT repro (`git` with source `system install of git`) passes.

**Resolution**: Fixed end-to-end at W18 R12 P2 per former PRD 40 R-DEP-3, R-FIX-1, and R-TEST-2, on top of the Phase 1 contract half. `executableToken` is deleted from `packages/cli/src/operations/playbook-packaging/materialization.ts` and materialization is probe-only: generated `cli` and `package-manager` checks probe the model's resolved `probe` (the declared value or the `id` default, fixed at parse time) via `command -v`; `skill`/`plugin` manifest references, `mcp`/`external-service` runtime-check targets, and `playbook` references use the same resolved probe (a `cli` dependency on Make Docs itself declares the stable operation identifier on `probe`, gated by `hasOperation(probe)` — a recorded implementer decision the contract's worked example supports); `package-manager` and `script`/`asset` provenance prose survives only in human instruction text; and the one recorded exception — `reference` locators, which generate no check and whose repository paths or URLs the executable-token pattern cannot express — consumes `source` verbatim as a locator, never as parsed prose. A search-verified invariant confirms nothing under `packages/cli/` parses dependency `source` for machine meaning, and `MaterializedDependency` additively carries the resolved `probe` into the distributable's `.make-docs/dependencies.json`. The close bar's UAT repro passes end-to-end — a `git` dependency with source `system install of git` generates a check probing `git`, and a declared probe (`github-cli` probing `gh`) wins over the `id` — pinned by compiler fixtures whose `source` prose does not begin with the binary name, so any future re-derivation from prose fails the suite. Closed at W18 R12 P2 with the full CLI suite green (885 tests across 54 files) and the build green, recorded in [the Phase 2 history record](../../.make-docs/archive/history/2026-07-03-w18-r12-p2-compiler-probe-and-hint-retirement.md).

### D-016 PlaybookRunState Resume Hints Accumulate Without Retirement

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed by the 2026-07-03 W18 R7 UAT: hints from long-completed steps ("Delegated step `prepare` is waiting for its executor") persist through `close` and are still listed on the closed run. [The W18 R12 remediation design](../designs/2026-07-03-playbook-authoring-ergonomics-and-cli-experience-remediation.md) chooses retirement semantics: hints become subject-scoped, each mutating transition (`advance`, `gate`, `resume`, `close`) retires hints whose subject step or gate has since resolved, and `close` retires all guidance hints; the evidence log remains the unchanged durable audit trail. The requirement is carried as R-FIX-2 and R-TEST-3 in [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md). W18 R12 backlog [Phase 2](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/02-compiler-probe-and-hint-retirement.md) landed those semantics on 2026-07-03, meeting the close bar: hints are subject-scoped through the additive `hintSubjects` map (the record stays `schemaVersion` 2; an absent map reads as `{}` so pre-change records and exported artifacts load unchanged), the single `settleGuidanceHints` seam retires resolved-subject hints on `advance` (both paths), `gate`, and all three `resume` paths, `close` clears all guidance hints, run-scoped hints retire only at close, and the R-TEST-3 suite proves it with the evidence log byte-identical, at 885/885. | Closed at W18 R12 P2. Route every future hint append through `settleGuidanceHints` with a subject where one exists, keep `close` clearing all guidance hints, and never move audit detail into `resumeHints` — the evidence log is the durable trail. |

**Issue**: `PlaybookRunState.resumeHints` only accumulates — `withHint` in `packages/cli/src/operations/playbook/progression.ts` appends and never prunes — so guidance for steps that resolved long ago persists across the entire run and survives close.

**Why it matters**: Resume hints exist to tell a re-entering human or agent what to do next; stale hints presented as current guidance are actively misleading, and agents reading a closed run's state can be steered toward steps that no longer wait for anything.

**Recommendation**: Make hints subject-scoped with retirement on each transition per the remediation design, keeping historical detail in the evidence log rather than in `resumeHints`.

**To close**: Hints for resolved subjects are retired on each state transition, a closed run's state carries no guidance hints, and the evidence log is unchanged.

**Resolution**: Fixed at W18 R12 P2 per former PRD 41 R-FIX-2 and R-TEST-3. Hints are subject-scoped: each hint the engine appends records the step or gate it advises about in the additive `hintSubjects` map on `PlaybookRunState`, keyed by the exact hint text, and the single `settleGuidanceHints` seam in `packages/cli/src/operations/playbook/progression.ts` retires every hint whose subject has reached a resolved status (`completed`, `failed`, `skipped`, `cancelled`, or dropped from the workflow) on every mutating transition — `advance` on both the outcome and hold paths, `gate`, and all three `resume` paths — before appending the transition's own subject-scoped hints. `playbook.close` clears all guidance hints, so a closed run's state carries none; caller-supplied and capability-fallback hints are run-scoped and retire only at close. The serialization change is additive per the PRD 38 schema-versioning rules (a recorded implementer decision on the `hintSubjects` field in `run-state.ts`): the record stays `schemaVersion: 2` because readers default an absent map to `{}`, so pre-change persisted records and previously exported run artifacts load unchanged with their legacy hints reading as run-scoped, and no store migration pass was required. The evidence log is untouched by every hint operation. The R-TEST-3 suite proves the close bar: a run advanced past a delegated step no longer carries that step's waiting hint, a failed step's hint is swapped rather than accumulated, a rejected gate's hint retires when the gate resolves, pre-change records and legacy exported artifacts load and migrate cleanly, a closed run carries zero guidance hints, and the evidence log is byte-identical before and after retirement. Closed at W18 R12 P2 with the full CLI suite green (885 tests across 54 files), recorded in [the Phase 2 history record](../../.make-docs/archive/history/2026-07-03-w18-r12-p2-compiler-probe-and-hint-retirement.md).

### D-017 Shipped Config Blocks Lack Upstream Schema Documentation

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Confirmed during the W18 R12 P3 documentation pass: `packages/docs/template/` ships no schema documentation for `.make-docs/config.yaml` at all. Current product authority for project-local configuration, store-owned configuration, and CLI-facing configuration behavior remains inline in [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md), [38-global-store-and-project-state.md](./38-global-store-and-project-state.md), and [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md). The config loader's doc comments (`packages/cli/src/config.ts`) and maintainer-repo library guides are implementation evidence, not product authority, and none ships as the installed schema reference users need. The whole-config documentation gap covers the accepted config surface — labels, personas, generated prose, `harnessCapabilities`, and `packaging` — and should close through one deliberate artifact rather than piecemeal per-block prose. | Author one config-schema reference upstream in `packages/docs/template/` covering every accepted `.make-docs/config.yaml` key, re-seed the dogfood copy through [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md), [09-dogfood-and-maintainer-operations.md](./09-dogfood-and-maintainer-operations.md), and [10-packaging-validation-and-release-reference.md](./10-packaging-validation-and-release-reference.md), and update the library guides to link rather than restate the schema; schedule it no later than the release-readiness work Q-006 frames, and extend it whenever a new config block ships. Q-018 may propose a different configuration layout, format, discovery path, or self-documentation model, but any accepted product change must first be incorporated into the owning current PRDs 24, 38, and 39. |

**Issue**: `.make-docs/config.yaml` is the documented user-editable overlay — users are told to record reviewed `harnessCapabilities` entries and may now set `packaging.preconditions` defaults — but an installed project receives no shipped documentation describing the file's schema, accepted keys, or value vocabularies.

**Why it matters**: An undocumented schema pushes users to guess keys, copy shapes from tests, or read TypeScript source; invalid entries surface only as load-time diagnostics. The gap compounds with every new config block, and documenting blocks piecemeal in maintainer-repo guides leaves shipped installs permanently behind the actual config surface.

**Recommendation**: Treat the config schema as one shipped reference authored upstream in `packages/docs/template/` and re-seeded downstream, not as scattered per-block prose. Until it exists, the current owning PRDs remain product authority; the config loader's doc comments and library guides may document implementation evidence but must not replace that authority.

**To close**: A shipped config-schema reference exists upstream and in the dogfood instance documenting every accepted `.make-docs/config.yaml` key — including `harnessCapabilities` and `packaging.preconditions` — and the developer and user library guides link to it instead of owning the schema.

### D-018 The Global Store Lacks Project Registry Management Operations

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Captured from the 2026-07-04 second hand-run UAT (all steps passing): the store's project registry accumulates registrations with no user-facing management surface. The registry seams exist internally — `listProjectRegistryEntries` in `packages/cli/src/store/state-rows.ts` and the per-project pruning seam `pruneProjectFromStore` in `packages/cli/src/store/lifecycle.ts` that `setup remove` consumes — but no registered operation, CLI command, or MCP tool lets a user list, inspect, or prune registered projects. This is [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) lineage: the mirror-and-index registry landed per its R-MIR rules without a management surface over it. | Add registered store project list, inspect, and prune operations with review-before-remove rails, surfaced on the CLI and MCP through the W18 R11 operation registry, reusing the existing store seams and preserving the manifest-authoritative mirror semantics. |

**Issue**: The global store's `projects` registry grows a row on every apply that mirrors a project manifest, and nothing user-facing reads it back: the user's real store held 25 registrations, largely from temp test projects, with no way to see or clean them short of SQL against `store.db`.

**Why it matters**: A registry that only accumulates silently misrepresents the machine's real install surface, degrades the value of the `remainingProjects` disposition reporting over time, and pushes users toward out-of-band database edits — exactly the unreviewed mutation path the store's rails exist to prevent. Pruning is also not cosmetic: a project's rows include relocated-canonical run-state and evidence, so removal must be deliberate and reviewed.

**Recommendation**: Register store project `list`, `inspect`, and `prune` operations in the append-only registry with prune classified as mutating behind the uniform gating, back them with the existing `listProjectRegistryEntries` and `pruneProjectFromStore` seams, and keep pruning review-first because it deletes relocated-canonical state alongside mirror rows.

**To close**: Registered store project list/inspect/prune operations exist with review-before-remove rails, surfaced on the CLI and MCP, and a user can enumerate and clean stale project registrations without touching `store.db` directly.

### D-019 Pre-W18 Tool-Resource Mandates Were Not Implemented (Custom Tiers and No-Scripts Shims)

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open - narrowed | The 2026-07-04 record combined three gaps. The 2026-09-02 authority correction supersedes the old custom-tier mandate: `.make-docs/system/<type>/` is the sole current resource tree, and no `.make-docs/<type>/custom/` tier is authorized. The owner had already rejected thin `.make-docs/scripts/` discovery shims because the operation registry and MCP are the discovery surfaces. The remaining open issue is that `check_path_hygiene.py` still ships as a repo-local Python script even though [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) directs operational logic into the TypeScript CLI. | Keep custom tiers and thin script shims out of current scope. During the P4 router correction, point current router guidance only at accepted local resources, CLI resource fallback, and current typed operations. Separately absorb or explicitly disposition `check_path_hygiene.py` under PRD 25 before this item closes. |

**Issue**: The [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) script migration stopped short of building `check_path_hygiene.py` into the CLI. The former custom-tier and thin-shim mandates are superseded and are not open implementation work.

**Why it matters**: Leaving superseded mandates open can recreate removed product surfaces. The remaining Python script also contradicts the no-scripts posture that PRD 25 exists to enforce.

**Recommendation**: Keep the custom-tier and thin-shim decisions closed. Complete only the accepted router correction and the separately owned path-hygiene disposition.

**To close**: `check_path_hygiene.py` is absorbed into the CLI or explicitly dispositioned. No custom tier or thin script shim is introduced without new accepted design and owning PRD authority.

### D-020 Shipped Lifecycle Skills Instruct the Removed `make-docs operations` Command Surface

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed by the 2026-07-04 pre-W18 PRD conformance audit (the bounded read-only sweep of former PRD 19–33 MUST requirements against implementation evidence that D-019 called for, recorded in [the audit history record](../../.make-docs/archive/history/2026-07-04-pre-w18-prd-conformance-audit.md)). All four shipped lifecycle skills — `packages/skills/closeout-commit/`, `packages/skills/closeout-phase/`, `packages/skills/work-on-wave/`, and `packages/skills/work-on-phase/`, in both `SKILL.md` and their workflow reference files — instruct agents to run ten distinct `make-docs operations ...` subcommands (`closeout-probe`, `closeout-validate`, `closeout-history`, `checkpoint`, `phase-plan`, `phase-gate`, `scope-guard`, `wave-resolve`, `wave-status`, and `work-phase-state`, across 43 invocation lines) on a command surface the W18 R11 reorganization ([39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md)) removed: `packages/cli/src/cli.ts` parses only `setup`, `run`, `mcp`, `update`, and `uninstall`, and the operation registry assembles only `playbook.*`, `package.*`, and `work.*` operations. The backing closeout/lifecycle functions (`probeCloseout`, `checkpointPhase`, `gatePhase`, `guardPhaseScope`) are still exported from `packages/cli/src/operations/index.ts` but imported by nothing outside `operations/` — dead code behind a removed surface. W18 R11's disposition said this logic is rebuilt as Playbooks, but `docs/assets/playbooks/` ships only the `agent/make-docs-lifecycle` playbook, so the promised replacement does not exist either. This violates former PRD 26's own acceptance bar — no selected first-party skill requires a missing script or a missing CLI replacement at any acceptance checkpoint — and realizes the R-014 transitional break window as current shipped behavior rather than a risk, which no prior item recorded: the skills were rewritten once at W16 R3 to call `make-docs operations` (the R-008 mitigation) and never re-swept when W18 R11 pruned the surface, even though former PRD 26 itself mandates the consumer sweep. Side evidence from the same audit: `packages/skills/*/scripts/*.py` helper payloads remain in-tree although the registry ships no script assets — unshipped leftovers rather than a live break, but part of the same disposition. Clarified 2026-07-04 by the user: the W18 R11 disposition "closeout/lifecycle logic is rebuilt as Playbooks" was misread by the implementing agent — the human intention was never to ship playbooks inside Make Docs installs. Playbooks were to live as maintainer content (in this repo's `docs/`, or possibly a separate Make Docs Agentics repo — an open sub-question) and be run through Make Docs' own packaging compiler to produce the agentics (skills, plugins) that ship, putting Playbooks and Packaging to the test as the production pipeline for Make Docs' own distributed agent tooling instead of baking hand-authored scripts and skills into the install; that pipeline is now the named Q-022 lineage. Two consequences the user flagged: the fact that `agent/make-docs-lifecycle.playbook.md` ships as a dogfooded template asset in `packages/docs/template/` and installs into every project instance is itself drift from intent — it should have been a maintainer playbook only (tracked under Q-022) — and the four broken lifecycle skills should ultimately be outputs of the playbook-to-packaging pipeline, not hand-maintained artifacts. The fix framing therefore splits: the stopgap is pulling the four skills from the shipped registry or minimally retargeting their instructions — do not invest in elaborate hand-rewrites of artifacts slated for regeneration — and the durable fix is regenerating them through the Q-022 agentics production pipeline, which itself depends on the W18 R9 evidence proving the packaging output against real harnesses. Executed 2026-07-04: the stopgap landed as a full registry pull — the four skills were removed from `packages/cli/skill-registry.json`, their `packages/skills/` source directories (including the leftover unshipped `scripts/*.py` payloads) were deleted, and every shipped enumeration — skill catalog retirement pins, smoke-pack expectations, the `agent/make-docs-lifecycle` playbook assist lists, and the `docs/assets/library/` skills guides — was re-swept in the same window per the consumer-sweep rule. | Regeneration of the four skills is owned by the Q-022 agentics production pipeline (gated on W18 R9 conformance evidence); the dormant closeout/lifecycle operation exports under `packages/cli/src/operations/` are dispositioned to that lineage for retirement or reuse; apply the consumer-sweep rule to every future command-surface removal. |

**Issue**: The four shipped lifecycle skills carry live instructions invoking `make-docs operations ...` subcommands that no longer exist anywhere on the CLI or MCP surface, and the playbook replacements W18 R11's disposition promised were never landed.

**Why it matters**: This is the audit's one live user-facing break — a consumer who selects these skills hits a hard failure at every acceptance checkpoint the skills define, exactly the break [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md)'s acceptance bar exists to prevent, and the R-014 break window this register tracked as a risk is in fact current shipped behavior.

**Recommendation**: Treat the stopgap (registry pull or minimal instruction retarget) as the immediate fix and leave the durable regeneration to the Q-022 pipeline, and adopt the audit's verification rule alongside it: future acceptance must demand a reachable-surface proof — a named product surface that actually invokes the behavior — not just green focused tests and checked backlog boxes, and future surface removals must apply the [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) consumer sweep before the prune is called complete.

**To close**: The stopgap removes the live break — no shipped first-party skill instructs a nonexistent command, via registry pull or minimal instruction retarget — and the stranded closeout/lifecycle exports and skill-local script payloads are dispositioned with the same decision; the durable bar — these skills regenerated as outputs of the agentics production pipeline — transfers to the Q-022 lineage; and the consumer-sweep rule is applied to future surface removals.

**Resolution**: Executed 2026-07-04 as the registry pull — the honest stopgap, with no hand-rewrites of artifacts slated for pipeline regeneration. The four lifecycle skills (`closeout-commit`, `closeout-phase`, `work-on-phase`, `work-on-wave`) are removed from `packages/cli/skill-registry.json` and their `packages/skills/` source directories are deleted (git history preserves them), which disposes of the leftover skill-local `scripts/*.py` payloads in the same decision; the per-skill retirement entries in `packages/cli/src/skill-catalog.ts` are emptied because the generic stale-skill removal path now owns cleanup. No shipped first-party skill instructs `make-docs operations ...` anywhere — the live break is resolved and the realized R-014 break window is closed. Existing installs get clean removal on `make-docs update`/`make-docs setup skills`: skills absent from the registry drop out of the desired asset set, and manifest-tracked files plan `remove-managed` (locally modified copies are preserved as `skip-conflict` for review) through `planStaleSkillFile` in `packages/cli/src/planner.ts`, proven by the new registry-withdrawal test in `packages/cli/tests/install.test.ts` and the withdrawn-skill audit classification test in `packages/cli/tests/audit.test.ts`. The canonical purpose registry keeps `lifecycle-closeout` and `workflow-execution` declared per the former PRD 27 taxonomy, but both now ship zero skills — recorded as a coverage gap, not backfilled. The consumer sweep covered the shipped `agent/make-docs-lifecycle` playbook (withdrawn skills removed from its Suggested Assists in the template source, dogfood copy, and generated CLI template) and the `docs/assets/library/` skills guides (catalog tables corrected with the withdrawal noted). The stranded closeout/lifecycle operation exports under `packages/cli/src/operations/` remain in-tree as dormant, surface-less code explicitly dispositioned to the Q-022 lineage, which owns their retirement or reuse alongside the durable regeneration of the four skills. Validation: full CLI suite green (905 tests across 55 files), build green, `validate:defaults` green, `smoke-pack` green, path hygiene clean; recorded in [the withdrawal history record](../../.make-docs/archive/history/2026-07-04-d-020-stopgap-lifecycle-skill-withdrawal.md).

### D-021 Pre-W18 Subsystems Landed as Unwired or Partially Wired Libraries (Plugin Substrate, Metadata Drift, Guide Persona Validation)

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The plugin-substrate leg is retired by [PRD 30](./30-plugin-substrate-and-workflow-bundles.md) and [PRD 36](./36-playbook-packaging-compiler-and-harness-adapters.md). It has no current install consumer to build. The metadata drift and guide Persona validation legs remain unresolved under PRDs 23 and 47. | P8 owns the fresh trace and safe removal of unused plugin code. Keep the metadata and guide validation findings with their existing owners. |

**Issue**: The 2026-07-04 audit found three libraries with no complete product use. The accepted v2 boundary removes the plugin requirement. This does not prove that the other two findings are resolved.

**Why it matters**: Tests of a library do not prove that a user can reach its behavior.

**Recommendation**: Apply the accepted retirement to the plugin leg. Require a reachable product surface or an explicit requirement disposition for each remaining leg.

**To close**: P8 records the plugin removal evidence. The metadata and guide Persona findings each gain a reachable consuming surface or a recorded disposition from their current owner.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Three correlated findings from the same 2026-07-04 pre-W18 PRD conformance audit, recorded together because they share one failure signature: code plus focused tests landed, backlog checkboxes and suites went green, and no product surface consumes the module. First (medium), the [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) plugin substrate — `packages/cli/src/plugin-substrate/` (catalog, validation, workflow bundles, and types) — has zero production importers; only its three test files touch it, and `selectedPlugins` is carried but always empty across manifest, profile, and audit. PRD 30 defers the plugin selection flow, so the missing install UX conforms as written — but full unwiring means the [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), [38-global-store-and-project-state.md](./38-global-store-and-project-state.md), and [36-playbook-packaging-compiler-and-harness-adapters.md](./36-playbook-packaging-compiler-and-harness-adapters.md) inheritance legs (generated plugin and skills-bundle outputs installed through selected-agentics sharing, ownership, and lifecycle) have no executable path: W18 R8 compiles the distributables and nothing can install them through the agentics store, while the W18 R2 backlog claims 33/33 tasks complete. Second (medium), the [23-generated-document-metadata-and-lifecycle-handoffs.md](./23-generated-document-metadata-and-lifecycle-handoffs.md) document-metadata drift validation — `packages/cli/src/document-metadata.ts` (`parseDocumentMetadata`, `extractIntendedFollowOn`, `validateGeneratedDocumentMetadata`) — is consumed only by its own test; no operation, command, or MCP tool wires it, so the YAML/body handoff-drift acceptance criterion can never trigger in a real workflow, and no disposition records whether the W18 R11 NORTHSTAR filter intends this as future Playbook territory. Third (low), [47-persona-model.md](./47-persona-model.md) mandates persona path/frontmatter drift validation for guide and playbook documents alike, but it exists for playbooks only — persona is inferred from the directory in `packages/cli/src/playbook/detection.ts` — and no equivalent covers `docs/assets/library/**` guides. Update 2026-07-04: the plugin substrate's disposition is now expected to be resolved by the Q-022 agentics production pipeline design — that direction either gives the substrate its missing consumer, as the install path for Make Docs-distributed agentics into instances, or obsoletes it, resolving that half of this item either way. | For each module, either wire a reachable consuming surface with a named owner authority — a plugin install path through selected agentics per PRDs 28, 30, 36, and 38; a metadata-validation surface or an explicit Playbook-territory disposition per PRD 23 under the W18 R11 NORTHSTAR filter; and guide persona drift validation per PRD 47 — or retire the module explicitly with a recorded disposition. Where the mandate rather than the code is wrong, maintain the owning current PRD in place instead of leaving it aspirational. |

**Issue**: Three pre-W18 mandated subsystems exist as dead or partially wired libraries: the PRD 30 plugin substrate has no production importer, the PRD 23 metadata drift validator is connected to nothing, and the PRD 47 persona drift mandate is implemented for playbooks but not guides.

**Why it matters**: "Library without wiring" is the pre-W18 era's signature failure — every era backlog claims 100% completion, including the lineages with these proven gaps, so checkbox state is not evidence; meanwhile the plugin-substrate unwiring silently strands the current PRD 28, 30, 36, and 38 inheritance path, leaving W18 R8's compiled distributables with no install path.

**Recommendation**: Wire or retire each module deliberately, and adopt the audit's verification rule here as in D-020: future acceptance must demand a reachable-surface proof — a named product surface that consumes the module — not just passing focused tests, because unwired modules pass every suite while delivering nothing.

**To close**: Each of the three modules either gains a reachable consuming surface with a named owner authority or is explicitly retired with a recorded disposition, and guide documents gain the persona drift validation or the PRD 47 requirement is maintained in place to match the accepted boundary.

</details>

### D-022 PRD 37 Mandated a Conformance Asset Home the Assets Router Never Admitted

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed by the user on 2026-07-06, post-W18 R9 wave: [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) R-REG-1 mandated the conformance asset home at `docs/assets/conformance/`, but the `docs/assets/` router — shipped upstream in `packages/docs/template/` and dogfooded at `docs/assets/AGENTS.md`/`CLAUDE.md` — enumerates exactly four reader-facing document families (`library`, `playbooks`, `artifacts`, `archive`) and bars state-like content from `docs/assets/`, so the two accepted contracts silently disagreed and the wave landed every conformance asset in a namespace whose own router did not admit it. The directory also conflated categories: the tuple registry is machine-validated data, the scenario specs are executable protocol, and the fixture Playbooks are compilation inputs — none is reader documentation. The user decided the fix is relocation, not router amendment: the family — tuple registry, scenario specs, fixtures, README, and future result records — moves to a new repo-root maintainer directory `conformance/`, a peer of `packages/` and `scripts/`, deliberately outside `docs/assets/` and outside `packages/`. The anti-drift goal R-REG-1 wanted is carried by the enforcement code (the fail-closed loaders, the R-TEST-3 asset-detection markers, the meta-verification and governance checks), not by directory proximity, and moving now is nearly free because zero result records exist. The relocation RESOLVES the router conflict — `docs/assets/` returns to exactly its four declared families — so the shipped and dogfooded assets routers need no amendment. | None; the relocation, the former PRD 42 change doc, and the register/PRD/guide/code sweep all landed in the same change. Future conformance evidence lands under repo-root `conformance/` only. |

**Issue**: former PRD 37 R-REG-1's mandated location (`docs/assets/conformance/`) contradicted the accepted `docs/assets/` router contract, which admits only the four reader-facing document families and bars state-like content — a contract-versus-contract conflict no register item recorded while the W18 R9 wave built on the path.

**Why it matters**: Two accepted contracts that silently disagree leave agents with no correct move — following either violates the other — and the conflation of machine-validated data, executable protocol, and compilation inputs with reader documentation erodes the namespace rule the router exists to enforce; left unfixed, the first committed result records would have hardened the wrong home into recorded evidence paths.

**Recommendation**: Relocate the family to repo-root `conformance/` while zero result records exist, record the current home in [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) and preserve the superseded location in requirement history, keep the R-TEST-3 markers failing on both the new home in shipped trees and anything reappearing under the old path, and treat dated designs, plans, completed backlog phases, and past history records naming the old path as historical evidence.

**To close**: The family lives at repo-root `conformance/` with code, tests, data files, guides, register items, and the PRD index updated; a revision change doc records the location change against former PRD 37 with change notes on every baseline that names the path; the assets routers are verified to need no amendment; and the full validation surface (CLI suite, build, `validate:defaults`, `smoke:pack`, path hygiene) is green over the new layout.

**Resolution**: Executed 2026-07-06 in one change. The move landed via `git mv` (history preserved) as `conformance/{tuple-registry.json,scenarios/,fixtures/,README.md}` with a minimal maintainer-local `AGENTS.md`/`CLAUDE.md` router stub (not dogfooded, not authored upstream). [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) records the revision — location only, R-REG-1's queryability and anti-drift intent unchanged — with `Superseded by` change notes on former PRD 37 (The Tuple Registry, Contracts and Data), PRD 20, and former PRD 33. Code followed: `CONFORMANCE_TUPLE_REGISTRY_PATH`, `CONFORMANCE_SCENARIO_SPECS_DIR`, `CONFORMANCE_RESULT_RECORDS_DIR`, the claim-surface declaration, and the governance sweep roots now name the new home, and the R-TEST-3 path detection (`isConformanceAssetPath` in `packages/cli/src/conformance/meta-verification.ts`, mirrored in `scripts/smoke-pack.mjs`) detects a root-level `conformance/` directory in any scanned shipped tree plus the family's distinctive subtree fragments at any depth while still failing anything under the retired `docs/assets/conformance` path, with basename and schema-identifier detection unchanged. The four claim surfaces, the developer conformance-lab and packaging guides, R-021/R-022 path mentions, and the PRD index were updated in place; the completed W18 R9 backlog gained a reconciliation usage note and its phase text plus past history records stay historical; the assets routers were verified to contain no conformance mention and were left untouched. Recorded in [the relocation history record](../../.make-docs/archive/history/2026-07-06-conformance-asset-relocation.md) with the full sweep disposition; validation green end to end.

### D-023 The First-Pass Conformance Scenario Specs Were Never Executable as Written

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed 2026-07-06 by projecting the committed W18 R9 P2 scenario specs into a hand-runnable operator walkthrough (the deliberately untracked `CONFORMANCE-RUN-codex-plugin.md`, a walkthrough generated for the superseded spec, since removed as previous-attempt waste) and verifying each step against the shipped code: three defects mean the specs cannot complete as written, so the four required first-pass scenarios — the product's honesty layer — were committed in a form no operator could execute. First, the ship step: the specs' `run package ship` commands carry no `--support-evidence-ref`, but the planner unconditionally raises a `missing-support-evidence` stop when no evidence ref is supplied, any stop makes the plan review-required, and `ship` aborts at the first stop before writing — the committed step text hard-stops every time. Second, the uninstall stage: the specs pin `make-docs setup remove --backup < /dev/null` under the `evidence-non-tty` transcript policy, but uninstall confirmation requires a TTY and the non-TTY run refuses with guidance to re-run with `--yes`, which the spec omits — the refusal is correct safe-by-default behavior, and the spec text cannot pass it. Third, the workspace steps omit the setup the ship step depends on: the packaging precondition attestations (network and model routing among them) appear nowhere in the spec's steps, and `ship` cannot proceed without `--precondition` flags or a `.make-docs/config.yaml` `packaging.preconditions` block, neither of which the spec provides or mentions — the spec silently assumes an environment it never establishes. This is the library-without-wiring pattern (D-021) recurring at the protocol layer as spec-without-execution: the specs passed every structural check because the R-TEST-2 runnability check asserts existence, bar-eligibility, registry linkage, fixture presence, and probeable preconditions — but no check ever projects a spec's command text against the real command surface, so "runnable" was verified structurally while the literal steps were unexecutable. Resolution direction (recorded as the close-bar direction, per the [W18 R13 conformance execution redesign](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md), tracked as R-028): scenario specs become executable-by-construction — a generated per-target kit with deterministic instrument scripts is the only projection of a spec into commands, derived from the same capability descriptors and registered command surface the product ships, so a spec that cannot execute fails at kit generation time rather than in front of an operator mid-session. Advanced 2026-07-06 at W18 R13 P1: the four superseded codex-* spec files are replaced wholesale by the `conformance/scenarios/packaging/` definitions, and the replacement step text is executable as written against the current CLI — ship steps carry `--support-evidence-ref conformance/tuple-registry.json#<tuple-id>` naming the exact registry tuple the session's evidence lands on, the non-TTY `setup backup`/`setup remove --backup` steps carry `--yes`, and a workspace-setup step writes the `packaging.preconditions` attestations into the fixture workspace's `.make-docs/config.yaml` before the ship step consumes them — with each fix attributed to this item in the step notes. The item stays open on its close bar: executable-by-construction, where the kit-generated projection is the only path from definition to commands and an enforcing dry-run executability check proves it, lands with the W18 R13 Phase 2 kit generator and the Phase 4 verification bar. Advanced 2026-07-06 at W18 R13 P2: the kit generator (`packages/cli/src/conformance/kit.ts`) makes executability a generated property in three layers — every emitted `make-docs run` command projects statically through the registry-derived resolver, the authored CLI adapters, and each operation's input schema (`adaptRunCliArgv`) with other `make-docs` commands projected through the real CLI parser (`validateMakeDocsCliArgv`); the definition's own workspace-establishment steps are executed, never re-transcribed, to materialize the session workspace; and every ship step is driven end to end through the operation core under the dry-run context via the shipped compiler and descriptors — failing generation closed, naming the definition, target, and unprojectable element with any created session artifacts removed, when a definition cannot project to an accepted, stop-free sequence. The three defect classes this item names are structurally impossible in generated output, asserted by tests over generated kits in `packages/cli/tests/conformance-kit.test.ts` (including generation of the full Codex first-pass suite): missing evidence refs and missing `--yes` confirmations fail the static projection, and precondition attestations are supplied by the kit's own workspace materialization. The generation dry run validated the approach by catching two further latent defects the structural checks had passed — the `conformance-skill-probe` fixture's `scenario-spec` reference prose parsed as a repository path, and all four definitions lacked the `make-docs setup --yes` establishment step their later steps assumed — both fixed in the committed definitions at scenarioVersion 2.1.0. Advanced 2026-07-06 at W18 R13 P3: the loop from a driven session to the registry closed with fail-closed ingestion (`packages/cli/src/conformance/ingestion.ts`) consuming the kit-generated projection this item's structural half produced — the executable-by-construction guarantee is now exercised end to end from generation through ingestion — and the walkthrough's three defect notes informed the human-only operator mode documented in `conformance/operator-modes.md`; the walkthrough itself — a generated artifact for the superseded codex-* spec — was subsequently removed as previous-attempt waste, its defect notes preserved in this entry. P3 does not touch this item's close bar: the enforcing meta-verification executability check and the register closure remain W18 R13 P4 work. Closed 2026-07-06 at W18 R13 P4 on the remainder of its close bar — the enforcing executability check runs in the standard suite and the register closure lands here; see the Resolution below. | Closed at W18 R13 P4. The wholesale replacement landed at W18 R13 P1 with the three defect classes absent from the committed definition text; the structural half landed at W18 R13 P2 (the kit generator derives every emitted command, so authored step text is never the executable projection); P3 exercised that projection end to end through ingestion; and P4 confirmed the enforcing dry-run executability check in the standard suite and closed the register item. The walkthrough's three boxed defect notes remain the evidence record, preserved in this entry; the walkthrough itself — a generated artifact for the superseded codex-* spec — was removed as previous-attempt waste, and the human-only operator mode is documented in `conformance/operator-modes.md`. |

**Issue**: All four committed first-pass scenario specs contain steps that cannot complete against the shipped CLI — a ship command the planner unconditionally stops, a non-TTY uninstall the confirmation gate refuses, and precondition attestations the specs assume but never establish — and the meta-verification layer certified them "runnable" because no check executes or parses the literal step text.

**Why it matters**: The conformance lab exists to prevent exactly this class of gap — files-written-equals-works — and its own protocol layer reproduced it: specs that verify structurally but fail operationally would have burned the first real-harness session on spec defects rather than harness findings, and every blocked-versus-broken distinction the lab's honesty rules depend on would have been muddied by failures that are neither.

**Recommendation**: Treat executability as a generated property, not an authored one: derive the executable projection (commands, flags, preconditions, confirmation handling) from the descriptors and the registered command surface at kit-generation time, keep the R-TEST-2 structural checks, and add an executability check that fails when a required scenario cannot project to a command sequence the current CLI accepts.

**To close**: The W18 R13 implementation replaces the committed spec forms with domain definitions plus generated target kits whose instrument commands are derived rather than hand-transcribed, a kit-generation dry-run proves each required scenario projects to an executable command sequence against the current command surface, and the three named defects are demonstrably impossible in the generated form — evidence refs, confirmation flags, and precondition establishment are supplied by the kit, not remembered by the operator.

**Resolution**: Closed at W18 R13 P4 on every clause of the close bar. Executability is a generated property proven by an enforcing dry-run check in the standard suite: `generateFirstPassConformanceKitSuite` generates all four required `packaging/*` definitions into a temporary session root as part of `packages/cli/tests/conformance-kit.test.ts`, and generation runs the full three-layer projection — every `make-docs run` command projected statically through the registry-derived resolver, the authored CLI adapters, and each operation's input schema (`adaptRunCliArgv`), other commands through the real CLI parser (`validateMakeDocsCliArgv`), the workspace materialized by executing the definition's own setup steps, and every ship step driven end to end through the operation core under the dry-run context — so a required definition that could not project to an accepted, stop-free command sequence fails the suite. The negative direction is proven directly against the real committed plugin definition: tests remove the `--support-evidence-ref` (defect class 1) and the uninstall `--yes` (defect class 2) and assert generation throws, and further tests reject an unprojectable command and an uncovered target. The three defect classes this item named are structurally impossible in generated output — evidence refs, confirmation flags, and precondition establishment are supplied by the kit's own generation and workspace materialization, never remembered by an operator — and W18 R13 P3 exercised the generated projection end to end through fail-closed ingestion. The reconciliation greps confirm no live surface carries the superseded unexecutable spec forms; the parked walkthrough's boxed defect notes remain the evidence record, absorbed as raw material into `conformance/operator-modes.md` and itself unmodified. Closed with the full CLI suite green (1060 tests across 62 files), `validate:defaults`, `smoke:pack`, and path hygiene green, recorded in [the W18 R13 P4 history record](../../.make-docs/archive/history/2026-07-06-w18-r13-p4-verification-and-reconciliation.md).

### D-024 The Mandated `.make-docs/conformance/` Transcript Home Contradicts the No-Repo-Run-Residue Principle

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed by the user on 2026-07-06 during the W18 R13 redesign round. [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and the W10 R5 lineage default raw run artifacts, transcripts, provider logs, and temporary workspaces to `.make-docs/conformance/` or `.make-docs/runs/conformance/`, and the W18 R9 wave carried the mandate forward per [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md): the `.gitignore` entry (`.make-docs/conformance/`), the default transcript pointer in `packages/cli/src/conformance/scenario.ts`, commentary in `registry.ts`, test-fixture transcript pointers, the developer conformance-lab guide, the plugin scenario spec's raw-artifact assertion, and the parked operator walkthrough all name it. But the W18 R7 run-state principle, completed by W18 R10 (PRD 35/PRD 38), removed run residue from repo-local `.make-docs/`: run state and work-execution evidence are canonical in the machine-level store with no in-repo copy, and `.make-docs/runs/` state files were migrated out and deleted. The transcript home is a second, ad-hoc `.make-docs/` family that regresses that principle — a gitignored-but-repo-local run-residue directory nothing manages or migrates — and it overloads "run": the registry's recorded-run noun, the `run` CLI command, Playbook runs, and the lab's operational sessions all collide on one word. User resolution (decision 5 of the redesign, per [the W18 R13 design](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md); tracked as R-028): the repo-local home is rejected; transcripts and evidence scratch live in the disposable lab-session workspace and are discarded with it by default, deliberately redacted-and-promoted evidence lands in the committed result record under `conformance/results/`, anything retained beyond the session goes to the machine-level store's lab area and never to repo-local `.make-docs/`; and the vocabulary decision names the operational envelope a "lab session" so "run" survives only as the registry's recorded-run term. The design owns the naming and the reconciliation inventory covering the `.gitignore` line, the code and test references, and the PRD 20/former PRD 37 revision path. Note the near-collision explicitly preserved: the compiled package's `.make-docs/conformance.json` conformance record (PRD 36) is an unrelated generated file inside distributables and does not move. Advanced 2026-07-06 at W18 R13 P1: the packaging blocked-record transcript pointer default moved off the repo-local home to `discarded-with-session` (`CONFORMANCE_TRANSCRIPT_DISCARDED_WITH_SESSION` in `packages/cli/src/conformance/scenario.ts`), the conformance test fixtures moved their transcript pointers to the lab-session forms, and the conformance README, its router stubs, and the developer conformance-lab guide now state the lab-session/machine-level-store homes instead of the repo-local default. Still open for the later phases: the `.gitignore` entry, the `.make-docs/conformance/` commentary remaining in `packages/cli/src/conformance/registry.ts`, the PRD 20/former PRD 37 raw-evidence-home clauses (owned by PRD 44 R-NAME through prd-change-management), and the full lab-session vocabulary and evidence-home mechanics on the execution surfaces. Advanced 2026-07-06 at W18 R13 P2: the live default is retired everywhere — the `.gitignore` `.make-docs/conformance/` entry is removed with the adjacent `.make-docs/runs/` store-migration entry explicitly preserved, the `scenario.ts` transcript-pointer default and the `registry.ts` commentary no longer name the old home (a grep for `.make-docs/conformance` over `.gitignore`, `packages/cli/src/`, and `packages/cli/tests/` returns no hits), and the lab-session vocabulary and evidence homes are code in `packages/cli/src/conformance/lab-session.ts`: deterministic date-target-outcome session ids, OS-temp default session roots never under a repository, the retained-session home `<store-root>/conformance-lab/sessions/<session-id>/` as a narrowly named location adding no store schema, and `transcriptLogPointer` validation accepting exactly two honest shapes — a store lab-area path or `discarded-with-session` — and refusing a pointer naming the rejected repo-local home with this item named in the refusal. Kit generation additionally isolates the machine-level store for its duration so a disposable session never registers itself in the operator's real store, and the compiled package's embedded `.make-docs/conformance.json` record remains the explicitly preserved near-collision, untouched. One cleanup item recorded: the previous attempt's untracked ~8KB `.make-docs/conformance/` probe residue from the earlier probe runs still existed locally at this point — waste from the superseded approach, removed in the P4 cleanup. Advanced 2026-07-06 at W18 R13 P3: ingestion consumes the lab-session vocabulary and homes this item established — a session's transcript pointer defaults to `discarded-with-session` and every ingested `conformance.result.v1` record's `transcriptLogPointer` is bound to the two honest shapes (a store lab-area path or `discarded-with-session`), so no ingested record can name the rejected repo-local home; the operator modes doc reinforces the same store-lab-area / disposable-session evidence homes throughout. P3 does not touch this item's close bar. Closed 2026-07-06 at W18 R13 P4 — see the Resolution below. | Closed at W18 R13 P4. The live-surface retirement was complete as of W18 R13 P2 and ingestion binds transcript pointers to the honest homes as of P3; P4 confirmed no live surface names the old home and closed the register item. The PRD 20/former PRD 37 raw-evidence-home clauses are revised through the prd-change-management path (PRD 44 R-NAME) rather than edited silently — dated designs, plans, and history records naming the old default stay historical — and the previous attempt's local probe residue was removed as part of the P4 cleanup. |

**Issue**: Two accepted contracts disagree again: PRD 20/former PRD 37 mandate a repo-local `.make-docs/conformance/` home for raw lab evidence while the W18 R7/R10 store architecture made "no run residue in repo-local `.make-docs/`" the system rule — and the mandated directory also overloads the word "run" across four distinct meanings.

**Why it matters**: The first operated lab session would have minted the regression into practice — a repo-local evidence pile that the store migration pattern says must not exist — and the "run" overload makes the lab's own honesty vocabulary ambiguous exactly where precision matters (a recorded run that advances a tuple versus an operational session that may end blocked).

**Recommendation**: Keep evidence scratch inside the disposable session workspace, promote deliberately into committed result records, use the machine-level store for any retained raw evidence, adopt "lab session" for the operational envelope, and retire the `.gitignore` entry and code defaults naming the old home in the same change as the PRD revisions.

**To close**: Implementation lands the D-024 relocation per the W18 R13 design: no code default, test fixture, live guide, or spec names `.make-docs/conformance/` as a current home, the `.gitignore` entry is retired, PRD 20 and former PRD 37 are revised through prd-change-management, and the lab-session vocabulary is in place on the live surfaces.

**Resolution**: Closed at W18 R13 P4 on every clause of the close bar. No live surface names `.make-docs/conformance/` as a current transcript or evidence home: the reconciliation grep over `.gitignore`, `packages/cli/src/`, `packages/cli/tests/`, and `conformance/` returns only the `packages/cli/src/conformance/lab-session.ts` code that REJECTS the old home and the docs that record its retirement. The sole `.make-docs/conformance.json` spelling is the compiled package's embedded conformance record (PRD 36) — the explicitly preserved near-collision — and the adjacent `.make-docs/runs/` `.gitignore` entry (the store-migration lineage) is preserved. The `.gitignore` entry was retired at P2, the `scenario.ts` default pointer and the `registry.ts` commentary moved off the old home, and the lab-session vocabulary and evidence homes are code in `lab-session.ts`: deterministic date-target-outcome session ids, OS-temp default session roots never under a repository, the retained-session home `<store-root>/conformance-lab/sessions/<session-id>/` as a narrowly named location adding no store schema, and `transcriptLogPointer` validation accepting exactly two honest shapes — a store lab-area path or `discarded-with-session`. Ingestion binds every `conformance.result.v1` record's pointer to those two shapes (P3), so no ingested record can name the rejected home. The PRD 20/former PRD 37 raw-evidence-home clauses are revised through prd-change-management by [PRD 44 R-NAME](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/44-conformance-lab-sessions-and-evidence.md), the dated designs, plans, and history records naming the old default staying historical. The previous attempt's untracked `.make-docs/conformance/` probe residue from the earlier probe runs was removed as part of the cleanup — it was waste from the superseded approach, not an operator task. Closed with the full CLI suite, `validate:defaults`, `smoke:pack`, and path hygiene green, recorded in [the W18 R13 P4 history record](../../.make-docs/archive/history/2026-07-06-w18-r13-p4-verification-and-reconciliation.md).

### D-025 Harness-Named Scenario Identity Bifurcates the Tuple-Dimension Model

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed by the user on 2026-07-06 during the W18 R13 redesign round. The four committed first-pass specs were named `codex-*` and each carried a `futureHarnesses` property listing `claude-code` and `pi` as future variants "not covered by this spec" — a copy-per-harness model in which covering a new harness means minting a new harness-named spec: harness-as-scenario-identity. That bifurcates the model the directory's own Scope paragraph states (conformance is not harness-specific; harness is exactly one of the eight tuple dimensions) and the registry implements: the scenario dimension names a user outcome while harness, model or provider, and runtime name the execution target, but the committed ids fuse outcome and target, so N harnesses times M outcomes would need N×M spec copies whose shared assertions drift independently — the exact duplication the tuple model exists to prevent. User resolution (decision 1 of the redesign, recorded as permanent direction, per [the W18 R13 design](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md); tracked as R-028): definitions by domain, evidence by target — scenario definitions become harness-agnostic and organize by scenario domain (`packaging` first, `playbook-runs` later), extending the committed Scope paragraph rather than replacing it; evidence and results organize by execution target; per-target execution knowledge is never authored into definitions but generated on demand into target-specific kits that consume the harness capability descriptors, which remain the single home of harness-specific packaging knowledge (PRD 36 R-CAP-2); and `futureHarnesses` is retired in favor of explicit per-target bindings whose absence for a harness is a reported gap, preserving former PRD 37 R-SCEN-2's absence-must-be-reported rule in the new shape. Closed 2026-07-06 at W18 R13 P1 per PRD 43 R-ORG-1..3 and R-SCHEMA-1..3 — see the Resolution below. | Closed at W18 R13 P1. Keep scenario identity domain-qualified and harness-free, keep every target-naming field inside a definition's `targets` bindings, and treat any future scenario-id change as a registry-and-checks reconciliation, never a file rename; the kit-generation and evidence-recording halves of the round continue under R-028 and D-023. |

**Issue**: The committed scenario specs encode the execution target in their identity (`codex-*` ids plus a `futureHarnesses` copy-per-harness property), contradicting the eight-dimension tuple model in which scenario is a harness-agnostic outcome dimension and harness is a separate target dimension — the same directory's Scope paragraph already states the correct model that the spec identities violate.

**Why it matters**: Left standing, every new harness multiplies the spec set and forks the shared outcome assertions, drift among the copies becomes undetectable by the existing checks, and the lab's organizing claim — evidence per tuple, not per harness — is contradicted by its own filenames before the first result record exists.

**Recommendation**: Reorganize definitions by scenario domain with harness-agnostic ids, carry target specifics in per-target bindings and generated kits fed by the capability descriptors, extend the README Scope paragraph with the domain axis, and treat scenario-id changes as a registry-and-checks reconciliation, not a rename.

**To close**: Implementation lands domain-organized harness-agnostic definitions with explicit target bindings; no spec carries a harness-named id or a `futureHarnesses` property; and the tuple registry's `plannedScenarios`, `REQUIRED_FIRST_PASS_SCENARIOS`, the meta-verification checks, the README, and the developer guide all reference the new ids in the same change.

**Resolution**: Closed at W18 R13 P1 per PRD 43 R-ORG-1..3 and R-SCHEMA-1..3, on every clause of the close bar in one reconciled change. The four `codex-*` specs are deleted and re-expressed as harness-agnostic `conformance/scenarios/packaging/<outcome>.json` definitions whose ids are domain-qualified outcome names with no harness token (`splitConformanceScenarioId` enforces the `<domain>/<outcome>` shape, and the `.strict()` schema in `packages/cli/src/conformance/scenario.ts` rejects top-level `harness`, `harnessExecution`, `registryTupleIds`, `futureHarnesses`, and `characterization` rather than ignoring them); everything that names a target lives in the per-target `targets` map (registry tuple linkage, harness execution mode, concrete precondition probes validated exhaustive-and-exact against the definition-level template, optional parameters, and the `discoveryKit` carrying the R-021 `resolvesProbe` linkage verbatim on the plugin definition's Codex binding), and an uncovered harness is a reported gap — `getScenarioTargetBinding` fails closed naming it, and the registry's scenario-absence notes state it — never implied coverage. The load-bearing consumers moved together: the registry's `plannedScenarios` values are domain-qualified with the loader regex rejecting unqualified ids (statuses and evidence byte-identical), `REQUIRED_FIRST_PASS_SCENARIOS` is re-keyed to the `packaging/*` ids with `REQUIRED_FIRST_PASS_TARGET` fixing Codex, the R-TEST-2 check verifies the Codex binding and its probe commands per required definition, the R-TEST-3 markers are verified (with a regression test) to survive the `scenarios/<domain>/` nesting, and the conformance README, its router stubs, and the developer conformance-lab guide reference the new model. The completion greps return zero live-usage hits for the four `codex-*` ids and `futureHarnesses` across `conformance/`, `packages/cli/src/`, and `packages/cli/tests/` — the only surviving spellings are the schema-rejection documentation and the tests that prove the rejection. Closed with the full CLI suite green (1019 tests across 59 files), `validate:defaults`, and `smoke:pack` green, recorded in [the W18 R13 P1 history record](../../.make-docs/archive/history/2026-07-06-w18-r13-p1-asset-reorganization-and-spec-migration.md); the kit-generation direction and the first committed per-target evidence continue under R-028 and D-023.

### D-026 The Uninstall Check Flags Make Docs-Managed Scaffolding as User-Authored Removals

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed 2026-07-07 by the first operated Codex lab session (Codex 0.142.5): ingesting the session reported `uninstall` NOT confirmed with "user-authored file(s) removed: AGENTS.md, CLAUDE.md, docs/AGENTS.md, … make-docs-lifecycle.playbook.md". Those are make-docs setup-managed scaffolding, not user-authored — the scenario's uninstall step runs `make-docs setup remove`, which removes the whole make-docs install, and the ingestion uninstall check's notion of "managed" was only the packaging placement roots (`.codex/plugins`, `.agents/plugins`, `.agents/skills`) plus `.make-docs/`, so every setup-managed file outside those was wrongly counted as a user-file deletion. Left standing, a legitimately-clean uninstall could never confirm on a real run. Closed 2026-07-07 — see the Resolution. | The uninstall instrument now captures the workspace's `.make-docs/manifest.json` managed-file set before removal, and ingestion recognizes those as managed; the make-docs manifest is the authority for managed-vs-user, so a genuinely user-authored deletion (a file absent from the manifest and outside the placement roots) still fails uninstall. |

**Issue**: The conformance uninstall honesty check counted make-docs setup-managed scaffolding (the AGENTS.md/CLAUDE.md files at every level and the shipped lifecycle playbook) as user-authored file removals, because it derived "managed" only from the packaging placement roots plus `.make-docs/` and not from the make-docs install manifest that actually records every managed file.

**Why it matters**: The uninstall stage exists to prove managed outputs are removed cleanly without deleting user files. A check that mislabels managed scaffolding as user files would fail every legitimately-clean uninstall the moment the scenario's `setup remove` step runs — blocking a real conformance pass and, worse, emitting a false "your files were deleted" signal that undermines the exact honesty guarantee the stage owns.

**Recommendation**: Consult the make-docs install manifest (the authoritative managed-file record), captured into the uninstall evidence before removal deletes the manifest, when deciding managed-vs-user — rather than approximating "managed" from the packaging placement roots alone.

**Resolution**: Closed 2026-07-07. The uninstall instrument's `before` phase reads the workspace's `.make-docs/manifest.json` and captures its `files` (and any `skillFiles`) as `managedFiles` into `before-inventory.json` — the manifest is itself deleted by `setup remove`, so it is read beforehand. `measureUninstallStage` in `packages/cli/src/conformance/ingestion.ts` now treats a removed path as user-authored only when it is in NEITHER the captured `managedFiles` set NOR under a packaging placement root NOR under `.make-docs/`, so make-docs scaffolding removals confirm uninstall while a genuine user-file deletion (a path absent from the manifest, like the copied fixture Playbook) still fails it. Proven by `packages/cli/tests/conformance-ingestion.test.ts` (managed scaffolding removal passes; a `src/my-notes.md` removal fails with the file named) and the `packages/cli/tests/conformance-kit.test.ts` instrument test (the `before` phase captures the manifest's managed set). Full suite green (1071 tests across 62 files).

### D-027 The Conformance Kit Runs Whatever `make-docs` Is on PATH, Not the CLI It Was Generated From

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed 2026-07-07 by the first operated Codex lab session: the kit's instruments invoke a bare `make-docs`, which resolved to a stale globally-installed 1.0.0-rc.1 binary predating the W18 R7–R13 work (no `package ship` verb, no `packaging:` config key, no v2 playbook support), so every Make Docs command in the session failed and the failure was misattributed to Make Docs itself rather than to the wrong binary. The trap was invisible: the stale global and the repo both reported version `1.0.0-rc.1` (nothing published or pushed), and the CLI had no `--version` flag to check. Two enabling gaps were fixed first — the CLI gained a `--version`/`-v` flag, and the package was bumped to `2.0.0-rc` so the current build is distinguishable — then the kit gained a preflight. Closed 2026-07-07 — see the Resolution. | Version match is necessary but not sufficient: two builds sharing an rc version string are indistinguishable by version alone. The recorded stronger follow-up is a behavioral registry-digest fingerprint (the operation surface the kit validated against) checked by the preflight; the version gate lands now because it catches the realistic stale-binary case that motivated the item. |

**Issue**: The kit is generated and validated against the repository CLI, but its instruments run whatever `make-docs` is on the operator's PATH. A stale or mismatched global install silently produces meaningless conformance results, and the failure reads as "Make Docs is broken" rather than "wrong binary."

**Why it matters**: The conformance lab's whole value is honest evidence about the current product. Running the kit against a different CLI than it was built for burns an operated session, misattributes the cause, and — because the version string alone did not distinguish the builds and no `--version` flag existed — gave the operator no way to notice.

**Recommendation**: Have the kit verify the `make-docs` it will invoke is the build it was generated from and refuse loudly on a mismatch, so a stale binary can never quietly corrupt a run; add a `--version` flag and a distinct version so the check has something to compare.

**Resolution**: Closed 2026-07-07. The CLI gained a top-level `--version`/`-v` flag reporting `readPackageMeta().version`, and the package was bumped to `2.0.0-rc`. Kit generation now emits `kit/instruments/preflight.mjs`, which runs `make-docs --version`, compares it to the manifest's `generationInputs.cliVersion`, and — on mismatch or error — writes `preflight.json` with `ok:false` and exits non-zero with `just install-cli` reinstall guidance; the rendered `session-steps.sh` runs it FIRST, before any setup or bar-stage instrument, and the session prompt names it as the first step. Ingestion additionally refuses (`ingestConformanceLabSession`) when `evidence/preflight/preflight.json` records `ok:false`, so a wrong-binary session cannot be ingested into a misleading `unsupported` record; absent preflight evidence (older kits) is not an error. Proven by `packages/cli/tests/conformance-kit.test.ts` (preflight emitted, runs first, refuses on a shimmed wrong-version `make-docs`, passes on a matching one) and `packages/cli/tests/conformance-ingestion.test.ts` (the ingestion guard). Full suite green (1071 tests across 62 files). The stronger behavioral fingerprint in the Follow-Up remains available if two same-version builds ever need distinguishing.

### D-028 Same-Day Kit Regeneration Collides on the Deterministic Session Root With No Ergonomic Reset

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Confirmed 2026-07-07 while operating Codex discovery sessions: regenerating the same scenario+target on the same day re-mints the identical deterministic session id (`<date>-<harness>-<outcome>`), so the default session root already exists and generation fails closed on R-KIT-2 ("already exists and is not empty"). The only workaround was hand-deleting the prior directory every iteration — friction on the exact inner loop discovery depends on. The `mintConformanceLabSessionId` disambiguator built for precisely this case was never wired to the CLI, and there was no in-place reset. Closed 2026-07-07 — see the Resolution. | The default temp path stays deterministic by design (readable, collision-averse retained-session store paths without a clock inside generation); the fix is opt-in escapes, so the fail-closed default that protects a session's un-ingested evidence is unchanged. Reusing a root in place (generating INTO leftover evidence) was rejected: it is exactly the stale-evidence contamination R-KIT-2 exists to prevent, so `--force` deletes-then-regenerates rather than merges. |

**Issue**: The lab-session id is a deterministic `<date>-<harness>-<outcome>` slug, so repeated same-day generation for one scenario+target reuses the same id and therefore the same default session root under `make-docs-conformance-lab/`. R-KIT-2 correctly refuses a non-empty root — a session must start fresh — but the generator offered no way to replace or sidestep the prior one, and the anticipated `disambiguator` parameter was never exposed on `conformance:kit`.

**Why it matters**: Discovery is inherently iterative: the operator regenerates the kit repeatedly as descriptor shapes and ground truth firm up. Forcing a manual `rm -rf` on every regeneration is friction that invites mistakes (deleting the wrong directory) or a temptation to weaken R-KIT-2's start-fresh guarantee — the guarantee that keeps a prior round's stale evidence out of a new session's ingestion.

**Recommendation**: Keep the fail-closed default (never silently overwrite a session that may hold un-ingested evidence), but add two opt-in escapes that both honor "always starts fresh": a `--force` that removes a lab-owned prior session in place and regenerates, and wire the existing `--disambiguator` so distinct rounds sit side by side. Make the R-KIT-2 error name both.

**Resolution**: Closed 2026-07-07. `conformance:kit` gained `--force` and `--disambiguator <slug>`. `--force` removes the existing root and regenerates fresh — guarded by `assertSessionRootForceRemovable` in `packages/cli/src/conformance/kit.ts`, which refuses any directory that is not demonstrably lab-owned (under `make-docs-conformance-lab/`, or carrying a generated `kit/manifest.json`), so a mistyped `--session-root` can never delete unrelated files. `--disambiguator` flows through `mintConformanceLabSessionId` into the session id and the default root so repeated same-day rounds get distinct readable ids; a non-slug disambiguator is rejected with a targeted message. The R-KIT-2 refusal message now names both escapes and this item. Both options thread through the single-scenario and `--first-pass-suite` paths. Proven by `packages/cli/tests/conformance-kit.test.ts` (`--force` replaces a superseded session leaving no stale evidence; `--force` refuses a non-lab directory; the no-force refusal names `--force`, `--disambiguator`, and D-028) and `packages/cli/tests/conformance-lab-session.test.ts` (a non-slug disambiguator is rejected). Full suite green (1075 tests across 62 files).

### D-029 W19 R1 Resource Topology and Router Authority Drifted

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Corrected and closed - 2026-09-02 | Commit `02002ba23` changed accepted authority from an always-local router skeleton with optional resource bodies to an optional whole-tree model. Commit `efebfa29` then reduced the installed documentation router and implemented that drift. Commits `40c4d231`, `e1bbec04`, `315dce5d`, `8763e9b`, and `2f36f72` corrected the authority, retired the unused content package, repaired the runtime, completed the package smoke proof, and set the owner-approved documentation-router line cap. | Keep the original closeout and correction erratum as historical records. Use the [corrective closeout](../../.make-docs/archive/history/2026-09-02-w19-r1-p4-router-recovery-closeout.md) as the current P4 proof. Resume P7 owner decision review at D-005 without authorizing implementation. |

**Impact**: A project with no selected resource bodies can lose the `.make-docs/system/` routing tree. Its `docs/` router can also lose required lifecycle, design, planning, PRD, work, risk, artifact, Persona, UAT, coverage, history, and formatting guidance. P7 therefore cannot trust its current P4 dependency proof.

**Corrective decision**: `.make-docs/system/<type>/` is the sole current resource tree for `contracts`, `prompts`, `references`, and `templates`. Configured-harness routers are always local at the project root, `docs/`, `.make-docs/`, `.make-docs/system/`, and each typed directory. Resource selection controls resource bodies only. Stable resource URIs do not change. Agents use a valid local body first and use `make-docs resource read <uri>` when the body is absent.

**Controls**: Treat legacy `.make-docs/<type>/system/` content only as migration input. Move or remove only content with verified managed ownership and matching trusted bytes. Preserve unknown, modified, mixed, or conflicting content for review. Keep router ownership separate from resource-projection ownership in the manifest and lifecycle plans.

**Closure proof**: Corrected authority and implementation are committed through `2f36f72`. Fresh install, reconfigure, legacy migration, modified-router, malformed-block, harness-selection, uninstall, build, validation, parity, instruction-router, and package smoke checks pass. Template, generated package, dogfood, and installed-project routers agree. Independent review found no unresolved defect. The [P4 corrective closeout](../../.make-docs/archive/history/2026-09-02-w19-r1-p4-router-recovery-closeout.md) proves the accepted correction without changing the old closeout or the correction erratum. P7 re-proved its P4 dependency at `2f36f72` and preserved `P7-AUTHORITY`, D-005, and P7-BUDGET. Its active baseline binds to the final closeout commit before owner decision review resumes at D-005.

### D-030 W19 R1 Documentation Surface Router Topology Was Omitted

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Corrected and closed - 2026-09-03 | The W19 R1 authority, runtime, tests, and P4 closeout did not enforce the full documentation-surface router topology. Commit `8f8a1bf2` corrected the authority and reopened P4. Commit `2f07b568` restored the required setup, reconfigure, migration, template, package, dogfood, and test behavior. Every configured harness now receives the unconditional foundation. The resolved effective profile and its dependencies add only the applicable capability-local routers. | Keep every prior P4 closeout and correction erratum as historical records. Use the [documentation-surface corrective closeout](../../.make-docs/archive/history/2026-09-03-w19-r1-p4-documentation-surface-recovery-closeout.md) as the current D-030 proof. Resume the P7 owner interview at D-005 without authorizing implementation. |

**Current path authority, 2026-09-09:** The controls and closure proof below record the 2026-09-03 correction. They remain historical evidence. W19 R4 now replaces its unconditional assets-root and separate artifact-home requirements under [D-032](#d-032-project-asset-consolidation-and-persona-discovery-remain-incomplete). D-030 is not reopened.

**Separate ownership**: D-029 remains closed as the system-resource router correction. D-030 owns the separate documentation-surface omission. It does not expand or rewrite D-029's historical claim.

**Commit roles**: `02002ba23` is the authority gap. `efebfa29` is the runtime and test regression. `315dce5d` is an incomplete runtime correction. `90b4fd8` is an incomplete P4 closeout.

**Prior impact**: Before this correction, fresh setup and reconfiguration could omit the unconditional `docs/assets/` router or omit capability-local routers at `docs/designs/`, `docs/plans/`, `docs/prd/`, and `docs/work/` when the matching document types were effective. They could also keep capability-local routers after the resolved effective profile disabled the matching type. The tree could keep managed routers below `docs/assets/`, which broke the accepted root-only decision. The P4 proof at `90b4fd8` was incomplete for this surface, so P7 paused again.

**Controls**: Preserve the existing managed-block ownership and conflict rules. Install the unconditional foundation for every configured harness. Add or remove capability-local routers only from the resolved effective profile and its dependencies. Resource projection controls bodies only. Keep `make-docs project surface ensure <archive|artifacts|assets>` and the `project.surface.ensure` operation valid. The `assets` target is idempotent when the `docs/assets/` root and routers are current. It may create or safely repair only that root surface under normal ownership rules when needed, and it never creates Persona or testing children. Do not infer another harness or router filename. Keep `.make-docs/archive/` and `docs/artifacts/` routers on demand. Keep `docs/assets/<persona-slug>/testing/` on demand and route it from the root-only `docs/assets/` router. Preserve unknown, modified, mixed, unowned, and conflicting content for review.

**P7 boundary**: `P7-AUTHORITY` remains accepted. D-005 and P7-BUDGET remain open. Persona, scenario, risk, and six-operation meaning remain unchanged. The P7 baseline and P4 dependency proof are refreshed at `2f07b568`. The owner interview resumes at D-005. P7 implementation is not authorized.

**Closure proof**: Authority and runtime agree on the exact router topology through `2f07b568`. The proof includes 1,287 CLI tests, 48 default checks, 118 focused independent-review tests, the build, the full package smoke pack, `git diff --check`, and the 25-line router cap. The external `Test-Agent` reconfigure added the expected 10 missing router files with no unrelated removal, and the next preview was a 26-file no-op. Independent review found no unresolved authority, migration, routing, or ownership defect. The owner accepted both correction candidates. The [final corrective closeout](../../.make-docs/archive/history/2026-09-03-w19-r1-p4-documentation-surface-recovery-closeout.md) records this proof without changing prior history.

### D-031 Migration State Remains in the Project Despite the Store Boundary

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed — accepted 2026-09-09 | The owner accepted the completed W19 R3 result and authorized its commit. Store-owned runtime state, package proof, verified live transfer, preservation evidence, and final fault checks satisfy this defect. | Retain the [P1 implementation evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md#implementation-evidence-running) and [closeout history](../../.make-docs/archive/history/2026-09-09-w19-r3-p1-store-state-closeout.md). W20 and W21 remain paused for the next interrupt package; do not start either wave. |

**Original issue**: Make Docs migration code uses `.make-docs/state/` for checkpoint receipts, a marker that stops legacy writes, and writer records. The installation manifest also remains project-local. These files belong to the CLI. They are separate from the deleted Phase skill's trackers. [PRD 38](38-global-store-and-project-state.md#the-boundary-principle-r-bnd) now requires all Make Docs installation and migration state in the Store. The earlier [P5 migration work](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/05-compatibility-quiescence-backup-and-migration.md) and [P6 Store work](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/06-global-store-evolution.md) explain the shipped split. Their completed evidence remains history. Their local-state instructions must not guide the repair. The Store schema journal records schema changes; it is not proof that every project migration receipt is already in the Store.

**Why it matters**: Removing the Phase skill does not stop the CLI from creating local operational files. Deleting those files alone does not fix the product behavior. Adding new Store tables without checking the existing journal could also duplicate state already held by the Store.

**Accepted repair**: Use the [Store state design](../designs/2026-09-09-store-owned-installation-and-migration-state.md), [W19 R3 plan](../plans/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-overview.md), and [single-phase backlog](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-index.md). Put required installation records, migration progress, receipts, locks, and recovery data in one Store service. Keep declarative identity/settings, project knowledge, work state, and backup file copies local under their content contracts. Transfer verified legacy records through the corrected CLI, then remove only the verified obsolete inputs. Do not manually remove the directory or create a renamed local state file. The drafting pass changed no runtime state. The approved implementation has since transferred this checkout through the corrected CLI; its evidence is in the P1 backlog.

**Closure evidence, 2026-09-09**: The owner accepted the result after package, fault, identity, legacy-transfer, and live-repeat evidence. The corrected CLI removed verified local operational inputs after Store read-back. Supported repeat setup kept the local state directory and manifest absent. Protected project content, backup copies, and prior Store rows retained their measured bytes. Final review closed the installation/tool-operation lock race; 23 focused tests passed, as did TypeScript and defaults 49/49. The refreshed installed CLI reports `ready`, an available Store, and no pending operation. Required Store failure remains a stop; optional capture failure permits ordinary work without fallback or false success. The accepted limits remain in the phase record. No unrelated W19 R1 defect is closed by this decision.

**2026-09-09 validation baseline**: PRD authority validation passes for 39 active PRDs. The defaults suite passes 45 of 46 tests. Its existing `consistency.test.ts:669` drift-list check expects D-001 through D-030 and fails on this already-present D-031. W19 R3 includes the test correction. This baseline is not permission to ignore a new failure.

**2026-09-09 implementation scope check**: The entry audit found that PRD 39 and tool uninstall still bundled Store deletion with binary removal, including `--yes`. [PRD 39 R-SELF-1](39-cli-command-model-and-operation-registry.md#tool-self-management-r-self) now agrees with [PRD 38 R-LIFE-1](38-global-store-and-project-state.md#backup-uninstall-and-upgrade-r-life): preserve the Store by default, require the separate explicit `--remove-store` choice, and apply reviewed cleanup safeguards. This remains within the existing defect and single phase. [Running work evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md#implementation-evidence-running) records verification. Package and owner acceptance were still pending at that scope check; the closure evidence above records their later completion. No live global uninstall or Store deletion was run during this scope check.

### D-032 Project Asset Consolidation and Persona Discovery Remain Incomplete

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W19 R4 implemented the consolidated shared/audience paths, fixed Persona defaults, CLI-free discovery, on-demand routers and Store-backed reviewed layout migration. The prior package, recovery and dogfood checks passed on 2026-09-09, but owner review found missed current Persona names in guide resources and related contracts. The bounded correction, eight-guide repair and final checks now pass. | Review the [implementation evidence](../work/2026-09-09-w19-r4-project-assets-and-persona-discovery/evidence.md) and [completed technical backlog](../work/2026-09-09-w19-r4-project-assets-and-persona-discovery/01-assets-and-persona-cutover.md) for owner phase acceptance. The owner accepted the corrected result and requested phase closeout and commit on 2026-09-09. The work backlog and history record closeout; the commit is the separate authorized next action. W20 and W21 remain paused. |

**Observed gap:** Earlier work changed documentation paths more than once. The [W9 asset move](../designs/2026-06-25-v2-documentation-asset-ia-hard-move.md), [W9 correction](../designs/2026-06-25-v2-library-and-archive-history-ia-correction.md), W19 recovery, and [D-030](#d-030-w19-r1-documentation-surface-router-topology-was-omitted) retain that lineage. D-030 proved its then-current router contract. It did not finish the consolidated shared-material home or CLI-free audience discovery now required by the owner. This is missed consolidation work, not a new product idea. Do not erase the prior decisions or imply that one historic path always governed every period.

**Impact before R4:** An unconditional assets root, the separate `docs/artifacts/` target, three former Persona defaults, and active old routers can send a fresh agent to the wrong home. The reviewed tree also contains obsolete empty system/template directories and real archive, Library, and Playbook content. Empty-directory removal alone cannot satisfy the requirement. Neither a blanket retained-path list nor a manual shell cleanup proves the result.

**Authority inventory:** PRDs 01, 02, 05, 06, 07, 09, 10, 14, 15, 17, 18, 21–25, 39, 45–47, and 49 contain affected active boundaries or downstream references. PRDs 04, 06, 09, 10, 16, and 25 also retain old local-manifest or removal wording. Correct that prose to the accepted R3 Store boundary; it is not evidence that the closed R3 runtime failed. The final package audit checks all active PRDs and leaves historical requirement entries and source references as provenance.

**Required result:** Defaults merge with custom configuration and reserve `project` as shared material. Short always-present documentation routing exposes defaults, config, and exact configured asset-router files. Fresh setup creates no assets directory. First content creates only needed paths and configured root routers. A permanent CLI preview/prepare/apply/verify path gives each legacy entry an exact reviewed destination and link disposition. It reuses the R3 Store journal and recovery service, supports verified manual or agent-assisted moves, stops on changed bytes or conflicts, and proves completion with no unexplained active legacy leftovers. Required CLI state cannot fall back locally; ordinary project work remains possible without CLI capture.

**Prior implementation result, 2026-09-09 (before the Persona-name correction):** The owner accepted the package at `532b29cf` and then authorized implementation. The public installed CLI moved 598 files through 1,418 reviewed path changes; independent read-back found zero errors. The operation recorded 2,211 link edits, 1,074 unchanged-link checks, four metadata updates and 42 explicit non-active exclusions. Repeat preview was unchanged, repeat apply was already complete, and the Store reported ready with no pending operation. The prior verified package SHA-256 is `90aa7b8afe9abeea1dd8427854d1a6070c9188fc573d54d0f6121fc83223c049`; package smoke passed and the final suite passed all 1,077 tests in 70 files. A fresh agent created the first shared, maintainer and custom-audience assets without the CLI, optional bodies or prior memory. The evidence report retains that prompt, transcript, outputs, final package byte comparison and review limits.

**Reopened gap, 2026-09-09:** The current guide filename, coverage prompt, default Persona table, history coverage labels and Q-009/Q-019 rows did not fully adopt the two-primitive contract. Q-014 also retained obsolete future-routing instructions. Preserve historical records and explicit custom Persona names; correct current defaults, source names and emitted output.

**Corrected result, 2026-09-09:** Current source names, defaults, coverage labels and closeout output now follow the two-primitive contract. Safe upgrade tests preserve edited former resources instead of deleting them. The corrected tar is `8b9d11d9b84d2961285f0e007c097191fcf2cae6411f5adfde6907b353cb6c6e`; source/build/extracted bytes match, install and package smoke pass, and public setup applied two generated resources, eight updates and two removals. Three remaining link targets were repaired through a reviewed Store operation. The corrected full suite passed all 1,087 tests in 71 files. A bounded audit covered all 19 current audience guides and corrected eight; final defaults passed 50/50, authority checked 39 PRDs and 867 links with zero diagnostics, path hygiene checked 84 managed files with no findings, and repeat layout was unchanged with no blockers. Original A4 bootstrap bytes match the corrected package. The prior 1,077-test result was insufficient to detect the gap and remains prior-build evidence only.

**Gate:** Technical implementation and evidence review are complete after correction. The earlier acceptance path was interrupted by the owner-found issue. The owner supplied renewed acceptance and authorized closeout and commit on 2026-09-09. The phase is closed. The implementation commit remains a separate authorized action. No qualified-human UAT or owner acceptance is inferred from automated results. R3 stays closed at `dabd0b36`; W20/W21 require separate resume authority after this interrupt is accepted as complete.

**Prior package validation baseline, 2026-09-09:** `make-docs run prd authority validate --target-root . --json` passes with no diagnostics. `npm run validate:defaults` passes 48 of 49 checks. Its sole failure is `packages/cli/tests/consistency.test.ts:669`: the exact drift-heading list stops at D-031 and rejects the newly added D-032. W19 R4 t12 must make the check append-safe while retaining existing-record, duplicate-ID, and link checks. The package does not change code to hide this baseline failure.

**Baseline resolution:** The drift-register test now permits appended valid IDs while preserving existing record names, sequence and duplicate checks. The original D-032-only baseline failure is resolved in the green final suite.

### D-033 W19 R6 Setup Uses Retired Dynamic Conformance Authority

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | P2 is superseded because it correctly implemented invalid dynamic conformance authority. P3 keeps the useful setup, config, Store, caller, receipt, and recovery parts and replaces the eligibility gate with source-owned static Codex and Claude Code adapters plus direct installed-product proof. | [W19 R6 P3](../work/2026-09-12-w19-r6-unified-setup-and-harness-access/03-static-harness-adapters-and-conformance-retirement.md) passes all ten hard close rules. Keep P1 and P2 as superseded history. |

**Issue:** The active PRD set required a dynamic support tuple, registry, scenario-kit, and lab-session model copied from the removed Playbooks subsystem. P2 exposed the defect because the production setup needed exact provider, model, runtime, and scenario facts that the normal product cannot know. The result made every method unavailable even when the installed harness had a safe native integration.

**Why it matters:** A person cannot complete the promised Codex or Claude Code Store-access setup. A rerun cannot create the missing facts. Unit and integration tests can pass while the installed feature stays unavailable. Make Docs is not release-ready on this surface.

**Recommendation:** Use source-owned static adapters for Codex and Claude Code. Each adapter declares its methods, native entries, allowed Store operations, plan/apply/verify/repair/remove behavior, blockers, and next actions. Carry exact caller and method identity through every native route. Keep resource list/read Store-free. Preserve project YAML and user-owned native config. Prove each shown method through the installed package in a disposable harness home.

**To close:** Pass every W19 R6 P3 hard close rule. Evidence must prove that the production path has no dynamic registry or tuple gate, only declared methods appear, project and native user content is preserved, Store access stays narrow, Store-free reads open no Store session, the package contains no retired registry or lab asset, all required Codex and Claude Code paths pass through the installed package, the setup and recovery matrix passes, Human Experience Review covers all six promises, and PRD, link, path, diff, package, CLI, MCP, and Store checks are green.

**Closed, 2026-09-15:** The [P3 evidence](../work/2026-09-12-w19-r6-unified-setup-and-harness-access/evidence.md) records the static authority correction, product cleanup, installed Codex and Claude Code results, accepted blocked state for Claude Code permission rules under A35, setup and recovery matrix, current automated checks, and agent-owned Human Experience Review. All six promises are `satisfied`. No explicit human acceptance gate applies. P3 and W19 R6 are complete.

Code anchors:

- `packages/cli/src/harness-access/registry.ts`
- `docs/work/2026-09-12-w19-r6-unified-setup-and-harness-access/evidence.md#real-harness-results`
- `packages/cli/src/harness-access/contract.ts`
- `packages/cli/src/setup-system.ts`
- `packages/cli/src/cli.ts`
- `packages/cli/src/operations/harness-policy.ts`

### D-034 Full Setup and `setup skills` Use Different Skills Interviews

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Full setup and `setup skills` use one source-owned Skills interaction model. Existing setup routes Skill changes before final review and preserves independent machine and project results. | None. [W19 R8 P1 evidence](../work/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/evidence.md) records the source, integration, exact-package, and Human Experience proof. |

**Issue:** The current full setup renders its Skills interaction in `packages/cli/src/wizard.ts`. The focused command renders another interaction in `packages/cli/src/skills-ui.ts`. The two public paths have different text and behavior. Full setup can also collect a changed Skill choice and reject it after the interview.

**Why it matters:** The focused command feels like a different product. A user can complete questions that the command cannot apply. Separate snapshot tests can pass while the two paths drift.

**Recommendation:** Keep one Skills interaction contract. Let each entry point supply the same effective manifest, saved selection, scope, harness support, and trust data. Limit only the focused command's final plan to Skill changes.

**To close:** Prove exact frame and key-result parity for fresh, existing, empty, all-selected, partial, cancel, and changed-selection states. Prove that an invalid Skill change is identified before final review and does not discard a verified independent setup subplan. Run the same cases through one exact extracted CLI package. Record the tested package identity and agent Human Experience Review.

**Resolution:** W19 R8 P1 passed the focused interaction, setup-subplan, exact-package, and Human Experience checks. `W19-R8-GATE-EXCEPTION-1` excludes only separate Performance Evidence projection failures and does not cover this finding.

Code anchors:

- `packages/cli/src/wizard.ts`
- `packages/cli/src/skills-ui.ts`
- `packages/cli/src/cli.ts`
- `packages/cli/tests/wizard.test.ts`
- `packages/cli/tests/skills-ui.test.ts`

### D-035 Setup Can Recommend a Recovery Action That the Recovery Command Rejects

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Setup inspects pending checkout state before editable questions. It derives resume or rollback from saved proof. An incomplete plan never offers resume. A proved no-effect rollback keeps project files and the installation ledger unchanged. | None. [W19 R8 P1 evidence](../work/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/evidence.md) records the recovery matrix, retained detail, and exact-package proof. |

**Issue:** The current write admission path tells every pending installation operation to preview resume. The recovery path blocks resume when `plan_complete=0`. The observed pending `setup.migration` record has no steps, equal before and after ledgers, and no active lock. The Store row also lacks a safe failure code and summary, so it cannot explain the first fault.

**Why it matters:** The user receives a command that cannot work after completing a long interview. The pending row then blocks normal setup and Skills setup. A maintainer cannot identify the first failure from durable state.

**Recommendation:** Read pending state before setup questions. Derive one safe action from plan completeness, steps, ledgers, lock state, and current file evidence. Retain a stable failure code, safe summary, failed stage, and last safe next action in the Store. Never store secrets, document bodies, or raw terminal output.

**To close:** Prove that incomplete plans do not offer resume, proved zero-effect rollback changes no project file or installation ledger, complete partial plans retain verified resume and rollback, changed content blocks mutation, failure detail survives restart, and CLI, JSON, MCP, status, setup, and recovery agree. Prove the same behavior from one extracted package before any real-project recovery.

**Resolution:** W19 R8 P1 passed the incomplete, interrupted, resume, rollback, retained-detail, and exact installed-package cases. `W19-R8-GATE-EXCEPTION-1` excludes only separate Performance Evidence projection failures and does not cover this finding.

Code anchors:

- `packages/cli/src/store/database.ts`
- `packages/cli/src/store/installation-state.ts`
- `packages/cli/src/cli.ts`
- `packages/cli/tests/installation-state.test.ts`
- `scripts/smoke-pack.mjs`

### D-036 Retired Plugin Product Leaves Live Product and Schema Surface

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Remove orphaned Make Docs plugin-product code and data surfaces. Do not preserve speculative compatibility only because old fields exist. First trace the complete live surface and select the smallest safe transition for the few known installations. Preserve user-owned native harness files without preserving a Make Docs plugin product. | Use [TD-001](../assets/maintainer/technical_debt.md#td-001-retired-plugin-product-surface) as the maintainer catalog entry. Prepare a bounded cleanup design and plan before code removal. |

**Issue:** Current authority says Make Docs has no general plugin product. The CLI still defines and processes plugin selection fields, plugin manifest and provenance data, lifecycle review output, audit output, plugin lifecycle tests, and the `marketplaceAutoRegistration` global setting.

**Why it matters:** This live but unsupported surface increases maintenance cost. It can mislead agents and people into treating a retired plugin product as current or planned behavior. It also makes later removal harder.

**Recommendation:** Inventory the full plugin-shaped runtime, schema, manifest, UI, audit, test, package, and documentation surface. Separate preservation of user-owned native harness files from Make Docs-owned plugin behavior. Remove new writes and display first when useful. Then remove unused code, types, tests, and settings. Use a clear one-time migration or explicit incompatibility error only where a known installation needs it. Do not keep an indefinite read path without evidence.

**To close:** Current code, schemas, manifests, lifecycle output, audit output, Store settings, package checks, tests, and product authority contain no Make Docs plugin-product surface. Any retained compatibility path has one known installation need, a removal condition, and a test. User-owned native files remain protected.

Code anchors:

- `packages/cli/src/types.ts`
- `packages/cli/src/profile.ts`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/lifecycle-ui.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/src/store/global-config.ts`
- `packages/cli/tests/plugin-lifecycle.test.ts`
- `packages/cli/tests/store.test.ts`

### D-037 Human Experience Review Creates a Default Owner Close Gate

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Keep Human Experience Review as required agent work. Make the normal human experience handoff optional. Human acceptance blocks completion only when accepted authority explicitly gives it a blocking gate effect. | [W20 R2](../plans/2026-09-15-w20-r2-human-experience-review-and-feedback-boundary/00-overview.md) updates current authority and shipped resources, reconciles active work, and proves the new default and explicit-gate cases. |

**Issue:** Current Human Experience authority makes the agent prepare a review and then requires an owner response before the agent can record an approved result. This turns a cross-cutting agent duty into a recurring owner close gate. The low-friction wording reduces the work needed to respond, but it does not remove the response requirement.

**Why it matters:** The process that should protect the human experience can interrupt the human's work and make routine closeout depend on ceremonial approval. It also conflicts with the testing rule that advisory human activity must not silently become a phase gate.

**Recommendation:** Separate three behaviors. Require the agent to review applicable promises and inspect the real surface when it is available. Give the person a short optional experience handoff for completed direct human-facing work. Require a human response only when the user, an accepted design or PRD, release authority, or safety authority explicitly defines a human acceptance gate.

**To close:** Current PRDs, upstream resources, package and dogfood copies, active W20 R0 and W19 R6 work, and focused tests all apply the new boundary. The normal path closes without an owner response. An explicit human gate still blocks its named scope. Historical W20 R0 and W20 R1 evidence remains unchanged.

**Closed, 2026-09-15:** W20 R2 updates PRDs 14, 49, and 50; eight upstream resources; package and dogfood copies; and the active W20 R0 P5 and W19 R6 P3 records. Focused tests prove agent review, optional feedback, explicit human gates, proportionate `indirect` and `none` cases, bounded insufficient evidence, and later-feedback handling. W19 R6 closes without an owner response. Completed W20 R0 and W20 R1 evidence remains unchanged.

Code anchors:

- `docs/prd/49-human-experience-standard-and-intent.md`
- `docs/prd/14-lifecycle-workflow-and-coverage-passes.md`
- `docs/prd/50-proportionate-testing-and-human-centered-validation.md`
- `packages/docs/template/.make-docs/system/contracts/human-experience-contract.md`
- `packages/cli/tests/human-experience-resources.test.ts`
- `packages/cli/tests/human-experience-propagation.test.ts`

### D-038 Setup and Store Access Form a Closed Recovery Loop

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W22 R0 P7 remains closed. W22 R0 P8 now covers the authentic schema-1 router transition. Exact legacy whole-file hashes govern ownership before V2 managed-block rules apply. | Keep the fail-closed boundary and the authentic legacy regression contract. Treat a new setup loop or ownership failure as new counterevidence. |

**Issue:** Full setup can ask for machine MCP, Skills, and resources and then reject an existing project's Skill change without applying any valid independent setup. Focused machine setup can label MCP methods available and later block them because it cannot verify the active packaged executable. The verifier rejects a symbolic-link launch path before it resolves the declared package bin, drops the exact error, and recommends reinstall. A normal global npm install creates the same link again. Agent guidance can then ask for a method already selected or stop the whole task when only one Store-backed operation is unavailable.

**Why it matters:** Setup is the supported path that grants Store access. The same Store and harness access is then treated as a prerequisite for repair and agent work. A person can repeat setup or reinstall without reaching a different state. A safe scoped refusal becomes a permanent product and task stop.

**Recommendation:** Treat launch path and verified package binary as separate facts. Apply machine, project, Skills, and resource setup as independent reviewed subplans. Distinguish `store-not-configured`, `store-unavailable`, `store-unsafe`, and `store-denied`. Stop only the affected Store-backed operation. Continue Store-free work. Let an active agent task refresh access and retry only that operation. Add a bounded generic MCP profile and reachable help. State that W19 R8 remediation does not require Store, MCP, harness receipts, Store-backed lifecycle state, or successful setup.

**To close:** Prove a normal package-manager link verifies the exact package bin while unsafe links remain blocked with exact detail. Prove one subplan failure does not erase another verified result. Prove no-Store projects keep Store-free behavior. Prove all four Store access results and one exact action across human, JSON, MCP, and agent output. Prove mid-task first-party and generic MCP setup, access refresh, one-operation retry, upgrade from v1 and early v2, interrupted setup, repeat setup, and W19 R7 recovery cases from one exact installed package with no repository available.

**Prior resolution, now narrowed by the reopened evidence below:** W19 R8 P1 passed all stated close cases against the recorded package candidate. `W19-R8-GATE-EXCEPTION-1` excludes only separate Performance Evidence projection failures and does not cover this finding.

**Reopened issue, 2026-09-22:** A current installed CLI matched the repository build but still formed a closed command loop in a different accepted state. Full setup reviewed a schema 3 to schema 6 compatibility bridge, attempted machine setup first, and directed the person to system setup. System setup could not apply the reviewed bridge and directed the person back to full setup. Neither command changed the failed prerequisite. The Store remained on schema 3, the managed Codex entry remained drifted, and new Claude Code MCP intent was saved before the machine change succeeded.

**Reopened recommendation:** In full setup, apply and verify the reviewed Store bridge before any dependent Store-backed machine step. Keep direct system setup callable without the Store or MCP route that it creates or repairs. Persist new harness intent only after its required prerequisite and owned machine change can complete. Derive the next action from the exact failed condition and reject reciprocal command directions.

**Reopened close condition:** The exact supported schema 3, drifted Codex MCP, newly selected Claude Code MCP, and reviewed project fixture must reach one current Store and verified result without reciprocal commands, hidden partial intent, manual database edits, or unreviewed project changes. Human and JSON results must agree. Failure, interruption, retry, and repeat must preserve data and one safe next action. One exact installed package must pass the same contract on Windows, macOS, and Linux.

**Latest installed counterevidence, 2026-09-22:** Installed `2.0.1` restored the unfinished operation for the current project and received separate computer and project approvals. Machine setup then stopped because an installation operation was pending under a different checkout in the shared Store. The current target read back as `ready` with no pending operation. The machine guard treated all project operations and project locks as global conflicts. The output then directed the person to project-state recovery for the wrong target state. The same flow used the malformed prompt `Apply the reviewed This computer changes?`.

**Latest bounded correction:** Scope installation-operation and project-lock conflicts to the exact target checkout. Keep machine-wide tool operations global. Preserve all unrelated project work. Rebuild the computer plan after a Store prerequisite changes Store state. Show and reapprove a changed computer review. Read the current target before recovery guidance. Use `Apply the reviewed changes to this computer?` for computer approval.

**Latest close condition:** In one shared Store, leave an unrelated checkout in recovery-required state and prove that plain setup can restore or resume the current target, apply its reviewed computer work, and preserve the unrelated operation unchanged. Prove that a changed post-Store computer review requires another approval. Prove that a ready target with no pending operation never receives project-state recovery guidance. Repeat the exact installed result on Windows, macOS, and Linux before another live closeout claim.

**P8 installed counterevidence, 2026-09-23:** The repaired `2.0.1` CLI completed plain setup in the Make Docs project. In North Atlantic BuildOS, setup reviewed a `modified-v1` plan and explicit router conflict choices, but apply rejected the same plan as `ambiguous-ownership`. A separately reviewed `setup remove --backup` then removed 67 manifest-owned files, preserved 12 project-owned paths, created 67 verified backup copies, kept the existing project and checkout identities, and left no pending operation or lock. Plain setup from that completed state classified the tree as `missing-manifest-recognizable`. It treated 52 router files inside `.make-docs/backup/**` and 36 unrelated active BuildOS routers as ownership collisions. It required an explicit `backup-and-reinstall` flow that the public CLI does not expose.

**P8 decision:** Inactive backup roots are not part of the active installation surface. Router ownership is exact-path and evidence-specific. Only router paths that the reviewed plan can change enter ownership review. A shared target router remains project-owned outside its exact Make Docs managed block. A completed reviewed removal and verified backup for the same checkout form the trusted handoff into a new plain-setup install plan. The flow preserves the project and checkout identities and does not add a broad force, reset, detach, quarantine, or repository-cleaning command.

**P8 close condition:** Reproduce the completed-removal state in isolation. Prove that backup routers and unrelated non-target routers do not block setup, target router changes preserve all non-Make-Docs bytes, malformed target markers stop before operation creation, and plain setup reaches one reviewed reinstall action without an unavailable command or manual Store edit. Prove that exact legacy resource records restore the prior resource selection, unknown intent requires an explicit interactive or command-line choice, and the before-manifest preserves disabled capabilities instead of applying fresh defaults. Prove that the first reinstall recreates each proved surface router and that immediate repeat setup has no project change and only no-op file actions. One exact package must pass this contract on Windows, macOS, and Linux. After separate owner approval, the same candidate must complete the current North Atlantic BuildOS setup while preserving its resource selection, surface routers, backup, project-owned router content, project identity, checkout identity, and a clean terminal Store state.

**Closed, 2026-09-23:** The authentic schema-3 fixtures prove the older-package and completed-removal transitions, including resource-selection recovery, surface-router recreation, disabled-capability preservation, explicit review for unknown intent, and immediate repeat convergence. Pull request #15 head `9e57667a0329324fa7e437c4f84422e2b33c51de` passed the source and installed-package contracts on Ubuntu, macOS, and Windows in Platform Safety run `35932516304`. The exact `@brucewaynedecoy/make-docs@2.0.1` package had SHA-256 `ec5bb32e962bb7c35fa47e47c40007b241ea8db75d0b845da926375ae34d142e`. The approved live North Atlantic BuildOS setup completed with status 0, preserved the project and checkout identities, left the Store `ready` with no pending recovery, preserved the backup and project-owned router content, and made no project file change. The live final run began from an already-current `2.0.1` state, so it proves final-candidate normal setup and repeat convergence while the authentic fixtures retain responsibility for the initial legacy transition. The owner approved P7 and P8 closeout on 2026-09-23.

**Reopened counterevidence, 2026-09-24:** Videos Matter contains an authentic `0.1.0` schema-1 installation. All 71 manifest-managed files match their legacy whole-file hashes. Its 26 router files predate V2 managed-block markers. Compatibility review labels those exact legacy files malformed and apply rejects the reviewed `modified-v1` plan as `ambiguous-ownership`. The current synthetic `modified-v1` fixture installs current V2 files before it changes the manifest schema, so the prior proof does not cover this file form.

**Reopened decision:** Interpret router ownership under the source manifest schema. An exact schema-1 whole-file hash is trusted legacy ownership. Missing V2 markers are expected only in that exact legacy state. Hash mismatch and partial, malformed, duplicated, nested, or contradictory V2 markers remain hard stops before operation creation. Plain setup must convert the exact legacy router through one reviewed upgrade and make immediate repeat a no-op.

**Reopened close condition:** Use an authentic older-package fixture with actual schema-1 manifest and router bytes. Prove a direct one-command upgrade, an immediate all-no-op repeat, state preservation for every blocked case, and one exact installed candidate on Windows, macOS, and Linux. After separate owner approval, run the same candidate in Videos Matter and verify preserved project content, stable project and checkout identities, verified backup evidence, a clean Store state, and no project change on immediate repeat.

**Authority gate:** The owner approved this product-authority and backlog update and its commit on 2026-09-24. The owner later approved implementation, exact-candidate installation, the live Videos Matter setup, final closeout, and pull-request merge.

**Final closure, 2026-09-24:** Pull request #16 head `abddd1fe8258a11e4f621e6e1314e6d72a358d4d` produced exact package `@brucewaynedecoy/make-docs@2.0.2` with SHA-256 `615b09efe987fbbb63f95c505a598381f4c50001357402581bf530ebb7948007`. Platform Safety run `36032340715` passed the comparable source, package, Ubuntu, macOS, Windows, installed-package, and final-comparison gates. The approved live Videos Matter correction kept project `d02d0820-8ca1-4caa-af52-5f81d6dc5ca6` and checkout `3d7f3bfe-8a98-4231-82c1-647649dfdda7`, preserved the protected project-content digest and verified backup evidence, left the Store `ready` with no pending operation, restored the two required surface routers, and made immediate repeat setup report 26 of 26 files current and zero planned changes. The authentic `0.1.0` fixture and the exact three-platform installed contract prove the direct schema-1 transition because the final live candidate began from the post-initial-upgrade state. No reset, hidden command, manual Store edit, or unrelated-router movement was used. P8 and D-038 are closed. W22 revision closeout, publication, and release remain separate.

Code anchors:

- `packages/cli/src/harness-access/contract.ts`
- `packages/cli/src/setup-system.ts`
- `packages/cli/src/cli.ts`
- `packages/cli/src/wizard.ts`
- `packages/cli/src/skills-ui.ts`
- `packages/cli/src/operations/harness-policy.ts`
- `packages/cli/src/store/bootstrap.ts`
- `packages/cli/src/store/installation-state.ts`
- `packages/cli/src/compatibility.ts`
- `packages/cli/src/migration.ts`
- `packages/cli/tests/cli.test.ts`
- `packages/cli/tests/p6-global-store-lifecycle.test.ts`
- `docs/plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/07-setup-bridge-order-and-recovery-loop-repair.md`
- `docs/work/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/07-setup-bridge-order-and-recovery-loop-repair.md`
- `scripts/smoke-pack.mjs`

### D-039 Durable File Identity and Broad Store State Exceed the Accepted Model

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W22 R0 D1 through D3 accept repository-owned project identity, Store-owned checkout identity, minimum last-applied state, and no durable device or inode identity. | Keep the schema, migration, move, update, interruption, and platform cases as regression coverage. |

**Issue**: Current checkout rows persist `root_device` and `root_inode`, and current installation ledgers mix desired selections, provenance, and applied ownership. Those forms exceed the accepted field-level authority and identity model.

**Why it matters**: A remount, clone, worktree, move, or package change can block valid work or make two state homes appear authoritative. A repair can then change the wrong identity or ownership record.

**Recommendation**: Keep project id in the repository, keep one Store checkout id per clone or worktree, make root path mutable lookup data, use device and inode values only inside one live verification window, and migrate broad ledgers to the minimum last-applied ownership fields in PRD 38.

**To close**: The target schema and writers pass move, clone, worktree, remount, path-case, package-update, conflict-stop, resume, rollback, and Store-loss tests on Windows, macOS, and Linux. No current writer persists device or inode as identity or writes a broad old-form ledger.

**Resolution**: W22 R0 P3 removed durable device and inode identity from the target platform and checkout model. P5 schema 5 stopped active writes, preserved old values as bounded history, and proved conversion and rollback. P6 workflow 35483206273 passed the same required source safety matrix and one exact installed package on Windows, macOS, and Linux.

### D-040 Harness Receipt History Is Still Coupled to Current Access Proof

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W22 R0 D4 accepts receipts as history and current per-call proof across adapter, method, executable where applicable, owned native entry, operation, machine approval, and project approval. | Keep current and stale receipt, per-operation admission, native-entry, Store-free, repair, and removal cases as regression coverage. |

**Issue**: Current access checks and receipt records still carry exact package and executable facts in forms that can be mistaken for current caller authority. Generic MCP exposure can also be mistaken for admission of every server tool.

**Why it matters**: A copied or stale receipt can outlive the executable, native entry, scope, permission, package, or operation it described. Broad server exposure can then bypass per-operation policy.

**Recommendation**: Verify current caller facts at call time, keep receipts as audit history, keep machine and project approval separate, and apply current accepted registry policy per operation. Let the admitted generic MCP set expand, contract, or consolidate only through approved product work.

**To close**: Current and stale receipt cases, executable and native-entry drift, separate approval changes, generic MCP identity, per-operation admission, rotation, repair, removal, and scoped-stop behavior pass through one exact installed package. Store-free operations require no receipt or harness access.

**Resolution**: W22 R0 P4 separated machine approval, project approval, live caller proof, native-entry ownership, and per-operation admission. P5 retained old receipts as history without using their package hashes as current authority. P6 workflow 35483206273 passed the required harness, MCP, Store-access, repair, removal, and resource source matrix on all three hosts, then passed the exact installed package for Store-free resource reads and the selected native Skill lifecycle.

### D-041 Core Platform Parity Is Broader Than Current Windows Proof

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W22 R0 D7 requires full Windows, macOS, and Linux parity for core Store, identity, setup, recovery, resource, CLI, machine-readable, and MCP capabilities. The support matrix records evidence and cannot narrow scope. | Keep the three-host source and installed-package matrix as the required regression gate. |

**Issue**: Operating-system rules remain spread across Store, harness, resource, and file-mutation code. Windows native launch and several real-host recovery paths do not yet have the proof required by the accepted support target.

**Why it matters**: Unit tests or one working host can hide a path, lock, process, atomic-write, executable, or recovery failure on another supported host. An evidence gap can then become an accidental product-scope cut.

**Recommendation**: Route all host behavior through one typed platform service. Treat every missing core capability as a defect unless the owner approves a time-bounded exception with a repair phase and measurable end condition.

**To close**: One exact package candidate passes the full core capability and recovery matrix on real Windows, macOS, and Linux hosts with the source repository unavailable. Public support text matches the same passing matrix and no unapproved parity gap remains.

**Resolution**: P6 workflow 35483206273 installed the same package candidate into isolated Windows, macOS, and Linux environments. Each host passed the required source safety matrix and the same installed public contract. The final comparison passed with no platform exception or reduced parity claim.

### D-042 PRD Authority Validation Reads Unrelated Structured Evidence

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [W18 R16 source-scope design](../designs/2026-09-26-prd-authority-source-scope.md) defines supported Markdown authority sources. P1 removed the project-wide structured-file read and added a file-access regression. P2 aligned upstream, dogfood, and packed guidance. The [full-project report](../work/2026-09-26-w18-r16-prd-authority-scan-scope/evidence/2026-09-26-north-atlantic-authority-report.json) passed with zero structured files scanned. | None for this defect. A future structured authority source needs its own product requirement. |

**Issue**: `prd.authority.validate` enumerates JSON, JSONL, YAML, and YML across a project and reads each selected file before it knows whether the file can state current PRD authority. A reported run included large stored test evidence and ended without an authority report.

**Why it matters**: Unrelated evidence can cause a time or string-size failure. A user then cannot tell whether the active PRD set passed validation.

**Recommendation**: Select only product-defined authority sources before reading. Keep the current Markdown checks. Add a standalone structured source only after its path and schema are defined in product authority.

**To close**: The validator and shipped guidance match [PRD 39](39-cli-command-model-and-operation-registry.md). Tests prove that unrelated structured evidence is not opened. A full run against the reported project shape returns an authority report, and any remaining failure has a separate recorded cause.

**Resolution**: Closed by [P1](../work/2026-09-26-w18-r16-prd-authority-scan-scope/01-validator-selection-and-regression.md) and [P2](../work/2026-09-26-w18-r16-prd-authority-scan-scope/02-guidance-and-project-proof.md). The full North Atlantic BuildOS run returned `passed` in 17.79 seconds with no diagnostics. The P1 regression shows that unrelated structured evidence is not opened. D-043 tracks the separate Markdown evidence scan.

### D-043 PRD Authority Validation Reads Stored Markdown Evidence

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [W18 R16 P3](../plans/2026-09-26-w18-r16-prd-authority-scan-scope/03-markdown-evidence-source-selection.md) selects working Markdown by canonical document path or an exact custom path declared in project config. It then checks bounded frontmatter before an eligible body read. Directory names and copied headers do not establish source role. | The corrected validator, tests, shipped guidance, and [full-project report](../work/2026-09-26-w18-r16-prd-authority-scan-scope/evidence/2026-09-28-north-atlantic-authority-final-report.json) complete the P3 proof. |

**Issue**: `markdownFiles` recursively selects every Markdown file under `docs/`. The validator reads each selected file before checking for authority contexts. The [North Atlantic BuildOS report](../work/2026-09-26-w18-r16-prd-authority-scan-scope/evidence/2026-09-26-north-atlantic-authority-report.json) counted 73,372 Markdown files. A [read-only path count](../work/2026-09-26-w18-r16-prd-authority-scan-scope/evidence/2026-09-26-north-atlantic-markdown-path-counts.txt) found 73,242 of them under one plan's `implementation-evidence/` directory. These are stored evidence files, and no current product rule names that directory as an authority source.

**Why it matters**: The full run passed, so this scan did not block the P2 check. The broad read still spends work on stored evidence and could face a separate size or time limit in another project.

**Recommendation**: Select working documents from Make Docs path shapes and exact declared custom paths. Read a bounded YAML header after path selection. Keep selected older documents without frontmatter in scope. A stored copy does not become a current source because it carries the same `kind` and `status`. The P3 candidate that prunes two named directories passed one project run, but that result does not prove the revised rule.

**To close**: [PRD 39](39-cli-command-model-and-operation-registry.md), [PRD 24](24-project-configuration-and-convention-overlay.md), the validator, and shipped guidance state the same source rule. Tests prove that stored copies are not entered or read regardless of their directory names; selected standard, custom, and older documents keep the intended authority checks; invalid custom declarations fail; and validation works without Store access. A fresh full-project run proves the revised selected set and returns an authority report.

**Closeout evidence**: The focused authority and config tests passed all 36 cases. The default consistency, link, and package safety tests passed all 53 cases. The built validator passed against this Make Docs checkout and the North Atlantic BuildOS project. The [North Atlantic report](../work/2026-09-26-w18-r16-prd-authority-scan-scope/evidence/2026-09-28-north-atlantic-authority-final-report.json) counted 6 numbered PRDs and 89 selected Markdown files with no findings. Its [run record](../work/2026-09-26-w18-r16-prd-authority-scan-scope/evidence/2026-09-28-north-atlantic-authority-final-run.txt) records the read-only project check and its limits.

### D-044 Local History Router Gives Retired Paths

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Use the current archive router and history contract for P1. Do not write history to the retired assets path. The finding is limited to the local nested router. It does not reopen the prior package proof. | Check the nested router's ownership and installed source before any repair. Repair needs its own setup or resource authority. |

**Issue**: During W25 R0 P1 on 2026-09-30, the local [history router](../../.make-docs/archive/history/AGENTS.md) still named `docs/assets/archive/history/` and retired contract and template homes. Those old resource paths put the resource type before the system segment. The linked local router retains the exact old text. The current [archive router](../../.make-docs/archive/AGENTS.md), [history contract](../../.make-docs/system/contracts/history-record-contract.md), and [history template](../../.make-docs/system/templates/history-record.md) use `.make-docs/archive/history/` and `.make-docs/system/` resource paths.

**Why it matters**: A future agent can put a new history record in a retired home or read obsolete contract paths.

**Recommendation**: Follow the current explicit history contract for project records. Preserve the local nested router until its ownership and safe repair route are known. Do not edit installed system assets as part of P1.

**To close**: Prove the local router's owner and current source. Use an authorized repair to remove the conflicting current instruction or mark preserved legacy text as inactive. Confirm that new history records use the current path. [D-032](#d-032-project-asset-consolidation-and-persona-discovery-remain-incomplete) retains the prior consolidation proof. This finding does not claim a new package or migration test failure.

### D-045 Wave Actions Name a Different Goal Than the Owner Requires

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Both wave controls send a prompt to the original connected agent chat. Explain gives background on captured facts, findings, inferences, and actions. Work resolves inferred status and/or implements captured recommended action. Neither creates another task. | Retain exact final package and actual connected-chat outcomes. Overall P7 acceptance remains separate. |

**Issue**: The live page named its controls “Review this wave” and “Start a new Codex task.” Current product text also required a task prompt, separate-task creation, and a server resolver. The owner's 2026-10-08 correction defines explanation and work in the connected chat instead.

**Why it matters**: Wrong product text can make agents challenge the intended work or disable a required control because an unrelated host action is unavailable.

**Recommendation**: Keep the approved icons and positions. Use the approved accessible names “Explain this wave” and “Work on this wave.” Keep strict V1 wire identifiers as compatibility names with their corrected meanings. Remove resolver and task-creation machinery. Keep source text as data and retain exact identity and duplicate checks.

**To close**: Prove current [PRD 51](51-backlog-review-and-reporting.md), shipped instructions, fixed requests, and actual agent output in one exact installed version. A message receipt or draft alone cannot close this gap. See the [current W25 work state](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/00-index.md#current-state). Exact receipts remain in the separate local P7 recovery summary.

**Resolution**: Final repair-1 version 2.0.4 carries the approved names and corrected shipped instructions. Both actual fixed messages reached the original connected chat, passed own-open and fresh-source checks, and produced their scoped agent outcomes. Explain supplied background. Work completed the captured read-only evidence review. No new task was created. Exact package and outcome receipts are in the single recovery summary.

### D-046 Accepted Live Open Did Not Display the Report

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Actual Codex display of the complete report is proved on final repair-1. An accepted tool receipt alone remains insufficient. | Retain selected-host proof and launch path. Final-installed accessibility remains a separate P7/A58 gap. |

**Issue**: The saved Codex open accepted a complete 73-record report. The expanded app displayed “No report is loaded.” The source checks and native receipt did not establish visible delivery.

**Why it matters**: The user cannot use the promised live backlog. Button and refresh claims depend on a loaded checked report.

**Recommendation**: Trace script start, host connection, result receipt, report validation, and rendering with bounded errors and byte counts. Use Codex first. If a small standard app also fails there, qualify the same package in Claude Desktop and retain the Codex limit as a separate claim.

**To close**: The actual installed app displays the complete real report in the named proved host. See the [current W25 work state](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/00-index.md#current-state). The exact package and launch path remain in the separate local P7 recovery summary. Keep unproved host support limited.

**Resolution**: Final repair-1 version 2.0.4 displayed all 73 records in the actual Codex app. The native trace verified transport length/hash, strict validation, and render acceptance. The All filter showed 73 of 73, and Data retained complete report detail. The exact candidate and runtime are in the single recovery summary. This closes the named delivery blocker only. It makes no other-host, full accessibility, performance, release, or W25-closeout claim.

### D-047 Normal W25 Connection Refuses Store Cache Access

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted macOS Codex connection uses the reviewed W26 Store path. The 2.0.5 package passed allowed and denied access checks, current-source cache miss/write/hit, and a running Codex Store check. | Keep other host and platform results outside this proved scope. Review them before any wider support claim. |

**Issue**: The owner-observed `work.backlog-cache.lookup` returned `store-denied` with effective Store and project access set to none. A private candidate and local report reuse do not prove ordinary supported setup or Store cache use.

**Why it matters**: The app can display a report while missing the intended reusable data path. Treating that display as full acceptance would hide an access failure.

**To close**: Normal supported setup grants only reviewed scope. An exact installed CLI/MCP path proves allowed and denied Store calls, cache miss/write/hit, dirty-source rejection, and sandboxed host-owned Store access. Keep Store-free review available with its exact limit.

**Resolution**: The approved `make_docs` entry and project access intent returned Store `ready` in running Codex. The exact 2.0.5 executable passed the [P11 access matrix](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/evidence/p11/installed-acceptance-results.md#current-package-access-matrix--2026-10-26), including refused keys, scope, schema, and unavailable Store cases. Its cache gave miss/write/hit results and a source change gave a miss. The [lasting package check](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/evidence/p12/final-205-package-and-connection-plan.md#applied-saved-entry-result-before-codex-restart) repeated Store `ready` and current source reads after Make Docs setup. This closes the named access drift for the tested macOS Codex path. It does not prove every host or platform.

### D-048 Unknown Task Counts Display as Zero

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The approved task-count text keeps unsupported, unavailable, and known-zero states distinct. The installed report showed the correction for older records. | Keep this distinction in later report and renderer changes. |

**Issue**: The visible report showed `0 of 0 tasks complete` for older records whose snapshot shape was unsupported. The review text said those task counts were unknown.

**Why it matters**: A person could read an unsupported record as an empty one and choose the wrong work.

**To close**: The owner approves the visible replacement. The final host shows no factual zero for unknown counts and preserves the approved layout and controls.

**Resolution**: The owner approved the P9 wording. The final 2.0.5 Codex app showed `Task count unavailable: unsupported record format.` for older unsupported records and `62 of 66 tasks complete` for W25. The [P11 installed result](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/evidence/p11/installed-acceptance-results.md#owner-accepted-p11-scope--2026-10-26) and [current W25 summary](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/evidence.md#2026-10-26-final-205-installed-result) retain the tested scope. This closes the false-zero drift in the named report path.

### D-049 Moved Checkout Setup Bypasses Project Identity and Managed-Block Ownership

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The 2.0.5 path-move flow did not meet the existing project identity and block ownership rules. W22 R1 code and candidate package proof are now merged. The installed proof did not replay every cancel and failure path, and host coverage remains limited. | Keep the remaining move and host checks separate from D-050's clone adoption work. |

**Issue**: On 2026-10-31, the owner reported that renaming the project folder from `buildos` to `make-kit` made root and Make Blueprint setup report missing installation ownership. Both config files retained their distinct project IDs. Read-only checks found both saved checkout records at the old paths, with no pending installation operation on either record. Setup reads the installation record by the new path before it reviews the moved checkout. It then reports `missing-manifest-recognizable` and starts the fresh-project flow.

The root `AGENTS.md` and `CLAUDE.md` files have valid markers. Their Make Docs block hashes match the saved installation record. Only text outside those blocks differs from the saved full-file state. Yet `managedContentDigest` hashes each whole tracked file. The move check therefore treats user-owned text as Make Docs ownership evidence. This conflicts with [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md). The user files do not need correction.

**Why it matters**: A normal folder rename can strand a valid installation. Setup can present fresh-install choices for an existing project. Whole-file checks can also turn normal user edits into an ownership failure and make a manual Store change appear necessary.

**Recommendation**: Follow the [W22 R1 plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/00-overview.md). Find candidate checkout records from the config project ID before fresh-install classification. Review the old and current paths before any move. Keep project identity separate from proof that a checkout moved. Use the existing managed-block ownership boundary for shared instruction files. Preserve user text, project and checkout IDs, saved settings, and history. Keep pending-operation and unsafe-path checks. Handle old whole-file verification records through proved ownership facts rather than a blind checksum reset.

**To close**: The 2.0.6 candidate package proof already covers the root and nested kit moves, outside-block edits, preserved identities and history, broken-block stop, and repeat setup. Close only after the remaining installed cancel and failure paths and required host checks are recorded. Keep proof scoped to the tested platforms and package. The owner's live Store outcome is reported but has no agent-verified final Store comparison. D-050 is a separate clone-adoption gap.

**Evidence**: The owner report and read-only review in this chat on 2026-10-31; [checkout verification and binding](../../packages/cli/src/store/installation-state.ts); [setup classification](../../packages/cli/src/cli.ts); [W22 R1 plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/00-overview.md); [W22 R1 package evidence](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/evidence.md#phase-3-tests-and-package-evidence). Commits `dd87775d` and `b34ebddc` were merged by `4a77c26c`. Closed D-038 and D-039 retain their earlier tested scope.

### D-050 Second-Machine Setup Cannot Adopt a Portable Checkout

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | An isolated two-Store test of the installed 2.0.6 CLI confirms that changed managed content blocks non-interactive setup while dry run reports `planned`. The owner's status and preview pair, saved MCP default, and three named resource differences remain unverified. | Reconcile the owning PRDs and build a separate-checkout adoption path. Test the remaining reported details and compare the three resource bodies before assigning their cause. |

**Issue**: On 2026-11-13, the owner reported a configured Store on machine B with no installed record for a project cloned from machine A. The clone has a `projectId`, routers, and local copies of all four system resource types. Setup reports `missing-manifest-recognizable` and a fresh project. A non-interactive setup with explicit selections stops at `ambiguous-ownership` for 17 conflicts. Interactive dry run lists skips and completes without the conflict prompt. Setup also defaults resource projection to none and asks for explicit harness methods despite saved project intent. After the failed setup, `project state status` reports `unregistered`, while `checkout_register_preview` reports `bound`. A checkout row with no ledger is one possible explanation. The exact Store row state remains unverified.

**Why it matters**: A maintainer cannot establish local Store ownership for a valid clone through the non-interactive path. A dry run can imply that a later apply will finish. Fresh defaults can change selected project content or intent.

**Recommendation**: Keep the portable project ID and register a distinct local checkout after explicit adoption review. Use project config as desired-setting authority. Record only proved clean files or blocks as managed, and keep changed or unknown files project-owned by default. Give status, preview, dry run, and apply one state model and one usable next action.

**To close**: Reproduce the reported 2.0.6 behavior with separate configured Stores. Reconcile the owning PRDs and execute a scoped backlog. Prove that `setup --adopt --yes` with saved choices and an explicit keep disposition registers the clone with no tracked-byte change, that status and preview agree, and that dry run reports the same blockers as apply. Test changed resources, unsafe identity, stale review, and repeat run. Keep the cause of the three reported resource differences open until their bytes and source package are compared.

**Evidence**: Owner report in this chat on 2026-11-13; [portable checkout adoption design](../designs/2026-11-13-portable-checkout-adoption.md); [setup path](../../packages/cli/src/cli.ts); [installation state](../../packages/cli/src/store/installation-state.ts). A temporary Store A and Store B test used the globally installed 2.0.6 CLI. One changed managed router block and one changed resource produced two `skip-conflict` actions among 86 files. `--dry-run --yes` returned `planned`; the matching apply returned `blocked` with `ambiguous-ownership`. Both left the clone clean in git. This fixture returned `ownership-unverified` from state status and `blocked` from checkout registration preview before and after apply. Exact shipped files completed setup without a git change.

### D-051 First Sync After Adoption Is Blocked

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | A 2.0.7 adoption kept the project ID and git clean, but the first bare saved-choice dry run was blocked. Source review found that compatibility rejects project-owned router and resource proof and that adoption omits existing on-demand router surfaces. A local 2.0.8 candidate passes the two-Store check. | Confirm the candidate in release CI and on an installed 2.0.8 user path before closing. |

**Issue**: The Ursa checkout adopted on a second machine with 2.0.7. The saved manifest reports a ready installation. A bare `setup --dry-run --json` then reports `partial-install`, 17 modified managed files, and four `skip-conflict` routers under `.make-docs/archive/` and `docs/assets/`.

**Why it matters**: A user cannot run a normal saved-choice sync after a clean adoption. A no-change checkout appears to need another ownership review.

**Recommendation**: Accept verified project-owned hashes with router receipts or resource projection records as a clean baseline. Include existing on-demand router surfaces in the adopt plan. Keep a later edit reviewable.

**To close**: Use Store A and Store B with selected harness methods, all four local resource types, changed valid routers, and changed resources. Adopt with keep. Run bare dry-run JSON at once. Check clean compatibility, no `skip-conflict`, all selected files `noop`, the same project ID, and clean git. Test a later edit and record package proof for 2.0.8.

**Evidence**: Owner report in this chat on 2026-11-14; [portable checkout adoption design](../designs/2026-11-13-portable-checkout-adoption.md); [planner](../../packages/cli/src/planner.ts); [compatibility](../../packages/cli/src/compatibility.ts); [candidate proof](../work/2026-11-13-w22-r2-portable-checkout-adoption/evidence.md#208-candidate-first-saved-choice-sync).

### D-052 First-Party Skill Delivery Check Omits Backlog Review

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The runner expects all eight first-party Skills, including `backlog-review`, and passes against the packed W28 R0 candidate. | None. |

**Issue**: On 2026-11-18, the runner was run against the packed `@brucewaynedecoy/make-docs@2.0.8` candidate built from the W28 R0 branch. It failed its embedded-bundle check because the bundle lists `backlog-review` and the runner's fixed list does not. The runner last changed on 2026-09-11, and `backlog-review` was added on 2026-09-20, so the gap predates W28.

**Why it matters**: The packed-tarball Skill delivery proof cannot pass for any current candidate, so release evidence for first-party Skill bytes, isolated installation, and exposure is missing.

**Recommendation**: Derive the expected names from the first-party Skill registry, or add `backlog-review` to the fixed list, and keep the other checks unchanged.

**To close**: The runner passes against a packed candidate and reports every first-party Skill.

**Resolution**: Closed on 2026-11-18 in W28 R0 P4 at the owner's direction. The runner's fixed list now includes `backlog-review`. Its setup calls also pass the explicit `none` harness method that setup has required since W19 R6, plus `--no-github-copilot`; that was the second stop the run reached. Against the packed `@brucewaynedecoy/make-docs@2.0.8` candidate (SHA-256 `08713ce4…`), the runner passes all 6 checks and 22 isolated install runs.

**Evidence**: [W28 R0 evidence report](../work/2026-11-18-w28-r0-wave-revision-rules/evidence.md#p4-validation-review-and-closeout); `scripts/verify-first-party-skill-delivery.mjs`.

### D-053 Reviewed Skill Adoption Rejects Existing Native Skill Links

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Reviewed adoption keeps a copy fallback only for a native link that the plan creates from a missing path. An existing link that already matches stays a link and needs no fallback. | None. |

**Issue**: Adoption declares a copy fallback for every native link exposure (`packages/cli/src/skills-adoption.ts`). The detached-plan check in `packages/cli/src/store/installation-state.ts` accepts a fallback only when the plan creates that link from nothing. An already-present, unchanged link therefore fails the check. On 2026-11-18, the reviewed W28 R0 Skill sync of this repository hit this error. The same project shape fails in an isolated temporary Store with the W28 R0 build and with the released `make-docs` 2.0.8.

**Why it matters**: A checkout that already has native Skill links cannot adopt and refresh its installed first-party Skills through the reviewed path. Installed copies then fall behind the packaged Skills.

**Recommendation**: Declare a copy fallback only for an exposure that the plan creates, or accept an unchanged existing link that matches the reviewed target. Add a regression case for adoption with existing native links.

**To close**: Reviewed adoption of a project with existing `.claude/skills` links applies, and the installed Skills match the packaged Skills.

**Resolution**: Closed on 2026-11-20 in W19 R5 P2 at the owner's direction. `buildSkillAdoptionReview` declares a copy fallback for every link exposure, then keeps it only for planned steps that create a link from a missing path, which is the validator's own rule. Existing links stay links, and an outdated native folder that adoption replaces with a link keeps its copy fallback. `w19-r5-skill-adoption-existing-links.test.ts` fails without the change and passes with it. A built-CLI adoption in a throwaway project with existing `.claude/skills` links applies, keeps the links, and leaves the installed Skills equal to `packages/skills/`. This repository's installed Skills were already refreshed through `make-docs setup skills` in W28 R0 P8, so its Store needs no adoption.

**Evidence**: [W28 R0 evidence report](../work/2026-11-18-w28-r0-wave-revision-rules/evidence.md#p4-validation-review-and-closeout); [W19 R5 P2 evidence](../work/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/evidence.md#p2-adoption-with-existing-native-links).

### D-054 Skill Adoption Review Reports Ready For An Older Install Record

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The reviewed adoption validates its prepared Store record during the dry run. When the install was recorded by an older CLI, the review is blocked and names `make-docs setup` as the first step. | None. |

**Issue**: `make-docs setup skills --adopt-existing ... --dry-run` reported `ready` for this repository on 2026-11-19. The apply then failed with "source identity must equal the manifest package", and nothing was applied. The install record was written by 2.0.8, and the CLI was 2.0.9. Adoption builds its new record for 2.0.9 but carries the 2.0.8 router records, and only the apply checked that record.

**Why it matters**: A reviewed digest promises that the apply will do what the review showed. A ready review that always fails breaks that promise, and the error does not name the fix.

**Recommendation**: Check the prepared record in the review. For an older install record, block the review and route the user to `make-docs setup` first.

**To close**: An adoption review of an install recorded by an older CLI is blocked with the setup route, and the apply refuses the same review. A regression test covers it.

**Resolution**: Closed on 2026-11-19 in W28 R0 P8 at the owner's direction. `buildSkillAdoptionReview` validates the prepared record the same way the apply does. `w28-r0-skill-adoption-version.test.ts` fails without the change (`ready`) and passes with it (`blocked`, with the `make-docs setup` route). This repository then refreshed its Skills through `make-docs setup` and `make-docs setup skills`, so adoption was not needed.

**Evidence**: [W28 R0 P8 evidence](../work/2026-11-18-w28-r0-wave-revision-rules/evidence.md#p8-review-corrections-and-skill-refresh).

### D-055 Setup Sync Saves An Empty Resource Choice And Hides Skipped Skill Changes

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | An existing-install setup sync keeps an unset resource choice unset. Its plan marks Skill file changes that full setup does not apply as `skip`, and its dry run and result name `make-docs setup skills` as the route for them. | None. |

**Issue**: On 2026-11-19, `make-docs setup --yes` with 2.0.9 ran on this repository, whose install record had no saved resource choice. Two defects showed:

- The setup migration rebuilt the saved choices with `resourceProjection ?? []`. That turned "no choice saved" into "no resources chosen". A repeat dry run then planned to remove 62 tracked `.make-docs/system/` files. Nothing was removed, because the repeat plan was not applied.
- The dry run listed three `backlog-review` Skill file updates. The apply reported `complete` but applied none of them, because full setup leaves Skill file changes to `make-docs setup skills`. Neither the plan nor the result said so.

**Why it matters**: The first defect turns a routine sync into a plan that deletes local system resources. The second breaks the review promise and PRD 08 R-SKILL-SETUP-6, which requires full setup to name the exact Skill route when it leaves a Skill change to `setup skills`.

**Recommendation**: Keep an unset choice unset in the migration stage plan. Show Skill changes that full setup leaves as `skip`, and name `make-docs setup skills` in the dry run and in the result.

**To close**: Regression tests cover both defects. This repository's Store record is repaired, a repeat setup dry run plans no removals, and `make-docs setup skills` refreshes the installed Skills.

**Resolution**: Closed on 2026-11-19 in W28 R0 P8 at the owner's direction. The migration stage plan keeps an unset resource choice unset, and full setup routes the Skill changes it leaves. Both tests in `w28-r0-setup-sync-safety.test.ts` fail without the change and pass with it. Recovery cannot roll back a completed operation, so this repository's saved empty choice was replaced with an explicit choice: `make-docs setup reconfigure --project-resources all`. It changed no project file and planned no removal. `make-docs setup skills` then applied the three `backlog-review` updates. Repeat dry runs of both commands plan no change.

**Evidence**: [W28 R0 P8 evidence](../work/2026-11-18-w28-r0-wave-revision-rules/evidence.md#p8-review-corrections-and-skill-refresh).

### D-056 Backlog Review Display Completion Rules Disagree With Recorded Status And W28 Completion

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner deferred these display findings to a separate Wave on 2026-11-20. Whether "complete" needs the snapshot `committed` fact is a product decision. | Plan a backlog review display Wave. Decide the completion rule first, then fix the display, the Skill bundles, and the MCP App widget together. |

**Issue**: The CodeRabbit review of PR #64 at `73f0ae00` raised three findings on `phaseDisplayState` in `packages/cli/src/operations/work/backlog/presentation.ts`, which dates from W25 R0 P3:

- A Phase whose recorded status is `complete` but that has an unchecked task displays as complete. A `conflict` state may fit better.
- A Phase whose recorded status is `incomplete` but whose tasks are all checked displays as complete. The recorded status is lost.
- The display calls a Phase complete from its status or tasks alone. W28 R0 says a Phase is complete only when it is done, closed out, and committed. The snapshot reports a `committed` fact that the display does not use.

**Why it matters**: The backlog review can show a Phase as complete when the record or the W28 rule says it is not. A person can then skip work that is still open.

**Recommendation**: Decide whether the display uses the `committed` fact for complete, and how it shows a recorded status that its tasks contradict. Then change the display rule, regenerate the Skill bundles and the widget, and refresh the installed Skills.

**To close**: The display rule matches the decided completion rule, tests cover each case, and the installed `backlog-review` Skill matches the source.

**Evidence**: [W28 R0 P10 evidence](../work/2026-11-18-w28-r0-wave-revision-rules/evidence.md#p10-third-review-corrections).

### D-057 Backlog Review Widget Drops A Changed Second Refresh Result

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner deferred this widget finding to a separate Wave on 2026-11-20. It is not related to W28. | Fix the refresh request correlation in the MCP App widget in the same Wave as D-056, or in its own change. |

**Issue**: The CodeRabbit review of PR #64 at `73f0ae00` found that the backlog review MCP App widget (`packages/cli/src/mcp/widget/`) can ignore a second refresh result that differs from the first. The widget then keeps showing the older data.

**Why it matters**: A person who refreshes the review can see stale backlog data without any sign that it is stale.

**Recommendation**: Correlate each refresh result with the request that asked for it, accept the newest result, and add a widget test for two refreshes with different results.

**To close**: A second, changed refresh result replaces the shown data, and a test covers it.

**Evidence**: [W28 R0 P10 evidence](../work/2026-11-18-w28-r0-wave-revision-rules/evidence.md#p10-third-review-corrections).

### D-058 Skill Adoption Apply Output Says Nothing Was Applied

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The adoption summary and next action depend on the mode. An apply prints a result line, and its JSON has a top-level `nextAction` for the result. | None. |

**Issue**: In the W19 R5 P2 throwaway adoption on 2026-11-20, `make-docs setup skills --adopt-existing … --review <digest> --yes` applied the adoption correctly. Before the apply, it printed the dry-run summary to stderr. That summary says "No adoption changes have been applied." and tells the person to repeat the command and replace `--dry-run` with `--review <digest>`. After the apply, it printed no readable result. The JSON result had a top-level `status` of `completed`, but its nested `review` still had `status: "ready"` and the same stale next action.

**Why it matters**: The output contradicts what the command did. A person or an agent that reads it can think the adoption failed and run it again. PRD 39 R-SKILL-ADOPT-CMD-4 requires output to explain the material effect and the safe next action.

**Recommendation**: Select the summary text and next action by mode: dry run, apply with the matching digest, apply with another digest, `--yes` without a digest, and interactive confirmation. After an apply, print a result line, give the JSON a top-level `nextAction` for the result, and leave out the applied review's own next action.

**To close**: Tests cover the output of each mode and fail without the change. A real apply says that it is applying and then that it completed.

**Resolution**: Closed on 2026-11-20 in W19 R5 P3 at the owner's direction. `skills-command.ts` selects the summary text and next action by mode, prints a result line after the apply, and gives the apply JSON a top-level `nextAction` without the applied review's own next action. The new assertions in `w19-r5-skills-command.test.ts` fail without the change and pass with it. A built-CLI adoption in a throwaway project printed "Applying this reviewed adoption now." and then "Skill adoption completed."

**Evidence**: [W19 R5 P3 evidence](../work/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/evidence.md#p3-accurate-adoption-apply-output).

### D-059 Windows Store Session Admission Fails On A Transient EPERM

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The admission repair remains. A later Windows run exposed the same sharing errors during session release, outside that retry. | W35 R0 P5 corrects the reviewed cleanup regression: one short release deadline, best-effort Windows sharing cleanup, and preservation of the first admission error. Confirm the final package in Windows CI. No owner decision is recorded. |

**Issue**: The "windows-latest installed package" job of PR #65 failed twice, on 2026-11-19 and 2026-11-20, and then passed. The failing test was "keeps shared Store sessions safe under 20 processes and five checkouts" in `packages/cli/tests/installation-state.test.ts`. The error was `access-denied` with `EPERM` on `store-access.lock` at the "secure session directory" step in `packages/cli/src/store/database.ts`. Windows returns `EPERM` when a process opens a path that another process is deleting. Store session admission races with the cleanup of the empty session directory. Admission already retries Windows `EPERM`, `EACCES`, and `EBUSY` during dead-session recovery, and macOS `EINVAL` when it creates the session file. It does not retry them when it creates or opens the session directory, or when it creates the session file on Windows.

**Why it matters**: Under concurrent use on Windows, a Store-backed command can fail and tell the person to grant Store access that they already have. The failure also makes the Windows CI job unreliable. PRD 38 R-DB-3 requires bounded busy retry for concurrent Store writers.

**Recommendation**: Retry Windows `EPERM`, `EACCES`, and `EBUSY` at session admission until its deadline, with lasting admission faults still reported. Release shares a 5,000 ms deadline, reduced by the call limit; empty-folder cleanup is capped at 250 ms and the remaining budget. These Windows cleanup codes leave the lease or folder for later recovery or reuse instead of replacing a completed result. Other I/O, safety, ownership, and POSIX release errors remain errors. Failed-admission cleanup preserves its first failure.

**To close**: Deterministic fault injection covers admission, failed-admission cleanup, default and hook release budgets, busy-folder reuse, retained-lease recovery, lasting errors, POSIX behavior, and a completed command result at the production admission/CLI boundary. The regression cases fail on `1a9c3e1a`. A Windows CI pass alone cannot prove a timing fix, so it is supporting evidence only.

**Resolution**: Closed on 2026-11-20 in W22 R0 P9 at the owner's direction. `database.ts` retries the transient Windows codes when it creates the session directory, opens and secures it, and creates the session file. After the PR #66 review, the admission loop also retries a wrapped transient code from any safety read between those steps, and a failed attempt removes its own pending session file. `w22-r0-p9-windows-session-admission.test.ts` fails without the change and passes with it. A lasting error still fails with `access-denied` after the deadline, and other platforms keep `EPERM` fatal.

**Evidence**: [W22 R0 P9 evidence](../work/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/evidence.md#p9-windows-store-session-admission-retry).

**W35 follow-up, 2026-11-28**: Reopened by [PR 69 run 46129718995](https://github.com/brucewaynedecoy/make-docs/actions/runs/46129718995/job/140935568454). The checkpoint race failed with `EPERM` from `rmdir store-access.lock`, operation `clean session directory`, `attempts: 1`, `waitedMs: 0`. Release tried to remove the directory before closing its own unlinked session handle, and did not retry Windows `EPERM` or `EACCES`. This path also exists on `main`; W35 did not introduce it. The first repair closes the handle before directory cleanup and adds retries. Independent review of `1a9c3e1a` found that optional folder cleanup could now fail a completed command, and that release had two full owner budgets. The corrected release shares one 5,000 ms deadline, reduced by the call limit; empty-folder cleanup is capped at 250 ms and the remaining caller budget. Persistent Windows `EPERM`, `EACCES`, or `EBUSY` at release leaves the owned lease or folder for later proven-dead-owner recovery or reuse without replacing the command result. Admission permission failures and other real I/O, safety, ownership, and POSIX release faults retain their meaning. Cleanup after a failed admission cannot hide its first error. Fault injection also exposed a session rename error hidden by `atomic-replace-failed`; Windows admission now sees its underlying sharing code. The unchanged race test remains the package check. [P5 CI follow-up evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-ci-follow-up-windows-pipes-and-store-session-cleanup) records the proof and remaining Windows confirmation.

### D-060 Project Config Cannot Be Rebuilt From the Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | None yet. Logged on 2026-11-21 during the work store and factory grill. Outside the W29 R0 and W30 R0 scope. | Decide a recovery path for a deleted `.make-docs/config.yaml` in a later design. |

**Issue**: The Store keeps only the project ID, the last applied selections, and content digests. It keeps no copy of `.make-docs/config.yaml`. [PRD 24](24-project-configuration-and-convention-overlay.md) makes config the only desired-setting authority, and [PRD 38](38-global-store-and-project-state.md) R-MIR-1 forbids writing desired state from applied state. When a person deletes the file, a later write on a known checkout writes back only the `projectId` and harness intent. Personas, labels, `prd_authority`, generated-prose settings, resource projection intent, and comments are lost. On a new machine, the project ID is also lost. Git is the only backup.

**Why it matters**: A person can believe that Make Docs restores any deleted `.make-docs/` file from the Store. For config, that is not true. An uncommitted config change has no recovery path.

**Recommendation**: Keep the repository as the config authority. Report a missing config plainly in status and setup, and point to git as the recovery path. Consider a later, explicit recovery aid that never overrides committed intent.

**To close**: An accepted design decides whether a recovery aid exists and how it keeps the repository as the config authority, or records that git is the accepted recovery path and status says so.

### D-061 Quick Items Live Only in the Work Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Quick items live only in the work store, and `run work add` adds them. `make-docs://project/<project>/tasks/` and `make-docs://project/<project>/backlog/...` print a named project's quick items and backlog. | Build the add operation and the project URI reads in W29 R0 P4, the project name record in P2, and the agent form and config check in P5. |

**Issue**: A quick item has no design, plan, or PRD, and no `docs/work/` file. The W29 R0 operations had no way to add one, and no way to read one without a work command. A first draft of the project URIs did not name the project. It took the project from the current folder, which no current Make Docs URI does, and which cannot work for a Store and MCP server that many agents use for many projects.

**Why it matters**: Without an add operation, the front desk of the factory cannot turn a request into a quick item. Without a URI that names the project, a person or an agent cannot read one project's work from a shared server.

**Recommendation**: Keep quick items in the work store only. Add `run work add`. Add the `make-docs://project/<project>/` URI family with `tasks` and `backlog` families. Name the project by a short project name or its project ID.

**To close**: PRD 52 and PRD 38 state the rules, and the W29 R0 backlog holds the tasks.

**Resolution**: Closed on 2026-11-22 during W29 R0 P1 at the owner's direction. [PRD 52](52-work-store-and-work-queue.md) R-WORK-QUEUE-3, R-WORK-QUEUE-18, and R-WORK-URI-1 to R-WORK-URI-7 hold the URI and quick item rules. [PRD 38](38-global-store-and-project-state.md) R-ID-8 holds the project name. [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) R-RESOURCE-STATE-2 keeps system-resource reads Store-free. Without a Store, a project URI read returns the typed Store outcome and points to the `docs/work/` files.

### D-062 The Store Needs a Table, Event, and Data Maintenance Review

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner chose on 2026-11-22 to finish the whole Store review before W29 R0 P2, and kept a Store write guard in its scope. [PRD 38](38-global-store-and-project-state.md) R-REGISTER, R-MAINT, and R-WRITE-GUARD and [PRD 39](39-cli-command-model-and-operation-registry.md) R-STORE-CMD hold the rules. On 2026-11-23 the owner kept rule 002 off and kept `setup store check` and `clean` off the native command rules. | W32 R0 built all five phases by 2026-11-23 ([evidence](../work/2026-11-22-w32-r0-store-review-and-maintenance/evidence.md#p5-real-store-proof-and-acceptance)). On a copy of the real Store, setup converted schema 6 to 7 with a verified backup, `project list` showed all 4 projects and the missing folder, the guard refused `sqlite3` writes and reported a dropped trigger as `store-unsafe`, and clean (with the clock 31 days ahead) trimmed 38 rows and shrank the file from 37.9 MB to 1.2 MB (`PERF-005`; the vacuum stays). Check and clean now say how many rows wait for the 30-day window (38 on the copy; the first can go on 2026-12-14), and `uninstall --remove-store` keeps and names the Store backups. Sizes are as the CLI prints them: "MB" is MiB (1,048,576 bytes). The owner's Guided Progress Review passed on 2026-11-23 (option A), and W32 R0 is completed. Remaining: a real `setup store clean` of the owner's Store after about 2026-12-23 needs separate owner approval. On 2026-11-23 the owner named another choice: update Make Docs on a second machine where an older Store has run for longer, and test clean there; rule 002 stays off unless the owner turns it on; and three tracked follow-ups (raw JSON for text-mode refusals, raw row keys in check and clean, and the CLI "MB" label for MiB). W29 R0 P2 can start. |

**Issue**: On the maintainer machine on 2026-11-22, the Store table `projects` had 0 rows, but `installation_checkouts` had 3 rows for the 3 projects that use Make Docs. `projects` is a legacy discovery mirror. `packages/cli/src/store/README.md` says the CLI apply flow fills it through `mirrorProjectManifest`, but no current code calls that function except `rebuildProjectRegistry`. `pruneProjectFromStore` in `packages/cli/src/store/lifecycle.ts` reports `remainingProjects` from that empty table, and it does not touch `installation_checkouts`. No current command lists the projects that the Store knows. One checkout row also still names the old path of a moved project. `make-docs project state status` in the moved checkout reports `ownership-unverified` and points to a checkout move review, so the move itself is detected. The owner also sees rows that look like bad or stale data that nothing needs to keep.

**Why it matters**: A person who opens the Store sees no projects and can think that setup failed. A future cleanup or removal step that trusts `remainingProjects` can act on a false count. Project names under PRD 38 R-ID-8 need one trusted register to resolve `make-docs://project/<project>/`. Rows that nothing reads or removes make the Store larger and harder to trust, and W29 and W30 add more tables.

**Recommendation**: Review the whole Store in one design:

- For each table and column: its purpose, its writer, its readers, and whether anything still uses it. Retire or merge what nothing needs, and match every kept field to its PRD 38 R-MIN row.
- For each event that creates, updates, or removes rows, such as setup, adoption, a checkout move, a prune, an operation run, and a migration: which rows it touches, and a test for it.
- Make one project register the source for every reader, and add a read-only command that lists the projects, their checkouts, and stale paths. Correct the Store README.
- Add a maintenance job with two classes of rows. It removes or trashes rows that are clearly bad by a fixed rule, such as an expired claim, an orphan row, or a row for a project with no checkout, after a Store backup and with a report, and with no human review. It lists unclear rows for a person to decide.

**To close**: An accepted design covers every table, column, and row event. Tests prove that setup, a checkout move, and a prune keep the project register right. The maintenance job has a dry run, a backup, and a report, and a person can list the projects.

### D-063 Task IDs Use a Lower-Case `t`

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner decided on 2026-11-22 that task IDs use an upper-case `T`, like `T3`. Make Docs reads `t` and `T` the same, and it always writes `T`. Active backlogs under `docs/work/` are rewritten once. Archives and history records stay as written. A Make Docs doctor check finds and fixes lower-case task IDs in any Make Docs project. | W31 R0 completed on 2026-11-22: shipped files write `T`, every reader accepts both cases, `make-docs project doctor` exists, and the one-time fix changed 3,288 task IDs in 268 active backlog files. Remaining: run the doctor on the W22 R2 backlog after W22 R2 closes, then close this entry. |

**Issue**: Task IDs were meant to match the other coordinate parts, but every template, contract, and parser uses a lower-case `t`. `packages/cli/src/operations/work/backlog/snapshot.ts` and `packages/cli/src/operations/work/index.ts` read only `t1`, so a task written as `T1` is not read as a task ID. About 275 backlog files use `t`. No Make Docs doctor command exists today.

**Why it matters**: Coordinates are the human names of work. Mixed case makes them harder to read, search, and type, and it makes the URI form `backlog/W29/R0/P1/T3` differ from the files.

**Recommendation**: Accept both cases on input everywhere. Write `T` in templates, contracts, routers, generated text, and the W29 contract. Add a doctor command with a reviewed audit and fix, and use it for the one-time rewrite of this repository's active backlogs.

**To close**: W31 R0 ships, the doctor check finds no lower-case task ID in this repository's active backlogs, including the W22 R2 backlog after its later run, and old files with `t` still parse. [PRD 14](14-lifecycle-workflow-and-coverage-passes.md) R-COORD-22 and [PRD 39](39-cli-command-model-and-operation-registry.md) R-DOCTOR hold the rules.

### D-064 First-Party Skills Ship Python Scripts

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Closed on 2026-11-23 by W34 R0 P5. All seven Python files are removed from `packages/skills/`, with the tracked `.pyc` file. Their logic lives in four CLI operations: `make-docs check decomposition`, `project relations list`, `project markdown validate`, and `project markdown repair`, with the MCP tools `check_decomposition`, `project_relations_list`, `project_markdown_validate`, and `project_markdown_repair` ([PRD 39](39-cli-command-model-and-operation-registry.md) R-SKILL-CHECK). `probe_environment.py` is gone: the agent lists its own session tools. The three Skills use the MCP tool, then the CLI, then a manual review with the same rule IDs, and a test fails when the two sides differ ([PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) R-SKILL-RUNTIME-7). The two hand-written `backlog-review` scripts are now built from CLI source, with a byte-match test ([PRD 51](51-backlog-review-and-reporting.md) R-BACKLOG-SKILL-21). The Skill registry, the closeout check, and the Skill text name no removed file. A guard test fails any Python file or hand-written script in a first-party Skill, and an update removes each unchanged installed Python copy and keeps a changed one ([PRD 08](08-skills-catalog-and-distribution.md) R-SKILL-BUNDLE-7, R-SKILL-SETUP-8). The hold on new Python ends; the guard test keeps the rule. History: logged on 2026-11-22 at the owner's request; made high priority on 2026-11-23; the owner chose design OD-1, OD-2, and OD-3 option A and plan PD-1 option A on 2026-11-23. | None that blocks this entry. The installed `backlog-review` copy in this repository's `.agents/skills/` still holds the two older hand-written scripts until the owner refreshes it with `make-docs update` after the release (W34 R0 P3 T7 and A15). They behave the same as the generated scripts. Evidence: [W34 R0 evidence](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/evidence.md#p5-acceptance). |

**Issue**: Three first-party Skills ship seven Python files, added on 2026-04-15: `packages/skills/decompose-codebase/scripts/validate_output.py`, `probe_environment.py`, and `test_validate_output.py`; `packages/skills/archive-docs/scripts/trace_relationships.py` and its test; and `packages/skills/cleanup-docs/scripts/check_markdown_style.py` and its test. The Skills tell agents to run them, and the CLI closeout check runs `test_validate_output.py` (`packages/cli/src/operations/closeout/index.ts`). No decision records why they are Python. [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md) puts operational logic in the TypeScript CLI, and the [twins guide](../assets/project/developing-deterministic-agentic-twins.md) puts deterministic logic in the CLI and its agent form in written instructions. D-019 handled a different script, the path-hygiene checker, which the CLI now covers.

**Why it matters**: The owner's rule is to build logic in the CLI unless it must be Python or must work without the CLI. These scripts are not truly portable either: they need Python installed. Logic in two languages can drift, and a reader change must now be made twice, as W31 R0 P1 showed.

**Recommendation**: For each script, either move its logic into a CLI operation with the Skill text as its agent form, and remove the Python file, or record why it must stay. Do this in its own Wave after W31 R0 and W32 R0.

**To close**: Each of the seven files is removed or has a recorded reason to stay, the Skills and the closeout check no longer depend on a removed file, and no logic exists in both a script and the CLI.

### D-065 The CLI Command Tree and MCP Tool Names Are Inconsistent

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open — serious | The owner chose on 2026-11-22 to retire `run` as a root, give each capability its own top-level group, derive every MCP name from the CLI path, and keep old names working for two minor releases. [Command tree design](../designs/2026-11-22-command-tree-and-tool-names.md). Logged on 2026-11-22. The owner rates it as a very serious problem. No new `run work` or `run factory` command is built until a command tree review is accepted: W29 R0 P4 and W30 R0 P3 wait for it. Commands already being built in W31 R0 (`project doctor`) and W32 R0 (`project list`, `setup store`) go ahead and may be renamed by the review. | W33 R0 completed on 2026-11-23: the eleven groups replace `run`, every MCP name is its CLI path with underscores, 32 old CLI paths and 31 old MCP names are hidden aliases, shipped text uses the new names, a test fails a name that breaks the rule, and every registry command answers `--help` (R-TOP-4). The owner reviewed the help on 2026-11-23 and accepted it with five changes, which are made ([W33 R0 P5 evidence](../work/2026-11-22-w33-r0-command-tree-and-tool-names/evidence.md#help-review-a13)). The rename ships in 2.1.0. W29 R0 P4 and W30 R0 P3 can build on the new tree. Remaining: the aliases return `command-renamed` in 2.3.0; remove them in 2.4.0, then close this entry. |

**Issue**: Waves named their commands one at a time, and nobody reviewed the whole tree.

- One capability, backlog review, is split across three groups: `make-docs run work backlog snapshot` and `run work backlog-cache lookup` and `write` (W23 R0), and `make-docs run backlog review open` and `refresh` (W25 R0). The Skill and the app see one capability; the CLI shows two.
- `run work` already holds six unrelated commands: `item resolve`, `evidence record`, and `evidence read` (W18 R11), and the three backlog commands above. W29 R0 plans nine more (`status`, `sync`, `next`, `claim`, `release`, `report`, `close`, `export`, `add`), and W30 R0 plans ten `run factory` commands.
- MCP tool names follow no one rule since W26 R1 hand-picked them: some keep the group (`lifecycle_start`, `work_item_resolve`), some drop it (`evidence_record` for `work.evidence.record`, `personas` for `project.persona.list`), and some change the verb (`backlog_cache_read` for `lookup`, `prd_validate` for `authority validate`). [PRD 51](51-backlog-review-and-reporting.md) R-BACKLOG-APP-1 still names `make_docs_backlog_review_open`, but the server exposes `backlog_review_open`.
- `run` is a vague word for the most used commands. The plain-language question of whether `work` should be a top-level command was never decided against [PRD 39](39-cli-command-model-and-operation-registry.md) R-TOP-1.
- [PRD 39](39-cli-command-model-and-operation-registry.md) R-RUN-1 lists the W29 work commands but leaves out `add`, which R-RUN-4 names.

**Why it matters**: People and agents cannot guess a command or tool name from the capability. Each new Wave copies whichever pattern it saw last, so W29 and W30 would add about twenty more commands to the inconsistent tree, and every rename later breaks scripts, Skills, routers, and MCP clients.

**Recommendation**: One design reviews the whole CLI tree and MCP name scheme against capabilities: the top-level set, where work, backlog review, factory, doctor, and Store maintenance live, one MCP naming rule, and aliases with a removal window for current names. W29 and W30 then build their commands on the accepted tree.

**To close**: An accepted design and PRD 39 and PRD 25 changes define the tree and the naming rule; the registry, CLI, MCP tools, Skills, and routers follow it; current names have aliases or a recorded removal; and a test fails when a new operation breaks the naming rule.

### D-066 The Work Store Has No Field for a Progress Note

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23: a short note field in the unreleased schema v8 `work_units` table. | Built in W29 R0 P4: the `note` and `note_at` columns, their R-MIN field, register entries, and parity test; `work report --note` keeps the latest one-line note of at most 256 characters and its time. |

**Issue**: [PRD 52](52-work-store-and-work-queue.md) R-WORK-QUEUE-8 says `work report` records a short progress note, and the P1 report request has a `note` field. The schema v8 work tables of W29 R0 P2 and the PRD 38 R-MIN work rows have no column for a note, so W29 R0 P4 has nowhere to keep one.

**Why it matters**: A report that accepts a note and drops it would tell a person or an agent that progress was recorded when it was not. The factory in W30 R0 uses reports as its progress record.

**Recommendation**: Add one bounded note field (for example the latest note, 256 characters, with its time) to `work_units` in the unreleased v8 migration, with its R-MIN row and parity register entry, since no real Store is at v8 yet.

**To close**: The owner chooses, PRD 52 and PRD 38 state the rule, and `work report` stores or refuses the note to match.

**Resolution**: Closed on 2026-11-23 in W29 R0 P4 at the owner's choice of option A. [PRD 52](52-work-store-and-work-queue.md) R-WORK-QUEUE-8 and the [PRD 38](38-global-store-and-project-state.md) work store records row state the note. Schema v8 is unreleased, and no real Store is at v8, so the columns join the v8 migration.

### D-067 Skill Check Output Can Mislead on a Marker Mention or a Non-Decomposition Project

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Logged on 2026-11-23 by the W34 R0 P5 Human Experience Review and its independent review. Part A: on 2026-11-23 the owner chose to skip only files that hold a real managed block. `holdsManagedBlock` in `packages/cli/src/operations/project/markdown-style.ts` now skips a file only when one of its lines is a begin or end marker on its own, as `make-docs setup` writes it; a file that only names the marker in prose or inline code is checked, with a test. Part B is still open. | Part B: a later Wave or quick item adds the plain note to `check decomposition` output, with a test. Evidence: [W34 R0 P5 Human Experience Review](../work/2026-11-23-w34-r0-skill-scripts-into-the-cli/evidence.md#human-experience-review-a21). |

**Issue**: Two outputs of the W34 R0 Skill check commands ([PRD 39](39-cli-command-model-and-operation-registry.md) R-SKILL-CHECK) can mislead a person.

- Part A: `project markdown validate` and `project markdown repair` skip any file whose text contains the managed-block marker anywhere (`text.includes(MANAGED_BLOCK_MARKER)` in `readScope`, `packages/cli/src/operations/project/markdown-style.ts`). A file that only names the marker in prose or a code span is skipped too. In this repository that includes PRD 39, the W34 R0 evidence report, and one W19 R0 plan file. The skip line then says that each such file "holds a make-docs managed block" (`SKIP_REASONS`), which is not true for them. Their style findings are not checked or repaired.
- Part B: `make-docs check decomposition` on a project that is not a decompose-codebase output, such as this repository, reports every gap from the decomposition rules (629 findings here) and gives no hint that the project may not be a decomposition output. The leaf help says that the check is for a decompose-codebase result, but the plain output does not.

**Why it matters**: A person reads the skip reason and the totals as facts. A wrong reason hides files from the style check without a true cause, and a long list of findings on the wrong kind of project looks like a broken project.

**Recommendation**: For Part A, either match only a real managed block (a marker line with its end marker, outside code) or keep the whole-file skip and change the reason to say that the file names the marker. W34 R0 P1 chose the whole-file skip as the safer option, so a finer match needs the owner's choice. For Part B, add one plain line, such as a note when the project has no decomposition plan, without changing the findings or the exit code.

**To close**: The owner has chosen the Part A rule; the skip reason states the true cause, and a file that only names the marker is checked or skipped under that rule with a test; and `check decomposition` plain output says when the project may not be a decomposition output, with a test.

### D-068 `work next` Without a Usable Store Does Not Read the Files

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23: keep the typed Store outcome and the pointer to the files. | Built in W29 R0 P4; [PRD 52](52-work-store-and-work-queue.md) R-WORK-STORE-2 now states it. Evidence: [W29 R0 P4 owner decisions](../work/2026-11-21-w29-r0-work-store/evidence.md#p4-owner-decisions-2026-11-23). |

**Issue**: [PRD 52](52-work-store-and-work-queue.md) R-WORK-STORE-2 says that without a usable Store "every work operation reads the files directly and behaves as it did before the work store existed". Before the work store, there was no `work next`. Today `work next` without a usable Store returns the existing typed Store outcome (`store-unavailable` and the other codes), and its next step says that the `docs/work/` files are the authority and names `make-docs backlog snapshot`, which reads them without the Store. It does not read or rank the files itself. A checkout that is not bound to a usable Store gets the same typed outcome, with the reason that `work status` gives.

**Why it matters**: An agent without a Store gets no ready list from `work next`. The PRD text can be read as a promise of one.

**Recommendation**: Option A (built): keep the typed outcome and the pointer, and change R-WORK-STORE-2 to say that the queue commands (`next`, `claim`, `release`, `report`, `close`, `export`, `add`) return the typed Store outcome and point to the files, while `work status`, `backlog snapshot`, and project URI reads report the file authority. Option B: make `work next` read and rank the `docs/work/` files without a Store, through the P1 rules, with no claims. Option A is smaller and matches the agent form in `make-docs://system/reference/work-store.md`, where an agent reads the files.

**To close**: The owner chooses; R-WORK-STORE-2 states the rule; the code and a test match it.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option A. R-WORK-STORE-2 says that the queue commands that need the Store return the typed Store outcome, that the read-only `work next` also points to `docs/work/` and `make-docs backlog snapshot`, and that file-reading commands read the files. The W29 R0 P4 second pass tests cover `work next` with an absent Store and with a checkout that is not bound.

### D-069 A Work Write Command With No Store Gives the Wrong Code and Leaves a Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option B on 2026-11-23, fixed inside W29. | Built in W29 R0 P6. Evidence: [W29 R0 P6 without Store access](../work/2026-11-21-w29-r0-work-store/evidence.md#without-store-access-a26-t4). |

**Issue**: With no Store at all, `make-docs work sync`, `claim`, `report`, `close`, and `release` fail in three ways at once:

1. Wrong code. Each returns `work-store-refused` with the reason "This checkout is not bound to the Store, so it has no sync ledger." [PRD 52](52-work-store-and-work-queue.md) R-WORK-STORE-2 says the queue commands that need the Store "return the existing typed Store outcome with its code". For the same state, `work next` and `work evidence read` return `store-unavailable`, a `store-*` code.
2. A false claim. The message says "Make Docs refused this work store write, and nothing changed."
3. A side effect. The shared Store session creates a new, empty Store before the refusal. After it, `work status` reports "not bound" instead of "this computer has no Make Docs Store".

The read commands (`work status`, `work next`, `backlog snapshot`, `work evidence read`) make no Store. The write commands from before W29 (`work evidence record`, `lifecycle start`) also create a Store when none exists, but they then do their work and do not refuse.

**Why it matters**: An agent that handles Store problems by their `store-*` code (as the project router tells it to: stop only that operation, report it, and continue Store-free work) does not see this refusal as a Store problem. It gets a setup next step for a checkout binding instead. The "nothing changed" line is not true, and the empty Store changes what the next command reports.

**Recommendation**: Option A: keep the behavior. This needs a PRD 52 R-WORK-STORE-2 change that allows `work-store-refused` and a created Store for a write without a Store, and a fix of the "nothing changed" words. Option B (recommended, inside W29): each work write command checks for an absent or unusable Store before the shared Store session opens, returns the typed Store outcome with its `store-*` code and the pointer to the `docs/work/` files, and creates nothing. B matches R-WORK-STORE-2 as written and needs no PRD change.

**To close**: The owner chooses. For B: the five write commands return the `store-*` code with no Store, make no Store, and a test proves both on the CLI and MCP. For A: PRD 52 states the behavior, with a Requirement History entry, and the refusal text says that a Store was made.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option B. The shared Store session of every registry write operation now checks for the Store database before its write admission opens. With no Store, it returns `store-unavailable`, the same code and words that `work next` gives for that state ("This computer has no Make Docs Store. Nothing changed, and Make Docs created no Store."), with "Run make-docs setup to create the Store" and, for the work queue commands, the pointer to the `docs/work/` files. It creates no folder, database, WAL, SHM, or lease file. This covers 26 registry write commands on the CLI: the seven work queue writes (`work sync`, `claim`, `release`, `report`, `close`, `export`, `add`), `work evidence record`, `backlog cache write`, `resource ensure`, `project surface ensure`, the eight `lifecycle` writes, `project layout prepare`, `apply`, and `verify`, `project state recover`, and `project doctor fix`. In released 2.0.9, only `lifecycle start` and `work evidence record` worked with no Store, creating one as a side effect; the others created a stray empty Store and then failed. Now all of them refuse the same way. Over MCP, these tools already refuse earlier with `store-denied`, because there is no connection key, so MCP behavior did not change. No PRD text changed: PRD 52 R-WORK-STORE-2 already asks for the typed outcome, and PRD 38 R-DB-4 and R-TEST-12 let only setup create a Store. Setup is not a registry operation and still creates the Store. Read commands keep their own refusal words. A Store that exists while this checkout is not bound still gives `work-store-refused`; that state is not part of this decision. Tests: `packages/cli/tests/w29-r0-p6-package-parity.test.ts`.

### D-070 Setup Of a Clone With a Saved Project ID and a New Store Hides `--adopt`

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Routed to the setup and adoption area (the W22 R2 portable checkout adoption backlog owns setup and adoption). Not built in W29. | Found in W29 R0 P6. Evidence: [W29 R0 P6 follow-ups](../work/2026-11-21-w29-r0-work-store/evidence.md#follow-ups). Related: D-050. |

**Issue**: A person who clones a project that has a saved `projectId`, on a computer with no Store, and runs setup non-interactively needs four commands, and the first two do not name the one that works:

1. `make-docs setup --adopt --yes` refuses: "This checkout cannot be adopted yet. The Store is absent. Checkout move needs a usable Store." It gives no next step.
2. `make-docs setup --yes` makes the Store and stops: "The reviewed plan does not permit migration (ambiguous-ownership)." Next: "Run make-docs setup again to review and recover the project change."
3. `make-docs setup --yes` again stops: "This checkout has a project ID but no installed record in this Store." Only now does the next step name `make-docs setup --adopt --yes`.
4. `make-docs setup --adopt --yes` completes.

Steps 2 and 3 exit 0 although setup is blocked. A second worktree of the same project also needs `make-docs project checkout apply --review <digest>` before `setup --adopt --yes`.

**Why it matters**: The first command a person would try for an existing project refuses with no way forward, and the next two send the person around a loop. An agent that follows each next step needs four runs.

**Recommendation**: `setup --adopt` creates the Store when it is absent and then adopts the checkout in one command. At least, the first refusal and the `ambiguous-ownership` stop name `make-docs setup --adopt --yes` as the next step.

**To close**: The setup and adoption owner chooses the fix. A test on a clone with a saved project ID and no Store shows that one command, or at most two with the first naming the second, completes the adoption.

**Update 2026-12-14**: The refusal of step 1 now names its next step ([PRD 05](./05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-SETUP-7): "There is no Make Docs Store on this computer. Nothing changed. Run `make-docs setup` in this clone. It makes the Store. The project ID stays." A test proves the text, that nothing is written, and that plain setup then completes with the same project ID. The item stays open: `setup --adopt` still does not make the Store itself, and steps 2 and 3 were not examined again.

### D-071 Factory Round Count After the Limit Carries Forward

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-41 and the factory contract state it. | W30 R0 P3 T13 builds and tests the rule. |

**Question**: When a factory assignment reaches its correction round limit and stops, how does a new try of the same job start?

**Why it matters**: The owner approved a round count that the CLI enforces and that survives a takeover. A new assignment that starts at 0 would let a foreman reset the limit by stopping and starting again.

**Recommendation**: Option A (stated now): a new assignment for the same job (unit, role, and part label) starts at the count of the one before it, and only the person can reset the count, through a `once` grant for the action `reset-correction-rounds`, which `factory assignment start` spends. Option B: a new assignment starts at 0, and the run Skill must ask the person first, with no CLI check. Option A keeps the limit a real limit and reuses the grant rules, so no new command is needed.

**To close**: The owner confirms; PRD 53 R-FACTORY-41 and the contract match the choice; W30 R0 P3 T13 tests it.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option A. A new try of the same job (unit, role, and part label) keeps the round count. Only a `once` grant for `reset-correction-rounds` resets it, and `factory assignment start` spends that grant. PRD 53 R-FACTORY-41, its Requirement History, and the factory contract state the choice. The CLI check is built in W30 R0 P3 T13.

### D-072 Factory Grants Stay Outside the Resolved Plan Digest

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-24 and R-FACTORY-55 and the factory contract state it. | W30 R0 P3 T17, T18, and T20 build and test the rule. |

**Question**: Are grants part of the resolved plan and its digest?

**Why it matters**: A change in the plan digest drifts the workflow and needs a new test task. Grants change often: a `once` grant is spent on first use, and a person can add one in answer to an escalation.

**Recommendation**: Option A (stated now): grants stay in the Store beside the plan, are shown with it, and are never part of its digest. A grant changes what the foreman may do without asking, not the wiring. Option B: standing grants are part of the plan, and `once` and `run` grants stay outside. Option A avoids a new revision and a new test task for each grant.

**To close**: The owner confirms; PRD 53 R-FACTORY-24 and R-FACTORY-55 and the contract match the choice; W30 R0 P3 T18 tests it.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option A. Grants stay in the Store, outside the resolved plan and its digest. `factory workflow show` lists them beside the plan, and no `.make-docs/factory/` copy ever holds a grant. PRD 53 R-FACTORY-24 and R-FACTORY-55, their Requirement History, and the factory contract state the choice. The CLI checks are built in W30 R0 P3 T17, T18, and T20.

### D-073 Scope of `factory status`

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23, with one group for each running factory. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-27, R-FACTORY-51, and R-FACTORY-65 state it. | W30 R0 P3 T8 and T29 build it. W30 R0 P2 adds the checkout ID to the assignment record. |

**Question**: Does `make-docs factory status` show one project or every project on this machine?

**Why it matters**: On 2026-11-23 the owner chose option A for factory project scope: writes name their project, and reads may keep the current folder default and show which project they read. `factory status` is the person's main view. One Store serves every project on a machine, so status could show all of them. But readiness comes from each project's config file and type file, which live in a checkout.

**Recommendation**: Option A: one project. Status works like the other reads. It shows the named project, or the project of the current folder, with the machine tool states that affect that project's workflows. Option B: every project on this machine, grouped and named by project. A person sees all factory work at once, but a project with no bound checkout, or more than one, can show only its saved records, and its readiness stays unknown. Option A is recommended. It matches the other reads and needs no checkout choice for each project. Option B can be added later as a separate option without breaking option A, and that later option would be new behavior.

**To close**: The owner chooses. PRD 53 R-FACTORY-65, the project scope table, the factory contract, and the design state the choice. W30 R0 P3 T29 builds it.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option A, with one change. Several factories can run in one project at once, each in its own worktree. So `factory status` shows one project, named or taken from the current folder, with one group for each running factory: grouped by checkout, then by lifecycle run. Each checkout group shows its own readiness from that checkout's config file and type file. `--run <run-id>` shows one run. Each assignment records the checkout ID of the checkout that `assignment start` named, not a worker's working copy. A view of every project on this machine may come later as a separate option, as new behavior. PRD 53 R-FACTORY-27, R-FACTORY-51, and R-FACTORY-65, the factory contract, and the design state the choice. W30 R0 P3 T8 and T29 build it.

### D-074 Factory URI Paths

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-66 and [PRD 52](52-work-store-and-work-queue.md) R-WORK-URI-1 state the paths. | W30 R0 P3 T30 builds them. |

**Question**: Which paths does the `make-docs://project/<project>/factory/` family use?

**Why it matters**: A URI is a stable identity. Once a path ships, agents and tests rely on it, and it cannot change. The owner chose on 2026-11-23 that factory URIs live under the project URI and name the project in full, resolved only through `project_register`. The exact paths are still open.

**Recommendation**: Option A (recommended): `factory/` lists the workflows with their latest and `ready` revision numbers; `factory/workflows/<name>` shows the latest resolved plan revision; `factory/workflows/<name>/revisions/` lists the kept revisions; `factory/workflows/<name>/revisions/<n>` shows one revision; and `factory/assignments/` lists the open assignments. Machine records get no URI. Option B: the same paths, but a named revision uses `factory/workflows/<name>@<digest>`, and one job also gets `factory/assignments/<unit>/<role>/<part>`. Option A is recommended. A revision number is short and fits the list shape. The `@` form would be new URI syntax, and a digest is 64 characters long. A one-job path needs a unit in one path part, and a role or part name could look like a coordinate part. The `assignments/` list covers the need. In both options, a factory URI read shows only saved records and not the live readiness state, because a project URI names no checkout.

**To close**: The owner approves a path set. PRD 53 R-FACTORY-66, PRD 52 R-WORK-URI-1, the factory contract, and the design state the approved paths as current. W30 R0 P3 T30 builds them.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option A. The paths are `factory/`, `factory/workflows/<name>` (the latest saved plan), `factory/workflows/<name>/revisions/`, `factory/workflows/<name>/revisions/<n>`, and `factory/assignments/` (the open jobs, each with its lifecycle run ID). No path shows one job, no path uses an `@<digest>` form, and machine records have no URI. A read shows saved records only and ends with a note to run `factory status` in a checkout for the live readiness state. PRD 53 R-FACTORY-66, PRD 52 R-WORK-URI-1, the factory contract, and the design state the paths. W30 R0 P3 T30 builds them.

### D-075 Factory MCP Tools That Name Another Project

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-23. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-67 states it. | W30 R0 P3 T31 builds it. |

**Question**: How does the PRD 25 R-ACCESS-6 check admit a factory MCP tool call, for a read or a write, that names a project other than the project of the folder where the agent works?

**Why it matters**: On 2026-11-23 the owner chose option B for the extra scoping ideas. The W29 rule, where the Store read grant of the agent's folder allows every project URI, covers factory URI reads only. Factory MCP tools keep the R-ACCESS-6 check of machine and project grants and target scope. Every project write names its project (PRD 53 R-FACTORY-63), and a read can name one too (R-FACTORY-65). A foreman often works in one folder and serves another project. Some reads also reach outside the agent's folder: for example, `factory_status` reads the config file and type file of other checkouts. R-ACCESS-6 does not yet say which project's grant a named-project call needs.

**Recommendation**: Option A: the named project is the target. R-ACCESS-6 checks a current Store grant for the project that the call names, a read grant for a read and a write grant for a write. Without one, the call is refused as `store-denied`, names that project, and names the step that grants it. Option B: a factory MCP tool may name only the project of the folder where the agent works. A call for another project is refused, and the person uses the CLI or an MCP connection in that project. Option A is recommended. It keeps one policy, it matches "target scope" in R-ACCESS-6, and a foreman can still serve a project from another folder after the person grants it. Both options are new behavior.

**To close**: The owner chooses. PRD 53 R-FACTORY-67, PRD 25 R-ACCESS-6 when its text changes, the factory contract, and W30 R0 P3 T31 state the choice.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option A. A factory MCP tool call, read or write, is checked under R-ACCESS-6 against the grant of the project that it acts on, also when that project is not the project of the agent's folder. A read needs that project's Store read grant, and a write needs its Store write grant. Without it, the call is refused as `store-denied`, and the message says how to grant the access. PRD 53 R-FACTORY-67, its Integrations line, the factory contract, and the design state the choice. PRD 25 R-ACCESS-6 already checks project grants and target scope, so its text does not change. W30 R0 P3 T31 builds the check. This is new behavior.

### D-076 Native Command Rule for the Assignment Command

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option C on 2026-11-23: rename the command to `factory assignment save` (MCP `factory_assignment_save`). | W30 R0 P3 applies the rename. |

**Question**: Should a native command rule (a harness permission rule for a CLI command) be able to approve the command that moves a factory assignment, records a check, or records a grant use?

**Why it matters**: The harness access contract refuses the word `update` anywhere in a command rule, so that no rule can ever approve `make-docs update`, the self-update command. The command was planned with the end word `update`. While it was a command rule candidate, setup refused every project. W30 R0 P3 first removed it from the command rule candidates, so an agent that uses native command rules could not record an assignment move through the CLI.

**Options**: Option A kept that safe default and used MCP for assignment moves. Option B refused `update` only as the first word of a command rule, which changed the harness access contract. Option C renamed the command to `factory assignment save`, with an approved end word.

**Resolution**: Closed on 2026-11-23 at the owner's choice of option C. The command is `factory.assignment.save`, `make-docs factory assignment save`, and the MCP tool `factory_assignment_save` (23 characters), with the same behavior. It had never been released, so it has no former-name alias. It is a native command rule candidate again, and setup admits it. The harness access contract does not change. PRD 53, PRD 39, PRD 38, the factory design, the factory contract, the W30 R0 plan, and the backlog state the name. This is new behavior: the name.

### D-077 Names of the Backup and Grant-Use Follow-Up Commands

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-24: keep `factory file-backup save` (MCP `factory_file_backup_save`) and `factory grant-use record` (MCP `factory_grant_use_record`). | None. The W30 R0 follow-up build already uses the names. |

**Question**: Which CLI paths and MCP names do the backup command and the claim-level grant-use command get?

**Why it matters**: On 2026-11-23 the owner approved a backup command named `factory backup save` (MCP `factory_backup_save`), and a grant-use command with `factory grant use` as an example. Neither name passes the existing rules. The harness access contract refuses the word `backup` anywhere in a native command rule, as it refuses `update` (D-076), so setup would refuse every project while `factory backup save` is a command rule candidate. PRD 39 R-NAME-2 needs an approved end word, and `use` is not one.

**Options**: For the backup command, option A is `factory file-backup save` (MCP `factory_file_backup_save`, 24 characters). The word `file-backup` is one hyphenated word under R-NAME-2, it is not the refused word, and it keeps the word that the PRDs use for the record. Option B is `factory file save` (MCP `factory_file_save`), with no trace of the refused word. For the grant-use command, the build uses `factory grant-use record` (MCP `factory_grant_use_record`, 24 characters), with the approved end word `record`. The other way is to add `use` to the approved end words and use `factory grant use`.

**Resolution**: Closed on 2026-11-24 at the owner's choice of option A. The commands are `factory file-backup save` and `factory grant-use record`. The build followed the D-076 precedent, option C: it picked names that the rules admit, and the harness access contract and the approved end words do not change. Neither name had been released, so neither has a former-name alias. PRD 53 R-FACTORY-70 and R-FACTORY-71, PRD 39 R-RUN-1, the factory contract, and both factory Skills state the names. This is new behavior: the names.

### D-078 Backup Records Whose Checkout Folder Is Gone for Good

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option B on 2026-11-24: the reviewed removal may drop a backup record whose files are not found on this computer now. | None. The build drops such a record only in `factory workflow clean` with a review digest. |

**Question**: What happens to a factory backup record when the checkout folder that holds its file never comes back?

**Why it matters**: On 2026-11-24 the owner decided that a backup record goes only together with its file, and that a record stays and is reported when its checkout is not available ([PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-74). That rule has one hard case. When the folder is gone for good, the record can never go. It then stops `factory workflow clean` for that workflow with `backup-file-out-of-reach`, and the scoped cleanup of a pruned project keeps that workflow's rows. Nothing is lost and nothing is wrong, but those rows stay in the Store with no way out.

**Options**: Option A keeps the build as it is. The record stays, each cleanup reports it, and the workflow cannot be removed until the folder is back and bound. Option B adds an explicit choice to the reviewed removal: the review lists each record whose folder is gone, and the person can approve dropping those records with the rest of the workflow. The review digest covers that choice, so nothing is dropped silently.

**Recommendation**: Option B. It keeps the owner's rule for every normal case and gives a reviewed way out for the one case that has none.

**Resolution**: Closed on 2026-11-24 at the owner's choice of option B. This is new behavior. `factory workflow clean` with a review digest drops a backup record when its files are not found on this computer now (removed, renamed, or on a drive that is not connected): no reachable checkout of the project holds its path, and nothing is at the path. The review lists each such record by name, marked "record dropped, files not reachable", and the review digest covers each one. The title of this entry says "gone for good", but the software cannot know that. If a file still exists, for example in a renamed folder or on a drive that is not connected, it stays where it is, and no later cleanup finds it. The review says so. The owner accepted this on 2026-11-24 (option A on the round 4 question): a record can be dropped while its files stay in a renamed folder or on a drive that is not connected, the output says so in plain words, and no new refusal rule is added. A record whose file is still on the computer, in a folder that is not a bound checkout, still stops the removal with `backup-file-out-of-reach`. Routine cleanup does not change: it keeps such a record and reports it. The scoped cleanup of a pruned project does not change either: it is not a reviewed removal, so it keeps each workflow that has a backup record. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-73 and R-FACTORY-74 and the factory contract state the rule.

### D-079 Reach of the Workflow Removal Into Other Checkouts

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-24: the reviewed removal reaches the backup files in the project's other bound checkouts too. | None. The build already did this. |

**Question**: Does `factory workflow clean` delete the workflow's backup files in other bound checkouts of the same project, or only in the checkout that the call names?

**Why it matters**: The owner's rule of 2026-11-24 says that routine cleanup keeps a record whose file is in another checkout. The removal is different: it must delete every backup record of the workflow, or the assignments and the binding cannot go. With one named checkout only, a workflow with backups in two checkouts could never be removed, because each call would find the other checkout's records out of reach.

**Options**: Option A, as built: the reviewed removal reaches every bound checkout of the named project whose folder is on this machine. The review counts those backups before the person approves. Routine cleanup still reaches only its own checkout. Option B limits the removal to the named checkout, and adds a first step that removes one checkout's backups of the workflow, so the person runs it once in each checkout.

**Recommendation**: Option A. The person reviews and approves the removal, the files are in folders that Make Docs owns, and one command finishes the job.

**Resolution**: Closed on 2026-11-24 at the owner's choice of option A. The build already reached every bound checkout of the named project whose folder is on this machine, with the same link check and the same locked-folder check in each one. The review now names each checkout that holds a backup file of the workflow, with the count of files there. Routine cleanup still reaches only its own checkout. [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-73 and R-FACTORY-74 and the factory contract state the rule.

### D-080 A Checkout Folder That Is a Symbolic Link

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose option A on 2026-11-24: allow it. Factory cleanup and the reviewed workflow removal may follow a symbolic link at the checkout folder itself. A link below the checkout folder stays refused. | None. The build already works this way, and a test proves both parts. |

**Question**: May factory cleanup and `factory workflow clean` delete backup files when the checkout folder that the person named is a symbolic link?

**Why it matters**: Make Docs deletes no backup file through a symbolic link ([PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-74). The round 3 check asked whether that rule also covers the checkout folder itself. Some people keep a project in one place and reach it through a link.

**Options**: Option A allows a link at the checkout folder, because the person registered that folder as a checkout with `make-docs setup`, and refuses every link below it. Option B refuses a checkout folder that is a link.

**Resolution**: Closed on 2026-11-24 at the owner's choice of option A. A checkout folder can be a symbolic link: the person registered it, so Make Docs follows it to the real folder. Below the checkout folder, each part of a backup path is still read without following a link, and a link there is refused with `backup-path-unsafe` in the removal and kept as `unsafe-path` in cleanup. The build did this before the decision, so no code changed. The factory contract states the rule.

### D-081 Setup Writes the Name of a New Project

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner chose on 2026-11-25: when setup creates the config of a new project, it also writes the proposed `projectName`. An existing config is never given a name. | None. The build and its tests are done. |

**Question**: Does setup write the proposed project name, or does it only show it?

**Why it matters**: A project with no name has no readable project URI, and each new project needed one hand edit of `.make-docs/config.yaml`. The W29 R0 P5 decision kept setup from writing the name, because a write would turn every setup of an existing project into a config change.

**Options**: Option A writes the proposed name only when setup creates the config of a new project, and never changes a config that exists. Option B keeps the proposal only.

**Resolution**: Closed on 2026-11-25 at the owner's choice of option A. This is new behavior. A new project gets its name at once. Setup already writes the config of a new project for the first time, so this is no surprise change. Existing projects stay unchanged, `projectName` stays optional, and a project with no name keeps working. The owner did not choose the rules that follow. The build chose them to keep the decision safe: Setup never fails because of the name. Before it plans the write, setup reads the Store register when it can read the Store. When another project holds the name, or the folder name gives no usable name, setup writes no name, finishes, and tells the person to choose a name and add `projectName` to the config. With no readable Store, setup writes the name, and the next Store write for the project refuses a held name with a typed next action. After the write, setup reads the register once more and tells the person when another project took the name in between. A folder that the Store still records from an earlier setup is not a new project, so setup shows the proposal there and writes no name. [PRD 38](38-global-store-and-project-state.md) R-ID-8 states the rule.

**Evidence**: `packages/cli/tests/setup-new-project-name.test.ts` proves each case with a temporary Store: a new project gets the name, an existing config with no name does not change, a folder with no usable name gets no name, a name that another project holds is not written and setup completes, a dry run writes nothing, and a linked git worktree uses the folder name of its main checkout. The code is in `packages/cli/src/store/project-register.ts` (`decideProjectNameForNewConfig`), `packages/cli/src/store/installation-state.ts` (`findProjectNameHolderForSetup`), and `packages/cli/src/cli.ts`.

### D-082 Store Schema Version 10 Locks Out Older Clients

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Accepted design decision (DR-2, SD-14): one schema step from version 9 to 10 carries the evidence, request receipt, factory pattern, correction subject, and decision records, and ships in one release. | Backlog phases P6 and P15 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 38](38-global-store-and-project-state.md) R-DB-8 and R-LIFE-8 state the rule. Closed on 2026-12-13 by the W36 R0 P15 acceptance ([evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#readiness-report-t13)); it ships with the schema 10 release. |

**Issue**: After the migration, every older Make Docs CLI refuses the whole Store with its newer-schema message, also for work that does not use the new records. A person with an older CLI on the same machine must upgrade it.

**Why it matters**: A person can be locked out of every Store-backed command until they upgrade. A partial release of the schema without all of its features would lock people out for no benefit.

**Recommendation**: Ship the schema step once, with every feature that uses it, behind the explicit migration route with a verified backup. State the lockout and the minimum version in the release notes.

**To close**: A published older CLI refuses a migrated Store with its newer-schema message (MD-4 T8 and MD-7 U23 real form), the refusal stays distinct from `upgrade-required`, the release notes name the minimum version, and the release ships every schema version 10 feature together.

**P14 acceptance update (2026-12-09)**: Track A remains schema 9 at head 5c35b969; migration/old-client schema-10 acceptance stays P6/P15. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

**[P15 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p15-schema-10-acceptance-and-wave-close) (2026-12-13)** Published 2.1.1 returned `store-unsafe` with its newer-schema message after conversion. Both published clients lost access to the released checkout. The minimum reader is 2.2.0. Keep open through joint shipment.


### D-083 Setup Rotates Working MCP Keys and Blocks Reformatted Codex Entries

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect. The accepted MD-1/2 design keeps a key valid for this Store and harness and decides Codex entry ownership by meaning. | Backlog phases P1, P2, and P14 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-MCP-KEY and R-CODEX-ENTRY state the rule. |

**Issue**: A real move of the Make Docs executable rotates the MCP key of every MCP harness with no rotate request, so running clients stop working; the matcher accepts a key that another harness owns. A Codex rewrite drops the entry's comment marker, after which setup blocks a working entry, and setup offers a manual paste that makes a duplicate table. Proven in fixtures; see the [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md1-md2-native-entry-and-key-evidence.md).

**Why it matters**: A normal setup run breaks working agent connections, and the suggested fix can corrupt the person's Codex config.

**Recommendation**: Keep valid keys, rotate only on request or for an invalid key, decide Codex ownership by meaning with exact span writes, and offer a manual entry only for a missing entry in a file setup cannot write.

**To close**: MD-1/2 cases R1 to R38 pass at their required boundaries, including the relocated installed executable with a real MCP client (R32), on the Windows, macOS, and Linux matrix ([D-041](#d-041-core-platform-parity-is-broader-than-current-windows-proof)).

**P14 acceptance update (2026-12-09)**: Final candidate passes real 2.1.0/2.1.1 receipt and R31 tests, exact-entry SDK relocation, all three adapter key checks and cross-Store rejection locally. Windows/Linux EB4 remains unrun. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-084 Upgrade Refuses Intact Older Router Blocks and Its Recovery Refuses Too

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect. The accepted MD-7 design classifies by trust and integrity before freshness and gives one recovery that keeps harness choices. | Backlog phases P3, P4, and P14 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS and [PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-30 to R-SETUP-CLI-32 state the rule. |

**Issue**: After the published 2.1.0 to 2.1.1 upgrade, a project command refused an intact, unedited 2.1.0 router block with one message for edited, malformed, and older blocks, and the named `setup reconfigure` then refused for missing harness methods. See the [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-upgrade-evidence.md).

**Why it matters**: People cannot keep working after an upgrade, and the printed fix does not work.

**Recommendation**: Use the shared classifier, refuse only the four guarded operations, and print one complete recovery command that keeps every harness method, including `none`, and the resource selection.

**To close**: MD-7 cases U1 to U26 pass, with U1 to U4 on the published packages at EB3, CLI and MCP parity, and the platform matrix.

**P14 acceptance update (2026-12-09)**: None/configured/resource upgrade recovery and repeat pass. Required W36-I9 is blocked by the existing prepared-layout recovery choice; source injected repair is not its EB3 proof. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-085 Work Evidence Overwrites Earlier Records

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Defect. The accepted MD-4 design replaces the overwrite with append-only events, aliases, a current view, and tracked findings. | Backlog phases P6 to P8 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 52](52-work-store-and-work-queue.md) R-WORK-EVIDENCE and [PRD 38](38-global-store-and-project-state.md) R-DB-8 state the rule. Closed on 2026-12-13 by the W36 R0 P15 acceptance ([evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#readiness-report-t13)); it ships with the schema 10 release. |

**Issue**: The Store keeps one evidence row per kind and phase, so a new record replaces the old one, task and stage records collapse to their phase, and a later `passed` review hides earlier defects.

**Why it matters**: Review and closeout decisions can rest on lost history, and a defect can disappear without a resolution.

**Recommendation**: Migrate each row to a baseline event, append every later record, and block closeout on open tracked findings. State plainly that history lost before the upgrade cannot be recovered.

**To close**: MD-4 cases T1 to T49 pass at their boundaries, and the migration summary says that overwritten history cannot be recovered.

**[P15 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p15-schema-10-acceptance-and-wave-close) (2026-12-13)** Four published rows retained their values and times. A new typed review and note appended to history. The conversion warned that earlier overwritten records cannot be recovered. Keep open for the Windows and Linux T16 results.


### D-086 Release Digest and Version Guards Are Optional Maintainer Checks

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Accepted design decision (MD-6): G1 digest immutability, G2 explicit release intent, and G3 a `latest` that never moves backward are optional and droppable one by one; the pull request #74 behavior is kept. | Backlog phase P5 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 10](10-packaging-validation-and-release-reference.md) R-RELEASE-GUARD states the rules. |

**Issue**: A version or digest change alone made a pull request a release pull request, which is a circular signal; published digest files and the `latest` order have no guard. See the [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md6-release-guard-evidence.md).

**Why it matters**: A maintainer can change published evidence or move `latest` backward by mistake. A dropped guard leaves its risk in place.

**Recommendation**: Plan all three guards as separate tasks. Drop a guard only by an explicit backlog decision that records the remaining risk here.

**To close**: MD-6 cases V1 to V18 pass on fixture repositories for each shipped guard, and each dropped guard is recorded with its reason.

**P14 acceptance update (2026-12-09)**: Production release-guard cases pass locally at their injected-lookup boundary; version/digest files and publication remain unchanged. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-087 Older Clients Cannot Name a Minimum Version for a Newer Store Schema

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Plan maintenance action MA-7: released CLIs keep their existing text; the new CLI records the minimum version for schema version 10 and names it for any later schema. | Backlog phase P6 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 38](38-global-store-and-project-state.md) R-LIFE-8 states the rule. |

**Issue**: The existing newer-schema message of a released CLI says only that the Store uses a newer schema; it cannot name the package version that reads it.

**Why it matters**: A person locked out by D-082 does not learn from the message which version to install.

**Recommendation**: Record the minimum version in the schema journal description and the release notes now, and make the new CLI's own newer-schema message name the minimum version for any later schema.

**To close**: The schema version 10 journal row and the release notes name the minimum version, and a test proves that the new CLI names it for a synthetic later schema.

**[P15 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p15-schema-10-acceptance-and-wave-close) (2026-12-13)** The schema 10 journal and release input name 2.2.0. The synthetic schema 11 case names 3.4.5 from its own journal and omits the minimum when the journal is unreadable. Published clients retain their original messages.


### D-088 Legacy Correction Round Counts Need a Subject Migration

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Accepted design decision (MD-3 DR-10): the migration creates one legacy correction subject per non-final job with a round count above 0, with the real count, no cap, and no invented finding. | Backlog phases P6 and P11 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 53](53-factory-setup-and-orchestration.md) R-FACTORY-81 states the rule. |

**Issue**: Round counts at schema version 9 belong to jobs, not issues. Jobs cannot be summed, because independent jobs were not always one issue.

**Why it matters**: A wrong migration either gives an issue a new budget or merges unrelated issues.

**Recommendation**: Migrate per job, report each unit with a legacy subject at or past its limit, and let a new finding continue a legacy subject explicitly.

**To close**: MD-3 case C9 passes and the migration summary names each unit at or past its limit.

**[P15 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p15-schema-10-acceptance-and-wave-close) (2026-12-13)** MD3-C9 passed again with a published Store fixture. Independent job counts of 2, 3 and 27 survived without a cap. The summary named units at or above the limit. The installed cross-role case kept one issue through rounds 1, 2 and 3.


### D-089 Setup No-Op and Guard Disagree on Router Ownership

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Confirming | Reported by the owner; not reproduced. The accepted subset of the MD-7 ownership amendment gives setup, the guard, and diagnostics one ownership rule. | Backlog phases P4 and P14 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md), including the finite historical route probe MD-7 U43. [PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-2 and R-UPGRADE-CLASS-6 state the rule. |

**Issue**: A project ready at 2.1.0 upgraded to 2.1.1, completed an explicit-method reconfigure, and then every setup preview was a no-op while `project surface ensure` still refused `.make-docs/AGENTS.md` for untrusted ownership. A router recorded as `project-owned` is a strong conditional explanation, not a diagnosis. See the [reported ownership evidence](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-reported-ownership-evidence.md).

**Why it matters**: Setup says nothing is wrong while a guarded command refuses, so the person has no route to fix the project.

**Recommendation**: Use one Step 1 function for setup, the guard, and diagnostics, and make every ownership item reviewable with a per-path disposition.

**To close**: MD-7 U28 to U31 pass, and U43 records each supported route that makes the reported state or names the route it could not find as a limit.

**P14 acceptance update (2026-12-09)**: Finite U43 probe ran ten supported routes across real 2.1.0/2.1.1. Edited adoption makes a fully proved active project-owned router; real headless, interactive and partial-machine review paths are recorded. No U30 writer route was found within this budget; the original owner report is not claimed reproduced. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-090 A Kept Router Is Unreachable by Any CLI Input

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect found by source reading. The accepted amendment adds a per-path return to management. | Backlog phase P4 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-34 and [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-1 state the rule. |

**Issue**: Setup preserves a `project-owned` router as a no-op that neither `--conflicts keep` nor `--conflicts overwrite` reaches, so a kept file can never return to management.

**Why it matters**: A person who kept a file once cannot undo that choice with any supported command.

**Recommendation**: Add `--conflict-resolution <path>=<keep|overwrite>` and the interactive per-path disposition.

**To close**: MD-7 U29 passes in its interactive and headless forms, including the duplicate refusal.

**P14 acceptance update (2026-12-09)**: Real published kept-router state returns to management through explicit per-path headless and terminal review, preserves user prefix and reaches no-op repeat. Full P14 still awaits its other required boundaries. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-091 Setup Promotes Unresolved Router Records When Bytes Equal the Running Body

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect found by source reading. The accepted amendment carries records and never promotes them from equal bytes. | Backlog phase P4 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2 and R-INSTALL-PLAN-3 state the rule. |

**Issue**: When a router's bytes equal the running body, setup rebuilds its records as verified and managed, also when the earlier records were untrusted and no one chose to adopt the file.

**Why it matters**: An unproven file silently becomes managed, and a later setup can overwrite content that was never Make Docs content.

**Recommendation**: Carry the earlier records, change only the three source fields the loader requires, and promote only through an explicit per-path adoption.

**To close**: MD-7 U30 (g) passes, and the record-only changes of a run are exactly RC1 to RC5.

**P14 acceptance update (2026-12-09)**: Edited-to-current-body EB3 comparison remains protected; synthetic untrusted/equal-byte cases pass separately. No historical U30 route was manufactured. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-092 A Kept Router Outside `--adopt` Plans a Ledger That Fails Final Validation After Writes Start

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect found by source reading. The accepted amendment checks every planned ledger with the loader before any write. | Backlog phase P4 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-5 states the rule. |

**Issue**: A kept router outside `--adopt` can produce a planned ledger that the loader rejects only at the final commit, after project writes began.

**Why it matters**: A run can stop half-way with project changes and an invalid pending ledger.

**Recommendation**: Validate the planned ledger before any project or Store write and never save an invalid pending after-ledger.

**To close**: MD-7 U33 passes with no project or Store write before the refusal.

**P14 acceptance update (2026-12-09)**: Planned-ledger validation and scoped keep/adoption checks pass before publication at the tested boundaries. No false complete result is inferred for a blocked plan. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-093 Status Reports Ready for a Ledger That Does Not Load

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect found by source reading. The accepted amendment makes status run the loader before `ready` and adds `ledger-invalid`. | Backlog phase P4 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 38](38-global-store-and-project-state.md) R-XFER-12 states the rule. |

**Issue**: `project state status` can report `ready` from row presence while the committed ledger fails the loader.

**Why it matters**: The person is told the project is ready, and the next command fails with no useful route.

**Recommendation**: Load the ledger before reporting `ready`, report `ledger-invalid` with the failed rule and record path, and offer no command that cannot help.

**To close**: MD-7 U32 (a) to (c) pass for status and every guarded and setup surface.

**P14 acceptance update (2026-12-09)**: Ledger-invalid output is truthful. U42 CLI and compatibility identify the nested child, but authenticated project_state_status returns store-not-configured without its removed project grant. That required diagnostic/authorization gap remains open. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-094 A Direct Recovery Replays Files Before the Commit Rejects Its Ledger

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Defect found by source reading. The accepted amendment admits a recovery mode read-only in the shared recovery core before any cleanup, lock, or replay. | Backlog phase P4 of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md). [PRD 38](38-global-store-and-project-state.md) R-XFER-11 states the rule. |

**Issue**: A direct `project state recover` of a pending operation whose candidate ledger does not load runs its cleanup, lock, and file replay, and only the terminal commit rejects the ledger.

**Why it matters**: A recovery that cannot succeed changes project files and Store state first.

**Recommendation**: Check the candidate of the requested mode before anything that could change state, for a dry run and an apply, in every caller.

**To close**: MD-7 U32 (d) to (f) and U34 pass for their in-scope parts: admission refusals and dry runs leave project files, Store rows, and the named lock files equal.

**P14 acceptance update (2026-12-09)**: Resume/rollback admission checks leave snapshots unchanged for dry-run and apply. Post-admission cleanup remains explicitly outside W36 as MD-9. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

### D-095 No Guarantee Yet for Refusals After Admission of a Recovery Apply

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Deferred | Owner-approved scope split of 2026-12-08 (plan decision record PD-27): the cleanup redesign is deferred as separate tracked work and is not fixed in W36. | Tracked outside W36 as board item MD-9; see the [ownership amendment integration record](../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md#deferred-recovery-cleanup-work). [PRD 38](38-global-store-and-project-state.md) R-XFER-11 and [PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-11 state the limit. |

**Issue**: After a recovery apply is admitted, its existing dead lease cleanup, dead lock row cleanup, writer lock, and replay steps keep today's order and effects. A refusal after admission, or a candidate that changes after admission, can leave changed Store state, lock files, or session entries, and on Windows a session entry or empty session folder can remain under PRD 38 R-DB-3. The proposed fix failed its final verification for three stated reasons.

**Why it matters**: A person can see a recovery refuse after it already changed state outside the admission guarantee.

**Recommendation**: Keep the limit stated in PRD 38 and PRD 18 and never describe such a refusal as changing nothing. Solve it in a later design that fits the existing coordination and platform rules.

**To close**: A later accepted design and its implementation give a proven guarantee for refusals after admission, including Windows session cleanup, with the deferred cases MD-7 U32 (g) and (g2) passing.

### D-096 A Replaced Folder Path Keeps a Foreign Checkout Claim

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Reported by the owner on 2026-12-08; mechanism confirmed by source reading. The MD-10 amendment of the [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md) adds diagnostics in Track A and a reviewed release in the schema 10 release unit. | Track A part: backlog phases P3 and P14 (MD10-D cases). Release part: P6, P16, and P15 (MD10-K cases, W36-I14). Closed on 2026-12-13 by the W36 R0 P15 acceptance ([evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#readiness-report-t13)); it ships with the schema 10 release. |

**Issue**: When one project's folder is moved aside and another project with a different project ID is placed at the same path, the Store still binds the path to the first project. Status names no action, previews block with no candidates, Store clean does not help, no supported release exists, and a held project name can block adoption.

**Why it matters**: The person has no supported way forward and can loop on printed steps.

**Recommendation**: Report the claim with one truthful next action now. Add a reviewed release that frees only the path lookup and keeps every record, with a conditional reclaim. Make setup convert a schema version 9 Store before any checkout identity check, so the release route is reachable. See the [MD-10 design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

**To close**: The MD10-D cases pass in P14 for the Track A part; the MD10-K cases and W36-I14 pass in P15 for the release part.

**P14 acceptance update (2026-12-09)**: Reviewed P3 correction 5c35b969 passes local installed alias/case/recreated-path proof and real two-home Git clone claim/refusal checks. Windows drive/UNC/junction evidence remains T8; release remains schema-track work. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

**[P15 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p15-schema-10-acceptance-and-wave-close) (2026-12-13)** The release part passed W36-I14 on macOS with a real Git clone, Store-only conversion, reviewed CLI release, separate adoption and verified reclaim. Authenticated MCP apply refused under the occupant grant. Keep open for K23 on Windows and Linux and the separate Track A result.


### D-097 Machine Store Maintenance Inherits Project Containment From the Current Folder

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Reported by the owner on 2026-12-08; mechanism confirmed by source reading. | Backlog phases P3 and P14 (MD10-S cases). |

**Issue**: `setup store check` and `setup store clean` declare no project access, but the registry takes the current folder as their target. Run from the home folder, Store check can refuse with a containment error. The direct CLI policy also loads the current folder's config.

**Why it matters**: A person cannot check or clean the Store from a normal folder, and the refusal names no working step.

**Recommendation**: Keep Store scope, an explicit containment target, and the authorization context apart, as the [MD-10 design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md) Part S says.

**To close**: The MD10-S cases pass in P14.

### D-098 An Upgrade Needs One Setup Run for Each Project

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner decided on 2026-12-15: `make-docs update` upgrades the whole computer with one question. | W38 R0 P1 to P5. |

**Issue**: Make Docs 2.2.1 tells a person to run setup in each project. A person with two copies and eight projects needs about 10 commands and 9 to 17 answers on each computer. With two copies, the old `update` can also change the other copy and still say "completed".

**Why it matters**: A person with many projects gives up halfway. Then some projects refuse guarded commands.

**Recommendation**: Build [PRD 39](39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update) R-UPDATE-1 to R-UPDATE-18.

**To close**: Cases A1 to A72 of the [W38 R0 backlog](../work/2026-12-15-w38-r0-one-command-update/00-index.md#acceptance-cases) pass, and the version is public.

### D-099 A Pulled Project Is Called Edited

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner approved on 2026-12-15 that the one Yes of `update` refreshes the records of named paths. R-ROUTER-KEEP-1 stays. | W38 R0 P1, P3, and P4. |

**Issue**: After `git pull` of a project that another computer updated, 2.2.1 says "You edited the Make Docs block", although nobody did. A change to an older branch gives the same text. The fleet states `pulled`, `schema-9-pulled`, and `branch-changed` show it with the published packages.

**Why it matters**: The text is false, and the second computer needs a conflict choice for each file in each project.

**Recommendation**: Build [PRD 18](18-compatibility-classification-and-migration-safety.md) R-UPGRADE-CLASS-15 to R-UPGRADE-CLASS-17 and [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md) R-ROUTER-KEEP-5.

**To close**: Cases A9, A11, A14, A24, A25, and A61 pass.

### D-100 One Unfinished Setup Stops Every Other Project

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner approved on 2026-12-15 that one old failure must not block the other projects, when the proof of [PRD 38](38-global-store-and-project-state.md) R-LIFE-11 holds. | W38 R0 P1 and P2. |

**Issue**: A pending or failed setup in any project stops the tool update. A setup that ended in the middle also leaves a lock. That lock stops setup in every other project, also when the Store is at schema version 10. The message names a conversion that is not needed. The fleet state `stopped-setup` shows it with 2.2.1. At schema version 9 there is no way out in 2.2.1: setup, recovery, and `setup store clean` all refuse.

**Why it matters**: One old failure blocks the whole computer.

**Recommendation**: Build R-LIFE-11. At schema version 9, the Store change under the one Yes must pass a lock that is proven dead. Uncertain or live work still stops the run.

**To close**: Cases A8, A10, A17, and A58 pass.

### D-101 An Agent Must Never Approve an Update of Make Docs

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner confirmed the rule for the whole-computer update on 2026-12-15. | W38 R0 P2 adds the checks and P4 adds the text. |

**Question**: Can an agent or an access rule approve `make-docs update` when the command now also changes the Store and projects?

**Why it matters**: The command has a larger effect than before. [D-076](#d-076-native-command-rule-for-the-assignment-command) already keeps the word `update` out of every command rule.

**Recommendation**: Keep the rule for the whole command, also with `--dry-run`. Do not accept `--yes` as an approval.

**To close**: The owner decides.

**Resolution**: Closed on 2026-12-15. No agent, access rule, MCP tool, or `--yes` can approve the update. The limit is open in the guides: a terminal alone cannot prove that a person typed the answer. [PRD 39](39-cli-command-model-and-operation-registry.md#whole-computer-update-r-update) R-UPDATE-12 has the rule.

### D-102 A Large Work File Stays Out of the Work Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Confirming | Remove the limit with Store schema version 11. Do not change project history to fit the Store. | [Issue #99](https://github.com/brucewaynedecoy/make-docs/issues/99). |

**Issue**: Make Docs 2.2.2 and older skip a valid work file above 65,536 characters. Sync names the file, but its units are not in the Store, or an older version of them stays there. References to a skipped phase look unresolved.

**Why it matters**: The work queue can miss open work or show old progress.

**Recommendation**: Build [PRD 38](38-global-store-and-project-state.md) R-DB-9 and R-LIFE-17.

**To close**: The fresh, upgraded, rollback, export, and repeat sync cases pass, and the version is public.

## Open Questions

**P14 acceptance update (2026-12-09)**: Installed local check/clean transport, home denial and explicit grant behavior pass; the source alias containment regression passes. Windows/Linux S13 remains T8. See [P14 evidence](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p14-track-a-acceptance-and-candidate-readiness).

<a id="unfinished-installations-issue-98"></a>

**Unfinished installations from test runs (issue 98)**

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The test isolation and the report-only review of [PRD 39](39-cli-command-model-and-operation-registry.md) R-STORE-CMD-7 and R-STORE-CMD-8 are built. No decision exists to clear a confirmed record. | [Issue 98](https://github.com/brucewaynedecoy/make-docs/issues/98). |

**Open questions**: What created the 15 historical records? Should a confirmed fixture ever stop blocking tool uninstall and Store removal?

**Evidence**: Vitest started from the repo root did not load the test setup of `packages/cli`, so a test could use the Store of the person who ran it. This was reproduced with synthetic homes and Stores only. A user Store held 15 unfinished operations for deleted temporary test folders. It is not verified that this fault made those records.

**Why it matters**: The records block tool uninstall and Store removal. A rollback would create deleted test files again. A moved project or a disconnected drive can look the same.

**Recommendation**: Keep the records. Use the review with outside evidence. Do not add automatic cleanup.

**To close**: The test isolation and the review are merged, and the owner decides if a confirmed record may stop blocking tool uninstall and Store removal, or accepts the block as a limit.

### Q-001 What Is the Long-Term Skills Delivery Contract?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W19 R5 selects bundled local delivery for all seven first-party Skills. Missing first-party payloads fail clearly; they never fetch remotely or use a maintainer checkout as fallback. | Track implementation and delivery proof in D-005. Keep explicit alternate-source trust policy separate under Q-007. |

**Question**: Which delivery model governs first-party Skills?

**Resolution (2026-09-09)**: The owner-selected [W19 R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md) and [plan](../plans/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-overview.md) choose bundled delivery. [PRD 08](08-skills-catalog-and-distribution.md#bundled-first-party-skill-catalog) owns the seven-Skill catalog. Each Skill remains independently usable and selection remains explicit. `all` uses the effective registry; `none` and bare setup install no Skills. This closes the product choice only. The owner accepted the corrected backlog on 2026-09-09 and authorized implementation. Implementation tasks have not started.

**Prior disposition retained on 2026-09-09 (non-normative)**

The following text records the earlier decision state. It does not override the current disposition above.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Selected-skill UX and the `selectedSkills` manifest requirement are superseded by [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md); [16-package-runtime-and-deployment-boundaries.md](./16-package-runtime-and-deployment-boundaries.md) preserves no-default-skills and TypeScript npm ownership; [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md) clarifies that skills are not system assets; [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) prevents migration from silently expanding `selectedSkills` or installing skills by default; [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) prevents deterministic first-party skill behavior from depending only on remote or skill-local script payloads; [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) adds purpose-led metadata and effective-manifest selection while preserving resolved `selectedSkills`, with W17 R1 validating bare no-skill installs, alternate local manifests, persisted provenance, and remote policy stops; [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) now chooses shared local payload placement plus native harness exposure with symlink preferred and managed copy-mirror fallback for selected agentics; [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) keeps plugin selection explicit and separate from skill selection. It still does not choose remote skill delivery. | Choose remote-fetch, bundled-local, or dual-mode fallback for skills. |

**Question**: What is the intended long-term skills delivery contract: remote-fetch, bundled-local, or dual-mode fallback?

**Why it matters**: Current runtime loads the effective registry through `packages/cli/src/skill-registry.ts:105-155` and resolves remote payloads through `packages/cli/src/skill-resolver.ts:42-68` and `247-287`, while prior design work expected bundled payloads. Release policy, offline behavior, integrity checks, and smoke-pack acceptance all depend on this decision.

**Recommendation**: Make one delivery mode authoritative before public release hardening.

**To close**: The chosen delivery model is reflected in resolver behavior, package metadata, release docs, and tests.

### Q-002 Should Template and Reference Modes Remain Public Options?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md) resolves the question: template and reference modes are not public options; managed prompt, template, and reference assets are invariant. The current wizard/rules expose no mode controls, and `assertNoRemovedAssetFields` in `packages/cli/src/manifest.ts:410-420` rejects legacy `templatesMode` and `referencesMode` fields. | None. |

**Question**: Resolved: `templatesMode` and `referencesMode` do not remain public options; the corresponding managed assets are invariant.

**Why it matters**: The historical option surfaces were broader than the selector behavior, so retaining them would have misrepresented the product contract.

**Recommendation**: Preserve the invariant behavior and explicit rejection of removed manifest fields.

**To close**: Current wizard, manifest, rules, docs, and tests agree on asset and reference selection.

### Q-003 Should the Legacy ResolvedAsset Asset-Class Taxonomy Be Simplified?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | `ResolvedAsset.assetClass` has two live legacy values: `static` and `scoped-static`. P2 does not remove or merge them. P2 uses a separate system-resource type contract with `contract`, `prompt`, `reference`, and `template` identities and stable `make-docs://system/...` URIs. | Treat any legacy asset-class simplification as later taxonomy work outside P2. |

**Question**: Should a later legacy taxonomy cleanup keep both live `ResolvedAsset.assetClass` values or replace that classification model?

**Why it matters**: The prior item text treated `static` as unused. `packages/cli/src/types.ts:180` declares `static` and `scoped-static`. `packages/cli/src/catalog.ts:30` emits only `scoped-static`, while `packages/cli/src/skill-catalog.ts:289`, the reviewed Skill paths, and plugin-substrate records emit `static`. Folding this legacy taxonomy question into P2 would mix install assets with the separate system-resource identity model.

**Recommendation**: Preserve both live legacy values in P2. Evaluate taxonomy cleanup later under a separate owner and proof surface.

**To close**: A later authority decides the legacy taxonomy and aligns type declarations, catalog behavior, and tests without changing the P2 system-resource contract by implication.

### Q-004 How Should packages/content Participate in the Product?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner approved retirement of `packages/content/` on 2026-09-02. Rendered JSON content fragments are a current non-goal. | Remove the package and active reservation claims. Require a new accepted design and owning PRD authority before any future content-fragment implementation. |

**Question**: How should `packages/content` participate in the product?

**Why it matters**: `README.md:10-17` reserves the workspace, but there is no runtime integration point in `packages/cli/src/catalog.ts:64-85` or `scripts/smoke-pack.mjs:60-246`. Without an explicit answer, later content work will invent its own packaging and dogfood rules.

**Recommendation**: Remove the unused package and do not reserve the namespace.

**Closure proof**: The package and active reservation claims are absent. Any future content-fragment work begins with new accepted design and PRD authority that defines ownership, packaging, rendering, dogfood, and release checks.

### Q-005 How Should Maintainers Prove Dogfood Freshness?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 06](./06-template-contracts-and-generated-assets.md), [PRD 09](./09-dogfood-and-maintainer-operations.md), and [PRD 10](./10-packaging-validation-and-release-reference.md) answer the method question: preserve reviewed manual reseeding, classify ownership before mutation, compare only template-owned files expected to match exactly, and validate packaged projection and representative installs. No retired project-content default expands that proof surface. | None. Future proof changes belong to the current template, dogfood, and release owners rather than this closed question. |

**Question**: Is the dogfood-freshness proof method still unresolved?

**Why it matters**: Leaving the question open would imply the current owners have not chosen between reviewable reseeding and automated proof.

**Recommendation**: Use the scoped exact-match, ownership, and packaged-projection model already defined by PRDs 06, 09, and 10.

**To close**: Closed by the accepted W19 R1 boundary and current PRD 06, PRD 09, and PRD 10 contracts.

**Resolution**: Maintainers prove freshness through reviewed scoped reseeding plus targeted parity and package validation for template-owned bytes; project-owned content is intentionally not a parity target.

**Prior discussion and resolutions (retained, non-normative)**

- Prior status: `Open`.
- Prior decision: Manual re-seeding remains intentional for now; compatibility migration must classify repo-root dogfood and template state conservatively when ownership is not trustworthy; [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md) owns upstream template authority, [09-dogfood-and-maintainer-operations.md](./09-dogfood-and-maintainer-operations.md) owns reviewed dogfood reseeding, and [10-packaging-validation-and-release-reference.md](./10-packaging-validation-and-release-reference.md) owns targeted package and parity proof; PRD 22 extends the proof surface to reader-facing guide/playbook defaults and archive migration.
- Prior follow-up: Add contract-level parity checks for dogfood/template drift, reader-facing guide/playbook parity, archive migration, and migration classifier coverage.

The following pre-W19 R1 discussion is retained as non-normative historical context and does not override the current disposition.

**Question**: How should maintainers prove dogfood freshness if manual re-seeding remains the chosen workflow?

**Why it matters**: `packages/docs/README.md:86-121` values reviewability and selective propagation, but current checks such as `scripts/check-instruction-routers.sh:1-58` do not prove template parity. The repo needs a deliberate stance on reviewability versus automated freshness.

**Recommendation**: Preserve manual review while expanding consistency tests for files that are expected to match exactly.

**To close**: CI or focused local tests fail when dogfood contract files drift from the package template unexpectedly.

### Q-006 What Defines Public Release Readiness?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The first public release established scoped package `@brucewaynedecoy/make-docs`, Apache-2.0 licensing, repository metadata, and the `next` dist-tag. The current prerelease version is `2.0.0-rc`. | No open follow-up. Any publish consumes the current PRD 10 validation contract and requires separate owner authorization. |

**Question**: What minimum metadata and legal prerequisites define public release ready for `make-docs`?

**Why it matters**: Public release readiness depends on legal posture, npm package identity, package metadata, and a first-release tag strategy agreeing with the publishable tarball.

**Current release rule**: Publish only the scoped package with explicit owner authorization, the PRD 10 validation chain, `--access public --tag next`, and clean-directory verification of `npx @brucewaynedecoy/make-docs@next`.

**To close**: Closed by the scoped package metadata, Apache-2.0 license files, repository metadata, the original `1.0.0-rc.1` prerelease, and the `next` release strategy; later version bumps do not reopen the readiness decision.

**Resolution**: The unscoped `make-docs` publish was blocked by npm's similarity guard against existing package names. The first public release path is now the scoped package `@brucewaynedecoy/make-docs`, with the installed `make-docs` binary preserved.

### Q-007 How Should Remote Skill Sources Be Constrained?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W19 R5 first-party Skills are bundled with no remote fallback. This question now concerns explicit alternate or future remote Skill sources only. Existing trust and pinning requirements remain in force. | Define any further source protocol, pinning, and integrity policy before expanding that alternate/future remote scope. Do not reopen first-party delivery or restore a plugin product. |

**Question**: Which additional limits are needed for explicit alternate or future remote Skill sources?

**Why it matters**: Remote source trust and reproducible bytes remain distinct from the settled first-party package contract.

**Recommendation**: Keep [PRD 08](08-skills-catalog-and-distribution.md), [PRD 25](25-typescript-runtime-cli-mcp-operation-boundaries.md), and [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) authoritative for explicit source selection, deterministic shared behavior, and ownership provenance. W19 R5 does not relax those controls or add a remote fallback.

**To close**: Registry schema, resolver validation, guidance, and tests enforce the chosen alternate/future remote-source policy. R5 bundled delivery evidence does not by itself close this question.

**Prior disposition retained on 2026-09-09 (non-normative)**

The following text records the earlier decision state. It does not override the current disposition above.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) resolves selected-skill UX, [16-package-runtime-and-deployment-boundaries.md](./16-package-runtime-and-deployment-boundaries.md) constrains command/deployment ownership, [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md) defers remote system asset providers until protocol, pinning, caching, trust, and confirmation policy are resolved, [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) requires provider/cache evidence before provider-backed or hybrid installs classify as clean, [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) treats provider-routed model results as evidence for that tuple only, PRD 21 reserves `.make-docs/agentics/` without deciding remote delivery, [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) prevents remote skill sources from being the only executable source for deterministic first-party logic, [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) rejects unpinned remote alternate manifests and unpinned remote skill payloads before installation, [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) requires source provenance, digest/ref, and trust metadata in shared agentic ownership records, and [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) requires plugin source manifest, source ref or version, digest, provenance, and trust policy. Broader remote skill and plugin source policy remains unresolved. | Define source protocol, pinning, and integrity policy for remote skills, plugins, and any future remote system asset provider. |

**Question**: How should remote skill sources be constrained?

**Why it matters**: `packages/cli/src/skill-resolver.ts:145-152` admits `http://`, `https://`, `github:`, and `url:` sources, `packages/cli/src/skill-resolver.ts:8` and `177-178` default GitHub sources to `main`, and `packages/cli/src/skill-resolver.ts:247-287` performs unauthenticated fetches. Mutable refs and permissive protocols have security and reproducibility implications.

**Recommendation**: Define a constrained source policy before public release or before relying on remote skills for high-trust workflows.

**To close**: Registry schema, resolver validation, docs, and tests enforce the chosen policy.

### Q-008 What Is the Package and Directory Rename Target?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [16-package-runtime-and-deployment-boundaries.md](./16-package-runtime-and-deployment-boundaries.md) fixes the v2 identity as `make-docs`, `Make Docs`, and `MakeDocs`; no broad rename or default command aliases are active. | None. |

**Question**: What does make-docs rename to, and what do its installed directories (currently `.make-docs/`) rename to?

**Why it matters**: The name appears in the package, CLI, directories, contracts, and generated docs; the rename touches all of them and any docs authored now carry the old name.

**Recommendation**: Keep the stable v2 identity in new docs and implementation work; do not plan broad rename or default alias work unless PRDs 16 and 39 are authoritatively updated to reopen it.

**To close**: Closed by `docs/prd/16-package-runtime-and-deployment-boundaries.md`.

**Resolution**: The package/command identifier remains `make-docs`, the prose display name is `Make Docs`, and `MakeDocs` is reserved for compact contexts. `.make-docs/` remains the installed-project state directory unless a later package-ownership design changes it.

### Q-009 What Is the Persona Model Schema?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [PRD 47](./47-persona-model.md) and [PRD 24](./24-project-configuration-and-convention-overlay.md) define exactly two primitives and built-in Personas: `user -> user` and `maintainer -> maintainer`. Both roles can be held by people or agents. Configured custom Personas retain `slug`, `label`, `description`, and `primitive`; they extend the defaults and must use one of these two primitives. Built-in display overrides inherit omitted labels and descriptions. | Keep current guide resources, coverage targets and emitted history aligned with this schema. Preserve explicit custom slugs and dated historical records. Adversarial-review and qualified-tester rules remain separate under [PRD 14](./14-lifecycle-workflow-and-coverage-passes.md#adversarial-review-surface-boundary) and [PRD 46](./46-naive-end-user-acceptance-testing.md). |

**Question**: What are the exact persona primitives, default personas, and configuration fields?

**Why it matters**: The coverage-pass contract's Persona target and audience asset directories depend on a stable schema.

**Recommendation**: Use the current two-primitive schema. A coverage verdict is separate from the effective Persona slug. Historical Developer headings do not define a current default.

**To close**: Closed by PRD 47. W19 R4 supersedes the former defaults; its current implementation gap remains tracked by D-032. Interactive setup and adversarial-review extensions remain separate follow-ons.
**Requirement history, 2026-09-09:** The current decision now follows the accepted W19 R4 [design](../designs/2026-09-09-project-assets-and-persona-discovery.md) and PRD 47. The replaced W9 R3 disposition is retained below as historical evidence. It does not define current defaults.

| Closed | [47-persona-model.md](./47-persona-model.md) defines primitives `agent`, `maintainer`, and `user`; default personas `agent`, `developer`, and `user`; and custom persona fields `slug`, `label`, `description`, and `primitive`. W9 R3 P3 implements those defaults and validation fixtures in the closeout guide coverage helper. [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md) confirms config may add or relabel personas but must preserve that schema and primitive set. [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md#adversarial-review-surface-boundary) confirms adversarial-review candidates use persona targets only when the challenge concerns persona-scoped content or audience-specific usability. [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) may record persona-sensitive scenarios later, but it does not redefine the schema. | Integrate PRD 24 configuration overlays and include adversarial-review candidate fixtures for persona-targeted and `none` cases if that extension is implemented. |


### Q-010 Where Do Starter Prompts Live After the Restructure?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Prompts are first-class peer system resources. Their upstream source is `packages/docs/template/.make-docs/system/prompts/`, and the installed provider supplies them without requiring project-local resource bodies. A selected local body uses `.make-docs/system/prompts/`, whose configured-harness router remains present when no bodies are selected. Prompts do not live under `.make-docs/references/**` or `docs/assets/**`. The [accepted design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) defines the resource type and resolution order. The [P1 work record](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/01-upstream-documentation-authority.md) records the earlier implementation path and is historical evidence. | None. Preserve the corrected upstream source, installed-provider supply, always-local router skeleton, and optional local resource bodies when prompts change. |

**Question**: Resolved: prompts use the first-class `prompt` system-resource type. They do not use the reference namespace or reader-facing assets.

**Why it matters**: Prompt identity, installed-provider supply, and optional local projection must use one product contract. The prior closed text conflicted with the accepted design and the P1 upstream architecture.

**Recommendation**: Keep the first-class prompt resource home stable. Author prompt changes upstream before package, provider, and selected projection updates.

**To close**: The accepted design defines the prompt resource type and resolution order, and P1 establishes the upstream prompt home.

**Resolution**: On 2026-08-17, the owner approved W19 R1 P2 Decision Package 1 Option A. Q-010 remains `Closed`. The 2026-09-02 authority correction keeps the peer prompt type and stable URI decision, but corrects its upstream source to `packages/docs/template/.make-docs/system/prompts/`. The installed provider supplies prompt bodies. Selected local bodies use `.make-docs/system/prompts/`, whose configured-harness router is always local.

### Q-011 Should Coordinate and Prefix Conventions Be Configurable?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [23-generated-document-metadata-and-lifecycle-handoffs.md](./23-generated-document-metadata-and-lifecycle-handoffs.md) settles that generated documents may carry canonical W/R/P `coordinate` metadata when lineage is known, and unknown coordinate levels are omitted rather than filled with placeholders. [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md) makes configuration presentation-only: projects may relabel lifecycle, document-kind, coordinate, and persona prose, but paths, metadata fields, route identifiers, prompt paths, skill names, contract names, and W/R/P lineage remain canonical. The shipped `packages/cli/src/config.ts` schema/default/loader/diagnostic boundary validates those label groups, and the config and rendering tests prove labels do not create alternate structural schemas. | None. Preserve the presentation-only boundary and maintain PRDs 23 and 24 in place before any accepted change to structural coordinate or metadata behavior. |

**Question**: Should teams redefine structural vocabulary (designs/plans/prd/work), coordinates (wave/revision/phase), and file-prefix style (slug-date vs version-number), and where is that controlled?

**Why it matters**: All logic and agent instructions that map to directories and coordinates would need to read the mapping instead of hard-coded conventions.

**Recommendation**: Treat the overlay as presentation only — rename presented vocabulary, never paths, frontmatter, skill names, or contract names.

**To close**: Satisfied by PRDs 23 and 24 plus the shipped config schema, loader, diagnostics, and rendering tests; display labels remain unable to rename canonical coordinates or generated metadata fields.

### Q-012 How Do Plugins and Skills Share an Install and Respect Config Mapping?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | [PRD 30](./30-plugin-substrate-and-workflow-bundles.md) excludes plugin payloads, plugin selection, and a generic extension schema. [PRD 36](./36-playbook-packaging-compiler-and-harness-adapters.md) preserves authored Skills under PRDs 08 and 28. Shared selected-Skill exposure, ownership, canonical routing, and CLI/MCP parity remain current concerns. | Retain the unresolved selected-Skill ownership, config-label rendering, and operation-parity work under its existing authorities. Do not add plugin installation or generated-bundle work to close this item. |

**Question**: How do explicitly selected authored Skills share payloads and expose them to each harness while labels follow canonical configuration routing?

**Why it matters**: A label change must not change Skill identity or ownership. Harness exposure must not create unmanaged copies.

**Recommendation**: Use the selected-Skill and native-exposure contracts in [PRD 08](./08-skills-catalog-and-distribution.md), [PRD 24](./24-project-configuration-and-convention-overlay.md), and [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md). Keep deterministic behavior in the typed operation boundary.

**To close**: The remaining selected-Skill ownership, configured-label, exposure, and CLI/MCP parity concerns have implementation evidence under their existing owners. Plugin or generated-bundle installation is not a close condition.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | [16-package-runtime-and-deployment-boundaries.md](./16-package-runtime-and-deployment-boundaries.md) and [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) now assign v2 runtime and MCP ownership to the TypeScript package CLI; [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) requires TypeScript CLI/MCP/plugin install paths to preserve compatibility classification and migration dispositions; [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) can test shared-install behavior only after the product contract exists; PRD 21 reserves `.make-docs/agentics/skills` and `.make-docs/agentics/plugins`; PRD 24 allows plugins and skills to display configured labels while routing through canonical identifiers; [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) provides the concrete script-to-operation sequence those future surfaces must reuse; [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) requires future surfaces to use canonical purpose ids and one effective skills manifest; [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) now supersedes the W17 R2 generated-stub default with native harness exposure, symlink-preferred directories, managed copy-mirror fallback, and legacy stub migration; [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) specifies selected plugin payloads under `.make-docs/agentics/plugins/<plugin-id>/`, explicit plugin selection, and config-after-canonical-resolution behavior while inheriting the W17 R3 native-exposure correction. W17 R2 Phase 4 remains evidence for shared payload placement and lifecycle classification, not for the final exposure primitive. The question remains open for selected plugin exposure, config-label rendering after canonical routing, richer structured ownership records, TypeScript operation-domain delegation, and CLI/MCP parity. | Implement and validate shared selected-agentics exposure for skills and plugins, structured ownership records, config-label rendering after canonical routing, TypeScript operation-domain delegation, and CLI/MCP parity. |

**Question**: How are skills and plugins installed once and exposed to each harness without duplication, and how does a plugin that guides (for example) requirements → design → plan respect a config that relabels "designs" to "ideas"?

**Why it matters**: Skills are duplicated across agent directories today; plugins will face the same problem and must honor the customization mapping.

**Recommendation**: Use the shared selected-agentics store plus native harness exposure. Prefer directory symlinks where available, use managed copy mirrors as the compatibility fallback, and treat generated stubs as legacy migration inputs or explicit diagnostics rather than the default installed skill.

**To close**: The shared-install and config-aware routing model is implemented and validated for selected skills and selected plugins.

</details>

### Q-013 What Are the Plugin Flow and Exposure Boundaries?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [PRD 30](./30-plugin-substrate-and-workflow-bundles.md) excludes the general plugin substrate and workflow-bundle product. [PRDs 34](./34-playbook-authoring-contract-and-model.md), [35](./35-run-playbook-state-machine-and-portability.md), and [36](./36-playbook-packaging-compiler-and-harness-adapters.md) exclude the related authoring, runner, and compiler capabilities. | None for the retired bundle flows. Any future integration must meet PRD 30's admission rules under its own owner authority. |

**Question**: Do the former plugin bundles still require request/change flows, audience gates, and document-visibility choices?

**Why it matters**: An open bundle design task would imply a plugin product that current authority excludes.

**Recommendation**: Treat the prior bundle flow proposals as history. Use current system workflows and explicitly selected Skills for supported tasks.

**To close**: Satisfied by the accepted no-capability boundaries. This closes the design question, not P8 implementation.

**Resolution**: The plugin-bundle flow direction is retired. No bundle UX or support proof is owed under this item.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | PRD 20 treats plugin and playbook scenarios as conformance inputs after shared agentics install, plugin substrate, and Run Playbook decisions land. [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) provides purpose-led skill metadata that plugins may present later. [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) unblocks a shared payload/native-exposure primitive for plugin storage and exposure. [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) defines playbook validity and generic Run Playbook invocation. [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) defines plugin substrate, productized bundle families, bundle audience metadata, and the substrate-level non-maintainer guardrail, but leaves exact per-bundle UX unresolved. | Resolve request-vs-change, docs visibility, scaffold exposure, and implementation-specific support-claim evidence per bundle. |

**Question**: Is "file a request" a separate flow from "make a change"? Are generated docs shown, hidden, or toggle-able for non-technical users? Is the scaffold/build entry point user-facing or maintainer-only?

**Why it matters**: Plugins are the sanctioned entry point for non-maintainers; these boundaries decide the guardrails against doc-set corruption.

**Recommendation**: Decide per bundle before building public plugin entrypoints.

**To close**: Each plugin bundle's flow, audience, exposure boundary, gate behavior, support evidence, and docs visibility are specified and validated.

</details>

### Q-014 How Did the Transitional `docs/library/` Move Resolve?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W16 and W9 R5 resolved the transitional `docs/library/` move under their then-current contracts. W19 R4 now supersedes the resulting Library and Playbook homes through [PRD 22](./22-project-documentation-asset-model.md). | Use `docs/assets/<persona-slug>/` for configured audience material and `docs/assets/project/` for shared project material. Retired Playbook content belongs in `.make-docs/archive/` as inactive history. Preserve prior path decisions as dated evidence. |

**Question**: W16 authored a playbook under `docs/library/playbooks/`, while guide/persona docs and the broader v2 asset IA were still being settled.

**Why it matters**: Creating the playbook home early without the guide/library correction left a partial `docs/library/` layout that could be mistaken for the final v2 contract.

**Recommendation**: Treat all former Library and Playbook layouts as dated evidence. Use current PRD 22 destinations for future work.

**Resolution (2026-06-17)**: W16 R0 created the playbook subtree only. The broader move remained out of scope for W16 R0.

**Correction (2026-06-25)**: W9 R5 completed the corrective IA decision: `docs/assets/library/**` replaces guide/persona docs, `docs/assets/playbooks/**` remains the playbook home, and `docs/library/**` is removed from shipped-current use.

**To close**: Closed on 2026-06-17 by the W16 R0 Phase 03 lifecycle playbook decision.
**Requirement history, 2026-09-09:** The current routing above follows the accepted [R4 design](../designs/2026-09-09-project-assets-and-persona-discovery.md). The prior current row is retained below; its future-routing direction is superseded.

| Closed | W16 created only `docs/library/playbooks/` as transitional dogfood. W9 R5 supersedes the later W9 R4 guide/breadcrumb decisions, migrates guide/persona docs into `docs/assets/library/**`, migrates transitional playbook material into `docs/assets/playbooks/**`, and removes `docs/library/**` as a shipped-current target. | Preserve W16 and W9 R4 references as historical evidence only; future work must use `docs/assets/library/**` and `docs/assets/playbooks/**`. |


### Q-015 When and How Should the Interactive Playbook Run Mode Land?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted W19 R1 boundary removes Playbook and Protocol execution from current Make Docs authority, so an interactive Playbook-run mode has no owning current product surface. General lifecycle runs and CLI presentation remain governed by PRDs 38 and 39 without inheriting Playbook `next`/`advance`/`gate` semantics. | None. Any future interactive lifecycle interface requires a new owner-approved design and owning PRD classification; it must not reactivate Playbook or Protocol authority implicitly. |

**Question**: Is a guided interactive Playbook-run mode still a current Make Docs product option?

**Why it matters**: Leaving the item deferred would imply that Playbook execution remains a live product direction after the accepted boundary removed it.

**Recommendation**: Do not schedule or rewrite the historical interactive Playbook work. Treat any future lifecycle interface as a new capability decision over retained general-run and operation-registry authority.

**To close**: Closed by the accepted W19 R1 boundary and the current PRD 35 and PRD 39 no-Playbook surfaces.

**Resolution**: W19 R1 closed the product question by removing Make Docs Playbook and Protocol execution while retaining only general lifecycle runs and typed operations.

**Prior discussion and resolutions (retained)**

- Prior status: `Deferred`.
- Prior decision: Captured from the 2026-07-03 W18 R7/R8 UAT scoping as a separate product idea: a Clack-based interactive mode for driving playbook runs through guided `next`/`advance`/`gate` prompts. W18 R12 has landed, so its grammar and render prerequisites are satisfied and are now current authority in [35-run-playbook-state-machine-and-portability.md](./35-run-playbook-state-machine-and-portability.md) and [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md). The idea remains deferred because no owner-prioritized design or implementation coordinate exists.
- Prior follow-up: When the owner prioritizes the capability, authorize a dedicated design and backlog that consume PRDs 35 and 39, preserve CLI/MCP operation parity, and classify any user-observable slice under PRD 46.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Question**: What is the right design for a Clack-based interactive mode that drives a playbook run — guided next/advance/gate prompting — on top of the remediated run CLI?

**Why it matters**: Hand-driving a run means re-typing commands between steps; an interactive mode could improve usability, but it must remain a presentation layer over the current operation model rather than create a second behavior contract.

**Recommendation**: Keep it explicitly deferred until the owner prioritizes it, then treat it as its own design and wave over the current PRD-owned run and CLI surfaces.

**To close**: An accepted interactive-run design is incorporated into PRDs 35 and 39 or a genuinely new capability PRD before implementation starts, or the direction is explicitly retired through a current non-goal/disposition in the owning PRDs.

### Q-016 Should Make Docs Grow a Full TUI Over the Store, Runs, and Packaging?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Deferred | Captured from the 2026-07-03 W18 R7/R8 UAT scoping as a named future design lineage — the way Runtime and Global Store was named before it existed: a full TUI (for example OpenTUI-based) over the global store, the run state machine, and the packaging surfaces. This is a product-direction bet deserving its own design lineage, not an increment on the W18 R12 remediation round or on the Q-015 interactive mode. | When the direction is picked up, start a dedicated design lineage for the Make Docs TUI over the store, run, and packaging surfaces; until then this item is the durable capture. |

**Question**: Should Make Docs ship a full terminal UI over the global store, the run state machine, and the packaging surfaces, and if so what is its design lineage?

**Why it matters**: The UAT showed the underlying state and operations are rich enough to deserve a persistent visual surface, but a TUI is a product bet with its own architecture, dependency, and maintenance costs — it must not emerge ad hoc from CLI increments.

**Recommendation**: Hold this as a named future lineage; revisit only when the owner prioritizes the product bet and the lower-scope Q-015 interactive-mode direction has a recorded disposition.

**To close**: An accepted TUI design is incorporated into a genuinely new capability PRD before implementation starts, or the direction is explicitly retired through current non-goals in the affected store, run, packaging, and CLI PRDs.

### Q-017 Should the Broader Managed-Asset Layout Centralize at the Machine Level?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Deferred | The accepted W19 design and current PRDs separately redesign the P2 system-resource model. The installed provider is the default for resource bodies. A project can select optional local bodies at `.make-docs/system/{contracts,prompts,references,templates}/`, while the configured-harness router skeleton remains local. This accepted P2 scope does not settle the broader machine-store, symlink, replication-choice, configuration-layout, custom-tier, or script-absorption questions. | Keep the broader future design deferred. Do not add those wider layout or migration choices to P2. |

**Question**: Beyond the accepted P2 installed-provider and optional-projection model, should a later design move more managed assets or mutable state to one machine-level home with links, replication choices, or read-only projections?

**Why it matters**: The wider lineage can change setup, audit, backup, uninstall, configuration, custom tiers, scripts, and path hygiene. Those choices need their own authority and proof. They must not silently expand the P2 resolver scope.

**Recommendation**: Implement only the accepted P2 provider and optional-projection model. Keep machine-store, symlink, replication-choice, configuration-layout, custom-tier, and script-absorption work in this deferred lineage or its linked owners.

**To close**: A later accepted design resolves the broader asset and state layout across current owners, or those owners explicitly retire the wider direction. P2 completion does not close this item.

### Q-018 How Should Configuration Be Laid Out, Owned, and Discovered?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | One deliberate design should answer, in plain terms: where configuration lives, who owns each file (hand-editable versus tool-owned), how users and agents discover what exists and what values are valid, and how the configuration surface documents itself. Captured from the 2026-07-04 second UAT as the design lineage that promotes and expands D-017's scope beyond schema documentation; retitled 2026-07-04 from "What Is the Configuration Information Architecture?" to plain language per Q-021. Today's configuration surfaces are fragmented across `.make-docs/config.yaml` (YAML, partly hand-authored), `.make-docs/manifest.json` (tool-owned JSON), the global store's `config.json`, `manifest.json`, and `store.db`, and hand-inserted config blocks whose value vocabularies — for example the tri-state packaging precondition `satisfied | unknown | unsupported` — are discoverable only from source code. The design should answer format, ownership, discovery path (progressive-disclosure and self-describing, like the instruction-file routers), and self-documentation (for example a config surface that explains its keys and vocabularies to users and agents). D-017 is updated in place to point here as its resolution path rather than at a standalone reference doc. The lineage interacts with the Q-017 instance-layout centralization question — the two should be designed together or in explicit sequence — and consumes the presentation-only boundary from [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md) and the store-owned surfaces from [38-global-store-and-project-state.md](./38-global-store-and-project-state.md). | Start the configuration layout and discovery design lineage covering format, ownership, discovery, and self-documentation across the project-local and store-backed config surfaces, deliver the D-017 config-schema reference through it, and sequence it with or explicitly against Q-017. |

**Question**: What is the one deliberate design for configuration — which formats, which files, which owner (hand versus tool), how users and agents discover what is configurable and what values are valid, and how the config surface documents its own keys and vocabularies?

**Why it matters**: Fragmented config surfaces with source-only vocabularies push users to guess keys or read TypeScript, and every new config block compounds the gap; D-017 documents the symptom for one file, but the register now carries enough config surfaces (project YAML, project manifest, store config, store manifest, store database) that a per-file documentation fix would entrench the fragmentation.

**Recommendation**: Design configuration layout, ownership, discovery, and self-documentation together as one lineage, rather than shipping the D-017 reference as a standalone artifact against today's fragmented layout.

**To close**: An accepted configuration decision is incorporated into current PRDs 05, 17, 24, 38, and 39 before implementation starts; those owners assign format, ownership, discovery path, and self-documentation for every configuration surface, and the D-017 close bar is delivered through that authority.

### Q-019 How Should the Persona Model Evolve and Gain Interactive Setup?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | [PRD 47](./47-persona-model.md) and [PRD 24](./24-project-configuration-and-convention-overlay.md) settle the current schema: exactly `user` and `maintainer` primitives, with matching built-in slugs. Declarative project config extends those defaults. Neither role implies a human-only or agent-only actor. Each activated Naive-UAT execution selects an eligible configured Persona under [PRD 46](./46-naive-end-user-acceptance-testing.md), defaults to canonical `user`, and keeps tester qualification independent. Only interactive setup UX remains open. | Decide whether an interactive setup surface is warranted after Q-018, using the current schema and config discovery contract. Do not add a primitive, Store-backed Persona state or Playbook/run binding as an implied part of setup. |

**Question**: Should Make Docs add an interactive Persona setup surface, and how should that surface discover and update the authoritative configured-Persona source selected through Q-018?

**Why it matters**: Setup UX can improve discoverability, but it must not reopen the settled primitive schema, invent Store ownership, recreate Library or Playbook delivery, or merge selected audience identity with independent tester qualification.

**Recommendation**: Keep PRD 47's current schema authoritative. Sequence any interactive setup design after Q-018, and require it to preserve PRD 46/47's configured `user`/`maintainer`, canonical-user default, fail-closed eligibility, and independently qualified tester contract.

**To close**: Q-018 and the owning Persona/configuration PRDs either define an accepted interactive setup contract over the current schema or explicitly retire the setup direction.

**Prior W19 R1 disposition, replaced 2026-09-09 (retained)**

| Open | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 47](./47-persona-model.md), and [PRD 46](./46-naive-end-user-acceptance-testing.md) settle the current model while leaving only setup UX open: primitives remain `agent`, `maintainer`, and `user`; configured Personas are not Playbook- or run-binding records; each activated Naive-UAT execution selects one configured `user`- or `maintainer`-primitive Persona, defaults to canonical `user`, and keeps tester qualification independent. | After Q-018 settles configuration layout and discovery, decide whether an interactive Persona setup surface is warranted and, if so, design it against PRD 47's current schema and owning configuration contracts. Do not presume a fourth primitive, Global Store persistence, or Playbook/run binding. |

The two-primitive W19 R4 contract replaces this earlier current row. Its accepted source is the [R4 design](../designs/2026-09-09-project-assets-and-persona-discovery.md). The interactive setup question remains open.

**Prior discussion and resolutions (retained)**

- Prior status: `Open`.
- Prior decision: Re-captured from the 2026-07-04 second UAT as previously stated direction on the W9 R3 persona lineage (Q-009, closed by [47-persona-model.md](./47-persona-model.md); downstream consumers tracked by R-011): the CLI needs an interactive personas setup surface, and the persona primitives should move from three to four — `agent`, `maintainer`, `user`, `system` — with the `developer` naming replaced by `maintainer`. All custom personas inherit from a primitive (for example `claude-code` and `codex` from `agent`; `developer` and `architect` from `maintainer`). Personas are stored in the project-local `.make-docs/` and plausibly also the global store, which would let playbooks and runs bind to projects and personas. The storage decision explicitly depends on the Q-018 configuration layout and discovery design.
- Prior follow-up: Once the Q-018 storage question is answered, update the current PRD 47 persona authority in place with the four-primitive schema, the maintainer rename, and persona storage, add a Requirement History entry for the replaced contract, and design the interactive personas setup surface against the updated authority.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Question**: What is the revised persona primitive set, where are personas stored (project-local, global store, or both), and what does the interactive CLI personas setup surface look like?

**Why it matters**: The PRD 47 schema (primitives `agent`, `maintainer`, `user`; defaults `agent`, `developer`, `user`) underpins guide and playbook persona scoping and Run Playbook validation, so a primitive-set change must update that current authority consistently; store-backed personas would additionally let runs and playbooks bind to persona identity, which touches the store schema. Testing/UAT coverage remains non-persona-scoped under PRD 46.

**Recommendation**: Hold the schema update until Q-018 answers the storage question, then maintain PRD 47 in place before building the interactive setup surface; do not build against the current three-primitive schema only to rework it.

**To close**: The persona storage decision is made through Q-018, PRD 47 carries the current schema and storage contract through authoritative in-place maintenance, and an interactive personas setup surface is designed against it — or the proposed direction is explicitly retired.

### Q-020 Should Other Playbook Sections Gain Imposed Structure Beyond Dependencies?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted W19 R1 boundary removes Playbook and Protocol authoring from current Make Docs authority. Current reusable workflow content is expressed through peer contracts, prompts, references, and templates, each using its native resource contract rather than a generic Playbook section-shape rule. | None. A future structural rule for a current resource type must be proposed against its owning PRD and must not recreate a Playbook or Protocol model. |

**Question**: Does Make Docs still need a product decision about imposed structure for Playbook sections?

**Why it matters**: Leaving this question deferred would preserve an authoring-model decision for a capability the current product no longer owns.

**Recommendation**: Close the Playbook-specific question. Evaluate any future consistency rule only within the current contract, prompt, reference, or template owner.

**To close**: Closed by the accepted W19 R1 authoring boundary and the current PRD 34 legacy-compatibility contract.

**Resolution**: W19 R1 removed Playbook and Protocol authoring from Make Docs; peer system-resource types now own any present structural contracts.

**Prior discussion and resolutions (retained)**

- Prior status: `Deferred`.
- Prior decision: Captured from the 2026-07-04 second UAT after the W18 R12 dependencies table-to-YAML conversion made the document more readable, and refined in the post-UAT scoping discussion from a single does-code-parse-it litmus into a two-axis frame. First axis, machine-typed structure: fenced YAML stays reserved for content code parses, because YAML reads worse than prose for narrative content and imposing it on narrative sections would hurt the tier-1 hand-followability guarantee — dependencies was the only section where machine data lived in prose. Second axis, accepted from the user's consistency argument: structural consistency of prose sections — a prescribed shape per section, for example always a bullet list versus always paragraphs, enforced only by soft validator nudges — aids pattern recognition for humans and agents alike, and is currently unspecified by the contract, letting authors improvise a different shape per playbook. The candidate direction is recorded as "consistent shape, native format": contract-prescribed section shapes with soft validation, with YAML reserved for parsed data.
- Prior follow-up: Revisit with authoring evidence after W18 R9 and further UAT rather than acting now; evaluate candidate sections on both axes — machine-typed structure only where code parses the content, prescribed prose shape where consistency aids recognition — before proposing any [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) lineage change.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Question**: Should any further Playbook section move from prose to imposed structure, and by what test?

**Why it matters**: The dependencies conversion showed structure can improve rather than harm readability when the content is machine-meaningful, but structuring narrative sections as YAML would erode the tier-1 hand-followable guarantee that makes a Playbook useful without any engine — while leaving prose shape entirely unprescribed lets every playbook improvise, costing humans and agents the pattern recognition a consistent shape provides.

**Recommendation**: Hold the candidate direction — consistent shape, native format: contract-prescribed section shapes with soft validation, YAML only for parsed data — and gather authoring evidence from W18 R9 and subsequent UAT before proposing any contract change on the [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) lineage.

**To close**: Authoring evidence either motivates a scoped [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) lineage change for specific sections or this direction is explicitly retired with the two-axis frame recorded in the contract lineage.

### Q-021 Maintainer-Facing Terminology Needs a Plain-Language Rule and Glossary Backing

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | On 2026-08-15, the owner approved a bounded W19 R1 P1 rule. Each maintainer-facing document that P1 creates or changes uses plain words where possible, explains a necessary special term at first use, and adds the term to [04-glossary.md](./04-glossary.md) only when it is stable product vocabulary. This decision does not settle the wider repository sweep or coverage-pass policy. | Apply the approved rule to P1 documents. Keep the wider repository sweep and coverage-pass policy open for a later owner decision. |

**Question**: What rule keeps maintainer-facing docs free of undefined jargon, and how is the PRD glossary kept current as terms enter the docs?

**Why it matters**: Terminology the maintainer must ask about on every encounter defeats the docs' purpose; jargon that survives repeated explanation without ever landing in the glossary shows the current setup has no mechanism forcing terms to be defined or replaced, and the gap compounds as each new lineage coins vocabulary.

**Recommendation**: Apply the approved bounded rule to W19 R1 P1. Keep the wider repository sweep and coverage-pass policy unresolved until the owner accepts their scope.

**To close**: The wider repository sweep is complete with each special term defined or reworded, and glossary maintenance is an explicit part of doc coverage passes.

### Q-022 The Make Docs Agentics Production Pipeline

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The proposed Playbook-to-agentics production pipeline is retired by [PRD 30](./30-plugin-substrate-and-workflow-bundles.md), [PRD 34](./34-playbook-authoring-contract-and-model.md), [PRD 35](./35-run-playbook-state-machine-and-portability.md), and [PRD 36](./36-playbook-packaging-compiler-and-harness-adapters.md). Current Skills are authored payloads. They are not compiler outputs. | None for the retired pipeline. P8 owns its traced retirement work. Current Skill or lifecycle gaps retain their own owners and do not require compiler regeneration. |

**Question**: Must Make Docs compile maintainer Playbooks into its shipped Skills and plugins?

**Why it matters**: The former pipeline direction would restore capabilities that the accepted v2 boundary excludes.

**Recommendation**: Keep reusable workflow policy in system contracts, prompts, references, and templates. Keep deterministic behavior in typed operations. Preserve the earlier pipeline proposal as history.

**To close**: Satisfied by the accepted current non-goals. There is no remaining choice of Playbook repository, compiler production path, or generated plugin install path under this item.

**Resolution**: The pipeline direction is retired. This does not claim that P8 code removal or unrelated lifecycle Skill work is complete.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Captured 2026-07-04 from the user's clarification of the misread W18 R11 closeout/lifecycle disposition (see D-020) as a named future design lineage — the way Q-017 named centralization before it existed. The direction: maintainer-authored playbooks, compiled by Make Docs' own packaging compiler ([36-playbook-packaging-compiler-and-harness-adapters.md](./36-playbook-packaging-compiler-and-harness-adapters.md)), become the agentics (skills, plugins) that Make Docs distributes — the shipped skill registry's contents ([08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md)) become compiler outputs rather than hand-maintained artifacts, putting Playbooks and Packaging to the test as the production pipeline for Make Docs' own distributed agent tooling. Sub-questions the lineage must answer: first, whether maintainer playbooks and agentics live in this repo's `docs/` or in a separate Make Docs Agentics repo; second, whether the shipped default playbook (`agent/make-docs-lifecycle`) is withdrawn from the template per the clarified intent that playbooks were never meant to ship in installs — authoritative maintenance of [PRD 06](./06-template-contracts-and-generated-assets.md), [PRD 21](./21-project-tool-directory-and-resource-tiers.md), [PRD 25](./25-typescript-runtime-cli-mcp-operation-boundaries.md), and [PRD 08](./08-skills-catalog-and-distribution.md); third, the fate of the [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) plugin substrate — the pipeline direction either gives the substrate its missing consumer, as the install path for Make Docs-distributed agentics into instances, or obsoletes it, resolving half of D-021 either way. The pipeline depends on the W18 R9 conformance evidence ([20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md)): packaging must be proven against real harnesses before it becomes the production path, and until then the D-020 stopgap holds the line while R-014's break window stays closed. The lineage interacts with the Q-017 instance layout question, since centralization decides where distributed agentics land. Candidate playbook list from the user, recorded verbatim in intent — conceptual and non-binding: research an idea/change/requirement and create or update artifacts; draft a design for an idea/change/requirement; each documented process under `.backup/plan-process`; each documented process under `.backup/build-process`; a workflow playbook composing the build-process processes; document hygiene and formatting; document reconciliation; create a playbook; create a playbook with child playbooks; generate UAT plan/documentation; draft commit messages; commit changes (with a child playbook for drafting commit messages); and the PRD-conformance audit this session ran, which the user identified as a candidate. The 2026-07-06 [W18 R13 conformance execution redesign](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md) adds a second interaction with this lineage: the per-target conformance kit is itself a consumer of the packaging pipeline — kit generation ships the fixture Playbooks through the same compiler and descriptors this pipeline direction would productionize — so the first-pass evidence this lineage gates on doubles as the pipeline's first end-to-end dogfood of packaging real content for a real harness, and the kit generator's maintainer-only home (a lab module invoked by maintainer tooling, deliberately off the shipped operation registry) is the seam to revisit if this lineage later makes lab surfaces first-party. Confirmed 2026-07-06 at W18 R13 P4: the redesign fully landed — kit generation ships the fixture Playbooks through the shipped compiler and descriptors, and fail-closed ingestion closes the loop back to the registry, so the per-target conformance kit is now a working end-to-end consumer of the packaging pipeline (its maintainer-only home covering both `conformance:kit` and `conformance:ingest`, registered nowhere). This is the pipeline's first dogfood of packaging real content for a real harness; the revisit seam for making lab surfaces first-party is unchanged. | When picked up, start the agentics production pipeline design lineage: decide the maintainer playbook home (this repo's `docs/` or a separate Make Docs Agentics repo), take the template withdrawal of `agent/make-docs-lifecycle` through authoritative in-place maintenance of [PRD 06](./06-template-contracts-and-generated-assets.md), [PRD 09](./09-dogfood-and-maintainer-operations.md), [PRD 10](./10-packaging-validation-and-release-reference.md), [PRD 21](./21-project-tool-directory-and-resource-tiers.md), [PRD 25](./25-typescript-runtime-cli-mcp-operation-boundaries.md), and [PRD 08](./08-skills-catalog-and-distribution.md), resolve the PRD 30 plugin substrate as consumer or retirement (closing that half of D-021), and regenerate the four D-020 lifecycle skills as the pipeline's first outputs — all gated on W18 R9 proving the packaging output against real harnesses. |

**Question**: Should Make Docs produce its own distributed agentics — the shipped skills and plugins — by compiling maintainer-authored playbooks through its own packaging pipeline, and if so where do the maintainer playbooks live, does the shipped default playbook withdraw from the template, and does the plugin substrate become the install path or retire?

**Why it matters**: The misread W18 R11 disposition (D-020) shipped hand-authored lifecycle skills that broke and a dogfooded template playbook that was never meant to install into instances; the pipeline direction replaces hand-maintained shipped agentics with compiler outputs, exercises Playbooks and Packaging on Make Docs' own production needs, and decides the plugin substrate's fate (D-021) — but adopting it before W18 R9 proves packaging against real harnesses would build the production path on unverified output.

**Recommendation**: Hold this as the named durable lineage behind the D-020 stopgap: do not hand-rewrite artifacts slated for regeneration, keep the sub-questions (repo home, template withdrawal, substrate fate) together in one design rather than deciding them piecemeal, and sequence the lineage after W18 R9 conformance evidence.

**To close**: An accepted agentics production-pipeline decision is incorporated into current PRDs 06, 08, 09, 10, 21, 25, 30, and 36 before implementation starts; the authorized pipeline decides the maintainer playbook home, template withdrawal, and plugin substrate disposition, and the shipped skill registry's contents are regenerated as compiler outputs — or the direction is explicitly retired through current non-goals in those owners.

</details>

### Q-023 How must P3 handle the existing legacy Playbook and Protocol surfaces?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner approved the staged compatibility exception on 2026-08-17. P3 freezes every existing legacy Playbook and Protocol registry entry, implementation, CLI surface, and MCP surface. P5 is the quiescence stop barrier. P8 owns the fresh public-surface removal trace, removal backup, and removal. | Complete the required documentation validation and decision-only commit. Then execute P3, P5, and P8 under the approved phase boundaries. |

**Question**: Must P3 remove the existing legacy Playbook and Protocol surfaces, or must it keep them until the later stop and removal phases?

**Why this matters**: The target product has no Playbook or Protocol product surface. The current rebuild still needs a safe change sequence. An early partial removal can break compatibility before the stop proof and removal backup exist.

**Recommendation**: Use a staged compatibility exception. Freeze each existing legacy Playbook and Protocol registry entry, implementation, CLI surface, and MCP surface in P3. Add no legacy behavior. Make no new legacy support claim. Make P5 the quiescence stop barrier. Make P8 own the fresh public-surface removal trace, removal backup, and removal.

**To close**: Approve the staged compatibility exception and its phase owners.

**Resolution**: Approved. P3 must preserve and freeze every existing legacy Playbook and Protocol registry entry, implementation, CLI surface, and MCP surface. P3 must add no legacy behavior and must make no new legacy support claim. P5 is the quiescence stop barrier. P8 owns the fresh public-surface removal trace, removal backup, and removal. PRDs 07, 25, 34, 35, 36, and 39 and the P3, P5, and P8 work records must use this same staged rule.

### Q-024 What is the finite P3 operation inventory and phase ownership?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner approved the finite 24-identifier nonlegacy inventory on 2026-08-17. P3 retains four existing active identifiers, activates three resource identifiers, and registers 17 named identifiers as pending for P4, P6, or P7. | Complete the required documentation validation and decision-only commit. Then implement P3 and activate later handlers only in their owner phases. |

**Question**: Which operations must P3 retain or activate, and which operations must P3 register as pending for later phase owners?

**Why this matters**: The registry, CLI, and MCP adapters need one finite inventory. A pending entry must not claim that its handler exists.

**Recommendation**: Retain the four existing active PRD and work operations. Activate the three resource operations in P3. Register the project surface, lifecycle, and naive UAT operations as pending. Give each pending entry its later phase lineage. Keep later handler activation with P4, P6, or P7.

**To close**: Approve the 24 identifiers, active or pending states, CLI paths, MCP projections, native MCP resource projections, and later phase owners.

**Resolution**: Approved. The finite P3 nonlegacy inventory has 24 identifiers. Seven are active. Seventeen are pending.

P3 retains the existing active `prd.authority.validate`, `work.item.resolve`, `work.evidence.record`, and `work.evidence.read` identifiers.

P3 activates `resource.list`, `resource.read`, and `resource.ensure`. Their CLI paths are `make-docs resource list`, `make-docs resource read <uri>`, and `make-docs resource ensure <uri>`. Each operation projects to an MCP tool. `resource.list` and `resource.read` also back native MCP `resources/list` and `resources/read`.

P3 registers `project.surface.ensure` as pending for P4. Its CLI path is `make-docs project surface ensure <archive|artifacts|assets>`. Its `pendingLineage` value is `W19 R1 P4`.

P3 registers `lifecycle.start`, `lifecycle.show`, `lifecycle.list`, `lifecycle.checkpoint`, `lifecycle.pause`, `lifecycle.resume`, `lifecycle.attach-evidence`, `lifecycle.complete`, `lifecycle.fail`, and `lifecycle.abandon` as pending for P6. Their CLI form is `make-docs run lifecycle <operation>`. Their `pendingLineage` value is `W19 R1 P6`.

P3 registers `uat.scenario.validate`, `uat.persona.resolve`, `uat.target.validate`, `uat.evidence-reference.validate`, `uat.finding.validate`, and `uat.result.validate` as pending for P7. Their CLI paths are `make-docs run uat scenario validate`, `make-docs run uat persona resolve`, `make-docs run uat target validate`, `make-docs run uat evidence-reference validate`, `make-docs run uat finding validate`, and `make-docs run uat result validate`. Their `pendingLineage` value is `W19 R1 P7`.

All 24 registry operations project to MCP tools. A pending registration must not claim that its handler exists. The seven CLI roots are `setup`, `project`, `resource`, `run`, `mcp`, `update`, and `uninstall`. The context-aware bare `make-docs` flow remains. This decision adds no agentic or plugin scope. It does not activate Q-012 or Q-013.

### Q-025 Should the Store Become an Optional Durable Archive for Non-Active Documents?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | None yet. The owner raised this as a future capability on 2026-11-18. | Write a dedicated design before any plan or work. |

**Question**: Should a configured Make Docs Store optionally become the durable archive for non-active, non-product-authority documents, so that archiving writes to Store tables instead of an archive folder in the repository? Should a configured Store optionally keep a full redundant copy of all Make Docs documents?

**Why it matters**: Archive and history location affects how archived Waves are restored, how prior versions are kept, and what a project folder must contain. Make Docs must still install and work entirely inside the project folder by default.

**Recommendation**: Treat this as its own design. Keep the default configuration equal to the current in-repository behavior. [PRD 14](14-lifecycle-workflow-and-coverage-passes.md) R-COORD-19 already keeps coordinate and amendment rules independent of the storage location.

**To close**: An accepted design decides whether each optional mode exists, its configuration, its restore and history behavior, and how the default in-repository mode is preserved.

### Q-026 Should the Plan Stage Become Optional in the Default Lifecycle Arc?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | None yet. The owner raised this on 2026-11-21. W29 R0 and W30 R0 keep the plan stage. | Decide in a separate design or lifecycle change. |

**Question**: Should the default lifecycle arc allow a design to flow directly into PRD and work generation without a plan, for small or single-owner changes?

**Why it matters**: The plan carries the coordinate decision, the phase order, the Human Experience promise map, and the PRD decision matrix. Skipping it can lose those records. Requiring it for every small change adds effort with little value.

**Recommendation**: Keep the plan in the default arc. Define the conditions under which a plan is optional and where its required records go instead.

**To close**: An accepted lifecycle change states when a plan is optional and where the coordinate decision and promise map live without one, or records that the plan stays required.

### Q-027 Does the Exact Reminder Check Stay on Each Command as the Work Files Grow?

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | None yet. The owner chose the exact check on 2026-11-27 (design OD-6 option A). `PERF-006` showed that owner gate OG-2 did not open. | Look again at about 900 work files, or when a person reports a slow Make Docs command. |

**Question**: The reminder runs the exact sync check on 46 commands of the reminder set. The 47th, `backlog snapshot`, runs no reminder check of its own and reuses its own sync check with `--work-store`. The owner's decision "Fast path: not now" of 2026-11-23 covered only the work commands that already ran that check. Does the exact check stay on each command of the reminder set when the project holds more work files?

**Why it matters**: The check reads and hashes each work file, so its time grows with the count of work files. `PERF-006` measured it on this repository on 2026-11-27, with 471 work files and 4,382 store units: the check adds 189 ms to 196 ms to a command that does not sync first (for example `project state status`: 124 ms with no check and 317 ms with the check), about 160 ms to `work add`, which syncs first and then also pays for the check, and about 20 ms to `backlog snapshot --work-store`, which reuses its own check. The largest added time is 196 ms, under the 1 second line of owner gate OG-2. So a command that took about 130 ms now takes about 330 ms. At about 0.4 ms for each work file, the added time reaches 1 second near 2,400 work files. The measurement is one machine and one repository.

**Recommendation**: Keep the exact check now. Measure again at about 900 work files, as the record of 2026-11-23 says. If the added time passes 1 second, bring owner gate OG-2 to the owner: keep the exact check on fewer commands, or take a stored signal with a Store schema change (design OD-6 option B).

**To close**: The owner decides, after a new measurement at about 900 work files or after a report of a slow command, that the exact check stays, that the reminder set shrinks, or that a stored signal replaces the check.

## Rebuild Risks

### R-001 Home-Scoped Skills Are Easy to Drop From a Clean-Room Rebuild

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Home-scoped skill ownership remains active product behavior; old `optionalSkills` and required/default skill assumptions are superseded by [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md), [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) adds effective-manifest and selection-provenance context without changing project/global ownership, and [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) extends the project/global split to shared payloads, native harness exposures, symlink links, copy mirrors, and legacy generated stubs. W17 R2 Phase 4 adds implementation evidence for project and home-scoped shared payload/stub handling; W17 R3 Phase 4 adds implementation evidence for symlink-preferred and copy-mirror native exposure in both scopes. | Preserve home-scope backup, audit, manifest, shared-payload, symlink-exposure, copy-mirror, legacy-stub, and selection-provenance handling in any rebuild. |

**Issue**: A rebuild that assumes all managed files live under the target repo will break global skill installs, backup mapping, and uninstall safety.

**Why it matters**: Home-scoped paths are encoded in `packages/cli/src/skill-catalog.ts:33-46`, `packages/cli/src/manifest.ts:135-183`, `packages/cli/src/audit.ts:745-796`, and `packages/cli/src/backup.ts:252-300`.

**Recommendation**: Treat home-scope skill management as first-class lifecycle behavior, not an incidental install detail.

**To close**: Any rebuild plan explicitly covers project-scope and home-scope managed skill paths.

### R-002 Audit Removability Depends on Regenerated Canonical Skill Content

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Current safety model depends on regeneration and exposure classification; [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) adds managed old-script, managed wrapper, modified local file, and custom user script classification to the audit/removal boundary; [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) adds alternate-manifest provenance and W17 R1 Phase 4 now loads saved local-manifest registries when reviewing/removing alternate selected-skill files, but removability still requires canonical skill content; [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) adds canonical shared payload, symlink exposure, copy-mirror, legacy generated-stub, and duplicated-payload removability as first-class audit cases. W17 R2 Phase 4 adds tests for regenerated canonical content across shared payloads, generated stubs, and legacy duplicated payloads; W17 R3 Phase 4 adds link-aware and copy-mirror tests, including clean migration and preservation or review of modified/custom skill files. | Revisit if skill delivery, content resolution, script wrappers, alternate manifests, shared payloads, native exposure, copy mirrors, legacy stubs, or CLI/shared-core operation ownership changes. |

**Issue**: If skills delivery, registry, or content resolution changes without a matching audit update, uninstall and backup can become too conservative or too destructive.

**Why it matters**: The current model is anchored in `packages/cli/src/planner.ts:393-408`, `packages/cli/src/install.ts:96-163`, and `packages/cli/src/audit.ts:745-793`.

**Recommendation**: Keep audit, backup, install, and skill resolution changes coupled in the same implementation plan.

**To close**: The audit model is documented and tested for the selected skill delivery contract.

### R-003 Dev-Template and Packed-Template Resolution Can Diverge

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W10 R1 Phase 3 proved both sides of the template-resolution boundary on 2026-06-24: local-template behavior passed `npm --prefix packages/cli test -- tests/install.test.ts tests/consistency.test.ts tests/lifecycle.test.ts tests/backup.test.ts tests/uninstall.test.ts`, and packed-template behavior passed `node scripts/smoke-pack.mjs` after `prepack` copied `packages/docs/template/` into `packages/cli/template/`, packed the CLI, installed from the tarball, verified no-default-skills, explicit skills, backup, and uninstall. | Closed by W10 R1 Phase 3 local-template and packed-template validation evidence; preserve both checks for future release-sensitive template changes. |

**Issue**: Testing only local dev paths can miss failures that appear only after `prepack` copies the template into `packages/cli/template`.

**Why it matters**: Local resolution uses `packages/cli/src/utils.ts:33-55`, while packed artifacts depend on `packages/cli/package.json:19-25`, `scripts/copy-template-to-cli.mjs:24-32`, and `scripts/smoke-pack.mjs:60-246`.

**Recommendation**: Run both focused dev-path tests and pack/smoke validation for release-sensitive template changes.

**To close**: Release validation proves both local and packed template resolution.

### R-004 Path Knowledge Is Duplicated Across Modules and Docs

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Literal path duplication remains accepted but risky; [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md) adds provider/cache provenance and asset identity as future duplication-sensitive surfaces, [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) makes fallback path recognition a mutation gate, [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md) adds template/dogfood/package copy paths to the proof surface, PRD 20 adds conformance scenario/result paths that must stay out of shipped copies by default, PRD 21 adds `.make-docs/**` tool-resource paths, PRD 22 adds `docs/assets/archive/**`, `docs/assets/archive/history/**`, `docs/assets/artifacts/**`, `docs/assets/library/**`, and `docs/assets/playbooks/**`, PRD 23 adds generated metadata field names, route identifiers, lifecycle departure slugs, and body-rendered handoff sections as duplication-sensitive surfaces, PRD 24 adds display-label/config schema surfaces that must not become alternate routing tables, [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) adds CLI/MCP operation-contract names and canonical routing identifiers, and [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) adds first-party operation names plus helper/wrapper script paths across registry, template, dogfood, and package copies. W16 R1 adds generated metadata template, prompt, package-copy, YAML/body handoff drift, and lifecycle-departure checks for the PRD 23 surface. | Keep extending parity, provenance, classifier, package-template copy, conformance asset exclusion, tool-directory path, managed project asset path, generated metadata, YAML/body handoff drift, lifecycle departure, config structural-rename, CLI/MCP shared-operation, and no-scripts helper/wrapper checks when moving, adding, generating, validating, or provider-resolving template-owned paths. |

**Issue**: Adding or moving a template-owned path can drift across `rules.ts`, `catalog.ts`, tests, package docs, and dogfood copies.

**Why it matters**: The duplication spans `packages/cli/src/rules.ts:8-194`, `packages/cli/src/catalog.ts:7-85`, `packages/cli/tests/consistency.test.ts:33-77`, and `packages/docs/README.md:86-121`.

**Recommendation**: Prefer focused consistency tests when a full centralization refactor is not in scope.

**To close**: Either path constants are centralized or tests cover every duplicated path surface that matters.

### R-005 The No-Command CLI Workflow Is Easy to Simplify Incorrectly

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | No-command install remains the public default, and [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) explicitly rejects replacing it with an `init`/`update` command-router model for package-runner, persistent-install, or MCP surfaces. [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md) preserves the installer-first posture while making bare `make-docs` context-aware — guided `setup` with no install present, status and help without auto-sync with one — and reintroduces `update` only as machine-footprint tool self-management, never as an install router; the simplification hazard now includes collapsing context-aware bare into a forced router or blurring `setup remove` with tool `uninstall`. | Preserve context-aware bare behavior, tool-versus-project lifecycle separation, help-output, and registry-derived CLI/MCP parity tests. As of W18 R11 P6 the command model is aligned end to end — help, parser, guides, READMEs, and the D10 verification suite all describe the five-command tree, and `tests/reorganization-verification.test.ts` plus `cli.test.ts` pin the bare-command, removed-spelling, and lifecycle-separation behavior — so the remaining exposure is future simplification pressure, which these pins now fail loudly. |

**Issue**: Reintroducing `init`/`update`, collapsing wizard review with generic apply confirmation, or treating lifecycle commands as install flags would break the shipped public UX.

**Why it matters**: This behavior is anchored in `packages/cli/src/cli.ts:119-244`, `packages/cli/src/cli.ts:589-612`, `packages/cli/src/wizard.ts:487-550`, `packages/cli/src/backup.ts:86-127`, and `packages/cli/src/uninstall.ts:63-116`.

**Recommendation**: Keep install/reconfigure flow, lifecycle commands, and parser rejection behavior covered by focused CLI tests.

**To close**: Public help, parser behavior, docs, and tests all describe the same command model.

### R-006 Backup and Uninstall Depend on a Single Reviewed Audit Snapshot

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Single reviewed audit snapshot remains the shared safety model for the TypeScript CLI, required MCP writes constrained by [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md), any on-demand materialization path introduced by [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md), the `backup-and-reinstall` disposition defined by [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md), future `.make-docs/**` tool-resource migration in PRD 21, old-script or wrapper removal introduced by [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md), alternate-manifest provenance introduced by [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md), shared-payload/native-exposure classification introduced by [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), and backup-root plus selected-agentics pruning correction introduced by [38-global-store-and-project-state.md](./38-global-store-and-project-state.md). W17 R1 Phase 4 adds selected-skill manifest/provenance review data to audit reports, lifecycle summaries, and compatibility evidence without creating a second review snapshot. W17 R2 Phase 4 validates shared-payload/generated-stub classification through the same audit snapshot used by backup and uninstall rather than a second review path. W17 R3 Phase 4 extends that snapshot to symlink exposures and copy mirrors without following symlink targets destructively. W17 R4 keeps backup and uninstall on that same snapshot while moving new backup writes to `.make-docs/backup/**`, protecting legacy root `.backup/**`, and pruning empty managed `.make-docs/agentics/**` directories only when audit proves no unmanaged descendants remain. PRD 20 may test this as a scenario but cannot loosen it. | Keep backup/uninstall implementation, provider-backed writes, migration backup-and-reinstall, conformance scenarios, tool-directory migration, MCP permissions, old-script removals, wrapper classification, alternate-manifest provenance, shared-payload/native-exposure classification, backup-root protection, selected-agentics pruning, and docs aligned around one reviewed audit/classification snapshot. |

**Issue**: Re-auditing between warning, backup, and delete steps can invalidate what the user already approved and break the current safety model.

**Why it matters**: The behavior depends on `packages/cli/src/backup.ts:86-127`, `packages/cli/src/uninstall.ts:81-116`, and `packages/cli/src/audit.ts:41-79`.

**Recommendation**: Treat any re-audit refactor as a lifecycle-safety change requiring explicit design and tests.

**To close**: Backup and uninstall docs/tests continue to show one reviewed audit snapshot driving subsequent actions.

### R-007 Manual Dogfood Re-Seeding Can Hide Product Drift

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 06](./06-template-contracts-and-generated-assets.md), [PRD 09](./09-dogfood-and-maintainer-operations.md), and [PRD 10](./10-packaging-validation-and-release-reference.md) mitigate the identified drift path with template-first mutation, ownership-aware scoped reseeding, targeted exact-match checks, and package projection proof. Broad project-content parity is not part of the current control. | None. Keep the ongoing controls in their owning PRDs and validation suites. |

**Issue**: Manual reseeding could conceal drift if maintainers treated all repo-root documentation as shipped or relied on visual inspection alone.

**Why it matters**: The shipped template and project-owned repository content have different owners and require different evidence.

**Recommendation**: Apply the current scoped reseed and targeted parity controls only to proven template-owned files, followed by package validation.

**To close**: Closed by the current ownership, dogfood, and package-proof contracts.

**Resolution**: W19 R1 and PRDs 06, 09, and 10 replace broad asset-parity routing with reviewable, ownership-scoped freshness evidence.

**Prior discussion and resolutions (retained, non-normative)**

- Prior status: `Open`.
- Prior decision: Manual re-seeding remains intentional for reviewability; full-snapshot materialization remains the package validation baseline under [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md); [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md) makes dogfood/template ownership evidence part of migration safety; [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md) makes reviewed reseeding and targeted parity proof mandatory; PRD 20 can cite reviewed parity results as lab evidence only when scenario records exist; PRD 21 adds future `.make-docs/**` tool-resource parity; PRD 22 adds reader-facing guide/playbook parity.
- Prior follow-up: Add proof points for dogfood/template freshness, full-snapshot package parity, package-template copy parity, classifier behavior, conformance result records, tool-directory parity, and reader-facing asset parity.

The following pre-W19 R1 discussion is retained as non-normative historical context and does not override the current disposition.

**Issue**: Because repo-root `docs/` is both a maintainer workspace and a product rehearsal surface, stale dogfood files can make local behavior look correct while the shipped template has drifted.

**Why it matters**: Dogfood and template behavior are described in `README.md:6-46`, `packages/docs/README.md:50-121`, and `packages/cli/src/utils.ts:33-55`.

**Recommendation**: Preserve manual review but add tests that catch contract drift between template and dogfood copies.

**To close**: Template contract changes cannot pass focused tests while dogfood copies are stale.

### R-008 Deferring the Skill Refactor Prolongs Reliance on Script-Gated Skills

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Skill refactor is now scoped by [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md): deterministic logic must move into modular TypeScript CLI/shared-core operations first, and `closeout-commit`, `closeout-phase`, `work-on-wave`, and `work-on-phase` skills must be rewritten in the same implementation window before standalone helper scripts are removed or downgraded. W16 R3 implements the lifecycle-critical operation boundary, rewrites those four skills to call `make-docs operations`, removes the replaced lifecycle helper scripts from selected-skill registry assets, and adds selected-skill install/audit/backup/uninstall/smoke-pack validation. W10 R8 Phase 2 modularizes the closeout, work, and lifecycle operation domains while preserving the `make-docs operations ...` compatibility facade. W10 R8 Phase 3 ships the first read-first TypeScript MCP surface through `make-docs mcp` with direct operation-domain parity tests. W10 R8 Phase 4 proves the packed package can run through npm, pnpm, and Bun package runners before the existing selected-skill install/audit/backup/uninstall smoke assertions continue. The risk remains open for remaining helper scripts, purpose metadata, MCP write/permission expansion, plugin/shared-agentics parity, and broader skill delivery decisions. | Keep the W16 R3 evidence as the lifecycle-helper mitigation, the W10 R8 Phase 2 domain split as modularization evidence, the W10 R8 Phase 3 read-first MCP tools as the initial TypeScript MCP parity evidence, and the W10 R8 Phase 4 package-runner smoke as release-boundary evidence; close this only after remaining first-party skill helper dependencies, package/template validation, purpose metadata, MCP write/permission expansion, plugin/shared-agentics parity, and delivery-model work prove selected skills no longer rely on standalone scripts for make-docs-owned deterministic behavior. W34 R0 retired the remaining first-party helper scripts (D-064, closed on 2026-11-23). Its P5 closes the helper-script part of this risk: no first-party Skill ships Python or a hand-written script, the `backlog-review` scripts are generated from CLI source, and a guard test and `npm run smoke:pack` refuse Python in the Skill source, the registry, the packed CLI, and the installed Skill paths. The rest of the close bar is not met: purpose metadata, MCP write and permission expansion, plugin and shared-agentics parity, and delivery-model work stay open, so this risk stays open. |

**Issue**: W16 R3 removed the lifecycle-helper break window for closeout and work skills, but first-party skill delivery still includes narrower helper scripts and unresolved purpose/delivery metadata.

**Why it matters**: Users should not need skill-local scripts for make-docs-owned lifecycle behavior, and future selected-skill changes must not reintroduce a second deterministic behavior owner.

**Recommendation**: Treat W16 R3 as the lifecycle-helper mitigation baseline and require later skill, purpose-manifest, MCP, operation-domain, and shared-agentics work to reuse the packaged TypeScript CLI/shared-core boundary.

**To close**: First-party skills source make-docs-owned deterministic behavior from the CLI/shared-core boundary, remaining helper scripts are classified or retired intentionally, and parity passes across install, audit, backup, uninstall, and package smoke locations.

### R-009 The Lifecycle Anchor Could Drift Toward a Hard Gate

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Anchor is advisory: default the arc and surface departures, never forbid them. | Keep the straddle wording and non-goals when editing the anchor. |

**Issue**: An always-read ordering reference can creep into a "never skip stages" rule.

**Why it matters**: A hard gate would make Make Docs prescriptive and break non-linear real workflows — the corner Make Docs exists to avoid.

**Recommendation**: Keep the nudge as "default to the arc and surface any departure," not enforcement.

**To close**: The anchor contains no hard-gate language and still nudges effectively.

### R-010 make-docs Vocabulary Could Re-Introduce a Software Bias

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Stage vocabulary is domain-neutral (e.g., "release / publish," not "launch / deploy"), and PRD 24 adds presentation labels so projects can render domain-appropriate terms without renaming canonical contracts. | Audit anchor, playbook, contract, generated prose, and CLI text for software-specific terms; implement config labels as presentation only. |

**Issue**: Terms like "launch" or "deploy" steer agents toward assuming a technical deployment outcome.

**Why it matters**: make-docs serves non-software documentation work; biased vocabulary narrows its use.

**Recommendation**: Define release-style stages as "make the work available to its audience" and keep all stage vocabulary neutral.

**To close**: Lifecycle and contract docs use domain-neutral vocabulary throughout.

### R-011 The Persona-Target Axis References a Future Configuration

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 24](./24-project-configuration-and-convention-overlay.md), [PRD 47](./47-persona-model.md), and [PRD 46](./46-naive-end-user-acceptance-testing.md) settle the current Persona boundary: configuration may add configured entries or relabel presentation text without changing canonical keys or primitives; Persona metadata applies only where a current owning contract explicitly declares an artifact Persona-bearing; and Naive UAT resolves one eligible configured Persona independently from tester qualification. The historical consumers named below supply no current validation leg. | None. A future artifact owner must explicitly opt into PRD 47's Persona contract; directory placement or historical validation code cannot create that authority. |

**Issue**: The former risk combined valid Persona configuration concerns with historical consumers that current Make Docs no longer owns.

**Why it matters**: Leaving those consumers current would let historical paths or implementations expand Persona authority beyond current owning contracts.

**Recommendation**: Use PRD 47 for schema and eligibility, PRD 24 for presentation/configuration overlay, and PRD 46 for Persona-scoped UAT. Require an explicit current artifact owner before validating any other Persona-bearing document.

**To close**: Closed by the accepted W19 R1 Persona/UAT reconciliation and current PRD 24, PRD 46, and PRD 47 boundaries.

**Resolution**: W19 R1 removed the historical consumers; current configuration and UAT behavior now consume one PRD 47 Persona model.

**Prior discussion and resolutions (retained, non-normative)**

- Prior status: `Open`.
- Prior decision: [47-persona-model.md](./47-persona-model.md) defines the persona schema, default personas, primitive mapping, and persona frontmatter authority. W9 R3 P3 implemented default/custom persona validation and Playbook path/frontmatter drift checks; W9 R3 P4 proved the default reader-facing router package flow through catalog/install assertions and `npm run smoke:pack`. It did not wire equivalent persona drift validation for `docs/assets/library/**` guides, which remains tracked by [D-021](#d-021-pre-w18-subsystems-landed-as-unwired-or-partially-wired-libraries-plugin-substrate-metadata-drift-guide-persona-validation). The other remaining risk is [24-project-configuration-and-convention-overlay.md](./24-project-configuration-and-convention-overlay.md) integration and downstream consumers, not schema ambiguity or default package parity. [23-generated-document-metadata-and-lifecycle-handoffs.md](./23-generated-document-metadata-and-lifecycle-handoffs.md) owns the generated `persona` field for persona-scoped guides and Playbooks; [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) and [35-run-playbook-state-machine-and-portability.md](./35-run-playbook-state-machine-and-portability.md) own Playbook authoring and execution validation. [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md#adversarial-review-surface-boundary) keeps adversarial-review persona targeting conditional and requires configured personas when the challenge is persona-scoped.
- Prior follow-up: Wire PRD 24 configuration overlays into the implemented persona schema; add a reachable guide-persona drift check under PRD 47 or maintain that requirement in place if guide validation is intentionally retired; and extend downstream fixtures for generated metadata, Run Playbook persona validation, and persona-scoped adversarial-review candidates.

The following pre-W19 R1 discussion is retained as non-normative historical context and does not override the current disposition.

**Issue**: The coverage-pass contract's persona-target axis has implemented defaults and Playbook validation, but project configuration overlays still need to feed the same schema and guide persona drift validation remains unwired.

**Why it matters**: Overlay drift could confuse agents if custom personas relabel or extend targets without preserving `slug`, `label`, `description`, `primitive`, and primitive membership.

**Recommendation**: Use the implemented default persona set now, then feed PRD 24 overlays through the same validator before downstream generated metadata or playbook execution consume custom targets.

**To close**: The PRD 24 configuration overlay reads from and validates against the PRD 47 persona schema, and the guide-validation leg in D-021 gains a reachable consumer or an explicit in-place PRD disposition.

### R-012 Playbooks and Plugins Could Become Overlapping Deliverables

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Resolved by the content-vs-invocation boundary; [22-project-documentation-asset-model.md](./22-project-documentation-asset-model.md) owns playbook storage under `docs/assets/playbooks/**`, [47-persona-model.md](./47-persona-model.md) owns optional persona targeting, [35-run-playbook-state-machine-and-portability.md](./35-run-playbook-state-machine-and-portability.md) defines Run Playbook as a generic invocation model that can be exposed by agents, CLI, MCP, plugins, or skills without making plugin exposure mandatory, and [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) defines plugins as optional harness-visible invocation packages rather than playbook storage. | Keep the boundary explicit when designing plugins and do not make storage under `docs/assets/playbooks/**` executable by itself. |

**Issue**: Both playbooks and plugins can look like "the thing that runs a workflow."

**Why it matters**: Without a boundary, the project risks building two systems that do the same job.

**Recommendation**: A playbook is a persona-scoped process definition; Run Playbook is the generic invocation model; a plugin is an optional packaged exposure path over that model.

**To close**: Closed by [35-run-playbook-state-machine-and-portability.md](./35-run-playbook-state-machine-and-portability.md) and reinforced by PRD 30. Future plugin designs must cite and respect the boundary.

### R-013 The Restructure and Rename Will Relocate Newly Authored Assets

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W9 R4 implemented the first pivot mappings: make-docs-owned tool resources now live under `.make-docs/{contracts,references,templates,scripts}/system/**`, top-level `docs/artifacts/**` hard-moved to `docs/assets/artifacts/**`, and top-level `docs/archive/**` is not shipped as a v2 target. W9 R5 supersedes W9 R4 for the guide/library and history/breadcrumb decisions: future guide/persona docs target `docs/assets/library/**`, future history/breadcrumb records target `docs/assets/archive/history/**`, and `docs/assets/guides/**`, `docs/assets/breadcrumbs/**`, `docs/assets/history/**`, `docs/guides/**`, and `docs/library/**` are not shipped-current targets. PRD 23 metadata backfill is therefore limited to planned template/package work or touched current files; historical records and completed backlog evidence are not invalid merely because they predate v2 metadata. | Keep remaining generated metadata, configuration overlay, playbook runner, and adversarial-review work with PRDs 23, 24, 29, and 31. Those follow-ons must consume W9 R5 for library/history paths and W9 R4 for the hard artifact/archive/tool-resource moves, without broad historical-document rewrites. |

**Issue**: Assets authored in W16 and W9 (the coverage-pass contract, starter prompts, artifact seed material, history records, and library playbook) spanned tool-resource, managed project asset, and lifecycle-storage targets; treating all of them as a single current-path migration would have blurred the PRD 21 and PRD 22 namespace split.

**Why it matters**: Links and references authored before W9 R4 could have broken on the restructure if mappings were not tracked and validated.

**Recommendation**: Treat W9 R5 as the authoritative IA layer for remaining unimplemented v2 guide/library and history/breadcrumb work, while preserving W9 R4 as the artifact/archive/tool-resource hard-move evidence. Historical records and completed pre-W9 R5 backlogs remain evidence; future-facing package, router, PRD, and work references must consume `.make-docs/**`, `docs/assets/{archive,artifacts,library,playbooks}/**`, and on-demand `docs/assets/archive/history/**`.

**To close**: Closed by W9 R4 implementation and validation. Any later metadata, config, playbook, plugin, or adversarial-review relocation belongs to the owning downstream PRD without reopening the settled W9 R4 path decisions.

### R-014 The No-Scripts Migration Has a Transitional Break Window

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Current Skills, CLI/MCP surfaces, and shared harness exposure use the typed CLI/shared-core boundary. W19 R1 P8 retired the plugin, Playbook runner, and compiler legs. W19 R1 P9 and P10 then closed their optional-integration and package validation scope without restoring them. | Preserve the typed boundary and use current package and installed-product checks for regressions. |

**Issue**: Current Skills or harness entry points can break if they cite a script or operation before its replacement is available.

**Why it matters**: A retired pipeline cannot serve as the future repair for a current user task.

**Recommendation**: Land required typed operations before dependent guidance. Check current Skill install, removal, and operation use through the existing phase work. Preserve legacy or ambiguous user content under the accepted migration rules.

**To close**: Current Skills, MCP tools, and shared harness surfaces use the CLI/shared-core boundary with no unclassified standalone-script dependency. No plugin selection, Playbook runner, or compiler regeneration is required.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Move deterministic logic into the TypeScript CLI without stranding skills, plugins, or MCP tools between operation-domain ownership, the provider/cache surfaces introduced by [17-system-asset-materialization-and-local-bootstrap.md](./17-system-asset-materialization-and-local-bootstrap.md), the migration classifier required by [18-compatibility-classification-and-migration-safety.md](./18-compatibility-classification-and-migration-safety.md), lab scenarios introduced by [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md), future `.make-docs/scripts/{system,custom}` tiers introduced by PRD 21, generated metadata validation introduced by PRD 23, config validation introduced by PRD 24, the CLI/MCP operation boundary introduced by [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md), the concrete W16 R3 sequence in [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md), the purpose-manifest metadata in [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md), shared payload/native-exposure behavior introduced by [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), generic Run Playbook behavior introduced by [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md), plugin substrate/workflow bundle metadata introduced by [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md), and optional adversarial-review surfaces introduced by [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md); sequence the skill, plugin, and MCP rewrites into the same operation-first wave where they depend on deterministic behavior. W16 R3 proves the first operation-first wave for closeout and work lifecycle helpers, including old-script classification and packed selected-skill smoke coverage. W10 R8 Phase 2 modularizes those closeout, work, and lifecycle operation domains. W10 R8 Phase 3 ships the first read-first TypeScript MCP surface through `make-docs mcp`, reusing operation domains for closeout/work/lifecycle helpers while leaving broader write, plugin, and shared-agentics parity open. W10 R8 Phase 4 adds package-runner proof for the packed TypeScript CLI across npm, pnpm, and Bun so remote execution does not depend on a persistent local install. The 2026-07-04 pre-W18 audit found this break window realized in the four shipped lifecycle skills (recorded as register item D-020), and the D-020 registry-pull stopgap closed that realized window the same day; the durable regeneration of the withdrawn skills is owned by the Q-022 agentics production pipeline, gated on the W18 R9 conformance evidence whose first structural piece — the tuple registry — landed at W18 R9 P1 without touching any skill, script, or CLI-logic sourcing, so this item's close bar is unaffected by the conformance work itself. | Avoid rewriting skills, scripts, conformance scenarios, config validation, purpose manifests, shared payloads, native harness exposures, legacy generated stubs, plugin exposure files, workflow bundles, Run Playbook surfaces, adversarial-review prompts/playbooks/plugins, or future MCP tools to cite a contract before the CLI/shared-core provides their logic and before system assets, migration classification, structural-rename checks, old-script classification, wrapper delegation, selected-skill install/remove behavior, plugin selection behavior, alternate-manifest provenance, exposure classification, playbook runner validation, and adversarial candidate validation remain locally recoverable without standalone script helpers. |

**Issue**: Moving deterministic logic into the CLI while skills, plugins, or future harness surfaces still reference standalone scripts can create a break window.

**Why it matters**: W16 R3 covered closeout/work lifecycle helpers, but later script, plugin, MCP, operation-domain, and shared-agentics moves can recreate the same sequencing failure if they are not operation-first.

**Recommendation**: Continue the W16 R3 pattern: land CLI/shared-core logic first, rewrite dependent guidance in the same implementation window, then retire managed old assets with audit/install/remove/package evidence.

**To close**: Skills, plugins, MCP tools, and shared harness surfaces source make-docs-owned deterministic logic from the CLI/shared-core boundary with no unclassified standalone script dependency.

</details>

### R-015 Backup State and Agentics Pruning Could Drift Across Lifecycle Consumers

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The [accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md), [accepted recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md), [PRD 05](./05-installation-profile-and-manifest-lifecycle.md), [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md), [PRD 30](./30-plugin-substrate-and-workflow-bundles.md), and [PRD 38](./38-global-store-and-project-state.md) settle the current boundary. Make Docs has no plugin product, namespace, selection, or lifecycle to inherit backup/pruning behavior. Explicitly selected Skills remain separately owned and use the reviewed audit, backup, uninstall, unlink, and empty-managed-parent pruning rules in PRDs 05, 28, and 38. | None. Do not route lifecycle work to a future selected-plugin path. Maintain selected-Skill lifecycle safety only through its current owners. |

**Issue**: The former risk mixed implemented backup and selected-Skill lifecycle behavior with a speculative selected-plugin consumer.

**Why it matters**: Preserving the speculative consumer would imply a plugin namespace and lifecycle that current Make Docs explicitly does not own.

**Recommendation**: Keep backup and selected-Skill cleanup aligned through PRDs 05, 28, and 38, and preserve user-authored or ambiguous agentic content unless reviewed ownership evidence authorizes mutation.

**To close**: Closed by the accepted W19 R1 no-plugin boundary and the retained selected-Skill lifecycle contracts.

**Resolution**: W19 R1 retired the selected-plugin closure condition. Existing selected-Skill and backup safety remains current under PRDs 05, 28, and 38 without a plugin product or namespace.

**Prior discussion and resolutions (retained, non-normative)**

- Prior status: `Open`.
- Prior decision: [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) places backup writes in `.make-docs/backup/**`, protects legacy root `.backup/**`, keeps backup and uninstall on one reviewed audit snapshot, and permits empty managed `.make-docs/agentics/**` pruning only when audit proves no unmanaged descendants remain. W17 R4 Phase 4 implemented and validated the CLI/package portion through backup, audit, uninstall, selected-skill sync, build, default consistency, smoke-pack, and isolated manual UAT coverage. W18 R2 completed its plugin substrate, but [D-021](#d-021-pre-w18-subsystems-landed-as-unwired-or-partially-wired-libraries-plugin-substrate-metadata-drift-guide-persona-validation) proves that substrate has no reachable production consumer, so selected-plugin lifecycle inheritance is not implemented.
- Prior follow-up: Keep backup, audit, uninstall, lifecycle UI, package smoke, and selected-agentics removal aligned with [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md), [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md), and [38-global-store-and-project-state.md](./38-global-store-and-project-state.md). Route the residual plugin lifecycle through D-021 and [Q-022](#q-022-the-make-docs-agentics-production-pipeline); close this risk only when a reachable selected-plugin path proves it consumes the same backup-state and pruning contract, or the plugin path is explicitly retired through in-place PRD maintenance.

The following pre-W19 R1 discussion is retained as non-normative historical context and does not override the current disposition.

**Issue**: Backup destination, audit exclusion, uninstall pruning, selected-agentics cleanup, package smoke validation, and the currently unwired plugin lifecycle can drift if they each encode backup or agentics paths independently.

**Why it matters**: A partial migration could create new root `.backup/**` state, delete historical backup evidence, leave stale empty `.make-docs/agentics/**` directories, or prune user-authored agentics content.

**Recommendation**: Treat W17 R4 as the active lifecycle-state prerequisite for any backup, uninstall, selected-agentics cleanup, package-smoke, or plugin lifecycle change.

**To close**: Focused lifecycle and package-smoke tests prove new backups use `.make-docs/backup/**`, root `.backup/**` is protected, selected-agentics pruning is safe, and a reachable plugin lifecycle consumes the same contract. The CLI/package portion is complete as of W17 R4 Phase 4; the remaining closure condition is the D-021/Q-022 plugin disposition and, if retained, executable lifecycle inheritance.

### R-016 Run Playbook Orchestration Could Drift Across Runner Surfaces

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted W19 R1 boundary removes Make Docs Playbook and Protocol orchestration from every current runner surface. Retained typed resource, Naive-UAT, and general lifecycle-run operations derive from the shared TypeScript operation core under PRDs 25, 38, 39, and 46; legacy Playbook state and implementation records are non-current and remain opaque or historical. | None. Any future Playbook or Protocol runner requires new owner-approved design and PRD authority; current CLI/MCP/workflow/Skill surfaces continue to prove parity only for retained operations. |

**Issue**: The runner-surface drift risk depended on a Make Docs Playbook orchestration model that is no longer part of the product.

**Why it matters**: Leaving the risk open would imply that current CLI, MCP, workflow, or Skill surfaces still need to preserve Playbook progression semantics.

**Recommendation**: Keep retained operations derived from the shared typed core, exclude legacy `playbook_runs` from current listings and behavior, and require new authority before any Playbook or Protocol runner returns.

**To close**: Closed when current PRDs remove Playbook orchestration while preserving typed parity for resource, general-run, and Naive-UAT operations.

**Resolution**: W19 R1 removed the Playbook/Protocol runner contract, while PRDs 25, 38, 39, and 46 retain one typed operation model for current surfaces.

**Prior discussion and resolutions (retained)**

- Prior status: `Open`.
- Prior decision: [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) and W18 R4 define one Run Playbook orchestration model: `persona/slug` resolver identity, stack metadata disambiguation, reviewed harness capability records in `.make-docs/config.yaml`, explicit nested-playbook permission, and concurrency conflict checks. [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) adds the W18 R6 single-model rule: every runner surface must consume the parsed Playbook model and its shared step-status vocabulary rather than re-parsing Playbook Markdown or inventing a parallel status set. [35-run-playbook-state-machine-and-portability.md](./35-run-playbook-state-machine-and-portability.md) adds the W18 R7 engine rules: Make Docs-owned run state relocates from `.make-docs/runs/playbooks/**` to the global store keyed by project id plus run id, progression happens only through `playbook.start`/`status`/`next`/`advance`/`gate`/`resume`/`close` with `playbook.next` side-effect free, and resume blocks by default on a source-digest mismatch. [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md) adds the W18 R11 surface rules: the progression operations are registry operations with stable append-only identifiers surfaced under `run playbook`, the CLI `run` tree and MCP tool list are derived from or conformance-checked against the same registry so runner surfaces cannot drift as hand-maintained mirrors, and Playbook `operation:` steps reference identifiers rather than command spellings. W18 R11 P1 landed the registry with the full playbook identifier set fixed: `validate`, `catalog`, `resolve`, `capabilities`, `start`, `invoke`, and `status` are active over today's create/invoke/read capabilities per PRD 35 R-OP-2, while `next`, `advance`, `gate`, `resume`, and `close` are registered as `pending` identifiers that refuse invocation naming the W18 R7 lineage — the sequencing inversion (R11 surface before the R7 engine) is deliberate so the identifiers cannot drift while the engine lands behind them. W18 R7 P1 has now landed the single run-state writer this item requires: run state relocated from `.make-docs/runs/playbooks/**` to the global store keyed by project id plus run id through one storage seam (`packages/cli/src/operations/playbook/run-state.ts`) that `start`, `invoke`, and `status` all share, the retired W18 R4 run-status vocabulary (`planned`/`paused`) is deleted with a fail-closed runtime guard admitting only the eight shared W18 R6 values for per-step, run-level, and terminal status, and the nested-run permission and parallel output-surface-overlap guards now read and link child runs through the same store records. W18 R7 P2 has now landed the progression engine behind the five pending identifiers: `next`, `advance`, `gate`, `resume`, and `close` flipped from `pending` to active handlers without renaming, implemented in `packages/cli/src/operations/playbook/progression.ts` as pure position computation over the Phase 1 storage seam with every write flowing through `transitionPlaybookRunState`; the read-versus-mutate classification is exact per PRD 35 R-OP-3 — only `start` creates run state, only `advance`, `gate`, `close`, and `resume`'s reopen transition it, and `next` is side-effect free — with every mutating operation behind the registry's uniform safety gating (R-OP-1); the engine consumes the single parsed W18 R6 model exclusively through `loadPlaybookRunModel` with no re-parsing (R-SCOPE-1); the CLI `run playbook next`/`advance`/`gate`/`resume`/`close` subcommands and the registry-derived MCP tools are proven at behavior parity in tests; and `playbook.resume` is deliberately the Phase 2 reopen shell, carrying an explicit `PHASE 3 SEAM (R-RESUME-1)` marker with a test pinning that Phase 2 does not digest-block. W18 R7 P3 has now landed the mode execution and the digest-aware resume: `playbook.advance` is mode-aware per the W18 R6 step model (R-MODE-1..2) — a `deterministic` step executes its `operation` through the operation core as the `playbook-step` third registry surface inheriting the advancing caller's write permission, dry-run, and approvals, or its `command` through the shell with a ten-minute ceiling, capturing structured execution evidence and auto-transitioning, with execution ordered before the state transition so gating refusals propagate and leave the run untouched, and with the CLI-absent path presenting the human command form derived from the registry's single `operationCliCommand` derivation in `packages/cli/src/operations/registry.ts` (now also consumed by the `run` CLI tree, removing the hand-maintained spelling); a `delegated` step, including the unspecified-mode default, presents instructions and holds at `waiting-for-user` for a reported outcome with evidence; a `manual` step records acknowledgment only and executes nothing — and `playbook.resume` is now the digest-checked re-entry at the marked Phase 2 seam (R-RESUME-1..2): a matching digest resumes at the stored cursor and clears staleness, a mismatch durably marks the run stale and blocked with a diagnostic naming the playbook path, both digests, and the step-identifier diff, a stale run refuses `advance` and `gate`, and migration is an explicit opt-in that re-maps still-present step identifiers, seeds added steps pending, and names dropped steps in evidence, never the default mismatch behavior. W18 R7 P4 has now landed the run-time guardrails, run portability, and the three-tier proof: nesting requires an open parent whose orchestration policy permits child playbooks, children link through `parentRunId` plus a shared `rootRunId` with serial the default, and a closed parent refuses new children (R-GUARD-1); parallel children require explicit parent permission plus parallel-execution support — a reviewed `harnessCapabilities` record with `parallel_playbook_runs: true` or the explicit `parallel-children-reviewed` approval through the operation core's named-approval seam — plus non-overlapping claimed output surfaces, with every refusal naming the serial fallback (R-GUARD-2); output-surface overlap stops run creation against unrelated open runs (clearing when they close) and stops a step advance whose declared surfaces overlap another open run's claims before anything executes, so writes are never interleaved, with the serial ancestor chain the recorded concurrency exemption on `playbookRunFamilyIds` (R-GUARD-3); unattended operation is a double opt-in that fails closed without the Playbook's declared `unattended: true`, auto-approves only gates declaring unattended continuation with each approval recorded as evidence, and holds every other gate at `waiting-for-user` (R-GUARD-4); the reviewed capability evaluation is consumed unchanged — a `manual-review-required` snapshot creates the run blocked and refuses advance/gate/resume with the evaluation's guidance while `close` stays available, and unavailable optional capabilities record the serial-gated fallback hints (R-SCOPE-2, R-KEEP-1); cross-machine handoff is the opt-in write-gated `playbook.run.export`/`playbook.run.import` pair in `packages/cli/src/operations/playbook/portability.ts`, serializing the run record and its evidence into one versioned JSON artifact (`make-docs.playbook-run-export` v1) written only to a caller-named path and never into the repository by default, validated fail-closed on import, refusing an existing run id without explicit overwrite and a cross-project artifact without the explicit `adoptProject` re-key, and keyed on import by the importing repository's manifest-minted project identifier with an appended `import` evidence record preserving provenance (R-PORT-1); and `packages/cli/tests/playbook-three-tiers.test.ts` proves the three-tier degradation guarantee against one Playbook source — hand-followable structured documentation with no engine and no state, agent-readable structure plus the registry's derived command forms with zero tracking, and the full engine recording global-store state with the repository byte-identical (R-TIER-1). W18 R7 P5 has now closed the wave with the D10 verification suite (R-TEST-1..5): the coverage matrix comment at the top of `packages/cli/tests/playbook-progression.test.ts` maps every progression operation's success and failure transitions to its owning test, including a fail-closed missing-run-id failure test for every operation (R-TEST-1); `playbook.next` is proven side-effect free by asserting the raw stored `playbook_runs` row is byte-identical before and after, not merely deep-equal after parsing (R-OP-3); resume is covered both ways, all three execution modes have behavioral coverage, and the parallel output-surface-overlap stop and the unattended human-gate hold are proven by failing-path tests (R-TEST-2..4); the no-repo-run-state boundary is suite-enforced rather than spot-checked — `packages/cli/tests/run-state-boundary.ts` registers every test fixture root, per-test cleanup asserts no `.make-docs/runs/` exists before removal, and a global sweep in `tests/setup.ts` catches leaked roots (R-TEST-5); and a status-vocabulary audit confirmed every suite assertion uses only the eight shared values. All five W18 R7 phases are complete at 775/775 passing tests, so the single run-state writer, resume flow, nested-run guard, concurrency conflict check, and CLI/MCP parity legs of this item's close bar are implementation-verified.
- Prior follow-up: Keep W18 R1, W18 R2, W18 R3, CLI, MCP, plugin, conformance, and package validation work aligned with W18 R4, the W18 R6 Playbook model, the W18 R7 state machine, and the W18 R11 registry-derived surfaces before any public runner or support claim ships; the five progression identifiers are now active — keep them unrenamed, keep the R-OP-3 classification exact, and keep digest-mismatch migration opt-in only; the P4 guardrails, portability, and three-tier proof have landed for CLI and MCP — keep serial-and-gated the default with parallel and unattended behavior explicit double opt-ins, and keep export/import the only cross-machine path with no repository default — and, with the wave now complete and verified end to end, plugin-surface parity is the single remaining close input.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: CLI, MCP, plugin, skill, and harness-assisted playbook execution could each invent their own resolver, capability, run-state, nested-run, or concurrency behavior.

**Why it matters**: Divergent runner behavior would make playbook selection ambiguous, lose resume state after interruptions, over-trust unknown harness capabilities, and allow parallel child playbooks to edit overlapping output surfaces without review.

**Recommendation**: Treat W18 R4 as the blocking orchestration authority before implementing W18 R1, W18 R2, or W18 R3 runner-related work.

**To close**: Future implementation validation proves one shared resolver, config schema, unknown-capability path, run-state writer, resume flow, nested-playbook guard, concurrency conflict check, and CLI/MCP/plugin parity behavior.

### R-017 System Workflow Authority Could Blur Into Skill or Optional Agentic Outputs

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The reusable authored authority for Naive UAT and other retained workflows is the peer system-resource set of contracts, prompts, references, and templates. The first-party Naive-UAT Skill is a thin, explicitly selected CLI-delegating adapter, and any other optional Skill, hook, plugin, extension, package, or harness adapter survives only with a traced non-Playbook purpose, capability evidence, install/uninstall contracts, and honest support status. Make Docs has no general plugin, workflow-bundle, or untraced agentic-packaging product. | During implementation and package validation, prove that every direct CLI, native MCP, system-workflow, and Skill-assisted path resolves the same resources, Persona, operations, and receipts; reject policy copies and retire or narrow every untraced plugin/package/adapter surface. |

**Issue**: System workflow policy could be copied into a Skill, plugin, package, hook, extension, or harness adapter, turning an optional access surface into a second authority or correctness prerequisite.

**Why it matters**: Duplicated policy can drift across installed resources and agentic outputs, overstate support, make optional installation mandatory in practice, or recreate removed Playbook packaging under a different name.

**Recommendation**: Keep contracts, prompts, references, and templates authoritative; keep the Naive-UAT Skill thin and CLI-delegating; and retain no plugin, package, hook, extension, or adapter without a current traced purpose and exact evidence.

**To close**: Package and installed-project proof shows one resource and typed-operation authority across direct CLI, native MCP, system workflow, and Skill-assisted use, with no hidden policy copies or untraced optional surfaces.

**Prior discussion and resolutions (retained)**

- Prior status: `Open`.
- Prior decision: [36-playbook-packaging-compiler-and-harness-adapters.md](./36-playbook-packaging-compiler-and-harness-adapters.md) makes Playbook packaging a required v2 deliverable while preserving the existing source/invocation boundary: Playbooks remain source under `docs/assets/playbooks/**`, generated plugins and skills bundles are distribution artifacts, and package plans must be reviewed before semantic or ambiguous writes. [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) additionally requires the packaging rails to compile from the single parsed W18 R6 Playbook model rather than re-parsing Playbook Markdown independently. [36-playbook-packaging-compiler-and-harness-adapters.md](./36-playbook-packaging-compiler-and-harness-adapters.md) adds the W18 R8 compiler rules: the output writer produces a real multi-file harness-native distributable and never a Make Docs descriptor, harness-specific packaging knowledge lives in a capability descriptor, `outputKind` is interpreted through the two-granularities native/portable profile model, and adapter paths, manifest shapes, and registration steps must be verified against the real harness. W18 R8 P1 has now landed the model half of those rules: the harness capability descriptor at `packages/cli/src/operations/playbook-packaging/capability-descriptor.ts` with first-party `codex`, `claude-code`, and `pi` descriptors is the single home of harness packaging knowledge, the W18 R5 adapter declarations derive their path templates, preconditions, and exposure modes from it byte-identically, one shared registry at `packages/cli/src/operations/harness-registry.ts` answers the packaging-time hosting question while linking to the W18 R7 run-time evaluation by identity only with its semantics untouched, and the two-granularities distributable rides the package plan — one Playbook projecting to one skill, implied agentics derived from the parsed W18 R6 model, `plugin` resolved to the richest native container per descriptor (an extension for Pi) and `skills-bundle` to the portable agents-standard form — with every degradation or fail-closed stop declared in field provenance, deterministic derivations, and dry-run lines rather than silent. W18 R8 P2 has now landed the compiler rebuild and fixed the triggering writer defect: the descriptor-payload path (`renderPackageContent`, whose plugin output carried `kind: make-docs.playbook-package.plugin`) is deleted so no packaging path emits a Make Docs descriptor as an installable artifact (R-COMP-1), and `compilePackageInventory` in `packages/cli/src/operations/playbook-packaging/compiler.ts` produces the multi-file harness-native inventory as a pure function of the parsed W18 R6 models plus the target's capability descriptor — a `SKILL.md` per source Playbook preserving workflow intent, triggers, step instructions, references, and safety boundaries, copied-or-linked references, dependency-check and helper scripts, the harness-native manifest from the descriptor's declared filename and skill file template, hooks from native lifecycle-event lowerings, registration files generated but never registered (R-MKT-1), and `.make-docs/` dependency, registration, provenance, lifecycle, and conformance records — with per-kind dependency materialization in `materialization.ts` per R-DEPMAT-1 (Make Docs `cli` checks carrying stable operation identifiers with the command form derived from the registry at compile time, never hardcoded), two-tier generation whose boundary rides `provenance.json` `generationTiers` (R-GEN-1), fail-before-write enforced in both planner and writer including digest-verified plan sources at write time (R-GEN-2), and the PRD 28 exposure plumbing preserved byte-for-byte — only the payload changed — with per-file ownership asserted for both exposure modes (R-COMP-2), at 806/806 tests. The source/generated boundary this item guards is now structurally enforced end to end at the shape level; the compiler tests are shape-only per R-TEST-5. W18 R8 P3 has now landed the verified adapter contracts that were one of the remaining close inputs: verification rides every adapter declaration with dual-enforced support-status gating (the planner's `capSupportStatusForVerification` cap plus the compiler's independent pre-write `missing-support-evidence` stop, with the compiled `.make-docs/conformance.json` embedding the applied gate), a `contractDigest` recomputed on every load fails a drifted `verified` contract closed demanding re-verification, the Codex contract is corrected to the verified shapes with the assumed `.agents/plugins/{packageId}` root removed in favor of `.codex/plugins/{packageId}` install roots referenced by the generated marketplace entry, the Claude Code and Pi adapters landed provisional — Pi as a descriptor-derived declaration with zero planner or resolver changes, proving the additive-harness recipe (R-KEEP-1) — and all four R-ADAPT-5 fail-closed stops are audited to fire before any write, at 828/828 tests; the close bar's remaining inputs are the P4 registration and lifecycle pass and the W18 R9 conformance tuple evidence. W18 R8 P4 has now landed that registration and lifecycle pass: the R-MKT-2 opt-in seam is recognized-and-honored-by-refusing — `packages/cli/src/operations/playbook-packaging/registration-seam.ts` reads the pre-existing `settings.marketplaceAutoRegistration` key of the global store's config through the store's own loader (absent means off, zero store schema defined per R-SCOPE-1), and every write result carries a `MarketplaceRegistrationSeamDecision` whose disposition is always `generate-only` with the withhold reasons declared, even for opt-in plus global scope plus approval, pending the W18 R9 evidence bar — the `globalMarketplaceProtectionStops` writer guard fails closed on any planned write landing on a registration surface (the user-home form requires explicit global scope AND the named `global-marketplace-registration` approval; an audit confirmed no shipped path writes to any marketplace surface, with the guard proven against a hostile fixture descriptor), provenance became queryable per artifact beyond the in-tree record via `AgenticPackagingProvenance` on manifest ownership records and the audit records that embed it plus per-file `files` traceability in `provenance.json` (R-PROV-1), the audit mis-classification of skills-bundle symlink exposures as `managed-file-modified` — which would have orphaned them at uninstall — is fixed by `classifyPackagingSkillExposureRecord` classifying by the recorded symlink target, with all seven W18 R5 classifications proven distinct on the multi-file trees and generated outputs never masquerading as Playbook source (R-KEEP-1), backup and uninstall are proven against real written Codex plugin and Claude Code skills-bundle packages by `packages/cli/tests/playbook-packaging-lifecycle.test.ts` running the real `runUninstallCommand` — backup copies exactly the audited owned outputs, uninstall removes payload plus exposure and prunes emptied `.codex`/`.agents` directories without orphaning managed directories while preserving user-authored files and locally modified generated files, and `conformance.json` references the [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md), [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md), and [44-conformance-lab-sessions-and-evidence.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/44-conformance-lab-sessions-and-evidence.md) backup/uninstall `cleanlinessScenario` rather than implementing it (R-PROV-2) — and every support claim is bound to the full seven-dimension tuple with any unbound dimension holding the claim provisional (R-PROV-3), at 844/844 tests. W18 R8 P5 has now landed the D10 verification suite, completing all five phases of the wave: the coverage audit maps every phase task (t1 through t9) to R-TEST-1 through R-TEST-5 and the owning test in the coverage-matrix comment heading the new `packages/cli/tests/playbook-packaging-verification.test.ts`, and the gaps it found are filled — the R-TEST-1 acceptance is encoded explicitly (payload root asserted a directory tree, a labeled per-file assertion that no emitted file is a Make Docs descriptor payload, and a comment naming the deleted `renderPackageContent` defect so fails-against-the-descriptor-era-writer is readable in the test), a writer-level unsupported-surface proof snapshots the full fixture filesystem before and after and asserts the trees identical, the dependency-materialization coverage exercises all ten R-DEPMAT-1 kinds with a completeness gate keyed to `PLAYBOOK_DEPENDENCY_KINDS` that fails when the vocabulary grows, writer-level fail-before-write proofs cover unresolved semantic proposals and unresolved plan decisions, and the ownership-conflict stop proves the locally modified generated file survives byte-for-byte. The R-TEST-5 evidence boundary is now suite-enforced: an enforcing test reads every `playbook-packaging*.test.ts` header and fails unless it states the boundary, names recognition evidence, and references the W18 R9 owner, so the source/generated evidence honesty this item guards cannot silently disappear from the test surface; the t9 sweep proves no support status advanced past provisional with every claim tuple-bound, at 850/850 tests. The close bar's single remaining input is the W18 R9 conformance tuple evidence.
- Prior follow-up: Keep W18 R1, W18 R2, W18 R3, W18 R5, W18 R6, W18 R8, CLI, MCP, shared-agentics, package validation, and conformance work aligned so generated outputs carry provenance, lifecycle ownership, support status, and review state without becoming Playbook source.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: A package pipeline can accidentally make generated plugin or skills-bundle outputs look like the authoritative Playbook, or can treat generic standard skill locations as a fake harness instead of a surface selected by a real harness adapter.

**Why it matters**: If source and generated outputs blur, Make Docs may ship stale generated files, delete user-authored harness content, overstate harness support, or make future harness additions require broad package-planner rewrites.

**Recommendation**: Treat package planning as a reviewed bridge. Keep deterministic validation, writes, provenance, lifecycle, and conformance in TypeScript operation domains; allow agents to draft semantic package-plan fields only behind review; and put harness-specific behavior in adapter modules with fixtures and support evidence.

**To close**: W18 R5 implementation proves package-plan generation, adapter registry extension, `plugin` and `skills-bundle` output writers, source digest provenance, review/manual stops, lifecycle safety, package smoke coverage, and conformance tuple evidence.

### R-018 The Playbook Contract, Validator, and Template Copies Could Drift Out of Parity

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) makes `packages/docs/template/.make-docs/contracts/system/playbook-contract.md` the normative Playbook authority, requires strict contract/validator parity so neither carries a requirement the other omits, requires every diagnostic code to have a failing fixture, and requires migrated and shipped default Playbooks to validate with zero errors in both the upstream template and the dogfood instance. W18 R6 Phase 1 landed the contract prose upstream and dogfooded it with byte-identical copies plus router discovery updates. W18 R6 Phase 2 landed the single Playbook model and staged parser as the pure library at `packages/cli/src/playbook/`, encoding the contract's schema once (statuses, spine, dependency registry, worked-example structure) with parser-owned diagnostic codes, and its test suite extracts the Worked Example fence from the dogfooded contract copy and asserts it parses with zero diagnostics and a runnable model — a first executable contract/parser parity check. W18 R6 Phase 3 landed the layered validator at `packages/cli/src/playbook/validator/` — six independently reporting layers (structural, registry, workflow, cross-reference, consistency, and orchestration-policy shape) behind `validatePlaybook` and the canonical `parseAndValidatePlaybook` entry point — and completed the diagnostic catalog at twenty-four codes (PB-DOC-001 through PB-WF-024) whose records each carry a stable code, severity, section/field/span location, message, and fix hint, with a test that machine-checks the contract's diagnostic table against the exported catalog and a worked-example test asserting zero errors and zero warnings through the full validator. The Phase 3 t10 parity reconciliation found two genuine contract-side drifts and fixed them upstream-first with a byte-identical dogfood copy — the known event set is now enumerated to match `PLAYBOOK_KNOWN_EVENTS`, and the invocation-form rule was corrected from exactly-one to at-most-one because the design's canonical worked example includes a gate step that declares no form — and PRD 34's R-WF-5 transcription was corrected in place to match, recorded as PRD-side wording drift from the source design text rather than a requirement change, so no new change doc was minted. W18 R6 Phase 4 wired the library into the operation surface and migrated the shipped default: the `playbook.validate` and `playbook.catalog` operations at `packages/cli/src/operations/playbook/contract.ts` wrap `parseAndValidatePlaybook` with every parsed fact and diagnostic coming solely from the library (R-MODEL-2, R-MODEL-6), exposed on both the CLI (`operations playbook-validate` and `playbook-catalog`) and MCP (`make_docs_playbook_validate` new, `make_docs_playbook_catalog` repointed) inside the operation-domain boundary per PRD 25, consuming the registry-minted `playbook.validate`/`playbook.catalog` identifiers as an external contract (R-SCOPE-2); both operations detect the suffix form and the deprecated plain form, with PB-FILE-007 surfacing in catalog diagnostics (R-DOC-2, R-DOC-4). The default lifecycle Playbook was migrated upstream-first to `packages/docs/template/docs/assets/playbooks/agent/make-docs-lifecycle.playbook.md` with a byte-identical dogfood copy and the deprecated plain files deleted in both locations (R-AUTH-1, R-AUTH-5), restructured to the eleven-heading spine with a seven-row dependency registry and an eight-step workflow contract, and it validates with zero errors and zero warnings in both locations, with a new consistency test asserting all shipped default Playbooks validate clean (R-TEST-3) and the `packages/cli/template/` copy confirmed build-generated. W18 R6 Phase 5 closed the remaining bar with the D7 verification suite: `packages/cli/tests/playbook-fixtures.test.ts` gives every one of the twenty-four catalog codes at least one failing fixture under `packages/cli/tests/fixtures/playbooks/`, with completeness double-enforced by a compile-time `Record` keyed over the full diagnostic-code union plus a runtime walk of the exported catalog, and each fixture asserting exact code, catalog severity, non-empty message and hint, no undeclared co-diagnostics, and severity-exact runnability; the contract/catalog machine-check now reads both the upstream template and dogfood contract copies and a new parity test asserts the two copies are byte-identical; the shipped-default sweeps enumerate the playbook directories in both the upstream template and the dogfood instance and assert zero errors, auto-covering future defaults; and a full contract parity walk against the implemented layers and catalog found zero drift. | Keep contract edits, validator/diagnostic-catalog changes, default-Playbook changes, and upstream/dogfood reseeding coupled in the same implementation window; the fixture-completeness, contract/catalog, byte-identity, and shipped-default checks now fail the suite when the coupling is broken. |

**Issue**: The Playbook contract is stated three times — as contract prose, as validator code with a diagnostic catalog, and as upstream template plus dogfood copies — and any of the three can be edited without the others, silently recreating the substring-era gap where a Playbook passes validation while violating the stated contract or vice versa.

**Why it matters**: The runner, packaging compiler, and conformance designs all compile against the W18 R6 model; a contract/validator mismatch or a stale template/dogfood copy would propagate wrong behavior into every downstream W18 surface and into shipped default Playbooks.

**Recommendation**: Treat contract text, validator rules, diagnostic fixtures, and template/dogfood copies as one change unit. Require a failing fixture per diagnostic code, zero-error validation of default Playbooks in both locations, and reviewed reseeding whenever the upstream contract or default Playbooks change.

**To close**: W18 R6 implementation lands the contract, validator, and diagnostic catalog with per-code fixtures, and focused parity checks fail when contract text, validator behavior, or template/dogfood copies diverge.

**Resolution**: All five W18 R6 phases are implemented and the three statements of the contract are now coupled by machine checks that fail the suite when any one drifts. Contract text versus validator behavior: the contract's diagnostic table is machine-checked against the exported twenty-four-code catalog in both the upstream template and dogfood contract copies, the two copies are asserted byte-identical, and the Phase 5 parity walk of every contract section against the implemented layers found zero drift. Validator behavior versus fixtures: every catalog code has at least one failing fixture asserting exact code, severity, message, hint, and runnability, with completeness enforced at compile time and at runtime so a new code cannot land without a fixture. Template versus dogfood copies: the shipped-default sweeps enumerate playbook directories in both locations and assert zero errors, and the migrated default plus contract copies are byte-identical. Closed at W18 R6 P5 with the full CLI suite green (604 tests across 34 files), build and pack smoke green, and a manual UAT run of `playbook-catalog` and `playbook-validate` against the installed instance recorded in [the Phase 5 history record](../../.make-docs/archive/history/2026-07-01-w18-r6-p5-tests-fixtures-and-verification.md).

### R-019 Run-State Relocation Depends on an Unlanded Global Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [35-run-playbook-state-machine-and-portability.md](./35-run-playbook-state-machine-and-portability.md) relocates Playbook run state to the global store at `~/.make-docs/`, keyed by a stable project identifier plus a run identifier, with no in-repo copy and a test asserting nothing is written under `.make-docs/runs/` or any repository path. The Runtime and Global Store lineage has now landed as W18 R10: [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) owns the store at `~/.make-docs/` with its global config, global manifest, and SQLite database, the schema version and migration strategy, WAL concurrency and locking discipline, graceful recovery, and the manifest-minted stable project identifier that is never path-keyed, and its unified project-state model carries Playbook run-state and work-execution evidence as two facets of one schema. W18 R10 P1 has now landed the store bootstrap and database as `packages/cli/src/store/`: the `~/.make-docs/` bootstrap creates the global config, global manifest, and SQLite database on every installer apply, the database carries a recorded schema version with append-only transactional migrations, WAL concurrency with a documented locking discipline, explicit newer-schema refusal, and corrupt-database quarantine and recovery, and schema version 1 already includes the `playbook_runs` table keyed by project identifier plus run identifier with an opaque record payload, exposed through the module's public seam for W18 R7 run-state storage. W18 R10 P2 has now landed the manifest-minted stable project identity: `mintProjectId()` mints a random identifier exactly once, on the first apply that writes the project's `.make-docs/manifest.json`, records it as `projectId` (pre-identifier installs gain it on their next manifest-writing apply with a one-time migration notice, every re-apply preserves it verbatim, and lifecycle reads never mint), and `resolveProjectIdentity` in `packages/cli/src/store/project-identity.ts` is the read-only resolver seam — returning `resolved`, `unminted`, `no-manifest`, or `unreadable` and never minting or touching the database — that W18 R7 run-state storage and the W18 R11 work operations consume. W18 R10 P3 has now landed the unified project-state model and evidence migration: `packages/cli/src/store/project-state.ts` and `state-rows.ts` carry both facets on schema version 1 with one migration path, the run-state storage seam W18 R7 consumes is live — `createPlaybookRunRecord`, `readPlaybookRunRecord`, `transitionPlaybookRunRecord`, and `listPlaybookRunRecords`, keyed by project identifier plus run identifier with the record payload fully opaque so the runner lineage owns its shape and progression semantics — the `checkpoint` operation writes work-execution evidence to the store instead of `.make-docs/runs/<wave-slug>/state.json` with no repository-path fallback (an unresolvable identity or unavailable store fails the mutating operation explicitly), and the install-registry mirror upsert deferred from P2 is wired into the CLI apply flow immediately after the store bootstrap. W18 R10 P4 has now landed the lifecycle and privacy behavior seam-first, because the command tree that names `setup remove` and the tool-level `uninstall`/`update` is owned by W18 R11: `pruneProjectFromStore` and `removeGlobalStore` in `packages/cli/src/store/lifecycle.ts` are the seams those commands will surface — pruning deletes exactly one project's rows across all three tables in one transaction and accepts a pre-resolved identifier because uninstall must capture identity before the manifest is removed, while store removal unlinks only the fixed known store filenames, refuses a root carrying project `.make-docs/` markers, and is structurally incapable of deleting repository content — and today's repo-level `make-docs uninstall` prunes the target project's rows and always prints the store's disposition, so the store is never silently orphaned; R-LIFE-1's remove-or-prompt choice completes when the W18 R11 tool-level `uninstall` calls `removeGlobalStore`, with prompting deliberately deferred there as a recorded interpretation in the store README. Update migration and pre-v2 detection (R-LIFE-3) were verified at the existing `bootstrapGlobalStore` and `classifyCompatibilityState`/`guardCompatibilityDisposition` seams with no new code, [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md), [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md), and [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) backup, protection, and pruning behavior is byte-identical with the baseline suites unmodified, and the R-PRIV-1 local-only rule is documented in the store README Privacy section and structurally enforced by tests keeping store code and the CLI's one network-capable module mutually import-free. W18 R10 P5 has now landed the runtime-state guidance and verification, completing all five phases of the wave: the template `.make-docs/` routers (`packages/docs/template/.make-docs/AGENTS.md` and `CLAUDE.md`, dogfooded byte-identically) no longer name `.make-docs/runs/` as a runtime-state location — project `.make-docs/` retains `manifest.json`, `conflicts/`, and project config while run-state and work-execution evidence live in the machine-level global store — and the D11 verification suite `packages/cli/tests/store-verification.test.ts` plus extended packed-CLI validation in `scripts/smoke-pack.mjs` (sandboxed `MAKE_DOCS_HOME` for every packed-CLI invocation, store bootstrap with no repository-path state writes, template/dogfood router guidance parity, and an end-of-run assertion that no `.make-docs/runs/` exists under the target) prove the store contract end to end at both the module seams and the packaged surface. W18 R7 P1 has now landed that consumption, completing the close bar: `packages/cli/src/operations/playbook/run-state.ts` is the runner's storage seam — create, read, and transition one run record keyed by the manifest-minted project identifier plus the run identifier through the store primitives inside `withStoreDatabase` — the full R-STATE-1 record (`schemaVersion` 2) rides as one JSON document in the `playbook_runs` record column per the D9 serialization decision recorded in the module doc comment and the store README, project identity comes exclusively from `resolveProjectIdentity` with `unminted`, `no-manifest`, and `unreadable` failing the operation with actionable setup guidance rather than any path-keyed or in-repo fallback, and `playbookRunStatePath` plus every `.make-docs/runs/playbooks/**` write are deleted from the runner, with `run playbook start`, `invoke`, and `status` retargeted to the store. The R-TEST-5 no-repo-run-state assertion passes at both layers: the operation suite proves run creation, child-run linking, transitions, and invoke flows write nothing under the repository, and `scripts/smoke-pack.mjs` asserts the packed `run playbook start` keys the run by the fixture's minted project identifier and leaves no `.make-docs/runs/` under the fixture repository. | Closed at W18 R7 P1. Keep run-state writes on the `run-state.ts` seam over `playbook_runs`, never add a repository-path fallback or a path-keyed lookup, and keep the operation-suite no-repo-write assertions and the smoke-pack no-`.make-docs/runs/` assertion as the standing R-TEST-5 guards while the W18 R7 P2+ progression operations extend the same record. |

**Issue**: The W18 R7 progression engine is specified against a global store that does not exist yet, so implementation pressure could either write run state back into the repository as an interim location, invent a provisional store schema or project-identifier scheme that later conflicts with the Runtime and Global Store design, or stall the engine entirely on store delivery.

**Why it matters**: An interim in-repo location would recreate the exact per-repo operational-noise pattern PRD 35 supersedes, a provisional identifier scheme would orphan run state for clones, moves, and worktrees once the real scheme lands, and either would leak into PRD 30 plugin delegation and W18 R1 runner implementation.

**Recommendation**: Treat the global store, its concurrency model, and the stable project identifier as blocking prerequisites for R-STORE-1 and R-STORE-2 implementation; keep the engine's operation semantics, mode execution, resume, and guardrail work separable so it can land against a storage seam, and never ship a repository-path fallback for run state.

**To close**: The Runtime and Global Store design lands and its implementation provides the store, locking, and identifier scheme; W18 R7 storage work builds on it and the R-TEST-5 no-repo-run-state assertion passes.

**Resolution**: The store prerequisite landed as W18 R10 (all five phases) and the W18 R7 consumption landed at W18 R7 P1 without ever shipping an interim repository location, a provisional store schema, or a provisional identifier scheme — the three failure modes this item named. Run state is created, read, and transitioned only through the runner's storage seam at `packages/cli/src/operations/playbook/run-state.ts` over the W18 R10 `playbook_runs` primitives, keyed by the manifest-minted project identifier plus a run identifier; an unresolvable identity fails the operation explicitly with setup guidance instead of falling back to a path key or a repository write; and the record's shape stays runner-owned as one JSON document versioned by its own `schemaVersion`, so store schema, locking, and recovery remain consumed from the Runtime and Global Store lineage per R-STORE-3. The R-TEST-5 assertion passes in the run-state coverage of `packages/cli/tests/playbook-operations.test.ts` — run creation, child-run linking, transitions, and invoke flows are proven to write nothing under the repository — and in the packed-CLI smoke, which mints a fixture project identity and asserts no `.make-docs/runs/` exists after `run playbook start`. Closed at W18 R7 P1 with the full CLI suite green (727 tests across 44 files), build and pack smoke green, recorded in [the Phase 1 history record](../../.make-docs/archive/history/2026-07-03-w18-r7-p1-run-state-record-and-global-store-storage.md).

### R-020 W18 R3 Adversarial-Review Surface Exposure Predates the New Playbook, CLI, and State Architecture

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted W19 R1 boundary resolves the split outcome: PRD 14 and O-001 retain the surface-neutral adversarial-review contract, while O-002 is superseded because Make Docs no longer owns Playbook or Protocol execution, packaging, plugin, adapter, or conformance exposure. Historical W18 R3 P3-P4 files remain non-executable provenance. | None. Any future reusable exposure must receive new design authority over current system resources and typed operations and may not assume retired Playbook or untraced agentic surfaces. |

**Issue**: The historical W18 R3 exposure route targets product surfaces that current Make Docs authority no longer owns.

**Why it matters**: Treating those files as deferred executable work would conflict with the accepted product boundary and could recreate removed Playbook, plugin, or package commitments.

**Recommendation**: Retain O-001 and PRD 14 for the surface-neutral outcome, keep O-002 superseded, and leave W18 R3 P3-P4 as provenance.

**To close**: Closed when the surface-neutral outcome and the superseded Playbook-specific outcome are separately represented without executable historical work.

**Resolution**: W19 R1 preserved PRD 14 and O-001, superseded O-002, and removed the obsolete Playbook-first exposure path from current product authority.

**Prior discussion and resolutions (retained)**

- Prior status: `Deferred`.
- Prior decision: W18 R3 remains unimplemented and is split by outcome. The surface-neutral adversarial-review contract is owned by [14-lifecycle-workflow-and-coverage-passes.md](./14-lifecycle-workflow-and-coverage-passes.md); the reusable Playbook, execution, packaging, state, CLI, and conformance foundations are now current authority in PRDs 20, 30, 34-36, 38-39, and 43-44. The remaining P3-P4 exposure outcome is deferred because its historical work files target superseded surfaces and no rewritten executable backlog has been owner-approved. Related forward risks: R-016, R-017, R-018, R-019.
- Prior follow-up: When the owner authorizes this outcome, rewrite and approve W18 R3 P3-P4 against current PRDs 14, 20, 30, 34-36, 38-39, and 43-44; expose adversarial review as a Playbook through the current run, package, and conformance path; and classify any user-observable slice under PRD 46.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: W18 R3 P3 "optional surface exposure" and its instruction to delegate deterministic behavior to accepted CLI or shared-core operations predated the CLI reorganization into `setup`, `run`, `mcp`, `update`, and `uninstall`, the operation registry and shared core, the deterministic run-playbook state machine, the packaging and adapter model, and the pruning of the wave, phase, and closeout operations. Those replacements are now current product authority, but the historical P3 and P4 work files still target the superseded command shapes, operation names, and runtime.

**Why it matters**: Building the surface half now would couple new work to superseded surfaces and create immediate rework, while the contract half (P2) is stable and the adversarial-review concept is not deprecated, so its value should not be discarded by retiring the whole backlog.

**Recommendation**: Retain the unmet W18 R3 P3-P4 outcome without treating its historical work files as executable. On owner authorization, rewrite them in place for the current PRD-owned architecture and use a Playbook-first surface that dogfoods the run, package, install, and conformance pipeline.

**To close**: Adversarial review is exposed through the new architecture, as a Playbook and optionally a packaged distributable, with P3 rewritten accordingly and P4 validation updated, or W18 R3 is explicitly retired with its contract intent absorbed elsewhere.

### R-021 Adapter Contracts Can Regress to Assumed Paths and Outrun Direct Proof

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Packaging-specific adapters and generated-output support are retired under [PRD 36](./36-playbook-packaging-compiler-and-harness-adapters.md). Their old verification tasks and the negative Codex recognition probe remain historical evidence. The current risk is that static harness routing, Skill exposure, or CLI/MCP claims exceed the direct installed-product evidence required by [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md) and [PRD 50](./50-proportionate-testing-and-human-centered-validation.md). | P8 excludes the retired packaging claims from current coverage. Keep current adapter and test review with PRDs 28 and 50. Do not require a new plugin probe or dynamic support registry to close P8. |

**Issue**: An assumed harness path or an internal test can still be mistaken for proof of current harness support.

**Why it matters**: Retiring a failed or unproven packaging surface does not prove that another surface works.

**Recommendation**: Limit current wording to the exact supported surface and reviewed evidence. Preserve the old negative probe and provisional records without promoting them or applying them to current Skills.

**To close**: The retired packaging claims are excluded from current coverage. Any remaining current claim has direct installed-product evidence under PRDs 10, 16, 28, and 50. The former generated-plugin recognition run is no longer a close condition.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | [36-playbook-packaging-compiler-and-harness-adapters.md](./36-playbook-packaging-compiler-and-harness-adapters.md) requires every adapter's paths, manifest shapes, and registration steps to be verified against the real harness, with each adapter declaration carrying a verification reference and status; an unverified adapter may produce only export-only or provisional output and never a support claim. The verified shapes are fixed: Codex plugins are `.codex-plugin/plugin.json` folders registered through a marketplace entry with skills bundles on `.agents/skills/{id}/SKILL.md`, Claude Code lowers to `.claude/plugins/{id}/plugin.json` and `.claude/skills/{id}/SKILL.md`, and Pi's richest container is an extension without hooks. Real-harness recognition, installation, and invocation evidence is owned by the conformance lineage, now active as W18 R9 through [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md): support tuples live in a queryable registry under repo-root `conformance/` (relocated from `docs/assets/conformance/` on 2026-07-06 per D-022 and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md)) with `provisional`, `implementation-validated`, and `conformance-validated` statuses derived from run verdicts, a tuple may reach `conformance-validated` only through the install-discover-invoke-uninstall evidence bar, verdicts of `inconsistent`, `unsupported`, or `blocked` never advance a tuple, and a meta-verification check asserts no tuple is marked `conformance-validated` without a qualifying recorded run. W18 R8 P1 has now made the verification rule structural: every harness capability descriptor carries a `verification` block — status, reference, and provisional notes — in the type system, all first-party descriptors are `provisional` with notes naming exactly what the W18 R8 P3 real-harness pass must confirm (the Codex placement roots deliberately kept at the W18 R5 shapes even though the verified `.codex-plugin/plugin.json` manifest and marketplace registration filenames are already declared on the container, the Pi paths fully inferred, the Claude Code git events deliberately unmapped), the Pi adapter is deliberately absent until its contract is verified, and the descriptor registration model types `autoRegister` as `false` so a user's marketplace can never be auto-mutated. W18 R8 P2 has now made the compiler emit the declared shapes for real: generated Codex plugin output contains `.codex-plugin/plugin.json` plus a marketplace registration file and the Codex skills-bundle output uses `.agents/skills/{id}/SKILL.md`, asserted by the R-TEST-1/R-TEST-2 shape tests in `packages/cli/tests/playbook-packaging-compiler.test.ts`, whose header states they are shape assertions only and never harness-recognition evidence (R-TEST-5); registration files are generated into the distributable and never registered anywhere (R-MKT-1), and every support status remains provisional pending the P3 real-harness verification pass and the W18 R9 evidence bar. W18 R8 P3 has now landed the verification gate end to end and corrected the Codex contract: `deriveAdapterDeclarationCore` copies the descriptor's verification block — status, reference, provisional notes, and `contractDigest` — onto every adapter declaration and `validateHarnessAdapterDeclaration` rejects a declaration without it (R-ADAPT-1); support-status gating is dual-enforced, with the planner's `capSupportStatusForVerification` capping `validated` to `provisional` unless the harness contract is `verified` (the gate input recorded in the plan's `deterministicDerivations.adapterVerification`) and the compiler independently failing closed before any write with a `missing-support-evidence` stop when a plan claims validated support against an unverified adapter, while the compiled `.make-docs/conformance.json` embeds the applied `adapterVerification` gate (status, reference, digest); and re-verification is structural rather than procedural — `computeHarnessContractDigest` fingerprints the declared contract surface (container placements, manifest filenames, skill templates, registration files and model, hosted primitives, hook points, exposure modes), a `verified` descriptor records the digest as a source literal, and descriptor validation recomputes it on every load so any declaration drift fails closed demanding re-verification, which is exactly the plausible-path-edit regression this item names, while provisional contracts carry a `null` digest but must state what remains unverified. The Codex descriptor is now `verified` — citing the design's D6/R-ADAPT-2 statement and the playbook-architecture artifact Section 8, digest `sha256:2033146ce7fa5b71`, with MCP-server hosting inside the plugin container flagged as residual inference — and the assumed `.agents/plugins/{packageId}` placement root is gone: plugin folders install at the Make Docs-chosen D9 roots `.codex/plugins/{packageId}` (project), `~/.codex/plugins/{packageId}` (global), and `.make-docs/exports/playbook-packages/{packageId}` (export-only) that the generated `.agents/plugins/marketplace.json` entry references, with `.agents/plugins/` holding only the marketplace file. The Claude Code adapter landed with its lowering pinned per R-ADAPT-3 (plugin `.claude/plugins/{id}/plugin.json`, skill `.claude/skills/{id}/SKILL.md`, portable `.agents/skills/{id}/SKILL.md`, session events on Claude Code hook points) and the Pi adapter landed per R-ADAPT-4 (extension container at `.pi/extensions/{id}`, no hook artifact ever, event-bound steps degrading to documented skill instructions or failing closed) — Pi as a descriptor-derived declaration with zero planner or resolver changes, proving the R-KEEP-1 additive recipe — and both stay `provisional` pending review against the real contracts, with every support status tuple-bound and provisional pending W18 R9 (R-PROV-3, R-TEST-5). All four R-ADAPT-5 fail-closed paths (unknown harness, unsupported output kind, unsupported surface, un-honorable scope) are audited to stop before any write — the audit fixed a real writer crash on unsupported empty-path resolutions — and exercised through the new `fixture-limited` adapter in `packages/cli/tests/playbook-packaging-adapters.test.ts`, whose assertions are shape and gating only, at 828/828 tests. W18 R8 P4 has now added the second, orthogonal gate the evidence-outrunning half of this item requires: `packages/cli/src/operations/playbook-packaging/support-binding.ts` binds every support claim to the exact seven-dimension R-PROV-3 tuple — scenario, harness, surface, scope, output kind, model or provider, and runtime — recorded on `PackagePlanSupport.tuple` and embedded in the compiled `conformance.json` as `tupleBinding` with its explicit `unboundDimensions`; the evidence-owned dimensions (scenario, model or provider, runtime) stay `null` until W18 R9 evidence binds them and an `auto` surface also counts as unbound, and `capSupportStatusForTupleBinding` in the planner plus an independent compiler fail-closed gate hold any `validated` claim at `provisional` while a dimension is unbound — deliberately correcting the P3 planner behavior that had raised verified-Codex claims to `validated` on mere evidence refs, so evidence refs alone never validate a claim and a fully bound tuple recorded in the W18 R9 registry is the only promotion path, at 844/844 tests. W18 R8 P5 has now completed the wave-side half of this item's close bar: the R-TEST-1 through R-TEST-4 suites pass at 850/850 with the D10 coverage matrix in `packages/cli/tests/playbook-packaging-verification.test.ts` mapping every phase task to its owning test, the never-cite-unit-tests-as-recognition-evidence rule (R-TEST-5) is suite-enforced — an enforcing test reads every `playbook-packaging*.test.ts` header and fails unless it states the evidence boundary, names recognition evidence, and references the W18 R9 conformance owner, so the boundary cannot be dropped silently — and the t9 audit iterates every first-party adapter and descriptor proving verification statuses stay within `provisional`/`verified`, every planner-built support claim stays `provisional` with its exact tuple recorded and the evidence-owned dimensions unbound, and `validated` requires both a verified contract and a fully bound tuple. The single remaining close input is the W18 R9 real-harness recognition scenarios recorded in the tuple registry for the claimed tuples. First real-harness evidence now exists and is negative: a hand-run probe against Codex v0.142.4 (2026-07-03, W18 R7/R8 UAT follow-on) found the generated plugin at `.codex/plugins/{packageId}` neither listed under Codex's workspace plugins nor discovered through Codex's Add Marketplace flow when pointed at several local-root sources under the packaged project, including the project root — with no discovered-but-broken intermediate state — so the `verified` Codex shapes, whose verification reference is the design document rather than a live harness, must be re-examined against the real Codex contract as the opening W18 R9 scenario input rather than assumed correct. W18 R9 P1 has now landed the tuple registry that makes the evidence-outrunning half of this item structural: `conformance/tuple-registry.json`, loaded fail-closed by `packages/cli/src/conformance/registry.ts`, is the single queryable home of support status per [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) R-REG-1 — statuses are stored AND rederived from each entry's recorded evidence on every load, so no tuple can read `conformance-validated` without a qualifying recorded run meeting the install-discover-invoke-uninstall bar (the Phase 3 R-TEST-1 assertion is true structurally from day one), and the file redundantly embeds the status meanings and verdict-derivation rules as data byte-compared against the code's constants, so file and code cannot quietly diverge. The eight-field conformance tuple in `packages/cli/src/conformance/tuple.ts` consumes the W18 R8 P4 claim tuple unchanged, adding only `generatedOutputKind` (produced versus requested), with a parity test pinning the dimension relationship and an unresolved `auto` surface refused as a claim broader than evidence (R-TUPLE-1). The seed is the exact twenty first-party descriptor-placement tuples, parity-tested against the descriptors: zero `conformance-validated`, five `implementation-validated` citing write-path internal tests with never-recognition-evidence boundary notes, fifteen `provisional` with gap-naming notes — and the negative Codex v0.142.4 probe this item records is carried on the `codex-plugin-native-project` tuple as a `real-harness-probe` evidence ref, a new evidence kind for out-of-protocol observations that never moves a status in either direction, with a governance note that the tuple must never be worded as recognized. The close bar's remaining input is unchanged: recorded W18 R9 real-harness scenarios for the claimed tuples. W18 R9 P2 has now committed the resolution plan for the negative probe as a reviewed scenario spec: `conformance/scenarios/codex-plugin-marketplace-install.json` carries a `characterization` preamble ordered `before-bar-assertions` — pin the Codex version, hand-author a minimal plugin from the Codex docs independent of Make Docs, vary marketplace source shapes until Codex accepts one, record that ground truth, then diff the generated shapes against it — with divergences treated as compiler or descriptor defects to fix, never as relaxations of the evidence bar, so a bar failure distinguishes wrong generated shapes from a harness capability gap. The spec's `resolvesProbe` block names this register item, the `codex-plugin-native-project` tuple carries a note pointing at the plan, and the linkage rides the registry's new `plannedScenarios` field, which is forward-looking only and never binds the tuple's `scenario` dimension or affects status derivation. The scenario is precondition-guarded (`external-provider-run`; Codex CLI and auth probed locally, network and model routing by explicit operator attestation) and resolves to an honest `blocked` record when unmet. The close bar is unchanged: the recorded qualifying run against the real harness. W18 R9 P3 has now made two of this item's standing rails enforcing checks rather than structural claims: `listConformanceValidatedRunQualificationErrors` in `packages/cli/src/conformance/meta-verification.ts` (R-TEST-1) fails the standard suite when any tuple reads `conformance-validated` without a qualifying recorded run — with receipts, since every recorded run's `recordRef` must resolve to a committed result record that validates against the lab result contract and projects back byte-equal to the stored run, so a registry run can never drift from or outlive its evidence — and the never-cite-internal-tests rule this item's follow-up names is now layer-enforced: every packaging and conformance suite declares its test layer via a machine-checked `Test layer:` header marker, no repository `*.test.ts` may claim the conformance layer, and `listCrossLayerCitationErrors` requires every internal-test evidence ref on the registry to cite an existing suite declaring exactly one repository layer ([20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) R-LAYER-1..2). The close bar's remaining input is unchanged: recorded W18 R9 real-harness scenarios for the claimed tuples. W18 R9 P4 has now closed the wave by binding public support WORDING to the registry ([20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) R-GOV-1..2): `packages/cli/src/conformance/governance.ts` derives permitted claim wording from a registry entry — below `conformance-validated` the derived wording distinguishes a Make Docs generated output from a harness-recognized plugin, and even a conformance-validated tuple yields no public wording until its qualifying run's committed result record is maintainer-reviewed (one reviewed run for nominal wording, repeated reviewed runs with a reviewed `stronger-claim-candidate` record for stronger commendation, preserving the lab's R-GOV-2 thresholds) — and a third, maintainer-side support-status cap (`capSupportStatusForConformanceRegistry`) composes with the W18 R8 verification and tuple-binding caps to hold every `validated` claim at `provisional` unless the exact registry tuple is `conformance-validated`, with `listPackagingSupportRegistryAgreementErrors` proving every first-party descriptor placement claim has exactly one registry tuple as its promotion path and every registry tuple anchors back to a placement, so no parallel or prose-only support surface exists (R-REG-1). The four declared claim surfaces (the conformance README, the user packaging guide, the developer packaging guide, and the developer conformance-lab guide) each carry the R-GOV-1 core phrase, a reference to the registry home, and a machine-checked `support-claim-state` marker bound to the registry's actual conformance-validated count (0/20 today), so when a tuple advances, the enforcing governance suite (`packages/cli/tests/conformance-governance.test.ts`) fails until each surface's wording is reviewed and re-marked in the same change — claim wording advances mechanically with the exact tuple, never ahead of it and never silently behind it. With Phases 1 through 4 landed the wave's machinery is complete; this item's close bar is unchanged and remains open on its single operational input: the recorded first-pass runs against a real Codex install, starting with the committed characterization preamble that resolves this item's negative recognition probe. The 2026-07-06 [W18 R13 conformance execution redesign](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md) (tracked as R-028; drift recorded as D-023/D-024/D-025) supersedes the committed spec FORMS this history names — the codex-* harness-named specs and the human-runbook projection, which D-023 confirms were never executable as written — but changes neither the evidence bar nor this item's close bar; and the characterization preamble's intent carries forward intact as the redesign's first-run discovery kit, whose instrument-recorded ground truth (pin the Codex version, hand-author a minimal plugin independent of Make Docs, vary marketplace source shapes until one is accepted, record it, then diff the generated shapes against it) feeds descriptor corrections with divergences treated as compiler or descriptor defects and never as bar relaxations, so the resolution plan for this item's negative recognition probe is preserved in the new execution form. Advanced 2026-07-06 at W18 R13 P2: the discovery kit is generated machinery rather than committed intent — kit generation for the plugin definition's Codex binding renders the discovery prompt and a dedicated discovery instrument into every generated Codex plugin kit, reproducing the committed characterization steps (pin the harness version, hand-author a minimal plugin independent of Make Docs, vary marketplace source shapes until one is accepted, capture the accepted shape, diff the generated shapes against it) with the `resolvesProbe` linkage to this item carried verbatim into the session manifest and pinned by tests, and findings still route to descriptor corrections — re-triggering contract-digest re-verification — never bar relaxations. The Codex capability descriptor additionally gained the verification-marked lab interrogation block the kit renders from, honest to this item's evidence: the version-pin command is `verified` citing this item's 2026-07-03 probe, the interactive launch stays `provisional`, and `knownGaps` names the unverified plugin-listing and invocation-logging surfaces. Advanced 2026-07-06 at W18 R13 P3-P4: the execution redesign has fully landed, and the discover honesty rule keeps this item's negative recognition probe honest in code — a directory listing or manifest read of a path Make Docs itself wrote re-observes placement, never harness recognition, so Codex (whose `knownGaps` records no verified machine-readable plugin-listing command) ingests `discover: false` and the tuple cannot advance on placement alone; harness recognition stays exactly as unproven as this item's 2026-07-03 probe found it. The lab is operable in three modes (`conformance/operator-modes.md`) and the operator handoff is documented in the W18 R13 P4 history record. The close bar is unchanged and the item stays open until the maintainer actually operates the recorded Codex sessions, opening with the discovery-kit session that resolves this item's negative Codex v0.142.4 probe. | Sequence public support wording for any generated-output tuple after the W18 R9 first-pass scenarios produce recorded evidence; until then every W18 R8 adapter support status stays provisional in the tuple registry and unit or integration tests are never cited as harness-recognition evidence per PRD 36 R-TEST-5 and [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) R-LAYER-2; whenever a declared adapter contract changes, update the verification reference and recorded contract digest in the same review, since descriptor validation fails the load closed on drift; and once the W18 R13 execution redesign lands, the first-pass evidence is produced through its generated target kits and lab sessions, opening with the discovery kit that carries this item's characterization plan. |

**Issue**: The triggering W18 R5 failure came from an assumed path template, and the same regression can recur: a new or edited adapter can declare plausible-looking paths or manifest shapes without re-verification, harness vendors can change their plugin contracts after verification, and passing unit tests can be misread as proof that a harness recognizes the generated output.

**Why it matters**: An unverified or stale adapter contract silently produces distributables no harness recognizes — the exact defect W18 R8 corrects — and a support claim made ahead of conformance evidence would overstate harness support to users while the conformance design that owns the evidence bar has not landed.

**Recommendation**: Treat the verification reference and status on every adapter declaration as mandatory review material, keep the fixture adapter's fail-closed scenarios in the required test suite, keep support statuses provisional and tuple-bound until conformance scenarios exist, and re-verify an adapter's contract whenever its declared paths, manifest shapes, or registration steps change.

**To close**: W18 R8 implementation lands verified Codex, Claude Code, and Pi adapters with verification references, the R-TEST-1 through R-TEST-4 suites pass, and the W18 R9 conformance requirements in [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) are implemented with real-harness recognition scenarios recorded in the tuple registry for the claimed tuples.

</details>

### R-022 Installed-Harness Proof Depends on Real Harness Availability

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The owner-approved P8 scope retired all four legacy packaging scenarios. W19 R6 replaced them with static product-owned adapters and direct installed-product checks. Tested methods passed. A method without safe direct proof stays blocked. | Keep using direct installed-product proof. Do not replace missing proof with internal tests, dynamic scenario data, or a broad access rule. |

**Issue**: A current direct installed-product check can lack a usable harness or other required input. The old packaging suite cannot prove current installed-product, Skill, CLI, or MCP behavior.

**Why it matters**: Missing evidence must not appear as a pass. Historical packaging results must not become current support claims.

**Recommendation**: Keep unmet current preconditions visible as blocked. Preserve historical packaging results in Git history. Do not substitute internal tests for required installed-harness evidence.

**To close**: The four retired scenarios no longer count as current coverage. Remaining current claims pass direct package, release, adapter, and installed-product checks or state their limits. No new dynamic harness session or replacement scenario is added to P8 by this item.

**Source**: [W19 R1 P8 approved retirement scope](../work/2026-08-14-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/08-traced-playbook-protocol-retirement.md). Current disposition recorded 2026-09-05.

<details>
<summary>Historical record before the v2 disposition (non-normative)</summary>

The following record preserves the prior claims, findings, and close conditions. It does not assign current work or support.

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) requires the first conformance pass to prove real user outcomes against the current product harnesses, Codex first: a generated skills bundle is discovered and invocable, a generated plugin installs through a marketplace and works in a new thread, generated dependency checks behave correctly in both directions, and uninstall and backup remove managed outputs cleanly. Scenarios that cannot run for a missing precondition report `blocked` rather than inventing evidence, Pi and additional harnesses are future scenarios whose absence must be reported rather than implied as covered, and a meta-verification check asserts the required scenarios exist and are runnable. W18 R9 P1 has now landed the structural home those honesty rules bind to, ahead of the scenarios themselves: the tuple registry (`conformance/tuple-registry.json` — repo-root `conformance/`, relocated from `docs/assets/conformance/` on 2026-07-06 per D-022 and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) — with the fail-closed loader in `packages/cli/src/conformance/registry.ts`) encodes the R-REG-3 derivation rules as loader-enforced data — `blocked`, `inconsistent`, and `unsupported` never advance a tuple, a `pass-with-caveats` advances only with surfaced caveats and only when all four evidence-bar stages are asserted, and a non-qualifying run stays recorded as honest history without advancing or demoting — and a stored status the recorded evidence does not support fails the registry load, so an unavailable scenario structurally cannot look covered in the registry, while internal tests support at most `implementation-validated` (the R-LAYER-2 internal-tests-are-not-evidence rule as code, with the new `real-harness-probe` evidence kind carrying out-of-protocol observations that move nothing). The R-SCEN-1 scenario specs, the harness environments, any faithful-simulation mechanics, and the R-TEST-2 runnability check remain Phase 2 and Phase 3 work — this item's close bar is unchanged. W18 R9 P2 has now landed the scenario half of that remaining work, and the blocked-evidence honesty this item demands is machinery rather than discipline: all four R-SCEN-1 scenario specs exist under `conformance/scenarios/` (skills-bundle discovery and invocation, plugin marketplace install with the R-021 characterization preamble, dependency checks in both directions with expectations bound to the v2 probe-based checks, and uninstall/backup cleanliness owning PRD 36 R-PROV-2), each declaring `external-provider-run`, a disposable-fixture workspace policy, and preconditions whose embedded rule is `onUnmet: blocked` — Codex CLI availability and authentication probed by cheap local commands, network and model routing by explicit operator attestation because they cannot be probed without spending them, so an unattended run resolves `blocked` by default — with `probePackagingScenarioPreconditions` and `blockedPackagingResultRecord` in `packages/cli/src/conformance/scenario.ts` turning an unmet report into a valid `blocked` result record (`supportClaimUse: none`, all-false evidence bar) that never advances a tuple. The scenario-narrowing substitution this item warns about is structurally refused: a spec must assert all four bar stages to be bar-eligible, and the recording seam `recordConformanceRunOnRegistryEntry` refuses a run claiming a stage its scenario does not assert, a harness or tuple mismatch, and a simulation posture disagreeing with the spec's declared mode — all four first-pass specs declare `real-harness`, no faithful simulation of Codex exists, and none is claimed. `REQUIRED_FIRST_PASS_SCENARIOS` pre-figures the Phase 3 R-TEST-2 runnability check, the spec-to-registry linkage is bidirectional through the new `plannedScenarios` field (forward-looking only, never evidence), and the six Pi tuples carry explicit scenario-absence notes with deliberately empty `plannedScenarios` per R-SCEN-2. The scenarios are runnable where preconditions hold and honestly `blocked` where they do not; none has run, so the close bar — recorded first-pass runs against Codex meeting the install-discover-invoke-uninstall bar with the R-TEST-2 check passing — remains open. W18 R9 P3 has now landed the R-TEST-2 check the close bar names: `listRequiredFirstPassScenarioErrors` in `packages/cli/src/conformance/meta-verification.ts` runs ENFORCING in the standard suite (`packages/cli/tests/conformance-meta-verification.test.ts`) and fails the build unless every required first-pass scenario is authored, bar-eligible with all four stages asserted, bidirectionally linked to the registry tuples it targets, backed by fixture Playbooks that exist on disk, and carrying a probeable `harness-cli` precondition so an unavailable harness resolves to an honest `blocked` rather than silently passing — with the dynamic leg exercised through the Phase 2 seams: a failing probe executor resolves the scenarios not-runnable and yields a valid `blocked` record that advances nothing, while a succeeding executor still leaves the network and model-routing operator attestations unmet, so even a machine with a working Codex CLI stays honestly `blocked` until an operator attests at run time. The internal-tests-never-substitute half this item warns about is machine-enforced as well: the three named test layers are declared where the tests live via checked `Test layer:` header markers, no repository `*.test.ts` may claim the conformance layer, and `listCrossLayerCitationErrors` polices every internal-test evidence ref on the registry back to a suite declaring exactly one repository layer ([20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) R-LAYER-1..2). The close bar is unchanged and remains open: the recorded first-pass runs against a real Codex install, with the now-landed R-TEST-2 check passing over them. W18 R9 P4 has now landed the wave's last structural rail against the substitutions this item warns about: support-claim governance ([20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) R-GOV-1..2) in `packages/cli/src/conformance/governance.ts` derives public wording from the registry — zero tuples are conformance-validated, so every derived claim distinguishes a Make Docs generated output from a harness-recognized plugin — requires maintainer-reviewed committed result records (read through the R-TEST-1 receipts discipline, failing closed to no public claim on a missing, invalid, or unreviewed record) before any public wording, holds every packaging support status at `provisional` through the registry-ceiling cap until its exact tuple advances, and binds the four declared claim surfaces to the registry's actual state through machine-checked `support-claim-state` markers with a vocabulary sweep over the reader-facing roots, so an unavailable or blocked scenario can no longer look covered in public prose any more than it can in the registry, and caveats from any future `pass-with-caveats` run must ride the claim wording itself (enforced by the claim-use gates over committed result records). With Phases 1 through 4 landed the wave is complete as machinery; the remaining input is operational — maintainer-operated first-pass runs against a real Codex install with attested network and model routing, recorded through `recordConformanceRunOnRegistryEntry` — and this item stays open until those recorded runs exist. The 2026-07-06 [W18 R13 conformance execution redesign](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md) (R-028; drift D-023/D-024/D-025) now supersedes the four committed codex-* spec forms and the human-runbook execution mode this history records: definitions reorganize harness-agnostic by domain with per-target execution kits generated from the capability descriptors, execution becomes agent-driven self-assessment under the rule "the agent drives, the instruments measure," and the scenario ids and paths change with `REQUIRED_FIRST_PASS_SCENARIOS`, the R-TEST-2 check, and the registry's `plannedScenarios` reconciled in the same change. Nothing about this item's honesty machinery moves: preconditions still resolve to honest `blocked` when unmet, instrument-recorded evidence replaces operator transcription while the bar stages, verdict derivation, and recording seam stay untouched, and D-023 records the reason the supersession is warranted — the committed spec forms were never executable as written, and the redesign's executable-by-construction bar exists precisely to prevent a recurrence. Advanced 2026-07-06 at W18 R13 P3-P4: the redesigned forms have fully landed — domain definitions, per-target kits, deterministic instruments, fail-closed ingestion, and the three operator modes — with the executability bar enforcing in the standard suite; this item's honesty machinery is unmoved, preconditions still resolve to an honest `blocked` when unmet, and instrument outputs (never operator claims) are the only evidence. The close bar is unchanged: recorded first-pass runs against a real Codex install, now produced through the generated target kits and lab sessions per the W18 R13 P4 operator handoff. | Keep the R-SCEN-1 scenarios, harness environments, and any faithful-simulation mechanics reviewed together so `blocked` verdicts stay honest and no unavailable scenario is silently marked as passing or covered; when the first-pass runs are operated, record results through `recordConformanceRunOnRegistryEntry` only, so every advance is a qualifying recorded run and every non-qualifying run stays honest history; and read this item's close bar onto the W18 R13 forms once they land — the recorded first-pass evidence binds to the domain-organized scenario ids through the same unchanged bar and seam. |

**Issue**: The required first-pass scenarios need a real or faithfully simulated harness, working credentials or environments, and marketplace plumbing; schedule pressure could substitute passing internal tests for the evidence bar, quietly narrow a scenario until it no longer proves the user outcome, or leave an unavailable scenario looking covered instead of `blocked`.

**Why it matters**: Any of those substitutions recreates the files-written-equals-works failure at the evidence layer itself — the tuple registry would then certify support that no harness has demonstrated, which is the exact defect the W18 R9 design exists to prevent.

**Recommendation**: Treat harness availability as a scenario precondition that resolves to `blocked` when unmet, document any faithful-simulation mechanics as an implementer choice per D8 with review, keep R-BAR-2 and R-LAYER-2 absolute so internal tests never advance a tuple, and keep the R-TEST-2 runnability check in the required suite.

**To close**: The first pass runs against Codex with recorded runs meeting the install-discover-invoke-uninstall bar for the R-SCEN-1 scenarios, unavailable harness scenarios show `blocked` in the tuple registry, and the R-TEST-2 check passes.

</details>

### R-023 The Global Store Could Drift Into a Second Source of Truth or Lose Evidence in the Checkpoint Migration

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) fixes the guards: the install and directory registry is a mirror and index whose canonical source remains each project's `.make-docs/manifest.json` and must not become a second source of truth (R-MIR-1), run-state and work-execution evidence are relocated and canonical in the store with no in-repo copy (R-MIR-2), the two project-state facets share one model rather than becoming parallel stores (R-PS-2), and the per-repo checkpoint JSON is not ported verbatim — its genuine-state fields (validation-passed, review-passed or waived, closeout-approved) become work-execution evidence keyed to the canonical work-item identity while its re-derivable fields are dropped per [../assets/artifacts/migrated-operations-inventory.md](../assets/project/migrated-operations-inventory.md). W18 R10 P1's schema version 1 encodes the guards structurally: the `projects` table is mirror-only, keyed by the manifest-minted `project_id` with `root_path` as secondary lookup metadata never used as the key, and the `playbook_runs` and `work_evidence` facets share one database, one keying discipline, and one append-only migration path with a single recorded schema version; W18 R10 P2 has now made identity resolution structurally path-free: `resolveProjectIdentity` reads only the manifest-minted `projectId` — a random identifier never derived from path, git remote, or environment, so clone/move/worktree stability holds by construction — and no store table or query resolves project identity from a directory path, with `root_path` stored solely as secondary lookup metadata; W18 R10 P3 has now closed the three items that were open for it: `readAuthoritativeInstallRecord` always resolves a project's install record from its `.make-docs/manifest.json` and never from the mirror row, `rebuildProjectRegistry` drops all mirror rows and re-mirrors from project manifests in one transaction without touching the relocated-canonical facets — demonstrating rebuild-from-manifests, with the mirror-versus-relocated role of every table encoded in `PROJECT_STATE_TABLE_ROLES` — and the checkpoint-to-evidence field mapping was reviewed against the inventory's keep/remove disposition and recorded as a table in [the store module README](../../packages/cli/src/store/README.md): validation, review, closeout, commit, push, notes, and the wave-level commit policy are kept as evidence kinds, while phase status, resolver outputs, and file-format bookkeeping are dropped as re-derivable. Migration is lazy and loss-averse by rule: the mutating `checkpoint` operation migrates a legacy `.make-docs/runs/<wave-slug>/state.json` by writing evidence rows only for kinds the store does not already hold — legacy data never overwrites recorded store evidence — then deletes the file so relocated-canonical state keeps no in-repo copy, while read-only operations consult unmigrated files read-only and never write or delete them. W18 R10 P4 has now landed the lifecycle assertions that were open for it (R-TEST-4): `packages/cli/tests/store-lifecycle.test.ts` proves pruning against a store holding rows for multiple projects — `pruneProjectFromStore` deletes exactly the target project's rows from all three tables in one transaction while every other project's rows survive — and proves uninstall with store handling active is non-destructive to repository content, with root `.backup/**` and `.make-docs/backup/**` both surviving and the pre-existing uninstall, backup, and audit suites unmodified as the [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md), [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md), and [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) byte-identity baseline; `removeGlobalStore` is additionally structurally incapable of deleting repository content because it unlinks only fixed known store filenames and refuses roots carrying project `.make-docs/` markers. Every literal to-close assertion passed at P4 — R-TEST-1 through R-TEST-4, the demonstrated rebuild-from-manifests, and the reviewed checkpoint-to-evidence mapping — and the P5 verification pass the P4 close bar required has now re-proven the guards end to end: the D11 suite `packages/cli/tests/store-verification.test.ts` proves R-TEST-1 by repo-snapshot equality (checkpoint evidence and Playbook run records written through the real seams leave the repository byte-for-byte untouched), R-TEST-2 move/clone survival with the stored `root_path` proven secondary to the manifest-minted identity, R-TEST-3 missing-and-corrupt-database degradation reported as recoverable operational-state loss with the repository staying readable, and R-TEST-4 multi-project prune scoping with `removeGlobalStore` leaving repositories byte-identical; the extended `scripts/smoke-pack.mjs` re-proves store bootstrap, no repository-path state writes, and template/dogfood router guidance parity against the packed CLI; and the guidance refresh landed alongside it, so the shipped `.make-docs/` routers now describe exactly the proven behavior. | Closed at W18 R10 P5. Keep the mirror subordinate to project manifests in every registry read path, keep both facets on the shared project-state schema and migration path, and keep the recorded checkpoint-to-evidence mapping stable; the D11 suite and the packed-CLI smoke assertions are the standing regression guards. |

**Historical scope and current guard, 2026-09-09:** This closed item records W18 R10 evidence against the contract at that time. Its table and resolution retain those facts. Their local-manifest and mirror instructions are superseded by current [PRD 38](38-global-store-and-project-state.md) and [PRD 05](05-installation-profile-and-manifest-lifecycle.md). The Store now owns installation and migration records; local configuration contains declarative identity/settings only. The runtime gap was tracked by [D-031](#d-031-migration-state-remains-in-the-project-despite-the-store-boundary), which closed with owner acceptance of W19 R3 on 2026-09-09. That later result remains separate from this historical closure. Preserve sign-off evidence and unrelated Store rows throughout the transfer.

**Issue**: The store plays two roles with opposite authority rules — mirror for install records, canonical for operational state — and implementation pressure can blur them: registry reads could start trusting the mirror over the manifest, the run-state and evidence facets could grow separate ad-hoc schemas, or the checkpoint-JSON migration could either drop genuine sign-off evidence or port re-derivable noise the disposition removed.

**Why it matters**: A mirror treated as truth would misreport installs after out-of-band project changes, parallel facet schemas would recreate the two-vocabularies-two-migration-paths problem the unified model exists to prevent, and lost sign-off evidence is unrecoverable by definition — it is exactly the state that cannot be re-derived from the repository or git.

**Recommendation**: Implement the registry as rebuildable cache semantics with the manifest as the always-authoritative source, land both facets against one project-state schema with one migration path, and treat the checkpoint field disposition (keep genuine state, drop derivation) as reviewed mapping work rather than a mechanical port.

**To close**: W18 R10 implementation lands the store with the R-TEST-1 through R-TEST-4 assertions passing, registry rebuild-from-manifests behavior is demonstrated, and the checkpoint-to-evidence migration is reviewed against the inventory's keep/remove disposition with no genuine-state field lost.

**Resolution**: All five W18 R10 phases are implemented and the guards this item named are proven end to end and held by standing regression checks. Mirror subordination: `readAuthoritativeInstallRecord` resolves install records only from each project's `.make-docs/manifest.json`, `rebuildProjectRegistry` demonstrates lossless rebuild-from-manifests, and every table's mirror-versus-relocated role is encoded in `PROJECT_STATE_TABLE_ROLES`. No repository run-state: the D11 suite `packages/cli/tests/store-verification.test.ts` proves by repo-snapshot equality that checkpoint evidence and Playbook run records write only to the store, and `scripts/smoke-pack.mjs` asserts the packed CLI bootstraps the store, writes no repository-path state, ships router guidance byte-identical to the dogfood copies, and leaves no `.make-docs/runs/` under the target. Evidence integrity: the checkpoint-to-evidence field mapping was reviewed against [the migrated-operations inventory](../assets/project/migrated-operations-inventory.md) and recorded in [the store module README](../../packages/cli/src/store/README.md), lazy migration writes only kinds the store does not already hold and never overwrites recorded evidence, and R-TEST-4 proves prune scoping and non-destructive store removal with the [05-installation-profile-and-manifest-lifecycle.md](./05-installation-profile-and-manifest-lifecycle.md), [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md), [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md), and [38-global-store-and-project-state.md](./38-global-store-and-project-state.md) baseline suites unmodified. Closed at W18 R10 P5 with the full CLI suite green (610 tests across 35 files), build and pack smoke green, and a manual UAT run of install, checkpoint, and uninstall against an isolated store recorded in [the Phase 5 history record](../../.make-docs/archive/history/2026-07-01-w18-r10-p5-runtime-state-guidance-and-verification.md).

**Standing Store guard extension (W19 R2)**: [PRD 48 Performance Evidence Governance](./48-performance-evidence-governance.md) extends the closed boundary to any optional performance run or evidence projection: it must remain rebuildable and non-authoritative, and neither projected data nor a Store receipt may override or reinterpret repository-canonical `PERF-###` profile, target, outcome, expiry, waiver, or ownership authority. This extension is a standing regression guard and does not reopen R-023.

### R-024 The Command-Surface Hard Cutover Can Strand Consumers or Leave a Half-Migrated Surface

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md) fixes the guards: there are no back-compatibility aliases, so the old spellings — the flat `operations` and `mcp`-beside-install top level and the project-level `uninstall` — are removed rather than aliased (R-MIG-1); `update`, `setup`, and `setup reconfigure` detect pre-v2 configurations by fingerprint and present a warning-and-backup-or-cancel flow instead of upgrading silently (R-MIG-2); MCP tool names derive from the same registry identifiers so the MCP renames cannot diverge from the CLI renames (R-MIG-3); the operation core, the registry, and the reorganized tree land first with all retained operation logic behind the registry in the same wave so no half-migrated state exists (R-SEQ-1); and `uninstall`'s new machine-footprint meaning is a hard cutover that confirms before removing, never deletes repository content, and never guesses before a destructive global change (R-SELF-1, R-SELF-3). W18 R11 P1 landed the first half of the R-SEQ-1 gate: the registry and shared core exist, every retained operation (twelve playbook, three package, three work identifiers) is registered with typed inputs, mutation classifications, and uniform context-enforced gating, and both existing surfaces — the legacy `operations` command and the MCP tools — now route the retained operations through `invokeOperation`, so no retained operation remains hand-wired; the pruned cluster deliberately stays hand-wired on the legacy surface until the pruning phase removes it. W18 R11 P2 landed the five-command tree: `setup`/`setup reconfigure`/`setup skills`/`setup backup`/`setup remove` carry the install lifecycle unchanged, `run` is derived from the registry (identifier segments are the command path, with an adapter/registry parity test), bare invocation is context-aware and never auto-syncs, the old `reconfigure`/`skills`/`backup`/`operations` spellings and the project-level `uninstall` meaning fail with new-spelling guidance, and top-level `update`/`uninstall` parse as reserved self-management commands that refuse to act until the self-management phase lands their behavior. W18 R11 P3 landed that behavior: `uninstall` removes the machine footprint through `removeGlobalStore` behind an explicit confirmation listing the store path and detected binary, reports no-binary for remote execution, withholds the binary action and prints the exact command when install-manager ownership is ambiguous, and never touches repository content — completing the R-LIFE-1 remove-or-prompt obligation carried from W18 R10 P4; `update` detects and delegates to the owning install manager, prints the exact command on ambiguity, reports nothing-persistent for remote execution, and applies pending store schema migrations on every run; pre-v2 installs (fingerprinted from classifier evidence as manifest schema version 1 or a v1 state) hit the R-MIG-2 warning-and-backup-or-cancel choice on `setup`, `setup reconfigure`, and `update` with non-interactive runs never upgrading silently; and the t5 verification confirmed no removed spelling or alias survives in the parser or help. W18 R11 P4 completed the pruning-absence half: the eight pruned MCP tools and the legacy `operations` dispatcher are removed with tests pinning the deletion, the MCP domains payload is derived from the registry so no pruned operation is advertised, the retained work operations are validated over the W18 R10 store, `run playbook` deliberately carries `playbook.validate` per the PRD 34 R-MODEL-6 guard recorded below, and invocation tracing evidence for every removed spelling is recorded in the migrated-operations inventory — the four lifecycle skill packages still teach the removed spellings through their shipped instructions and Python fallbacks, which is the inventory-tracked Playbook-rebuild follow-up, not a blocker. W18 R11 P5 closed the last hand-maintained mirror: all eighteen MCP operation tools are derived from the registry (`make_docs_` plus the identifier with dots and hyphens as underscores, renaming `playbook_run_start`/`playbook_run_invoke`/`playbook_run_read` to `playbook_start`/`playbook_invoke`/`playbook_status` with no aliases), one generic dispatch routes every derived tool through the operation core with uniform `allowWrite`/`dryRun`/`approvals` context arguments, `verifyDerivedMcpToolParity()` pins bidirectional tool/registry parity, and the t4/t5 template inventory found zero template-owned files naming old spellings, so the upstream-first documentation consequence resolved as a verified no-op while the root README and package README moved onto the new taxonomy. | Keep the no-alias removal, pre-v2 detection, registry-derived MCP renames, same-wave registry migration, and uninstall-confirmation behavior in one implementation wave, and update template-owned routers, guides, and READMEs naming old spellings upstream in `packages/docs/template/` in that same window. Carry `playbook.validate` onto the reorganized `run playbook` surface: PRD 34 R-MODEL-6 mandates the operation and it is registered, but PRD 39 R-RUN-1's verb enumeration omits it, so the surface phase must include it deliberately rather than dropping it by literal reading. The W18 R10 P4 carried item is resolved by P3: the tool-level `uninstall` calls `removeGlobalStore` and owns the prompt. The close conditions are met as of W18 R11 P6: the consolidated D10 suite (`packages/cli/tests/reorganization-verification.test.ts`) pins R-TEST-1 through R-TEST-4 — three-way registry/run/MCP parity with demonstrated injected-mismatch failure modes, core invocation without any surface loaded plus a transitive-import sweep, lifecycle unreachability from the run tree, the core dispatch, and the playbook-step surface, the pre-v2 warning-and-choice flow on all three surfaces, non-destructive confirmed uninstall, and all ten pruned names absent from every surface — and the packaged smoke exercises the five-command tree, both bare contexts, `run playbook start`/`status`, `run package plan`, `update`, and `uninstall` through the packed tarball with a sandboxed store. |

**Issue**: The reorganization is a hard cutover — old command spellings are removed with no aliases, `uninstall` changes meaning from project removal to machine-footprint removal, and every operation moves behind the registry — so schedule pressure could ship a partial rename where some surfaces speak old spellings and some new, leave MCP tool names on the old hand-maintained list, skip the pre-v2 warning flow, or leave template-owned docs teaching removed commands.

**Why it matters**: A half-migrated surface is exactly the drift the registry exists to end and would strand Playbook steps, MCP consumers, and documentation on spellings the parser no longer accepts; and a user typing the old project-level `uninstall` against the new machine-level meaning without the confirmation guard would face a destructive surprise rather than a rename.

**Recommendation**: Treat R-SEQ-1 as a delivery gate, not a preference: land the core, registry, and tree together, derive or conformance-check both surfaces from the registry in the same change, implement the pre-v2 fingerprint warning before or with the renames, and carry the upstream template spelling updates in the same backlog so no shipped router or README survives with old commands.

**To close**: W18 R11 implementation lands the five-command tree with R-TEST-1 through R-TEST-4 passing — registry parity with no one-surface-only operation, no lifecycle commands under `run`, the pre-v2 warning-and-choice flow, confirmed non-destructive `uninstall`, and the pruned operations absent — and the template-owned command-spelling updates are dogfooded from upstream.

**Resolution**: Closed at W18 R11 P6. The wave landed as one dependency-ordered arc with no half-migrated state at any commit: the registry and core first (P1), the five-command tree and context-aware bare command consuming them (P2), tool self-management and the pre-v2 warning-and-choice flow (P3), the pruned-surface removal gated on recorded invocation tracing (P4), and registry-derived MCP tools ending the hand-maintained mirror (P5), with the D10 suite and extended packaged smoke pinning every close condition (P6). The template-owned command-spelling consequence resolved as a verified no-op — `packages/docs/template/` never named a command spelling — while the root and package READMEs, the lifecycle UI, and the dogfood library guides moved onto the new taxonomy. The one deliberately-open remnant is tracked elsewhere: the four shipped lifecycle skill packages still teach the removed `operations` spellings pending their Playbook rebuild (migrated-operations inventory; D-002).

### R-025 Cross-Artifact Coordinate Handoffs Can Drift From Their Assigned Waves and PRDs

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Design `Coordinate Handoff` lines, plan and work directory coordinates, and PRD frontmatter can fall out of sync because nothing deterministically verifies they agree; the W18 R6-R11 designs kept `unresolved` handoffs after their coordinates were assigned and PRDs 34-39 were generated, and the four predecessor designs likewise required a manual tidy. The current operation registry and Playbook surfaces can host the proposed deterministic coordinate-consistency check, but no owner-authorized backlog or operation exists. By the [NORTHSTAR](../assets/project/NORTHSTAR.md) filter this earns a slot, being a fiddly, reused, correctness-critical fact-check rather than agent-derivable prose. | When the owner authorizes the capability, maintain PRDs 14 and 39 in place, then add a `run` validation operation that verifies design, plan, PRD, and work coordinates plus an optional pre-commit/Playbook wrapper; keep any agentics packaging dependency explicitly behind Q-022 rather than blocking the core validator. |

**Issue**: Nothing deterministically verifies that a design's assigned wave and PRD agree with its downstream plan, PRD, and work artifacts, so coordinate handoffs, directory coordinates, and PRD frontmatter can drift; the W18 R6-R11 designs demonstrated this by keeping `unresolved` handoffs after coordinates were assigned.

**Why it matters**: Coordinate drift misleads implementers about which wave and PRD own a design, which is the class of cross-artifact inconsistency that contributed to the earlier W18 drift, and catching it by hand does not scale.

**Recommendation**: Implement a deterministic coordinate-consistency check as a `run` validation operation over design, plan, PRD, and work artifacts, and enforce it with a pre-commit hook; a first-party Playbook wrapper is a natural early dogfood of the run and packaging pipeline.

**To close**: A coordinate-consistency operation exists, is exposed on the CLI and as a hook, and fails when a design's coordinate or PRD disagrees with its downstream plan and work artifacts.

**Related**: [PRD 14](14-lifecycle-workflow-and-coverage-passes.md) `Coordinate Selection and Amendment` defines how a coordinate is selected, and [PRD 51](51-backlog-review-and-reporting.md) R-BACKLOG-SNAPSHOT-29 reports coordinate facts. Neither checks that a design, plan, PRD, and work record agree, so this risk stays open.

### R-026 The W18 R12 UAT Remediation Round Must Land Before W18 R9 Conformance

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The 2026-07-03 hand-run UAT of the built CLI (W18 R7 executed fully, W18 R8 through step 2.3) produced, beyond the D-015/D-016 defects, two remediation families scoped as one round in [the W18 R12 remediation design](../designs/2026-07-03-playbook-authoring-ergonomics-and-cli-experience-remediation.md): the playbook authoring-contract ergonomics revision (C1 dependencies as a fenced YAML block with typed fields including `probe`; C2 `schema`/`workflowSchema` frontmatter keys; C3 required-heading simplification — batched into one contract revision shipped as a clean v2 break, user-approved: nothing built on v1 was ever distributed, so the v1 forms are removed rather than deprecated and old-form documents fail with pointed diagnostics naming the v2 shape, authored upstream in `packages/docs/template/` per the maintainer dogfooding rule) and the CLI human-experience layer (X1 render layer with TTY text and `--json`, X2 intent-named `plan`/`preview`/`write` grammar preserving fail-before-write plus the registered `package.ship` composite operation, X3 `plan --output`, X4 run-id prefix matching and `--last`, X5 flag defaults and precondition config absorption, X6 ExperimentalWarning suppression, X7 capability-snapshot folding) under the explicit agent-invariance rule that operation results and MCP output stay byte-identical. The round is now planned: effective requirements live in [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) and [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md). The user approved the sequencing decision this item records: the remediation round runs BEFORE the planned W18 R9 conformance wave, because R9's evidence binds to generated-package content (dependency-check scripts) and CLI command spellings that this round changes — evidence minted first would be invalidated immediately. Backlog [Phase 1](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/01-playbook-contract-v2.md) — the clean-break v2 contract — completed on 2026-07-03 with all thirteen tasks: the dependencies-block parser replaced the deleted v1 table parser, the `schema`/`workflowSchema` keys, simplified spine, and `make-docs.playbook.v2` identifier landed, the six pointed old-form diagnostics (PB-DEP-025 through PB-DEP-030) landed with failing fixtures, the contract and default Playbook were rewritten upstream in `packages/docs/template/` and re-seeded byte-identical per former PRD 19, and every fixture migrated with the suite at 879/879. Backlog [Phase 2](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/02-compiler-probe-and-hint-retirement.md) — the compiler probe fix and resume-hint retirement — completed on 2026-07-03 with all eight tasks: dependency materialization rebuilt probe-only with `executableToken` deleted and the D-015 UAT repro passing end-to-end, and resume hints made subject-scoped with retirement on every mutating transition and full clearing at `close` per D-016, closing both register defects with the suite at 885/885. Backlog [Phase 3](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/03-cli-grammar-ship-render-and-ergonomics.md) — the CLI grammar, ship composite, render layer, and ergonomics — completed on 2026-07-03 with all fourteen tasks: the intent-named `plan`/`preview`/`write` grammar landed with `--write` retired (failing with guidance naming the new grammar) and `preview` as a declared CLI spelling over the unchanged `package.write` dry-run path so no operation, dry-run input, or MCP tool moved; `plan --output <path>` writes the reviewable plan artifact at the CLI surface with `package.plan` staying read-classified; the registered `package.ship` composite runs plan → preview → write through the operation core, aborts at the first stop or unresolved proposal with guidance naming the granular command, ships zero-unresolved plans end-to-end, and derives to MCP as `make_docs_package_ship` — the round's only, additive, MCP surface change; the render layer landed at the `printJson` seam keyed by `OperationRenderMode` with TTY per-family human text (capability snapshot rendered once at `start`, evidence log never echoed) while `--json` and non-TTY output are proven byte-identical to the pre-remediation results per the agent-invariance rule; run-id prefix resolution and `--last` landed at every existing-run `--run-id` acceptor with ambiguity failing on listed candidates and no-match values passing through byte-preserved; `--repo-root` defaults to the nearest manifest-carrying ancestor and the `packaging.preconditions` config block is absorbed as defaults with explicit flags always overriding; and the targeted SQLite ExperimentalWarning filter landed at CLI entry, with the R-TEST-4..6 suites landed and the full suite at 907/907. Backlog [Phase 4](../work/2026-07-03-w18-r12-playbook-authoring-ergonomics-and-cli-experience-remediation/04-verification-and-conformance-reconciliation.md) — the verification sweep and the former PRD 37/W18 R9 reconciliation — completed on 2026-07-03 with all six tasks: the round's full R-TEST bar (former PRD 40 R-TEST-1..2, former PRD 41 R-TEST-3..6) ran as one pass with every anchor owned by a named suite and the coverage matrix recorded in `packages/cli/tests/run-cli-experience.test.ts` (the ship composite's unresolved-proposal abort leg added to complete the R-TEST-6 bar), the full suite green at 908 tests across 55 files with the build, `validate:defaults`, the pack smoke, and path hygiene all clean; a sweep confirmed no v1-form fixture or `--write` usage survives anywhere in `tests/`, `scripts/`, or `packages/docs/template/`; [20-agent-harness-conformance-and-support-claims.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/20-agent-harness-conformance-and-support-claims.md) and the [W18 R9 backlog](../work/2026-07-01-w18-r9-playbook-and-package-conformance/00-index.md) were reconciled per R-SEQ-2 with the corrected v2/probe/grammar/`--json` baseline recorded explicitly in the R9 index and Phase 2; and the hand-run UAT walkthrough was regenerated in place against the remediated surfaces. W18 R9 is unblocked. | Closed at W18 R12 P4. Execute the W18 R9 backlog against the reconciled baseline — v2 Playbook forms per former PRD 40, probe-based dependency-check expectations, the `plan`/`preview`/`write`/`ship` grammar per former PRD 41, and `--json`-pinned (or non-TTY) transcripts for all machine-read evidence; if any further surface change lands before R9 evidence is minted, re-run the reconciliation pass rather than minting evidence against drift. |

**Issue**: The W18 R9 conformance backlog and [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) scenarios were written against the pre-remediation surfaces: they assume the current dependency-table shape and Source-derived check scripts, the `run package plan`/`write --write` spellings, and the current CLI output. The W18 R12 remediation changes all three, so executing R9 first would bind install-discover-invoke-uninstall evidence to content and spellings about to move, and executing R12 without reconciling R9 would leave the conformance backlog silently stale.

**Why it matters**: Conformance evidence is the product's honesty layer — tuples certified against superseded package content would have to be re-minted, and stale scenario spellings would make the first real-harness pass fail for reasons that are not harness findings.

**Recommendation**: Treat the sequencing as a delivery gate: W18 R12 lands first, and its planning includes an explicit [43-conformance-scenario-model-and-execution-kits.md](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md) and W18 R9 backlog reconciliation pass so the conformance wave starts against the remediated surfaces.

**To close**: The W18 R12 round is implemented per its design, former PRD 37 and the W18 R9 backlog are reconciled for the invalidated assumptions, and W18 R9 execution begins only after both.

**Resolution**: Closed at W18 R12 P4 per former PRD 41 R-SEQ-1..2. The remediation round is fully implemented — Phases 1–3 landed the clean-break v2 contract, the probe-only compiler (D-015), resume-hint retirement (D-016), and the CLI experience layer under agent invariance, and Phase 4 ran the whole round's verification bar as one pass: every R-TEST anchor across former PRD 40 and former PRD 41 is owned by a named suite, with the round's coverage matrix recorded in the `packages/cli/tests/run-cli-experience.test.ts` header and the ship composite's unresolved-proposal abort leg added to complete R-TEST-6, at 908 tests across 55 files with the build, `npm run validate:defaults`, `scripts/smoke-pack.mjs`, `check_path_hygiene.py` (82 files, 0 errors), and `git diff --check` all clean, and a sweep confirming no v1-form fixture, old-grammar spelling, or `--write` usage survives in `tests/`, `scripts/`, or `packages/docs/template/` outside the retirement regression tests themselves. former PRD 37 and the W18 R9 backlog are reconciled for every invalidated assumption: no R9 phase file or former PRD 37 scenario references the v1 dependency table, `Source`-derived checks, the `write --write` spelling, or unpinned CLI output consumption, and the corrected baseline is explicit — the [R9 index](../work/2026-07-01-w18-r9-playbook-and-package-conformance/00-index.md) carries a W18 R12 reconciliation usage note (v2 forms, probe-based checks, `plan`/`preview`/`write`/`ship`, `--json`-pinned transcripts) with former PRD 40 and former PRD 41 added as still-constraining baselines, [R9 Phase 2](../work/2026-07-01-w18-r9-playbook-and-package-conformance/02-evidence-bar-and-first-pass-scenarios.md) binds the dependency-check scenario to probe-based checks with an adversarial-provenance fixture requirement and pins transcript consumption to `--json`/non-TTY in its acceptance criteria, and the [current PRD 43 R-SCEN authority](https://github.com/brucewaynedecoy/make-docs/blob/51bd35ceba98329cb758371cf6c34b12d2a9cdbb/docs/prd/43-conformance-scenario-model-and-execution-kits.md#eligible-current-scenarios-r-scen) preserves the reconciled scenario contract. The hand-run UAT walkthrough was regenerated in place against the remediated surfaces (v2 authoring, TTY summaries with `--json` for the full record, the ship-first packaging path, probe-correct dependency checks) as the deliberately untracked `UAT-W18-R7-R8.md`, with the step-by-step change map recorded in [the Phase 4 history record](../../.make-docs/archive/history/2026-07-03-w18-r12-p4-verification-and-conformance-reconciliation.md). W18 R9 is unblocked and executes against the reconciled surfaces.

### R-027 The Pending Playbook and CLI Polish Round Awaits Sequencing Against W18 R9

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted W19 R1 boundary removes the Playbook authoring, run, packaging, and adapter surfaces that made the proposed polish batch and its W18 R9 sequencing decision current product work. No bundled polish round remains in Make Docs authority. | None. Independently useful plain-language or renderer improvements require separate current-owner classification and must not preserve or recreate Playbook-specific fields, commands, packaging, or evidence. |

**Issue**: The historical polish batch depends on Playbook product surfaces and conformance sequencing that are no longer current Make Docs authority.

**Why it matters**: Keeping the round open would imply an executable route to edit retired Playbook contracts and could carry obsolete evidence dependencies forward.

**Recommendation**: Close the bundled round. Reclassify any independently current product improvement only through its present owning PRD and new authority.

**To close**: Closed by the accepted W19 R1 product boundary and current PRDs 34-36 and 39.

**Resolution**: W19 R1 removed the Playbook-specific contract, command, packaging, and sequencing obligations that composed this round.

**Prior discussion and resolutions (retained)**

- Prior status: `Open`.
- Prior decision: Scope collected from the 2026-07-04 second hand-run UAT (all steps passing) as one pending polish round, tracked here the way R-026 tracked the W18 R12 round. The scope: rename the step `executor:` field to `by:`, with an explicit decision needed on whether the other step-dimension names get the same plain-language pass in one batch; change the governed fence info string from `playbook` to `yaml playbook` so editors highlight the block as YAML while the parser keys on the `playbook` token — governed-block discipline preserved, and plain `yaml` fences still do not count as governed blocks; rename `fileForm` to `format` in validation output through authoritative in-place maintenance of [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) and [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md), because it is a deliberate product-surface change; add the missing per-family text renderers for `playbook.validate`, `playbook.run.export`, and `playbook.run.import`, which print raw JSON on a TTY while the other operations render summaries; dedup the near-duplicate run-scoped close hints ("All reachable workflow steps are resolved..." plus "No workflow position remains..."); fix the pre-existing cosmetic `Review: required required` duplication in package plan lines; and make the no-reviewed-capability-record warning name its own next steps — the `playbook.capabilities` command and the `harnessCapabilities` config key.
- Prior follow-up: The round is not yet scheduled — the sequencing decision against W18 R9 is pending. The `executor:` → `by:` and `fileForm` → `format` renames touch contract and agent-read surfaces, so if the round runs after R9 evidence is minted, the R-026 reconciliation rule applies: re-run the reconciliation pass rather than minting or keeping evidence against drift, and author contract-side changes upstream in `packages/docs/template/` per the maintainer dogfooding rule.

The following pre-W19 R1 discussion is retained as historical context and does not override the current disposition.

**Issue**: The second UAT surfaced a coherent batch of polish findings — contract field naming, fence highlighting, validation-output naming, missing TTY renderers, duplicated hints and labels, and an unactionable warning — that is captured but has no owning wave, and part of it changes the same authoring-contract and CLI surfaces W18 R9 conformance evidence would bind to.

**Why it matters**: Unscheduled polish scope tends to leak into unrelated waves piecemeal or get lost entirely, and the contract-touching subset (`by:`, `yaml playbook`, `format`) repeats the exact sequencing hazard R-026 closed for W18 R12: evidence minted first against surfaces about to move is invalidated immediately.

**Recommendation**: Sequence the round deliberately against W18 R9 — either before R9 execution or explicitly after with a reconciliation pass — and keep the batch together as one round so the step-dimension naming decision, the contract renames, and the render-layer gaps land under one review rather than as drive-by fixes.

**To close**: The round is scheduled with its W18 R9 sequencing decision recorded, the contract-touching renames use authoritative PRD maintenance in [34-playbook-authoring-contract-and-model.md](./34-playbook-authoring-contract-and-model.md) and [39-cli-command-model-and-operation-registry.md](./39-cli-command-model-and-operation-registry.md) with upstream-first authoring, and the render, hint, label, and warning fixes land with the agent-invariance rule (operation results and MCP output unchanged except where the change is the deliberate rename) preserved.

### R-028 The W18 R13 Conformance Execution Redesign Must Reconcile Every Consumer of the Superseded Spec Forms

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | Captured 2026-07-06 as the tracking item for the W18 R13 conformance execution redesign round, the way R-026 tracked W18 R12, scoped by [the redesign design](../designs/2026-07-06-conformance-execution-and-lab-session-redesign.md). The round redesigns ONLY the execution layer and asset organization of the W18 R9 conformance lab, resolving D-023 (specs never executable as written), D-024 (repo-local transcript home), and D-025 (harness-as-scenario-identity): scenario definitions reorganize harness-agnostic by domain under `conformance/scenarios/<domain>/` with evidence and results organized by execution target under `conformance/results/<target>/`; execution becomes agent-driven self-assessment through per-target kits generated on demand into disposable lab-session workspaces, under the named design rule "the agent drives, the instruments measure" — self-assessment is never self-attestation, evidence comes only from deterministic instrument outputs (probe files, exit codes, listing captures, byte-level uninstall diffs), never from the target agent's claims, and uninstrumentable stages are recorded caveats, not trust fallbacks; three operator modes are first-class (human-only manual fallback, human plus assisting agent, agent-multiplexed with an orchestrating agent driving the target harness through a terminal multiplexer that is consumed, not built); ingestion bridges instrument outputs into the EXISTING recording seam (`recordConformanceRunOnRegistryEntry` producing `conformance.result.v1` records onto the tuple registry); and the transcript home moves out of repo-local `.make-docs/` with "lab session" naming. Explicitly UNCHANGED by the round: the tuple registry, the three statuses, verdict derivation, the install-discover-invoke-uninstall evidence bar, blocked-honesty semantics, support-claim governance, and the meta-verification semantics — only the execution layer and asset organization change. The risk this item tracks: the redesign touches an unusually wide reconciliation surface — former PRD 37 revisions (scenario model, R-SCEN wording, transcript home) and the PRD 20 enhancement through prd-change-management, the four committed codex-* spec files, the tuple registry's `plannedScenarios` linkage, the `REQUIRED_FIRST_PASS_SCENARIOS` constant and R-TEST-2 check, the scenario schema in `packages/cli/src/conformance/scenario.ts`, the developer conformance-lab guide, the four claim surfaces, the conformance README and router stubs, the parked `CONFORMANCE-RUN-codex-plugin.md` walkthrough, the `.gitignore` entry, code and test references to the old transcript home, and the completed R9 backlog and history records — and any consumer missed silently re-opens the drift the redesign closes. The user's explicit mandate is nothing under the rug: the design carries a reconciliation inventory enumerating every artifact the implementation must touch or explicitly preserve, and the implementation round must exhaust it. Advanced 2026-07-06 at W18 R13 P1 (all ten backlog tasks): the scenario model landed — domain-qualified harness-agnostic definitions with `targets` bindings, the `discoveryKit` rename preserving the R-021 `resolvesProbe` linkage verbatim, the re-keyed `REQUIRED_FIRST_PASS_SCENARIOS` plus `REQUIRED_FIRST_PASS_TARGET`, the retargeted R-TEST-2 check with the R-TEST-3 nesting verification, the re-linked registry (statuses and evidence byte-identical), the `results/<harness>/` convention with its ingest-side path derivation, and the migrated test suites, README, router stubs, and guides — covering inventory entries 4, 5, 6 (schema and ids), 7 (ids/paths), 9, 12, and 13, with D-025 closed on its bar and D-023/D-024 advanced. The completion greps for the four codex-* scenario ids and `futureHarnesses` return zero live-usage hits (only schema-rejection docs and rejection tests spell the retired forms); the claim-surface `support-claim-state` markers stay correctly bound to the registry's 0-of-20 state; one recorded deviation: the `conformance-dependency-probe` fixture's prose reference to the scenario id was updated to the new id, semantics untouched. Remaining for Phases 2-4: the kit generator, instruments, prompts, ingestion, operator modes, the D-023 executability check, the D-024 transcript-home retirement (`.gitignore`, `registry.ts` commentary), and the PRD 20/former PRD 37 raw-evidence-home revisions. Advanced 2026-07-06 at W18 R13 P2 (all twelve backlog tasks): the execution layer landed — the per-target kit generator (`packages/cli/src/conformance/kit.ts`) with three-layer executable-by-construction validation and its maintainer-only npm-script home (nothing registered in the operation registry, nothing on the CLI tree or MCP, asserted enforcing by `listConformanceLabShippedSurfaceViolations`), the four deterministic bar-stage instruments landing machine-verifiable output under `evidence/`, the rendered prompt set with the honesty rules and the R-EXEC-1 measurement rule pinned verbatim, the generated discovery kit preserving R-021's `resolvesProbe` linkage, the descriptor lab interrogation block (Codex populated where honestly verified, Claude Code fully provisional, Pi honestly absent and failing kit generation closed), and the lab-session vocabulary and evidence homes (`packages/cli/src/conformance/lab-session.ts`) with the D-024 transcript-home retirement (`.gitignore` entry removed with `.make-docs/runs/` preserved, `scenario.ts` pointer and `registry.ts` commentary off the old home, the compiled package's embedded `.make-docs/conformance.json` record untouched) — covering inventory entries 6 (transcript pointer), 8, 16, and 17, with D-023 and D-024 advanced on their structural halves. The generation dry run caught and fixed two further latent spec defects (the probe fixture's prose-as-path reference and the missing `setup --yes` establishment steps; definitions at scenarioVersion 2.1.0), and the claim-surface `support-claim-state` markers stay correctly bound to the registry's 0-of-20 state. Advanced 2026-07-06 at W18 R13 P3 (all seven backlog tasks): fail-closed ingestion landed — `packages/cli/src/conformance/ingestion.ts` assembles a `conformance.result.v1` record from a driven session with every asserted bar-stage boolean derived solely from that stage's instrument outputs validated against the manifest's expected-evidence table (missing or failed output yields `false`, no narrative rescue), every operator contribution (run metadata, network and model-routing attestations, narrative reason) recorded as an attestation held structurally apart from the measurements in the assembly provenance (`conformance.ingestion-provenance.v1`), and blocked honesty preserved end to end (unmet preconditions resolve to an honest `blocked` record, `supportClaimUse: none`, all-false bar); the whole loop from session to registry runs through the one unchanged seam — the validated record commits under `conformance/results/<harness>/` and binds only through `recordConformanceRunOnRegistryEntry` (`bindIngestedResultToRegistryEntry` is a thin pass-through), so ingestion mutates the registry nowhere. The discover honesty rule is the load-bearing point (placement is not recognition): `install`/`invoke`/`uninstall` assert directly-measurable facts, but `discover` asserts harness recognition, so a directory listing or manifest read of a path Make Docs itself wrote only re-observes placement — ingestion confirms discover only from a genuine harness-listing `command-output` capture, and Codex, having no verified machine-readable listing command today, ingests `discover: false` with a caveat so the tuple honestly does not advance (register item R-021 stays open, correctly). `conformance/operator-modes.md` documents the three first-class modes (human-only, human plus assisting agent, agent-multiplexed), each restating the R-EXEC-1 rule and all producing evidence through the same kit → instruments → ingestion path, routed from the README and the router stubs; the developer conformance-lab guide summarizes and links it. Ingestion is maintainer tooling like the kit generator — `npm run conformance:ingest` (`packages/cli/scripts/conformance-ingest.ts`), registering nothing and on no shipped CLI or MCP surface (R-HOME-1) — and the honesty rules are proven by +13 tests in `packages/cli/tests/conformance-ingestion.test.ts` (placement-only discover to `false`, recognition-ok to `true`, attestations never flipping a measured boolean, blocked honesty, receipts round-trip); the claim-surface `support-claim-state` markers stay bound to the registry's 0-of-20 state. Closed 2026-07-06 at W18 R13 P4 on every clause of its close bar — see the Resolution below: the enforcing executability check runs in the standard suite, the four reconciliation greps return no live-surface hits, the developer conformance-lab guide and the W18 R9 backlog index carry the redesign to the new model with the four claim surfaces verified unchanged at the registry's 0-of-20 state, D-023/D-024/D-025 are closed on their own bars, and the operator handoff is recorded. | Execute the W18 R13 backlog against the design's reconciliation inventory as a literal checklist; take the former PRD 37 and PRD 20 changes through the prd-change-management path; give the completed W18 R9 backlog and past history records reconciliation notes, never rewrites; verify the claim surfaces need no wording change (their `support-claim-state` markers stay bound to the registry's 0-of-20 state) or update them in the same change if ids or paths they cite move; and re-run the inventory greps (`.make-docs/conformance`, the four codex-* scenario ids, `futureHarnesses`, `REQUIRED_FIRST_PASS_SCENARIOS`) as the completion proof that no live surface references a superseded form. |

**Issue**: The execution-layer redesign supersedes the committed scenario spec forms, the operator runbook mode, and the repo-local transcript home while deliberately preserving the registry, evidence bar, governance, and meta-verification unchanged — a wide but sharply bounded reconciliation surface where a missed consumer (a stale scenario id in the registry or meta-verification, a surviving `.make-docs/conformance` reference, an un-noted history record) would quietly recreate the spec-versus-execution drift the round exists to close.

**Why it matters**: The conformance lab is the product's honesty layer; if its own redesign leaves live surfaces citing superseded spec ids, paths, or vocabulary, the meta-verification checks would either fail spuriously or — worse — be loosened ad hoc to pass, and the characterization plan that resolves R-021's negative probe could be dropped in the reorganization.

**Recommendation**: Treat the design's reconciliation inventory as the round's acceptance checklist, sequence the PRD revisions with the code and asset changes in one round, preserve R-021's characterization intent in the discovery-kit form explicitly, and prove completion with the inventory greps rather than by review impression.

**To close**: The W18 R13 implementation lands per the design with every reconciliation-inventory entry either changed or explicitly preserved with a recorded reason, the former PRD 37/PRD 20 revisions are recorded through change management, D-023, D-024, and D-025 close on their own bars, and the inventory greps return no live-surface hits on superseded forms.

**Resolution**: Closed at W18 R13 P4. The reconciliation inventory is exhausted and proven by grep, not review impression — all four completion greps return no live-surface hits, with only the recorded exceptions surviving: (1) `.make-docs/conformance` appears live only in `packages/cli/src/conformance/lab-session.ts`, which REJECTS the old transcript home, plus the retirement docs — the `.make-docs/conformance.json` compiled package record (inventory entry 17) and the dated designs, plans, and history records (entry 18) are the preserved exceptions; (2) the four `codex-*` scenario ids have zero live usage (only the schema-rejection documentation and the tests that prove the rejection); (3) `futureHarnesses` survives only as prose documenting its retirement — the `.strict()` schema rejection in `scenario.ts` and the README's "replaces the retired `futureHarnesses` list" note; (4) `REQUIRED_FIRST_PASS_SCENARIOS` holds exactly the four domain-qualified `packaging/*` ids with no stale `codex-*` key. D-025 closed at P1, D-023 and D-024 closed at P4 on their own bars (executable-by-construction with the enforcing dry-run check; no live surface naming the old transcript home). The former PRD 37/PRD 20 revisions are change-managed through PRD 43 (scenario model, execution kit) and PRD 44 (execution protocol, evidence homes). The consumers reconciled in the same round: the scenario schema and ids, the tuple registry `plannedScenarios` (statuses and evidence byte-identical), `REQUIRED_FIRST_PASS_SCENARIOS` and the R-TEST-2 check, the developer conformance-lab guide (rewritten to the domain-qualified `targets` model with lab-session evidence homes, the `discoveryKit` rename, and an operator-modes summary), the four claim surfaces (verified unchanged in wording, markers bound to the registry's 0-of-20 state), the conformance README and router stubs, the `.gitignore` entry, and the code and test references — with the completed W18 R9 backlog index carrying a forward reconciliation note and its phase text and history records preserved historical (never rewritten). The one operational input the round deliberately does not produce — recorded first-pass runs against a real Codex install — is tracked by R-021 and R-022 and handed off to the operator in the W18 R13 P4 history record. The previous attempt's two waste artifacts were removed in this cleanup — the hand-written `CONFORMANCE-RUN-codex-plugin.md` walkthrough for the superseded codex-* spec (its three defect notes preserved in D-023) and its repo-local `.make-docs/conformance/` probe residue — correcting the earlier framing that had recorded them as the maintainer's to retire and clean. Closed with the full CLI suite green (1060 tests across 62 files), `validate:defaults`, `smoke:pack`, and path hygiene green.

### R-029 Unsupported Performance Targets Could Become De Facto Product Authority

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The accepted [Performance Testing Guardrails design](../designs/2026-08-12-performance-testing-guardrails.md), accepted [W19 R2 plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md), and current [PRD 48](./48-performance-evidence-governance.md) require an explicitly owner-approved owning-PRD requirement before a performance target can become blocking product authority; an `unsupported-assumption` receives no executable profile. [PRD 14](./14-lifecycle-workflow-and-coverage-passes.md) owns lifecycle qualification, [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md) owns static harness support, and [PRD 50](./50-proportionate-testing-and-human-centered-validation.md) owns direct installed-product testing. None may convert an unsupported candidate or incidental observation into product authority. | Carry the unsupported-target rejection and explicit promotion route into the upstream governance resources and lifecycle consumption. Any proposed promotion must return to owner approval and authoritative PRD maintenance rather than being inferred from a request, observation, result, or adjacent proof mode. |

**Issue**: A requested number, observed baseline, incidental improvement, copied planning value, or measurable field could be treated as a product target even though no owning PRD accepts the protected outcome, source, trade-offs, scope, and approval.

**Why it matters**: De facto targets can block delivery, drive optimization, or support claims without product authority, while making later correction look like a regression against a promise the product never made.

**Recommendation**: Preserve `unsupported-assumption` as a non-executable disposition and require explicit owner approval plus current owning-PRD maintenance before promotion to blocking product authority.

**To close**: Shipped governance guidance and lifecycle checks reject executable profiles for unsupported assumptions and cannot promote a candidate to product authority without an explicit owner-approved owning-PRD requirement and traceable superseding lineage.

### R-030 Performance Evidence Could Become an Unbounded Rerun Loop

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The accepted [Performance Testing Guardrails design](../designs/2026-08-12-performance-testing-guardrails.md), accepted [W19 R2 plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md), and current [PRD 48](./48-performance-evidence-governance.md) require predeclared finite budgets, unchanged-fingerprint reuse, affected-only reruns, diminishing-return stops, and separately authorized requalification. [PRD 14](./14-lifecycle-workflow-and-coverage-passes.md) owns phase-gate consumption, while [PRD 38](./38-global-store-and-project-state.md) may project only a non-authoritative budget ledger that cannot replenish or authorize itself. | Carry the finite-budget and stop semantics into the upstream contract, profile template, coverage routing, and any optional operational projection. Exhaustion, unchanged evidence, or diminishing return must produce a bounded disposition or escalation instead of another implicit attempt. |

**Issue**: A disappointing or inconclusive result can invite repeated measurement, tuning, review, or requalification with no material change, fixed stopping point, or remaining authorized budget.

**Why it matters**: An evidence loop can consume indefinite time and external resources, encourage outcome shopping, and prevent an honest `blocked`, `revise`, or scoped `fail` decision.

**Recommendation**: Require every execution event to bind a finite budget and fingerprint, reuse unchanged applicable results, rerun only affected checks after material change, and stop or escalate when the budget or diminishing-return rule is reached.

**To close**: Shipped governance resources and phase checks make an unspecified or self-replenishing budget invalid, reject materially unchanged repeat attempts outside the singular authorized requalification rule, and record exhaustion or diminishing return as a bounded disposition.

### R-031 Plan or Work Profiles Could Become a Second Performance Authority

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The accepted [Performance Testing Guardrails design](../designs/2026-08-12-performance-testing-guardrails.md), accepted [W19 R2 plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md), and current [PRD 48](./48-performance-evidence-governance.md) assign one canonical authority by target class: an owning PRD alone owns hard product authority, while plan/work engineering, characterization, and experiment profiles remain bounded non-product authority and execution packets may bind but never redefine targets. [PRD 14](./14-lifecycle-workflow-and-coverage-passes.md) owns lifecycle routing, [PRD 45](./45-deferred-obligation-governance.md) owns deferred `O-###` outcomes, and [PRD 38](./38-global-store-and-project-state.md) owns only optional operational projection. | Preserve canonical links instead of copied live targets across PRDs, plans, work, results, obligations, and Store projections. Promotion from plan/work authority must use explicit owner approval and PRD maintenance with promotion and superseding lineage. |

**Issue**: A plan, work item, execution packet, result, or projected record can copy and gradually redefine a target until implementers treat it as equally authoritative to the owning PRD.

**Why it matters**: Competing live profiles create contradictory gates, hide who can approve changes, and let implementation detail silently alter product meaning.

**Recommendation**: Maintain one canonical profile location determined by target class, keep plan/work profiles explicitly non-product authority, and use links plus explicit promotion lineage rather than duplicate current definitions.

**To close**: Shipped governance resources and lifecycle checks reject competing live authorities, prevent execution packets and projections from redefining targets, and require owner-approved PRD maintenance before any plan/work profile becomes product authority.

### R-032 Expired or Non-Comparable Performance Evidence Could Be Reused as Current Proof

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The accepted [Performance Testing Guardrails design](../designs/2026-08-12-performance-testing-guardrails.md), accepted [W19 R2 plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md), and current [PRD 48](./48-performance-evidence-governance.md) make evidence comparable only under a matching fingerprint or an explicit justified equivalence rule; expired evidence remains history and cannot support a current pass, and requalification requires separate authorization and a new finite budget. [PRD 10](./10-packaging-validation-and-release-reference.md), [PRD 16](./16-package-runtime-and-deployment-boundaries.md), [PRD 28](./28-shared-agentics-installation-and-harness-exposure.md), and [PRD 50](./50-proportionate-testing-and-human-centered-validation.md) retain independent package, release, adapter, and installed-product authority and cannot treat stale or incomparable performance evidence as their proof. | Carry expiry, fingerprint, equivalence, and proof-mode separation into the upstream resources and every consuming gate. A current-use decision must expose invalidation or mismatch and route to reuse, bounded requalification, `revise`, `blocked`, or scoped failure without favorable inference. |

**Issue**: A previously favorable result can be cited after its profile, build, environment, workload, support scope, dependency, instrument, analysis method, or declared validity has changed, or compared across materially different evidence fingerprints without an approved equivalence rule.

**Why it matters**: Stale or incomparable evidence can produce a false current pass and can silently leak into package, static-adapter, direct installed-product, release, or support claims that have separate evidence bars.

**Recommendation**: Treat expiry as loss of current-use status, require matching fingerprints or explicit justified equivalence for comparison, and keep every adjacent proof mode's outcome and gate independent.

**To close**: Shipped governance resources and consuming gates reject expired evidence as a current pass, reject silent comparison across mismatched fingerprints, preserve prior results as history, and require separately authorized bounded requalification when current proof is needed.

### R-033 Human Experience Structure Could Become Checklist Compliance

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The accepted [Human Experience Standard and Intent design](../designs/2026-08-28-human-experience-standard-and-intent.md), current [PRD 49](49-human-experience-standard-and-intent.md), and [W20 R2 correction](../designs/2026-09-15-human-experience-review-and-feedback-boundary.md) make Human Experience Intent and structural validation necessary but not sufficient. Agent review of the real surface, a conclusion for each applicable promise, and bounded completion claims remain required. The normal human handoff is optional. Human acceptance blocks only through explicit accepted authority. | W20 R0 P4 proves that structural success can still have material human gaps. W20 R0 P5 adds installed-resource, real-agent, real-surface, failure, recovery, preservation, and agent-review evidence. Keep this boundary in later work. |

**Issue**: Agents and reviewers can complete every required field, repeat the right principles, and pass structural checks while the actual result remains confusing, dense, discontinuous, or shaped around the internal model.

**Why it matters**: The enhancement would reproduce the original failure in a more formal form. Make Docs would appear to govern human quality while still accepting technically correct results that are difficult for people to understand or use.

**Recommendation**: Treat structure as a prompt and traceability aid. Require proportionate evidence and agent review of the real surface. Give people a short optional experience handoff for completed direct work. Prevent agents from claiming lived human reactions, and require human acceptance only through an explicit scoped gate.

**2026-09-08 clarification**: [W20 R0 P1](../work/2026-08-28-w20-r0-human-experience-standard-and-intent/01-prd-authority-and-requirement-trace.md) applies the accepted PRD 49 and PRD 50 rule. Each applicable promise receives `satisfied`, `material gap`, or `insufficient evidence`. The review is not a fifth testing type and must not require duplicate evidence or a duplicate test verdict. This wording repair does not close the risk. P4 owns failure-revealing review proof. P5 owns installed-product and real human outcome proof.

**2026-09-08 P2 delivery finding resolved**: [W20 R0 P2](../work/2026-08-28-w20-r0-human-experience-standard-and-intent/02-contract-reference-and-design-entry.md) delivers upstream rules, a design entry, structural validation, and matching package and installed copies. The owner approved the exact expanded local sync after review: it also adds the existing `naive-uat-validation.md` reference and removes the retired `.make-docs/contracts/system/playbook-contract.md`. The normal setup command applied those changes and generated manifest updates. It preserved install selections and the project-owned Playbook, and retained an installation backup. Both Human Experience resources read as clean local projections. All six P2 resources match upstream and package bytes. The delivery scope limit is resolved; the D-031 test-inventory failure and R-033's later human-outcome proof remain open.

**2026-09-11 P4 evidence**: The [P4 evidence report](../work/2026-08-28-w20-r0-human-experience-standard-and-intent/evidence.md#failure-revealing-fixture) records a made-for-test result in which all required fields and automated checks pass while raw-ID relationships, unclear state history, and missing recovery cause three `material gap` conclusions. This proves that the P4 review rules can reject correct form with a poor human path. It does not prove package delivery, an installed product, or a lived human result. R-033 stays open. P5 owns that remaining proof.

**2026-09-15 W20 R2 correction**: [W20 R2](../plans/2026-09-15-w20-r2-human-experience-review-and-feedback-boundary/00-overview.md) separates required agent review, an optional experience handoff, and an explicit human acceptance gate. It preserves real-surface evidence and claim limits. It removes the default owner-response gate that made the review process itself burdensome.

**2026-09-15 W20 R2 implementation result**: Current PRDs and shipped resources now use the corrected boundary. Focused cases prove that direct work can close after agent review without an owner response, while an explicit human acceptance gate still blocks its named scope. The W19 R6 P3 installed-product evidence now contains an agent-owned six-promise review and closes without claiming a lived human reaction. The process failure is corrected. R-033 remains open for the broader W20 R0 P5 installed-product proof; that remaining risk is not an owner-response gate.

**Closed, 2026-09-15**: [W20 R0 P5](../work/2026-08-28-w20-r0-human-experience-standard-and-intent/05-delivery-conformance-and-delta-closeout.md) reuses current W19 R6 installed-product evidence under the static-adapter model. The result covers installed resources, real Codex and Claude Code paths, safe blocked-method behavior, Store-free reads, setup recovery, repeated setup, preservation, and an agent-owned six-promise review of the real CLI and harness surfaces. The P4 fixture still proves that correct form can fail the review. W20 R2 proves that a normal closeout needs no owner response and that an explicit human gate still blocks its named scope. No lived human reaction is claimed. The combined evidence closes R-033 without restoring the retired conformance system or adding a recurring human gate.

**To close**: Shipped resources, validators, focused cases, review workflows, and at least one installed-product flow preserve the difference between correct form and demonstrated human quality. The normal path closes without an owner response. An explicit human gate remains blocking for only its named scope. No completion or release path treats structural conformance alone as sufficient proof.

### R-034 Testing Proportionality, Gate, and Human-Burden Drift

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The current [testing design](../designs/2026-08-28-proportionate-testing-and-human-centered-validation.md), [W21 R0 plan](../plans/2026-08-28-w21-r0-proportionate-testing-and-human-centered-validation/00-overview.md), and [PRD 50](50-proportionate-testing-and-human-centered-validation.md) establish a four-type current-decision model. Testing must reveal both insufficient proof and excessive, early, duplicate, unauthorized, or needlessly difficult work. | Carry selection, effort budget, stop condition, evidence reuse, human testing experience, and explicit gate effects through PRDs 10, 14, 16, 28, 39, and 45-50, system resources, static adapters, and direct installed-product proof. W20 R0 is complete and supplies the agent Human Experience Review boundary. |

**Issue**: Agents can under-test a material current risk or over-test an unstable or low-risk increment. They can also turn advisory human activity into a phase gate, ask people to repeat automated checks, or create false obligations for testing that is not useful now.

**Why it matters**: Under-testing weakens correctness and support claims. Over-testing wastes time and money, slows learning, and makes Make Docs unpleasant for owners and maintainers. False gates and obligations hide the actual product decision behind procedure.

**Recommendation**: Require the common testing decision record, affected-first automated proof, maturity-qualified performance evidence, non-gate Guided Progress Review, conditional Unassisted Goal Testing, agent Human Experience Review as a lens, and failure-revealing direct installed proof for both failure directions.

**To close**: Implement and validate the W21 R0 resource set. Show that supported agents select the smallest useful test, stop at sufficient evidence, reject unsupported gates, reuse valid evidence, and give a person one short installed-product testing experience that is easier and more meaningful than the prior technical walkthrough pattern.

### R-035 Deterministic and Agentic Performance Validation Could Drift or Overstate Proof

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner admitted W19 R2 P4 as a dual-path Performance Evidence validator. One read-only TypeScript core projects through CLI and MCP. One canonical installed agent method supports projects where the CLI is absent or unavailable and handles questions that require judgment. A stable rule catalog maps both methods, and proof states remain distinct. Neither method certifies the other or proves a performance outcome. | W19 R2 P4 must implement the catalog, deterministic core, installed agent instructions, distinct proof states, and focused parity tests. W19 R2 P5 must prove packed delivery, CLI/MCP parity, agent fallback availability, explicit one-sided reasons, and no proof substitution. |

**Issue**: The deterministic operation and agent instructions can drift. A project can then receive different findings based on the available method. A report can also imply that the missing method ran or that structural validation proved a product, performance, release, or support result.

**Why it matters**: Drift weakens repeatability and trust. Running the agent for every objective fact wastes tokens and time. Requiring the CLI for every project removes a useful fallback. Cross-certification can turn limited evidence into a false pass or support claim.

**Recommendation**: Keep one stable rule catalog. Prefer deterministic checks for admitted objective facts. Use the canonical agent method for CLI-absent projects and judgment-only questions. Preserve `validator-passed`, `agent-reviewed`, and `combined` as evidence-path states, not performance outcomes. Fail parity checks when a twin changes without review, a one-sided rule lacks a reason, CLI and MCP differ, or installed instructions are missing.

**To close**: Focused operation, catalog, installed-resource, and parity evidence shows that both methods apply the mapped contract, expose their limits, never claim the other method ran, never make forbidden product judgments, and never substitute for performance, installed-product, release, or support proof.

### R-036 Compatibility Bridges Could Become Permanent Duplicate Authority

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | W22 R0 D8 requires versioned readers, one target writer, no old-form writes after cutover, and one owner and measurable exit contract per bridge. | Keep bridge exit checks and separate deletion approval. Remove a reader only after its named exit contract passes. |

**Issue**: The Store contains checkpoint, transfer, broad manifest, migration, receipt, and opaque legacy forms that can remain readable for compatibility. Without a proved end condition, a temporary reader can become a second permanent authority or old writes can resume.

**Why it matters**: Two writable forms can disagree during setup, repair, removal, or recovery. Removing the old form too early can also destroy opaque or non-rebuildable evidence.

**Recommendation**: Give every bridge a stable id, old and target forms, first version, owner, proof that old writes stopped, deterministic remaining-state check, measurable end condition, removal phase, tests, retention and export rule, and separate deletion approval.

**To close**: The bridge register is complete, target readers and writers pass, no old-form writer remains, every old fact is migrated, exported, preserved as opaque history, or separately approved for deletion, and each removal meets its accepted exit contract.

**Resolution**: W22 R0 P5 completed the bridge register, stopped old-form writes, converted supported state, preserved opaque and recovery history, and kept deletion behind separate approval. P6 passed the old-state bridge with one exact installed package on all three hosts. The remaining readers are bounded compatibility paths with recorded exit rules, not duplicate writers or temporary authority.

### R-037 Minimal Store Migration Could Lose Recovery or Opaque Evidence

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | PRD 38 classifies every current durable field and separates live recovery, bounded history, rebuildable cache, and obsolete bridge state. | Keep migration, backup, rollback, opaque-data, repeat, and scoped-removal fixtures as regression coverage. |

**Issue**: Reducing broad ledgers and migration records to a minimal model can discard before/after evidence, failure detail, backup order, or opaque data that cannot be rebuilt.

**Why it matters**: A smaller schema is unsafe if a process restart can no longer resume or roll back, or if a migration silently deletes data whose meaning is unknown.

**Recommendation**: Apply the field register before schema work. Preserve verified checkout ids, retain live recovery evidence through terminal verification, keep bounded receipt and failure history, and preserve opaque data until explicit export or deletion approval.

**To close**: Migration fixtures prove current, old, interrupted, corrupt, newer, opaque, clone, worktree, move, edited-file, repeat, rollback, and removal cases. Before and after inventories show no unapproved data loss and no cross-checkout change.

**Resolution**: W22 R0 P5 proved the required source migration and preservation cases with verified backup, one operation journal, rollback, quarantine, repeat safety, and bounded history. P6 repeated the required source matrix on Windows, macOS, and Linux. Its exact installed package converted supported old state, preserved user bytes, transferred the legacy ledger, and preserved custom and backup files during removal.

### R-038 Platform Evidence Could Be Used to Excuse a Core Parity Gap

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | PRDs 10 and 16 make the matrix evidence only and require an owner-approved time-bounded exception for any core gap. | Keep Windows, macOS, and Linux core parity as the fixed product target. Treat later missing proof as a defect or a separately approved time-bounded exception. |

**Issue**: A missing host, unavailable harness, or hard-to-build capability can be marked unsupported or not applicable without an explicit product decision.

**Why it matters**: That practice turns test availability into product scope and encourages future agents to stop seeking capability parity.

**Recommendation**: Keep Windows, macOS, and Linux core parity as the fixed target. Use typed unsupported results only as temporary containment. Require each exception to name the human effect, reason, owner, repair phase, and end condition.

**To close**: The real-host matrix is complete, all core gaps are fixed or covered by active accepted exceptions, expired exceptions fail the gate, and public support claims match the evidence without reducing target scope.

**Resolution**: P6 workflow 35483206273 passed its required source and installed-package jobs on Windows, macOS, and Linux. The comparison accepted no missing host, repeated host, different candidate, source-checkout substitute, extract-only proof, or different public contract. W22 closes with no platform exception and no reduction of the parity target.

### R-039 One Project Store Serves Every Branch and Worktree

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W35 R0 P1 recorded this risk on 2026-11-27, as the [agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md) asks. No owner decision changes the store model in this Wave. | W35 R0 P4 ran the two-worktree tests on 2026-11-27 and recorded the result. A store that holds work for each branch is a larger change, and no Wave owns it yet. |

**Issue**: Work units belong to the project, and the sync ledger belongs to one checkout. A clone can have many worktrees on different branches, and they share one project store. So a checkpoint in a worktree on another branch imports that branch's work files into the one project store. The store then follows the last branch that someone synced.

**Why it matters**: Every other worktree sees the store change in its next sync, as files that wait for a write, or as a conflict when its own file also changed. A person gets pending writes and conflicts that no one asked for. With hooks, an import happens after git actions, so it happens more often and with no person who chose it.

**Recommendation**: Keep each difference visible, and do not hide the checkout. Do not import after a branch change.

**To close**: An owner decision accepts the risk as a permanent limit, or a later Wave gives the store work for each branch.

**What W35 R0 does**: The result of a checkpoint names the checkout that it synced. A trigger run with the event `branch-change` imports nothing and only reports what waits. Sync never settles a conflict, so each difference stays visible as a pending write or a conflict. W35 R0 P4 added the two-worktree tests on 2026-11-27, in `packages/cli/tests/w35-r0-p4-hook-checkpoint.test.ts`, and its [evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#two-work-trees-and-a-direct-checkpoint-t12-a44) holds the result. The first sync of a work tree whose branch already differs reports each file that differs as a conflict, and the store keeps its text. After both first syncs, an edit in one work tree and a direct checkpoint there move the store to that text. The other work tree then sees one file that waits for a write, and a direct run there writes that file and names it. When the other work tree also changed the file, the difference is a conflict. Nothing is overwritten with no report.

**What W35 R0 does not remove**: The risk itself. An agent or a person who runs the checkpoint, or any work write command, in a worktree on another branch still imports that branch's work files. This was true before W35 R0, because each work write command already syncs first.

### R-040 A Trigger Run Can Be the First Sync of a Checkout

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W35 R0 P1 recorded this risk on 2026-11-27, as the [agent checkpoints and triggers design](../designs/2026-11-27-agent-checkpoints-and-triggers.md) asks. | W35 R0 P4 measured the trigger run with `PERF-007` on 2026-11-27. The owner answered owner gate OG-4 on 2026-11-28: a git hook runs the checkpoint in the foreground, with a short time limit on the wait for the Store. |

**Issue**: The first sync of a checkout imports every work file of its branch. A trigger run is a checkpoint that a hook starts. When a checkout has no sync yet, the first trigger run is that first sync, at a moment that no person chose.

**Why it matters**: The first sync takes longer than a later sync: `PERF-004-R1` measured 1,380 ms for this repository. It also moves every work file of that branch into the project store at one time, so other worktrees can see many pending writes or conflicts in their next sync (R-039).

**Recommendation**: Say in the result when a run was the first sync of its checkout, and never write a project file in a trigger run.

**To close**: `PERF-007` shows the time of a first sync in a hook, the owner answers OG-4, and the owner accepts the remaining risk or a later Wave removes it. The first two are done: `PERF-007-R1` ran on 2026-11-27, and the owner answered OG-4 on 2026-11-28. The owner has not accepted the remaining risk.

**What W35 R0 does**: The checkpoint result names the checkout and says when the run was the first sync of that checkout. A trigger run imports only, so it writes and removes no project file. A trigger run with the event `branch-change` imports nothing, so it is never a first sync. [`PERF-007-R1`](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/04-git-hook-proofs.md#perf-007-the-checkpoint-that-a-git-hook-runs) measured the first sync in a hook on this repository, with 471 work files: a commit with a foreground hook takes about 2.2 seconds one time. With a hook that starts the checkpoint and returns, the commit takes about 0.14 seconds, and the first sync ends about 1.9 seconds later.

**What W35 R0 does not remove**: A trigger run after a commit, a merge, or a rewrite can still be the first sync of a checkout. This Wave does not ask a person before that first sync.

### R-041 Two Syncs at the Same Time Can Import an Older File Text

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The fix pass of W35 R0 P1 found this on 2026-11-27, with a test that starts two checkpoints at the same time. A review on the same day proved with the built CLI that the store does not fully recover. The owner decided on 2026-11-27: fix it in this Wave, before the hooks ship. The owner did not choose the phase. The orchestrator placed it in P4, before any hook installs. W35 R0 P4 built the fix on 2026-11-27. | Closed on 2026-11-27 by [W35 R0 P4](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/04-git-hook-proofs.md#stage-5---the-fix-for-two-syncs-at-the-same-time) Stage 5 (T18 to T23). The [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-fix-for-two-syncs-at-the-same-time-t18-to-t23-a47a-to-a47f) holds the proof. The independent review of P4 checks it before the phase commit. |

**Issue**: `syncWorkFiles` in `packages/cli/src/operations/work/work-store/sync.ts` reads the work files before it takes the Store for its write. When two syncs of one checkout run at the same time, the second one waits for the Store with the file text that it read before the first one wrote. It then imports that older text. In the test, the first run wrote a closed task to its file, and the second run imported the older file and set the task back to open in the store. `make-docs work sync` in the released version 2.1.0 has the same fault, and it is older than the checkpoint. A trigger run imports, so each hook run that overlaps a run that writes a file can do this.

**Why it matters**: The store does not fully recover. The review closed a task with `make-docs work close "<unit>" --expected-version <n> --outcome cancelled` and then started two `make-docs project checkpoint --json` runs at the same time. One run wrote the file. The other run imported that same file with its older text, and the store showed the task as open. One more run closed the task again from the file, with the outcome `done`.

- Lost for good: the close outcome `cancelled`. A task line shows only that a task is closed, so the import records `done`. The same happens with `superseded`.
- Wrong until the next run: the unit shows as open and ready. So another agent can claim work that is closed.
- Recovers: the closed status comes back with the next run that imports the file. A close with the outcome `done` then agrees with the store again.
- Stayed in the review: evidence rows and an in-progress status.
- Stopped as a conflict: an older file scan with a missing file or a missing task.
- Not checked: notes and met gates.

With hooks, two runs at the same time become likely: a git hook and an agent tool hook can start a checkpoint for the same commit.

**Recommendation**: Move the file scan inside the Store write session, so that the second sync sees what the first one wrote. Then measure the sync time again. The owner chose on 2026-11-27 to fix it in this Wave, before the hooks ship. W35 R0 P4 built it.

**To close**: The sync core reads the files inside its write session, and tests with two runs at the same time prove that the store keeps the close outcomes `cancelled` and `superseded`. The same tests check notes and met gates. The sync time is measured again with the `PERF-004` method.

**What W35 R0 does**: P4 Stage 5 moved the scan of the work files inside the Store write session of sync (`syncWorkFiles` in `packages/cli/src/operations/work/work-store/sync.ts`). A second sync of the same checkout now reads the files only after the first one wrote them, and it imports nothing. The tests in `packages/cli/tests/w35-r0-p4-sync-race.test.ts` hold two checkpoint runs of the built CLI at the Store at the same time, with a helper process that holds the Store write lock. They prove that the store keeps the close outcomes `cancelled` and `superseded`, that no run shows the unit as open, and that a progress note and a met gate stay. The three race tests fail on the code before the fix: the store shows the unit as open. A progress note and a met gate also stayed before the fix. The sync time was measured again with the `PERF-004` method (`PERF-004-R2`). [PRD 52](52-work-store-and-work-queue.md) R-WORK-SYNC-1 holds the rule.

**What W35 R0 does not remove**: The fix is for two syncs of one checkout. Two checkouts of one project that sync at the same time each read their own files, and the sync table keeps each difference visible as a file that waits or as a conflict (R-039). The released version 2.1.0 keeps the fault until a version with this fix is released.

### R-042 `work add` Ignores `--dry-run` and Writes the Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | A review of W35 R0 P2 found this on 2026-11-27. It is not from that phase, and that phase did not fix it. The owner decided on 2026-11-27: fix it in this Wave. The owner did not choose the phase. The orchestrator placed it in P7. W35 R0 P7 built the fix on 2026-11-30. The owner accepted the built fix on 2026-12-07. The entry remains Open until Wave closeout and release. | It closes at release, after W35 R0 P7 is accepted. The fix is in [W35 R0 P7](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md#stage-4---the-fix-for-an-unknown-option-on-a-write-command) Stage 4 (T14 to T19). The [evidence report](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-fix-for-an-unknown-option-on-a-write-command) holds the cause, the result for each of the 39 write commands before the fix, and the tests. The independent review of 2026-11-30 passed the phase after its listed fixes. |

**Issue**: `make-docs work add "x" --dry-run` adds the quick item to the work store and ends with exit code 0. The fix pass of W35 R0 P2 proved it on 2026-11-27 with the built CLI and a temporary Store: the result said "Added task 1: x.", and `make-docs work next --level quick-item` then listed the item. The help of `make-docs work add` does not list `--dry-run`. The CLI still takes the flag for every command and gives it to the operation as its dry-run state, and `work add` does not read that state. An unknown flag such as `--no-such-flag` ends with an error, so only this flag passes with no effect. The fix pass checked `work add` only. The other work write commands were not checked.

**Why it matters**: A person or an agent who adds `--dry-run` to see what a command would do gets a real write. A quick item lives only in the work store, so no file shows the change.

**Recommendation**: Make each work write command either refuse `--dry-run` with a clear error or honor it and write nothing. Check the other work write commands for the same fault. The owner chose on 2026-11-27 to fix it in this Wave. P7 Stage 4 found the cause, checked every write command of the registry, and made a write command refuse an option that it does not know.

**To close**: `make-docs work add` with `--dry-run` writes no Store record, or refuses the flag, and a test proves it for each work write command.

**What W35 R0 does**: P2 recorded the fault here. P7 Stage 4 fixed it. The cause: the shared option parser of the registry groups took each flag of its shared list for every command, `--dry-run` among them, and each other option with a value, and a command dropped each option that it did not read. Before the fix, each of the 26 write commands of that parser took an unknown option and dropped it, and each of the 13 write commands with a parser of its own refused it. Now each write command refuses an option that its help does not list, names the option and the command, and writes nothing ([PRD 39](39-cli-command-model-and-operation-registry.md) R-FLAG-3). `make-docs work add "x" --dry-run` ends with exit code 1 and adds no item. The tests are in `packages/cli/tests/w35-r0-p7-unknown-write-option.test.ts`.

**What W35 R0 does not remove**: A read command of the shared option parser still drops an option that it does not know. It changes nothing, so the rule does not check it. An MCP tool input is checked by the input schema of its operation. After the independent review, the input schema of `work evidence record` is strict too, so each of the 39 write operations refuses an input field that it does not know.

### R-043 `git pull --rebase` With Local Commits Runs No Hook After a Merge

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W35 R0 P4 recorded this risk on 2026-11-27, with proof tests on git 2.47.1 on macOS. The Linux and Windows results come with the P4 evidence commit. W35 R0 P5 built the hook after a rewrite on 2026-11-28: with the installed hooks, `git pull --rebase` with local commits imports the pulled work file through `post-rewrite`. The [P5 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-git-hooks-in-setup) holds the test. | The hook review that setup shows names the git actions that reach no checkpoint. The owner accepts the open cases, or a later Wave removes them. The three-platform result of the P5 tests comes with the P5 evidence commit. |

**Issue**: Git runs the hook after a merge (`post-merge`) for `git pull` with a merge, for a pull that only moves the branch forward, and for `git pull --rebase` with no local commits. With local commits, `git pull --rebase` runs `post-checkout`, `post-commit`, and `post-rewrite`, and it does not run `post-merge`. So a hook after a merge alone misses the work files that such a pull brings.

**Why it matters**: `git pull --rebase` is a common setting. Without a second hook, the store would not have the pulled work files after the pull, and no line would say so.

**Recommendation**: Install the hook after a rewrite beside the hook after a merge. Let both run the checkpoint also while git still shows its merge or rebase state, because they run at the end of the action.

**To close**: P5 installs the hook after a rewrite, the three-platform run proves the facts on Linux and Windows, and the owner accepts the open cases or a later Wave removes them.

**What W35 R0 does**: The proof tests in `packages/cli/tests/w35-r0-p4-git-hook-facts.test.ts` and `packages/cli/tests/w35-r0-p4-hook-checkpoint.test.ts` stay in the suite. They prove these covered cases:

- `git pull --rebase` with local commits: `post-rewrite` runs one time, with the argument `rebase`, as the last hook of the action. The rebase folder of git is still there. A checkpoint that this hook starts imports the pulled work file.
- An amended commit: `post-commit` and `post-rewrite` run, so the checkpoint runs two times.
- During the rebase, each `post-commit` and `post-checkout` run sees the rebase folder. So the rule for git in the middle of an action stops them, and only the hook after the rewrite imports.
- A revert. `post-commit` runs with no state mark for a revert of one commit, and with only the `sequencer` folder for each commit of a revert of two. The rule does not stop those runs, so the hook after a commit runs the checkpoint. `REVERT_HEAD` in the rule stops no hook run of a revert: git removes that file before it runs the hook.

**What W35 R0 does not remove**: In these cases no trigger reaches the checkpoint. The reminder line of the next Make Docs command and the next commit cover them.

- A cherry-pick with no conflict, of one commit or of more. `post-commit` runs for each commit, and each run, also the last one, sees `CHERRY_PICK_HEAD`. So the rule for git in the middle of an action stops every one of those runs, and git runs no other hook of the four at the end. With this rule, such a cherry-pick never syncs through the hook after a commit. Proof tests show it for one commit and for two. The one exception: the commit that ends a stop for a conflict sees no `CHERRY_PICK_HEAD`, and the hook runs the checkpoint there.
- `git am`. A proof test with two patches shows that none of the four hooks runs.
- `git reset --hard` to another commit. A proof test shows that no hook runs.
- A rebase that rewrites no commit, such as a rebase of a branch that is already up to date. No test of this phase covers it.
- `git stash pop` and `git stash apply`. No test of this phase covers them.

### R-044 A Hook Can Find the `make-docs` Command and Still Not Start It

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W35 R0 P4 found this on 2026-11-27, in the proof of how a hook finds the command. W35 R0 P5 built the block on 2026-11-28 with two recorded paths: the `node` program and the Make Docs command file. The block starts the recorded command file with the recorded `node` program. The fixes after the independent review of P5 set this order, as a proposal: the recorded command runs first, and the block uses `make-docs` from PATH only when the recorded file or the recorded `node` program is gone. So an older `make-docs` on PATH cannot run in place of the version that wrote the block. The block also adds the folder of the recorded `node` program to the end of PATH for the call. The owner accepted this built proposal on 2026-12-07. | The recorded paths can go stale. The hook then does nothing and says nothing, the hook review says so, and `make-docs setup --git-hooks` records them again. The [P5 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-git-hooks-in-setup) holds the tests. |

**Issue**: Git runs a hook with the environment of the git process, and an app that starts git can pass a short PATH. A PATH lookup then finds no `make-docs` command. A path that setup recorded in the block finds the command file. But the command file that a global install writes starts `node` by name. With a short PATH that has no `node`, the command file is found and cannot start.

**Why it matters**: The hook then does nothing, and it says nothing, because a hook never fails a git action and prints nothing when it cannot run. A person who commits from such an app gets no sync after a commit and no line. Only the reminder of the next Make Docs command in a terminal covers it.

**Recommendation**: P4 recommended that the block looks up the command on PATH first, and then uses the recorded path. The review of P5 found that an older `make-docs` on PATH then runs the checkpoint with no wait limit, or fails on the event. So the block of P5 uses the recorded path first, and then PATH. For the call, it adds the recorded folder of the `node` program to the end of PATH, so the person's own PATH still wins for each other program. The block hides the error output of a command that cannot start, and it exits 0.

**To close**: P5 builds the block with a choice for this case, a test proves it on each platform, and the hook review that setup shows names what remains.

**What W35 R0 does**: A proof test in `packages/cli/tests/w35-r0-p4-hook-checkpoint.test.ts` shows both sides on macOS: with a short PATH the recorded command file is found and does not start, the hook prints nothing and exits 0, and with the folder of `node` added for the call the checkpoint imports the work file.

**What W35 R0 does not remove**: A recorded path is the path at the time of setup. When a person moves or updates the `node` program or the command with a version manager, the recorded path can point to nothing. The hook then runs `make-docs` from PATH, or does nothing when none is there, until the person runs `make-docs setup --git-hooks` again. A recorded command that still exists and is older than the command on PATH keeps running until then, and repeat setup names a newer block as ready.

### R-045 A Hook Does Nothing in a Work Tree That Is Not Bound to the Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W35 R0 P4 found this on 2026-11-27, in the two-worktree proof. W35 R0 P5 kept the form on 2026-11-28: in a work tree that is not bound, each hook exits 0 and prints nothing. The owner accepted this built proposal on 2026-12-07. | The hook review that setup shows names the limit and the command `make-docs project checkout apply`. The [P5 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p5-git-hooks-in-setup) holds the test. |

**Issue**: Every work tree of one clone shares one hooks folder, so a hook that setup installs through one checkout runs in each work tree. But each work tree is its own checkout for the Store, and a second checkout of a project binds only through `make-docs project checkout apply`. In a work tree that is not bound, the checkpoint syncs nothing. A trigger run there prints nothing and exits 0.

**Why it matters**: A person can think that the hooks keep the store current in each work tree. In a work tree that is not bound, a commit changes work files and the store does not get them, with no line from the hook.

**Recommendation**: Say in the hook review that the hooks act only in a bound checkout, and name the command that binds a work tree. A direct run of the checkpoint already says that the checkout is not bound and names the next step.

**To close**: The hook review names the limit, and the owner accepts it or a later Wave binds a new work tree of a bound clone by itself.

**What W35 R0 does**: A proof test in `packages/cli/tests/w35-r0-p4-hook-checkpoint.test.ts` shows that the plain binding step refuses a second work tree of one project, that the checkpoint there syncs nothing and exits 0, that a trigger run prints nothing, and that the work tree binds as a separate checkout.

**What W35 R0 does not remove**: This Wave does not bind a work tree by itself. W22 R2 works on checkout adoption, and this Wave does not touch its files.

### R-046 A Git Hook Does Nothing When Its Shell May Not Use the Store

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | An access run of W35 R0 P4 found this on 2026-11-27, inside the command shell of one agent tool. W35 R0 P5 decided the form of the hook on 2026-11-28 as a proposal: the hook prints nothing and exits 0. The owner accepted this built choice on 2026-12-07. On 2026-11-28 the owner decided that git hooks run in the background and print nothing in every case, with a foreground fallback where a background process cannot survive. That decision covers the output of a hook. It does not give the reach back to a shell that may not use the Store. | The hook review that setup shows names the limit. The owner accepted the built limit on 2026-12-07. A later Wave may give the person a sign. |

**Issue**: A git hook runs with the rights of the process that started git. The Store is in the home folder of the person. When an agent commits from a command shell that may not write the Store folder, the checkpoint that the hook starts ends with a typed Store result and exit code 1. The same holds for a short time while another process holds the Store: a background run of a hook waits 5 seconds and then gives up, and a run in the foreground fallback waits 1 second.

A second case belongs to the same reach since the background mode: a command shell that stops each process that a command started. There the background checkpoint of a hook is stopped before it syncs. The next hook run finds that the last background run did not end, and it runs the checkpoint in the foreground. A hook cannot know this before its run, so the first hook run in such a shell syncs nothing.

**Why it matters**: The design gives the git hooks a reach that needs no agent memory and no agent tool support. Where the shell of an agent may not use the Store, that reach ends, and no line says so at the commit. The work file stays out of the store until a checkpoint with Store access runs.

**Recommendation**: Keep the hook quiet. A hook that prints a Store error at each commit of a restricted shell would add noise to every such commit, and the agent there cannot fix it. The file is not lost: the next checkpoint with Store access imports it, and `make-docs work status` and the reminder line count it as waiting. A person who looks for a fault reads the file of the last background run in the Store folder, which holds the Store result, or sets `MAKE_DOCS_HOOK_DEBUG=1` for one git command and sees the Store result of a foreground run.

**To close**: The owner accepts the quiet form, or chooses a sign for this case.

**What W35 R0 does**: A test in `packages/cli/tests/w35-r0-p5-git-hook-block.test.ts` shows that a commit with the installed hooks exits 0 and prints nothing when the shell may not write the Store folder, and that the next checkpoint imports the file. A second test shows the debug switch. The tests in `packages/cli/tests/w35-r0-p5-hook-wait-limit.test.ts` show the case of a held Store. The tests in `packages/cli/tests/w35-r0-p5-hook-background.test.ts` show the case of a background run that was stopped: the next hook runs the checkpoint in the foreground and syncs, and the hook after it uses the background again.

**What W35 R0 does not remove**: No run tested the real Store inside an agent tool, by the rule of this Wave. No run used the command shell of each agent tool, on each platform. The proof of the background mode inside each agent tool is prepared and waits for the orchestrator. The first hook run in a shell that stops the background checkpoint syncs nothing, and no line says so there.

### R-047 The Time That a Git Hook Adds Grows With the Work Files, and No Rule Bounds It

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The independent review of W35 R0 P5 found this, and the fixes after that review measured it as a side measure. No decision is recorded. The owner decided on 2026-11-23 "fast path: not now", with a look again at about 900 work files, and chose the exact check on 2026-11-27. This entry states the cost of that choice for a git hook, for the owner to see. On 2026-11-28 the owner saw this cost and decided that git hooks run in the background, with a foreground fallback (OD-P5-1 to OD-P5-5). That decision takes the cost off the git action in the background mode. It records no decision on the cost in the foreground fallback or on a fast path. | The owner reads the tables in the [P5 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-new-measurements) and accepts what stays open, or opens the fast path question again. |

**What the background mode changes**: a git hook now starts the checkpoint in the background and returns. A side measure of W35 R0 P5 with the built block gave 56 ms to 59 ms added to a commit from 100 to 2,000 work files, so the time that a hook adds to a git action no longer grows with the work files in that mode. [`PERF-007-R2`](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/04-git-hook-proofs.md#result-record-of-the-requalification) gave 59 ms for a commit on this repository.

**What stays open**: three things. First, the foreground fallback runs the checkpoint as the foreground hook did, so in a shell that stops background runs each git action after the first one takes the time of the table: about 0.25 seconds at 100 work files and about 2.2 seconds at 2,000, in the same side measure. Second, the work of the checkpoint still grows with the work files, and it now runs after git returned, so the store is behind a commit for that time: about 0.2 seconds at 100 work files and about 2.1 seconds at 2,000. Third, no rule bounds the work of a run, in either mode. The issue below is as it was written for the foreground hook of the first build, and it describes the fallback now.

**Issue**: A git hook runs the checkpoint in the foreground. With nothing due, the checkpoint still reads each file below `docs/work/` to find out that nothing is due. So each commit, each merge, each rewrite, and each branch change takes longer in a project with more work files. The wait limit of [PRD 52](52-work-store-and-work-queue.md) R-WORK-CHECKPOINT-14 bounds only the waits for the Store. No rule bounds the whole hook run.

**Why it matters**: A person feels the added time at each git action, and an amended commit runs two hooks. The side measure of P5 gave about 0.2 seconds for each commit at 100 work files and about 1.9 seconds at 2,000 work files of a real size, on one machine. The independent review measured more on its machine. A first sync in a commit takes longer still.

**Recommendation**: None is recorded here. The owner's decisions of 2026-11-23 and 2026-11-27 stand, and this phase adds no limit and no fast path.

**To close**: The owner accepts the cost for the git hooks, or decides a bound or a fast path in a later Wave.

**What W35 R0 does**: A git hook starts the checkpoint in the background, so the cost is off the git action in that mode. The hook review that setup shows says that the checkpoint takes longer in a project with more work files, that this time is not added to the git action, and that git waits for the checkpoint in the foreground fallback. The P5 evidence holds the measured tables of both modes.

**What W35 R0 does not remove**: The cost itself, which stays in the foreground fallback and as the time until the store has the file. The side measures are from one machine, with made-up work files, and they are not a result of `PERF-007`.

### R-048 The Hook Method of the Third Agent Tool Waits for a Real Run

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Closed | The title of this entry is from 2026-11-28. One real run exists since 2026-11-30, and the method is built. The entry now holds the parts of the contract that no run proved. The owner decided on 2026-11-27 that each of the three agent tools that setup supports gets a hook method (design OD-13, the answer to owner gate OG-7). The owner states that the hook support of GitHub Copilot CLI is the vendor's hook support for that harness, in preview. W35 R0 P6 stopped the work for this one tool on 2026-11-28, because the program of the tool is not on the maintainer machine. The owner answered the stop on 2026-11-30 (question RF-36): a real run of the 7 steps is made on a computer that has the program. The orchestrator made that run on 2026-11-30, with GitHub Copilot CLI 1.0.117 on macOS. W35 R0 P7 built the hook method from the record of that run on 2026-11-30. | The owner approved a second real run on 2026-11-30, for the machine place of the hook file. The orchestrator made it on that day: a hook file in `.copilot/hooks/` of the home folder ran at a session start and at the end of a turn, in a folder that is not trusted and that holds no hook file of its own. A later probe proved that `postToolUse` JSON guidance reaches the model after a shell call. Run H on 2026-12-08 UTC supplied one real session with the built three-entry method and a Store access finding. The owner accepted RF-73 and RF-78 as built on 2026-12-07: the built method remains `preview` with the stated gaps. The owner also asked for one real session with the built three-entry hook on a second macOS computer. Result: run H proved all three entries ran in one non-interactive macOS session, the `postToolUse` reminder reached the model after `bash`, and the importing hook used the temporary Store. R-048 is closed on that proof; OG-9 remains open for Wave closeout and release. The owner accepted RF-72 to RF-78 of the [P7 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-list-for-the-owner-of-p7). |

**Issue**: A hook method needs the real hook contract of its agent tool: the events, the configuration file, the entry form, the input, how the tool uses the output and the exit code, and the time limits. [PRD 30](30-plugin-substrate-and-workflow-bundles.md) R-ADMIT-1 asks for a real capability contract, and a page of documentation alone is not one. The real run of 2026-11-30 recorded part of that contract. It proved a hook file of a project in `.github/hooks/`, the file form, the events `sessionStart` and `agentStop`, the input of each event, that each event ran one time with exit code 0, and that the folder of the hook command is the project folder. It showed that the output of the hook at a session start does not reach the model. The second real run of 2026-11-30 proved a hook file for the whole computer, in `.copilot/hooks/` of the home folder, also in a folder that is not trusted. Run G proved that a machine-level `postToolUse` hook sends JSON `additionalContext` to the model after a shell call. Runs E and F proved that `userPromptSubmitted` output did not reach it. Run H proved a real session with the built hook and Store access for the importing hook on macOS. Still unproven: what the tool does with output at the end of a turn or an exit code other than 0, the numeric exit code of the inner checkpoint, time-limit behavior in a real session, an interactive session, Windows, a Linux real session, a custom tool home, whether a background process survives, a tool name other than `bash`, and a file-edit tool call.

**Why it matters**: The built method writes its file to `.copilot/hooks/` in the home folder. A real run proved that place on macOS. The session-start and turn-end hooks print nothing. The new post-tool hook can give the model the reminder from the read-only sync check. Run H proved that the built `postToolUse` hook sent the reminder to the model after `bash`, and that the importing hook used the temporary Store. No hook printed text directly to the user. Where the hook shell cannot use the Store, the importing hook remains quiet and imports nothing.

**Recommendation**: Keep the support status `preview` and name the remaining unproven limits. Run H met the owner's 2026-12-07 request for a real session with the built three-entry method on a second macOS computer. The setup review names run H and the remaining unproven parts since 2026-12-08.

**Resolution**: Closed by run H on 2026-12-08 UTC. It recorded one real built-hook session and the importing hook's access to the temporary Store. The machine place was proven in the second real run of 2026-11-30. The remaining contract limits stay visible in PRD 28 and this entry; they do not turn this one-session result into general support.

**What W35 R0 does**: [PRD 28](28-shared-agentics-installation-and-harness-exposure.md) R-HARNESS-23 names what the run proved and each part that no run proved. P7 built the method `checkpoint-hook` for the tool, with the setup input `--github-copilot-hook <none|checkpoint>`, one file that Make Docs owns alone, a hook run that prints nothing, the refusal on Windows, and the refusal with a custom home folder of the tool. The setup review names what real runs proved and each part that no run proved yet. The tests are in `packages/cli/tests/w35-r0-p7-third-tool-hook.test.ts`, each with a temporary home folder. The [record of the real run](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence/p6/third-tool-real-run.md) and the [P7 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-hook-method-of-the-third-agent-tool) hold the facts.

**What W35 R0 does not remove**: The remaining unproven parts listed in the issue. Run H was one real session on macOS, not a test of every platform, mode, timeout, or tool name. The automated tests ran on macOS only at the time of the earlier entry.

### R-049 The Hook Contract of an Agent Tool Is Proven on One Platform and One Version

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | W35 R0 P6 recorded the hook contract of Codex and of Claude Code on 2026-11-28, each with real runs on macOS: codex-cli 0.172.0 and Claude Code 2.1.332. The support status of the hook support of each tool is `stable`, by the feature list of the one tool and the documentation of the other. The limits below are findings of the builder. The owner accepted the stated limits on 2026-12-07. This entry stays Open until release. | Keep the limits visible; later runs on Linux and Windows or with other versions may change the support status (question RF-43 of the [P6 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-list-for-the-owner-of-p6), and reviews [RF-59 on Windows recovery](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-windows-ci-repair)). |

**Issue**: A hook entry lands in a file that an agent tool reads with its own rules, and those rules belong to the vendor. Six limits follow.

- One platform. Each real run was on macOS. Linux has no run. The entry starts `/bin/sh` with POSIX shell text, so it is expected to work there, and no run shows it.
- The shell. Real sessions of 2026-11-28 recorded the process that ran a hook command. Claude Code 2.1.332 ran it with `/bin/sh -c`. codex-cli 0.172.0 ran it with `/bin/zsh -c`, which is the login shell of the person on the maintainer machine. So one tool gives the command to the shell of the person. The entry command asks that shell only to start `/bin/sh` with four arguments in single quotes. Tests ran the entry through `sh`, `bash`, `zsh`, `dash`, `ksh`, `csh`, and `tcsh`. No run used `fish` or another shell, because none is on the maintainer machine.
- Facts from documentation only. No run shows the start source `resume` of the session start matcher. No run shows what each tool does when a hook reaches the time limit of 30 seconds of the entry.
- Windows. No run shows how an agent tool runs a hook command on Windows. Setup refuses installation and repair there. RF-59, accepted by the owner on 2026-12-07, sets the recovery boundary: close an unfinished hook record without changing settings, report the platform limit, and permit `none` to remove only an exact receipt-proven entry. An entry copied from another computer without a matching local receipt needs removal by hand. This is built and tested with the platform seam; it proves no execution of a hook by an agent tool on Windows. See [P6 Windows CI repair](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#p6-windows-ci-repair).
- One version of each tool. A vendor can change an event name, the entry form, or the meaning of an exit code. The adapter then writes an entry that the tool ignores or reports. Make Docs learns of that only from a new run.
- The trust step of Codex. Codex runs a new or changed hook only after the person reviews and trusts it in Codex. Until then the installed hook does nothing, and Codex says at its start that a hook needs review. Setup says so in its review and in its result. Each repair that changes the entry needs the trust step again.
- The recorded paths. The entry holds the full path of the `node` program and of the Make Docs command file of the run that wrote it. When one of them is gone, for example after a change of the `node` version, the hook does nothing and says nothing. The machine review of each `make-docs setup system` run reports an installed hook whose programs are gone, and the next run with the hook input repairs it. Nothing tells the person between two setup runs.
- The file form. Make Docs changes the file as text and reads it as strict JSON. A file with a comment, or with one key two times in one object, blocks the method and stays as it is.

**Why it matters**: A person can believe that the hook works when it does nothing: before the trust step, after a `node` change, or after a change of the tool. A hook that does nothing is quiet by design, so no line at the session start says so.

**Recommendation**: Keep the hook method an explicit choice with these limits named in the setup review, as built. Run the two real sessions again when a new major version of a tool arrives. Add runs on Linux before the method is called proven there.

**To close**: The owner accepted the limits on 2026-12-07. Close at release; a later Wave may add runs and a check that says when an installed hook does nothing.

**What W35 R0 does**: The setup review names the tool version and the platform of the real run, says that Linux and Windows have no proof, and names the trust step of Codex. Setup refuses the method on Windows. Tests in `packages/cli/tests/w35-r0-p6-agent-hook-method.test.ts` and `packages/cli/tests/w35-r0-p6-setup-agent-hooks.test.ts` hold the entry form, the drift report, the repair, and the refusal.

**What W35 R0 does not remove**: No run on Linux or Windows. No run with another version of a tool. No run of an interactive session that a person started by hand: each real session was a non-interactive session that the builder started. Only the review of a `make-docs setup system` run tells a person that the programs of an installed hook are gone. No check runs by itself, and no check sees a hook that does nothing for another reason, such as the trust step.

### R-050 A Hook Run of an Agent Tool Reaches the Store Only Where Its Process May Use It, and Its Cost Comes at Each Session and Turn

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The owner decided on 2026-11-28 that the hook of an agent tool runs the checkpoint in the foreground and that its output may be shown to the agent or the person. The wait limit, the short form, the test for changed work files, and the quiet end are proposals of W35 R0 P6. The owner accepted the built proposals on 2026-12-07. This entry stays Open until release. | The accepted choices are RF-38 to RF-42 and RF-45 of the [P6 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-list-for-the-owner-of-p6). |

**Issue**: A hook run has the rights of the process that the agent tool starts for a hook. In the two real sessions of W35 R0 P6 that process could write the temporary Store, and the checkpoint imported. No run used the real Store, by the rule of this Wave. An access run of W35 R0 P4 showed that the command shell of an agent tool can be stopped from writing the Store folder (register entry R-046). Where the hook process may not use the Store, or while another process holds the Store for more than the bound of 1,000 ms at a wait, the hook run prints nothing and ends with exit code 0.

Three more facts belong here. First, the cost: a session start always runs the checkpoint in the foreground, which took about 0.4 to 0.5 seconds at 470 work files in the P5 measurements, and more in a project with more work files. No rule bounds the work of the run. A turn end runs the checkpoint only when a work file changed, and a turn end with no change took about 0.05 seconds in the maintainer repository, with 1,359 files below the two work folders, as a side measure. Second, the test for changed work files reads the name, the size, and the change time of each file. A change that keeps all three is not seen until the next session start. Third, at a turn end neither proven tool gives the output of a hook to the agent, unless the hook blocks the end of the turn, which this hook never does. So the message of a turn end is for the person.

**Why it matters**: The hook of an agent tool is the one hook that runs in the foreground and can show a line to an agent. A person can expect that it always syncs and always tells the agent. It syncs only with Store access, it tells the agent only at the session start, and it adds its time to each session start.

**Recommendation**: Keep the hook quiet where it cannot work, as for the git hooks: the agent there cannot fix the access, and the file is not lost. Keep the bound of 1,000 ms and the test for changed work files, so a turn with no work file change costs almost nothing. `make-docs work status` and the reminder line still count each waiting file.

**To close**: The owner accepted the built proposals on 2026-12-07. Close at release; a later Wave may add a sign for the case with no Store access.

**What W35 R0 does**: Tests in `packages/cli/tests/w35-r0-p6-agent-hook-run.test.ts` run the exact command of the hook entry and show the quiet end with no project, no Store, no command file, a broken project config, and a held Store, the short form at each event, and that a turn end with no changed work file starts no checkpoint. The P6 evidence holds one real session of each tool.

**What W35 R0 does not remove**: No run with the real Store inside an agent tool. No measurement of the hook cost as a performance result: Performance Testing of this phase is `not-needed-now`, and the times above are side measures. The cost of the session start grows with the work files, as register entry R-047 says for the foreground run of a git hook.

### R-051 A Failed Connection Method Can Lock Machine Setup, and a Later Run Can Install a Method That It Did Not Select

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The independent review of W35 R0 P6 found this fault in the new hook method on 2026-11-28, and the fix pass removed it there. The fix pass then ran the same two cases against the connection methods of `main` at `b50f9d49`, in temporary folders, and found the fault there too. The second independent review confirmed it with a CLI built from `main`: the facts below are exact, and the fault is in the released version 2.1.0. W35 R0 P6 did not change the connection methods. The owner chose on 2026-11-30 to fix the released fault in the connection methods in this Wave, in Phase 7. It ships in 2.1.1. W35 R0 P7 built the fix on 2026-11-30. The owner accepted the built fix on 2026-12-07. The entry remains Open until Wave closeout and release. | The acceptance of the phase and release, after the independent review of [W35 R0 P7](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/07-acceptance.md#stage-6---the-fix-for-a-failed-connection-method) Stage 6 (T25 to T28), which passed on 2026-11-30 after its listed fixes. Then this entry closes. The owner accepted the built settle-step details, RF-64 to RF-69, on 2026-12-07; see the [P7 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-list-for-the-owner-of-p7). |

**Issue**: Machine setup saves a pending machine operation before it writes a native file. When the write fails, nothing ends that record. The facts of the runs on `main`, each with a temporary home folder and a temporary Store:

- Case 1, the file changes between the review and the apply. Codex `command-rules`: the apply ends with `recovery` and "Native configuration changed after review". Each later run for that project ends with `recovery` and the same reason, with the method `command-rules` and with the method `none`, with no end. `mcp` of Codex and of Claude Code: the same, with the reason "The pending MCP host entry differs from the reviewed change".
- Case 2, the folder of the file cannot be written at the apply, and can be written later. Codex `command-rules`: the first run ends with `recovery`. The next run, with the explicit method `none`, ends with `configured`, reports the selection `command-rules`, and writes the rules file. So a run that selected no method installed one. Codex `mcp`: the next run ends with `recovery` one time, closes the record, and installs nothing.
- Claude Code `permission-rules` is blocked before any pending record today, so it does not reach the fault.

**Why it matters**: A person who gets "run setup again" can run it for ever with no way out except a repair of the Store. In case 2 a person who then chooses `none` gets command rules that give an agent tool Store access. The severity is high and the reach is narrow: the fault needs a write that failed first, and then it gives an agent tool Store access that the person did not select.

**Recommendation**: Give the connection methods the rule of the hook method: a failed apply ends its pending record when the file did not change, and a later run finishes a written change only with the same explicit method, and takes it out otherwise.

**To close**: A later phase changes the connection methods and adds the two cases as tests, or the owner accepts the fault with a named way out. W35 R0 P7 did the first on 2026-11-30.

**What W35 R0 does**: The hook method has the rule, with tests for both cases in `packages/cli/tests/w35-r0-p6-setup-agent-hooks.test.ts`. A run of machine setup in each folder settles a pending hook change first, so it does not block a connection method. One case is left: while another process holds the Store, the run cannot close the record, changes no file, and ends with `recovery`, and the next run settles the change. The [P6 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-connection-methods-on-main) holds the runs on `main`. P7 Stage 6 gave the connection methods the same rule ([PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-26). A failed apply ends its pending record in the same run when the native file did not change. The next run settles a record that stayed, before its review: it finishes a written change only with the same explicit method for the same tool, takes it out otherwise, and writes nothing from a record whose change is not in the file. A run with the method `none` never installs a method. The tests are in `packages/cli/tests/w35-r0-p7-connection-method-recovery.test.ts`, with both cases of this entry for Codex `command-rules`, Codex `mcp`, and Claude Code `mcp`. The [P7 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-fix-for-the-connection-methods) holds the cause and the results.

**What W35 R0 does not remove**: Six things are left. The sixth is from the fix after the independent review: when an unfinished change replaced an older `mcp` entry, such as a key replacement, and the next run does not select `mcp`, setup cannot put the older entry back, because the record holds no connection key. It takes the Make Docs entry out whole and names the command that installs it again. The owner chose this behavior on 2026-11-30 (RF-79). The tool has no Make Docs connection until then. First, while another process holds the Store, a run cannot close the record. It changes no file and ends with `recovery`, and the next run settles the change. Second, when the file holds an entry that is not the reviewed one, setup closes the record, changes no file, and names the file. A person must then review that entry by hand, and a later plan for the same method is blocked until the entry is gone, because no receipt covers it. In case 1 this happens for Codex `command-rules`, where the whole rules file is the entry. Third, for the method `mcp`, a record with no written change ends the next run with `recovery` one time, as before this fix. Fourth, a run that finishes a written change ends there, and a hook input of that run did not run. Fifth, the settle step takes an entry out before the review and asks no question, also in an interactive run, because it only takes back a write of setup that no completed run confirmed. The permission rules of Claude Code are blocked before any pending record today, so no test reaches the settle step for that method, and for it only an unchanged file counts as "not written". A run in each project folder settles the record, and the line names the folder of the first run (proposal RF-80). The input checks of a run come before the settle step (proposal RF-81). The tests ran on macOS. Linux and Windows wait for the pull request run.

### R-052 A Hook Entry Lives in a File of the Person, With Limits That Setup Cannot Remove

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The two fix passes of W35 R0 P6 built the rules below on 2026-11-28 as proposals RF-46 to RF-58. The owner accepted the built proposals on 2026-12-07. This entry stays Open until release. | The accepted choices are in the [P6 evidence](../work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence.md#the-list-for-the-owner-of-p6). |

**Issue**: The hook entry is in a settings file that the person and the agent tool also write. These limits follow.

- A group with two handlers. Make Docs finds its hook group by the text `MAKE_DOCS_AGENT_HOOK_RUN=` in a command. When the person adds a handler of their own to that group, the group still counts as the Make Docs group. With a receipt, setup reports that the entry changed after its receipt, and it neither repairs nor removes it. With no receipt, setup refuses the install and removes nothing. Setup never takes the handler of the person out.
- A lost Store. The receipt is in the Store. When the Store is gone, the entry stays in the file and still runs. The input `none` then removes nothing, and the input `checkpoint` is refused. Each of the two results holds the line for the removal by hand: the path of the file, and the instruction to delete, in the lists `hooks.SessionStart` and `hooks.Stop`, each hook group whose command holds `MAKE_DOCS_AGENT_HOOK_RUN=`. After that, the input `checkpoint` installs the hook with a receipt.
- A removal after a change. When the person changed the file after setup, the removal leaves each list and object in the file, also an empty one that the entry made, and a line break that the install put into a list that was empty. A receipt does not record which list or object setup made. A removal after a repair, with no other change, gives the file back byte for byte, because the receipt of a repair carries on the fingerprint of the file from before the first install.
- A folder that setup made. A removal of a file that setup made leaves the folder of the file, also when setup made that folder.
- A hook run with a work file that cannot be read. Such a run prints nothing and writes its mark, by the same rule as a trigger run of a git hook: a file that cannot be read is not "due". So the next turn end starts no checkpoint, and only `make-docs work status` and a direct checkpoint name the file.
- The marks. Nothing removes a mark file below `agent-hook-runs/` in the Store folder before Store removal, and `setup store check` and `setup store clean` do not read the folder. The open owner choice of W35 R0 P5 about the hook run files in the Store check and clean (proposal RF-23) would cover this folder too.
- Refused files. A file with a byte order mark, a read-only file, a file with more than one name, which is a hard link, a file with more than 200 lists and objects one inside the other, and a file or a folder of the file that is a symbolic link are refused. A link is common where a person keeps settings files in one folder for all computers. The refusal names the link and the next step, and setup writes nothing.
- The permission bits. The hook method keeps the bits of a file that exists. The connection methods still give each file that they write the mode 0600, also a file that had another mode. The `permission-rules` method of one tool writes the same settings file as the hook method.
- Many work files. The test for changed work files at a turn end reads at most 20,000 entries below the work folders. With more, each turn end runs the full checkpoint.

**Why it matters**: A person can expect that `none` always removes the hook, and that a settings file behind a link works as any other file.

**Recommendation**: Keep the refusals: a wrong write into a settings file of the person costs more than a hook that is not installed. Record in a later phase which list and object an install made, so a removal after a change can take them out.

**To close**: The owner accepts the limits as named, or names the ones that a later phase must remove.

**What W35 R0 does**: Tests in `packages/cli/tests/w35-r0-p6-agent-hook-method.test.ts` and `packages/cli/tests/w35-r0-p6-setup-agent-hooks.test.ts` hold each refusal with its reason, the permission bits, the removal after a change, and the line for the removal by hand. A property test gives 300 generated files of each tool back byte for byte with the same mode.

**What W35 R0 does not remove**: Each limit above.

### R-053 Evidence Current-View Findings and History Totals Grow With Event Volume

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Decision #29, 2026-12-09: PERF-008 stays `revise`, but the residual growth is outside the bounded history-page path. No P6 or P7 change is needed; P7 stays closed. | Make Docs maintainers own later investigation of current-view reads with many open findings and history `count(*)` totals, under a fresh finite performance authorization. This risk is not a product latency target or a P8 release gate. |

**Issue**: [PERF-008](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-evidence-export-and-import.md#perf-008-work-evidence-event-growth-and-history-reads) retained 1,080 samples over two passes at 100, 1,000 and 10,000 synthetic events. After decision #27's SQL paging correction, full-operation history median ranges were 15.07–21.20 ms, 17.19–23.97 ms and 54.81–90.56 ms respectively. Those operation timings include Store opening and the history `count(*)` total; they are not timings of the bounded page query alone. Current-view median ranges were 16.27–24.87 ms, 16.48–23.34 ms and 51.80–66.30 ms across the same steps. Decision #29 attributes the remaining growth to current-view reads with many open findings and history totals, not to the bounded page query; the retained timings measure whole operations, not separate component timers. [Packet, raw timings and result](../work/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/evidence.md#p8-evidence-export-and-import-admission) record the one-machine scope, spread and retained outliers.

**Why it matters**: Larger evidence histories and open-finding sets can make current evidence and total counts slower even when a history page selects at most 50 rows in SQL.

**Recommendation**: Keep the implemented P7 paging, page size and P6 indexes. Under decision #29, treat the remaining growth as this owned risk, not a new P6/P7 task. Any later inquiry must separate current-view/finding work, count totals, Store opening and page-query costs before choosing a remedy; do not infer a product threshold from this characterization.

**To close**: The maintainer owner accepts the bounded residual cost explicitly, or separately scopes and validates a remedy under a new finite authorization. Preserve the PERF-008 evidence and decision #29 lineage.

### R-054 A Changed Prepared Layout Has No Recovery Command

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Decision #37, 2026-12-09: retain the refusal to replay a tampered prepared layout or one whose managed file was deleted. | Owner: deferred MD-9 recovery work, outside W36. Interim: restore the changed or deleted files by hand. |

**Issue**: A prepared layout whose saved byte proof no longer matches can leave the person without a command that clears the pending operation: status points to apply, apply refuses, rollback refuses, and setup blocks.

**Why it matters**: The refusals protect changed files, but their commands do not provide a way out of the pending state.

**Recommendation**: The deferred MD-9 recovery work owns a supported exit that preserves the changed files and saved evidence. Until then, restore the changed or deleted files by hand to the saved state before retrying the reviewed command.

**To close**: MD-9 provides and proves a non-looping recovery command for tampered layouts and deleted managed files, without overwriting unreviewed content.

### R-055 An Older `make-docs update` Can Still Fail for Some People

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | Accepted on 2026-12-15 with the plan. Make Docs cannot change a version that is already installed. | W38 R0 P4 and P5. |

**Issue**: 2.1.2 `update` installs the new tool and stops. 2.2.1 `update` refuses on a schema version 9 Store. 2.1.2 `update` refuses on a schema version 10 Store.

**Why it matters**: A person who knows only the old command can stop there.

**Recommendation**: Put `npx -y @brucewaynedecoy/make-docs@latest update` first in the README files, the release notes, the upgrade guide, and the deprecation text of 2.2.1.

**To close**: Cases A18, A65, and A69 pass.

### R-056 A Search for Copies Can Leave a Test Folder

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The fixed search folders come from one list that a test can replace. | W38 R0 P1 T1, before any finder code runs in a fleet. |

**Issue**: The search for copies of the tool looks in fixed system folders, such as both Homebrew folders. An isolated home and PATH do not change those folders. A test run of `update` could then find and change a real copy on the computer of a maintainer.

**Why it matters**: A test must never change a real install.

**Recommendation**: Build the replaceable list first. A fleet run with no list stops.

**To close**: Case A70 passes.

### R-057 One Yes Changes Many Projects

| Status | Decision | Follow-Up |
| --- | --- | --- |
| Open | The allowed changes are a short list, and each project is checked again right before its write. | W38 R0 P3 and the owner gate OG-1. |

**Issue**: One wrong rule can now change every project on a computer.

**Why it matters**: The person sees one screen and cannot open every file first.

**Recommendation**: Keep [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-8 narrow. The owner looks at the real read-only lists before any write code runs.

**To close**: Cases A23 to A38 and A50 pass, and the owner did gate OG-1.

## W37 CI timing risk and owner decision

**Waiver expired • major • reproduced.** The repository owner must renew the bounded waiver for `ffd57de0` and the current PR #82 head before merge. That decision is pending.

On 2026-12-14 the repository owner granted a [bounded PERF-009 waiver](../work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md#waiver-record) for dispatch elapsed time only at `58d24a01` and `6e466381` (workflow digest `sha256:630623eebe9bb56b1c7d01d4dffb3a0c907d9bd84e114cabef921296d6692064`). Windows Track A finished at 320 s during a capacity incident. A clean first attempt on the same commit took 380 s against the strict <300 s target. The historical outcome was `waived`.

The owner accepted approximately 4.5–6.3 minutes for full three-OS Platform safety with 100% of the test inventory retained (213 Linux files, 38 safety files each on Windows and macOS, installed-package proofs and dispatch W36 Track A on all three). The cap of two simultaneous macOS runners reduces exposure to GitHub arm64 pool timeouts. Correctness, durability, safety, security, privacy, accessibility, portability, cost, maintainability and the fixture seam remain intact.

The original waiver was set to expire on the next material change to `.github/workflows/platform-safety.yml`, runner images or test inventory, or when the owner authorized requalification. The waiver expired when `ffd57de0` deferred `--source-matrix` certification from `installed-package` to `compare-installed-package`. The new workflow digest is `sha256:86e46973013a955b2313a02d469fa4d25a206ae34210b08367a70f86455a7d7b`. Runner topology, shard counts, workers and the CLI test file inventory stayed unchanged.

PR #82 run [49397222713](https://github.com/brucewaynedecoy/make-docs/actions/runs/49397222713) on `ffd57de0` completed with `success` on [attempt 2](https://github.com/brucewaynedecoy/make-docs/actions/runs/49397222713/attempts/2). All 16 PR jobs passed. On [attempt 1](https://github.com/brucewaynedecoy/make-docs/actions/runs/49397222713/attempts/1), 13 jobs passed, but GitHub cancelled the macOS installed-package job after 15 minutes in the external arm64 queue. Comparison and the merge gate then failed.

Detect took 8 s and Build took 29 s. The four Linux shards took 180–254 s, the four Windows contract shards took 193–241 s and the macOS contract took 306 s. Installed-package jobs took 58 s on Ubuntu, 217 s on Windows and 66 s on macOS after the retry. `Compare installed-package evidence` verified the deferred `--source-matrix` certification in 13 s. `PR merge gate` took 3 s. The PR omitted dispatch-only Track A and did not requalify PERF-009.

GitHub Free allows 20 simultaneous jobs including five macOS jobs. Each package PR can demand 12 slots including two macOS runners. Two overlapping PRs can queue at 24 requested slots even with only four Macs. External arm64 capacity can also cancel a job before execution. Windows host speed varies even with warm caches. Check [queue and execution times](../work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md#timing-log) separately before attributing delays to code.

[PERF-010](../work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md#perf-010) is `revise`. Serial verification, publishing and uncached install costs add an estimated 75–100 s to the slowest Linux shard. The projected 285–370 s spans the guardrail. The expired PERF-009 waiver covered dispatch timing alone. The maintainer will measure verification through staging on the next published release after v2.2.0. [PERF-011](../work/2026-12-14-w37-r0-under-5-minute-ci-and-workflows/evidence.md#perf-011) supports keeping Store reuse under [PRD 38](38-global-store-and-project-state.md) with unchanged recovery guarantees. It establishes no user setup time target.

## Source Anchors

- [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md)
- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- `docs/designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md`
- `docs/plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md`
- `docs/designs/2026-08-28-human-experience-standard-and-intent.md`
- `docs/plans/2026-08-28-w20-r0-human-experience-standard-and-intent/00-overview.md`
- `docs/prd/49-human-experience-standard-and-intent.md`

- `docs/prd/45-deferred-obligation-governance.md`
- `docs/prd/46-naive-end-user-acceptance-testing.md`
- `docs/designs/2026-07-27-deferred-obligations-and-anti-orphan-governance.md`
- `docs/designs/2026-07-27-true-naive-end-user-acceptance-testing.md`
- `docs/plans/2026-07-30-w18-r15-deferred-obligations-and-naive-uat-governance/`
- `docs/assets/archive/history/2026-07-30-w18-r15-p1-prd-reconciliation.md`

- `README.md`
- `docs/prd/01-product-overview.md`
- `docs/prd/02-architecture-overview.md`
- `docs/prd/16-package-runtime-and-deployment-boundaries.md`
- `docs/prd/17-system-asset-materialization-and-local-bootstrap.md`
- `docs/prd/18-compatibility-classification-and-migration-safety.md`
- `docs/prd/06-template-contracts-and-generated-assets.md`
- `docs/prd/21-project-tool-directory-and-resource-tiers.md`
- `docs/prd/22-project-documentation-asset-model.md`
- `docs/prd/23-generated-document-metadata-and-lifecycle-handoffs.md`
- `docs/prd/24-project-configuration-and-convention-overlay.md`
- `docs/prd/25-typescript-runtime-cli-mcp-operation-boundaries.md`
- `docs/prd/08-skills-catalog-and-distribution.md`
- `docs/prd/28-shared-agentics-installation-and-harness-exposure.md`
- `docs/prd/34-playbook-authoring-contract-and-model.md`
- `docs/prd/30-plugin-substrate-and-workflow-bundles.md`
- `docs/prd/14-lifecycle-workflow-and-coverage-passes.md`
- `docs/prd/38-global-store-and-project-state.md`
- `docs/prd/36-playbook-packaging-compiler-and-harness-adapters.md`
- `docs/prd/35-run-playbook-state-machine-and-portability.md`
- `docs/prd/39-cli-command-model-and-operation-registry.md`
- `docs/designs/2026-06-27-run-playbook-orchestration-and-harness-capabilities.md`
- `docs/designs/2026-06-30-playbook-contract-and-model.md`
- `docs/designs/2026-07-01-run-playbook-state-machine.md`
- `docs/designs/2026-06-29-playbook-packaging-and-harness-adapter-registry.md`
- `docs/designs/2026-07-01-playbook-packaging-compiler-and-harness-adapters.md`
- `docs/designs/2026-07-01-playbook-and-package-conformance.md`
- `docs/designs/2026-07-01-global-store-and-project-state.md`
- `docs/designs/2026-07-01-cli-command-reorganization-and-operation-registry.md`
- `docs/designs/2026-07-03-playbook-authoring-ergonomics-and-cli-experience-remediation.md`
- `docs/designs/2026-06-19-package-and-deployment-boundaries.md`
- `docs/designs/2026-06-19-system-asset-delivery-and-materialization-contract.md`
- `docs/designs/2026-06-19-compatibility-audit-and-migration-disposition.md`
- `docs/designs/2026-06-19-template-package-and-dogfood-source-of-truth-contract.md`
- `docs/designs/2026-06-19-agent-harness-and-model-conformance-lab.md`
- `docs/designs/2026-06-19-tool-directory-system-and-custom-resource-tiers.md`
- `docs/designs/2026-06-19-new-docs-assets-playbooks-and-persona-model.md`
- `docs/designs/2026-06-20-generated-metadata-and-lifecycle-handoffs.md`
- `docs/designs/2026-06-20-configuration-and-convention-overlay.md`
- `docs/designs/2026-06-20-cli-separation-and-mcp-boundary.md`
- `docs/designs/2026-06-20-no-scripts-migration-and-skill-refactor.md`
- `docs/designs/2026-06-20-skill-purpose-registry-and-alternate-skills-manifest.md`
- `docs/designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md`
- `docs/designs/2026-06-20-playbook-contract-and-run-playbook.md`
- `docs/designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md`
- `docs/designs/2026-06-20-coverage-pass-extensions-and-adversarial-review.md`
- `docs/designs/2026-06-27-lifecycle-backup-state-and-agentics-pruning-correction.md`
- `docs/plans/2026-06-23-w10-r1-package-and-deployment-boundaries/00-overview.md`
- `docs/plans/2026-06-23-w10-r2-system-asset-materialization-contract/00-overview.md`
- `docs/plans/2026-06-23-w10-r3-compatibility-audit-and-migration-disposition/00-overview.md`
- `docs/plans/2026-06-23-w10-r4-template-package-dogfood-source-of-truth-contract/00-overview.md`
- `docs/plans/2026-06-23-w10-r5-agent-harness-model-conformance-lab/00-overview.md`
- `docs/plans/2026-06-23-w9-r2-tool-directory-system-custom-resource-tiers/00-overview.md`
- `docs/plans/2026-06-23-w9-r3-new-docs-assets-playbooks-persona-model/00-overview.md`
- `docs/plans/2026-06-23-w16-r1-generated-metadata-lifecycle-handoffs/00-overview.md`
- `docs/plans/2026-06-23-w16-r2-configuration-convention-overlay/00-overview.md`
- `docs/plans/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-overview.md`
- `docs/plans/2026-06-23-w16-r3-no-scripts-migration-skill-refactor/00-overview.md`
- `docs/plans/2026-06-23-w17-r1-skill-purpose-registry-alternate-skills-manifest/00-overview.md`
- `docs/plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md`
- `docs/plans/2026-06-23-w18-r1-playbook-contract-run-playbook/00-overview.md`
- `docs/plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md`
- `docs/plans/2026-06-23-w18-r3-coverage-pass-extensions-adversarial-review/00-overview.md`
- `docs/plans/2026-06-27-w17-r4-lifecycle-backup-state-and-agentics-pruning/00-overview.md`
- `docs/plans/2026-06-27-w18-r4-run-playbook-orchestration-and-harness-capabilities/00-overview.md`
- `docs/work/2026-06-27-w18-r4-run-playbook-orchestration-and-harness-capabilities/00-index.md`
- `packages/docs/README.md`
- `packages/skills/README.md`
- `packages/cli/package.json`
- `packages/cli/src/cli.ts`
- `packages/cli/src/rules.ts`
- `packages/cli/src/catalog.ts`
- `packages/cli/src/skill-registry.ts` (`loadSkillRegistry`, `loadEffectiveSkillRegistry`, `loadSkillRegistryFromPath`)
- `packages/cli/src/skill-resolver.ts` (`resolveSkillSource`, `resolveRemoteSkillSource`)
- `packages/cli/src/manifest.ts`
- `packages/cli/src/audit.ts`
- `scripts/copy-template-to-cli.mjs`
- `scripts/smoke-pack.mjs`
- `.make-docs/system/contracts/output-contract.md`
- `docs/designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md`
- `docs/plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md`
- `docs/designs/2026-08-12-performance-testing-guardrails.md`
- `docs/plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md`
- `docs/prd/48-performance-evidence-governance.md`
