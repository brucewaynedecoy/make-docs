# Make Docs PRD Index

## Purpose

This index is the entry point to the current authoritative Make Docs product requirements. The active set is organized by product capability and boundary. Plans, work backlogs, migrations, and editorial maintenance records are supporting evidence, not product authority.

The governing invariant is:

> `docs/prd/` describes the current authoritative shape of the product. It must never describe the editorial operation used to change that authority.

Numbering gaps are intentional. Existing product authorities retain stable numbers when other documents are consolidated or retired.

PRDs 20, 43, and 44 were retired from the active set by [W19 R6 P3](../designs/2026-09-14-static-harness-adapters-and-conformance-retirement.md). Git history remains the record of their former dynamic conformance, tuple-registry, scenario-kit, and lab-session contracts. Current harness support uses source-owned static adapters plus direct package, release, and installed-product checks under PRDs 10, 16, 28, 30, 36, 39, 48, and 50. PRDs 07, 24, 25, and 38 keep their existing setup, project-intent, Store-access, receipt, and recovery ownership.

The Store owns Make Docs installation and migration state under [PRD 38](38-global-store-and-project-state.md). The owner accepted the completed [W19 R3 interrupt](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-index.md), committed at `dabd0b36`, and the corrected [W19 R4 asset and Persona recovery](../work/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-index.md). D-031 and D-032 are closed.

The current [W19 R5 design](../designs/2026-09-09-first-party-skills-and-managed-adoption.md), [plan](../plans/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-overview.md), and [one-phase backlog](../work/2026-09-09-w19-r5-first-party-skills-and-managed-adoption/00-index.md) are complete and owner-accepted on 2026-09-09. W19 R5 is closed and D-005 is resolved. The corrected CLI installs Skills in standard agent locations; the retired private layer was removed through the reviewed public CLI. The owner requested the implementation commit; prior wrong-layout proof remains superseded. W20 and W21 remain paused; W20 P1/P2 remain accepted and P3 has not started.

The checkout-move and managed-block requirements target a 2.0.6 candidate. The [W22 R1 plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/00-overview.md) and [backlog](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/00-index.md) trace existing owners 07, 10, 15, 18, 24, 25, 38, and 39. PRD 02 remains architecture context; PRD 05 retains installation/profile constraints. The scoped PRD reconciliation passed independent gap review and Store-free authority validation. This is current product authority, not a claim that 2.0.6 is implemented or released. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) remains open until required installed proof passes.

The [W22 R2 backlog](../work/2026-11-13-w22-r2-portable-checkout-adoption/00-index.md) now includes the first sync after a 2.0.7 adoption. [D-051](03-open-questions-and-risk-register.md#d-051-first-sync-after-adoption-is-blocked) tracks the released gap. PRDs 05, 07, 15, and 18 own the current 2.0.8 patch requirements for kept-file trust and archive and assets router parity.

[52 Work Store and Work Queue](52-work-store-and-work-queue.md) owns the local, Store-backed record of work, its two-way repo copy under `docs/work/`, and the ready, claim, report, and close interface. [53 Factory Setup and Orchestration](53-factory-setup-and-orchestration.md) owns the opt-in factory: saved and proved agent tool setup, roles, workflow types, assignments, the human channel, and the escalation floor. Both are current product authority from the [work store design](../designs/2026-11-21-work-store.md) and the [factory design](../designs/2026-11-21-factory.md). Neither is implemented yet.

[54 Decision Authority and Operating Modes](54-decision-authority-and-operating-modes.md) owns how an owner delegates bounded choices to agents, how every answer, decision, and overrule is kept, and how often agents ask. Its requirements, and the setup, upgrade, evidence, and factory requirements that PRDs 07, 18, 28, 38, 52, and 53 add for the same accepted designs, are target requirements that are not yet implemented.

## Reading Order

1. Start with [01 Product Overview](01-product-overview.md), [02 Architecture Overview](02-architecture-overview.md), [03 Open Questions and Risk Register](03-open-questions-and-risk-register.md), and [04 Glossary](04-glossary.md).
2. Read the baseline product subsystems in order: [05 Installation, Profile, and Manifest Lifecycle](05-installation-profile-and-manifest-lifecycle.md), [06 Template Contracts and Generated Assets](06-template-contracts-and-generated-assets.md), [07 CLI Command Surface and Lifecycle](07-cli-command-surface-and-lifecycle.md), [08 Skills Catalog and Distribution](08-skills-catalog-and-distribution.md), [09 Dogfood and Maintainer Operations](09-dogfood-and-maintainer-operations.md), and [10 Packaging, Validation, and Release Reference](10-packaging-validation-and-release-reference.md).
3. Follow the current capability authorities relevant to the work. Use related-authority links in the document map to cross subsystem boundaries.
4. Read [49 Human Experience Standard and Intent](49-human-experience-standard-and-intent.md) when work creates or materially changes a result that people use, read, operate, maintain, review, recover, or rely on.
5. Read [50 Proportionate Testing and Human-Centered Validation](50-proportionate-testing-and-human-centered-validation.md) whenever work selects, expands, explains, gates, reuses, or asks a person to perform testing. It routes detailed Performance Testing to [PRD 48](48-performance-evidence-governance.md) and conditional Unassisted Goal Testing to [PRD 46](46-naive-end-user-acceptance-testing.md).
6. Read [45 Deferred Obligation Governance](45-deferred-obligation-governance.md) and [47 Persona Model](47-persona-model.md) when testing creates accepted future work or needs intended-audience and evidence-path resolution. Persona selection does not prove tester qualification.
7. Read [51 Backlog Review and Reporting](51-backlog-review-and-reporting.md) when work collects, interprets, presents, or recommends an order for project backlog records.
8. Read [52 Work Store and Work Queue](52-work-store-and-work-queue.md) when work records, syncs, selects, claims, or closes units of work. Read [53 Factory Setup and Orchestration](53-factory-setup-and-orchestration.md) when agents set up or run work through Factory workflows. Read [54 Decision Authority and Operating Modes](54-decision-authority-and-operating-modes.md) when an owner delegates choices to agents or sets how often agents ask.
9. Use plans and work backlogs only after the owning current PRDs establish the product contract.

## Document Map

| Slot | Document | Kind | Status | Related authorities | Current focus |
| --- | --- | --- | --- | --- | --- |
| `00` | [Make Docs PRD Index](00-index.md) | core | Current | All active PRDs | Navigation and ownership for the active authority set. |
| `01` | [Product Overview](01-product-overview.md) | core | Current | 02, 05-10, 14, 17, 21, 25, 30, 34-39, 45-51 | Product purpose, users, retained resource, Skill, testing, Human Experience, and backlog-review capabilities, reduced boundaries, and limitations. |
| `02` | [Architecture Overview](02-architecture-overview.md) | core | Current | 05-10, 16-19, 21-25, 28, 30, 34-39, 45-47 | Runtime zones, resource providers and typed operations, always-local router bootstrap, optional resource bodies, Global Store, configuration, and authority boundaries. |
| `03` | [Open Questions and Risk Register](03-open-questions-and-risk-register.md) | core | Current | All active PRDs | Confirmed drift, open questions, deferred obligations, and rebuild risks. |
| `04` | [Glossary](04-glossary.md) | reference | Current | All active PRDs | Canonical product and lifecycle terminology. |
| `05` | [Installation, Profile, and Manifest Lifecycle](05-installation-profile-and-manifest-lifecycle.md) | subsystem | Current | 06-09, 15, 17, 18, 21, 24, 38 | Selection identity, resource projection, reviewed file changes, Store-owned installation records, conflict handling, and lifecycle safety. |
| `06` | [Template Contracts and Generated Assets](06-template-contracts-and-generated-assets.md) | subsystem | Current | 05, 09, 10, 17, 21-25, 48-50 | Upstream template authority, peer contracts/prompts/references/templates, unconditional bootstrap and on-demand asset routers, optional resource bodies, Human Experience and testing resources, selected assets, and generated files. |
| `07` | [CLI Command Surface and Lifecycle](07-cli-command-surface-and-lifecycle.md) | subsystem | Current | 05, 17, 21, 25, 39 | Public resource, project-surface, setup, reconfiguration, update, uninstall, and lifecycle command UX; moved-checkout review before fresh classification. |
| `08` | [Skills Catalog and Distribution](08-skills-catalog-and-distribution.md) | subsystem | Current | 05, 18, 25, 28, 30, 46, 51 | Purpose-led explicit Skill selection, registries, manifests, trust, distribution, and thin CLI-delegating first-party Skills. |
| `09` | [Dogfood and Maintainer Operations](09-dogfood-and-maintainer-operations.md) | subsystem | Current | 06, 10, 16, 17, 21, 25 | Upstream-first resource authoring, package projection, downstream dogfood, and maintainer validation. |
| `10` | [Packaging, Validation, and Release Reference](10-packaging-validation-and-release-reference.md) | reference | Current | 06, 09, 16-18, 25, 28, 30, 36, 48, 50 | Package/provider parity, authentic legacy seeds, one final artifact across full smoke and real hosts, installed-harness evidence, and staged/public release identity. |
| `14` | [Lifecycle Workflow and Coverage Passes](14-lifecycle-workflow-and-coverage-passes.md) | capability | Current | 23, 25, 38, 45-51, 54 | Lifecycle arc, plan and work coordinate selection and amendment, coverage-pass decisions, four-type testing selection, Human Experience review lens, explicit gate effects, follow-on routing, and optional adversarial review; decision scopes and operating modes never move stage, owner, or phase-close gates. |
| `15` | [Agent Instruction Ownership and Managed Blocks](15-agent-instruction-ownership-and-managed-blocks.md) | capability | Current | 05, 06, 18, 49, 50 | Block-scoped instruction ownership across reconciliation and moved-checkout proof, preservation, strict conflicts, and Human Experience and testing discovery. |
| `16` | [Package Runtime and Deployment Boundaries](16-package-runtime-and-deployment-boundaries.md) | subsystem | Current | 09, 10, 17, 18, 25, 30, 36 | Package identity, TypeScript runtime ownership, provider projection, package runners, and no untraced agentic payload boundary. |
| `17` | [System Asset Materialization and Local Bootstrap](17-system-asset-materialization-and-local-bootstrap.md) | subsystem | Current | 05, 06, 18, 21, 24, 25, 28 | Stable resource identity, provider and provenance resolution, always-local router bootstrap, optional resource bodies, and materialization. |
| `18` | [Compatibility Classification and Migration Safety](18-compatibility-classification-and-migration-safety.md) | subsystem | Current | 05, 15-17, 21, 25, 28, 30, 34-39, 48 | Existing-install and moved-checkout classification, bounded old-evidence proof, Store-first write controls, authentic legacy transfer, recovery, and safe failure; upgrade compatibility classification by trust, integrity, then freshness, four guarded operations, ownership items, and ledger defects. |
| `21` | [Project Tool Directory and Resource Tiers](21-project-tool-directory-and-resource-tiers.md) | subsystem | Current | 06, 17, 18, 22, 24, 25, 28, 38, 48 | Peer system resource tiers, the always-local `.make-docs/system/**` router skeleton, optional resource bodies, and the local-content versus Store-state boundary. |
| `22` | [Project Documentation Asset Model](22-project-documentation-asset-model.md) | subsystem | Current | 06, 14, 21, 23, 24, 46, 47 | Archives, shared project material, on-demand Persona assets and testing evidence, reviewed legacy destinations, and template/package/dogfood proof. |
| `23` | [Generated Document Metadata and Lifecycle Handoffs](23-generated-document-metadata-and-lifecycle-handoffs.md) | capability | Current | 14, 17, 21, 22, 24, 46, 47, 49, 50 | Current document/resource metadata, source relationships, lifecycle fields, Human Experience and testing body authority, and follow-on handoffs without Playbook or Protocol kinds. |
| `24` | [Project Configuration and Convention Overlay](24-project-configuration-and-convention-overlay.md) | capability | Current | 17, 21-23, 25, 28, 30, 38, 46, 47 | Declarative project identity and settings, comment-preserving move discovery, resource/router intent, presentation, and Personas without installation progress or ownership records. |
| `25` | [TypeScript Runtime, CLI, MCP, and Operation Boundaries](25-typescript-runtime-cli-mcp-operation-boundaries.md) | subsystem | Current | 07, 16, 17, 21, 24, 28, 30, 38, 39, 46, 51 | Shared typed operations, Store-only checkout-move admission, CLI/MCP parity, deterministic/agentic boundaries, MCP profiles, transport rules, and no-scripts boundary. |
| `28` | [Shared Agentics Installation and Harness Exposure](28-shared-agentics-installation-and-harness-exposure.md) | subsystem | Current | 08, 10, 16-18, 25, 30, 36, 39, 50 | Explicitly selected Skills, source-owned static harness adapters, native exposure, ownership, access boundaries, and direct installed-product proof; MCP keys kept while valid for this Store and harness, and Codex entry ownership by meaning. |
| `30` | [Agentic Extensibility Boundary](30-plugin-substrate-and-workflow-bundles.md) | subsystem | Current | 08, 10, 16, 25, 28, 36, 39, 50 | No general plugin or workflow-bundle product; only explicitly selected, traced optional integrations over the typed core. |
| `34` | [Procedural Asset Boundary and Legacy Compatibility](34-playbook-authoring-contract-and-model.md) | subsystem | Current | 18, 22-24, 30, 35, 36 | No Playbook or Protocol authoring capability; current reusable procedure authority lives in peer system resources, with legacy inputs classified conservatively. |
| `35` | [Workflow Execution and Legacy Run Boundary](35-run-playbook-state-machine-and-portability.md) | subsystem | Current | 18, 25, 30, 34, 36, 38, 39 | No Playbook execution state machine; typed general lifecycle runs remain current while legacy Playbook state stays opaque. |
| `36` | [Agentic Packaging and Adapter Boundary](36-playbook-packaging-compiler-and-harness-adapters.md) | subsystem | Current | 10, 16, 25, 28, 30, 34, 35, 39, 50 | No Playbook packaging compiler; optional Skill/package/adapter behavior requires a traced non-Playbook purpose and direct installed-product evidence. |
| `38` | [Global Store and Project State](38-global-store-and-project-state.md) | subsystem | Current | 05, 18, 21, 24, 25, 35, 39, 45, 46, 48 | Store-only installation/move authority, distinct project and checkout identity, ownership-scoped versioned proof, atomic path/evidence/receipt, locks, recovery, runs, and scoped cleanup; schema version 10 evidence, request receipt, factory pattern, correction subject, and decision records; evidence transfer; recovery admission and `ledger-invalid` status; path claim diagnostics, reviewed path claim release with conditional reclaim, and machine Store scope. |
| `39` | [CLI Command Model and Operation Registry](39-cli-command-model-and-operation-registry.md) | subsystem | Current | 07, 16, 17, 25, 35, 36, 38, 46, 51 | Command grammar, registry admission, derived MCP tools, explicit profile assignments, exact `all` union, and shared human, JSON, and agent results; path claim release commands, the `pathClaim` next action rule, and Store check and clean from any folder. |
| `45` | [Deferred Obligation Governance](45-deferred-obligation-governance.md) | capability | Current | 03, 14, 38, 46-48, 50 | Durable obligation identity, finding routing, triggers, testing deferral boundaries, phase-close consumption, and anti-orphan governance. |
| `46` | [Unassisted Goal Testing](46-naive-end-user-acceptance-testing.md) | capability | Current | 14, 22, 38, 45, 47-50 | Conditional qualified-human attempts, public goals, anti-coaching, Human Experience inputs, stable `NUAT-###` scenarios, diagnostic findings, explicit gate effects, and valid `not-needed-now`. |
| `47` | [Persona Model](47-persona-model.md) | capability | Current | 22-24, 46, 49, 50 | Two fixed audience defaults, merged custom Personas, CLI-free discovery, affected-human linkage, guided-review roles, unassisted audience resolution, evidence-path routing, and the independent tester boundary. |
| `48` | [Performance Evidence Governance](48-performance-evidence-governance.md) | capability | Current | 06, 10, 14, 18, 21, 28, 38, 45, 46, 50 | Performance applicability, maturity, target authority, versioned `PERF-###` profiles, comparable bounded evidence, finite budgets, gate effects, expiry, and proof-mode boundaries. |
| `49` | [Human Experience Standard and Intent](49-human-experience-standard-and-intent.md) | capability | Current | 01, 06, 14, 15, 23, 46, 47, 50 | Canonical Human Experience Standard, impact classification, conditional design intent, lifecycle propagation, human and machine surface boundary, evidence-review lens, and prospective adoption. |
| `50` | [Proportionate Testing and Human-Centered Validation](50-proportionate-testing-and-human-centered-validation.md) | capability | Current | 01, 06, 10, 14-16, 23, 28, 39, 45-49 | Four-type testing taxonomy, current-decision selection, automated-test levels, direct installed-harness proof, human testing experience, effort and stop rules, evidence reuse, and explicit gate effects. |
| `51` | [Backlog Review and Reporting](51-backlog-review-and-reporting.md) | capability | Current | 08, 14, 23, 25, 38, 39, 49, 50 | Store-free backlog snapshots with coordinate and committed-state facts, valid optional Store cache reuse, truthful unknown counts, a visibly rendered live MCP App on compatible hosts, Explain and Work in the connected chat, concise chat fallback, and explicit-request static HTML reports. |
| `52` | [Work Store and Work Queue](52-work-store-and-work-queue.md) | capability | Current | 06, 24, 25, 38, 39, 51, 53, 54 | Store-backed work records with a two-way `docs/work/` repo copy, first import, conflict stop, resolved readiness, time-limited claims, a tracker connection contract, and an agent twin for projects without the CLI; append-only work evidence with findings, history, retry IDs, and admitted transfer. |
| `53` | [Factory Setup and Orchestration](53-factory-setup-and-orchestration.md) | capability | Current | 06, 08, 14, 21, 24, 25, 38, 39, 51, 52, 54 | Opt-in, tool-agnostic agent orchestration: capability-matched setup with a proved test task, standard roles, three workflow types, Store-backed assignments, waking, one human channel, a fixed escalation floor, scope-end acceptance, and backups outside git; saved workflows (`factory pattern`) that hold shared settings only, exact model routing, per-issue correction subjects, final escalation, and the launch boundary. |
| `54` | [Decision Authority and Operating Modes](54-decision-authority-and-operating-modes.md) | capability | Current | 14, 24, 25, 38, 39, 49, 52, 53 | Bounded owner delegation through decision scopes, an append-only decision log with overrules, overlap that only narrows, precedence that keeps every existing stop, and the `check-in` and `decision-log` operating modes. |

## Source Anchors

- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [Store state design](../designs/2026-09-09-store-owned-installation-and-migration-state.md)
- [W19 R3 interrupt plan](../plans/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-overview.md)

- [Human Experience Standard and Intent design](../designs/2026-08-28-human-experience-standard-and-intent.md)
- [W20 R0 Human Experience Standard and Intent plan](../plans/2026-08-28-w20-r0-human-experience-standard-and-intent/00-overview.md)
- [Human Experience Standard and Intent](49-human-experience-standard-and-intent.md)
- [Backlog Review and Reporting design](../designs/2026-09-18-backlog-review-and-reporting.md)
- [W23 R0 Backlog Review and Reporting plan](../plans/2026-09-18-w23-r0-backlog-review-and-reporting/00-overview.md)
- [Backlog Review and Reporting](51-backlog-review-and-reporting.md)
- [Work store design](../designs/2026-11-21-work-store.md)
- [W29 R0 Work Store plan](../plans/2026-11-21-w29-r0-work-store/00-overview.md)
- [Work Store and Work Queue](52-work-store-and-work-queue.md)
- [Factory design](../designs/2026-11-21-factory.md)
- [W30 R0 Factory plan](../plans/2026-11-21-w30-r0-factory/00-overview.md)
- [Factory Setup and Orchestration](53-factory-setup-and-orchestration.md)
- [Live Backlog Review MCP App design](../designs/2026-09-24-live-backlog-review-mcp-app.md)
- [W25 R0 Live Backlog Review MCP App plan](../plans/2026-09-24-w25-r0-live-backlog-review-mcp-app/00-overview.md)
- [W25 R0 Live Backlog Review MCP App work backlog](../work/2026-09-24-w25-r0-live-backlog-review-mcp-app/00-index.md)
- [MCP Tool Profiles design](../designs/2026-09-24-mcp-tool-profiles.md)
- [W24 R0 MCP Tool Profiles plan](../plans/2026-09-24-w24-r0-mcp-tool-profiles/00-overview.md)
- [W24 R0 MCP Tool Profiles work backlog](../work/2026-09-24-w24-r0-mcp-tool-profiles/00-index.md)
- [Product overview](01-product-overview.md)
- [Architecture overview](02-architecture-overview.md)
- [Open questions and risk register](03-open-questions-and-risk-register.md)
- [PRD Authority Maintenance](../../.make-docs/system/references/prd-change-management.md)
- [Output Contract](../../.make-docs/system/contracts/output-contract.md)
- [Lifecycle Anchor](../../.make-docs/system/references/lifecycle.md)
- [Maintainer template/dogfood source-of-truth contract](../designs/2026-06-19-template-package-and-dogfood-source-of-truth-contract.md)
- [Accepted W19 R1 product-boundary and migration-recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md)
- [Accepted W19 R1 PRD reconciliation plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
- [Accepted W19 R2 performance-testing guardrails design](../designs/2026-08-12-performance-testing-guardrails.md)
- [Accepted W19 R2 Performance Evidence Governance reconciliation plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md)

## Audience Paths

### Testing Planner, Implementer, or Reviewer

Read [50 Proportionate Testing and Human-Centered Validation](50-proportionate-testing-and-human-centered-validation.md) first. Then read [14 Lifecycle Workflow and Coverage Passes](14-lifecycle-workflow-and-coverage-passes.md), [48 Performance Evidence Governance](48-performance-evidence-governance.md), [46 Unassisted Goal Testing](46-naive-end-user-acceptance-testing.md), and [49 Human Experience Standard and Intent](49-human-experience-standard-and-intent.md) as the selected work requires.

### Maintainer or Release Owner

Read 01-10, then 16-18, 21-25, 28, 30, 34-39, and 45-47. Treat package, dogfood, migration, static harness support, Store cleanup, paired UAT/Persona behavior, and deferred obligations as explicit acceptance boundaries.

### New Contributor

Read 01, 02, 04, 05, 06, 07, and 09 first. Then open the capability PRD named by the work backlog before changing code or documentation.

### Product or Technical Lead

Read 01-04, then use the document map to identify the owning capability. Review 14 and 45-47 whenever phase completion, deferred work, Persona selection, or user-observable acceptance is in scope.

### Backlog Reviewer

Read [51 Backlog Review and Reporting](51-backlog-review-and-reporting.md), then use [14 Lifecycle Workflow and Coverage Passes](14-lifecycle-workflow-and-coverage-passes.md), [23 Generated Document Metadata and Lifecycle Handoffs](23-generated-document-metadata-and-lifecycle-handoffs.md), and the source project work records to interpret the result.

### Agent Work Coordinator

Read [52 Work Store and Work Queue](52-work-store-and-work-queue.md) and [53 Factory Setup and Orchestration](53-factory-setup-and-orchestration.md). Then read [14 Lifecycle Workflow and Coverage Passes](14-lifecycle-workflow-and-coverage-passes.md) and the PRDs named by the claimed work.

### AI Coding Assistant

Resolve product authority from this active map, not from a historical action-named path. Read every related authority named by the work coordinates, preserve requirement identifiers and stable semantic anchors, and run the PRD authority validator before downstream work consumes PRD changes.

## Intended Follow-On

W19 R5 is closed after owner acceptance. Create the owner-requested implementation commit. W20 and W21 remain paused pending separate resume instructions. W23 R0 P1-P6 are complete, and P7 has not started. W24 R0 supplied accepted MCP profile authority. W25 R0 P1–P6 are historical closed work. Owner-authorized P7 recovery now proves the final installed Codex display, Data, Explain, Work, and Refresh paths. D-045 and D-046 are closed within that exact scope. A56 is waived for W25 R0 only. P7 and W25 remain active for final-installed accessibility evidence; no release authority is implied.

- Plans and work backlogs must reference these current authority paths and topic-specific anchors.
- Historical editorial records may remain only as non-authoritative provenance outside the active PRD namespace.
- Any future requirement change updates its owning product PRD in place, adds standardized Requirement History when useful, and creates a new PRD only for a coherent ownerless product capability or boundary.
- Before implementation or closeout, run `make-docs check prd --target-root <project>` and resolve every active authority diagnostic.
