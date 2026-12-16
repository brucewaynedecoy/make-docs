# 18 Compatibility Classification and Migration Safety

## Purpose

Accepted result: the owner accepted the implemented W19 R3 Store-state boundary on 2026-09-09. The [closed phase and evidence](../work/2026-09-09-w19-r3-store-owned-installation-and-migration-state/01-store-state-cutover.md) record package proof, reviewed live transfer, preservation checks, final fault checks, and installed CLI status. This acceptance does not close unrelated W19 R1 work.

This document defines the current product contract for compatibility classification, conservative migration, and failure-safe adoption. Normative requirements are stated in the sections below; Requirement History is provenance only.
## Scope

This authority owns compatibility classification, conservative migration, and failure-safe adoption. Related PRDs own adjacent capabilities and are linked where a cross-boundary contract is required.
## Component and Capability Map

The requirements below define the owned components, behaviors, boundaries, and evidence expectations for this capability.
## Requirements

Classification priority:

1. Resolve the external Store and valid declarative project identity. Read matching checkout candidates before path-bound manifest lookup or fresh classification. Classify Store safety and the current or reviewed candidate binding without changing it. A missing current-path binding does not erase an existing install record. Inspect `.make-docs/manifest.json` only as a legacy transfer input.
   A valid project ID with no installed ledger for this target is a portable checkout candidate. Classify it before generic missing-manifest recognition. Keep binding presence and installed-ledger trust as separate facts; a binding row without a ledger is not a completed install.
2. Validate the Store installation record or supported legacy input: schema, package identity, project and checkout identity, saved selections, ownership, hashes, resource provenance, and competing claims. A clone or missing Store cannot inherit ownership from project identity alone.
3. Compare recorded hashes, managed snapshots, selected-skill outputs, selected `.make-docs/system/**` projections, routers, and other owned paths against the active filesystem surface without following links outside the approved project or machine root.
   Treat a project-owned router or resource with a valid current hash, matching file record, matching source identity, and matching router receipt or resource projection as clean for sync classification. Do not call it a modified managed file solely because its ownership class is project-owned. A changed hash, missing required proof, or contradictory class remains reviewable or blocked under the existing safety rules. For a router, the shared ownership rule of R-UPGRADE-CLASS-2 also requires an adoption receipt, `provenanceState` `verified`, and `lifecycleDisposition` `active`; a project-owned record that lacks one of them is `untrusted`, never project-owned.
   A narrow 2.0.7 portable-adoption gap can lack records for selected archive and assets root routers. A later sync may record their current valid managed blocks as project-owned only when another router has a verified portable-adoption receipt and these paths have no competing records. This repair changes the Store ledger after a reviewed plan and preserves project files. Do not use this exception for unrelated unrecorded files.
4. Exclude `.make-docs/backup/**` and declared inactive backup, export, and archive roots from active installation discovery. Verify them only through their owning backup, restoration, or history contract.
5. If the manifest is absent or unusable, use only conservative fallback recognition for known make-docs-managed paths and canonical content. Router recognition is limited to exact paths the reviewed plan can change.
6. If fallback recognition for an affected path is ambiguous, stop before mutation. Unrelated non-target paths do not become blockers only because they share a router filename.

Source states:

| State | Meaning | Default disposition |
| --- | --- | --- |
| `clean-v1` | Schema version 1 TypeScript/npm full-snapshot install with valid package metadata, no removed asset-selection fields, trusted selections, and managed files that match manifest hashes or valid managed blocks. | `migrate` |
| `clean-v2-full-snapshot` | v2 manifest with full local materialization provenance, required local bootstrap, and matching managed files. | `sync` |
| `clean-v2-provider-backed` | v2 manifest with provider-backed provenance, required local bootstrap, reachable approved provider, and matching provider hash set. | `sync` |
| `clean-v2-hybrid-pinned-cache` | v2 manifest with pinned cache provenance, required local bootstrap, reachable cache or rehydratable provider, and matching hash set. | `sync` |
| `modified-v1` | Supported v1 manifest, but one or more managed files, managed blocks, or skill outputs differ from recorded ownership. | `migrate-with-review` |
| `partial-install` | Some recognizable make-docs outputs exist, but manifest records, managed files, bootstrap files, or selected skill outputs are incomplete. | `migrate-with-review` when ownership is reviewable; otherwise `backup-and-reinstall` |
| `malformed-manifest` | Manifest JSON, schema version, required fields, removed asset fields, or materialization provenance cannot be trusted. | `backup-and-reinstall` when fallback recognition is sufficient; otherwise `manual-review-required` |
| `missing-manifest-recognizable` | No manifest exists, but known make-docs-managed paths or canonical fingerprints are present. | `migrate-with-review` when every mutation is reviewable; otherwise `backup-and-reinstall` |
| `portable-unregistered` | Valid declarative project ID and repository content exist, but this target has no verified local installation ledger. An absent or incomplete binding is reported separately. | Offer explicit separate-checkout adoption; preserve changed content until reviewed. |
| `unknown-shape` | The tree does not have enough trusted make-docs evidence to classify ownership. | `manual-review-required` |

Disposition meanings:

- `sync` allows ordinary idempotent install or reconfigure behavior only after the audit report shows no unreviewed ownership ambiguity.
- `migrate` is allowed only when prior state is clean and fully trusted. It may rewrite manifest shape, add v2 provenance, and update records for files that still match known ownership.
- `migrate-with-review` must show classification, show the relevant audit summary, and route file changes through managed-file conflict review.
- `backup-and-reinstall` is the fallback for unsupported but recognizable shapes and belongs to a dedicated migration flow or equivalent explicit future confirmation path.
- `manual-review-required` stops before writing, explains which evidence failed, preserves the tree, and suggests manual backup or a fresh install into a clean tree.

Classification is multidimensional. The top-level state and disposition above summarize, but never erase, these orthogonal facets:

- resource layout, prompt layout, archive layout, artifact layout, persona-testing assets, legacy Playbook/Protocol assets, path-hygiene scripts, router/bootstrap state, manifest ownership, Store schema, and optional agentics state;
- filesystem ownership for every affected path as `absent`, `managed-clean`, `managed-modified`, `project-owned`, `mixed`, or `unknown`;
- manifest provenance as `absent`, `verified`, `incomplete`, `ambiguous`, or `contradictory`, retaining the evidence and competing claims behind any non-verified result; and
- Store compatibility as `absent`, `supported-current`, `supported-legacy`, `newer-unknown`, or `corrupt`, without letting recoverable machine state weaken repository preservation.

Classification is monotonic and fail-closed: incomplete, ambiguous, contradictory, newer-unknown, or corrupt evidence can only retain or strengthen safety constraints. One frozen classification snapshot drives the reviewed plan, backup, transformation, validation, rollback receipt, update, and uninstall disposition; a command must not silently reclassify between approval and mutation.

### Quiescence and Mutation Barrier

- R-MIG-STORE-1 (MUST): before project mutation, classify and safely initialize or migrate the external Store under its bootstrap lock. Then acquire the Store-owned checkout lock and establish the writer exclusion barrier. No lock, marker, or writer record is written in the project. An old CLI or helper that cannot obey this lock must be stopped before transfer.
- The Store barrier remains held through backup, transformation, validation, final installation-record commit, and receipt publication. Migration stops before mutation when a supported writer bypasses it, a known legacy writer remains active, or supported-writer exclusion cannot be proved. An unsupported old binary launched later is outside this guarantee under PRD 38 R-XFER-6.
- Quiescence does not authorize interpretation or conversion of legacy Playbook/Protocol content or `playbook_runs`; those remain opaque and preserved unless a separate accepted authority explicitly adopts them.

### Ordered Migration

The order below retains the legacy resource transformation sequence after the Store safety prerequisite. Store classification, bootstrap locking, schema readiness, checkout binding, and durable operation intent now precede every project write. This replaces the former checkpoint-9 timing for creating Store state. It does not remove any content-preservation checkpoint:

1. Classify once and freeze the reviewed evidence snapshot.
2. Back up every path that may be transformed or removed and record preserved or exported user content.
3. Preserve or establish declarative project identity and bind verified installation provenance in the Store without claiming ambiguous ownership.
4. Save the pending installation plan in the Store and install configured routers through the recorded operation. Commit final installed ownership and the completion receipt only after all planned outputs are verified.
5. Establish top-level prompt identity and machine resource list/read operations before changing router fallbacks.
6. Move or install only selected clean local resources under `.make-docs/system/**`.
7. Establish on-demand archive, artifact, and persona-testing routing, then transform clean managed legacy paths or exact project-content moves separately approved under the reviewed layout contract below.
8. Install TypeScript path-hygiene operations, update references, and remove only a hash-proven managed Python helper.
9. Confirm general Store run tables are ready from the prerequisite transaction. Leave `playbook_runs` opaque and untouched. Do not create a project-local receipt.
10. Rehome naive-UAT system resources, add the thin first-party Skill adapter, reconcile `user` and `maintainer` execution with the `user` default, and establish `docs/assets/<persona-slug>/testing/**`.
11. Retire traced Playbook and Protocol runtime, packaging, tests, conformance, and support surfaces while preserving the quiescence barrier through validation.
12. Install only explicitly selected, evidence-backed optional agentics.
13. Validate fresh install, representative legacy migrations, package projection, and dogfood parity before any release recommendation.

A proposed reorder must cite this authority, explain how every earlier safety invariant remains preserved, and receive owner approval before implementation planning or mutation.

Migration safety:

- R-MIG-STORE-3 (MUST): supported legacy operational files are imported and read back from the Store before exact verified source cleanup. Preserve unknown, malformed, changed, symlinked, or actively written files. Record partial cleanup in the Store so a repeat resumes safely. Do not delete `.make-docs/state/` merely because its name is known.
- R-MIG-REENTRY-1 (MUST): fresh, v1, early-v2, partial, invalid-option, interrupted, and repeated setup each has a reachable next action. Input rejection before mutation creates no blocking operation. A saved incomplete operation uses the verified recovery rules below. The CLI never requires a successful prior setup to repair setup.
- R-MIG-REENTRY-2 (MUST): machine, project, Skills, and resource setup are independent reviewed subplans. A later subplan failure preserves every earlier verified result and its recovery evidence. Repeat setup resumes only incomplete work and does not replay or roll back an independent completed subplan.
- R-MIG-REENTRY-3 (MUST): remediation of the CLI, Store bootstrap, migration, or harness access can proceed from repository and package authority with no usable Store or MCP connection in the maintainer checkout. Isolated temporary Store roots remain required for Store behavior tests. No project-local fallback state is permitted.
- R-MIG-REENTRY-4 (MUST): after a reviewed project removal completes with a verified backup for the same checkout, plain setup can use that completed operation as the handoff into a new reviewed install plan. It preserves the project and checkout identities and does not require an unavailable command, manual Store edit, or movement of unrelated project files.

- R-MIG-ROUTER-1 (MUST): router ownership is path- and evidence-specific. A router filename does not prove Make Docs ownership. A Store or supported legacy record can prove whole-file ownership for an exact managed path. A shared router remains project-owned outside its exact Make Docs managed block.
- R-MIG-ROUTER-2 (MUST): compatibility and migration review classify only router paths that the reviewed plan proposes to create, change, or remove. Other `AGENTS.md`, `CLAUDE.md`, or future router-named files are unrelated project content and cannot block the plan only because their names match.
- R-MIG-ROUTER-3 (MUST): a shared target router change inserts, updates, or removes only the exact reviewed Make Docs managed block and preserves every other byte. Missing-block insertion is an explicit planned action. The product never adopts whole-file ownership from a managed-block change.
- R-MIG-ROUTER-4 (MUST): malformed, nested, duplicated, or contradictory Make Docs markers on a target path stop before operation creation. Output names the affected path, preserved state, failed ownership rule, and one safe action that can change the condition.

- Migration must not silently overwrite user-modified content.
- Migration must not broaden skill selection or install skill files by default.
- Migration must not move runtime state into `docs/**` or move project knowledge into the machine Store.
- Each affected file receives an explicit disposition: keep (with the record outcome of [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2), export then replace, overwrite only when clean managed ownership is proven, skip, or stop. Append-merge is not ownership evidence, and a batch choice must still resolve to a file-scoped plan.
- Migration must not reintroduce append-merge ownership for instruction files.
- Migration may change only the selected facets in the reviewed plan. It preserves unselected content and all user-owned bytes; a reviewed layout operation may relocate explicitly selected project-owned files without adopting their ownership. Protected material includes legacy Library, Playbook, Protocol, archive, history, breadcrumb, guide, artifact, persona, script, config, and agentics material.
- Repository and manifest paths are normalized as project-relative POSIX paths. Classification and mutation reject traversal, absolute-path substitution, unsafe Windows drive or UNC forms, case-folding collisions, symlink escape, and reads or writes outside explicit project and machine roots.

Backup-and-reinstall safety:

- Run one audit/classification pass.
- Show the exact files that will be backed up, removed, preserved, and skipped.
- Create and verify dated content copies before destructive action. Record source, destination, ownership, digest, and restoration order in the Store. A local backup description may explain the copies but is not automatic restoration authority.
- Remove only files the same reviewed audit result marks removable.
- Install fresh from the selected v2 mode after removal.
- Never re-audit between user approval, backup, removal, and reinstall.
- When removal and reinstall occur as separate reviewed operations, the completed removal result and verified backup index become the immutable handoff. The later install can refresh current target state and build a new reviewed plan, but it must not reclassify inactive backup copies or unrelated non-target routers as active installation conflicts.

Rollback:

- R-MIG-RECOVERY-1 (MUST): recovery derives its permitted action from the saved plan, step rows, before and after ledgers, lock state, and current file evidence. Resume is permitted only when the complete saved plan and every remaining step can be verified. An incomplete plan never offers or attempts resume.
- R-MIG-RECOVERY-2 (MUST): an incomplete pending operation with zero step rows, equal before and after ledgers, and no active lock has no project effect to restore. Its rollback dry-run reports no project or ledger change. Apply changes only that operation to `rolled-back` with a final time in one Store transaction. The record is not deleted, and a different checkout or operation is not changed.
- R-MIG-RECOVERY-3 (MUST): changed, unknown, conflicting, missing, or active-writer evidence blocks recovery mutation. Human and machine output state the blocker and do not name a destructive command as safe. Completed, failed, and rolled-back operations do not block a new setup operation.
- R-MIG-STORE-2 (MUST): rollback restores verified content copies and the affected checkout's installation record through the same Store-owned operation. The Store owns restoration order and progress. Recheck expected bytes before each restore and stop on later user changes. Never restore the whole Store to repair one project.
- Rollback automation must consume the Store's verified backup index and path metadata, use the held Store checkout lock, and emit a typed restoration receipt. Partial failure preserves the journal and remaining backup, reports restored and unrestored paths, and stops rather than declaring success.
- `update`, project removal, and machine uninstall use the same fail-closed classification and reviewed-snapshot boundary. They remove only verified clean managed assets or managed blocks, preserve project-owned, modified, mixed, unknown, archive, project-documentation, and opaque legacy state, and prune directories only when the approved snapshot proves them empty and safe.

TypeScript CLI/MCP compatibility:

- The TypeScript package implementation remains the executable source of truth.
- TypeScript CLI and MCP paths may classify, sync, migrate, backup, uninstall, or provider-resolve only through this taxonomy, manifest compatibility model, and single-audit safety model.
- Package-runner and persistent-install execution must not fork installed-project compatibility semantics.
- [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) applies the same requirement to MCP and no-scripts replacement paths: every install, reconfigure, migration, backup, uninstall, CLI, or MCP write path must classify source state before mutation and reuse the same disposition and audit-snapshot contract.

Dogfood and skills:

- Root dogfood follows the same safety rules but has a narrower managed-product boundary.
- Repo-root authored docs, history, plans, PRDs, guides, and artifact content are not inferred as product-owned just because they live near managed assets.
- Shipped template and packed npm template are package validation surfaces; root `docs/` is dogfood validation.
- Skills remain opt-in. Migration may preserve explicitly selected prior skills only when manifest and file evidence are trustworthy.
- Bare installs and clean v1-to-v2 migration must not silently expand `selectedSkills` or install skill files by default.
- [25-typescript-runtime-cli-mcp-operation-boundaries.md](./25-typescript-runtime-cli-mcp-operation-boundaries.md) extends that migration gate to first-party helper scripts: managed old skill scripts, managed wrapper scripts, modified local files, and custom user scripts must be classified before removal, and no accepted state may leave a selected first-party skill missing both a script and a CLI/shared-core replacement.
- [08-skills-catalog-and-distribution.md](./08-skills-catalog-and-distribution.md) extends selected-skill evidence with optional purpose and manifest provenance. Audit, backup, uninstall, and migration may explain why a skill was selected, but they must still act from resolved `selectedSkills`, `skillFiles`, trusted manifest evidence, and one reviewed audit snapshot.
- [28-shared-agentics-installation-and-harness-exposure.md](./28-shared-agentics-installation-and-harness-exposure.md) extends selected-skill migration with shared payload, symlink exposure, copy-mirror, legacy generated-stub, and duplicated-payload classification. Migration must distinguish canonical shared payloads, native harness exposures, legacy generated harness stubs, old duplicated per-harness payloads, modified/custom harness files, missing ownership records, and ambiguous missing-manifest state before mutation.
- [30-plugin-substrate-and-workflow-bundles.md](./30-plugin-substrate-and-workflow-bundles.md) extends migration with selected-plugin payload and generated-exposure classification. Migration must distinguish canonical plugin payloads, generated plugin exposures, modified managed plugin files, user-authored harness plugins, missing ownership records, and ambiguous plugin-shaped files before mutation.

The Store schema version 9 to 10 migration of [PRD 38](38-global-store-and-project-state.md) R-LIFE-8 follows the same quiescence barrier, backup, intent, and failure rules: it runs only through the explicit migration route, verifies its result inside its one transaction, and leaves the Store at version 9 with a usable backup on any failure. After it, an older CLI refuses the whole Store with its newer-schema message, which stays distinct from `upgrade-required`.

Validation boundary:

- Implementation planning must add explicit fixtures for every state/disposition pair.
- Minimum coverage includes clean v1, clean v2 full-snapshot, provider-backed v2 with provider unavailable, hybrid pinned-cache with stale hashes, modified v1 managed files, malformed managed blocks, malformed manifest, missing manifest with canonical files, missing manifest with ambiguous files, and unknown/non-make-docs shape.
- Validation extends current lifecycle coverage through `npm test -w packages/cli`, targeted audit/backup/uninstall/install/managed-block tests, `npm run validate:defaults`, `npm run smoke:pack`, package dry-run checks when package contents change, and the dogfood/template parity rules owned by [06-template-contracts-and-generated-assets.md](./06-template-contracts-and-generated-assets.md), [09-dogfood-and-maintainer-operations.md](./09-dogfood-and-maintainer-operations.md), and [10-packaging-validation-and-release-reference.md](./10-packaging-validation-and-release-reference.md).
- Final recovery validation must cover fresh installation, representative legacy migrations across the state/disposition and facet matrix, generated package projection, root dogfood parity, path and symlink safety, privacy-preserving Store behavior, and Windows/macOS/Linux fixtures before any release recommendation.

## Upgrade Compatibility Classification

After a person upgrades the Make Docs package, one shared rule classifies each installed managed asset first by trust and integrity and then by freshness. It decides when a command proceeds, when it stops, what it says, and which one command repairs the project. These requirements apply to any pair of package versions; the published 2.1.0 to 2.1.1 upgrade is one regression fixture. They define target behavior; at base `4aabf926` the existing router evidence check gives one message for edited, malformed, and older intact blocks.

- R-UPGRADE-CLASS-1 (MUST): one pure classifier reads the project root, the Store's installed records for the project's managed assets, and the running package's templates and profile. It never writes, uses `lstat`, never follows a link, and never reads a path that failed the safety check. For each managed asset it returns the project-relative path, the asset class (`router-block`, `system-resource`, or `other-managed`), `trust` (`trusted`, `untrusted`, `untracked`, or `project-owned`), `integrity` (`intact`, `edited`, `malformed`, `missing`, `unsafe`, or `not-checked`), `freshness` (`fresh`, `stale`, or `not-checked`), `recordedSourceVersion` (a version only when [PRD 17](17-system-asset-materialization-and-local-bootstrap.md) R-RESOURCE-STATE-5 establishes it, else `unknown`), `runningVersion`, `protected`, and one plain reason. Its summary `state` is `unsafe` when any asset is unsafe; else `conflict` when any asset is untracked, untrusted, edited, malformed, or missing; else `upgrade-required` when any asset is stale; else `compatible`. A `project-owned` asset does not change the summary. Step 0, the existing Store guards for access, safety, and a newer schema, runs first and keeps its own refusals and messages; the classifier never runs on a refused Store and never turns such a refusal into `upgrade-required` or a warning. A Store at schema version 10 opened by an older CLI keeps the newer-schema refusal ([PRD 38](38-global-store-and-project-state.md) R-LIFE-8).
- R-UPGRADE-CLASS-2 (MUST): Step 1, trusted ownership, is the only ownership rule. The guarded operations, the diagnostics, and the plan step of setup call the same function. A router is `trusted` when its file record is `managed-block`, the file and ownership records name the same source, the ownership record is `managed-snapshot`, `verified`, and `active`, and its installed hash equals the file record hash. A system resource is `trusted` when its records keep the existing resource ownership predicates (`managed-snapshot`, `active`, matching URI and path, and installed digest equal to the file hash). An `other-managed` `file:` system asset is trusted when its `managed-snapshot` record names its logical asset and path and its expected hashes include the file hash; another `file:` asset needs a `managed-snapshot` record; the link or the copy of a Skill for one agent tool needs a `selected-skill` record, the shared body of a Skill needs that record or the `managed-snapshot` record that setup writes for it, and both need membership in the recorded Skill files. A link is trusted only when its own target text leads to the exact shared folder that its record names, that folder is the one where the project has the recorded Skill files, and the link path is the recorded path. A folder that is only a link to the right place is another place. A Windows junction follows the same rule. A copy is trusted only when it has exactly the recorded files of the shared body, each with its recorded bytes. Every other link or copy is `untrusted`. No record for a managed path is `untracked`; a record that fails a predicate is `untrusted`; matching hashes never make an untrusted record trusted. A router is `project-owned` only when both records are `project-owned` and every other router predicate holds, including an adoption receipt, `verified`, and `active`; a project-owned record that is `incomplete`, `ambiguous`, `contradictory`, or not `active` is `untrusted`. A system resource keeps its existing project-owned override proof. A `project-owned` classification gives no ownership or freshness contribution and no permission to write the asset, and it waives no other check: Store guards, path safety, configured routing, target ownership, override rules, and prepared-plan proof keep their own refusals. For a project-owned router that a guarded operation does not write, the operation checks its path with `lstat` only (a link or a non-plain file is `unsafe`; an absent file is `missing`); for a project-owned path that the operation would write, its existing target ownership check refuses and names the per-path return-to-management disposition. A ledger that breaks a loader rule is a ledger defect (R-UPGRADE-CLASS-8), not an ownership classification.
- R-UPGRADE-CLASS-3 (MUST): Steps 2 to 4 run only for trusted assets, each step only when every earlier step passed. Step 2 checks path safety, presence, and parse: a link in the managed path or a path that is not a plain file is `unsafe` and is not read; an absent file or block is `missing`; broken markers or an unparseable body are `malformed`. A selected Skill exposure in its recorded `symlink` form is its recorded form, is not `unsafe`, and is never followed. The check of R-UPGRADE-CLASS-2 reads the text of the link and not its target. Step 3 compares the actual managed body with the recorded installed hash in the Store, never with the running template: a difference is `edited`, equality is `intact`. Step 4, only for `intact`, compares the actual body with the running package's body for this project's profile: the same bytes are `fresh`, also when the versions differ, and different bytes are `stale`. Where the running package has no body for a path, or the asset is a Skill file, freshness is `not-checked`, which changes nothing and is never reported as `fresh`. An `edited` asset is `protected`, with freshness `not-checked`, also when its body equals the new template, and setup never adopts or replaces it without the person's reviewed conflict choice.
- R-UPGRADE-CLASS-4 (MUST): the classifier is not a new gate on every mutation. It gates exactly these operations, after Step 0 and before any project or Store write: `project.surface.ensure`, `resource.ensure`, `project.layout.apply`, and `project.path-hygiene.repair` with apply when its proposed change set names a path that has a Store file record. `compatible` proceeds; `upgrade-required`, `conflict`, and `unsafe` refuse with codes `upgrade-required`, `managed-asset-conflict`, and `managed-asset-unsafe`, write nothing, and leave the project, the Store, and host config unchanged. Each guarded operation keeps its existing checks. Not gated, and each keeping its existing guards: the repair path (`setup`, `setup reconfigure`, `setup --adopt`, `setup skills`, `setup backup`, project `setup remove`, and the MCP `setup_plan`); machine-only commands (`setup system`, machine `setup remove`, and `uninstall`); `update`, which classifies each project for itself and writes only under R-UPGRADE-CLASS-16 and R-UPGRADE-CLASS-17; Store maintenance and recovery (Store check and clean, the schema migration route, and `project state recover`); checkout record operations; Store-record writers such as `project checkpoint`, work queue and evidence writes, lifecycle writes, layout prepare and verify, factory writes, and decision writes; content repairs that skip managed files; and every read-only operation, which may add a `compatibility` warning field only from a classification that obeys Steps 0 to 2. A stale project never refuses work on another project in the same Store. The diagnostic surfaces `setup compatibility check`, `project state status`, `setup status`, and the plan step of `setup` and `setup reconfigure` show the same classification and never write; for an unsafe asset they report the path and form from `lstat` only. A newly found writer of a managed project asset outside setup joins the gated set only by a reviewed change to this list.
- R-UPGRADE-CLASS-5 (MUST): the repair commands are never refused by the classifier. `update` is also a repair path for each project that R-UPGRADE-CLASS-16 admits, with the same plan step and the same apply step. Their plan step classifies every managed asset and plans the scoped repair of [PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-33 with the record outcomes of [PRD 05](05-installation-profile-and-manifest-lifecycle.md) R-INSTALL-PLAN-2. They keep Step 0, path safety, the plan snapshot compare-and-swap between plan and apply, and validation of each written block before the write; a file that changed since the plan is not written, and a plan with a refusal writes nothing. Every guarded refusal names `setup reconfigure` (interactive for a conflict), `setup skills` after the person moved the wrong path away when only Skill links or copies are wrong, or no command for `unsafe`, and that path is not guarded, so refusal, recovery as printed, and the original command never deadlock. A prepared `project layout apply` whose before-bytes changed during a repair stops at its existing byte proof, and the person prepares again.
- R-UPGRADE-CLASS-6 (MUST): an ownership item is a path whose loaded records fail Step 1. Its admissible outcomes by state: a fully proved `project-owned` path can be adopted per path and otherwise stays the person's file with its records carried; a project-owned path that is incomplete, has competing claims, or is not `active`, a managed record with `provenanceState` `incomplete`, an `ambiguous` or `contradictory` record (adoption only per path, with every claim shown, never by a batch policy), and a `preserved-export` or `superseded-managed` record can each be adopted per path or kept by a resolved keep, in which case it stays `untrusted`; a `conflict` record follows the existing conflict review; an untracked path can be adopted or kept with no record written. Without a disposition the item is unresolved and nothing is published. Equal bytes change nothing in this list: a path whose bytes equal the running body is still an ownership item when its records fail Step 1, and it is never promoted by `--yes`, a batch policy, or equality. An `edited` path stays protected also when its records are defective. Markers, git history, equal bytes, and earlier history are context, never ownership proof.
- R-UPGRADE-CLASS-7 (MUST): record repair, which restores managed metadata without a byte write, is offered only when independent evidence other than the defective record proves, for the same project identity, checkout, path, and source, that Make Docs recorded these exact bytes as `managed-snapshot`, `verified`, and `active`, and that no later recorded disposition changed that. A record never proves itself by its own installed hash. Until an evidence class is proven to meet this bar, record repair is neither offered nor built. If a proven restored baseline is stale, the block update is its own item, and without authority for it the result stops truthfully at `upgrade-required`.
- R-UPGRADE-CLASS-8 (MUST): a committed ledger, or a candidate ledger that a pending or failed operation saved, that fails the unchanged loader is a ledger defect, not an ownership state. The loader is not relaxed. For a committed ledger defect, setup, the guarded operations, and the diagnostics fail closed for that checkout with `ledger-invalid`: they name the failed rule and record path, the project identity, the checkout, and the selected Store home, report no ownership classification, write nothing, and name a recovery command only when one is admitted ([PRD 38](38-global-store-and-project-state.md) R-XFER-11 and R-XFER-12). `project state recover` does not load the committed ledger and is not vetoed by it. Automated repair of a committed ledger that does not load, or of a pending operation with no admitted mode, is not supported; Make Docs keeps the ledgers, the operation, and the project files as they are. A future repair route needs its own design with its approval, identity checks, restored snapshot, and a published ledger that passes the unchanged loader.
- R-UPGRADE-CLASS-9 (MUST): a guarded refusal carries, in the CLI and MCP alike, `ok: false`, the `code`, a `message`, `compatibility` with the summary state, the distinct known `recordedSourceVersions` (with `unknown` once when an asset is unknown), the `runningVersion`, and every asset that is not trusted, intact, and fresh, each with `missingProof` when its trust failed, and `recovery` with its command, argument list, kept harness methods and resources, and written paths, or `null`. For `ledger-invalid`, `compatibility` is `null`, `recovery` is `null`, and `ledgerDefect` names the rule and record path. [PRD 07](07-cli-command-surface-and-lifecycle.md) R-SETUP-CLI-30 owns the human text.
- R-UPGRADE-CLASS-10 (MUST): the diagnostics of a nested project describe that project only: for a child with its own identity, `project state status` and `setup_compatibility_check` name the child identity, the selected Store home, and that its local installation files are missing when only a backup remains and no config exists. They never load the parent's config or identity, never fall back to it, and repair nothing.
- R-UPGRADE-CLASS-11 (MUST): the guarantee that a refusal after admission of a recovery apply leaves the Store, its lock files, and its session entries as they were, and the Windows session cleanup behavior of such a refusal, are not part of this authority. Today's behavior stays for them, and the gap is tracked in [risk register entry D-095](03-open-questions-and-risk-register.md#d-095-no-guarantee-yet-for-refusals-after-admission-of-a-recovery-apply). No text of this authority says that such a refusal changes nothing.
- R-UPGRADE-CLASS-12 (MUST): the shipped router and reference text tells an agent without the CLI, when managed instructions look out of date: never edit inside a Make Docs managed block or an ownership record; say that the managed instructions differ from the instructions of the Make Docs version the person runs, and call them older only when that is known; give the recovery shape with the person's own harness choices (interactive `setup reconfigure`, or the per-path disposition the person already chose); never claim a file is managed or trusted; for a ledger defect, give the no-recovery text and no command; never tell a person to run a recovery mode that status did not name or to edit, move, or delete a Store record; add no wait for a person; and continue ordinary content work. A change to the classifier states, refusal text, recovery command, or recovery admission triggers review of that text, and the reverse.
- R-UPGRADE-CLASS-13 (MUST): planned proof is MD-7 cases U1 to U43 with the plan integration cases W36-I8, W36-I9, and W36-I13 in the [W36 R0 validation traceability](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/08-validation-traceability.md): an authentic published-package regression with snapshots before the command, right after the refusal, after recovery, and after a repeat; a configured harness method with host files; CLI and MCP parity; and the Windows, macOS, and Linux installed-package matrix ([risk register D-041](03-open-questions-and-risk-register.md#d-041-core-platform-parity-is-broader-than-current-windows-proof)). U32 and U34 count only for their in-scope parts; the deferred variants U32 (g) and (g2) are reference IDs for the work of D-095 and are not proof of this authority. The owner-reported ownership refusal (risk register D-089) is a reported case: its explanation by a recorded `project-owned` router is a conditional hypothesis, not a diagnosis. No case has run.
- R-UPGRADE-CLASS-14 (MUST): a foreign path claim ([PRD 38](38-global-store-and-project-state.md) R-CHECKOUT-16) is reported by the checkout identity check before Step 1. It is not a compatibility state; the classifier does not run for that folder until the claim is resolved.

The next requirements are for `make-docs update` ([PRD 39](39-cli-command-model-and-operation-registry.md) R-UPDATE). They are target requirements.

- R-UPGRADE-CLASS-15 (MUST): a trusted block or whole managed file that differs from its record, and a file that is at a managed path and has no record, get one more fact, `knownText`: `running` when it equals the text of the running version for this project's profile, `published` when it equals a text that an earlier published version shipped, or `none`. A Skill file and a missing file do not get the fact. The package carries the hashes of all managed texts that earlier published versions shipped. With `published`, the fact also names the first version that shipped the text. The fact changes no integrity state, no code, and no protection. It changes only the reason text and which group of `update` the path can enter. It never proves who changed the file.
- R-UPGRADE-CLASS-16 (MUST): `update` changes a project with no extra question only when all of this is true: the identity and the folder match; there is no foreign path claim, unfinished operation, or live lock; no merge is unfinished and no managed file is in conflict; every managed asset is trusted and intact, or has `knownText` `running` with a trusted record or with no record, or is in the group of R-UPGRADE-CLASS-17, or is a new file with no record and an empty place; and the plan of the project has no conflict and no ownership item. One path that fails sends the whole project to the person. For `knownText` `running`, only the record changes. A file with no record gets a record, for example a file that is new in this version and came with `git pull`. A file with no record and any other text than a known Make Docs text needs the person. The path, the checkout, and the hash must be the ones on the approved screen, and the rest of the record must be trusted.
- R-UPGRADE-CLASS-17 (MUST): a path with `knownText` `published` enters the group "Older Make Docs text, cause unknown" only when Git has the same text committed and there is no staged or unstaged change in that file. Branch, record, and bytes are checked again before the write. Otherwise the project needs the person. With no Git repository, the project needs the person.
- R-UPGRADE-CLASS-18 (MUST): the proof is cases A23 to A38, A50, and A61 of the [W38 R0 backlog](../work/2026-12-15-w38-r0-one-command-update/00-index.md#acceptance-cases). They include a project that 2.0.9 made, with and without local resource copies.

## Compatibility Bridge Contract

- R-BRIDGE-1 (MUST): every changed or retired Store field, table, receipt, manifest, ledger, or local operational form uses a versioned reader and a bounded bridge before removal. After cutover, only the accepted target form receives new writes. Dual writes to old and new authority forms are forbidden.
- R-BRIDGE-2 (MUST): before migration, verify source schema, exact package, checkout binding, active locks, pending operations, and backup space. Create and verify a recoverable Store backup before the first destructive schema action. Record intent before writes and use the shared operation journal when database and file changes cross one transaction boundary.
- R-BRIDGE-3 (MUST): preserve verified checkout identifiers. Old device and inode values are legacy evidence only. Unknown or opaque data remains preserved outside the new authority model until an explicit export or deletion action is approved. Project content is never deleted as a schema side effect.
- R-BRIDGE-4 (MUST): every bridge register entry contains a stable bridge id, old form, target form, first bridge version, owner, proof that old-form writes stopped, deterministic remaining-state check, last supported old version or other measurable end condition, removal phase or release, required tests, retention and export rule, and separate deletion approval.
- R-BRIDGE-5 (MUST): a bridge without an owner and measurable exit is not temporary and cannot be introduced. A bridge can be removed only after target reader, writer, verifier, repair, and recovery pass; every old fact is migrated, exported, preserved as opaque history, or separately approved for deletion; affected core capabilities pass the exact installed package on Windows, macOS, and Linux; and the owner separately approves the removal action.
- R-BRIDGE-6 (MUST): a newer unknown, corrupt, or unclear schema fails closed for Store-backed mutation while Store-free work continues. Older packages fail closed on a newer schema and never rewrite it. A pre-project failure restores the verified Store backup. A post-project failure uses the recorded resume or rollback path.
- R-BRIDGE-7 (MUST): router ownership evidence is interpreted under the source manifest schema. For a supported schema-1 manifest, an exact whole-file hash match is trusted legacy ownership and the absence of V2 managed-block markers is an expected legacy state. A whole-file hash mismatch, partial or malformed V2 marker, nested or duplicated marker, or contradiction between schema and file evidence fails closed before operation creation. The reviewed bridge converts an exact legacy router to the current managed-block form and preserves any separately classified project content.

### Checkout Verification Compatibility

- R-MOVE-COMPAT-1 (MUST): a missing binding at the current path is not proof of a missing install. Resolve valid declarative project identity and read its candidate checkout records before fresh-install classification, fallback recognition, or editable setup selections. An unresolved moved-install candidate remains a path review or a precise blocked state. It is not converted into `missing-manifest-recognizable` or a fresh install merely because path-bound manifest lookup returns no record.
- R-MOVE-COMPAT-2 (MUST): checkout verification evidence has a versioned reader inside the existing `installation_checkouts.verification_json` field. Evidence version 2 is the current target form; its first writer release is 2.0.6. Retain the evidence-version-1 reader for 2.0.5 records. This transition changes no database schema and authorizes no Store bootstrap, broad migration, cleanup, or adoption.
- R-MOVE-COMPAT-3 (MUST): before a selected version 1 record can receive version 2 evidence, validate the saved ledger and its project identity, verify its digest against the prior verification record, and prove each saved ownership class and provenance against the target. Current managed blocks must match their independently saved block hashes. Fully owned files must match their trusted saved full-file facts. Project-owned config is not a fully owned file for this test, even when an old ledger or aggregate captured all its bytes. Validate its declared identity without requiring old config-byte equality. Valid config identity and outside user text follow [PRD 24](24-project-configuration-and-convention-overlay.md#declarative-identity-and-settings) and [PRD 15](15-agent-instruction-ownership-and-managed-blocks.md#checkout-move-ownership-proof).
- R-MOVE-COMPAT-4 (MUST): missing per-block proof, an unknown evidence version, contradictory provenance, an invalid ledger, unsafe reads, or an unsupported Store schema stops only the affected move with the failed rule and one safe next action. Current file bytes, a matching project ID, source absence, and user approval cannot replace missing saved proof. Do not reset a checksum or create a new baseline to pass the move. Preview cannot replace old evidence. A released source under PRD 38 R-CHECKOUT-20 replaces only the old-path absence fact; every proof this requirement names still applies.
- R-MOVE-COMPAT-5 (MUST): apply may save the proved version 2 evidence only with the selected atomic path update under [PRD 38](38-global-store-and-project-state.md#checkout-binding-and-path-update-safety-r-checkout). Preserve the ledger, ownership claims, existing receipt history, and exact active-recovery snapshots. All corrected-writer verification updates use version 2; do not dual-write verification versions.
- R-MOVE-COMPAT-6 (MUST): verification-evidence version 1 is distinct from manifest schema 1. R-BRIDGE-7 still owns authentic legacy whole-file router adoption. The evidence bridge cannot bypass that proof or use the absence of later markers as evidence of damaged authentic legacy ownership.

| Evidence bridge field | Contract |
| --- | --- |
| Stable bridge ID | `checkout-verification-v1-v2` |
| Old and target forms | Verification JSON version 1 aggregate whole-file facts; version 2 ownership-scoped facts |
| First writer and owner | 2.0.6; checkout move service under PRD 38 |
| Writer cutover proof | Corrected-writer tests prove new verification writes use version 2 only. Known old writers are stopped under R-MIG-STORE-1 and PRD 38 R-XFER-6 before apply. |
| Remaining-state check | Read-only count of verification rows by supported evidence version; unknown forms remain visible and block the affected move |
| Measurable end and retention | Keep each version 1 row until its selected reviewed apply independently proves and replaces it. Preserve opaque or unproved evidence. |
| Reader removal | No removal in this repair. A later compatibility decision must name the removal release, native installed proof, and separate deletion approval under R-BRIDGE-5. |
| Required proof | Authentic 2.0.5 seed; unchanged blocks with outside edits; missing/changed/unknown proof; schema-1 adoption; no durable preview change; atomic apply and retry |
| Export and deletion | Existing scoped local export and retention rules apply. No implicit export, history cleanup, or deletion is authorized. |

The old-binary limit is explicit. After version 2 evidence exists, released 2.0.5 is tested only for refusal of a further relocation that presents unfamiliar move evidence, without losing the saved rows or history. This does not promise that an immutable old binary refuses ordinary reads or writes at an already-bound path. It is not downgrade support. The shared operation reports this boundary; it cannot claim to enforce new code in an unsupported old binary.

## Existing-Project Adoption Boundaries

Under [R-OBL-COMPAT](45-deferred-obligation-governance.md#r-obl-compat-existing-project-adoption) and [R-NUAT-COMPAT](46-naive-end-user-acceptance-testing.md#r-nuat-compat-existing-artifact-adoption), existing Make Docs projects adopt the new contracts conservatively at the first qualifying lifecycle, coverage, reconciliation, or phase-close event after upgrade. Historical phases are not retroactively failed, archived artifacts are not rewritten, and existing UAT/manual-test artifacts remain valid evidence unless a later qualifying slice requires them to be supplemented.

Performance Evidence Governance is adopted only at the first qualifying design, change-plan, PRD-maintenance, work-generation, coverage, or phase-close event after adoption. That event inventories active current PRDs and work and routes each performance candidate through its existing owner; it does not retroactively fail a completed phase, relabel historical evidence, invent or tighten a target, promote an observed baseline, fabricate a missing run or pass, broaden supported scope, rerun an existing benchmark, or certify prior green output. Existing benchmark scripts and results remain implementation or evidence assets according to their actual ownership and are not deleted, moved, rewritten, or treated as current proof merely because [PRD 48](./48-performance-evidence-governance.md) exists.

Modified managed resources continue to follow the fail-closed classification and explicit-disposition rules. PRD maintenance itself performs no Store rewrite; implementation of the general `runs` and `run_evidence` contract follows the separately reviewed Store migration boundary, and opaque legacy `playbook_runs` is never converted automatically.

## Contracts and Data

The named paths, schemas, state records, metadata fields, and evidence shapes in Requirements are normative contracts for this capability.

## Integrations

This capability integrates with the adjacent current authorities linked from Requirements and Source Anchors; those authorities remain owners of their own boundaries.

Performance adoption integrates with [PRD 48](./48-performance-evidence-governance.md), the [accepted guardrails design](../designs/2026-08-12-performance-testing-guardrails.md), and the [W19 R2 plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md); this compatibility PRD owns conservative adoption and migration safety, not performance profile semantics.

## Rebuild Notes

Implementation evidence: the installed 2.0.5 CLI does not yet satisfy the checkout-move repair contract. [D-049](03-open-questions-and-risk-register.md#d-049-moved-checkout-setup-bypasses-project-identity-and-managed-block-ownership) remains open. These requirements define the expected 2.0.6 behavior; they do not claim code, package, or live-repair proof.

A rebuild must preserve the requirement identifiers, stable semantic anchors, ownership boundaries, and failure-safe behavior stated here. Implementation evidence does not silently weaken this authority.

### Reviewed Project Layout Recovery

R-ASSET-MIG-1 (MUST): `project layout preview` inventories every selected legacy file and empty directory, its ownership or provenance, expected bytes or empty state, destination, planned link edits, and blockers. Its review digest binds the full inventory, map, config-derived audience resolution, and links. The read-only preview writes neither Store nor project.

R-ASSET-MIG-2 (MUST): `project layout prepare --review <digest> --mode cli|manual` recomputes that snapshot and stops on drift. It records the complete reviewed intent, byte identities, recovery copies, and explicit conflicts in the R3 Store service before any project mutation. Repeated `--map <source>=<destination>` values are project-relative, bounded, and included in the digest. A missing or unsafe Store stops this required operation without local fallback.

R-ASSET-MIG-3 (MUST): `project layout apply <operation-id>` executes a CLI-mode plan. `project layout verify <operation-id>` validates a manual-mode plan after a person or agent follows its exact instructions. Both use the same byte, source, destination, and link expectations. Preparation releases the live process lock, while the pending Store operation blocks conflicting supported writes. Apply and verify reacquire the normal lock. Existing `project state status` and `project state recover` expose pending work and recovery; no separate migration engine or local journal is allowed.

R-ASSET-MIG-4 (MUST): remove inventoried obsolete empty system directories only after an empty-state recheck; never prune current required system-router directories. Map shared `docs/artifacts/**` and `docs/assets/artifacts/**` into `docs/assets/project/**`; adopted legacy archives into `.make-docs/archive/**`; proved legacy Library audiences into their effective Persona paths; and retired Playbooks into `.make-docs/archive/legacy-playbooks/**`. Preserve relative content structure. A former default `developer` maps to `maintainer` only with proof; a custom `developer` or any `agent` slug needs an explicit reviewed decision. Unknown source purpose, ambiguous audience, changed content, collision, link escape, or conflicting metadata blocks the affected move.

R-ASSET-MIG-5 (MUST): an explicit reviewed move may relocate project-owned or modified content without transferring ownership to the product. Copy and verify expected destination bytes and planned links before exact source removal. An identical destination needs byte and provenance checks; a differing one requires a new reviewed map. Preserve substantive historical bytes and past claims. Record only the exact mechanical link repairs and verify their targets. Manual verification must detect new source entries, unexpected leftovers, changed destinations, and unresolved links. It keeps the operation pending on any mismatch and cannot infer completion from a successful command exit.

R-ASSET-MIG-6 (MUST): test complete and partial CLI/manual moves, resumption, concurrent writer exclusion, changed inputs, unsafe paths, conflicting destinations, real project content, and empty-directory cleanup. Completion permits only named, verified archival or backup exclusions outside active legacy routing. Ordinary work without the CLI remains valid; it does not authorize unreviewed legacy cleanup.

## Requirement History

### 2026-09-24 — W22 R0 P8 Authentic Schema-1 Router Reopening

- Affected requirement or section: `Compatibility Bridge Contract`, classification priority, and router ownership
- Previous contract: P8 scoped ownership review to planned router targets, but compatibility classification still required current managed-block markers before it would compare a legacy router's schema-1 whole-file hash.
- Replacement contract: A supported schema-1 router with an exact manifest whole-file hash is trusted legacy ownership. Missing V2 markers are expected in that exact state. Hash mismatch and malformed, partial, duplicated, nested, or contradictory V2 markers remain hard stops before mutation.
- Rationale: An authentic older package cannot contain markers that did not yet exist. Exact source-schema evidence must govern the bridge without weakening the current fail-closed boundary.
- Source: [W22 R0 P8 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/08-router-ownership-and-reviewed-reinstall-repair.md)

### 2026-09-23 — W22 R0 P8

- Affected requirement or section: `Classification priority`, `Ordered Migration`, `Backup-and-reinstall safety`, and router ownership
- Previous contract: Missing-manifest fallback scanned recognizable router names across the repository, and backup-and-reinstall safety did not define how a completed reviewed removal continues when removal and reinstall are separate operations.
- Replacement contract: Active discovery excludes inactive backup roots, router ownership is checked only for planned target paths, shared routers preserve all non-Make-Docs bytes, and a completed reviewed removal with verified backup evidence can continue through plain setup under the same project and checkout identities.
- Rationale: Backup copies and unrelated project routers are not active Make Docs ownership claims. A successful reviewed removal must not lead to a public recovery command that does not exist.
- Source: [W22 R0 P8 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/08-router-ownership-and-reviewed-reinstall-repair.md)

### 2026-09-18 — W22 R0

- Affected requirement or section: `Quiescence and Mutation Barrier`, `Ordered Migration`, and `Compatibility Bridge Contract`
- Previous contract: Migration required classification, backup, journals, and preservation, but each temporary reader or legacy form did not require one measurable exit contract and old-write stop.
- Replacement contract: Each old form uses a versioned reader, one target writer, a complete bridge register entry, a measurable exit, and separate removal approval.
- Rationale: A compatibility layer without an owner and exit condition becomes a second permanent authority.
- Source: [W22 recovery design](../designs/2026-09-18-store-architecture-recovery-and-platform-neutral-foundation.md) and [W22 plan](../plans/2026-09-18-w22-r0-store-architecture-recovery-and-platform-neutral-foundation/00-overview.md)

### 2026-09-15 — W19 R7

- Affected requirement or section: `Ordered Migration` rollback rules
- Previous contract: Resume and rollback used one saved operation and verified evidence, but the contract did not define how plan completeness controls the offered action or how to close a proved zero-effect incomplete operation.
- Replacement contract: An incomplete plan cannot resume. A zero-step, equal-ledger, unlocked operation can finish through an explicit no-effect rollback. Ambiguous or changed evidence offers no destructive action.
- Rationale: The installed CLI recommended resume for a pending operation that the recovery command correctly refused because its plan was incomplete.
- Source: [W19 R7 design](../designs/2026-09-15-setup-interview-and-recovery-correction.md) and [plan](../plans/2026-09-15-w19-r7-setup-interview-and-recovery-correction/00-overview.md)

### 2026-08-08 — W10 R3

- Affected requirement or section: `Document identity and current authority`
- Previous contract: The capability was represented as a standalone editorial change record whose title and structure described how the PRD set was modified.
- Replacement contract: This document now states the current compatibility classification, conservative migration, and failure-safe adoption requirements inline as product authority.
- Rationale: Active PRDs describe the current product shape; editorial operations belong in plans, work, and history.
- Source: [Compatibility and migration design](../designs/2026-06-19-compatibility-audit-and-migration-disposition.md)

### 2026-08-14 — W19 R1

- Affected requirement or section: `Classification priority`, `Source states`, `Disposition meanings`, `Quiescence and Mutation Barrier`, `Ordered Migration`, `Migration safety`, `Backup-and-reinstall safety`, `Rollback`, and `Validation boundary`
- Previous contract: Compatibility used a mostly one-dimensional state/disposition table, allowed overwrite-or-skip review, treated rollback as a future restore concept, and did not require a verified quiescence barrier or bounded facet plan before migration.
- Replacement contract: Classification is fail-closed across top-level states plus resource, filesystem, manifest-provenance, Store, legacy-asset, path-safety, and optional-agentics facets; one locked snapshot governs explicit file dispositions, backup, transform, rollback, update, uninstall, and cross-platform release validation while opaque legacy state and user-owned content remain preserved.
- Rationale: Recovery must make ownership uncertainty non-destructive and make every migration repeatable, reviewable, restorable, and unable to race a legacy writer.
- Source: [Accepted W19 R1 recovery design](../designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md) and [W19 R1 recovery plan](../plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md)
### 2026-09-09 — W19 R3

- Affected requirement or section: Classification priority; Quiescence and Mutation Barrier; Ordered Migration; Rollback
- Previous contract: The legacy order installed a local manifest before Store checkpoint 9. Rollback used the project manifest and local backup metadata.
- Replacement contract: The Store is ready before project mutation. Import and cleanup are verified. Scoped rollback uses Store authority and preserves later user edits. At package acceptance on 2026-09-09, implementation had not started. The owner later accepted the delivered result recorded in the W19 R3 phase closeout.
- Rationale: Make Docs tool state needs one Store authority. Project knowledge remains local.
- Source: [Store-owned installation and migration state design](../designs/2026-09-09-store-owned-installation-and-migration-state.md) and [W19 R3 plan](../plans/2026-09-09-w19-r3-store-owned-installation-and-migration-state/00-overview.md).

### 2026-09-09 — W19 R4 Asset and Persona Recovery

- Affected requirement or section: `Reviewed Project Layout Recovery` and current asset, bootstrap, migration, or storage statements in this owner.
- Previous contract: Legacy transformations allowed only clean managed moves and had no reviewed, resumable path for relocation of real project content. Prior dated records retain their historical claims.
- Replacement contract: Shared material uses `docs/assets/project/`; audience assets use on-demand Persona children; archives remain `.make-docs/archive/`. Short routing exposes defaults and configured harness files without a CLI. Reviewed layout moves use the R3 Store service and verify content and links. Existing local-state prose is aligned with the completed R3 boundary.
- Rationale: Finish the missed consolidation requirement and remove active instructions that can restore legacy paths. This is the W19 R4 draft implementation target, not a runtime completion claim.
- Source: [asset and Persona design](../designs/2026-09-09-project-assets-and-persona-discovery.md); [W19 R4 plan](../plans/2026-09-09-w19-r4-project-assets-and-persona-discovery/00-overview.md).

### 2026-09-16 — W19 R8

- Affected requirement or section: `Ordered Migration`, migration reentry, and rollback
- Previous contract: Store classification and recovery were fail-closed, but invalid input or a later setup-subplan failure could leave no reachable setup path or could hide an independent valid result.
- Replacement contract: Every supported prior state has a reachable repeat or recovery action. Input refusal before mutation creates no blocker. Independent verified subplans remain complete. CLI and Store-access remediation does not require working Store or MCP access in the maintainer checkout.
- Rationale: The observed upgrade and setup paths could stop before Store access was installed and then require the same broken setup path to continue.
- Source: [W19 R8 design](../designs/2026-09-16-store-access-bootstrap-and-remediation.md) and [plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)

### 2026-10-31 — W22 R1

- Date: 2026-10-31.
- Coordinate: W22 R1.
- Affected requirement or section: classification priority; `Checkout Verification Compatibility`; `Compatibility Bridge Contract`.
- Previous contract: classification resolved declarative identity and checkout state, and versioned compatibility preserved trusted source-schema ownership. It did not name the per-checkout verification-v1/v2 transition or require moved-record review before a fresh-install fallback.
- Replacement contract: moved-record discovery precedes fallback classification. Evidence version 2 uses independent saved ownership proof in the existing JSON field, retains a version 1 reader, and commits only with a reviewed path update. Unknown or missing proof stops that move; authentic manifest-schema-1 whole-file adoption remains distinct.
- Rationale: preserve existing installs without blessing current bytes, hiding a schema migration, or claiming new enforcement in an immutable old binary.
- Source: [ownership plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/01-authority-and-ownership.md), [move plan](../plans/2026-10-31-w22-r1-checkout-move-and-block-ownership/02-setup-path-move-flow.md), and [scoped work](../work/2026-10-31-w22-r1-checkout-move-and-block-ownership/00-index.md).

### 2026-11-13 — W22 R2

- Date: 2026-11-13
- Coordinate: W22 R2
- Affected requirement or section: Requirements; source states.
- Previous contract: A recognizable tree without a local manifest could enter generic missing-manifest migration even with valid portable project identity.
- Replacement contract: Valid project identity with no verified target ledger is classified as a portable unregistered checkout before generic fallback. Binding presence remains separate from ledger trust.
- Rationale: Setup must offer the correct safe adoption action for a clone.
- Source: [Portable checkout adoption plan](../plans/2026-11-13-w22-r2-portable-checkout-adoption/02-prd-authority.md).

### 2026-12-08 — W36 R0 Upgrade Classification

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: new `Upgrade Compatibility Classification` (R-UPGRADE-CLASS-1 to R-UPGRADE-CLASS-5, R-UPGRADE-CLASS-9, R-UPGRADE-CLASS-12, and R-UPGRADE-CLASS-13); `Ordered Migration`.
- Previous contract: Not specified as a classifier. The router evidence check compared the router body with the running package's template and gave one message for an edited block, a malformed block, and an intact block from an older template. Its recovery named `setup reconfigure`, which then refused without explicit harness methods.
- Replacement contract: Integrity against the recorded hash comes before freshness against the running template. Four guarded operations refuse with three codes and one copyable recovery, the repair path is never guarded, other work is not blocked, and CLI and MCP give the same result.
- Rationale: The accepted MD-7 design. An upgrade must not block normal work with a vague message, and its recovery must not refuse for the same reason. These are target requirements; nothing here is claimed as implemented.
- Source: [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md), its [evidence record](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-upgrade-evidence.md), and the [W36 R0 Track A plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/01-track-a-setup-and-upgrade.md#p4-upgrade-compatibility-classifier-and-recovery).

### 2026-12-08 — W36 R0 Router Ownership and Plan Agreement

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: classification priority item 3; the disposition item of `Ordered Migration`; R-UPGRADE-CLASS-2 and R-UPGRADE-CLASS-6 to R-UPGRADE-CLASS-8, R-UPGRADE-CLASS-10, and R-UPGRADE-CLASS-11.
- Previous contract: Classification priority item 3 treated a project-owned router or resource with a valid current hash, a matching file record, matching source identity, and a matching router receipt or resource projection as clean for sync classification. The disposition item of `Ordered Migration` named "preserve as project-owned". Not specified: one ownership rule shared by setup, the guard, and diagnostics; ownership items and their outcomes; a record repair bar; the ledger defect boundary; and nested-project diagnosis.
- Replacement contract: The disposition item names keep with the record outcome that PRD 05 R-INSTALL-PLAN-2 owns. One Step 1 rule for setup, the guard, and diagnostics; a project-owned router also needs `verified` and `active`, and an incomplete or inactive one is untrusted; ownership items with admissible outcomes per state and no promotion from equal bytes; record repair only above an independent evidence bar; a ledger that does not load is a defect reported as `ledger-invalid`, with recovery admission owned by PRD 38; nested diagnostics describe the child only. The guarantee for refusals after admission of a recovery apply is stated as a limit and deferred.
- Rationale: The accepted subset of the MD-7 ownership amendment under the owner-approved scope split of 2026-12-08 (plan decision record PD-27). An implementation defect is not recorded here as a previous product contract.
- Source: [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md) D2 and D3.2 to D3.4, the [reported ownership evidence](../assets/project/2026-12-08-setup-upgrade-and-release-design-evidence/md7-reported-ownership-evidence.md), and the [ownership amendment integration record](../assets/project/2026-12-08-w36-r0-plan-records/ownership-amendment-integration-record.md).

### 2026-12-08 — W36 R0 Checkout Path Claim Release and Machine Store Scope

- Date: 2026-12-08
- Coordinate: W36 R0
- Affected requirement or section: New R-UPGRADE-CLASS-14; one link sentence appended to R-MOVE-COMPAT-4; its rule is unchanged.
- Previous contract: Not specified.
- Replacement contract: A foreign path claim is not a compatibility state and is reported before Step 1. A released move source replaces only the old-path absence fact.
- Rationale: The owner-requested MD-10 amendment of W36 R0. These are target requirements; nothing here is claimed as implemented.
- Source: [Checkout Path Claim Release and Machine Store Scope design](../designs/2026-12-08-checkout-path-claim-release-and-machine-store-scope.md).

### 2026-12-15 — W38 R0

- Date: 2026-12-15
- Coordinate: W38 R0
- Affected requirement or section: R-UPGRADE-CLASS-4; R-UPGRADE-CLASS-5; new R-UPGRADE-CLASS-15 to R-UPGRADE-CLASS-18.
- Previous contract: `update` was a machine-only command that no project classification concerned. A block that differs from its record had one state with no more detail.
- Replacement contract: `update` classifies every project and updates only the safe ones. A known Make Docs text is recognized, so the person can approve it in a named group. Every protection state stays.
- Rationale: One command must update every safe project and must never overwrite text that a person wrote. These are target requirements.
- Source: [One Command Updates the Whole Computer design](../designs/2026-12-15-one-command-update.md) and the [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md).

### 2026-12-15 — W38 R0 P1

- Date: 2026-12-15
- Coordinate: W38 R0 P1
- Affected requirement or section: R-UPGRADE-CLASS-15; R-UPGRADE-CLASS-16.
- Previous contract: Only a file that differs from its record got `knownText`. Not specified: a file that has no record and already has the new text.
- Replacement contract: A file with no record also gets `knownText`. When its text equals the new text, it is in the named group for files that are already new, and only a record is added.
- Rationale: A pull brings files that are new in a version. This computer has no record of them, and they must not send the whole project to the person.
- Source: [W38 R0 P1](../work/2026-12-15-w38-r0-one-command-update/01-read-only-plan.md).

### 2026-12-15 — W38 R0 P3

- Date: 2026-12-15
- Coordinate: W38 R0 P3
- Affected requirement or section: R-UPGRADE-CLASS-2.
- Previous contract: Each selected Skill output needed a `selected-skill` record. Setup writes `managed-snapshot` for the shared body of a Skill, so a clean project with a Skill in its folder was a conflict for every guarded command.
- Replacement contract: The shared body of a Skill is also trusted with the `managed-snapshot` record that setup writes for it. It still needs membership in the recorded Skill files, and its bytes must still match the record.
- Rationale: A record that Make Docs wrote itself must not send every project with a project Skill to the person.
- Source: [W38 R0 P3](../work/2026-12-15-w38-r0-one-command-update/03-projects.md).

### 2026-12-15 — W38 R0 P3, Skill Links and Copies

- Date: 2026-12-15
- Coordinate: W38 R0 P3
- Affected requirement or section: R-UPGRADE-CLASS-2; R-UPGRADE-CLASS-3; R-UPGRADE-CLASS-5.
- Previous contract: The link or the copy of a Skill needed only its record and its recorded form. The target of a link and the files of a copy were not checked.
- Replacement contract: A link must lead to the exact recorded folder, and a copy must have exactly the recorded files and bytes. The refusal names a step that repairs it, because `setup reconfigure` does not change Skills.
- Rationale: An agent tool could run other text than the Skill that Make Docs trusts.
- Source: [W38 R0 P3](../work/2026-12-15-w38-r0-one-command-update/03-projects.md).

## Source Anchors

- [One Command Updates the Whole Computer design](../designs/2026-12-15-one-command-update.md)
- [W38 R0 plan](../plans/2026-12-15-w38-r0-one-command-update/00-overview.md)
- [Upgrade Compatibility Classification design](../designs/2026-12-08-upgrade-compatibility-classification.md)
- [W36 R0 plan](../plans/2026-12-08-w36-r0-setup-upgrade-and-durable-work-records/00-overview.md)
- [W19 R8 Store Access Bootstrap and Remediation](../designs/2026-09-16-store-access-bootstrap-and-remediation.md)
- [W19 R8 plan](../plans/2026-09-16-w19-r8-store-access-bootstrap-and-remediation/00-overview.md)
- [W19 R7 setup interview and recovery correction](../designs/2026-09-15-setup-interview-and-recovery-correction.md)
- [W19 R7 plan](../plans/2026-09-15-w19-r7-setup-interview-and-recovery-correction/00-overview.md)

- `docs/designs/2026-08-12-make-docs-v2-product-boundary-and-missing-migration-recovery.md`
- `docs/plans/2026-08-13-w19-r1-make-docs-v2-product-boundary-and-missing-migration-recovery/00-overview.md`
- [Accepted Performance Testing Guardrails design](../designs/2026-08-12-performance-testing-guardrails.md)
- [W19 R2 Performance Evidence Governance plan](../plans/2026-08-13-w19-r2-performance-evidence-governance/00-overview.md)
- [PRD 48 — Performance Evidence Governance](./48-performance-evidence-governance.md)
- `docs/designs/2026-06-19-compatibility-audit-and-migration-disposition.md`
- `docs/designs/2026-06-19-package-and-deployment-boundaries.md`
- `docs/designs/2026-06-19-system-asset-delivery-and-materialization-contract.md`
- `docs/designs/2026-06-20-cli-separation-and-mcp-boundary.md`
- `docs/plans/2026-06-23-w10-r3-compatibility-audit-and-migration-disposition/00-overview.md`
- `docs/plans/2026-06-23-w10-r6-cli-separation-and-mcp-boundary/00-overview.md`
- `docs/prd/02-architecture-overview.md`
- `docs/prd/05-installation-profile-and-manifest-lifecycle.md`
- `docs/prd/06-template-contracts-and-generated-assets.md`
- `docs/prd/07-cli-command-surface-and-lifecycle.md`
- `docs/prd/08-skills-catalog-and-distribution.md`
- `docs/prd/10-packaging-validation-and-release-reference.md`
- `docs/prd/16-package-runtime-and-deployment-boundaries.md`
- `docs/prd/17-system-asset-materialization-and-local-bootstrap.md`
- `docs/prd/03-open-questions-and-risk-register.md`
- `docs/prd/25-typescript-runtime-cli-mcp-operation-boundaries.md`
- `docs/prd/28-shared-agentics-installation-and-harness-exposure.md`
- `docs/prd/30-plugin-substrate-and-workflow-bundles.md`
- `docs/designs/2026-06-20-no-scripts-migration-and-skill-refactor.md`
- `docs/designs/2026-06-20-skill-purpose-registry-and-alternate-skills-manifest.md`
- `docs/designs/2026-06-20-shared-agentics-installation-and-harness-redirection.md`
- `docs/designs/2026-06-20-harness-plugin-substrate-and-workflow-bundles.md`
- `docs/plans/2026-06-23-w16-r3-no-scripts-migration-skill-refactor/00-overview.md`
- `docs/plans/2026-06-23-w17-r1-skill-purpose-registry-alternate-skills-manifest/00-overview.md`
- `docs/plans/2026-06-23-w17-r2-shared-agentics-installation-harness-redirection/00-overview.md`
- `docs/plans/2026-06-23-w18-r2-harness-plugin-substrate-workflow-bundles/00-overview.md`
- `packages/cli/src/manifest.ts`
- `packages/cli/src/audit.ts`
- `packages/cli/src/backup.ts`
- `packages/cli/src/uninstall.ts`
- `packages/cli/src/install.ts`
- `packages/cli/src/planner.ts`
- `packages/cli/src/cli.ts`
- `packages/cli/src/compatibility.ts`
- `packages/cli/src/managed-block.ts`
- `packages/cli/src/skill-catalog.ts`
- `packages/cli/src/skill-resolver.ts`
- `packages/cli/src/types.ts`
- `packages/cli/tests/cli.test.ts`
- `packages/cli/tests/compatibility-fixtures.ts`
- `packages/cli/tests/compatibility-fixtures.test.ts`
- `packages/cli/tests/compatibility.test.ts`
- `packages/cli/tests/install.test.ts`
- `packages/cli/tests/audit.test.ts`
- `packages/cli/tests/backup.test.ts`
- `packages/cli/tests/uninstall.test.ts`
- `packages/cli/tests/lifecycle.test.ts`
- `scripts/smoke-pack.mjs`
