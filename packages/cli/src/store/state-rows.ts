import { recordCompatEvidence } from './evidence-events';
import { SCHEMA_TEN_PROJECT_TABLES } from './schema-ten';
import { OperationError, type JsonValue } from "../operations/types";
import type { StoreDatabase } from "./database";
import { countRegisteredProjects } from "./project-register";

/**
 * The largest `work_evidence` payload, in bytes of its UTF-8 JSON text
 * (PRD 38 R-MAINT-6). Evidence points to decisions and files. It does not
 * hold document bodies or logs, so 64 KiB is far above a normal record.
 */
export const WORK_EVIDENCE_PAYLOAD_LIMIT_BYTES = 65_536;

/** Typed refusal for a `work_evidence` payload above the limit. Nothing is written. */
export class WorkEvidencePayloadTooLargeError extends OperationError {
  readonly code = "work-evidence-payload-too-large";
  readonly limitBytes = WORK_EVIDENCE_PAYLOAD_LIMIT_BYTES;
  readonly reason: string;
  readonly nextAction: string;

  constructor(readonly payloadBytes: number) {
    const reason = `The work evidence payload is ${payloadBytes} bytes. The limit is ${WORK_EVIDENCE_PAYLOAD_LIMIT_BYTES} bytes (64 KiB).`;
    const nextAction = "Record a shorter payload that points to the evidence file or decision instead of copying its content.";
    super(`${reason} Nothing was recorded. ${nextAction}`);
    this.name = "WorkEvidencePayloadTooLargeError";
    this.reason = reason;
    this.nextAction = nextAction;
  }
}

/**
 * Row-level primitives over the operational schema. This is the storage seam
 * consumed by later phases and by downstream lineages: the stable-project-
 * identity phase (W18 R10 P2), the unified project-state model (P3), the
 * W18 R7 runner's run-state storage, and the retained work-execution evidence
 * operations (W18 R11).
 *
 * Every project-scoped row is keyed by the manifest-minted project identifier
 * supplied by the caller (R-ID-1); this module never derives identity from a
 * path (R-ID-2) and stores run records and evidence payloads as opaque JSON so
 * the record shapes stay owned by their own lineages (R-SCOPE-1).
 */

export interface ProjectRegistryEntry {
  projectId: string;
  rootPath: string;
  packageName: string | null;
  packageVersion: string | null;
  registeredAt: string;
  lastSeenAt: string;
}

export interface PlaybookRunRow {
  projectId: string;
  runId: string;
  record: JsonValue;
  createdAt: string;
  updatedAt: string;
}

export interface WorkEvidenceRow {
  projectId: string;
  waveSlug: string;
  phasePath: string;
  evidenceKind: string;
  payload: JsonValue;
  repoRoot: string | null;
  recordedAt: string;
}

/**
 * Inserts or refreshes an install-registry mirror row (R-MIR-1). The
 * canonical install record remains the project's `.make-docs/manifest.json`.
 */
export function upsertProjectRegistryEntry(
  db: StoreDatabase,
  entry: {
    projectId: string;
    rootPath: string;
    packageName?: string | null;
    packageVersion?: string | null;
    now?: string;
  },
): void {
  const now = entry.now ?? new Date().toISOString();
  db.prepare(
    `INSERT INTO projects (project_id, root_path, package_name, package_version, registered_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (project_id) DO UPDATE SET
       root_path = excluded.root_path,
       package_name = excluded.package_name,
       package_version = excluded.package_version,
       last_seen_at = excluded.last_seen_at`,
  ).run(
    entry.projectId,
    entry.rootPath,
    entry.packageName ?? null,
    entry.packageVersion ?? null,
    now,
    now,
  );
}

export function readProjectRegistryEntry(
  db: StoreDatabase,
  projectId: string,
): ProjectRegistryEntry | null {
  const row = db
    .prepare(
      `SELECT project_id, root_path, package_name, package_version, registered_at, last_seen_at
       FROM projects WHERE project_id = ?`,
    )
    .get(projectId) as Record<string, unknown> | undefined;
  return row ? toProjectRegistryEntry(row) : null;
}

export function listProjectRegistryEntries(db: StoreDatabase): ProjectRegistryEntry[] {
  const rows = db
    .prepare(
      `SELECT project_id, root_path, package_name, package_version, registered_at, last_seen_at
       FROM projects ORDER BY project_id`,
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(toProjectRegistryEntry);
}

/** Thrown when `createPlaybookRunRecord` collides with an existing run row. */
export class PlaybookRunExistsError extends Error {
  constructor(projectId: string, runId: string) {
    super(
      `A Playbook run record already exists for project ${projectId} and run ${runId}. ` +
        "Use transitionPlaybookRunRecord to update an existing run.",
    );
    this.name = "PlaybookRunExistsError";
  }
}

/** Thrown when `transitionPlaybookRunRecord` targets a run row that does not exist. */
export class PlaybookRunNotFoundError extends Error {
  constructor(projectId: string, runId: string) {
    super(
      `No Playbook run record exists for project ${projectId} and run ${runId}. ` +
        "Use createPlaybookRunRecord to create a run before transitioning it.",
    );
    this.name = "PlaybookRunNotFoundError";
  }
}

/**
 * Creates a Playbook run-state record (W18 R10 P3, t2). This is the create
 * half of the storage seam PRD 35's R-STORE-1/R-STORE-2 consume: keyed by
 * (project identifier, run identifier), record stored as opaque JSON. The
 * record shape and progression semantics stay owned by the W18 R7 lineage
 * (R-SCOPE-1); this seam only guarantees create-versus-transition integrity
 * at the storage level. Fails explicitly when the run already exists.
 */
export function createPlaybookRunRecord(
  db: StoreDatabase,
  input: { projectId: string; runId: string; record: JsonValue; now?: string },
): void {
  const now = input.now ?? new Date().toISOString();
  try {
    db.prepare(
      `INSERT INTO playbook_runs (project_id, run_id, record, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(input.projectId, input.runId, JSON.stringify(input.record), now, now);
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
      throw new PlaybookRunExistsError(input.projectId, input.runId);
    }
    throw error;
  }
}

/**
 * Transitions (replaces) an existing Playbook run-state record. The new
 * record is opaque to the store — what a valid transition IS (statuses,
 * cursors, gates) is the W18 R7 runner's business; storage only guarantees
 * the run exists and the write is atomic. Fails explicitly when the run does
 * not exist so a transition can never silently create state.
 */
export function transitionPlaybookRunRecord(
  db: StoreDatabase,
  input: { projectId: string; runId: string; record: JsonValue; now?: string },
): void {
  const now = input.now ?? new Date().toISOString();
  const result = db
    .prepare(
      `UPDATE playbook_runs SET record = ?, updated_at = ?
       WHERE project_id = ? AND run_id = ?`,
    )
    .run(JSON.stringify(input.record), now, input.projectId, input.runId);
  if (Number(result.changes) === 0) {
    throw new PlaybookRunNotFoundError(input.projectId, input.runId);
  }
}

/** Lists a project's Playbook run-state records (records stay opaque JSON). */
export function listPlaybookRunRecords(
  db: StoreDatabase,
  projectId: string,
): PlaybookRunRow[] {
  const rows = db
    .prepare(
      `SELECT project_id, run_id, record, created_at, updated_at
       FROM playbook_runs WHERE project_id = ? ORDER BY run_id`,
    )
    .all(projectId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    projectId: String(row.project_id),
    runId: String(row.run_id),
    record: JSON.parse(String(row.record)) as JsonValue,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}

/** Writes a Playbook run-state record (opaque JSON payload; shape owned by W18 R7). */
export function upsertPlaybookRunRecord(
  db: StoreDatabase,
  input: { projectId: string; runId: string; record: JsonValue; now?: string },
): void {
  const now = input.now ?? new Date().toISOString();
  db.prepare(
    `INSERT INTO playbook_runs (project_id, run_id, record, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (project_id, run_id) DO UPDATE SET
       record = excluded.record,
       updated_at = excluded.updated_at`,
  ).run(input.projectId, input.runId, JSON.stringify(input.record), now, now);
}

export function readPlaybookRunRecord(
  db: StoreDatabase,
  projectId: string,
  runId: string,
): PlaybookRunRow | null {
  const row = db
    .prepare(
      `SELECT project_id, run_id, record, created_at, updated_at
       FROM playbook_runs WHERE project_id = ? AND run_id = ?`,
    )
    .get(projectId, runId) as Record<string, unknown> | undefined;
  if (!row) {
    return null;
  }
  return {
    projectId: String(row.project_id),
    runId: String(row.run_id),
    record: JSON.parse(String(row.record)) as JsonValue,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/**
 * Records a work-execution evidence entry against the canonical work-item
 * identity components supplied by the caller (R-PS-3).
 */
export function upsertWorkEvidence(
  db: StoreDatabase,
  input: {
    projectId: string;
    waveSlug: string;
    phasePath: string;
    evidenceKind: string;
    payload: JsonValue;
    repoRoot?: string | null;
    now?: string;
  },
): void {
  const now = input.now ?? new Date().toISOString();
  const payload = JSON.stringify(input.payload);
  const payloadBytes = Buffer.byteLength(payload, "utf8");
  if (payloadBytes > WORK_EVIDENCE_PAYLOAD_LIMIT_BYTES) throw new WorkEvidencePayloadTooLargeError(payloadBytes);
  if (Number((db.prepare("PRAGMA user_version").get() as {user_version:number}).user_version)>=10) { recordCompatEvidence(db,input); return; }
  db.prepare(
    `INSERT INTO work_evidence (project_id, wave_slug, phase_path, evidence_kind, payload, repo_root, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (project_id, wave_slug, phase_path, evidence_kind) DO UPDATE SET
       payload = excluded.payload,
       repo_root = excluded.repo_root,
       recorded_at = excluded.recorded_at`,
  ).run(
    input.projectId,
    input.waveSlug,
    input.phasePath,
    input.evidenceKind,
    payload,
    input.repoRoot ?? null,
    now,
  );
}

export function listWorkEvidence(
  db: StoreDatabase,
  filter: { projectId: string; waveSlug?: string; phasePath?: string; repoRoot?:string },
): WorkEvidenceRow[] {
  const clauses = ["project_id = ?"];
  const params: string[] = [filter.projectId];
  if (filter.waveSlug !== undefined) {
    clauses.push("wave_slug = ?");
    params.push(filter.waveSlug);
  }
  if (filter.phasePath !== undefined) {
    clauses.push("phase_path = ?");
    params.push(filter.phasePath);
  }
  const schemaTen=Number((db.prepare("PRAGMA user_version").get() as {user_version:number}).user_version)>=10;
  if(schemaTen && filter.repoRoot!==undefined) params.unshift(filter.repoRoot);
  const rows = db
    .prepare(
      `SELECT project_id, wave_slug, phase_path, evidence_kind, payload, repo_root, recorded_at
       FROM ${schemaTen ? `(SELECT c.project_id,e.wave_slug,e.phase_path,c.evidence_kind,c.projection AS payload,CASE WHEN e.origin='legacy-baseline' THEN e.legacy_repo_root ELSE coalesce((SELECT root_path FROM installation_checkouts WHERE checkout_id=e.checkout_id),${filter.repoRoot!==undefined?'?':'NULL'},(SELECT repo_root FROM work_evidence WHERE project_id=e.project_id AND wave_slug=e.wave_slug AND phase_path=e.phase_path AND repo_root IS NOT NULL LIMIT 1),(SELECT root_path FROM projects WHERE project_id=e.project_id),(SELECT root_path FROM installation_checkouts WHERE project_id=e.project_id AND claim_state='bound' ORDER BY created_at LIMIT 1)) END AS repo_root,e.recorded_at FROM work_evidence_current c JOIN work_evidence_events e ON e.project_id=c.project_id AND e.event_id=c.last_event_id)` : 'work_evidence'} WHERE ${clauses.join(" AND ")}
       ORDER BY wave_slug, phase_path, evidence_kind`,
    )
    .all(...params) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    projectId: String(row.project_id),
    waveSlug: String(row.wave_slug),
    phasePath: String(row.phase_path),
    evidenceKind: String(row.evidence_kind),
    payload: JSON.parse(String(row.payload)) as JsonValue,
    repoRoot: row.repo_root === null ? null : String(row.repo_root),
    recordedAt: String(row.recorded_at),
  }));
}

/** What {@link deleteProjectRows} removed and kept. */
export interface DeleteProjectRowsResult {
  /** Rows removed, by table. */
  removed: { run_evidence: number; runs: number; work_evidence: number; project_register: number };
  /**
   * True when the project's `project_register` row stays, because a checkout
   * of the project is still bound (PRD 38 R-MIN `project_register` retention).
   */
  registerRowKept: boolean;
  /** Projects left in `project_register`, without this project (R-REGISTER-4). */
  remainingProjects: number;
}

/**
 * Removes one project's current rows inside one transaction (PRD 38 R-LIFE-2,
 * R-REGISTER-4): `run_evidence`, `runs`, and `work_evidence`, and its
 * `project_register` row once no checkout of the project is bound. It keeps
 * opaque legacy `playbook_runs` rows (R-PS-6), the read-only legacy `projects`
 * table, every installation table, and every other project's rows. It counts
 * the remaining projects from `project_register`. It keeps the project's work
 * store rows (`work_units` and their dependencies, links, and claims), because
 * PRD 38 removes them only by a scoped cleanup after export:
 * `deletePrunedProjectWorkRows` in `work-store.ts` (W29 R0 P4 T12). It keeps
 * the project's factory rows too (W30 R0 P2): bindings, plan revisions,
 * grants, assignments, test task results, and backup records stay until the
 * person removes the workflow.
 */
export function deleteProjectRows(db: StoreDatabase, projectId: string): DeleteProjectRowsResult {
  db.exec("BEGIN IMMEDIATE");
  try {
    const changes = (sql: string, ...params: string[]) => Number(db.prepare(sql).run(...params).changes);
    let removedEvidenceEvents = 0;
    if(Number((db.prepare("PRAGMA user_version").get() as {user_version:number}).user_version)>=10) {
      db.function('make_docs_project_delete', (id:unknown)=>id===projectId?1:0);
      // Children before parents; released checkout records belong to the installation and remain while bound.
      for(const table of ['decision_scope_end_conditions','decision_log_entries','decision_scopes','factory_correction_subject_findings','factory_correction_subjects','work_evidence_findings','work_evidence_current','work_evidence_events','work_evidence_unit_aliases','store_request_receipts'] as const) {
        if(!SCHEMA_TEN_PROJECT_TABLES.includes(table)) throw new Error('Uncatalogued project table');
        const count = changes(`DELETE FROM ${table} WHERE project_id=?`,projectId);
        if (table === "work_evidence_events") removedEvidenceEvents = count;
      }
      changes('DELETE FROM installation_checkout_releases WHERE project_id=? AND NOT EXISTS (SELECT 1 FROM installation_checkouts WHERE project_id=?)',projectId,projectId);
    }
    const removed = {
      run_evidence: changes("DELETE FROM run_evidence WHERE project_id = ?", projectId),
      runs: changes("DELETE FROM runs WHERE project_id = ?", projectId),
      work_evidence: changes("DELETE FROM work_evidence WHERE project_id = ?", projectId) + removedEvidenceEvents,
      project_register: changes(
        `DELETE FROM project_register WHERE project_id = ?
           AND NOT EXISTS (SELECT 1 FROM installation_checkouts WHERE project_id = ?)`,
        projectId,
        projectId,
      ),
    };
    const registerRowKept = Boolean(
      db.prepare("SELECT 1 FROM project_register WHERE project_id = ?").get(projectId),
    );
    const remainingProjects = countRegisteredProjects(db, projectId);
    db.exec("COMMIT");
    db.function("make_docs_project_delete",()=>0);
    return { removed, registerRowKept, remainingProjects };
  } catch (error) {
    db.function("make_docs_project_delete",()=>0);
    try {
      db.exec("ROLLBACK");
    } catch {
      // The transaction may already be rolled back.
    }
    throw error;
  }
}

function toProjectRegistryEntry(row: Record<string, unknown>): ProjectRegistryEntry {
  return {
    projectId: String(row.project_id),
    rootPath: String(row.root_path),
    packageName: row.package_name === null ? null : String(row.package_name),
    packageVersion: row.package_version === null ? null : String(row.package_version),
    registeredAt: String(row.registered_at),
    lastSeenAt: String(row.last_seen_at),
  };
}
