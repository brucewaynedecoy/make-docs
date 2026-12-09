# MD-3, MD-4, MD-5, and MD-8 Design Evidence and Provenance

Date: 2026-12-08. Author: design sub-agent, Claude Opus 5.5 (medium). Branch `fix/upgrade-codex-factory-compatibility`, base `4aabf9269557baccee2af58ab98573a3eaae9fe5`.

This file keeps the research facts that the four designs below rely on, so later work does not depend on temporary folders. It is a redacted copy. It is not a design, a plan, a PRD, or a backlog, and it is not product authority. The designs own the decisions. The [decision record](decision-record.md) owns the accepted scope, the owner decisions, and the routine choices.

Designs that use this evidence:

- [Work evidence history](../../../designs/2026-12-08-work-evidence-history.md) (MD-4)
- [Portable factory patterns and model routing](../../../designs/2026-12-08-portable-factory-patterns-and-model-routing.md) (MD-3)
- [Scoped decision authority and decision log](../../../designs/2026-12-08-scoped-decision-authority-and-log.md) (MD-5)
- [Check-in and decision-log operating modes](../../../designs/2026-12-08-check-in-and-decision-log-modes.md) (MD-8)

## Redaction Rules Used

- Temporary folders are written as `<temp-dir>/<name>`. Local checkout paths are written as `<repo-root>`. User homes are written as `<user-home>`.
- No credential, connection key, key hash, connection ID, environment value, prompt body, or transcript is copied. The MCP denial below is quoted without its path.
- Project IDs and work-store unit IDs from synthetic fixtures are kept because they are random fixture values with no meaning outside the fixture.
- Private chat content is summarized. Only short owner quotes that the reviewed proposal already carried are repeated.
- Source files are identified by the first 16 hex characters of their SHA-256 digest, so a reader with the file can check it.

## Source Inputs

| Input | Where it was | SHA-256 (first 16) | Status |
| --- | --- | --- | --- |
| Stage 1 proposal, attempt 3 (approved by the owner for the formal documentation stage) | `<temp-dir>/stage1-proposal-md1-md8/proposal.md` | `d107e569bdbf705b` | Owner-approved scope input |
| Public scope resolution map | `<temp-dir>/stage1-proposal-md1-md8/resolution-map-public-scope.md` | `f3090faaa8c7cac7` | Review input |
| Final proposal review 3 (GPT-6.1 Sol, medium) | `<temp-dir>/stage1-proposal-review3-sol.md` | `eff3bdfb55a666ac` | READY verdict, no material objection |
| MD-4 review pass 2 (Claude Opus 5.5, medium) | `<temp-dir>/md4-review-pass2-opus.md` | `4d05b794083a40f0` | Accepted with defaults D1 to D10 |
| MD-4 synthetic proof folder | `<temp-dir>/md4-pass3-<id>/` | see below | Executed proofs |
| MD-3 research pass 2 | `<temp-dir>/md3-pass2-<id>/research.md` | `c2ce8279101ce7bf` | Source-read research |
| Operating modes research (GPT-6 Astra, medium) | `<temp-dir>/make-docs-operating-modes-research.md` | `c3b2b6a461bfed6f` | Research with limits |
| MD-8 review pass 1 (Claude Opus 5.5, medium) | `<temp-dir>/md8-operating-modes-review-pass1.md` | `917c2845c6081cb5` | Review with corrections |
| Formal design review 1 (GPT-6.1 Sol, high) | `<temp-dir>/stage2-design-review1-sol-<id>/review.md` | `4e6d4d7a172ddbd4` | Not ready; 11 mandatory findings (R1 to R11) and 12 metadata findings |
| Review 1 validation report | `<temp-dir>/stage2-design-review1-sol-<id>/validation.json` | `4201487255b8b4c5` | 12 metadata findings (3 per design), 0 body findings |
| Formal design review 2 (GPT-6.1 Sol, high) | `<temp-dir>/stage2-design-review2-sol-<id>/review.md` | `17df73e9e12a2e6b` | Not ready; six mandatory contract corrections (B1 to B6); all 12 metadata findings stayed resolved |
| Review 2 validation report | `<temp-dir>/stage2-design-review2-sol-<id>/validation.json` | `b60cc4fb2d8dc1de` | 0 metadata and 0 body findings on the attempt 2 files; negative control passed |

## MD-4 Evidence: Work Evidence Overwrite and Loss

### Executed synthetic proofs (public CLI and in-process operation core)

The fixture used an isolated temporary home and a fresh schema-9 Store. Every harness selection was `none`, and no hook was installed. The fixture project had one Wave `2042-06-01-w1-r0-aurora` with phase `docs/work/2042-06-01-w1-r0-aurora/01-first.md` and tasks T1 and T2. Proof file digests: `probe.jsonl` `aa7ba6eb7ec68c59`, `concurrent-read.json` `682b1ba61c5ecd93`, `mcp.err` `d6439e0c64cbad51`.

| ID | What ran | What was observed | Status |
| --- | --- | --- | --- |
| E2 | Two `make-docs work evidence record` calls, kind `review`, target `W1 R0 P1`, payloads `{"marker":"first"}` then `{"marker":"second"}` (21:04:06.479Z and 21:04:06.688Z) | `work evidence read` returned one row with `{"marker":"second"}`. The first record was gone. | Proven |
| E3 | `work.evidence.record` kind `task-proof` for `W1 R0 P1 T1` (unit `wu-b545e70f…`), then for `W1 R0 P1 T2` (unit `wu-07fd14e7…`) | Both resolved to the same phase identity. The read kept only the T2 payload. | Proven |
| E4 | The internal phase checkpoint writer (`buildCheckpoint`) with review status `defects-found`, then `passed` | Only `passed` stayed. The `defects-found` record was not kept. | Proven |
| E5 | Generic `work.evidence.record` kinds `review` and `validation` with `{"status":"raw"}` after a structured checkpoint | The raw write erased the structured fields `required` and `commands`. In the other order, the checkpoint merged the stale raw `marker` into the structured review. | Proven |
| E6 | `notes` of 65,000 bytes, then a checkpoint with a review change and a 1,000-character note | Error: "The work evidence payload is 66058 bytes. The limit is 65536 bytes (64 KiB). Nothing was recorded." The review change from the same checkpoint was committed. The message was false for the checkpoint as a whole. | Proven |
| E7 | Two parallel checkpoint processes, each adding one note | Both exited 0. The final notes held only `concurrent-A`. | Proven |
| E8 | The MCP adapter path for `work.evidence.record` with no connection key | Refused: "The MCP connection key is absent, disabled, or invalid. Only operation 'work.evidence.record' stopped. Independent Store-free work can continue." This proves that MCP uses the shared `invokeOperation` path. It does not prove the authenticated MCP transport. | Proven (adapter path only) |

Validity notes kept from the MD-4 review:

- The probe and the concurrency run are two sequences. The 65,000-byte notes were replaced between them, and that reset is not in the artifacts. Do not cite E6 and E7 as one continuous run.
- The CLI wrote the checkout as `/private/var/...` and the in-process probe wrote `/var/...` for the same folder (a macOS alias). `repo_root` is metadata today, not a key. This is one fixture case; the rule that IDs and digests exclude `repo_root` is platform-neutral.
- A full export and import round trip and a full factory resume were not run.

### Source facts (read, not run)

- `packages/cli/src/store/database.ts` declares `CURRENT_STORE_SCHEMA_VERSION = 9`. Table `work_evidence` has primary key `(project_id, wave_slug, phase_path, evidence_kind)` and a nullable `repo_root` column.
- `packages/cli/src/store/state-rows.ts` writes work evidence with `ON CONFLICT (...) DO UPDATE`, so a second record of a kind replaces the first.
- `packages/cli/src/operations/lifecycle/index.ts` `buildCheckpoint` reads all kinds, merges a patch, and upserts each kind in a separate write with no enclosing transaction. It is exported from `packages/cli/src/operations.ts` and used by tests. This author found no current public CLI command that calls it. The public `make-docs lifecycle checkpoint` (MCP `lifecycle_checkpoint`) records one step of one lifecycle run and is a different operation.
- Table `run_evidence` already uses `(project_id, run_id, evidence_id)` as its key and an optional `sha256:` digest. MD-4 reuses that identity pattern.
- `docs/prd/38-global-store-and-project-state.md` classifies `work_evidence` as historical evidence: "Keep; maintenance never removes it." The overwrite breaks that promise.
- A newer Store schema raises `StoreSchemaNewerError` when an older CLI opens the Store. This locks older clients out of the whole Store, not only evidence writes.
- `packages/skills/factory/references/run-loop.md` tells the foreman to call `make-docs work evidence record <unit> --kind <kind>` for each accepted unit. Two tasks of one phase with the same kind overwrite each other today.

## MD-3 Evidence: Factory Patterns, Routing, and Correction Rounds

Source facts from MD-3 research pass 2 (source-read; nothing was run in that pass):

- `plan.ts` binds a role to one tool ID with proof and version facts. The plan has no structured provider, model, or effort identity.
- `factory-store.ts` saves the tool ID, the task handle, the plan revision, and the digest for an assignment. It saves no observed model.
- `live-plan.ts` resolves shipped types only through the installed provider. A custom type needs the file `docs/assets/project/factory/workflows/<type>.md` with `Type version: N` in the destination checkout, and the exact text is hashed.
- `project-scope.ts` requires an explicit project for writes, reads the exact root config with no upward walk, and needs a bound checkout. `factory-store.ts` checks that the work unit's project equals the assignment's project. The nested-home problem is agent selection friction, not missing ownership checks.
- The factory contract makes preflight an explicit opt-in step; `config-block.ts` defaults it to off, and `plan.ts` hashes the setting.
- `database.ts` takes the Store lock with a private pending file, an fsync, and a hard link, and checks the inode. `EEXIST` means contention. Other publication errors raise `StoreUnavailableError`. Session state is written under the Store folder. A sandbox can allow Store reads and deny these coordination writes.
- `factory-store.ts` finds earlier rounds by unit, role, and part. A new role or part starts a new count.
- The factory contract's default correction round limit is 3. A person can set it lower or higher. Only a `once` grant for the action `reset-correction-rounds` resets a count.
- The factory contract keeps a machine binding list of "each known loss that the person accepted".

Parser probes (model and pattern fields rejected; a 121-character case) were run in the initial MD-3 research. This author has no file with their commands or outputs. They are cited through the proposal and review 1 only. The pass-2 statement "no fixture runtime reproduction" applies to the factory runtime.

Not established: the exact cause of the Ursa sandbox incident; the current authority of retired Protocol material. The Protocol runtime was retired in W19 R1 P8 and is not revived.

## MD-8 and MD-5 Evidence: Operating Modes and Decision Authority

Facts from the operating modes research and the MD-8 review, all [X] examples from one project (Ursa), not product requirements:

- Ursa agent memory names two run modes: check-in (default: ask the owner on each owner-type decision) and decision-log (for a named scope: pick, log with background and the option not picked, continue; one closeout at scope end; listed stops still interrupt). The agent wrote this memory. The owner endorsed the memory set by reference on 2026-12-08 ("These are my standing rules").
- Owner prompts on 2026-12-08 used "check-in mode" by name for interview and setup stages and "decision-log mode" for documentation stages, and kept build behind a separate approval.
- One Ursa activation kept security choices with the owner; another put security inside the decision-log scope. So the extra stop list belongs to each activation, not to a mode.
- Ursa also kept an always-stop rule for deleting data outside build output. The owner said: "Agreed. That should always be a rule." This is one project's preference.
- One decision-log closeout listed about 40 logged picks, and the full log was only in a scratch path. This shows fragile storage. It does not prove that a log was lost.
- A later owner correction ("best design first") said a logged pick must not be a convenience pick. Agent audits reported some convenience picks; those are agent-reported findings.
- The name "loop-in" was not found as a mode. The only owner use ("only loop me in for anything that really does require human input", another project, 2026-11-23) means interrupt only for real human input. The search was bounded: it skipped subagent and archived threads.
- The MD-5 origin message was created by an agent through MCP. Its proposals (a check-in default, a grant representation, a table choice) are not owner requirements.
- The MD-5 technical report thread was not re-read by this author.

Source facts read by this author for MD-5 and MD-8:

- The factory contract escalation floor has five events. A workflow can add events and never remove a floor event. It lists no deletion event.
- The factory contract says: "The factory cannot authorize implementation by itself. Authority comes from the person's grants and the accepted backlog."
- `packages/skills/preflight/SKILL.md` says: "Keep routine engineering choices with the agent", "Ask one coherent decision at a time", recommend an option first, and "Do not create a parallel state file, tally, or gate system."
- `docs/designs/2026-11-18-wave-revision-and-backlog-amendment-rules.md` "Owner gates" lists which backlog actions the agent decides alone and which need the owner first.
- `.make-docs/system/references/lifecycle.md` Retrospective: "Do not turn one local preference into universal policy."

## Authoring Attempt 2 Source Facts and Validation

Source facts read by this author for attempt 2 (read, not run):

- `.make-docs/system/contracts/factory-contract.md` Correction Rounds: the count belongs to the job (unit, role, part label); parts with different labels run at the same time with their own counts; a reset is a `once` grant for `reset-correction-rounds` spent at `assignment start`.
- The same contract, Grants: scopes `once`, `run`, `standing`; optional expiry; a use row is written in the same write as the grant check; after a person answers an escalation, the foreman records the answer with a grant-only save.
- `packages/cli/src/operations/lifecycle/index.ts` `buildCheckpoint` stores notes as one array of `{at, text}` items.
- Review 1 also reported, from its own source reading: ordinary Store open refuses a supported older schema; migration uses a verified backup and a transactional receipt and version update; factory start and update use transactions, claims, and an assignment version check. The designs rely on these as Source facts through review 1.
- `packages/cli/src/document-metadata.ts` (`9359e553696b8cdd`): `validateGeneratedDocumentMetadata` compares `follow_on.next_prompt` with the target of the body's Next Prompt link, and `why` and `coordinate_handoff` with the body text, after trimming, outer backtick removal, and space folding.
- `.make-docs/system/templates/design.md` (`20e8669231b70117`) writes `next_prompt: "make-docs://system/prompt/..."` while its body links a relative path. That is the template inconsistency recorded as DR-26. It was not changed.

Validation run on the attempt 2 files (2026-12-08), with `node --import tsx` and a scratch script that imports `validateGeneratedDocumentMetadata` from `packages/cli/src/document-metadata.ts` (`humanExperienceMode: "required"`, `sourcePath` set) and `validateDesignBody` from `packages/cli/src/design-body.ts` (`e0ddfb6ef6954b2f`, mode `required`):

| Design | Metadata findings | Body findings |
| --- | --- | --- |
| `docs/designs/2026-12-08-work-evidence-history.md` | 0 | 0 |
| `docs/designs/2026-12-08-portable-factory-patterns-and-model-routing.md` | 0 | 0 |
| `docs/designs/2026-12-08-scoped-decision-authority-and-log.md` | 0 | 0 |
| `docs/designs/2026-12-08-check-in-and-decision-log-modes.md` | 0 | 0 |

A negative control (a copy with a changed `why`) returned `follow-on-why-mismatch`, so the script exercises the real check. `make-docs project paths validate --scope content` on the four designs and the three record files passed (7 files, 0 findings). A scratch link check found 65 relative targets with none missing and no bad anchors. The [review 1 resolution map](review-1-resolution-map.md) lists these commands.

## Authoring Attempt 3 Source Facts and Validation

Source facts read by this author for attempt 3 (read, not run):

- `packages/cli/src/operations/factory/service.ts` (`24ffeb8a5f5cb5f0`) `factoryAssignmentStart`: reads the checkout config and resolves live plan state, then calls the Store start inside one Store write. It launches no agent.
- `packages/cli/src/store/factory-store.ts` (`4408bda1c6879b74`) `startFactoryAssignment`: in one `atomic` block it checks the bound checkout, the unit, the claim, the ready revision against the current plan digest, and an open job; it spends a `once` reset grant when asked; and it inserts the assignment with status `offered` and an optional task handle.
- `.make-docs/system/contracts/factory-contract.md` (`590bca8a8a59da52`): the move table has `offered`, `running`, and `unknown`; "Check its task handle before any other step" for `unknown`; "Do not send work again after an unclear handoff. Check its status through the task handle first."; a takeover is refused when the old claim has no task handle; "Make Docs records the use and never does the action."; "A revoke removes the grant and keeps its use rows."; existing factory tables include `factory_assignments` and `factory_grant_uses`.

These facts set the MD-3 Launch Boundary: `assignment start` is a reservation, not a launch, and the foreman's launch sits between two Store writes.

Validation run on the attempt 3 files (2026-12-08). The script is review 2's `validate.mts` with only its output folder moved to a scratch folder; it runs with `node --import tsx` from `packages/cli`:

| Design | Metadata findings | Body findings |
| --- | --- | --- |
| `docs/designs/2026-12-08-work-evidence-history.md` | 0 | 0 |
| `docs/designs/2026-12-08-portable-factory-patterns-and-model-routing.md` | 0 | 0 |
| `docs/designs/2026-12-08-scoped-decision-authority-and-log.md` | 0 | 0 |
| `docs/designs/2026-12-08-check-in-and-decision-log-modes.md` | 0 | 0 |

The negative control (MD-5 copy with a changed `why`) returned exactly `follow-on-why-mismatch`. The link check found 81 relative targets in the seven files, with no missing file and no bad anchor. No trailing spaces and no unbalanced code fences. `make-docs project paths validate --scope content` on the four designs and the three record files passed: 7 files checked, 0 findings, 0 I/O errors, 0 files changed. This is content evidence, not installation evidence.

## Final Correction Source Facts and Validation

Final correction for review 3 finding G1 (2026-12-08; Claude Fable 5.2, medium; the one stronger-model correction that the owner authorized in advance). Review 3 report: `<temp-dir>/stage2-design-review3-sol-<id>/review.md` with its `validation.json` and `validate.mts`, read in full.

Source facts read for this correction (read, not run):

- `packages/cli/src/operations/lifecycle/index.ts` `buildCheckpoint`: the status payloads that it writes hold only request values (`status`, `commands`, `required`, `sha`, `policy`). No Store-set time is in a status payload. So a checkpoint request digest over the stored `{kind, payload}` components can be computed again from the events.
- `packages/cli/src/operations/name-catalog.ts` and `registry.ts`: the only export operation is `work.queue.export` (`make-docs work export`), which writes repo copies of work files. No operation exports or imports work evidence events today, so the evidence file format and its admission rules are new design, with no existing behavior to keep.
- [PRD 38](../../../prd/38-global-store-and-project-state.md): its identity, Store guard, and transfer rules do not define an admission rule for an evidence event file (review 3 says the same).
- The MD-3 pattern import in the same design set already checks bytes, digests, and closure before its transaction. MD-4 Import Admission follows that shape.

Facts that the admission rules use are all kept in the file or the Store and can be computed again: event `{kind, payload}` bytes for `payload_digest`; the stored `{kind, payload}` components in receipt `result` order for `request_digest`; child event IDs derived from the checkpoint ID; the `legacy:` event ID derived from its own fields; the first-write `subject_key` and alias rows for `resolve`; the file's `seq` values; the destination's local `seq`, `merge`, and stored events for the lineage result; and `source_seq`, which marks an imported event. No signature, key, account, or remote check is used or claimed.

Validation run on the corrected files (2026-12-08). The script is review 3's `validate.mts` with only its output folder moved to a scratch folder; it runs with `node --import tsx` from `packages/cli`:

| Design | Metadata findings | Body findings |
| --- | --- | --- |
| `docs/designs/2026-12-08-work-evidence-history.md` | 0 | 0 |
| `docs/designs/2026-12-08-portable-factory-patterns-and-model-routing.md` | 0 | 0 |
| `docs/designs/2026-12-08-scoped-decision-authority-and-log.md` (not edited) | 0 | 0 |
| `docs/designs/2026-12-08-check-in-and-decision-log-modes.md` (not edited) | 0 | 0 |

The negative control (MD-5 copy with a changed `why`) returned exactly `follow-on-why-mismatch`. The link check found 97 relative targets in the seven files, with no missing file and no bad anchor. No trailing spaces and no unbalanced code fences. `make-docs project paths validate --scope content` on the four designs and the three record files passed: 7 files checked, 0 findings, 0 I/O errors, 0 files changed. `make-docs project markdown validate` on the five changed files reported 5 files checked and no style findings. This is content evidence, not installation evidence. No feature, regression test, or unimplemented API was run.

## Evidence Limits

- No implementation, test, migration, or live Store change was made for these designs.
- The authenticated MCP transport was not tested for MD-4.
- Export and import round trips, full factory resume, and the installed-package platform matrix have not run for any of these items.
- No factory runtime was launched for MD-3. The Ursa incident was not reproduced.
- MD-5 and MD-8 have no executed evidence. Their scenarios are planned acceptance.
- Attempts 2 and 3 add no executed feature evidence. Their validation covers document metadata, body structure, paths, links, whitespace, and fences only.
- The launch boundary, spend policy, import merge rule, scope overlap rules, and replay order of attempt 3 are designed, not tested. Fault injection, revocation and replay races, and import scenarios belong to implementation validation after the second owner approval.
- The import admission rules of the final correction (file checks, exact-copy comparison, receipt and finding closure, the lineage result, and cases T36 to T49) are designed, not tested. They give integrity and agreement with the destination Store; they do not prove the author of a file. An independent review of this correction by another provider has not yet run.
- Operating mode evidence is agent-written memory with owner endorsement by reference, plus bounded chat search.
