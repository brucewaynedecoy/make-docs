# Lifecycle Anchor

## Purpose

Use this anchor to orient documentation lifecycle work before choosing the next
workflow step.
It states the default arc and the expected departure behavior without turning
the arc into an absolute gate.

## Lifecycle Arc

The lifecycle is organized as bands.

### Optional Inputs

`docs/assets/project/` may hold source material, notes, screenshots, analysis, or
other inputs that inform later work.
It is an input surface, not a lifecycle stage.
If present, read it to hydrate the design and plan.

### Segment 1 - Plan

The planning segment usually moves in this order:

1. Design
2. Plan
3. PRD
4. Work backlog

This segment establishes the problem, implementation shape, product contract,
and executable work queue.

The PRD stage maintains one current product authority. `docs/prd/` describes the
current authoritative shape of the product and never the editorial operation
used to change that authority. Update an existing owning PRD surgically, create
a new PRD only for a coherent product subject with no owner, or record why no
PRD change is needed. Preserve material prior contracts in non-normative
requirement history; keep maintenance sequencing in plans, work, and history
records.

### Segment 2 - Build

The build segment loops per work phase:

1. Implement, including relevant automated tests.
2. Run the coverage-pass band.
3. Commit and pass the phase gate.

Use [coverage-pass-contract.md](../contracts/coverage-pass-contract.md) for the coverage-pass
band.
The band covers guide and system-resource coverage, history, PRD reconciliation,
documentation hygiene, validation, deferred-obligation consumption, and UAT or manual-test decisions.

### Segment 3 - Release And Beyond

The post-build segment usually moves in this order:

1. Release / publish
2. Archival
3. Retrospective

Release / publish means making work available to its audience.
Examples include deploying code, publishing docs, pushing to source control, or
handing off a report.

## Cross-Cutting Lenses

The coverage-pass band is a repeatable lens used during build closeout.
The Persona lens separates maintainer-facing coverage, user-facing coverage, and
project/history coverage so one audience does not quietly substitute for another.
Testing types keep separate decisions. Each activated Unassisted Goal Test selects one eligible configured Persona for audience framing and evidence routing. Persona selection does not prove executor qualification.

### Human Experience

Human Experience is a cross-cutting lens. It is not a new lifecycle stage. Use the [Human Experience Contract](../contracts/human-experience-contract.md) as authority and the [Human Experience Reference](human-experience.md) for explanation and examples. Link to that authority from local artifacts. Do not copy the standard into each plan, PRD, backlog, prompt, or router.

| Lifecycle point | Local action |
| --- | --- |
| Design | Record the impact and Human Experience Intent before product and architecture decisions. |
| Plan | For `direct` or `indirect` impact, map each accepted promise to its owning PRD, affected human-facing surface or indirect effect, work phase, evidence source or selected testing type, and any accepted obligation. For `none`, name the preserved human boundary and how it will be proved unchanged. |
| PRD | Put each current observable human outcome in the PRD that owns the capability. Link to the canonical contract instead of creating an editorial Human Experience PRD. |
| Work backlog | Trace tasks and observable acceptance to the owning requirement and promise, or to the preserved boundary for `none`. Keep phase order, evidence decisions, and the implementation gate visible. |
| Implementation | Preserve the intended human path and the required technical result. Keep useful meaning, state, next action, and recovery clear on the affected surface. |
| Review | Inspect the actual human-facing surface for `direct` impact when it exists. Tie `indirect` evidence to the stated human effect. The agent prepares and records a concise review with per-promise observations, conclusions, limits, and next actions. |
| Coverage | Apply Human Experience Review as an agent-owned lens over suitable evidence for each applicable promise. Reuse evidence that answers the promise. Human Experience Review is not a separate testing type. |
| Acceptance | Keep claims within the agent review. For completed direct human-facing work, normally give a short optional experience handoff. A missing human response does not block closure or create an obligation unless accepted authority explicitly defines a human acceptance gate. Keep a material gap open or route later owed work through an accepted obligation. |
| Release / publish | Keep claims within the accepted evidence and the human paths that were reviewed. Preserve an accepted obligation when later work remains owed. |
| Retrospective | Route a repeatable lesson through the normal change process to the contract, reference, or PRD that owns it. Do not turn one local preference into universal policy. |

This lens does not replace architecture, accessibility, visual design, security, privacy, safety, performance, Persona, or testing authority. Use those owners when their specialized decision is required. Direct impact does not activate Unassisted Goal Testing by itself.

### Performance Evidence

Performance Evidence is a cross-cutting decision and evidence path. It is not mandatory for every change. Use the [Performance Evidence Governance Contract](../contracts/performance-evidence-governance.md) as the only detailed policy source and the [Performance Evidence Reference](performance-evidence.md) for explanation. Keep the two candidate decisions separate: the base maintenance action and the performance applicability disposition.

| Lifecycle point | Local action |
| --- | --- |
| Design | Inventory current candidates, protected outcomes, and decisions without inventing targets. |
| Plan | Select each target class and canonical owner. Give every executable candidate one `PERF-###` profile and a finite evidence budget. |
| PRD | Keep hard product targets only in the owning PRD. Link to bounded non-product profiles without copying their targets. |
| Work backlog | Link the canonical profile and render a finite execution packet with build, environment, workload, measurement, correctness, budget, fingerprint, reuse, stop, and evidence fields. |
| Implementation | Validate correctness and the measurement seam first. Execute only an authorized packet. Reuse unchanged evidence and rerun only affected checks within the remaining budget. |
| Coverage | Record both candidate decisions. Keep Performance Testing separate from the other testing types and review lenses. |
| Closeout | Consume result validity, findings, waivers, obligations, expiry, comparability, budget, reuse, requalification, gate effect, and supported scope. Missing, expired, invalid, non-comparable, adjacent-mode, or unrun required evidence does not pass. |
| Release / publish | Do not turn a performance result or waiver into installed-product proof, release readiness, public support, or wider scope. |

Repository records own qualification, profile meaning, target authority, supported scope, findings, waivers, obligations, and history. Optional Project State or Global Store data is a rebuildable operational aid. It proves recording only and cannot authorize a run, renew a budget, or change an outcome.

At the first qualifying lifecycle event after adoption, inventory current performance claims and assets without retroactive failure or inferred certification. Route an ambiguous or modified managed resource through the compatibility conflict stop in the [PRD Change Management Guide](prd-change-management.md) and its owning authority.

## Default Ordering

Implementation normally derives from a work backlog.
The work backlog normally derives from a PRD.
The PRD normally derives from a plan, but the plan's maintenance actions do not
become standalone PRDs; downstream work reads the resulting current PRD
authority.
The plan normally derives from a design or another explicit source input.

When the current request is ambiguous, prefer the next step implied by that
chain.
If a work backlog already exists, treat it as the implementation authority for
phase work unless the user directs a different source of truth.
When an approved plan or backlog must change, use the `## Decision Procedure`
in `wave-model.md`, and record each scope edit to a committed plan or backlog in
its `## Change History`.

## Straddle Rule

Default to the lifecycle arc, but do not treat it as an absolute skip ban.
Skip, reorder, or revisit stages when the user directs it or when the situation
warrants it.
When departing from the default arc, say so explicitly and record the reason in
the relevant plan, work, history, or closeout artifact.

The failure mode to avoid is silent departure.

## Optional State Capture

Ordinary project work does not depend on Make Docs state capture. If the CLI is not installed, cannot run, or reports `run-capture-unavailable` for optional lifecycle capture, continue the project work and report that capture was unavailable. Do not claim capture succeeded, write directly to the Store, queue a later write, or create project-local fallback state. Project documents, history breadcrumbs, and optional work backlog updates remain valid project knowledge. They must not act as installation or recovery records.

CLI-managed installs, upgrades, migrations, and other managed changes must save their required records in the global Make Docs Store. If required recording fails, the CLI must stop before further project writes and preserve recovery evidence. Optional capture failure never waives this requirement. Use `make-docs project state status` to inspect installation state and follow its safe next action.

### Foreign Checkout Path Claims

When status shows `pathClaim`, report the holder and occupant project IDs and the blocker in plain words, and follow its exact next action. Run `make-docs project release preview` before proposing a release. Explain that release frees one path lookup and keeps every project record and file; it does not adopt, rename, or merge. If the person changed `projectId` by hand, restore that identity instead of releasing. Apply a release only when the person's current instruction names this claim (the checkout or folder) and asks to release it. A general setup or repair request is not enough: show `make-docs project release preview` and ask whether the person wants to release this claim. After that instruction, apply only the reviewed checkout ID and review digest through the exact direct CLI command.

An MCP or native-rule caller cannot apply a release. Report `store-denied` and its exact terminal command, then stop that operation. Do not strip connection credentials, change the caller route, or switch to a terminal to bypass the refusal. A committed release remains committed if its follow-up fails; report both results and use the suggested move preview. A replay may describe an earlier release separately from the checkout's current state.

Reclaim requires saved ledger and readable verification evidence plus independent ownership proof at the new folder. Use move preview and its typed released-source command. Without proof, follow the separate checkout registration route. Former roots are historical display facts, never folders to probe or repair. Never edit the Store, move or delete folders, change `projectId` to match a binding, or infer identity from a remote, folder name, or matching content. If the CLI is unavailable, say the Store cannot be read and give the person `make-docs project state status` to run in this checkout. Continue independent project work. Changes to deterministic claim behavior require review of this guidance, and vice versa.

## Router Use

Routers should point here for lifecycle orientation instead of restating this
policy.
Read this anchor when selecting the next stage, deciding whether an existing
artifact is sufficient, or noticing that a request skips, reorders, or revisits a
stage.

## Non-Goals

This anchor does not replace the phase backlog, PRD, plan, or stage-specific
contracts.
It does not require creating every artifact for every request.

## Managed Instruction Compatibility

A newer package can contain different managed instructions while the installed block is intact. The command checks ownership, safe paths, installed integrity, and then freshness. An intact stale block needs a reviewed setup refresh; a changed block remains a conflict even when it matches the running template. Never edit a managed block or an ownership record to make a refusal disappear. Without CLI access, describe the instructions as different from the version the person runs; call them older only when that order is known. Do not claim a file is managed or trusted. Offer interactive setup reconfigure using the person’s own tool choices, or the exact per-path disposition they already chose. Add no wait to ordinary content work.

Report the command's state and affected paths, then ask the person to run its printed recovery command and review the plan. Keep every printed tool method and resource selection. The message gives the project folder as text after the command, and the person runs the command in that folder. After recovery, retry the original command. Unsafe paths receive no write command. An unreadable installation record requires the command's stated recovery or maintainer defect route; never edit the Store or invent a setup repair. Other work that does not require that record can continue.
