import { projectFolderNextAction } from '../project-folder-next-action';
import { runCompositeWrite, StoreRequestConflictError } from './composite-write';
import { OperationError } from '../operations/types';
import { makeDocsInvocation, makeDocsUpdateCommand } from "../self/invocation";
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync, openSync, closeSync, fsyncSync, unlinkSync, readdirSync, rmdirSync, symlinkSync, readlinkSync, chmodSync, fstatSync } from 'node:fs';
import path from 'node:path';
import { hostname as osHostname } from 'node:os';
import { parseDocument } from 'yaml';
import { recoverDeadStoreLeases } from './lease-recovery';
import { acquireGlobalAssetLock, assertGlobalAssetLockActive, releaseGlobalAssetLock, type GlobalAssetLock } from './global-asset-lock';
import { storeAccessCause, acquireStoreAccess, inspectStoreGuardAndVersion, openStoreForReview, applyStoreMigrations, migrateStoreDatabaseAtCheckpoint9, classifyStoreCheckpoint9State, CURRENT_STORE_SCHEMA_VERSION, fillInstallationOperationReceipt, formatStoreIssue, readStoreSchemaJournal, inspectStoreBrokenReferences, describeStoreBrokenReferences, listUnguardableStoreTables, isSqliteContention, STORE_WRITE_GUARD_LIMIT, STORE_WRITE_GUARD_SINCE_SCHEMA, makeStoreIssue, openStoreSqliteConnection, waitedSecondsText, storeBusyTimeoutMs, storeOwnerWaitMs, StoreUnavailableError, tryCreateExclusiveStoreLease, waitForStoreAccessToDrain, waitForStoreRetry, type StoreDatabase, type StoreIssue } from './database';
import { resolveStoreRoot, getStoreDatabasePath } from './paths';
import { validateAndMigrateManifest } from '../manifest';
import { parseManagedBlock } from '../managed-block';
import type { InstallManifest, ManifestFileEntry } from '../types';
import { getCanonicalSkillDirectory, getHarnessSkillDirectory } from '../skill-paths';
import { platform, PlatformOperationError, type FileMutationGuard } from '../platform';
import { findOtherProjectWithName, listRegisteredProjects, recordProjectInRegister, type ProjectListResult, type ProjectNameConflict, type ProjectNameHolder } from './project-register';
import { unverifiedWriterAction } from './writer-guidance';
import { findInstallationLocks, storedRootMatches, type InstallationLockRow } from './root-path-match';
export class InstallationStateError extends Error {
    readonly cause?: string;
    /** `nextAction`, when set, is the one step that the scoped Store error names (for example `make-docs setup` for a legacy schema). */
    constructor(readonly code: 'store-unavailable' | 'writer-active' | 'ownership-unverified' | 'recovery-required' | 'snapshot-drift' | 'checkout-released', message: string, readonly issue?: StoreIssue, readonly nextAction?: string) {
        super(message);
        this.name = 'InstallationStateError';
        if (code === 'store-unavailable' && issue && !nextAction) {
            const action = storeAccessCause(issue);
            this.cause = action?.cause;
            this.nextAction = action?.nextAction;
        }
    }
}
/**
 * The step that converts an older Store (W38 R0 P4): `make-docs update` converts it and updates the
 * projects of this computer, after one question. Setup converts it too, but for one project only.
 * `update` is proven from schema 6 (PRD 38 R-LIFE-9), so a Store from before that keeps setup.
 */
export function legacyStoreStep(schemaVersion: number): string {
    return schemaVersion >= 6 ? `In a terminal, run \`${makeDocsUpdateCommand()}\`. It updates the Store and the projects on this computer.` : 'Run make-docs setup to review and apply the Store conversion.';
}
/** The work store came with schema 8. A schema 8, 9 or 10 Store has one, and this version reads it only in the current format. */
export function legacyWorkStoreReason(schemaVersion: number): string {
    return schemaVersion >= 8 ? `and this version of Make Docs can use the work store in it only after the Store has schema ${CURRENT_STORE_SCHEMA_VERSION}` : 'which has no work store';
}
export function legacyStoreNextAction(schemaVersion: number): string {
    return `${legacyStoreStep(schemaVersion)} Then run this command again.`;
}
export interface InstallationLock {
    projectRoot: string;
    storeRoot: string;
    token: string;
    lockPath: string;
}
interface HeldLock extends InstallationLock {
    depth: number;
    releaseAccess: () => void;
    globalLock?: GlobalAssetLock;
}
interface Checkout {
    claim_state?: 'bound' | 'released';
    claim_generation?: number;
    checkout_id: string;
    project_id: string;
    root_path: string;
    root_path_key: string | null;
    verified_at: string | null;
    verification_json: string | null;
}

interface CheckoutVerificationEvidenceV1 {
    schemaVersion: 1;
    projectId: string;
    configDigest: string | null;
    ledgerDigest: string | null;
    managedContentDigest: string | null;
}
interface CheckoutOwnershipFact {
    path: string;
    ownershipClass: string;
    hash: string;
}
interface CheckoutVerificationEvidenceV2 {
    schemaVersion: 2;
    projectId: string;
    ledgerDigest: string | null;
    ownershipFacts: CheckoutOwnershipFact[];
}
type CheckoutVerificationEvidence = CheckoutVerificationEvidenceV1 | CheckoutVerificationEvidenceV2;
interface Operation {
    operation_id: string;
    checkout_id: string;
    operation: string;
    status: string;
    before_ledger: string | null;
    after_ledger: string | null;
    plan_complete: number;
    failure_code?: string | null;
    failure_summary?: string | null;
    failed_stage?: string | null;
    next_action?: string | null;
}
/** Statuses after which an installation operation never resumes (PRD 38 R-MAINT-3). */
const TERMINAL_STATUSES = new Set(['completed', 'rolled-back']);
/**
 * Statuses whose operation still holds recovery evidence and blocks its checkout.
 * A `failed` operation stays recoverable: its recovery is closed only when
 * `project state recover` moves it to `completed` or `rolled-back`
 * (W32 R0 P2 T13, Store table catalog STORE_FAILED_RECOVERY_CLOSED).
 */
const isRecoverableStatus = (status: string) => status === 'pending' || status === 'failed';

export type CompletedRemovalHandoffReview =
    | { status: 'none' }
    | {
        status: 'ready';
        operationId: string;
        projectId: string;
        checkoutId: string;
        beforeManifest: InstallManifest;
        backupRoot: string;
        removedPaths: string[];
        preservedPaths: string[];
      }
    | {
        status: 'blocked';
        operationId: string;
        projectId: string;
        checkoutId: string;
        blockers: string[];
        nextAction: string;
      };
export interface InstallationFileState {
    kind: 'missing' | 'file' | 'directory' | 'symlink';
    digest?: string;
    payload?: string;
    mode?: number;
    target?: string;
    /** Detached plans keep recovery bytes in the Store, never in a local plan. */
    contentBase64?: string;
}
type FileState = InstallationFileState;
interface Step {
    ordinal: number;
    relative_path: string;
    before_json: string;
    after_json: string;
    applied: number;
}
export type PlannedFileState = {
    kind: 'missing';
} | {
    kind: 'directory';
} | {
    kind: 'file';
    content: string | Uint8Array;
    mode?: number;
} | {
    kind: 'symlink';
    target: string;
};
const held = new Map<string, HeldLock>();
let reviewedStoreBridgeDepth = 0;
interface ActiveInstallationOperation {
    id: string;
    storeRoot: string;
    projectId: string;
    depth: number;
    retiredLayoutOperationIds: string[];
    db: StoreDatabase | null;
    releaseStoreAccess: (() => void) | null;
    databasePath: string | null;
    databaseGuard: FileMutationGuard | null;
    nextOrdinal: number | null;
    priorAfterByPath: Map<string, FileState>;
}
const active = new Map<string, ActiveInstallationOperation>();

function closeOperationDatabase(op: ActiveInstallationOperation): void {
    const { db, releaseStoreAccess } = op;
    // Keep the file identity pinned even when failure recording needs to reopen.
    op.db = null;
    op.releaseStoreAccess = null;
    try { db?.close(); }
    finally { releaseStoreAccess?.(); }
}

const sha = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const now = () => new Date().toISOString();

function isRetiredSkillPath(root: string, relative: string): boolean {
    const absolute = path.resolve(root, relative);
    return [root, platform.userHome()].some(base => inside(path.join(base, '.make-docs/agentics'), absolute));
}

/** New children are absent while their exact reviewed former exposure is still a link. */
function underSavedBeforeLink(root: string, relative: string, changes: DetachedInstallationPlan['changes']): boolean {
    const absolute = path.resolve(root, relative);
    return changes.some(change => {
        const ancestor = path.resolve(root, change.path);
        return absolute !== ancestor && inside(ancestor, absolute) && change.before.kind === 'symlink'
            && changes.some(final => final.path === change.path && final.after.kind === 'directory')
            && matches(root, change.path, change.before);
    });
}

export interface DetachedInstallationPlan {
    schemaVersion: 1;
    reviewDigest: string;
    mode: 'cli' | 'manual';
    metadata: unknown;
    changes: Array<{ path: string; before: InstallationFileState; after: InstallationFileState }>;
    afterLedger?: InstallManifest | null;
    /** Only setup.skills.adopt may opt into the bounded Skill path policy. */
    skillScope?: { roots: string[]; symlinkTargets: Record<string, string>; beforeSymlinkTargets?: Record<string, string>; bootstrapPaths?: string[]; backupRoots?: string[] };
    copyFallbacks?: Record<string, {
        changes: Array<{path: string; before: InstallationFileState; after: InstallationFileState}>;
        ledgerEntry: ManifestFileEntry;
    }>;
    /** Written only by the executor after a proved no-effect symlink failure. */
    selectedCopyFallbacks?: string[];
}
export interface InstallationPathClaim {
    checkoutId: string;
    projectId: string;
    rootPath: string;
    path: string;
    kind: 'ownership' | 'pending';
    operationId?: string;
}
/** Read current ownership and pending intent without creating a Store or binding. */
export function readInstallationPathClaims(projectRoot: string, roots: string[], storeRoot?: string): InstallationPathClaim[] {
    const root = canonicalInstallationPath(projectRoot);
    if (!hasInstallationSchema(root, storeRoot)) return [];
    const requested = roots.map(p => { const absolute = path.resolve(root, p); return path.join(canonicalInstallationPath(path.dirname(absolute)), path.basename(absolute)); });
    return withInstallationDatabase(root, db => {
        const claims: InstallationPathClaim[] = [];
        const append = (row: Checkout, p: string, kind: InstallationPathClaim['kind'], operationId?: string) => {
            const resolved = path.resolve(row.root_path, p);
            const absolute = path.join(canonicalInstallationPath(path.dirname(resolved)), path.basename(resolved));
            if (requested.some(r => inside(r, absolute) || inside(absolute, r))) claims.push({checkoutId: row.checkout_id, projectId: row.project_id, rootPath: row.root_path, path: absolute, kind, ...(operationId ? {operationId} : {})});
        };
        for (const row of db.prepare('SELECT * FROM installation_checkouts WHERE root_path IS NOT NULL').all() as unknown as Checkout[]) {
            const ledger = db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {manifest_json: string} | undefined;
            if (ledger) for (const p of Object.keys((JSON.parse(ledger.manifest_json) as InstallManifest).files)) append(row, p, 'ownership');
            for (const op of db.prepare("SELECT * FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").all(row.checkout_id) as unknown as Operation[]) {
                for (const step of db.prepare('SELECT relative_path FROM installation_steps WHERE operation_id=?').all(op.operation_id) as {relative_path: string}[]) append(row, step.relative_path, 'pending', op.operation_id);
                const intendedLedger = op.after_ledger ? JSON.parse(op.after_ledger) as InstallManifest | null : null;
                if (intendedLedger) for (const p of Object.keys(intendedLedger.files)) append(row, p, 'pending', op.operation_id);
            }
        }
        return [...new Map(claims.map(c => [canonicalJson(c), c])).values()].sort((a, b) => canonicalJson(a).localeCompare(canonicalJson(b)));
    }, {storeRoot, readOnly: true});
}
function assertNoOtherPendingPathClaims(root: string, paths: string[], storeRoot?: string): void {
    if (!paths.length) return;
    // Ordinary writers need pending reservations only. Do not parse every committed ledger per file.
    const conflict = withInstallationDatabase(root, db => {
        // Exclude this checkout by its ID, never by exact path text: a commit keeps the old
        // spelling of a folder renamed only by letter case (W32 R0 P3).
        const own = checkout(db, root);
        const pending = (db.prepare("SELECT o.operation_id,o.after_ledger,c.root_path,c.checkout_id FROM installation_operations o JOIN installation_checkouts c ON c.checkout_id=o.checkout_id WHERE c.root_path IS NOT NULL AND o.status IN ('pending','failed')").all() as {operation_id: string; after_ledger: string | null; root_path: string; checkout_id: string}[])
            .filter(op => op.checkout_id !== own?.checkout_id);
        if (!pending.length) return undefined;
        const canonicalPath = (base: string, p: string) => { const absolute = path.resolve(base, p); return path.join(canonicalInstallationPath(path.dirname(absolute)), path.basename(absolute)); };
        const requested = paths.map(p => canonicalPath(root, p));
        for (const op of pending) {
            const planned = db.prepare('SELECT relative_path FROM installation_steps WHERE operation_id=?').all(op.operation_id) as {relative_path: string}[];
            const intendedLedger = op.after_ledger ? JSON.parse(op.after_ledger) as InstallManifest | null : null;
            const reserved = [...planned.map(step => step.relative_path), ...Object.keys(intendedLedger?.files ?? {})];
            for (const p of reserved) {
                const absolute = canonicalPath(op.root_path, p);
                if (requested.some(r => inside(r, absolute) || inside(absolute, r))) return {operationId: op.operation_id, rootPath: op.root_path, path: absolute};
            }
        }
        return undefined;
    // This internal SELECT can share the active writer. Explicit read-only callers
    // of withInstallationDatabase still get SQLite-enforced read-only access.
    }, {storeRoot, readOnly: !active.has(root) || active.get(root)?.storeRoot !== storeRoot});
    if (conflict) fail('recovery-required', `Pending operation ${conflict.operationId} in ${conflict.rootPath} reserves ${conflict.path}. Recover that operation before overlapping managed writes.`);
}
interface DetachedOperationHooks {
    validate(root: string, metadata: unknown, phase: 'before' | 'after' | 'progress', temporaryFiles?: Record<string, FileState>): string[];
    beforeRetiredCleanup?(root: string, metadata: unknown): string[];
    nextAction(root: string, operationId: string, mode: 'cli' | 'manual'): string;
}
const detachedHooks = new Map<string, DetachedOperationHooks>();
/** Domain checks extend the same journal and recovery executor used by setup. */
export function registerDetachedInstallationOperation(operation: string, hooks: DetachedOperationHooks): void {
    if (detachedHooks.has(operation)) throw new Error(`Duplicate detached operation: ${operation}`);
    detachedHooks.set(operation, hooks);
}
function detachedSnapshot(db: StoreDatabase, op: Operation): DetachedInstallationPlan | null {
    const record = db.prepare("SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind='snapshot' AND record_id=?").get(op.checkout_id, `detached:${op.operation_id}`) as {record_json: string} | undefined;
    if (!record) {
        // A finished operation needs no plan. Store maintenance may prune it (STORE-RULE-005), so a
        // missing plan of a completed or rolled-back operation reads as pruned, not as damage.
        if (TERMINAL_STATUSES.has(op.status)) return null;
        if (detachedHooks.has(op.operation) || op.operation.startsWith('project.layout')) fail('recovery-required', 'The saved layout plan is missing. Preserve the files and restore its Store evidence.');
        return null;
    }
    const envelope = JSON.parse(record.record_json) as { digest: string; plan: DetachedInstallationPlan };
    if (!envelope.plan || sha(canonicalJson(envelope.plan)) !== envelope.digest || envelope.plan.schemaVersion !== 1 || !['cli', 'manual'].includes(envelope.plan.mode) || !Array.isArray(envelope.plan.changes)) fail('snapshot-drift', 'The saved operation plan is invalid or changed.');
    if (envelope.plan.afterLedger !== undefined && canonicalJson(envelope.plan.afterLedger) !== canonicalJson(op.after_ledger ? JSON.parse(op.after_ledger) : null)) fail('snapshot-drift', 'The saved plan and final ownership ledger disagree.');
    const steps = db.prepare('SELECT * FROM installation_steps WHERE operation_id=? ORDER BY ordinal').all(op.operation_id) as unknown as Step[];
    if (steps.length !== envelope.plan.changes.length || steps.some((step, index) => step.relative_path !== envelope.plan.changes[index].path || canonicalJson(JSON.parse(step.before_json)) !== canonicalJson(envelope.plan.changes[index].before) || canonicalJson(JSON.parse(step.after_json)) !== canonicalJson(envelope.plan.changes[index].after))) fail('snapshot-drift', 'The saved plan and file journal disagree.');
    if (!detachedHooks.has(op.operation)) fail('recovery-required', `This CLI cannot validate the saved ${op.operation} operation.`);
    return envelope.plan;
}
function validateDetached(root: string, op: Operation, plan: DetachedInstallationPlan | null, phase: 'before' | 'after' | 'progress', temporaryFiles?: Record<string, FileState>): string[] {
    return plan ? detachedHooks.get(op.operation)!.validate(root, plan.metadata, phase, temporaryFiles) : [];
}
function assertDetachedPaths(root: string, plan: DetachedInstallationPlan, checkBefore = true, operation?: string, hypotheticalFallback = false): void {
    if ([...Object.keys(plan.afterLedger?.files ?? {}), ...(plan.afterLedger?.skillFiles ?? [])].some(p => isRetiredSkillPath(root, p))) fail('recovery-required', 'The saved final ownership uses retired .make-docs/agentics paths. Use a current reviewed Skill layout cutover.');
    if ((plan.skillScope || plan.copyFallbacks) && operation !== 'setup.skills.adopt') fail('ownership-unverified', 'Skill path policy is only valid for reviewed Skill adoption.');
    if (operation === 'setup.skills.adopt' && !plan.skillScope) fail('ownership-unverified', 'Adoption requires its complete selected Skill roots.');
    const selected = plan.afterLedger?.selections;
    const permittedDirectories = [path.join(root,'.agents/skills'),path.join(root,'.claude/skills'),path.join(root,'.codex/skills'),path.join(root,'.make-docs/agentics/skills'),path.join(platform.userHome(),'.agents/skills'),path.join(platform.userHome(),'.claude/skills'),path.join(platform.userHome(),'.codex/skills'),path.join(platform.userHome(),'.make-docs/agentics/skills'),getHarnessSkillDirectory('codex','global'),getHarnessSkillDirectory('claude-code','global')].map(p=>path.resolve(p));
    const canonicalDirectory = selected ? path.resolve(selected.skillScope === 'project' ? root : platform.userHome(),getCanonicalSkillDirectory(selected)) : '';
    const skillRoots = plan.skillScope?.roots.map(p => {
        const absolute = path.resolve(root, p);
        if (!permittedDirectories.includes(path.dirname(absolute)) || !/^[a-z0-9][a-z0-9-]*$/.test(path.basename(absolute))) fail('ownership-unverified', `Invalid selected Skill root: ${p}`);
        if (!plan.afterLedger?.selections.selectedSkills.includes(path.basename(absolute))) fail('ownership-unverified', 'Skill root is not in the selected set.');
        assertSafeFilePath(root, p);
        return absolute;
    }) ?? [];
    const bootstrap = (plan.skillScope?.bootstrapPaths ?? []).map(p => {
        const router = plan.afterLedger?.routerOwnership?.routers[p];
        if (path.isAbsolute(p) || !router || router.relativePath !== p || router.routerClass !== 'bootstrap' || !plan.afterLedger?.files[p] || !/^(?:(?:docs(?:\/(?:designs|plans|prd|work))?|\.make-docs(?:\/system(?:\/(?:contracts|references|prompts|templates))?)?)\/)?(?:AGENTS|CLAUDE)\.md$/.test(p)) fail('ownership-unverified', `Unproved bootstrap router: ${p}`);
        return path.resolve(root, p);
    });
    const backups = (plan.skillScope?.backupRoots ?? []).map(p => {
        if (!/^\.make-docs\/backup\/skill-adoption-[a-f0-9]{12}$/.test(p) || (checkBefore && inspect(root, p).kind !== 'missing')) fail('ownership-unverified', 'Adoption backup must use its reviewed, initially absent root.');
        return path.resolve(root, p);
    });
    const checkSkillPath = (change: DetachedInstallationPlan['changes'][number]) => {
        const absolute = path.resolve(root, change.path);
        const identity = change.path === '.make-docs/config.yaml';
        const backup = backups.some(p => inside(p, absolute));
        if (!backup && isRetiredSkillPath(root,change.path) && change.after.kind !== 'missing') fail('recovery-required','This saved plan would recreate retired .make-docs/agentics paths. Preserve its evidence; use a current reviewed Skill layout cutover.');
        const parentOnly = [...skillRoots, ...bootstrap, ...backups, path.join(root, '.make-docs/config.yaml')].some(p => inside(absolute, p)) && change.before.kind !== 'file' && change.after.kind !== 'file' && change.before.kind !== 'symlink' && change.after.kind !== 'symlink';
        if (absolute === root || absolute === platform.userHome() || (!identity && !parentOnly && !backup && !bootstrap.includes(absolute) && !skillRoots.some(p => inside(p, absolute)))) fail('ownership-unverified', `Path is outside the reviewed Skill roots: ${change.path}`);
        if (backup && (change.before.kind !== 'missing' || !['file', 'directory'].includes(change.after.kind))) fail('ownership-unverified', 'Adoption backups cannot replace existing content.');
        if (backup && change.after.kind === 'file' && !plan.changes.some(c => c.before.kind === 'file' && c.before.digest === change.after.digest && c.before.contentBase64 === change.after.contentBase64)) fail('ownership-unverified', 'Backup bytes do not match reviewed existing content.');
        if (identity && change.after.kind === 'file') {
            const config = parseDocument(Buffer.from(change.after.contentBase64 ?? '', 'base64').toString('utf8')).toJS() as {projectId?: string} | null;
            if (!config || config.projectId !== plan.afterLedger?.projectId) fail('ownership-unverified', 'The prepared config and final ledger identities disagree.');
        }
    };
    const prior = new Map<string, FileState>();
    const lastSteps = new Map<string, Step>();
    plan.changes.forEach((change, index) => lastSteps.set(change.path, {ordinal: index + 1, relative_path: change.path, before_json: JSON.stringify(change.before), after_json: JSON.stringify(change.after), applied: 0}));
    for (const change of plan.changes) {
        if (!change.path || change.path === '.' || (!plan.skillScope && path.isAbsolute(change.path)) || change.path.includes('\\') || change.path.split('/').slice(path.isAbsolute(change.path) ? 1 : 0).some(part => !part || part === '.' || part === '..')) fail('ownership-unverified', 'A saved operation path cannot escape its reviewed scope.');
        if (plan.skillScope) checkSkillPath(change);
        // A later, verified parent link subsumes removed children. Never walk that link to inspect the old tree.
        const removedUnderRecordedAncestor = !checkBefore && change.after.kind === 'missing' && subsumedByAncestor(root, lastSteps.get(change.path)!, lastSteps);
        const absentUnderOldLink = change.before.kind === 'missing' && underSavedBeforeLink(root,change.path,plan.changes);
        if (!hypotheticalFallback && !removedUnderRecordedAncestor && !absentUnderOldLink) assertSafeFilePath(root, change.path);
        for (const [index,state] of [change.before, change.after].entries()) {
            if (!['missing', 'directory', 'file', 'symlink'].includes(state.kind) || state.payload !== undefined) fail('ownership-unverified', 'Unsupported detached file state.');
            if (state.kind === 'file' && (typeof state.contentBase64 !== 'string' || sha(Buffer.from(state.contentBase64, 'base64')) !== state.digest || !Number.isInteger(state.mode) || state.mode! < 0 || state.mode! > 0o777)) fail('snapshot-drift', `Saved file bytes or mode are invalid: ${change.path}`);
            if (state.kind === 'symlink') {
                const target = index === 0 ? plan.skillScope?.beforeSymlinkTargets?.[change.path] ?? plan.skillScope?.symlinkTargets[change.path] : plan.skillScope?.symlinkTargets[change.path];
                const destination = target ? path.resolve(path.dirname(path.resolve(root,change.path)),target) : '';
                if (!target || state.target !== target || destination === path.resolve(root,change.path) || !skillRoots.includes(destination) || (index === 1 && path.dirname(destination) !== canonicalDirectory)) fail('ownership-unverified', 'Only the exact reviewed native Skill link target is allowed.');
            }
        }
        const preceding = prior.get(change.path);
        if (preceding && canonicalJson(preceding) !== canonicalJson(change.before)) fail('snapshot-drift', `Non-contiguous file plan: ${change.path}`);
        if (checkBefore && !preceding && !absentUnderOldLink && !matches(root, change.path, change.before)) fail('snapshot-drift', `Input changed before preparation: ${change.path}`);
        prior.set(change.path, change.after);
    }
    for (const [exposure, fallback] of Object.entries(plan.copyFallbacks ?? {})) {
        const trigger = plan.changes.find(c => c.path === exposure && c.after.kind === 'symlink');
        const selected = plan.selectedCopyFallbacks?.includes(exposure);
        if ((!selected && (!trigger || trigger.before.kind !== 'missing')) || !fallback.changes.length || fallback.changes.some(c => !inside(path.resolve(root, exposure), path.resolve(root, c.path)) || c.before.kind !== 'missing' || !['file', 'directory'].includes(c.after.kind)) || fallback.ledgerEntry.skillExposure?.mode !== 'copy-mirror') fail('ownership-unverified', 'Invalid predeclared native copy fallback.');
        if (selected && canonicalJson(plan.afterLedger?.files[exposure]) !== canonicalJson(fallback.ledgerEntry)) fail('snapshot-drift', 'Selected copy fallback and ledger disagree.');
        assertDetachedPaths(root, {...plan, changes: fallback.changes, copyFallbacks: undefined}, false, operation, true);
    }
}
/** Persist a sealed plan without creating config, project backup files, or changing content. */
export function prepareDetachedInstallationOperation(projectRoot: string, operation: string, build: () => DetachedInstallationPlan, storeRoot?: string) {
    const root = canonicalInstallationPath(projectRoot);
    if (!lstatSync(root, {throwIfNoEntry: false})?.isDirectory()) fail('ownership-unverified', 'Layout preparation requires an existing project directory.');
    const hooks = detachedHooks.get(operation);
    if (!hooks) fail('recovery-required', 'No validator is registered for this operation.');
    const lock = acquireInstallationLock(root, storeRoot);
    try {
        if (operation === 'setup.skills.adopt') held.get(root)!.globalLock = acquireGlobalAssetLock(root);
        const plan = build();
        if (plan.selectedCopyFallbacks?.length) fail('ownership-unverified', 'A new adoption cannot claim an executor-selected fallback.');
        const issues = hooks.validate(root, plan.metadata, 'before');
        if (issues.length) fail('snapshot-drift', issues.join('\n'));
        assertDetachedPaths(root, plan, true, operation);
        assertNoOtherPendingPathClaims(root, [...plan.changes.map(c => c.path), ...Object.keys(plan.afterLedger?.files ?? {})], lock.storeRoot);
        const id = randomUUID();
        withInstallationDatabase(root, db => transaction(db, () => {
            const row = bindCheckout(db, root, operation === 'setup.skills.adopt' ? plan.afterLedger?.projectId : undefined);
            const pending = db.prepare("SELECT * FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").get(row.checkout_id) as unknown as Operation | undefined;
            if (pending) fail('recovery-required', `Operation ${pending.operation_id} is pending. ` + installationRecoveryChoices(root, pending, row.project_id, detachedSnapshot(db, pending)?.mode, db.prepare("SELECT * FROM installation_steps WHERE operation_id=?").all(pending.operation_id) as unknown as Step[]).nextAction);
            recordProjectInRegister(db, { projectId: row.project_id, projectRoot: root });
            const ledger = (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {manifest_json: string} | undefined)?.manifest_json ?? null;
            const afterLedger = plan.afterLedger === undefined ? ledger : plan.afterLedger === null ? null : JSON.stringify(plan.afterLedger);
            if (afterLedger) {
                const validated = validateAndMigrateManifest(JSON.parse(afterLedger), 'Prepared layout installation ledger');
                if (validated.projectId !== row.project_id) fail('ownership-unverified', 'The prepared ledger belongs to another project.');
            }
            db.prepare("INSERT INTO installation_operations (operation_id,checkout_id,operation,status,before_ledger,after_ledger,created_at,finished_at,plan_complete) VALUES (?,?,?,'pending',?,?,?,NULL,1)").run(id, row.checkout_id, operation, ledger, afterLedger, now());
            for (const [index, change] of plan.changes.entries()) db.prepare('INSERT INTO installation_steps VALUES (?,?,?,?,?,0)').run(id, index + 1, change.path, JSON.stringify(change.before), JSON.stringify(change.after));
            db.prepare("INSERT INTO installation_migration_records VALUES (?,'snapshot',?,?)").run(row.checkout_id, `detached:${id}`, JSON.stringify({digest: sha(canonicalJson(plan)), plan}));
            if (operation === 'setup.skills.adopt') db.prepare("INSERT INTO installation_migration_records VALUES (?,'snapshot',?,?)").run(row.checkout_id, `detached-original:${id}`, JSON.stringify({digest: sha(canonicalJson(plan)), plan}));
        }), {storeRoot: lock.storeRoot});
        // Read the committed receipt back before giving a mover instructions.
        withInstallationDatabase(root, db => {
            const op = db.prepare('SELECT * FROM installation_operations WHERE operation_id=?').get(id) as unknown as Operation;
            if (!op || !detachedSnapshot(db, op)) fail('recovery-required', 'The prepared operation could not be read back.');
        }, {storeRoot: lock.storeRoot, readOnly: true});
        assertInstallationLockActive(lock);
        return {schemaVersion: 1 as const, operationId: id, status: 'pending' as const, mode: plan.mode, reviewDigest: plan.reviewDigest, nextAction: hooks.nextAction(root, id, plan.mode)};
    } finally { releaseInstallationLock(lock); }
}
export type DetachedInstallationOperationState =
    | { status: string; plan: DetachedInstallationPlan; planPruned: false }
    | { status: string; plan: null; planPruned: true };
/**
 * Read a detached operation and its saved plan. With `allowPruned`, a completed or rolled-back
 * operation whose plan Store maintenance removed reads as `planPruned`, not as damage.
 * Without it, a missing plan stays an error, so callers that need the plan never get null.
 */
export function readDetachedInstallationOperation(projectRoot: string, operationId: string, operation: string, storeRoot?: string): { status: string; plan: DetachedInstallationPlan; planPruned: false };
export function readDetachedInstallationOperation(projectRoot: string, operationId: string, operation: string, storeRoot: string | undefined, options: { allowPruned: true }): DetachedInstallationOperationState;
export function readDetachedInstallationOperation(projectRoot: string, operationId: string, operation: string, storeRoot?: string, options: { allowPruned?: boolean } = {}): DetachedInstallationOperationState {
    const root = canonicalInstallationPath(projectRoot);
    return withInstallationDatabase(root, db => {
        const row = checkout(db, root);
        if (!row) fail('ownership-unverified', 'No checkout binding for this operation.');
        assertCheckoutIdentity(row, root, db);
        const op = db.prepare('SELECT * FROM installation_operations WHERE operation_id=? AND checkout_id=?').get(operationId, row.checkout_id) as unknown as Operation | undefined;
        if (!op || op.operation !== operation) fail('ownership-unverified', 'This operation does not belong to the requested layout and checkout.');
        const plan = detachedSnapshot(db, op);
        if (!plan && TERMINAL_STATUSES.has(op.status)) {
            if (options.allowPruned) return {status: op.status, plan: null, planPruned: true as const};
            fail('recovery-required', `Operation ${operationId} is ${op.status}, and its saved plan was pruned.`);
        }
        if (!plan) fail('recovery-required', 'The complete saved operation plan is absent.');
        return {status: op.status, plan, planPruned: false as const};
    }, {storeRoot, readOnly: true});
}
function fail(code: ConstructorParameters<typeof InstallationStateError>[0], message: string, issue?: StoreIssue, nextAction?: string): never { throw new InstallationStateError(code, message, issue, nextAction); }
/** Resolve absent leaves without trusting a symlink spelling of an external path. */
export function canonicalInstallationPath(input: string): string {
    try {
        return platform.describePath(input).canonicalPath;
    }
    catch (error) {
        const message = error instanceof PlatformOperationError ? error.message : `The path cannot be resolved: ${input}`;
        return fail('store-unavailable', message);
    }
}
function inside(root: string, candidate: string): boolean { const rel = path.relative(root, candidate); return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel)); }
export function validateInstallationStoreRoot(projectRoot: string, storeRoot = resolveStoreRoot()): string {
    const project = canonicalInstallationPath(projectRoot);
    const store = canonicalInstallationPath(storeRoot);
    if (inside(project, store)) {
        const issue = makeStoreIssue('unsafe-path', store, 'validate Store root', new Error('The Make Docs Store must be outside the project.'));
        const nextAction = `Run ${makeDocsInvocation()} setup store check for machine maintenance.`;
        fail('store-unavailable', `Unsafe Store path: ${store}. The Store is inside this folder. Project commands need a project folder that does not contain the Store. Nothing was changed. ${nextAction}`, issue, nextAction);
    }
    return validateStoreStatePaths(store);
}
/** Validate machine paths without interpreting cwd as a project containment target. */
export function validateMachineStorePaths(storeRoot: string, explicitTarget?: string): string {
    return explicitTarget ? validateInstallationStoreRoot(explicitTarget, storeRoot) : validateStoreStatePaths(canonicalInstallationPath(storeRoot));
}

export function validateMachineStoreBindings(store: string, db: StoreDatabase): void {
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE name='installation_checkouts'").get()) {
        for (const row of db.prepare('SELECT root_path FROM installation_checkouts WHERE root_path IS NOT NULL').all() as {root_path: string}[]) {
            if (inside(canonicalInstallationPath(row.root_path), store)) {
                const issue = makeStoreIssue('unsafe-path', store, 'validate machine Store', new Error('The Store is inside a bound checkout.'));
                fail('store-unavailable', formatStoreIssue(issue), issue);
            }
        }
    }
}

export function validateMachineStoreRoot(storeRoot: string, explicitTarget?: string): string {
    const store = validateMachineStorePaths(storeRoot, explicitTarget);
    if (existsSync(getStoreDatabasePath(store))) {
        let db: StoreDatabase | undefined;
        try {
        db = openStoreForReview(getStoreDatabasePath(store), "validate machine Store").db;
        validateMachineStoreBindings(store, db);
        } catch (error) {
            if (error instanceof InstallationStateError || error instanceof StoreUnavailableError) throw error;
            const issue = makeStoreIssue('corrupt', getStoreDatabasePath(store), 'validate machine Store', error);
            fail('store-unavailable', formatStoreIssue(issue), issue);
        } finally { db?.close(); }
    }
    return store;
}
/**
 * Read the Store with no project folder (W29 R0 P4 T10). A project resource
 * URI names its project in full and never resolves from the current folder
 * (PRD 52 R-WORK-URI-1), so this read checks only the Store paths. It opens
 * the database read only, never creates or prepares a Store, and maps lock
 * contention to the typed Store outcome.
 */
export function withStoreReadOnlyDatabase<T>(storeRoot: string, fn: (db: StoreDatabase) => T): T {
    const store = validateStoreStatePaths(canonicalInstallationPath(storeRoot));
    const databasePath = getStoreDatabasePath(store);
    if (!lstatSync(databasePath, { throwIfNoEntry: false }))
        return fail('store-unavailable', 'The Store is absent. Nothing was read or changed. Run make-docs setup in a project first.');
    const release = acquireStoreAccess(store);
    let db: StoreDatabase;
    try {
        db = openStoreSqliteConnection(databasePath, { readOnly: true }, 'read');
    }
    catch (e) {
        release();
        throw e;
    }
    try {
        try {
            return fn(db);
        }
        catch (error) {
            if (!isSqliteContention(error))
                throw error;
            throw new StoreUnavailableError(makeStoreIssue('contention-timeout', databasePath, 'read Store data', error, { retryable: true, waitedMs: storeBusyTimeoutMs() }));
        }
    }
    finally {
        db.close();
        release();
    }
}
/**
 * Write the Store in one transaction with no project folder (W30 R0 P3). A
 * factory write names its project by project ID, or acts on the machine, so
 * this write checks only the Store paths. It never creates, prepares, or
 * migrates a Store: a Store that is absent or not at the current schema is
 * refused before any file is made. Lock contention maps to the typed Store
 * outcome, and any error rolls the transaction back.
 */
export function withStoreWriteDatabase<T>(storeRoot: string, fn: (db: StoreDatabase) => T, options: { transaction?: boolean } = {}): T {
    const store = validateStoreStatePaths(canonicalInstallationPath(storeRoot));
    const databasePath = getStoreDatabasePath(store);
    if (!lstatSync(databasePath, { throwIfNoEntry: false }))
        return fail('store-unavailable', 'The Store is absent. Nothing was changed. Run make-docs setup in a project first.');
    const c = classifyStoreCheckpoint9State(store);
    if (c.state === 'supported-legacy')
        fail('store-unavailable', `The Store uses supported legacy schema ${c.schemaVersion}. Nothing was changed. ${legacyStoreNextAction(c.schemaVersion)}`, undefined, legacyStoreNextAction(c.schemaVersion));
    if (c.state !== 'supported-current')
        fail('store-unavailable', 'issue' in c && c.issue ? formatStoreIssue(c.issue) : `Store is ${c.state}.`, 'issue' in c ? c.issue : undefined);
    const release = acquireStoreAccess(store);
    let db: StoreDatabase;
    try {
        db = openStoreSqliteConnection(databasePath, {}, 'write');
    }
    catch (e) {
        release();
        throw e;
    }
    try {
        try {
            // Composite writers own their one transaction after this session validates access.
            if (options.transaction === false) return fn(db);
            db.exec('BEGIN IMMEDIATE');
            try {
                const result = fn(db);
                db.exec('COMMIT');
                return result;
            }
            catch (error) {
                try {
                    db.exec('ROLLBACK');
                }
                catch {
                    // The transaction may already be closed.
                }
                throw error;
            }
        }
        catch (error) {
            if (!isSqliteContention(error))
                throw error;
            throw new StoreUnavailableError(makeStoreIssue('contention-timeout', databasePath, 'write Store data', error, { retryable: true, waitedMs: storeBusyTimeoutMs() }));
        }
    }
    finally {
        db.close();
        release();
    }
}
function validateStoreStatePaths(store: string): string {
    for (const suffix of ['store.db', 'store.db-wal', 'store.db-shm', 'store-access.lock', 'removal.lock', 'installation-bootstrap.lock', 'installation-lease-recovery.lock']) {
        const child = path.join(store, suffix);
        try {
            if (lstatSync(child, { throwIfNoEntry: false })?.isSymbolicLink()) {
                const issue = makeStoreIssue('unsafe-path', child, 'validate Store path', new Error('Symbolic links are not allowed for Store state.'));
                fail('store-unavailable', formatStoreIssue(issue), issue);
            }
        }
        catch (error) {
            if (error instanceof InstallationStateError)
                throw error;
            const issue = makeStoreIssue('io-error', child, 'validate Store path', error);
            fail('store-unavailable', formatStoreIssue(issue), issue);
        }
        if (!inside(store, path.resolve(child))) {
            const issue = makeStoreIssue('unsafe-path', child, 'validate Store path', new Error('A derived Store path escapes the Store.'));
            fail('store-unavailable', formatStoreIssue(issue), issue);
        }
    }
    return store;
}
function acquireStorePreparationLease(storeRoot: string, lockPath: string, token: string): import('node:fs').Stats {
    const started = Date.now();
    const deadline = started + storeOwnerWaitMs();
    let attempts = 0;
    while (true) {
        try {
            const result = tryCreateExclusiveStoreLease(lockPath, { token, pid: process.pid, hostname: platform.hostname, startedAt: new Date().toISOString() });
            if (result.created)
                return result.stat;
            throw Object.assign(new Error('The Store preparation lock exists.'), { code: 'EEXIST' });
        }
        catch (error) {
            if (error instanceof StoreUnavailableError)
                throw error;
            if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
                const issue = makeStoreIssue('io-error', lockPath, 'create Store preparation lock', error, { attempts: attempts + 1, waitedMs: Date.now() - started });
                return fail('store-unavailable', formatStoreIssue(issue), issue);
            }
            if (Date.now() >= deadline) {
                const issue: StoreIssue = { code: 'contention-timeout', path: lockPath, operation: 'wait for Store preparation', retryable: true, attempts: attempts + 1, waitedMs: Date.now() - started, cause: 'The Store preparation owner is still active.' };
                return fail('writer-active', formatStoreIssue(issue), issue);
            }
            const release = acquireStoreAccess(storeRoot, false, Math.max(0, deadline - Date.now()));
            release();
            attempts++;
        }
    }
}
function isDead(pid: number, host: string): boolean {
    return platform.processLiveness(pid, host) === 'dead';
}
function transaction<T>(db: StoreDatabase, fn: () => T): T { db.exec('BEGIN IMMEDIATE'); try {
    const result = fn();
    db.exec('COMMIT');
    return result;
}
catch (e) {
    try {
        db.exec('ROLLBACK');
    }
    catch { }
    throw e;
} }
export interface StoreMigrationReport {
  summary:string;
  backupPath:string|null;
  backupDigest:string|null;
  subjectsAtLimit:import('./schema-ten-conversion').SchemaTenSummary['atLimit'];
}
const preparedStoreMigrations=new Map<string,StoreMigrationReport>();
export function takePreparedStoreMigration(storeRoot:string):StoreMigrationReport|null {
  const key=canonicalInstallationPath(storeRoot);
  const report=preparedStoreMigrations.get(key)??null;
  preparedStoreMigrations.delete(key);
  return report;
}
export function storeMigrationReport(result:import('./database').StoreCheckpoint9MigrationResult):StoreMigrationReport {
  return {summary:result.conversion?.message??'Store conversion completed.',backupPath:result.backupPath,backupDigest:result.backupDigest??null,subjectsAtLimit:result.conversion?.atLimit??[]};
}
function prepareStore(projectRoot: string, storeRoot: string): void {
    validateInstallationStoreRoot(projectRoot, storeRoot);
    try {
        mkdirSync(storeRoot, { recursive: true, mode: 0o700 });
    }
    catch (error) {
        const issue = makeStoreIssue('io-error', storeRoot, 'create Store directory', error);
        fail('store-unavailable', formatStoreIssue(issue), issue);
    }
    let release: () => void;
    try {
        release = acquireStoreAccess(storeRoot);
    }
    catch (error) {
        if (error instanceof StoreUnavailableError && error.issue.code === 'owner-unverified' && path.basename(error.issue.path) === 'installation-bootstrap.lock') {
            recoverDeadStoreLeases(storeRoot);
            release = acquireStoreAccess(storeRoot);
        }
        else {
            throw error;
        }
    }
    try {
        const current = classifyStoreCheckpoint9State(storeRoot);
        if (current.state === 'supported-current')
            return;
        if (current.state === 'supported-legacy' && reviewedStoreBridgeDepth === 0)
            fail('store-unavailable', `The Store uses supported legacy schema ${current.schemaVersion}. No project files changed. ${legacyStoreNextAction(current.schemaVersion)}`, undefined, legacyStoreNextAction(current.schemaVersion));
        if (current.state !== 'supported-legacy' && current.state !== 'absent') {
            const issue = ('issue' in current ? current.issue : undefined) ?? {
                code: current.state === 'corrupt' ? 'corrupt' as const : current.state === 'newer-unknown' ? 'schema-newer' as const : 'schema-unknown' as const,
                path: current.databasePath,
                operation: 'prepare',
                retryable: false,
                attempts: 1,
                waitedMs: 0,
                cause: current.reason,
            };
            fail('store-unavailable', formatStoreIssue(issue), issue);
        }
    }
    finally {
        release();
    }
    const lockPath = path.join(storeRoot, 'installation-bootstrap.lock');
    const token = randomUUID();
    const lockStat = acquireStorePreparationLease(storeRoot, lockPath, token);
    const lockGuard = platform.captureFileGuard(lockStat, 'file');
    try {
        validateInstallationStoreRoot(projectRoot, storeRoot);
        const beforeDrain = classifyStoreCheckpoint9State(storeRoot);
        if (beforeDrain.state === 'supported-current')
            return;
        if (beforeDrain.state !== 'absent' && beforeDrain.state !== 'supported-legacy') {
            const issue = ('issue' in beforeDrain ? beforeDrain.issue : undefined) ?? makeStoreIssue(
                beforeDrain.state === 'corrupt' ? 'corrupt' : beforeDrain.state === 'newer-unknown' ? 'schema-newer' : 'schema-unknown',
                beforeDrain.databasePath,
                'prepare Store',
                new Error(beforeDrain.reason),
            );
            fail('store-unavailable', formatStoreIssue(issue), issue);
        }
        waitForStoreAccessToDrain(storeRoot);
        const c = classifyStoreCheckpoint9State(storeRoot);
        if (!['absent', 'supported-current', 'supported-legacy'].includes(c.state)) {
            const issue = ('issue' in c ? c.issue : undefined) ?? makeStoreIssue(
                c.state === 'corrupt' ? 'corrupt' : c.state === 'newer-unknown' ? 'schema-newer' : 'schema-unknown',
                c.databasePath,
                'prepare Store',
                new Error("reason" in c ? String(c.reason) : `Store state is ${c.state}.`),
            );
            fail('store-unavailable', formatStoreIssue(issue), issue);
        }
        const db = openStoreSqliteConnection(getStoreDatabasePath(storeRoot), {}, 'prepare');
        try {
            // Check prior registered locations before any schema or project change.
            if (c.state !== 'absent') {
                const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all() as {
                    name: string;
                }[];
                for (const table of ['projects', 'installation_checkouts'])
                    if (tables.some(t => t.name === table)) {
                        const rows = db.prepare(`SELECT root_path FROM ${table} WHERE root_path IS NOT NULL`).all() as {
                            root_path: string;
                        }[];
                        if (rows.some(r => inside(canonicalInstallationPath(r.root_path), storeRoot)))
                            fail('store-unavailable', 'Store path is inside a registered checkout.');
                    }
            }
            // Preparation is distinct from project migration checkpoint receipts.
            if(c.state==='supported-legacy' && c.schemaVersion >= 9) {
                // The bootstrap lock and drain above also cover the Store-only receipt.
                const now=new Date().toISOString(), id=`sha256:${createHash('sha256').update(`${storeRoot}:${c.schemaVersion}:${CURRENT_STORE_SCHEMA_VERSION}:${now}`).digest('hex')}`;
                const migrated=migrateStoreDatabaseAtCheckpoint9(storeRoot,{receiptId:id,checkpoint:9,projectRootDigest:'0'.repeat(64),snapshotId:id,committedAt:now,receiptJson:JSON.stringify({scope:'Store',operation:'store.schema.migrate',from:c.schemaVersion,to:CURRENT_STORE_SCHEMA_VERSION})});
                preparedStoreMigrations.set(storeRoot,storeMigrationReport(migrated));
            } else applyStoreMigrations(db, c.schemaVersion ?? 0);
            db.exec('PRAGMA journal_mode=WAL');
            const rows = db.prepare('SELECT root_path FROM installation_checkouts WHERE root_path IS NOT NULL').all() as {
                root_path: string;
            }[];
            if (rows.some(r => inside(canonicalInstallationPath(r.root_path), storeRoot)))
                fail('store-unavailable', 'Store path is inside a registered checkout.');
        }
        finally {
            db.close();
        }
    }
    finally {
        const current = lstatSync(lockPath, { throwIfNoEntry: false });
        if (current?.isFile() && platform.matchesFileGuard(current, lockGuard)) {
            const value = JSON.parse(readFileSync(lockPath, 'utf8'));
            if (value.token === token)
                unlinkSync(lockPath);
        }
    }
}

/** Allow schema conversion only inside a setup or update path that was reviewed. */
export function withReviewedStoreCompatibilityBridge<T>(fn: () => T): T {
    reviewedStoreBridgeDepth++;
    try {
        return fn();
    }
    finally {
        reviewedStoreBridgeDepth--;
    }
}
export function withInstallationDatabase<T>(projectRoot: string, fn: (db: StoreDatabase) => T, options: {
    storeRoot?: string;
    readOnly?: boolean;
    skipPreparation?: boolean;
    machineScope?: boolean;
} = {}): T {
    const root = canonicalInstallationPath(projectRoot);
    const selectedStore = options.storeRoot ?? active.get(root)?.storeRoot ?? held.get(root)?.storeRoot ?? resolveStoreRoot();
    const store = options.machineScope ? validateMachineStoreRoot(selectedStore) : validateInstallationStoreRoot(root, selectedStore);
    if (!options.readOnly && !options.skipPreparation && !held.has(root))
        prepareStore(root, store);
    const databasePath = getStoreDatabasePath(store);
    const current = active.get(root);
    const op = current?.storeRoot === store ? current : undefined;
    let writer = options.readOnly ? undefined : op;
    let guard: FileMutationGuard | null = null;
    try {
        const stat = lstatSync(databasePath, { throwIfNoEntry: false });
        if (!stat || (op?.databaseGuard && (op.databasePath !== databasePath || !platform.matchesFileIdentity(stat, op.databaseGuard)))) {
            // `storeAbsent` marks the one case with no Store database at all. A Store that exists, and is denied,
            // unsafe, or damaged, never has this mark (see `absentStoreCheckoutNextAction`).
            throw Object.assign(new InstallationStateError('store-unavailable', 'The Store is absent. No project files changed. Run setup before this command.'), stat ? {} : { storeAbsent: true });
        }
        if (writer && !writer.db) {
            guard = platform.captureFileGuard(stat, 'file');
            // WAL checkpoints can change size and ctime. Without stable identity, close after this call.
            if (guard.strategy === 'metadata' && !(guard.birthtimeMs > 0))
                writer = undefined;
        }
    }
    catch (error) {
        if (op) closeOperationDatabase(op);
        if (error instanceof InstallationStateError)
            throw error;
        const issue = makeStoreIssue('io-error', databasePath, options.readOnly ? 'read Store database path' : 'write Store database path', error);
        return fail('store-unavailable', formatStoreIssue(issue), issue);
    }
    let db = writer?.db;
    let release: (() => void) | undefined;
    if (!db) {
        release = acquireStoreAccess(store);
        try {
            db = openStoreSqliteConnection(databasePath, { readOnly: options.readOnly ?? false }, options.readOnly ? 'read' : 'write');
        }
        catch (error) {
            release();
            throw error;
        }
        if (writer) {
            writer.db = db;
            writer.releaseStoreAccess = release;
            writer.databasePath = databasePath;
            writer.databaseGuard = guard;
        }
    }
    try {
        const result = fn(db);
        if (writer && db.isTransaction)
            throw new Error('Installation database callback left an open transaction. Commit or roll back before returning.');
        return result;
    }
    catch (error) {
        if (writer && db.isOpen && db.isTransaction) {
            try { db.exec('ROLLBACK'); }
            catch { /* Closing the writer also discards an unfinished transaction. */ }
            try { closeOperationDatabase(writer); }
            catch { /* Preserve the callback error after eviction. */ }
            throw error;
        }
        if (writer) closeOperationDatabase(writer);
        if (!isSqliteContention(error))
            throw error;
        throw new StoreUnavailableError(makeStoreIssue('contention-timeout', databasePath, options.readOnly ? 'read Store data' : 'write Store data', error, { retryable: true, waitedMs: storeBusyTimeoutMs() }));
    }
    finally {
        if (!writer) {
            try { db.close(); }
            finally { release?.(); }
        }
    }
}
export function readDeclarativeProjectId(projectRoot: string): string | null {
    const file = path.join(projectRoot, '.make-docs/config.yaml');
    if (!existsSync(file))
        return null;
    assertSafeFilePath(projectRoot, '.make-docs/config.yaml');
    const doc = parseDocument(readFileSync(file, 'utf8'), { uniqueKeys: true });
    if (doc.errors.length)
        return fail('ownership-unverified', 'Project config is malformed; preserve it and correct it before setup.');
    const value = doc.get('projectId');
    if (value === undefined)
        return null;
    if (typeof value !== 'string' || !value.trim() || value.length > 160)
        return fail('ownership-unverified', 'Project config has an invalid projectId.');
    return value;
}
function boundCheckoutMatches(db: StoreDatabase, root: string): Checkout[] {
    const key = platform.comparisonKey(root);
    const rows = db.prepare('SELECT * FROM installation_checkouts WHERE root_path IS NOT NULL').all() as unknown as Checkout[];
    return rows.filter(row => row.root_path_key === key || row.root_path === root || platform.samePath(row.root_path, root));
}
function checkout(db: StoreDatabase, root: string): Checkout | null {
    const matches = boundCheckoutMatches(db, root);
    if (matches.length > 1)
        fail('ownership-unverified', 'More than one checkout claims this platform path. No Store identity changed.');
    return matches[0] ?? null;
}

function checkoutOwnershipFacts(root: string, ledgerJson: string | null, projectId: string, requireFullProof: boolean): CheckoutOwnershipFact[] {
    if (!ledgerJson || ledgerJson === 'null') return [];
    let manifest: InstallManifest;
    try {
        manifest = validateAndMigrateManifest(JSON.parse(ledgerJson), 'Make Docs Store checkout verification ledger');
    } catch {
        return fail('ownership-unverified', 'The saved installation ledger is invalid. No checkout ownership changed.');
    }
    if (manifest.projectId !== projectId)
        return fail('ownership-unverified', 'The saved installation ledger has a different project identity.');
    const facts: CheckoutOwnershipFact[] = [];
    for (const [relative, entry] of Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b))) {
        if (relative === '.make-docs/config.yaml' || entry.ownershipClass === 'project-owned' || entry.ownershipClass === 'runtime-state' || entry.ownershipClass === 'project-override') continue;
        const ownershipClass = entry.ownershipClass ?? (manifest.schemaVersion === 1 ? 'managed-snapshot' : null);
        if (!ownershipClass || !entry.sourceId || !/^[a-f0-9]{64}$/i.test(entry.hash)) {
            if (!requireFullProof) continue;
            return fail('ownership-unverified', `The saved ownership proof is incomplete for ${relative}. No checkout ownership changed.`);
        }
        const absolute = assertSafeFilePath(root, relative);
        const stat = lstatSync(absolute, { throwIfNoEntry: false });
        if (entry.skillExposure) {
            try { verifySkillExposure(root, relative, entry); }
            catch (error) {
                if (!requireFullProof && error instanceof InstallationStateError && error.code === 'ownership-unverified') continue;
                throw error;
            }
            facts.push({ path: relative, ownershipClass, hash: entry.hash });
            continue;
        }
        if (!stat?.isFile() || stat.isSymbolicLink()) {
            if (requireFullProof) return fail('ownership-unverified', `The saved ${ownershipClass} path is not a regular file: ${relative}. No checkout ownership changed.`);
            continue;
        }
        const bytes = readFileSync(absolute);
        let actualHash: string;
        if (ownershipClass === 'managed-block') {
            const parsed = parseManagedBlock(bytes.toString('utf8'));
            if (parsed.state !== 'valid' || parsed.body === null) {
                if (requireFullProof) return fail('ownership-unverified', `The managed block markers are invalid for ${relative}. No checkout ownership changed.`);
                continue;
            }
            actualHash = sha(parsed.body);
        } else {
            actualHash = sha(bytes);
        }
        if (actualHash !== entry.hash) {
            if (requireFullProof) return fail('ownership-unverified', `The saved ${ownershipClass} hash does not match ${relative}. No checkout ownership changed.`);
            continue;
        }
        facts.push({ path: relative, ownershipClass, hash: entry.hash });
    }
    return facts;
}

function verifySkillExposure(root: string, relative: string, entry: ManifestFileEntry): void {
    const exposure = entry.skillExposure!;
    if (entry.ownershipClass !== 'selected-skill' || exposure.exposurePath !== relative || !exposure.mode)
        fail('ownership-unverified', `The saved skill exposure proof is incomplete for ${relative}.`);
    const absolute = assertSafeFilePath(root, relative);
    const stat = lstatSync(absolute, { throwIfNoEntry: false });
    if (exposure.mode === 'symlink') {
        if (!stat?.isSymbolicLink() || readlinkSync(absolute) !== exposure.symlinkTarget)
            fail('ownership-unverified', `The saved skill link does not match ${relative}.`);
        const linked = path.resolve(path.dirname(absolute), exposure.symlinkTarget);
        const canonical = assertSafeFilePath(root, exposure.canonicalPayloadPath);
        if (!platform.samePath(linked, canonical))
            fail('ownership-unverified', `The saved skill link target is inconsistent for ${relative}.`);
        return;
    }
    if (!stat?.isDirectory() || stat.isSymbolicLink())
        fail('ownership-unverified', `The saved skill copy is not a directory: ${relative}.`);
    const canonical = assertSafeFilePath(root, exposure.canonicalPayloadPath);
    if (!lstatSync(canonical, { throwIfNoEntry: false })?.isDirectory())
        fail('ownership-unverified', `The saved skill source is not a directory: ${relative}.`);
    const tree = (directory: string): Array<[string, string]> => {
        const result: Array<[string, string]> = [];
        const visit = (current: string) => {
            for (const child of readdirSync(current, { withFileTypes: true })) {
                const file = path.join(current, child.name);
                if (child.isDirectory()) visit(file);
                else if (child.isFile()) result.push([path.relative(directory, file), sha(readFileSync(file))]);
                else fail('ownership-unverified', `The saved skill copy contains an unsafe path: ${relative}.`);
            }
        };
        visit(directory);
        return result.sort(([a], [b]) => a.localeCompare(b));
    };
    if (canonicalJson(tree(absolute)) !== canonicalJson(tree(canonical)))
        fail('ownership-unverified', `The saved skill copy differs from its source: ${relative}.`);
}

function checkoutVerificationEvidence(_db: StoreDatabase, root: string, projectId: string, _checkoutId: string, ledgerJson: string | null, requireFullProof = true): CheckoutVerificationEvidenceV2 {
    const declaredId = readDeclarativeProjectId(root);
    if (declaredId && declaredId !== projectId)
        return fail('ownership-unverified', 'The config project identity conflicts with the saved installation ledger.');
    return {
        schemaVersion: 2,
        projectId,
        ledgerDigest: ledgerJson && ledgerJson !== 'null' ? sha(ledgerJson) : null,
        ownershipFacts: checkoutOwnershipFacts(root, ledgerJson, projectId, requireFullProof),
    };
}

function parseCheckoutVerification(row: Checkout): CheckoutVerificationEvidence | null {
    if (!row.verification_json) return null;
    try {
        const value = JSON.parse(row.verification_json) as Partial<CheckoutVerificationEvidenceV1> & Partial<CheckoutVerificationEvidenceV2>;
        if (value.schemaVersion === 2 && typeof value.projectId === 'string' &&
            (typeof value.ledgerDigest === 'string' || value.ledgerDigest === null) &&
            Array.isArray(value.ownershipFacts) && value.ownershipFacts.every(fact =>
                typeof fact?.path === 'string' && typeof fact?.ownershipClass === 'string' && typeof fact?.hash === 'string'))
            return value as CheckoutVerificationEvidenceV2;
        return value.schemaVersion === 1 && typeof value.projectId === 'string' &&
            (typeof value.configDigest === 'string' || value.configDigest === null) &&
            (typeof value.ledgerDigest === 'string' || value.ledgerDigest === null) &&
            (typeof value.managedContentDigest === 'string' || value.managedContentDigest === null)
            ? value as CheckoutVerificationEvidence
            : null;
    } catch {
        return null;
    }
}

function sameCheckoutEvidence(left: CheckoutVerificationEvidence, right: CheckoutVerificationEvidenceV2): boolean {
    if (left.projectId !== right.projectId || left.ledgerDigest !== right.ledgerDigest) return false;
    if (left.schemaVersion === 1) return left.ledgerDigest !== null;
    return canonicalJson(left.ownershipFacts) === canonicalJson(right.ownershipFacts);
}

/**
 * Move proof against saved checkout evidence (PRD 38 R-CHECKOUT-6). The trusted saved
 * full-file facts are the Store ledger, and `current` already proved every owned target file
 * against it. Bind and separate checkout registration save no evidence (NULL). Only the path
 * update (applyInstallationCheckoutMove) and explicit legacy identity repair write it, and a
 * later commit never does (W32 R0 P2 t7). So no evidence, or evidence for an older ledger, is
 * not stale damage: saved evidence must still name the same project, and evidence for the
 * same ledger must still match exactly.
 */
function savedEvidenceAccepts(saved: CheckoutVerificationEvidence | null, current: CheckoutVerificationEvidenceV2): boolean {
    if (!saved) return true;
    if (saved.projectId !== current.projectId) return false;
    if (saved.ledgerDigest !== current.ledgerDigest) return true;
    return sameCheckoutEvidence(saved, current);
}

/** Shared claim facts; a remote or matching content never proves identity. */
export function pathClaim(db: StoreDatabase, root: string) {
    const schema = readStoreSchemaJournal(db).schemaVersion;
    if (schema < 6) return null;
    assertCheckoutClaimState(db);
    for (const table of ['installation_checkouts', 'installation_operations', 'installation_locks', 'tool_operations', ...(schema >= 7 ? ['project_register'] : []), ...(schema >= 9 ? ['factory_assignments'] : [])]) {
        if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))
            fail('store-unavailable', `Required Store table ${table} is missing. Nothing was changed.`, makeStoreIssue('schema-unknown', root, 'read path claim', new Error(`Missing ${table}`)));
    }
    const row = checkout(db, root);
    if (!row) return null;
    const id = readDeclarativeProjectId(root);
    if (!id || id === row.project_id) return null;
    const name = (projectId: string) => schema >= 7 ? (db.prepare('SELECT project_name FROM project_register WHERE project_id=?').get(projectId) as {project_name: string | null} | undefined)?.project_name ?? null : null;
    const holderName = name(row.project_id);
    const doc = parseDocument(readFileSync(path.join(root, '.make-docs/config.yaml'), 'utf8')).toJS() as {projectName?: string};
    const occupantName = doc.projectName ?? null;
    const blocker = schema < CURRENT_STORE_SCHEMA_VERSION ? 'store-conversion-needed' : checkoutReleaseBlocker(db, row, root);
    const nextAction = schema < CURRENT_STORE_SCHEMA_VERSION ? `Run ${makeDocsInvocation()} setup in this folder to review the Store conversion. Nothing was changed.`
        : typeof blocker === 'object' && blocker ? checkoutReleaseBlockerAction(blocker.code, row.project_id, blocker.count)
        : `Project ${id} is in this folder, but this Store binds it to project ${row.project_id} (checkout ${row.checkout_id}). ${projectFolderNextAction(`${makeDocsInvocation()} project release preview`, 'to review the release. Ask the person: do you want to release this claim for this folder? A general setup or repair request does not authorize release. Nothing was changed.', root)}`;
    return {holder: {projectId: row.project_id, projectName: holderName, checkoutId: row.checkout_id, claimedRoot: row.root_path}, occupant: {projectId: id, projectName: occupantName}, release: {supported: schema >= CURRENT_STORE_SCHEMA_VERSION, blocker: typeof blocker === 'string' ? blocker : blocker?.code ?? null}, nameNotice: holderName && holderName === occupantName ? {name: holderName, heldBy: row.project_id, file: '.make-docs/config.yaml', field: 'projectName'} : null, nextAction};
}
export type PathClaim = NonNullable<ReturnType<typeof pathClaim>>;

function assertCheckoutIdentity(row: Checkout, root: string, db: StoreDatabase): void {
    const id = readDeclarativeProjectId(root);
    if (id && id !== row.project_id) {
        const claim = pathClaim(db, root);
        throw Object.assign(new InstallationStateError('ownership-unverified', claim?.nextAction ?? 'The config project identity conflicts with the checkout binding.', undefined, claim?.nextAction), {pathClaim: claim});
    }
    if (!platform.samePath(row.root_path, root))
        fail('ownership-unverified', 'The checkout path does not match this Store binding.');
}
function bindCheckout(db: StoreDatabase, root: string, projectId?: string): Checkout {
    const prior = checkout(db, root);
    if (prior) {
        assertCheckoutIdentity(prior, root, db);
        if (projectId && projectId !== prior.project_id)
            fail('ownership-unverified', 'Conflicting project identity.');
        return prior;
    }
    const declarativeId = readDeclarativeProjectId(root);
    if (declarativeId && projectId && declarativeId !== projectId)
        fail('ownership-unverified', 'The requested project identity conflicts with the checkout config.');
    const id = declarativeId ?? projectId ?? randomUUID();
    const sameProject = db.prepare('SELECT * FROM installation_checkouts WHERE project_id=?').all(id) as unknown as Checkout[];
    if (sameProject.length && sameProject.every(row => row.claim_state === 'released'))
        throw checkoutReleasedRefusal(root);
    if (sameProject.length && declarativeId)
        fail('ownership-unverified', 'This project ID has a Store checkout at another path. Review checkout move or register a separate checkout before setup. No Store identity changed.');
    const row: Checkout = { checkout_id: randomUUID(), project_id: id, root_path: root, root_path_key: platform.comparisonKey(root), verified_at: null, verification_json: null };
    db.prepare('INSERT INTO installation_checkouts (checkout_id,project_id,root_path,created_at,root_path_key,verified_at,verification_json) VALUES (?,?,?,?,?,?,?)')
        .run(row.checkout_id, id, root, now(), row.root_path_key, row.verified_at, row.verification_json);
    return row;
}

export interface CheckoutMoveCandidate {
    checkoutId: string;
    sourceRoot: string | null;
    source?: {kind:'released';releaseId:string;generation:number;formerRoot:string};
    targetRoot: string;
    available: boolean;
    blockers: string[];
    reviewDigest: string | null;
}
export interface CheckoutMovePreview {
    schemaVersion: 1;
    status: 'none' | 'bound' | 'ready' | 'blocked' | 'portable-unregistered' | 'recovery-required';
    projectId: string | null;
    targetRoot: string;
    candidates: CheckoutMoveCandidate[];
    pathClaim?: PathClaim;
    checkoutId?: string;
    store?: {databasePath: string};
    separateReviewDigest?: string | null;
    nextAction: string;
}
interface CheckoutMoveReceipt {
    schemaVersion: number;
    operation: string;
    projectId: string;
    checkoutId: string;
    sourceRoot: string | null;
    sourceState?: 'released';
    releaseId?: string;
    generation?: number;
    targetRoot: string;
    reviewDigest: string;
    ledgerDigest: string;
    evidenceDigest: string;
    appliedAt: string;
}

/**
 * The oldest Store schema that checkout move review, checkout move, and separate checkout
 * registration use as it is (PRD 38 R-CHECKOUT-8, R-CHECKOUT-9). Schema 6 is the schema
 * that Make Docs 2.0.5 to 2.0.9 wrote. Its checkout, ledger, operation, lock, and migration
 * record tables have every column that these actions read and write, so they do not
 * migrate the Store. A setup review shows the Store conversion separately, and only a
 * reviewed setup applies it. Schema 7 adds `project_register`, which these actions write
 * only when it exists. Schema 7 and schema 8 are also used as they are after schema 9 is
 * current: schema 8 adds only the work store tables (W29 R0 P2), and schema 9 adds only
 * the factory tables (W30 R0 P2). These actions never read or write either set.
 */
const CHECKOUT_BINDING_MIN_STORE_SCHEMA = 6;
/** Classify the Store for checkout binding actions. Unsafe Stores, including a Store whose write guard changed or whose version was set back, stay refused. */
function checkoutBindingStore(store: string): { usable: true; schemaVersion: number } | { usable: false; reason: string; absent?: true } {
    const c = classifyStoreCheckpoint9State(store);
    if (c.state === 'supported-current') return { usable: true, schemaVersion: c.schemaVersion };
    if (c.state === 'supported-legacy' && c.schemaVersion >= CHECKOUT_BINDING_MIN_STORE_SCHEMA) return { usable: true, schemaVersion: c.schemaVersion };
    if (c.state === 'supported-legacy') return { usable: false, reason: `The Store uses schema ${c.schemaVersion}. ${legacyStoreStep(c.schemaVersion)}` };
    if (c.state === 'absent') return { usable: false, reason: 'The Store is absent.', absent: true };
    return { usable: false, reason: `The Store is ${c.state}: ${c.reason}` };
}
/**
 * The next step of a checkout command that finds no Store on this computer. With no Store there is no saved
 * checkout to move or to register beside. Plain setup makes the Store and keeps the project ID of the folder.
 *
 * The folder path is never part of the command. A path can hold spaces, quotes, `$(...)`, backticks, or the
 * backslashes of a Windows path, and no one quoting is safe in every shell. So the text tells the person to run
 * plain setup in the folder, and it gives the path after the command, as text.
 */
export function absentStoreNextAction(root: string): string {
    return `There is no Make Docs Store on this computer, so it has no saved checkout. Go to the project folder and run \`${makeDocsInvocation()} setup\` there. It makes the Store. The project ID stays. Project folder: ${root}`;
}
/** The four checkout commands that name plain setup when this computer has no Store. */
const ABSENT_STORE_CHECKOUT_OPERATIONS: ReadonlySet<string> = new Set([
    'project.checkout-move.preview', 'project.checkout-move.apply',
    'project.checkout-register.preview', 'project.checkout-register.apply',
]);
/**
 * A checkout command can stop at the Store admission, before its own code runs. This gives the same next step
 * there, only for those four operations and only when the Store database is absent. For every other operation,
 * and for a Store that exists, it gives nothing, and the caller keeps its present text. The error code stays.
 */
export function absentStoreCheckoutNextAction(error: unknown, operation: string, targetRoot: string): string | undefined {
    if (!ABSENT_STORE_CHECKOUT_OPERATIONS.has(operation)) return undefined;
    if (!(error instanceof InstallationStateError) || (error as { storeAbsent?: boolean }).storeAbsent !== true) return undefined;
    let root = targetRoot;
    try { root = canonicalInstallationPath(targetRoot); } catch { /* Keep the given path as text. */ }
    return absentStoreNextAction(root);
}
/** Write the project register only when this Store schema has it (schema 7 and later). */
function recordProjectInRegisterWhenPresent(db: StoreDatabase, input: { projectId: string; projectRoot: string }): void {
    if (readStoreUserVersion(db) >= 7) recordProjectInRegister(db, input);
}
function readStoreUserVersion(db: StoreDatabase): number {
    return Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
}

/**
 * Read only. It never creates a checkout, a lease, or a review row. It reads a schema 6
 * Store as it is and never migrates it (W32 R0 P2 follow-up).
 */
export function previewInstallationCheckoutMove(projectRoot: string, sourceCheckoutId?: string, storeRoot?: string): CheckoutMovePreview {
    const { root, id } = readCheckoutPreviewProjectId(projectRoot);
    const base = { schemaVersion: 1 as const, projectId: id, targetRoot: root, store: {databasePath: getStoreDatabasePath(storeRoot ?? resolveStoreRoot())} };
    if (!id) return { ...base, status: 'none', candidates: [], nextAction: 'A valid projectId in .make-docs/config.yaml is required before checkout move.' };
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    const usable = checkoutBindingStore(store);
    if (!usable.usable)
        return { ...base, status: 'blocked', candidates: [], nextAction: `${usable.reason} Checkout move needs a usable Store.${usable.absent ? ` ${absentStoreNextAction(root)}` : ''}` };
    return withInstallationDatabase(root, db => ({...previewInstallationCheckoutMoveInDatabase(db, root, id, sourceCheckoutId), store: {databasePath: getStoreDatabasePath(store)}}), {storeRoot: store, readOnly: true});
}

/**
 * The first read of the checkout move preview: the project ID of the folder, with no Store read. Setup uses the
 * same read before a Store conversion, so a config file that cannot give a project ID stops there with this error.
 */
export function readCheckoutPreviewProjectId(projectRoot: string): { root: string; id: string | null } {
    const root = canonicalInstallationPath(projectRoot);
    return { root, id: readDeclarativeProjectId(root) };
}

function hasCompletedRemoval(db: StoreDatabase, checkoutId: string): boolean {
    const latest = db.prepare("SELECT operation FROM installation_operations WHERE checkout_id=? AND status='completed' ORDER BY finished_at DESC, operation_id DESC LIMIT 1").get(checkoutId) as { operation: string } | undefined;
    return latest?.operation === 'setup.remove';
}

function previewInstallationCheckoutMoveInDatabase(db: StoreDatabase, root: string, id: string, sourceCheckoutId?: string): CheckoutMovePreview {
        const base = { schemaVersion: 1 as const, projectId: id, targetRoot: root };
        const claim = pathClaim(db, root);
        if (claim) return {...base, status: 'blocked', candidates: [], pathClaim: claim, nextAction: claim.nextAction};
        const bound = checkout(db, root);
        if (bound && bound.project_id === id) {
            assertCheckoutIdentity(bound, root, db);
            const pending = db.prepare("SELECT operation_id FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed') LIMIT 1").get(bound.checkout_id) as { operation_id: string } | undefined;
            if (pending) return { ...base, status: 'recovery-required' as const, candidates: [], nextAction: projectFolderNextAction('make-docs project state status', 'before recovery.', root) };
            const ledger = db.prepare('SELECT 1 FROM installation_ledgers WHERE checkout_id=?').get(bound.checkout_id);
            const removed = !ledger && hasCompletedRemoval(db, bound.checkout_id);
            return ledger
                ? { ...base, status: 'bound' as const, candidates: [], nextAction: 'This checkout is already bound. Continue setup.' }
                : removed ? { ...base, status: 'bound' as const, candidates: [], nextAction: 'Review the completed removal before setup.' }
                : { ...base, checkoutId: bound.checkout_id, status: 'portable-unregistered' as const, candidates: [], nextAction: 'Run make-docs setup --adopt to complete this checkout.' };
        }
        const rows = db.prepare('SELECT * FROM installation_checkouts WHERE project_id=? ORDER BY checkout_id').all(id) as unknown as Checkout[];
        const targetKey = platform.comparisonKey(root);
        const claimed = (db.prepare('SELECT * FROM installation_checkouts WHERE root_path IS NOT NULL').all() as unknown as Checkout[])
            .some(row => row.root_path_key === targetKey || platform.samePath(row.root_path, root));
        const configDigest = sha(readFileSync(path.join(root, '.make-docs/config.yaml')));
        const separateReviewDigest = claimed || !rows.length ? null : sha(canonicalJson({
            schemaVersion: 1, action: 'register-separate', projectId: id, targetRoot: root,
            targetKey, configDigest,
            otherCheckouts: rows.map(row => [row.checkout_id, row.root_path, row.root_path_key, row.claim_state??'bound',row.claim_generation??0]),
        }));
        assertCheckoutClaimState(db);
        const schema = readStoreUserVersion(db);
        const candidates = rows.map(row => {
            const released = row.claim_state === 'released' ? db.prepare('SELECT release_id,generation,released_root_path FROM installation_checkout_releases WHERE checkout_id=? AND ended_at IS NULL').get(row.checkout_id) as {release_id:string;generation:number;released_root_path:string} : null;
            const blockers: string[] = [];
            if (released && schema < CURRENT_STORE_SCHEMA_VERSION) blockers.push(legacyStoreStep(schema));
            if (sourceCheckoutId && row.checkout_id !== sourceCheckoutId) blockers.push('Another source checkout was selected.');
            if (!released && lstatSync(row.root_path, {throwIfNoEntry: false})) blockers.push('The source path still exists.');
            if (claimed) blockers.push('Another checkout claims the target path.');
            if (db.prepare("SELECT 1 FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").get(row.checkout_id)) blockers.push('The source has pending work.');
            const locks = new Map((released ? [root] : [row.root_path, root]).flatMap(lockedRoot => findInstallationLocks(db, lockedRoot)).map(lock => [lock.root_path, lock]));
            for (const lock of locks.values())
                blockers.push(isDead(lock.pid, lock.hostname) ? 'A dead writer lock needs recovery.' : 'A writer is active.');
            if (db.prepare("SELECT 1 FROM tool_operations WHERE status='pending' LIMIT 1").get()) blockers.push('A tool operation is pending.');
            const ledger = (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {manifest_json: string} | undefined)?.manifest_json ?? null;
            const saved = parseCheckoutVerification(row);
            // An unknown or unreadable evidence form is never replaced from current bytes (R-CHECKOUT-14).
            const unreadableEvidence = row.verification_json !== null && !saved;
            let current: CheckoutVerificationEvidenceV2 | null = null;
            if (!ledger || unreadableEvidence || released && !saved) blockers.push('The source lacks a saved ledger or ownership proof.');
            else {
                try { current = checkoutVerificationEvidence(db, root, id, row.checkout_id, ledger); }
                catch (error) { blockers.push(error instanceof Error ? error.message : String(error)); }
                if (current && !savedEvidenceAccepts(saved, current)) blockers.push('Target ownership does not match the saved Store facts.');
                if (current && current.ownershipFacts.length === 0) blockers.push('The target has no independent managed ownership fact.');
            }
            const reviewDigest = blockers.length || !current || !ledger ? null : sha(canonicalJson({
                schemaVersion: 1, projectId: id, checkoutId: row.checkout_id,
                ...(released ? {source:{kind:'released',releaseId:released.release_id,generation:released.generation}} : {sourceRoot: canonicalInstallationPath(row.root_path), sourceKey: row.root_path_key}),
                targetRoot: root, targetKey, configDigest, ledgerDigest: sha(ledger),
                targetFiles: current.ownershipFacts.map(fact => {
                    const absolute = path.join(root, fact.path);
                    const stat = lstatSync(absolute, {throwIfNoEntry: false});
                    return [fact.path, stat?.isSymbolicLink() ? `link:${readlinkSync(absolute)}` : stat?.isFile() ? `file:${sha(readFileSync(absolute))}` : 'missing'];
                }),
                savedEvidenceDigest: row.verification_json ? sha(row.verification_json) : null, targetEvidence: current,
            }));
            return { checkoutId: row.checkout_id, sourceRoot: released ? null : row.root_path, ...(released ? {source:{kind:'released' as const,releaseId:released.release_id,generation:released.generation,formerRoot:released.released_root_path}} : {}), targetRoot: root, available: blockers.length === 0, blockers, reviewDigest };
        });
        const selected = sourceCheckoutId ? candidates.find(candidate => candidate.checkoutId === sourceCheckoutId) : candidates.length === 1 ? candidates[0] : null;
        return {
            ...base, status: !candidates.length && !claimed ? 'portable-unregistered' as const : selected?.available ? 'ready' as const : 'blocked' as const, candidates, separateReviewDigest,
            nextAction: !candidates.length && !claimed ? 'Run make-docs setup --adopt to register this checkout.'
                : !candidates.length ? 'Another project claims this path. Resolve that claim before setup.'
                : candidates.length > 1 && !sourceCheckoutId ? 'Select one source checkout ID before move. Register separately or cancel if the source is not the same checkout.'
                : selected?.source?.kind === 'released' && schema < CURRENT_STORE_SCHEMA_VERSION ? legacyStoreStep(schema)
                : selected?.available && selected.source?.kind === 'released' ? `Review the checkout, target and digest. Only with explicit approval: ${projectFolderNextAction(`${makeDocsInvocation()} project move apply --source-checkout ${JSON.stringify(selected.checkoutId)} --source-release ${JSON.stringify(selected.source.releaseId)} --review ${selected.reviewDigest}`, 'to apply the move.', root)}`
                : selected?.available ? 'Review the exact source, target, and digest. Apply checkout move only with explicit approval.'
                : selected?.source?.kind === 'released' ? `Checkout ${selected.checkoutId} cannot be bound again here. Its records stay. To use this folder for project ${id}, register a separate checkout. ${projectFolderNextAction(`${makeDocsInvocation()} project checkout preview`, 'to review the registration.', root)}` : 'Resolve the listed blockers. Register a separate checkout or cancel.',
        };
}

export class CheckoutClaimError extends OperationError {
    constructor(readonly code: string, message: string, readonly nextAction: string = message) { super(message); }
}
function claimRefusal(code: string, message: string, nextAction = message): never { throw new CheckoutClaimError(code, message, nextAction); }
function assertCheckoutClaimState(db: StoreDatabase): void {
    const schema=readStoreUserVersion(db);
    const legacy:Record<string,string[]> = schema>=6 ? {installation_checkouts:['checkout_id','project_id','root_path','root_path_key','verification_json'],installation_operations:['operation_id','checkout_id','status'],installation_locks:['root_path','pid','hostname'],tool_operations:['operation_id','status'],...(schema>=7?{project_register:['project_id','project_name']}:{}),...(schema>=9?{factory_assignments:['assignment_id','project_id','checkout_id','status']}:{} )} : {};
    for(const [table,columns] of Object.entries(legacy)) {
        const actual=new Set((db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map(row=>row.name));
        if(columns.some(column=>!actual.has(column))) claimRefusal('store-unsafe',`Required Store facts are missing from ${table}. Nothing was changed.`,`Run ${makeDocsInvocation()} setup store check.`);
    }
    if(schema<10) return;
    for (const [table, columns] of Object.entries({installation_checkouts:['claim_state','claim_generation','root_path','root_path_key'], installation_checkout_releases:['release_id','checkout_id','generation','project_id','released_root_path','released_root_key','occupant_project_id','occupant_config_digest','review_digest','ledger_digest','evidence_digest','released_at','ended_at','ended_by','end_receipt_id']})) {
        const actual = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map(row=>row.name));
        if (columns.some(column=>!actual.has(column))) claimRefusal('store-unsafe',`The Store is missing required checkout release facts. Nothing was changed.`, `Run ${makeDocsInvocation()} setup store check.`);
    }
    const evidenceColumn=(db.prepare('PRAGMA table_info(installation_checkout_releases)').all() as {name:string;notnull:number}[]).find(row=>row.name==='evidence_digest');
    if(evidenceColumn?.notnull!==0) claimRefusal('store-unsafe','The Store release evidence has an unsupported shape. Nothing was changed.',`Run ${makeDocsInvocation()} setup store check.`);
    const issues = inspectStoreGuardAndVersion(db);
    if (issues.length) claimRefusal('store-unsafe',issues.join(' '),`Run ${makeDocsInvocation()} setup store check.`);
}
function checkoutReleaseBlocker(db: StoreDatabase, row: Checkout, root: string): {code:string;count?:number}|null {
    if (db.prepare("SELECT 1 FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").get(row.checkout_id)) return {code:'holder-operation-unfinished'};
    const lock = findInstallationLocks(db,root)[0];
    if (lock) {
        if(lock.hostname!==osHostname()||!Number.isSafeInteger(lock.pid)||lock.pid<=0) return {code:'owner-uncertain'};
        try{process.kill(lock.pid,0);return {code:'writer-active'};}catch(error){return {code:(error as NodeJS.ErrnoException).code==='ESRCH'?'dead-lock':'owner-uncertain'};}
    }
    if (db.prepare("SELECT 1 FROM tool_operations WHERE status='pending'").get()) return {code:'tool-operation-pending'};
    if (readStoreUserVersion(db)>=9) {
        const count = Number((db.prepare("SELECT count(*) AS n FROM factory_assignments WHERE checkout_id=? AND status NOT IN ('accepted','failed','cancelled')").get(row.checkout_id) as {n:number}).n);
        if(count) return {code:'holder-assignment-open',count};
    }
    return null;
}
function checkoutReleaseBlockerAction(code:string, holder:string, count?:number):string {
    if(code==='holder-operation-unfinished') return `Project ${holder} has an unfinished change at this checkout. Its recovery needs project ${holder}'s folder at this path. Release cannot run. Nothing was changed. Keep this output.`;
    if(code==='writer-active') return 'Wait for the active writer, then preview again. Nothing was changed.';
    if(code==='dead-lock') return `Run ${makeDocsInvocation()} setup store clean, then preview again. Nothing was changed.`;
    if(code==='owner-uncertain') return `Run ${makeDocsInvocation()} setup store check. Never delete a lock by hand. Nothing was changed.`;
    if(code==='tool-operation-pending') return 'Review the package manager result before completing the pending tool operation. Nothing was changed.';
    return `Project ${holder} has ${count ?? 0} open factory assignments at this checkout. Release cannot run from this folder. Nothing was changed. Keep this output.`;
}
export function checkoutReleasedRefusal(root:string):InstallationStateError { const next=releasedCheckoutRoutes(root); return new InstallationStateError('checkout-released',`These checkout records are released and will not be rebound automatically. ${next}`,undefined,next); }
function releasedCheckoutRoutes(root:string):string { return projectFolderNextAction(`${makeDocsInvocation()} project move preview`, `to review conditional reclaim, or run \`${makeDocsInvocation()} project checkout preview\` there to register a separate checkout.`, root); }
/** The release that a person runs in a terminal. The folder path is text after the command, never inside it. */
export function checkoutReleaseApplyNextAction(root:string, checkoutId:string, reviewDigest:string):string {return projectFolderNextAction(`${makeDocsInvocation()} project release apply --checkout ${JSON.stringify(checkoutId)} --review ${reviewDigest}`, 'to release the claim.', root);}
interface CheckoutReleaseClaim {projectId:string;checkoutId:string;claimedRoot:string;claimGeneration:number;ledgerDigest:string|null;evidenceDigest:string|null}
export interface CheckoutReleasePreview {
    schemaVersion:1; status:'ready'|'blocked'|'none';store:{databasePath:string;schemaVersion:number}; targetRoot:string;targetKey:string;
    pathClaim:PathClaim|null;claim:CheckoutReleaseClaim|null;occupant:{projectId:string;configDigest:string}|null;
    eligible:boolean; callerAdmitted:boolean;admittedRoute:'direct-cli';blocker:string|null;
    effect:{changes:string;keeps:string};holderOpenWorkClaims:number;ownershipFactMatches:{matched:number;total:number};
    nameNotice:PathClaim['nameNotice'];reclaim:{prerequisitesSaved:boolean;reason:string};reviewDigest:string|null;nextAction:string;
}
function releasePreviewInDatabase(db:StoreDatabase,root:string,store:string,route:string):CheckoutReleasePreview {
    const schema=readStoreUserVersion(db);assertCheckoutClaimState(db);
    const base:CheckoutReleasePreview={schemaVersion:1,status:'blocked',store:{databasePath:getStoreDatabasePath(store),schemaVersion:schema},targetRoot:root,targetKey:platform.comparisonKey(root),pathClaim:null,claim:null,occupant:null,eligible:false,callerAdmitted:route==='direct-cli',admittedRoute:'direct-cli',blocker:null,effect:{changes:'one path lookup; release and receipt records',keeps:'all project identities, verification, ledgers, work, history, evidence, factory, decision and cache records; all project and host files'},holderOpenWorkClaims:0,ownershipFactMatches:{matched:0,total:0},nameNotice:null,reclaim:{prerequisitesSaved:false,reason:'Reclaim needs saved ledger and readable evidence, plus independent ownership proof at the new folder. Otherwise register separately.'},reviewDigest:null,nextAction:''};
    if(schema<6) return {...base,blocker:'store-conversion-needed',nextAction:`Run ${makeDocsInvocation()} setup to review the Store conversion. Nothing was changed.`};
    // Validate schema-aware table reads through the same facts used by status.
    let id:string|null=null;
    try{id=readDeclarativeProjectId(root);}catch{ /* A4 reports the invalid occupant without writing. */ }
    const matches=boundCheckoutMatches(db,root);
    if(matches.length>1) return {...base,blocker:schema < CURRENT_STORE_SCHEMA_VERSION ?'store-conversion-needed':'claim-ambiguous',nextAction:schema < CURRENT_STORE_SCHEMA_VERSION ?`Run ${makeDocsInvocation()} setup to review the Store conversion.`:'More than one checkout claims this path. No supported release can run. Nothing was changed. Keep this output.'};
    const row=matches[0];
    const claim=id&&row&&id!==row.project_id?pathClaim(db,root):null;
    if(schema < CURRENT_STORE_SCHEMA_VERSION) return {...base,pathClaim:claim,blocker:'store-conversion-needed',nextAction:`Run ${makeDocsInvocation()} setup in this folder to review the Store conversion. Nothing was changed.`};
    if(!row || id===row.project_id) return {...base,status:'none',blocker:null,nextAction:'There is no foreign path claim here. Nothing was changed.'};
    if(!id) return {...base,blocker:'no-occupant-identity',nextAction:'Release needs this folder to declare its own project ID. Nothing was changed.'};
    const configDigest=sha(readFileSync(path.join(root,'.make-docs/config.yaml')));
    const operations=db.prepare('SELECT operation_id,status FROM installation_operations WHERE checkout_id=? ORDER BY operation_id').all(row.checkout_id);
    const ledger=(db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {manifest_json:string}|undefined)?.manifest_json??null;
    const evidenceDigest=row.verification_json?sha(row.verification_json):null;
    let matchesInfo={matched:0,total:0};
    if(ledger) {try{matchesInfo={matched:checkoutOwnershipFacts(root,ledger,row.project_id,false).length,total:Object.keys((JSON.parse(ledger) as InstallManifest).files).filter(p=>p!=='.make-docs/config.yaml').length};}catch{ /* Informational matches never authorize or block release. */ }}
    const workClaims=Number((db.prepare("SELECT count(*) AS n FROM work_claims WHERE project_id=? AND expires_at>?").get(row.project_id,now()) as {n:number}).n);
    const blocker=checkoutReleaseBlocker(db,row,root);
    const reviewDigest=blocker?null:sha(canonicalJson({schemaVersion:1,action:'release-path-claim',databasePath:getStoreDatabasePath(store),storeSchemaVersion:schema,projectId:row.project_id,checkoutId:row.checkout_id,claimGeneration:row.claim_generation,rootPath:row.root_path,rootKey:row.root_path_key,evidenceDigest,ledgerDigest:ledger?sha(ledger):null,operations,targetRoot:root,targetKey:base.targetKey,occupantProjectId:id,configDigest,barriers:[]}));
    return {...base,status:blocker?'blocked':'ready',pathClaim:claim,claim:{projectId:row.project_id,checkoutId:row.checkout_id,claimedRoot:row.root_path,claimGeneration:row.claim_generation??0,ledgerDigest:ledger?sha(ledger):null,evidenceDigest},occupant:{projectId:id,configDigest},eligible:!blocker,blocker:blocker?.code??null,holderOpenWorkClaims:workClaims,ownershipFactMatches:matchesInfo,nameNotice:claim?.nameNotice??null,reclaim:{...base.reclaim,prerequisitesSaved:!!ledger&&!!parseCheckoutVerification(row)},reviewDigest,nextAction:blocker?checkoutReleaseBlockerAction(blocker.code,row.project_id,blocker.count):`This Store binds the folder to project ${row.project_id} (checkout ${row.checkout_id}); the folder declares ${id}. Release changes one path lookup and keeps every project record and file. ${base.reclaim.reason} If you changed projectId in this folder's config by hand, do not release. Change it back instead. ${claim?.nameNotice?`Project ${row.project_id} keeps the name ${claim.nameNotice.name}. `:''}If the person's current instruction does not ask to release this claim, ask them. If it does, do this in a terminal: ${checkoutReleaseApplyNextAction(root,row.checkout_id,reviewDigest!)}`};
}
export function previewInstallationCheckoutRelease(projectRoot:string,storeRoot?:string,route='direct-cli'):CheckoutReleasePreview {
    const root=canonicalInstallationPath(projectRoot),store=validateInstallationStoreRoot(root,storeRoot??resolveStoreRoot());
    return withInstallationDatabase(root,db=>releasePreviewInDatabase(db,root,store,route),{storeRoot:store,readOnly:true});
}
interface CheckoutReleaseReceipt {releaseId:string;checkoutId:string;projectId:string;generation:number;reviewDigest:string;nameNotice:PathClaim['nameNotice']}
export interface CheckoutReleaseTestHooks {beforeTransaction?:()=>void;afterClaimUpdate?:()=>void;afterReleaseRecord?:()=>void;beforeFollowUp?:()=>void;afterCommit?:()=>void}
export function refuseCheckoutRelease(root: string, checkoutId: string, reviewDigest: string, storeRoot: string): never {
    const holder = withInstallationDatabase(root, db =>
        (db.prepare('SELECT project_id FROM installation_checkouts WHERE checkout_id=?').get(checkoutId) as {project_id:string}|undefined)?.project_id ?? 'unknown',
        {storeRoot, readOnly:true});
    throw Object.assign(new CheckoutClaimError('store-denied',`This caller is not admitted to release project ${holder}, checkout ${checkoutId}. Run this in a terminal: ${checkoutReleaseApplyNextAction(root,checkoutId,reviewDigest)}`),{reason:'claim-holder-not-admitted'});
}
export function applyInstallationCheckoutRelease(projectRoot:string,checkoutId:string,reviewDigest:string,storeRoot:string|undefined,options:{route:string;dryRun?:boolean;testHooks?:CheckoutReleaseTestHooks}) {
    if(!checkoutId||!/^[a-f0-9]{64}$/.test(reviewDigest)) claimRefusal('release-review-stale','Release review is stale or blocked. Preview again. Nothing was changed.');
    const root=canonicalInstallationPath(projectRoot),store=validateInstallationStoreRoot(root,storeRoot??resolveStoreRoot());
    if(options.route!=='direct-cli') {
        refuseCheckoutRelease(root,checkoutId,reviewDigest,store);
    }
    const operation='project.checkout-release.apply',requestId=`checkout-release:${reviewDigest}`,requestDigest=`sha256:${sha(canonicalJson({checkoutId,reviewDigest}))}`;
    options.testHooks?.beforeTransaction?.();
    const released=withInstallationDatabase(root,db=>{
        assertCheckoutClaimState(db);
        if(readStoreUserVersion(db) !== CURRENT_STORE_SCHEMA_VERSION) claimRefusal('store-conversion-needed','Release needs the reviewed Store conversion first. Nothing was changed.',`Run ${makeDocsInvocation()} setup.`);
        const prior=db.prepare('SELECT project_id,request_digest,result FROM store_request_receipts WHERE operation=? AND request_id=?').get(operation,requestId) as {project_id:string;request_digest:string;result:string}|undefined;
        const row=db.prepare('SELECT * FROM installation_checkouts WHERE checkout_id=?').get(checkoutId) as unknown as Checkout|undefined;
        if(!prior&&!row) claimRefusal('release-review-stale','Release review is stale or blocked. Preview again. Nothing was changed.');
        const validate=()=>{
            assertCheckoutClaimState(db);
            const seen=db.prepare('SELECT request_digest FROM store_request_receipts WHERE operation=? AND request_id=?').get(operation,requestId) as {request_digest:string}|undefined;
            if(seen&&seen.request_digest!==requestDigest) throw new StoreRequestConflictError('digest');
            const preview=releasePreviewInDatabase(db,root,store,options.route);
            if(preview.status!=='ready'||preview.reviewDigest!==reviewDigest||preview.claim?.checkoutId!==checkoutId) claimRefusal('release-review-stale','Release review is stale or blocked. Preview again. Nothing was changed.');
            return preview;
        };
        if(options.dryRun&&!prior) {const preview=validate();return {dryRun:true as const,preview,projectFilesChanged:false as const};}
        if(prior&&prior.request_digest!==requestDigest) throw new StoreRequestConflictError('digest');
        const result=options.dryRun&&prior?{status:'already-recorded' as const,result:JSON.parse(prior.result) as CheckoutReleaseReceipt}:runCompositeWrite<CheckoutReleaseReceipt>(db,{projectId:prior?.project_id??row!.project_id,operation,requestId,requestDigest,write:()=>{
            const preview=validate(),claim=preview.claim!,releaseId=randomUUID(),generation=claim.claimGeneration+1;
            const changed=db.prepare("UPDATE installation_checkouts SET root_path=NULL,root_path_key=NULL,claim_state='released',claim_generation=claim_generation+1 WHERE checkout_id=? AND claim_state='bound' AND claim_generation=? AND root_path_key=?").run(checkoutId,claim.claimGeneration,row!.root_path_key);
            if(Number(changed.changes)!==1) claimRefusal('release-review-stale','Release review is stale or blocked. Preview again. Nothing was changed.');
            options.testHooks?.afterClaimUpdate?.();
            db.prepare('INSERT INTO installation_checkout_releases(release_id,checkout_id,generation,project_id,released_root_path,released_root_key,occupant_project_id,occupant_config_digest,review_digest,ledger_digest,evidence_digest,released_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(releaseId,checkoutId,generation,claim.projectId,claim.claimedRoot,row!.root_path_key,preview.occupant!.projectId,preview.occupant!.configDigest,reviewDigest,claim.ledgerDigest,claim.evidenceDigest,now());
            options.testHooks?.afterReleaseRecord?.();
            return {releaseId,checkoutId,projectId:claim.projectId,generation,reviewDigest,nameNotice:preview.nameNotice};
        }});
        try {
        options.testHooks?.afterCommit?.();
        assertCheckoutClaimState(db);
        const current=db.prepare('SELECT claim_state,claim_generation FROM installation_checkouts WHERE checkout_id=?').get(result.result.checkoutId) as {claim_state:string;claim_generation:number}|undefined;
        const record=db.prepare('SELECT release_id FROM installation_checkout_releases WHERE release_id=? AND checkout_id=? AND generation=? AND project_id=?').get(result.result.releaseId,result.result.checkoutId,result.result.generation,result.result.projectId);
        if(!current||!record) claimRefusal('store-unsafe','The release receipt has no matching retained release record.',`Run ${makeDocsInvocation()} setup store check.`);
        const open=db.prepare('SELECT release_id FROM installation_checkout_releases WHERE checkout_id=? AND ended_at IS NULL').get(result.result.checkoutId) as {release_id:string}|undefined;
        return {release:{status:result.status==='recorded'?'completed' as const:'already-recorded' as const,receipt:result.result,releaseId:result.result.releaseId,receiptIsCurrent:current.claim_state==='released'&&current.claim_generation===result.result.generation},current:{claimState:current.claim_state,generation:current.claim_generation,releaseId:open?.release_id??null}};
        } catch(error) {return {release:{status:result.status==='recorded'?'completed' as const:'already-recorded' as const,receipt:result.result,releaseId:result.result.releaseId,receiptIsCurrent:false},current:{claimState:'unknown',generation:null,releaseId:null},unsafeFinding:{code:'store-unsafe',message:error instanceof Error?error.message:String(error)}};}
    },{storeRoot:store,skipPreparation:true,readOnly:options.dryRun});
    if('dryRun' in released) return released;
    if('unsafeFinding' in released && released.unsafeFinding) return {...released,followUp:{status:'failed' as const,error:released.unsafeFinding.message},projectFilesChanged:false,nextAction:`Run ${makeDocsInvocation()} setup store check.`};
    const nextPreview=projectFolderNextAction(`${makeDocsInvocation()} project move preview`, 'to review the move.', root);
    try {
        options.testHooks?.beforeFollowUp?.();
        const preview=previewInstallationCheckoutMove(root,undefined,store);
        const named=(parseDocument(readFileSync(path.join(root,'.make-docs/config.yaml'),'utf8')).toJS() as {projectName?:unknown}).projectName;
        const nameHeld=typeof named==='string'?withInstallationDatabase(root,db=>findOtherProjectWithName(db,named,root),{storeRoot:store,readOnly:true}):null;
        const nextAction=nameHeld?`Adoption will stop on the name. Change or remove .make-docs/config.yaml field projectName, then run ${makeDocsInvocation()} setup --adopt.`:preview.nextAction;
        return {...released,...(options.dryRun?{dryRun:true}:{}),followUp:{status:'ok' as const,preview},projectFilesChanged:false,nextAction:released.release.receiptIsCurrent?nextAction:`This release finished earlier. The checkout's current state is shown separately. ${nextPreview}`};
    } catch(error) {return {...released,followUp:{status:'failed' as const,error:error instanceof Error?error.message:String(error)},projectFilesChanged:false,nextAction:nextPreview};}
}

/** Register a new checkout ID after a separate-checkout review. No old row is changed. */
export function registerSeparateInstallationCheckout(projectRoot: string, reviewDigest: string, storeRoot?: string) {
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    const usable = checkoutBindingStore(store);
    if (!usable.usable)
        fail('store-unavailable', `${usable.reason} Separate checkout registration needs a usable Store. No Store state changed.${usable.absent ? ` ${absentStoreNextAction(root)}` : ''}`, undefined, usable.absent ? absentStoreNextAction(root) : undefined);
    return withInstallationDatabase(root, db => transaction(db, () => {
        const id = readDeclarativeProjectId(root);
        if (!id) fail('ownership-unverified', 'A valid config projectId is required.');
        const preview = previewInstallationCheckoutMoveInDatabase(db, root, id);
        if (!preview.separateReviewDigest || preview.separateReviewDigest !== reviewDigest)
            fail('ownership-unverified', 'Separate checkout review is stale or blocked. Preview again.');
        const checkoutId = randomUUID();
        db.prepare('INSERT INTO installation_checkouts (checkout_id,project_id,root_path,created_at,root_path_key,verified_at,verification_json) VALUES (?,?,?,?,?,?,?)')
            .run(checkoutId, id, root, now(), platform.comparisonKey(root), null, null);
        recordProjectInRegisterWhenPresent(db, { projectId: id, projectRoot: root });
        return { status: 'registered' as const, projectId: id, checkoutId, targetRoot: root,
            effect: 'new-checkout-binding' as const, projectFilesChanged: false,
            nextAction: `Next: run \`${makeDocsInvocation()} setup --adopt --yes\` in this checkout to complete the install.` };
    }), {storeRoot: store, skipPreparation: true});
}

/** Change only the selected checkout path and its proof in one Store transaction. */
export function applyInstallationCheckoutMove(projectRoot: string, sourceCheckoutId: string, sourceRoot: string | null | {kind:'released';releaseId:string}, reviewDigest: string, storeRoot?: string) {
    if(!sourceRoot) claimRefusal('ownership-unverified','Give the typed released source from move preview, or the bound source root. Nothing was changed.');
    if(typeof sourceRoot !== 'string') return applyReleasedInstallationCheckoutMove(projectRoot,sourceCheckoutId,sourceRoot.releaseId,reviewDigest,storeRoot);
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    // Apply never migrates the Store schema (R-CHECKOUT-8). A schema 6 Store is changed as it is.
    const usable = checkoutBindingStore(store);
    if (!usable.usable)
        fail('store-unavailable', `${usable.reason} Checkout move needs a usable Store. No Store state changed.${usable.absent ? ` ${absentStoreNextAction(root)}` : ''}`, undefined, usable.absent ? absentStoreNextAction(root) : undefined);
    return withInstallationDatabase(root, db => transaction(db, () => {
        const alreadyBound = checkout(db, root);
        if (alreadyBound?.checkout_id === sourceCheckoutId && canonicalInstallationPath(sourceRoot) !== root) {
            const ledger = (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(sourceCheckoutId) as {manifest_json: string} | undefined)?.manifest_json;
            const receipts = db.prepare("SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind='receipt' AND record_id LIKE 'checkout-move:%'").all(sourceCheckoutId) as {record_json: string}[];
            const receipt = receipts.map(item => JSON.parse(item.record_json) as CheckoutMoveReceipt).find(item =>
                item.reviewDigest === reviewDigest && item.checkoutId === sourceCheckoutId &&
                item.sourceRoot === canonicalInstallationPath(sourceRoot) && item.targetRoot === root &&
                item.projectId === alreadyBound.project_id && item.ledgerDigest === (ledger ? sha(ledger) : null) &&
                item.evidenceDigest === (alreadyBound.verification_json ? sha(alreadyBound.verification_json) : null));
            if (receipt) return { status: 'already-completed' as const, ...receipt,
                effect: 'checkout-already-bound' as const, projectFilesChanged: false,
                nextAction: 'Continue setup for this target.' };
        }
        const id = readDeclarativeProjectId(root);
        if (!id) fail('ownership-unverified', 'A valid config projectId is required for checkout move.');
        const preview = previewInstallationCheckoutMoveInDatabase(db, root, id, sourceCheckoutId);
        const selected = preview.candidates.find(candidate => candidate.checkoutId === sourceCheckoutId);
        if (preview.status !== 'ready' || !selected?.reviewDigest || selected.reviewDigest !== reviewDigest || selected.source?.kind === 'released' || selected.sourceRoot === null || canonicalInstallationPath(selected.sourceRoot!) !== canonicalInstallationPath(sourceRoot))
            fail('ownership-unverified', 'Checkout move review is stale or blocked. Preview again. No Store identity changed.');
        const row = db.prepare('SELECT * FROM installation_checkouts WHERE checkout_id=?').get(sourceCheckoutId) as unknown as Checkout;
        const ledger = (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(sourceCheckoutId) as {manifest_json: string}).manifest_json;
        const evidence = checkoutVerificationEvidence(db, root, row.project_id, sourceCheckoutId, ledger);
        const verifiedAt = now();
        const verificationJson = JSON.stringify(evidence);
        db.prepare('UPDATE installation_checkouts SET root_path=?,root_path_key=?,verified_at=?,verification_json=? WHERE checkout_id=?')
            .run(root, platform.comparisonKey(root), verifiedAt, verificationJson, sourceCheckoutId);
        const receipt = { schemaVersion: 1, operation: 'project.checkout-move.apply', projectId: row.project_id, checkoutId: sourceCheckoutId, sourceRoot: row.root_path, targetRoot: root, reviewDigest, ledgerDigest: sha(ledger), evidenceDigest: sha(verificationJson), appliedAt: verifiedAt };
        db.prepare("INSERT INTO installation_migration_records (checkout_id,kind,record_id,record_json) VALUES (?,'receipt',?,?)")
            .run(sourceCheckoutId, `checkout-move:${randomUUID()}`, JSON.stringify(receipt));
        recordProjectInRegisterWhenPresent(db, { projectId: row.project_id, projectRoot: root });
        return { status: 'completed' as const, ...receipt,
            effect: 'checkout-binding-moved' as const, projectFilesChanged: false,
            nextAction: 'Continue setup for this target.' };
    }), {storeRoot: store, skipPreparation: true});
}

/** Reclaim uses the existing move proof and receipt, never the former path as a live path. */
function applyReleasedInstallationCheckoutMove(projectRoot:string,checkoutId:string,releaseId:string,reviewDigest:string,storeRoot?:string) {
    const root=canonicalInstallationPath(projectRoot),store=validateInstallationStoreRoot(root,storeRoot??resolveStoreRoot());
    return withInstallationDatabase(root,db=>transaction(db,()=>{
        assertCheckoutClaimState(db);
        if(readStoreUserVersion(db) !== CURRENT_STORE_SCHEMA_VERSION) claimRefusal('store-conversion-needed',`${legacyStoreStep(readStoreUserVersion(db))} Nothing was changed.`);
        const receiptId=`checkout-move:${reviewDigest}`;
        const prior=db.prepare("SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind='receipt' AND record_id=?").get(checkoutId,receiptId) as {record_json:string}|undefined;
        if(prior) {
            const receipt=JSON.parse(prior.record_json) as CheckoutMoveReceipt;
            if(receipt.sourceRoot!==null||receipt.sourceState!=='released'||receipt.releaseId!==releaseId||receipt.targetRoot!==root||receipt.checkoutId!==checkoutId) throw new StoreRequestConflictError('move facts');
            if(!db.prepare("SELECT 1 FROM installation_checkout_releases WHERE release_id=? AND checkout_id=? AND project_id=? AND ended_by='reclaim' AND end_receipt_id=?").get(releaseId,checkoutId,receipt.projectId,receiptId)) claimRefusal('store-unsafe','The reclaim receipt has no matching ended release record. Nothing was changed.');
            return {...receipt,status:'already-completed' as const,projectFilesChanged:false,nextAction:'This checkout move finished earlier. Review its current state before setup.'};
        }
        const id=readDeclarativeProjectId(root);
        if(!id) claimRefusal('ownership-unverified','A valid config projectId is required for checkout move.');
        const preview=previewInstallationCheckoutMoveInDatabase(db,root,id,checkoutId);
        const selected=preview.candidates.find(item=>item.checkoutId===checkoutId);
        if(preview.status!=='ready'||selected?.source?.releaseId!==releaseId||selected.reviewDigest!==reviewDigest) claimRefusal('ownership-unverified',`Checkout reclaim review is stale or blocked. Nothing was changed. ${releasedCheckoutRoutes(root)}`);
        const row=db.prepare('SELECT * FROM installation_checkouts WHERE checkout_id=?').get(checkoutId) as unknown as Checkout;
        const ledger=(db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(checkoutId) as {manifest_json:string}).manifest_json;
        const verification=JSON.stringify(checkoutVerificationEvidence(db,root,id,checkoutId,ledger)),appliedAt=now();
        const update=db.prepare("UPDATE installation_checkouts SET root_path=?,root_path_key=?,verified_at=?,verification_json=?,claim_state='bound',claim_generation=claim_generation+1 WHERE checkout_id=? AND project_id=? AND claim_state='released' AND claim_generation=?").run(root,platform.comparisonKey(root),appliedAt,verification,checkoutId,id,selected.source.generation);
        if(Number(update.changes)!==1) claimRefusal('ownership-unverified','Checkout reclaim review is stale. Preview again. Nothing was changed.');
        const end=db.prepare("UPDATE installation_checkout_releases SET ended_at=?,ended_by='reclaim',end_receipt_id=? WHERE release_id=? AND checkout_id=? AND project_id=? AND generation=? AND ended_at IS NULL").run(appliedAt,receiptId,releaseId,checkoutId,id,selected.source.generation);
        if(Number(end.changes)!==1) claimRefusal('store-unsafe','The release record does not match this checkout. Nothing was changed.');
        const receipt:CheckoutMoveReceipt={schemaVersion:1,operation:'project.checkout-move.apply',projectId:row.project_id,checkoutId,sourceRoot:null,sourceState:'released',releaseId,generation:selected.source.generation+1,targetRoot:root,reviewDigest,ledgerDigest:sha(ledger),evidenceDigest:sha(verification),appliedAt};
        db.prepare("INSERT INTO installation_migration_records(checkout_id,kind,record_id,record_json) VALUES (?,'receipt',?,?)").run(checkoutId,receiptId,JSON.stringify(receipt));
        recordProjectInRegisterWhenPresent(db,{projectId:id,projectRoot:root});
        return {...receipt,status:'completed' as const,projectFilesChanged:false,nextAction:'Continue setup for this target.'};
    }),{storeRoot:store,skipPreparation:true});
}

export function getInstallationCheckoutId(projectRoot: string, storeRoot?: string): string {
    const root = canonicalInstallationPath(projectRoot);
    return withInstallationDatabase(root, db => transaction(db, () => {
        const prior = checkout(db, root);
        const row = bindCheckout(db, root);
        // A new binding is a Store write for the project (R-REGISTER-1). A read of an existing one is not.
        if (!prior) recordProjectInRegister(db, { projectId: row.project_id, projectRoot: root });
        return row.checkout_id;
    }), { storeRoot });
}
/** Read an existing checkout binding without creating or changing Store state. */
export function getExistingInstallationCheckoutId(projectRoot: string, storeRoot?: string): string | null {
    const root = canonicalInstallationPath(projectRoot);
    return withInstallationDatabase(root, db => getExistingInstallationCheckoutIdFromDatabase(root, db), { storeRoot, readOnly: true });
}
/** Read the same checkout binding from an already open connection, without opening a Store session. */
export function getExistingInstallationCheckoutIdFromDatabase(projectRoot: string, db: StoreDatabase): string | null {
    const root = canonicalInstallationPath(projectRoot);
    const row = checkout(db, root);
    if (!row)
        return null;
    assertCheckoutIdentity(row, root, db);
    return row.checkout_id;
}
export function acquireInstallationLock(projectRoot: string, storeRoot?: string): InstallationLock {
    const root = canonicalInstallationPath(projectRoot);
    const existing = held.get(root);
    if (existing) {
        existing.depth++;
        return existing;
    }
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    prepareStore(root, store);
    const releaseAccess = acquireStoreAccess(store);
    try {
        const token = randomUUID();
        const started = Date.now();
        const deadline = started + storeOwnerWaitMs();
        let attempt = 0;
        while (true) {
            const previous = withInstallationDatabase(root, db => transaction(db, () => {
                const machine = db.prepare("SELECT operation_id FROM tool_operations WHERE status='pending' LIMIT 1").get() as {
                    operation_id: string;
                } | undefined;
                if (machine)
                    fail('recovery-required', `Tool operation ${machine.operation_id} is pending. Inspect project state status before managed changes.`);
                // A lock in another spelling of this folder still guards it (W32 R0 P3).
                const owner = findInstallationLocks(db, root)[0];
                if (!owner)
                    db.prepare('INSERT INTO installation_locks VALUES (?,?,?,?,?)').run(root, token, process.pid, platform.hostname, now());
                return owner;
            }), { storeRoot: store });
            if (!previous)
                break;
            const liveness = platform.processLiveness(previous.pid, previous.hostname);
            if (liveness === 'dead')
                fail('recovery-required', `Checkout writer ${previous.pid} stopped. Inspect project state status before recovery. No project files changed.`);
            if (liveness === 'unknown')
                fail('ownership-unverified', `Make Docs cannot verify checkout writer ${previous.pid} on ${previous.hostname}. No project files changed.`);
            if (Date.now() >= deadline)
                fail('writer-active', `Make Docs waited ${waitedSecondsText(Date.now() - started)} for checkout writer ${previous.pid}. The writer is still active. No project files changed. Run the command after it finishes.`);
            waitForStoreRetry(attempt++, deadline);
        }
        const lock = { projectRoot: root, storeRoot: store, token, lockPath: `${getStoreDatabasePath(store)}#installation-lock/${sha(root)}`, depth: 1, releaseAccess };
        held.set(root, lock);
        return lock;
    }
    catch (error) {
        releaseAccess();
        throw error;
    }
}
export function assertInstallationLockActive(lock: InstallationLock): void {
    const current = held.get(lock.projectRoot);
    if (current?.globalLock)
        assertGlobalAssetLockActive(current.globalLock);
    withInstallationDatabase(lock.projectRoot, db => { const identity = checkout(db, lock.projectRoot); if (identity)
        assertCheckoutIdentity(identity, lock.projectRoot, db); const rows = findInstallationLocks(db, lock.projectRoot); if (rows.length !== 1 || rows[0].token !== lock.token)
        fail('writer-active', 'Checkout lock ownership changed.'); }, { storeRoot: lock.storeRoot, readOnly: true });
}
export function releaseInstallationLock(lock: InstallationLock): void {
    const current = held.get(lock.projectRoot);
    if (current && current.token === lock.token && current.depth > 1) {
        current.depth--;
        return;
    }
    const owned = current?.token === lock.token ? current : undefined;
    try {
        withInstallationDatabase(lock.projectRoot, db => {
            const row = findInstallationLocks(db, lock.projectRoot).find(candidate => candidate.token === lock.token);
            if (!row)
                fail('writer-active', 'Checkout lock ownership changed.');
            db.prepare('DELETE FROM installation_locks WHERE root_path=? AND token=?').run(row.root_path, lock.token);
        }, { storeRoot: lock.storeRoot });
    }
    finally {
        if (owned) {
            held.delete(lock.projectRoot);
            try {
                if (owned.globalLock)
                    releaseGlobalAssetLock(owned.globalLock);
            }
            finally {
                owned.releaseAccess();
            }
        }
    }
}
export function readInstallationManifest(projectRoot: string, storeRoot?: string, mode: 'current' | 'review-schema-9' = 'current'): InstallManifest | null {
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? active.get(root)?.storeRoot ?? held.get(root)?.storeRoot ?? resolveStoreRoot());
    const c = classifyStoreCheckpoint9State(store);
    if (mode === 'review-schema-9' && (c.state !== 'supported-legacy' || c.schemaVersion < 9)) return null;
    if (c.state === 'supported-legacy') {
        if (mode !== 'review-schema-9') return null;
    } else if (c.state === 'absent') return null;
    else if (c.state !== 'supported-current') {
        const issue = c.issue ?? {
            code: c.state === 'corrupt' ? 'corrupt' as const : c.state === 'newer-unknown' ? 'schema-newer' as const : 'schema-unknown' as const,
            path: c.databasePath,
            operation: 'inspect',
            retryable: false,
            attempts: 1,
            waitedMs: 0,
            cause: c.reason,
        };
        return fail('store-unavailable', formatStoreIssue(issue), issue);
    }
    return withInstallationDatabase(root, db => {
        const row = checkout(db, root);
        if (!row)
            return null;
        assertCheckoutIdentity(row, root, db);
        const op = active.get(root);
        const pending = op ? db.prepare('SELECT after_ledger FROM installation_operations WHERE operation_id=?').get(op.id) as {
            after_ledger: string | null;
        } | undefined : undefined;
        const data = pending?.after_ledger ?? (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {
            manifest_json: string;
        } | undefined)?.manifest_json;
        return data ? JSON.parse(data) : null;
    }, { storeRoot: store, readOnly: true });
}
/**
 * Read-only review of a schema 9 or 10 Store, for the input check that setup makes before it converts the Store.
 * `true`: this folder has a checkout row. `false`: it has none. `null`: the Store is not a schema 9 or 10 Store.
 */
export function reviewSchema9CheckoutRegistered(projectRoot: string, storeRoot?: string): boolean | null {
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    const c = classifyStoreCheckpoint9State(store);
    if (c.state !== 'supported-legacy' || c.schemaVersion < 9) return null;
    return withInstallationDatabase(root, db => checkout(db, root) !== null, { storeRoot: store, readOnly: true });
}
/** The pending or failed operation of one checkout. The status read and the schema 9 review share this rule. */
function unfinishedInstallationOperation(db: StoreDatabase, checkoutId: string): Operation | undefined {
    return db.prepare("SELECT * FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").get(checkoutId) as unknown as Operation | undefined;
}
/**
 * Read-only review of a schema 9 or 10 Store, for the input check that setup makes before it converts the Store.
 * `true`: the checkout row of this folder has a pending or failed operation. `false`: the folder has no checkout
 * row, or its row has no such operation. `null`: the Store is not a schema 9 or 10 Store.
 */
export function reviewSchema9UnfinishedOperation(projectRoot: string, storeRoot?: string): boolean | null {
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    const c = classifyStoreCheckpoint9State(store);
    if (c.state !== 'supported-legacy' || c.schemaVersion < 9) return null;
    return withInstallationDatabase(root, db => { const row = checkout(db, root); return row ? unfinishedInstallationOperation(db, row.checkout_id) !== undefined : false; }, { storeRoot: store, readOnly: true });
}
export function getInstallationProjectId(projectRoot: string): string { const root = canonicalInstallationPath(projectRoot); const op = active.get(root); if (op)
    return op.projectId; return withInstallationDatabase(root, db => { const row = checkout(db, root); if (!row)
    return fail('ownership-unverified', 'No checkout identity.'); return row.project_id; }, { readOnly: true }); }
export function saveInstallationManifest(projectRoot: string, manifest: InstallManifest): string {
    const root = canonicalInstallationPath(projectRoot);
    const op = active.get(root);
    if (!op)
        return withInstallationOperation(root, 'installation.ledger', () => saveInstallationManifest(root, manifest), { projectId: manifest.projectId });
    if (manifest.projectId !== op.projectId)
        fail('ownership-unverified', 'Installation ledger projectId differs from the reserved identity.');
    const paths = Object.keys(manifest.files);
    if (paths.some(p => path.isAbsolute(p))) {
        const lock = held.get(root)!;
        if (!lock.globalLock) lock.globalLock = acquireGlobalAssetLock(root);
        assertGlobalAssetLockActive(lock.globalLock);
    }
    assertNoOtherPendingPathClaims(root, paths, op.storeRoot);
    withInstallationDatabase(root, db => { db.prepare('UPDATE installation_operations SET after_ledger=? WHERE operation_id=?').run(JSON.stringify(manifest), op.id); }, { storeRoot: op.storeRoot });
    return `${getStoreDatabasePath(op.storeRoot)}#installation-ledger/${op.projectId}`;
}
export function removeInstallationManifest(projectRoot: string): void {
    const root = canonicalInstallationPath(projectRoot);
    const op = active.get(root);
    if (!op)
        return withInstallationOperation(root, 'setup.remove', () => removeInstallationManifest(root));
    withInstallationDatabase(root, db => { db.prepare('UPDATE installation_operations SET after_ledger=? WHERE operation_id=?').run('null', op.id); }, { storeRoot: op.storeRoot });
}
function commitOperation(db: StoreDatabase, id: string, root: string, rollback = false): ProjectNameConflict | null {
    return transaction(db, () => {
        const op = db.prepare('SELECT * FROM installation_operations WHERE operation_id=?').get(id) as unknown as Operation;
        const ledger = rollback ? op.before_ledger : op.after_ledger;
        if (ledger && ledger !== 'null') {
            const parsed = validateAndMigrateManifest(JSON.parse(ledger), 'Make Docs Store final installation ledger');
            const owner = db.prepare('SELECT project_id FROM installation_checkouts WHERE checkout_id=?').get(op.checkout_id) as {
                project_id: string;
            };
            if (parsed.projectId !== owner.project_id)
                fail('ownership-unverified', 'Final ledger project identity differs from this checkout.');
        }
        if (ledger && ledger !== 'null')
            db.prepare('INSERT INTO installation_ledgers VALUES (?,?,?) ON CONFLICT(checkout_id) DO UPDATE SET manifest_json=excluded.manifest_json,updated_at=excluded.updated_at').run(op.checkout_id, ledger, now());
        else
            db.prepare('DELETE FROM installation_ledgers WHERE checkout_id=?').run(op.checkout_id);
        const owner = db.prepare('SELECT project_id FROM installation_checkouts WHERE checkout_id=?').get(op.checkout_id) as { project_id: string };
        const declaredId = readDeclarativeProjectId(root);
        if (declaredId && declaredId !== owner.project_id)
            fail('ownership-unverified', 'The config project identity conflicts with the saved installation ledger.');
        // The checkout path and its verification change only through the path-update rule
        // (applyInstallationCheckoutMove, PRD 38 R-CHECKOUT-1). A commit never rewrites them.
        db.prepare('UPDATE installation_operations SET status=?,finished_at=? WHERE operation_id=?').run(rollback ? 'rolled-back' : 'completed', now(), id);
        // The bounded receipt is filled in the same transaction as the terminal state (W32 R0 P2 T11).
        fillInstallationOperationReceipt(db, id);
        // R-REGISTER-1: the commit records the config name that the operation may have written.
        // Work already started, so a name problem never stops the commit or a recovery. The
        // stored name stays, and the problem is returned. The next operation start refuses it.
        return recordProjectInRegister(db, { projectId: owner.project_id, projectRoot: root, onNameConflict: 'keep' }).nameConflict;
    });
}
// A reviewed CLI layout with its complete before-byte proof and no saved apply effects
// can be superseded by approved setup. Drift, applied steps, failure, or staging still blocks.
function pristinePreparedLayout(db: StoreDatabase, root: string, op: Operation): boolean {
    if (op.operation !== 'project.layout.prepare' || op.status !== 'pending' || !op.plan_complete) return false;
    if (!db.prepare("SELECT 1 FROM installation_ledgers WHERE checkout_id=? AND manifest_json IS NOT NULL AND manifest_json!='null'").get(op.checkout_id)) return false;
    try {
        const plan = detachedSnapshot(db, op);
        if (!plan || plan.mode !== 'cli') return false;
        const steps = db.prepare('SELECT * FROM installation_steps WHERE operation_id=?').all(op.operation_id) as unknown as Step[];
        if (steps.some(step => step.applied || !matches(root, step.relative_path, JSON.parse(step.before_json)))) return false;
        if (db.prepare("SELECT 1 FROM installation_migration_records WHERE checkout_id=? AND kind='backup' AND record_id LIKE ?").get(op.checkout_id, `atomic:${op.operation_id}:%`)) return false;
        return detachedHooks.get(op.operation)!.validate(root, plan.metadata, 'before').length === 0;
    } catch { return false; }
}

/** Setup preflight hint only; approved setup rechecks under its operation lock. Public status stays unchanged. */
export function hasOnlyRetirableSetupLayouts(projectRoot: string, storeRoot?: string): boolean {
    const root = canonicalInstallationPath(projectRoot);
    try { return withInstallationDatabase(root, db => {
        const row = checkout(db, root);
        if (!row) return false;
        const pending = db.prepare("SELECT * FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").all(row.checkout_id) as unknown as Operation[];
        return pending.length > 0 && pending.every(op => pristinePreparedLayout(db, root, op));
    }, {storeRoot, readOnly: true}); } catch { return false; }
}

/** The supported exit for a pending CLI layout, using this person's current runner. */
export function pendingLayoutApplyNextAction(projectRoot: string, storeRoot?: string): string | null {
    const status = readInstallationStatus(projectRoot, storeRoot);
    const pending = "pendingOperation" in status ? status.pendingOperation as {operation_id: string; operation: string; mode?: string} | null : null;
    return pending?.operation === 'project.layout.prepare' && pending.mode === 'cli'
        ? projectFolderNextAction(`${makeDocsInvocation()} project layout apply ${pending.operation_id}`, 'to apply the prepared layout.', canonicalInstallationPath(projectRoot))
        : null;
}

/** Retirements made by this setup operation, available while constructing its result. */
export function currentRetiredLayoutOperationIds(projectRoot: string): string[] {
    return [...(active.get(canonicalInstallationPath(projectRoot))?.retiredLayoutOperationIds ?? [])];
}

export function withInstallationOperation<T>(projectRoot: string, operation: string, fn: () => T, options: {
    storeRoot?: string;
    projectId?: string;
} = {}): T {
    const root = canonicalInstallationPath(projectRoot);
    const parent = active.get(root);
    if (parent) {
        parent.depth++;
        try {
            return fn();
        }
        finally {
            parent.depth--;
        }
    }
    const lock = acquireInstallationLock(root, options.storeRoot);
    let opId: string | null = null;
    let projectMutationStarted = false;
    let stage: InstallationFailureStage = 'prepare';
    try {
        const bound = withInstallationDatabase(root, db => transaction(db, () => {
            const row = bindCheckout(db, root, options.projectId);
            const pendingRows = db.prepare("SELECT * FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed')").all(row.checkout_id) as unknown as Operation[];
            const supersedable = ['setup', 'setup.sync', 'setup.reconfigure', 'setup.migration'].includes(operation) ? pendingRows.filter(op => pristinePreparedLayout(db, root, op)) : [];
            const pending = pendingRows.find(op => !supersedable.includes(op));
            // Retire only after all blocking operations have been ruled out, inside approved setup's transaction.
            if (!pending) for (const proposal of supersedable) {
                db.prepare("UPDATE installation_operations SET status='rolled-back',finished_at=? WHERE operation_id=?").run(now(), proposal.operation_id);
                fillInstallationOperationReceipt(db, proposal.operation_id);
            }
            if (pending) fail('recovery-required', `Operation ${pending.operation_id} is pending. ` + installationRecoveryChoices(root, pending, row.project_id, detachedSnapshot(db, pending)?.mode, db.prepare("SELECT * FROM installation_steps WHERE operation_id=?").all(pending.operation_id) as unknown as Step[]).nextAction);
            const ledger = (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {
                manifest_json: string;
            } | undefined)?.manifest_json ?? null;
            // R-REGISTER-1 and R-ID-8: a name that another project holds stops the operation here,
            // before any project file changes.
            recordProjectInRegister(db, { projectId: row.project_id, projectRoot: root });
            const id = randomUUID();
            db.prepare('INSERT INTO installation_operations (operation_id,checkout_id,operation,status,before_ledger,after_ledger,created_at,finished_at) VALUES (?,?,?,?,?,?,?,NULL)').run(id, row.checkout_id, operation, 'pending', ledger, ledger, now());
            return { id, projectId: row.project_id, retiredLayoutOperationIds: supersedable.map(proposal => proposal.operation_id) };
        }), { storeRoot: lock.storeRoot });
        opId = bound.id;
        active.set(root, {
            ...bound, storeRoot: lock.storeRoot, depth: 1,
            db: null, releaseStoreAccess: null, databasePath: null, databaseGuard: null,
            nextOrdinal: null, priorAfterByPath: new Map(),
        });
        if (!existsSync(root)) {
            withInstallationDatabase(root, db => db.prepare('INSERT INTO installation_steps VALUES (?,0,?,?,?,0)').run(bound.id, '.', JSON.stringify({ kind: 'missing' }), JSON.stringify({ kind: 'directory' })), { storeRoot: lock.storeRoot });
            mkdirSync(root, { recursive: true });
            withInstallationDatabase(root, db => transaction(db, () => { db.prepare('UPDATE installation_steps SET applied=1 WHERE operation_id=? AND ordinal=0').run(bound.id); }), { storeRoot: lock.storeRoot });
        }
        projectMutationStarted = true;
        stage = 'apply';
        ensureDeclarativeIdentity(root);
        const result = fn();
        if (result && typeof (result as {
            then?: unknown;
        }).then === 'function')
            fail('recovery-required', 'Installation operation callback must be synchronous.');
        sealInstallationOperation(root);
        stage = 'verify';
        assertInstallationLockActive(lock);
        withInstallationDatabase(root, db => {
            const rows = db.prepare('SELECT * FROM installation_steps WHERE operation_id=? ORDER BY ordinal').all(bound.id) as unknown as Step[];
            const last = new Map(rows.map(s => [s.relative_path, s]));
            for (const step of last.values())
                if (!subsumedByAncestor(root, step, last) && !matches(root, step.relative_path, JSON.parse(step.after_json)))
                    fail('snapshot-drift', `Output changed before final commit: ${step.relative_path}`);
            stage = 'commit';
            commitOperation(db, bound.id, root);
        }, { storeRoot: lock.storeRoot });
        return result;
    }
    catch (e) {
        // R-LIFE-6: record the failure before the lock is released. A failure to record it keeps
        // the operation pending with all its recovery evidence and never claims success.
        const failed = opId ? recordInstallationOperationFailure(root, lock.storeRoot, opId, operation, stage, e) : false;
        const label = failed ? 'Failed operation' : 'Pending operation';
        if (e instanceof StoreUnavailableError)
            e.message = formatStoreIssue(e.issue, { projectMutationStarted, ...(opId ? { pendingOperationId: opId, operationFailed: failed } : {}) });
        else if (e instanceof InstallationStateError && e.issue)
            e.message = formatStoreIssue(e.issue, { projectMutationStarted, ...(opId ? { pendingOperationId: opId, operationFailed: failed } : {}) });
        else if (opId && e instanceof Error)
            e.message += projectMutationStarted
                ? ` Project files may have changed. ${label}: ${opId}. Run make-docs project state status before recovery.`
                : ` No project files changed. ${label}: ${opId}. Run make-docs project state status.`;
        throw e;
    }
    finally {
        const op = active.get(root);
        active.delete(root);
        try { if (op) closeOperationDatabase(op); }
        finally { releaseInstallationLock(lock); }
    }
}
type InstallationFailureStage = 'prepare' | 'apply' | 'verify' | 'commit';
/** A stable failure code from the error type only. Raw messages never enter the Store. */
function installationFailureCode(error: unknown): string {
    if (error instanceof InstallationStateError) return error.code;
    if (error instanceof StoreUnavailableError) return 'store-unavailable';
    if (error instanceof PlatformOperationError) return 'platform-error';
    return 'operation-error';
}
/**
 * Mark a pending installation operation `failed` with its R-LIFE-6 fields. The fields are
 * bounded, fixed text: no raw error message, terminal output, or file content. Returns false
 * when the Store cannot record it; the operation then stays pending with its evidence.
 */
function recordInstallationOperationFailure(root: string, storeRoot: string, operationId: string, operation: string, stage: InstallationFailureStage, error: unknown): boolean {
    try {
        const code = installationFailureCode(error);
        const summary = `The ${operation.slice(0, 200)} operation stopped during ${stage} (${code}).`;
        // The command comes first and the folder path last, so the cut at 1024 characters keeps the command whole.
        const nextAction = projectFolderNextAction('make-docs project state status', 'before recovery.', root).slice(0, 1024);
        return withInstallationDatabase(root, db => {
            const changed = db.prepare(`UPDATE installation_operations
                SET status='failed', failure_code=?, failure_summary=?, failed_stage=?, next_action=?
                WHERE operation_id=? AND status='pending'`).run(code, summary, stage, nextAction, operationId);
            return Number(changed.changes) === 1;
        }, { storeRoot });
    }
    catch {
        return false;
    }
}
function targetPath(root: string, relative: string): string {
    if (path.isAbsolute(relative)) {
        const target = path.join(canonicalInstallationPath(path.dirname(relative)),path.basename(relative));
        const nativeDirectories = [getHarnessSkillDirectory('codex','global'),getHarnessSkillDirectory('claude-code','global')];
        const allowed = ['.agents', '.claude', '.codex'].some(p => canonicalInstallationPath(path.join(platform.userHome(), p)) === target) || ['.agents/skills', '.codex/skills', '.claude/skills', '.make-docs/agentics'].some(p => inside(canonicalInstallationPath(path.join(platform.userHome(), p)), target)) || nativeDirectories.some(p=>inside(canonicalInstallationPath(p),target) || canonicalInstallationPath(path.dirname(p)) === target) || inside(path.join(active.get(root)?.storeRoot ?? resolveStoreRoot(), 'agentics'), target);
        if (!allowed)
            fail('ownership-unverified', `External mutation path is not an approved skill location: ${relative}`);
        return path.join(canonicalInstallationPath(path.dirname(relative)), path.basename(relative));
    }
    const target = path.resolve(root, relative);
    if (!inside(root, target) || relative === '')
        fail('ownership-unverified', 'Unsafe operation path.');
    return target;
}
function assertSafeFilePath(root: string, relative: string): string {
    if (path.isAbsolute(relative)) {
        let lexicalParent = path.dirname(relative);
        const boundaries = [platform.userHome(), path.dirname(getHarnessSkillDirectory('codex', 'global')),
            path.dirname(getHarnessSkillDirectory('claude-code', 'global'))]
            .map(boundary => canonicalInstallationPath(boundary));
        // Configured native homes can be outside HOME; compare both sides canonically before walking above them.
        while (lexicalParent !== path.dirname(lexicalParent) && !boundaries.includes(canonicalInstallationPath(lexicalParent))) {
            if (lstatSync(lexicalParent, {throwIfNoEntry: false})?.isSymbolicLink()) fail('ownership-unverified', `Symbolic-link parent: ${lexicalParent}`);
            lexicalParent = path.dirname(lexicalParent);
        }
    }
    const target = targetPath(root, relative);
    let current = path.dirname(target);
    while (current !== path.dirname(current)) {
        if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
            fail('ownership-unverified', `Symbolic-link parent: ${current}`);
        if (current === root)
            break;
        current = path.dirname(current);
    }
    return target;
}
function inspect(root: string, relative: string): FileState {
    const target = assertSafeFilePath(root, relative);
    let st;
    try {
        st = lstatSync(target);
    }
    catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT')
            return { kind: 'missing' };
        throw e;
    }
    if (st.isSymbolicLink())
        return { kind: 'symlink', target: readlinkSync(target) };
    if (st.isDirectory())
        return { kind: 'directory', mode: st.mode & 0o777 };
    if (!st.isFile())
        fail('ownership-unverified', 'Unsupported recovery file type.');
    return { kind: 'file', digest: sha(readFileSync(target)), mode: st.mode & 0o777 };
}
function matches(root: string, relative: string, expected: FileState): boolean { const current = inspect(root, relative); return current.kind === expected.kind && current.digest === expected.digest && current.target === expected.target && (expected.mode === undefined || (current.mode !== undefined && platform.matchesFileMode(current.mode, expected.mode))); }
function savePayload(root: string, opId: string, ordinal: number, label: string, bytes: Uint8Array | string): string {
    const relative = `.make-docs/backup/operations/${opId}/${ordinal}-${label}`;
    const target = assertSafeFilePath(root, relative);
    mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
    const fd = openSync(target, 'wx', 0o600);
    try {
        writeFileSync(fd, bytes);
        fsyncSync(fd);
    }
    finally {
        closeSync(fd);
    }
    if (sha(readFileSync(target)) !== sha(bytes))
        fail('snapshot-drift', 'Backup payload verification failed.');
    return relative;
}
/** The pending operation ID of the active installation operation for this root, if any. */
export function getActiveInstallationOperationId(projectRoot: string): string | null { return active.get(canonicalInstallationPath(projectRoot))?.id ?? null; }
/** Project-relative backup payloads of the prior file bytes, one per journaled file step. */
export function readInstallationOperationBackups(projectRoot: string, operationId: string, storeRoot?: string): Array<{ relativePath: string; backup: string }> {
    const root = canonicalInstallationPath(projectRoot);
    return withInstallationDatabase(root, db => (db.prepare('SELECT relative_path, before_json FROM installation_steps WHERE operation_id=? ORDER BY ordinal').all(operationId) as Array<{ relative_path: string; before_json: string }>)
        .flatMap(step => { const before = JSON.parse(step.before_json) as FileState; return before.kind === 'file' && before.payload ? [{ relativePath: step.relative_path, backup: before.payload }] : []; }), { storeRoot, readOnly: true });
}
export function recordPlannedFileChange(projectRoot: string, relativePath: string, after: PlannedFileState, apply: () => void): void { preparePlannedFileChange(projectRoot, relativePath, after, apply)(); }
export function sealInstallationOperation(projectRoot: string): void { const root = canonicalInstallationPath(projectRoot); const op = active.get(root); if (!op)
    fail('recovery-required', 'No operation to seal.'); if (op.depth > 1)
    return; withInstallationDatabase(root, db => db.prepare('UPDATE installation_operations SET plan_complete=1 WHERE operation_id=?').run(op.id), { storeRoot: op.storeRoot }); }
export function preparePlannedFileChange(projectRoot: string, relativePath: string, after: PlannedFileState, apply: () => void): () => void {
    const root = canonicalInstallationPath(projectRoot);
    if (isRetiredSkillPath(root,relativePath) && after.kind !== 'missing') fail('recovery-required','The retired .make-docs/agentics tree is read/remove-only. Review setup skills --adopt-existing --dry-run for layout cutover.');
    if (relativePath === '.')
        fail('ownership-unverified', 'Only bootstrap can create the target root.');
    const op = active.get(root);
    if (!op)
        return fail('recovery-required', 'File mutation requires a pending installation operation.');
    if (path.isAbsolute(relativePath)) {
        const lock = held.get(root)!;
        if (!lock.globalLock)
            lock.globalLock = acquireGlobalAssetLock(root);
        assertGlobalAssetLockActive(lock.globalLock);
    }
    assertNoOtherPendingPathClaims(root, [relativePath], op.storeRoot);
    const before = op.priorAfterByPath.get(relativePath) ?? inspect(root, relativePath);
    if (before.kind === 'directory' && after.kind !== 'directory' && readdirSync(targetPath(root, relativePath)).length)
        fail('ownership-unverified', 'Journal individual files before removing a nonempty directory.');
    const ordinal = op.nextOrdinal ?? withInstallationDatabase(root, db => Number((db.prepare('SELECT COALESCE(MAX(ordinal),0)+1 AS next FROM installation_steps WHERE operation_id=?').get(op.id) as {
        next: number;
    }).next), { storeRoot: op.storeRoot });
    // The operation intent already exists before backup payload creation.
    if (before.kind === 'file' && !before.payload)
        before.payload = savePayload(root, op.id, ordinal, 'before', readFileSync(targetPath(root, relativePath)));
    let desired: FileState;
    if (after.kind === 'file')
        desired = { kind: 'file', digest: sha(after.content), payload: savePayload(root, op.id, ordinal, 'after', after.content), mode: after.mode ?? (before.kind === 'file' ? before.mode : 0o644) };
    else
        desired = { ...after };
    withInstallationDatabase(root, db => db.prepare('INSERT INTO installation_steps VALUES (?,?,?,?,?,0)').run(op.id, ordinal, relativePath, JSON.stringify(before), JSON.stringify(desired)), { storeRoot: op.storeRoot });
    op.nextOrdinal = ordinal + 1;
    op.priorAfterByPath.set(relativePath, desired);
    return () => {
        if (!matches(root, relativePath, before))
            fail('snapshot-drift', `File changed before replacement: ${relativePath}`);
        assertInstallationLockActive(held.get(root)!);
        try {
            apply();
        }
        catch (error) {
            if (after.kind === 'symlink' && matches(root, relativePath, before)) {
                // Later steps may already be planned, even for this same path.
                withInstallationDatabase(root, db => {
                    db.prepare('DELETE FROM installation_steps WHERE operation_id=? AND ordinal=? AND applied=0').run(op.id, ordinal);
                    op.nextOrdinal = null;
                    const last = db.prepare('SELECT after_json FROM installation_steps WHERE operation_id=? AND relative_path=? ORDER BY ordinal DESC LIMIT 1').get(op.id, relativePath) as { after_json: string } | undefined;
                    if (last) op.priorAfterByPath.set(relativePath, JSON.parse(last.after_json));
                    else op.priorAfterByPath.delete(relativePath);
                }, { storeRoot: op.storeRoot });
            }
            throw error;
        }
        if (after.kind === 'file' && desired.mode !== undefined)
            chmodSync(targetPath(root, relativePath), desired.mode);
        if (!matches(root, relativePath, desired))
            fail('snapshot-drift', `File change did not match the plan: ${relativePath}`);
        withInstallationDatabase(root, db => db.prepare('UPDATE installation_steps SET applied=1 WHERE operation_id=? AND ordinal=?').run(op.id, ordinal), { storeRoot: op.storeRoot });
    };
}
interface AtomicWriteRecord {
    operationId: string;
    ordinal: number;
    temporary: string;
    target: string;
    digest: string;
    mode: number;
    device?: string;
    inode?: string;
    guard?: FileMutationGuard;
}
function atomicTemporaryPath(operationId: string, ordinal: number, target: string): string {
    return path.posix.join(path.posix.dirname(target), `.make-docs-${operationId}-${ordinal}.tmp`);
}
function atomicTemporaryStates(db: StoreDatabase, root: string, op: Operation, steps: Step[]): Record<string, FileState> {
    const temporary: Record<string, FileState> = {};
    const rows = db.prepare("SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind='backup' AND record_id LIKE ?").all(op.checkout_id, `atomic:${op.operation_id}:%`) as {record_json: string}[];
    for (const row of rows) {
        const record = JSON.parse(row.record_json) as AtomicWriteRecord;
        const step = steps.find(candidate => candidate.ordinal === record.ordinal);
        if (!step || record.operationId !== op.operation_id || record.target !== step.relative_path || record.temporary !== atomicTemporaryPath(op.operation_id, step.ordinal, step.relative_path)) fail('snapshot-drift', 'Temporary file ownership disagrees with the saved operation.');
        const states: FileState[] = [JSON.parse(step.before_json), JSON.parse(step.after_json)];
        const desired = states.find(state => state.kind === 'file' && state.digest === record.digest && state.mode === record.mode && typeof state.contentBase64 === 'string');
        if (!desired) fail('snapshot-drift', 'Temporary file payload does not belong to the saved operation.');
        const target = assertSafeFilePath(root, record.temporary);
        const stat = lstatSync(target, {throwIfNoEntry: false});
        if (!stat) continue;
        if (!stat.isFile() || stat.isSymbolicLink()) fail('snapshot-drift', `Temporary file was replaced: ${record.temporary}`);
        const bytes = readFileSync(target), intended = Buffer.from(desired.contentBase64!, 'base64');
        const mode = stat.mode & 0o777;
        if (sha(intended) !== record.digest || bytes.length > intended.length || !bytes.equals(intended.subarray(0, bytes.length))) fail('snapshot-drift', `Temporary file was changed: ${record.temporary}`);
        if (record.guard) {
            if (!platform.matchesFileIdentity(stat, record.guard)) fail('snapshot-drift', `Temporary file identity changed: ${record.temporary}`);
        } else if (record.device !== undefined || record.inode !== undefined) {
            if (record.device !== String(stat.dev) || record.inode !== String(stat.ino)) fail('snapshot-drift', `Temporary file identity changed: ${record.temporary}`);
        } else if (bytes.length !== 0 || !platform.matchesFileMode(mode, 0o600)) fail('snapshot-drift', `Unproved temporary file creation: ${record.temporary}`);
        if (!platform.matchesFileMode(mode, 0o600) && !(bytes.length === intended.length && platform.matchesFileMode(mode, record.mode))) fail('snapshot-drift', `Temporary file mode changed: ${record.temporary}`);
        temporary[record.temporary] = {kind: 'file', digest: sha(bytes), mode};
    }
    return temporary;
}
function cleanAtomicTemporaryFiles(root: string, op: Operation, steps: Step[], lock: InstallationLock): void {
    const temporary = withInstallationDatabase(root, db => atomicTemporaryStates(db, root, op, steps), {storeRoot: lock.storeRoot, readOnly: true});
    for (const [relative, expected] of Object.entries(temporary)) {
        assertInstallationLockActive(lock);
        if (!matches(root, relative, expected)) fail('snapshot-drift', `Temporary file changed before cleanup: ${relative}`);
        unlinkSync(assertSafeFilePath(root, relative));
    }
}
function writeAtomicDetachedFile(root: string, relative: string, state: FileState, bytes: Buffer, context: {op: Operation; step: Step; expected: FileState; lock: InstallationLock}): void {
    const {op, step, lock, expected} = context;
    const temporary = atomicTemporaryPath(op.operation_id, step.ordinal, relative);
    const staged = assertSafeFilePath(root, temporary), target = assertSafeFilePath(root, relative);
    if (lstatSync(staged, {throwIfNoEntry: false})) fail('snapshot-drift', `Temporary destination is occupied: ${temporary}`);
    const record: AtomicWriteRecord = {operationId: op.operation_id, ordinal: step.ordinal, temporary, target: relative, digest: state.digest!, mode: state.mode ?? 0o644};
    const save = () => withInstallationDatabase(root, db => db.prepare("INSERT INTO installation_migration_records VALUES (?,'backup',?,?) ON CONFLICT(checkout_id,kind,record_id) DO UPDATE SET record_json=excluded.record_json").run(op.checkout_id, `atomic:${op.operation_id}:${step.ordinal}`, JSON.stringify(record)), {storeRoot: lock.storeRoot});
    save(); // Intent and the exclusive temporary path precede file creation.
    assertInstallationLockActive(lock);
    const fd = openSync(staged, 'wx', 0o600);
    try {
        fsyncSync(fd);
        const stat = fstatSync(fd);
        record.guard = platform.captureFileGuard(stat, 'file');
        save(); // Inode proof precedes every payload byte.
        writeFileSync(fd, bytes);
        fsyncSync(fd);
    } finally {closeSync(fd);}
    if (sha(readFileSync(staged)) !== state.digest) fail('snapshot-drift', 'Staged replacement bytes changed.');
    chmodSync(staged, state.mode ?? 0o644);
    assertInstallationLockActive(lock);
    if (!matches(root, relative, expected)) fail('snapshot-drift', `File changed before atomic replacement: ${relative}`);
    try {
        platform.atomicReplace(staged, target);
    } catch (error) {
        fail('snapshot-drift', error instanceof Error ? error.message : 'Atomic replacement failed.');
    }
}
function restoreState(root: string, relative: string, state: FileState, atomic?: {op: Operation; step: Step; expected: FileState; lock: InstallationLock}): void {
    if (isRetiredSkillPath(root,relative) && state.kind !== 'missing') fail('recovery-required','Recovery cannot recreate retired .make-docs/agentics paths. Preserve the saved bytes and inspect forward resume.');
    const target = assertSafeFilePath(root, relative);
    const current = inspect(root, relative);
    let fileBytes: Buffer | undefined;
    if (state.kind === 'file') {
        if (state.contentBase64 !== undefined) fileBytes = Buffer.from(state.contentBase64, 'base64');
        else {
            if (!state.payload) fail('recovery-required', 'Recovery payload reference is absent.');
            const payload = assertSafeFilePath(root, state.payload);
            if (lstatSync(payload).isSymbolicLink()) fail('snapshot-drift', 'Recovery payload changed.');
            fileBytes = readFileSync(payload);
        }
        if (sha(fileBytes) !== state.digest) fail('snapshot-drift', 'Recovery payload changed.');
    }
    if (state.kind === 'missing') {
        if (current.kind === 'directory')
            rmdirSync(target);
        else if (current.kind !== 'missing')
            unlinkSync(target);
        return;
    }
    if (state.kind === 'directory') {
        mkdirSync(target, { recursive: true });
        if (state.mode !== undefined) chmodSync(target, state.mode);
        return;
    }
    if (state.kind === 'file' && atomic) {
        if (current.kind !== 'missing' && current.kind !== 'file') fail('ownership-unverified', 'Atomic layout writes require a regular file or missing destination.');
        writeAtomicDetachedFile(root, relative, state, fileBytes!, atomic);
        return;
    }
    if (current.kind === 'directory')
        rmdirSync(target);
    else if (current.kind === 'symlink')
        unlinkSync(target);
    mkdirSync(path.dirname(target), { recursive: true });
    if (state.kind === 'symlink') {
        if (existsSync(target))
            unlinkSync(target);
        symlinkSync(state.target!, target);
        return;
    }
    const fd = openSync(target, 'w', state.mode ?? 0o644);
    try {
        writeFileSync(fd, fileBytes!);
        fsyncSync(fd);
    }
    finally {
        closeSync(fd);
    }
    chmodSync(target, state.mode ?? 0o644);
}
function selectDetachedCopyFallback(root: string, op: Operation, plan: DetachedInstallationPlan, step: Step, error: unknown, lock: InstallationLock): boolean {
    const fallback = plan.copyFallbacks?.[step.relative_path];
    const from = JSON.parse(step.before_json) as FileState, to = JSON.parse(step.after_json) as FileState;
    if (op.operation !== 'setup.skills.adopt' || !fallback || plan.selectedCopyFallbacks?.includes(step.relative_path) || from.kind !== 'missing' || to.kind !== 'symlink' || error instanceof InstallationStateError || !['EPERM', 'EACCES', 'ENOSYS', 'ENOTSUP', 'EOPNOTSUPP'].includes((error as NodeJS.ErrnoException)?.code ?? '')) return false;
    assertInstallationLockActive(lock);
    if (!matches(root, step.relative_path, from)) fail('snapshot-drift', 'Failed symlink creation changed the target; no copy fallback is safe.');
    const replacement: DetachedInstallationPlan = structuredClone(plan);
    const index = step.ordinal - 1;
    if (canonicalJson(replacement.changes[index]) !== canonicalJson({path: step.relative_path, before: from, after: to})) fail('snapshot-drift', 'Fallback trigger no longer matches its sealed plan.');
    replacement.changes.splice(index, 1, ...fallback.changes);
    replacement.selectedCopyFallbacks = [...(replacement.selectedCopyFallbacks ?? []), step.relative_path];
    if (!replacement.afterLedger) fail('ownership-unverified', 'Copy fallback has no final ledger.');
    replacement.afterLedger.files[step.relative_path] = fallback.ledgerEntry;
    assertDetachedPaths(root, replacement, false, op.operation);
    validateAndMigrateManifest(replacement.afterLedger, 'Prepared copy fallback ledger');
    withInstallationDatabase(root, db => transaction(db, () => {
        const current = db.prepare('SELECT * FROM installation_operations WHERE operation_id=?').get(op.operation_id) as unknown as Operation;
        if (!isRecoverableStatus(current.status) || canonicalJson(detachedSnapshot(db, current)) !== canonicalJson(plan)) fail('snapshot-drift', 'Pending operation changed before fallback selection.');
        db.prepare('DELETE FROM installation_steps WHERE operation_id=?').run(op.operation_id);
        for (const [i, change] of replacement.changes.entries()) db.prepare('INSERT INTO installation_steps VALUES (?,?,?,?,?,0)').run(op.operation_id, i + 1, change.path, JSON.stringify(change.before), JSON.stringify(change.after));
        db.prepare('UPDATE installation_operations SET after_ledger=? WHERE operation_id=?').run(JSON.stringify(replacement.afterLedger), op.operation_id);
        db.prepare("UPDATE installation_migration_records SET record_json=? WHERE checkout_id=? AND kind='snapshot' AND record_id=?").run(JSON.stringify({digest: sha(canonicalJson(replacement)), plan: replacement}), op.checkout_id, `detached:${op.operation_id}`);
    }), {storeRoot: lock.storeRoot});
    return true;
}
/** An older Store has the applied record of this folder. Schema 3 to 5 has no path key column, so the paths are compared here. */
function legacyStoreHasLedger(db: StoreDatabase, root: string): boolean {
    const tables = db.prepare("SELECT COUNT(name) AS count FROM sqlite_schema WHERE type='table' AND name IN ('installation_checkouts','installation_ledgers')").get() as {count: number};
    if (Number(tables.count) !== 2) return false;
    const rows = db.prepare('SELECT c.root_path FROM installation_checkouts c JOIN installation_ledgers l USING (checkout_id) WHERE c.root_path IS NOT NULL').all() as {root_path: string}[];
    return rows.filter(row => storedRootMatches(row.root_path, root)).length === 1;
}
/** The install of this folder in an older Store, or null when the Store is not older or does not list the folder. Reads only. */
export function readOlderStoreInstall(projectRoot: string, storeRoot?: string): { schemaVersion: number; nextAction: string } | null {
    try {
        const root = canonicalInstallationPath(projectRoot);
        const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
        const c = classifyStoreCheckpoint9State(store);
        if (c.state !== 'supported-legacy') return null;
        return withInstallationDatabase(root, db => legacyStoreHasLedger(db, root)
            ? { schemaVersion: c.schemaVersion, nextAction: (c.schemaVersion >= 6 ? pathClaim(db, root)?.nextAction : undefined) ?? legacyStoreStep(c.schemaVersion) }
            : null, { storeRoot: store, readOnly: true });
    }
    catch { return null; }
}
export function readInstallationStatus(projectRoot: string, storeRoot?: string) {
    const root = canonicalInstallationPath(projectRoot);
    const base = { schemaVersion: 1 as const, projectRoot: root, store: {databasePath: getStoreDatabasePath(storeRoot ?? resolveStoreRoot())}, projectName: path.basename(root), toolOperations: [] as {operationId: string; operation: string; startedAt: string; status: string; nextAction: string}[] };
    try {
        const id = readDeclarativeProjectId(root);
        const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
        if (!existsSync(getStoreDatabasePath(store)))
            return { ...base, status: 'unregistered', projectId: id, storeAvailable: false, nextAction: 'Run make-docs setup and review the installation plan.' };
        const c = classifyStoreCheckpoint9State(store);
        if (c.state === 'supported-legacy')
            return withInstallationDatabase(root, db => {
                const claim = c.schemaVersion >= 6 ? pathClaim(db, root) : null;
                // `update` changes the Store and then this project. A folder that the Store does not list still needs setup.
                const listed = !claim && legacyStoreHasLedger(db, root);
                return { ...base, store: {databasePath: getStoreDatabasePath(store)}, ...(c.schemaVersion >= 6 ? {pathClaim: claim} : {}), status: 'unregistered', projectId: id, storeAvailable: true, nextAction: listed ? `The Store uses the older schema ${c.schemaVersion}. ${legacyStoreStep(c.schemaVersion)}` : 'Run make-docs setup and review legacy transfer.' };
            }, {storeRoot: store, readOnly: true});
        if (c.state !== 'supported-current')
            fail('store-unavailable', 'issue' in c && c.issue ? formatStoreIssue(c.issue) : `Store is ${c.state}.`, 'issue' in c ? c.issue : undefined);
        return withInstallationDatabase(root, db => {
            const claim = pathClaim(db, root);
            const base = {schemaVersion: 1 as const, projectRoot: root, projectName: path.basename(root), toolOperations: [] as {operationId: string; operation: string; startedAt: string; status: string; nextAction: string}[], store: {databasePath: getStoreDatabasePath(store)}, ...(claim ? {pathClaim: claim} : {})};
            const schema = readStoreSchemaJournal(db);
            const storeSchema = {
                schemaVersion: schema.schemaVersion,
                journalVersions: schema.journal.map(row => row.version),
                missingVersions: schema.missingVersions,
                warning: schema.missingVersions.length ? `The Store schema journal has no row for version ${schema.missingVersions.join(', ')}. Make Docs keeps the Store as it is.` : null,
            };
            // Integrity facts that do not block: references that were already broken, and
            // virtual tables that SQLite cannot give guard triggers.
            const brokenReferences = inspectStoreBrokenReferences(db);
            const unguardableTables = listUnguardableStoreTables(db);
            const storeIntegrity = {
                brokenReferences,
                brokenReferencesWarning: describeStoreBrokenReferences(brokenReferences),
                unguardableTables,
                unguardableWarning: unguardableTables.length
                    ? `SQLite cannot guard ${unguardableTables.map(entry => `${entry.kind} table ${entry.table}`).join(', ')}, so a program that is not Make Docs can still write it. No Make Docs data lives there. Run make-docs setup store check to review it.`
                    : null,
                // A guard problem never reaches status: the guarded open refuses the Store as store-unsafe first.
                writeGuard: {
                    state: schema.schemaVersion >= STORE_WRITE_GUARD_SINCE_SCHEMA ? 'intact' as const : 'not-installed' as const,
                    limit: STORE_WRITE_GUARD_LIMIT,
                },
            };
            const toolOperations = (db.prepare("SELECT operation_id AS operationId,operation,started_at AS startedAt,status FROM tool_operations WHERE status='pending' ORDER BY started_at LIMIT 10").all() as {
                operationId: string;
                operation: string;
                startedAt: string;
                status: string;
            }[]).map(op => ({ ...op, nextAction: 'Review the package manager result before completing this tool operation.' }));
            if (toolOperations.length)
                return { ...base, projectId: id, storeAvailable: true, status: 'recovery-required', toolOperations, nextAction: 'A tool operation is pending. Review its package manager result before managed changes.' };
            if (claim) return {...base, status: 'ownership-unverified', projectId: id, storeAvailable: true, nextAction: claim.nextAction};
            const row = checkout(db, root);
            if (!row) {
                const prior = id ? db.prepare('SELECT 1 FROM installation_checkouts WHERE project_id=? LIMIT 1').get(id) : null;
                return { ...base, status: prior ? 'ownership-unverified' : id ? 'portable-unregistered' : 'unregistered', projectId: id, storeAvailable: true, storeSchema, storeIntegrity, nextAction: prior ? 'Review checkout move or separate checkout registration before setup.' : id ? 'Run make-docs setup --adopt to register this checkout.' : 'Run make-docs setup and review this checkout.' };
            }
            const lock = findInstallationLocks(db, root)[0];
            const pending = unfinishedInstallationOperation(db, row.checkout_id);
            const prepared = pending ? detachedSnapshot(db, pending) : null;
            const manifest = (db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {
                manifest_json: string;
            } | undefined)?.manifest_json;
            if (manifest && !id && !existsSync(path.join(root, '.make-docs/config.yaml'))) return {...base, projectId: row.project_id, checkoutId: row.checkout_id, storeAvailable: true, storeSchema, storeIntegrity, status: 'ownership-unverified', missingLocalInstallationFiles: true, nextAction: `This checkout belongs to project ${row.project_id}, but its local installation files are missing. Restore this checkout's .make-docs/config.yaml and installation files, then inspect project state status again. No parent project configuration was used.`};
            assertCheckoutIdentity(row, root, db);
            const choices = pending ? installationRecoveryChoices(root, pending, row.project_id, prepared?.mode, db.prepare("SELECT * FROM installation_steps WHERE operation_id=?").all(pending.operation_id) as unknown as Step[]) : null;
            const writer = lock && recoveryWriterProblem(lock);
            const pendingAction = writer?.nextAction ?? choices?.nextAction ?? null;
            const candidates = choices?.candidates ?? [];
            const admitted = choices?.admitted;
            const ledgerDefect = installationLedgerDefect(manifest ?? null, row.project_id);
            const candidateDefect = !admitted ? candidates.find(candidate => candidate.ledger === "invalid") : undefined;
            if (!writer && (ledgerDefect || candidateDefect)) {
                return {...base, projectId: row.project_id, checkoutId: row.checkout_id, storeAvailable: true, storeSchema, storeIntegrity, status: pending && admitted ? "recovery-required" : "ledger-invalid", ledgerDefect: ledgerDefect ?? (candidateDefect ? {rule: candidateDefect.rule, recordPath: candidateDefect.recordPath} : null), recovery: null, pendingOperation: pending ? {operation_id: pending.operation_id, operation: pending.operation, status: pending.status, planComplete: Boolean(pending.plan_complete), candidates, ...(prepared ? {mode: prepared.mode, reviewDigest: prepared.reviewDigest} : {})} : null, nextAction: choices?.nextAction ?? "The installation record cannot be read. Nothing was changed. Independent work that does not need this record can continue. Keep this output and report the failed rule to the Make Docs maintainers as a defect."};
            }
            const removed = !manifest && hasCompletedRemoval(db, row.checkout_id);
            return { ...base, projectId: row.project_id, checkoutId: row.checkout_id, storeAvailable: true, storeSchema, storeIntegrity, installationVersion: manifest && !ledgerDefect ? JSON.parse(manifest).packageVersion : null, ...(ledgerDefect ? {ledgerDefect, recovery: null} : {}), pendingOperation: pending ? {candidates, operation_id: pending.operation_id, operation: pending.operation, status: pending.status, planComplete: Boolean(pending.plan_complete), ...(pending.status === 'failed' ? {failure: {code: pending.failure_code ?? null, summary: pending.failure_summary ?? null, stage: pending.failed_stage ?? null, nextAction: pending.next_action ?? null}} : {}), ...(prepared ? {mode: prepared.mode, reviewDigest: prepared.reviewDigest} : {})} : null, status: writer ? writer.code : pending ? 'recovery-required' : manifest ? 'ready' : removed ? 'unregistered' : 'portable-unregistered', nextAction: pendingAction ?? (lock ? 'Wait for the active writer.' : manifest ? 'No recovery is required.' : removed ? 'Review the completed removal before setup.' : 'Run make-docs setup --adopt to complete this checkout.') };
        }, { storeRoot: store, readOnly: true });
    }
    catch (e) {
        return { ...base, status: (e as {code?:string})?.code === 'store-unsafe' || e instanceof InstallationStateError && (e.issue?.code === 'schema-unknown' || e.issue?.code === 'changed-outside') ? 'store-unsafe' : e instanceof InstallationStateError ? e.code : 'store-unavailable', storeAvailable: false, nextAction: e instanceof Error ? e.message : String(e) };
    }
}

/**
 * List every project that the Store knows (`project list`, PRD 38 R-REGISTER-3).
 * Reads only. It never creates a Store, a checkout, or a register row. A Store
 * that is absent, on a legacy schema, or unsafe gives the typed Store outcome.
 */
export function readProjectRegisterList(projectRoot: string, storeRoot?: string): ProjectListResult {
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    const c = classifyStoreCheckpoint9State(store);
    if (c.state === 'absent')
        fail('store-unavailable', 'The Store is absent, so it knows no projects. Nothing was changed. Run make-docs setup in a project first.', undefined, 'Run make-docs setup in a project first.');
    if (c.state === 'supported-legacy')
        fail('store-unavailable', `The Store uses supported legacy schema ${c.schemaVersion}. No project files changed. ${legacyStoreNextAction(c.schemaVersion)}`, undefined, legacyStoreNextAction(c.schemaVersion));
    if (c.state !== 'supported-current')
        fail('store-unavailable', 'issue' in c && c.issue ? formatStoreIssue(c.issue) : `Store is ${c.state}.`, 'issue' in c ? c.issue : undefined);
    return withInstallationDatabase(root, db => listRegisteredProjects(db), { storeRoot: store, readOnly: true });
}

/**
 * The other project that holds `name` in this Store, or null (PRD 38 R-ID-8).
 * Setup uses it before it writes a proposed name into the config of a new
 * project, and again after the write. Reads only. It never creates a Store, a
 * checkout, or a register row. A project with a checkout at `projectRoot` is
 * this project, not another one.
 *
 * It returns null when the Store cannot answer: the Store is absent, on an
 * older schema, or cannot be read. The name is then written, and the next
 * Store write for the project refuses a held name with a typed next action.
 */
export function findProjectNameHolderForSetup(projectRoot: string, name: string, storeRoot?: string): ProjectNameHolder | null {
    try {
        const root = canonicalInstallationPath(projectRoot);
        const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
        if (classifyStoreCheckpoint9State(store).state !== 'supported-current')
            return null;
        return withInstallationDatabase(root, db => findOtherProjectWithName(db, name, root), { storeRoot: store, readOnly: true });
    }
    catch {
        return null;
    }
}

/**
 * Review the latest completed project removal as a possible plain-setup handoff.
 *
 * This is read-only. It accepts only the same verified checkout, an absent
 * current ledger, one sealed completed setup.remove operation, and an exact
 * unchanged backup for every removed file. Project-owned paths that were not
 * removed remain outside Make Docs ownership and are reviewed by the new plan.
 */
export function reviewCompletedRemovalHandoff(
    projectRoot: string,
    storeRoot?: string,
): CompletedRemovalHandoffReview {
    const root = canonicalInstallationPath(projectRoot);
    const noHandoff = (): CompletedRemovalHandoffReview => ({ status: 'none' });
    try {
        const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
        if (!existsSync(getStoreDatabasePath(store))) return noHandoff();
        if (classifyStoreCheckpoint9State(store).state !== 'supported-current') return noHandoff();

        return withInstallationDatabase(root, db => {
            const row = checkout(db, root);
            if (!row) return noHandoff();
            const currentLedger = db.prepare(
                'SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?',
            ).get(row.checkout_id) as { manifest_json: string } | undefined;
            if (currentLedger) return noHandoff();
            const pending = db.prepare(
                "SELECT operation_id FROM installation_operations WHERE checkout_id=? AND status IN ('pending','failed') LIMIT 1",
            ).get(row.checkout_id) as { operation_id: string } | undefined;
            if (pending) return noHandoff();

            const operation = db.prepare(
                "SELECT * FROM installation_operations WHERE checkout_id=? AND status='completed' ORDER BY finished_at DESC, operation_id DESC LIMIT 1",
            ).get(row.checkout_id) as (Operation & { finished_at: string | null }) | undefined;
            if (!operation || operation.operation !== 'setup.remove' || !operation.before_ledger || operation.before_ledger === 'null') {
                return noHandoff();
            }

            const blockers: string[] = [];
            try {
                assertCheckoutIdentity(row, root, db);
            }
            catch (error) {
                blockers.push(
                    `The completed removal checkout identity is not valid: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
            let beforeManifest: InstallManifest | null = null;
            try {
                beforeManifest = validateAndMigrateManifest(
                    JSON.parse(operation.before_ledger),
                    'completed setup.remove before-ledger',
                );
            }
            catch (error) {
                blockers.push(
                    `The completed removal before-ledger is invalid: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
            if (operation.after_ledger !== 'null') {
                blockers.push('The completed removal did not finish with an empty installation ledger.');
            }
            if (!operation.plan_complete) {
                blockers.push('The completed removal plan was not sealed before its file changes.');
            }
            let declaredProjectId: string | null = null;
            try {
                declaredProjectId = readDeclarativeProjectId(root);
            }
            catch (error) {
                blockers.push(
                    `The completed removal project identity cannot be verified: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
            if (declaredProjectId !== row.project_id) {
                blockers.push('The project identity no longer matches the completed removal checkout.');
            }
            if (beforeManifest?.projectId !== row.project_id) {
                blockers.push('The completed removal ledger does not match the current project identity.');
            }

            const rawSteps = db.prepare(
                'SELECT * FROM installation_steps WHERE operation_id=? ORDER BY ordinal',
            ).all(operation.operation_id) as unknown as Step[];
            const steps = rawSteps.map(step => ({
                ...step,
                before: parseCompletedRemovalFileState(step.before_json),
                after: parseCompletedRemovalFileState(step.after_json),
            }));
            if (steps.length === 0) blockers.push('The completed removal has no saved file plan.');
            for (const step of steps) {
                if (!step.before || !step.after) {
                    blockers.push(`The completed removal has invalid file evidence for ${step.relative_path}.`);
                    continue;
                }
                if (!step.applied) {
                    blockers.push(`The completed removal did not apply its reviewed action for ${step.relative_path}.`);
                    continue;
                }
                try {
                    if (!matches(root, step.relative_path, step.after)) {
                        blockers.push(`The completed removal output changed at ${step.relative_path}.`);
                    }
                }
                catch (error) {
                    blockers.push(
                        `The completed removal output cannot be verified at ${step.relative_path}: ${error instanceof Error ? error.message : String(error)}`,
                    );
                }
            }

            const backupRootSteps = steps.filter(step => {
                if (!step.before || !step.after) return false;
                const normalized = normalizeOperationPath(step.relative_path);
                return step.before.kind === 'missing'
                    && step.after.kind === 'directory'
                    && path.posix.dirname(normalized) === '.make-docs/backup';
            });
            if (backupRootSteps.length === 0) return noHandoff();
            if (backupRootSteps.length > 1) {
                blockers.push('The completed removal does not have one exact reviewed backup root.');
            }
            const backupRoot = backupRootSteps[0]
                ? normalizeOperationPath(backupRootSteps[0].relative_path)
                : '';
            if (
                backupRootSteps.length === 1
                && !existsSync(assertSafeFilePath(root, backupRoot))
            ) {
                return noHandoff();
            }
            const insideBackup = (candidate: string) => {
                const normalized = normalizeOperationPath(candidate);
                return backupRoot !== '' && (normalized === backupRoot || normalized.startsWith(`${backupRoot}/`));
            };
            const removedSteps = steps.filter(step =>
                step.before && step.after
                && step.before.kind !== 'missing'
                && step.after.kind === 'missing'
                && !insideBackup(step.relative_path),
            );
            if (removedSteps.length === 0) {
                blockers.push('The completed removal has no reviewed removed paths.');
            }
            const backupFileSteps = new Map(
                steps
                    .filter(step => step.after?.kind === 'file' && insideBackup(step.relative_path))
                    .map(step => [normalizeOperationPath(step.relative_path), step]),
            );
            for (const removed of removedSteps) {
                if (removed.before?.kind !== 'file' || !backupRoot) continue;
                const backupRelativePath = removalBackupRelativePath(root, removed.relative_path);
                const backupPath = backupRelativePath
                    ? path.posix.join(backupRoot, backupRelativePath)
                    : null;
                const backup = backupPath ? backupFileSteps.get(backupPath) : undefined;
                if (!backup || backup.after?.kind !== 'file' || backup.after.digest !== removed.before.digest) {
                    blockers.push(`The verified backup does not match removed file ${removed.relative_path}.`);
                }
            }
            if (backupRoot) {
                const recordedBackupFiles = new Set(backupFileSteps.keys());
                for (const currentPath of listCompletedRemovalBackupFiles(root, backupRoot)) {
                    if (!recordedBackupFiles.has(currentPath)) {
                        blockers.push(`The completed removal backup has unreviewed file ${currentPath}.`);
                    }
                }
            }

            if (!beforeManifest || blockers.length > 0) {
                return {
                    status: 'blocked',
                    operationId: operation.operation_id,
                    projectId: row.project_id,
                    checkoutId: row.checkout_id,
                    blockers: [...new Set(blockers)].sort(),
                    nextAction: 'Restore the completed removal backup, project identity, and target files to their reviewed state. Then run make-docs setup again.',
                };
            }

            const removedPaths = [...new Set(removedSteps.map(step => normalizeOperationPath(step.relative_path)))].sort();
            const removedSet = new Set(removedPaths);
            const preservedPaths = Object.keys(beforeManifest.files)
                .map(normalizeOperationPath)
                .filter(relativePath => !removedSet.has(relativePath))
                .sort();
            return {
                status: 'ready',
                operationId: operation.operation_id,
                projectId: row.project_id,
                checkoutId: row.checkout_id,
                beforeManifest,
                backupRoot,
                removedPaths,
                preservedPaths,
            };
        }, { storeRoot: store, readOnly: true });
    }
    catch {
        return noHandoff();
    }
}

function parseCompletedRemovalFileState(value: string): FileState | null {
    try {
        const parsed = JSON.parse(value) as FileState;
        if (!parsed || typeof parsed !== 'object') return null;
        if (parsed.kind === 'missing' || parsed.kind === 'directory') return parsed;
        if (parsed.kind === 'file' && typeof parsed.digest === 'string') return parsed;
        if (parsed.kind === 'symlink' && typeof parsed.target === 'string') return parsed;
        return null;
    }
    catch {
        return null;
    }
}

function normalizeOperationPath(value: string): string {
    return value.split(path.sep).join('/');
}

function removalBackupRelativePath(root: string, operationPath: string): string | null {
    const absolute = path.isAbsolute(operationPath)
        ? path.normalize(operationPath)
        : path.resolve(root, operationPath);
    const projectRelative = path.relative(root, absolute);
    if (projectRelative === '' || (!projectRelative.startsWith('..') && !path.isAbsolute(projectRelative))) {
        return normalizeOperationPath(projectRelative);
    }
    const home = platform.userHome();
    const homeRelative = path.relative(home, absolute);
    if (homeRelative === '' || (!homeRelative.startsWith('..') && !path.isAbsolute(homeRelative))) {
        return path.posix.join('_home', normalizeOperationPath(homeRelative));
    }
    return null;
}

function listCompletedRemovalBackupFiles(root: string, backupRoot: string): string[] {
    const absoluteRoot = assertSafeFilePath(root, backupRoot);
    if (!existsSync(absoluteRoot)) return [];
    const files: string[] = [];
    const stack = [absoluteRoot];
    while (stack.length > 0) {
        const current = stack.pop()!;
        for (const entry of readdirSync(current, { withFileTypes: true })) {
            const absolute = path.join(current, entry.name);
            if (entry.isDirectory()) {
                stack.push(absolute);
            }
            else if (entry.isFile()) {
                files.push(normalizeOperationPath(path.relative(root, absolute)));
            }
            else {
                files.push(normalizeOperationPath(path.relative(root, absolute)));
            }
        }
    }
    return files.sort();
}
/** Read-only candidate admission; a defective record cannot authorize replay. */
export function installationLedgerDefect(candidate: string | null, projectId?: string): { rule: string; recordPath: string } | null {
    if (candidate === null || candidate === 'null') return null;
    try {
        const manifest = validateAndMigrateManifest(JSON.parse(candidate), 'Recovery candidate installation ledger');
        if (projectId && manifest.projectId !== projectId) return {rule: 'Candidate projectId differs from the checkout projectId.', recordPath: 'manifest.projectId'};
        return null;
    } catch (error) { const rule = (error instanceof Error ? error.message : String(error)).replace(/\. Fix or remove[\s\S]*$/, ""); return {rule, recordPath: /manifest[.][^ :]+/.exec(rule)?.[0] ?? 'manifest'}; }
}

export function installationRecoveryAdmission(op: Pick<Operation, "after_ledger" | "before_ledger">, projectId: string, mode: "resume" | "rollback") {
    const candidate = mode === "resume" ? op.after_ledger : op.before_ledger;
    const defect = installationLedgerDefect(candidate, projectId);
    return {mode, ledger: defect ? "invalid" as const : candidate === null || candidate === "null" ? "none" as const : "valid" as const, ...(defect ?? {})};
}
function installationRecoveryChoices(root: string, op: Operation, projectId: string, detachedMode?: DetachedInstallationPlan["mode"], steps: readonly Step[] = []) {
    const candidates = (["resume", "rollback"] as const).map(mode => installationRecoveryAdmission(op, projectId, mode));
    const allowed = (candidate: typeof candidates[number]) => candidate.ledger !== "invalid" && op.operation !== "legacy.recovery" && (candidate.mode !== "resume" || !!op.plan_complete) && !steps.some(step => isRetiredSkillPath(root, step.relative_path) && JSON.parse(candidate.mode === "resume" ? step.after_json : step.before_json).kind !== "missing");
    const preferred = op.plan_complete ? "resume" : "rollback";
    const admitted = candidates.find(candidate => candidate.mode === preferred && allowed(candidate)) ?? candidates.find(allowed);
    const nextAction = admitted ? (admitted.mode === "resume" && detachedMode && detachedHooks.has(op.operation) ? detachedHooks.get(op.operation)!.nextAction(root, op.operation_id, detachedMode) : projectFolderNextAction(`${makeDocsInvocation()} project state recover ${op.operation_id} --${admitted.mode} --dry-run`, 'to review the recovery.', root)) : `The installation record cannot be read. Nothing was changed. Work that does not need this record can continue. Keep this output and report it to the Make Docs maintainers as a defect. ${candidates.filter(candidate => candidate.ledger === "invalid").map(candidate => `${candidate.mode}: ${candidate.rule}`).join("; ")}`;
    return {candidates, admitted, nextAction};
}

// Check the owner before offering recovery and again in the transaction that removes dead locks.
function recoveryWriterProblem(owner: InstallationLockRow) {
    if (owner.match !== 'same') return {
        code: 'ownership-unverified' as const,
        message: `A writer lock at ${owner.root_path} may guard this checkout, but Make Docs cannot resolve that path. Make Docs keeps the lock. No project files changed.`,
        nextAction: 'Restore access to the original checkout path before trying recovery again.',
    };
    const state = platform.processLiveness(owner.pid, owner.hostname);
    if (state === 'dead') return null;
    if (state === 'alive') return {
        code: 'writer-active' as const,
        message: `Checkout writer ${owner.pid} is still active.`,
        nextAction: 'Let the current writer finish. Then run make-docs project state status again.',
    };
    return {
        code: 'ownership-unverified' as const,
        message: `Make Docs cannot verify checkout writer ${owner.pid} on the original computer.`,
        nextAction: unverifiedWriterAction(owner.hostname),
    };
}

export function recoverInstallationOperation(projectRoot: string, operationId: string, mode: 'resume' | 'rollback', dryRun: boolean, storeRoot?: string) {
    if (mode !== 'resume' && mode !== 'rollback')
        return fail('recovery-required', 'Choose exactly one recovery mode.');
    const root = canonicalInstallationPath(projectRoot);
    const store = validateInstallationStoreRoot(root, storeRoot ?? resolveStoreRoot());
    const read = () => withInstallationDatabase(root, db => {
        const row = checkout(db, root);
        if (!row)
            fail('ownership-unverified', 'No checkout binding.');
        assertCheckoutIdentity(row, root, db);
        const op = db.prepare('SELECT * FROM installation_operations WHERE operation_id=? AND checkout_id=?').get(operationId, row.checkout_id) as unknown as Operation | undefined;
        if (!op)
            fail('ownership-unverified', 'Operation does not belong to this checkout.');
        const steps = db.prepare('SELECT * FROM installation_steps WHERE operation_id=? ORDER BY ordinal').all(operationId) as unknown as Step[];
        const detached = detachedSnapshot(db, op);
        if (detached) assertDetachedPaths(root, detached, false, op.operation);
        const temporary = detached ? atomicTemporaryStates(db, root, op, steps) : undefined;
        const writer = findInstallationLocks(db, root).map(recoveryWriterProblem).find(Boolean);
        return { op, steps, detached, temporary, projectId: row.project_id, writer };
    }, { storeRoot: store, readOnly: true });
    const select = (state: ReturnType<typeof read>) => {
        const ordered = mode === 'rollback' ? [...state.steps].reverse() : state.steps;
        const byPath = new Map<string, Step[]>();
        for (const step of state.steps) {
            const group = byPath.get(step.relative_path) ?? [];
            group.push(step);
            byPath.set(step.relative_path, group);
        }
        const selected = new Set<number>();
        const conflicts: string[] = [];
        const equal = (a: FileState, b: FileState) => a.kind === b.kind && a.digest === b.digest && a.target === b.target && (b.mode === undefined || (a.mode !== undefined && platform.matchesFileMode(a.mode, b.mode)));
        const lastSteps = new Map([...byPath].map(([p, items]) => [p, items[items.length - 1]]));
        for (const [relative, steps] of byPath) {
            const current = subsumedByAncestor(root, steps[steps.length - 1], lastSteps) || (state.detached && JSON.parse(steps[0].before_json).kind === 'missing' && underSavedBeforeLink(root,relative,state.detached.changes)) ? { kind: "missing" as const } : inspect(root, relative);
            let boundary = -2;
            if (equal(current, JSON.parse(steps[0].before_json)))
                boundary = -1;
            for (let i = 0; i < steps.length; i++)
                if (equal(current, JSON.parse(steps[i].after_json)))
                    boundary = i;
            if (boundary === -2) {
                conflicts.push(relative);
                continue;
            }
            for (let i = 0; i < steps.length; i++)
                if (mode === 'resume' ? i > boundary : i <= boundary)
                    selected.add(steps[i].ordinal);
        }
        const remaining = ordered.filter(s => selected.has(s.ordinal));
        conflicts.push(...validateDetached(root, state.op, state.detached, state.detached?.mode === 'manual' && mode === 'resume' ? 'after' : 'progress', state.temporary));
        return { ordered, remaining, conflicts };
    };
    const state = read();
    if (isRecoverableStatus(state.op.status) && state.writer) {
        const { code, message, nextAction } = state.writer;
        if (!dryRun) fail(code, message, undefined, nextAction);
        return { schemaVersion: 1 as const, operationId, mode, dryRun, status: 'blocked' as const,
            changes: [], conflicts: [message], nextAction, writerProblem: code };
    }
    const admission = installationRecoveryAdmission(state.op, state.projectId, mode);
    const ledgerDefect = isRecoverableStatus(state.op.status) && admission.ledger === "invalid" ? {rule: admission.rule!, recordPath: admission.recordPath!} : null;
    if (ledgerDefect) return {schemaVersion: 1 as const, operationId, mode, dryRun, status: 'blocked', changes: [], conflicts: [ledgerDefect.rule], ledgerDefect, recovery: null, nextAction: installationRecoveryChoices(root, state.op, state.projectId, state.detached?.mode, state.steps).nextAction};
    if (isRecoverableStatus(state.op.status) && mode === 'resume' && state.steps.some(step=>isRetiredSkillPath(root,step.relative_path) && JSON.parse(step.after_json).kind !== 'missing')) return {schemaVersion:1 as const,operationId,mode,dryRun,status:'blocked',changes:[],conflicts:['This saved plan writes retired .make-docs/agentics paths. Preserve its Store evidence and saved bytes; a current reviewed Skill layout cutover is required.']};
    if (isRecoverableStatus(state.op.status) && mode === 'rollback' && state.steps.some(step=>isRetiredSkillPath(root,step.relative_path) && JSON.parse(step.before_json).kind !== 'missing')) return {schemaVersion:1 as const,operationId,mode,dryRun,status:'blocked',changes:[],conflicts:['Rollback would recreate retired .make-docs/agentics paths. This cutover supports forward resume only. Preserve the reviewed backup and Store bytes; inspect --resume --dry-run.']};
    const { ordered, remaining, conflicts } = select(state);
    const result = { schemaVersion: 1 as const, operationId, mode, dryRun, status: isRecoverableStatus(state.op.status) ? (conflicts.length ? 'blocked' : 'ready') : state.op.status, changes: ordered.map(s => ({ path: s.relative_path, to: JSON.parse(mode === 'resume' ? s.after_json : s.before_json).kind })), conflicts };
    if (mode === 'resume' && !state.op.plan_complete)
        return { ...result, status: 'blocked', conflicts: ['The complete change plan was not saved. Review rollback; do not infer missing steps.'] };
    if (state.op.operation === 'legacy.recovery')
        return { ...result, status: 'blocked', conflicts: ['Legacy recovery needs its verified migration snapshot; no generic replay is safe.'] };
    if (dryRun || !isRecoverableStatus(state.op.status))
        return result;
    if (conflicts.length)
        fail('snapshot-drift', `Recovery preserves changed files: ${[...new Set(conflicts)].join(', ')}`);
    recoverDeadStoreLeases(store);
    if (state.steps.some(step => path.isAbsolute(step.relative_path)))
        recoverDeadStoreLeases(canonicalInstallationPath(resolveStoreRoot()));
    // A crashed lock can be released only with same-host process death evidence.
    // Delete a dead lock only when its path matches this folder by the platform key. A lock
    // that matches only on doubt (its path cannot be resolved) stays, and recovery stops.
    withInstallationDatabase(root, db => transaction(db, () => {
        const owners = findInstallationLocks(db, root);
        for (const owner of owners) {
            const problem = recoveryWriterProblem(owner);
            if (problem) fail(problem.code, problem.message, undefined, problem.nextAction);
        }
        for (const owner of owners)
            db.prepare('DELETE FROM installation_locks WHERE root_path=? AND token=?').run(owner.root_path, owner.token);
    }), { storeRoot: store });
    const lock = acquireInstallationLock(root, store);
    try {
        if (state.op.operation === 'setup.skills.adopt' || state.steps.some(step => path.isAbsolute(step.relative_path)))
            held.get(root)!.globalLock = acquireGlobalAssetLock(root);
        let current = read();
        if (!isRecoverableStatus(current.op.status))
            return { ...result, status: current.op.status };
        assertNoOtherPendingPathClaims(root, [...current.steps.map(s => s.relative_path), ...Object.keys(current.op.after_ledger ? JSON.parse(current.op.after_ledger)?.files ?? {} : {})], store);
        const locked = select(current);
        if (locked.conflicts.length)
            fail('snapshot-drift', `Recovery input changed: ${locked.conflicts.join(', ')}`);
        if (current.detached) cleanAtomicTemporaryFiles(root, current.op, current.steps, lock);
        let pendingSteps = current.detached?.mode === 'manual' && mode === 'resume' ? [] : [...locked.remaining];
        let checkedCutoverDestinations = false;
        while (pendingSteps.length) {
            const s = pendingSteps.shift()!;
            assertInstallationLockActive(lock);
            if (!checkedCutoverDestinations && mode === 'resume' && current.detached?.skillScope && isRetiredSkillPath(root, s.relative_path)) {
                const cleanupCheck = detachedHooks.get(current.op.operation)?.beforeRetiredCleanup;
                if (!cleanupCheck) fail('recovery-required', 'This CLI cannot verify all standard Skill destinations before retired source cleanup.');
                const issues = cleanupCheck(root, current.detached.metadata);
                if (issues.length) fail('snapshot-drift', issues.join('\n'));
                const final = new Map(current.steps.map(step => [step.relative_path, step]));
                for (const step of final.values()) {
                    if (isRetiredSkillPath(root, step.relative_path) || subsumedByAncestor(root, step, final)) continue;
                    if (!matches(root, step.relative_path, JSON.parse(step.after_json))) fail('snapshot-drift', `Standard Skill destination must match before retired source cleanup: ${step.relative_path}`);
                }
                checkedCutoverDestinations = true;
            }
            const from: FileState = JSON.parse(mode === 'resume' ? s.before_json : s.after_json);
            const to: FileState = JSON.parse(mode === 'resume' ? s.after_json : s.before_json);
            if (matches(root, s.relative_path, to))
                continue;
            if (!matches(root, s.relative_path, from))
                fail('snapshot-drift', `Recovery input changed: ${s.relative_path}`);
            try {
                restoreState(root, s.relative_path, to, current.detached ? {op: current.op, step: s, expected: from, lock} : undefined);
            } catch (error) {
                if (mode !== 'resume' || !current.detached || !selectDetachedCopyFallback(root, current.op, current.detached, s, error, lock)) throw error;
                current = read();
                const reselected = select(current);
                if (reselected.conflicts.length) fail('snapshot-drift', `Fallback inputs changed: ${reselected.conflicts.join(', ')}`);
                pendingSteps = [...reselected.remaining];
                continue;
            }
            if (!matches(root, s.relative_path, to))
                fail('snapshot-drift', 'Recovery output verification failed.');
        }
        const finalSteps = new Map<string, Step>();
        for (const step of (mode === 'rollback' ? [...current.steps].reverse() : current.steps))
            finalSteps.set(step.relative_path, step);
        for (const step of finalSteps.values()) {
            if (mode === 'resume' && subsumedByAncestor(root, step, finalSteps))
                continue;
            if (!matches(root, step.relative_path, JSON.parse(mode === 'resume' ? step.after_json : step.before_json)))
                fail('snapshot-drift', `Recovery output changed before commit: ${step.relative_path}`);
        }
        assertInstallationLockActive(lock);
        const finalIssues = validateDetached(root, current.op, current.detached, mode === 'rollback' ? 'before' : 'after');
        if (finalIssues.length) fail('snapshot-drift', finalIssues.join('\n'));
        if (mode === 'resume' && current.detached?.skillScope && current.detached.afterLedger) for (const exposure of Object.keys(current.detached.skillScope.symlinkTargets)) {
            const entry = current.detached.afterLedger.files[exposure];
            const finalStep = finalSteps.get(exposure);
            if (!entry && finalStep && JSON.parse(finalStep.after_json).kind === 'missing' && matches(root, exposure, {kind: 'missing'})) continue;
            const recorded = entry?.skillExposure?.mode;
            if (!recorded || inspect(root, exposure).kind !== (recorded === 'symlink' ? 'symlink' : 'directory')) fail('snapshot-drift', 'Final native exposure and ownership mode disagree.');
        }
        const projectNameConflict = withInstallationDatabase(root, db => commitOperation(db, operationId, root, mode === 'rollback'), { storeRoot: store });
        return { ...result, changes: current.steps.map(s => ({path: s.relative_path, to: JSON.parse(mode === 'resume' ? s.after_json : s.before_json).kind})), status: mode === 'resume' ? 'completed' : 'rolled-back',
            // Reported, not refused: the recovery finished and the stored name stayed.
            ...(projectNameConflict ? { projectNameConflict } : {}) };
    }
    finally {
        releaseInstallationLock(lock);
    }
}
export type MigrationRecordKind = 'receipt' | 'quiescence' | 'snapshot' | 'backup' | 'legacy-import';
export function recordMigrationState(projectRoot: string, kind: MigrationRecordKind, id: string, value: unknown, storeRoot?: string): void {
    const root = canonicalInstallationPath(projectRoot);
    // The binding, the register row (R-REGISTER-1), and the record commit together.
    withInstallationDatabase(root, db => transaction(db, () => {
        const row = bindCheckout(db, root);
        recordProjectInRegister(db, { projectId: row.project_id, projectRoot: root });
        db.prepare('INSERT INTO installation_migration_records VALUES (?,?,?,?) ON CONFLICT(checkout_id,kind,record_id) DO UPDATE SET record_json=excluded.record_json').run(row.checkout_id, kind, id, JSON.stringify(value));
    }), { storeRoot });
}
export function readMigrationState<T = unknown>(projectRoot: string, kind: MigrationRecordKind, id: string, storeRoot?: string): T | null { if (!hasInstallationSchema(projectRoot, storeRoot))
    return null; return withInstallationDatabase(projectRoot, db => { const row = checkout(db, canonicalInstallationPath(projectRoot)); if (!row)
    return null; assertCheckoutIdentity(row, canonicalInstallationPath(projectRoot), db); const record = db.prepare('SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind=? AND record_id=?').get(row.checkout_id, kind, id) as {
    record_json: string;
} | undefined; return record ? JSON.parse(record.record_json) : null; }, { storeRoot, readOnly: true }); }
export function listMigrationState<T = unknown>(projectRoot: string, kind: MigrationRecordKind, storeRoot?: string): T[] { if (!hasInstallationSchema(projectRoot, storeRoot))
    return []; return withInstallationDatabase(projectRoot, db => { const row = checkout(db, canonicalInstallationPath(projectRoot)); if (!row)
    return []; assertCheckoutIdentity(row, canonicalInstallationPath(projectRoot), db); return (db.prepare('SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind=?').all(row.checkout_id, kind) as {
    record_json: string;
}[]).map(r => JSON.parse(r.record_json)); }, { storeRoot, readOnly: true }); }
export function deleteMigrationState(projectRoot: string, kind: MigrationRecordKind, id: string, storeRoot?: string): void { withInstallationDatabase(projectRoot, db => { const row = checkout(db, canonicalInstallationPath(projectRoot)); if (row)
    db.prepare('DELETE FROM installation_migration_records WHERE checkout_id=? AND kind=? AND record_id=?').run(row.checkout_id, kind, id); }, { storeRoot }); }

function isSetupBridgeIdentityRecord(row: {
    kind: string;
    record_id: string;
    record_json: string;
}): boolean {
    let value: Record<string, unknown>;
    try {
        const parsed = JSON.parse(row.record_json) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
            return false;
        value = parsed as Record<string, unknown>;
    }
    catch {
        return false;
    }
    if (row.kind === 'quiescence' && row.record_id === 'legacy') {
        return value.schemaVersion === 1 && value.status === 'active' &&
            typeof value.snapshotId === 'string' && /^sha256:[a-f0-9]{64}$/.test(value.snapshotId) &&
            typeof value.lockTokenDigest === 'string' && /^[a-f0-9]{64}$/.test(value.lockTokenDigest) &&
            Array.isArray(value.legacyOperations);
    }
    if (row.kind === 'receipt') {
        return value.schemaVersion === 1 && value.status === 'completed' && value.checkpoint === 9 &&
            value.receiptId === row.record_id && typeof value.receiptId === 'string' &&
            /^sha256:[a-f0-9]{64}$/.test(value.receiptId) &&
            typeof value.snapshotId === 'string' && /^sha256:[a-f0-9]{64}$/.test(value.snapshotId);
    }
    return false;
}

/**
 * A schema-1/2 Store can retain the project id in `projects` while the setup
 * bridge creates its first installation checkout under a temporary id.
 * Adopt the old id only while that checkout still contains bridge-only state.
 */
function adoptLegacyProjectIdentity(db: StoreDatabase, root: string, projectId: string): void {
    const current = checkout(db, root);
    if (!current || current.project_id === projectId)
        return;
    const declarativeId = readDeclarativeProjectId(root);
    if (declarativeId && declarativeId !== projectId)
        fail('ownership-unverified', 'The legacy project identity conflicts with the checkout config.');
    const legacy = db.prepare('SELECT project_id,root_path FROM projects WHERE project_id=?').all(projectId) as Array<{
        project_id: string;
        root_path: string;
    }>;
    if (legacy.length !== 1 || !platform.samePath(legacy[0].root_path, root))
        fail('ownership-unverified', 'The legacy project identity has no matching project registry path.');
    const legacyPathOwners = (db.prepare('SELECT project_id,root_path FROM projects').all() as Array<{
        project_id: string;
        root_path: string;
    }>).filter(row => platform.samePath(row.root_path, root));
    if (legacyPathOwners.length !== 1 || legacyPathOwners[0].project_id !== projectId)
        fail('ownership-unverified', 'More than one legacy project identity claims this checkout path.');
    const competing = (db.prepare('SELECT checkout_id FROM installation_checkouts WHERE project_id=?').all(projectId) as Array<{
        checkout_id: string;
    }>).filter(row => row.checkout_id !== current.checkout_id);
    if (competing.length)
        fail('ownership-unverified', 'Another checkout already owns the legacy project identity.');
    if (db.prepare('SELECT 1 FROM installation_ledgers WHERE checkout_id=?').get(current.checkout_id))
        fail('ownership-unverified', 'The temporary checkout already has an installation ledger.');
    if (db.prepare('SELECT 1 FROM installation_operations WHERE checkout_id=?').get(current.checkout_id))
        fail('recovery-required', 'The temporary checkout has project work that requires recovery.');
    if (db.prepare('SELECT 1 FROM installation_transfers WHERE checkout_id=?').get(current.checkout_id))
        fail('ownership-unverified', 'The temporary checkout has legacy transfer history.');
    if (current.verified_at !== null || current.verification_json !== null)
        fail('ownership-unverified', 'The checkout identity already has verification evidence.');
    const records = db.prepare('SELECT kind,record_id,record_json FROM installation_migration_records WHERE checkout_id=?').all(current.checkout_id) as Array<{
        kind: string;
        record_id: string;
        record_json: string;
    }>;
    if (records.some(record => !isSetupBridgeIdentityRecord(record)))
        fail('ownership-unverified', 'The temporary checkout contains non-bridge migration state.');
    const verifiedAt = now();
    const verificationJson = JSON.stringify(checkoutVerificationEvidence(
        db,
        root,
        projectId,
        current.checkout_id,
        null,
    ));
    db.prepare('UPDATE installation_checkouts SET project_id=?,verified_at=?,verification_json=? WHERE checkout_id=?')
        .run(projectId, verifiedAt, verificationJson, current.checkout_id);
    // The temporary ID named only this checkout. Its register row goes with it, so it neither
    // lists a project with no checkout nor holds the config name (W32 R0 P3).
    db.prepare('DELETE FROM project_register WHERE project_id=? AND NOT EXISTS (SELECT 1 FROM installation_checkouts WHERE project_id=?)')
        .run(current.project_id, current.project_id);
}

/** Save useful legacy records and exact source provenance in one Store transaction. */
export function importInstallationState(projectRoot: string, input: {
    manifest: InstallManifest | null;
    records: {
        kind: MigrationRecordKind;
        id: string;
        value: unknown;
    }[];
    importId: string;
    sources: {
        relativePath: string;
        digest: string;
    }[];
    recoveryRequired: boolean;
}, storeRoot?: string): void {
    const root = canonicalInstallationPath(projectRoot);
    const lock = acquireInstallationLock(root, storeRoot);
    try {
        withInstallationDatabase(root, db => transaction(db, () => {
            if (input.manifest?.projectId)
                adoptLegacyProjectIdentity(db, root, input.manifest.projectId);
            const row = bindCheckout(db, root, input.manifest?.projectId);
            const prior = db.prepare("SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind='legacy-import' AND record_id=?").get(row.checkout_id, input.importId);
            if (prior)
                return;
            recordProjectInRegister(db, { projectId: row.project_id, projectRoot: root });
            const ledger = db.prepare('SELECT manifest_json FROM installation_ledgers WHERE checkout_id=?').get(row.checkout_id) as {
                manifest_json: string;
            } | undefined;
            if (ledger && input.manifest && JSON.stringify(JSON.parse(ledger.manifest_json)) !== JSON.stringify(input.manifest))
                fail('ownership-unverified', 'Legacy ledger conflicts with existing Store ownership.');
            if (input.manifest)
                db.prepare('INSERT INTO installation_ledgers VALUES (?,?,?) ON CONFLICT(checkout_id) DO NOTHING').run(row.checkout_id, JSON.stringify({ ...input.manifest, projectId: row.project_id }), now());
            for (const record of input.records) {
                const existing = db.prepare('SELECT record_json FROM installation_migration_records WHERE checkout_id=? AND kind=? AND record_id=?').get(row.checkout_id, record.kind, record.id) as {
                    record_json: string;
                } | undefined;
                if (existing && canonicalJson(JSON.parse(existing.record_json)) !== canonicalJson(record.value))
                    fail('ownership-unverified', 'Legacy record conflicts with existing Store evidence.');
            }
            for (const record of input.records)
                db.prepare('INSERT INTO installation_migration_records VALUES (?,?,?,?) ON CONFLICT(checkout_id,kind,record_id) DO NOTHING').run(row.checkout_id, record.kind, record.id, JSON.stringify(record.value));
            db.prepare("INSERT INTO installation_migration_records VALUES (?,'legacy-import',?,?)").run(row.checkout_id, input.importId, JSON.stringify({ sources: input.sources, recoveryRequired: input.recoveryRequired, importedAt: now() }));
            if (input.recoveryRequired)
                db.prepare("INSERT INTO installation_operations (operation_id,checkout_id,operation,status,before_ledger,after_ledger,created_at,finished_at) VALUES (?,?,?,'pending',?,?,?,NULL)").run(input.importId, row.checkout_id, 'legacy.recovery', ledger?.manifest_json ?? null, input.manifest ? JSON.stringify(input.manifest) : null, now());
        }), { storeRoot: lock.storeRoot });
        if (!input.recoveryRequired)
            withInstallationOperation(root, 'legacy.identity', () => ensureDeclarativeIdentity(root), { storeRoot: lock.storeRoot, projectId: input.manifest?.projectId });
    }
    finally {
        releaseInstallationLock(lock);
    }
}
function ensureDeclarativeIdentity(root: string): void {
    const id = getInstallationProjectId(root);
    const prior = readDeclarativeProjectId(root);
    if (prior) {
        if (prior !== id)
            fail('ownership-unverified', 'Conflicting project identity.');
        return;
    }
    const relative = '.make-docs/config.yaml';
    const file = assertSafeFilePath(root, relative);
    const doc = parseDocument(existsSync(file) ? readFileSync(file, 'utf8') : '', { uniqueKeys: true });
    if (doc.errors.length || (doc.contents !== null && !doc.toJS()) || (doc.contents !== null && typeof doc.toJS() !== 'object') || Array.isArray(doc.toJS()))
        fail('ownership-unverified', 'Unsupported project config.');
    doc.set('projectId', id);
    const content = doc.toString();
    recordPlannedFileChange(root, relative, { kind: 'file', content }, () => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, content); });
}
function hasInstallationSchema(root: string, override?: string): boolean { const canonical = canonicalInstallationPath(root); const store = validateInstallationStoreRoot(canonical, override ?? active.get(canonical)?.storeRoot ?? held.get(canonical)?.storeRoot ?? resolveStoreRoot()); const c = classifyStoreCheckpoint9State(store); if (c.state === 'absent' || c.state === 'supported-legacy')
    return false; if (c.state !== 'supported-current')
    fail('store-unavailable', `Store is ${c.state}.`); return true; }
function canonicalJson(value: unknown): string { const sort = (v: any): any => Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sort(v[k])])) : v; return JSON.stringify(sort(value)); }
function subsumedByAncestor(root: string, step: Step, last: Map<string, Step>): boolean { for (const candidate of [...last.values()].sort((a, b) => a.relative_path.split(path.sep).length - b.relative_path.split(path.sep).length)) {
    if (candidate.ordinal <= step.ordinal)
        continue;
    const rel = path.relative(path.resolve(root, candidate.relative_path), path.resolve(root, step.relative_path));
    if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel))
        continue;
    const after: FileState = JSON.parse(candidate.after_json);
    if ((after.kind === 'missing' || after.kind === 'symlink') && matches(root, candidate.relative_path, after))
        return true;
} return false; }

/** Store-scoped conversion coordination: never binds a project checkout. */
export function withStoreSchemaMigrationCoordination<T>(storeRoot:string, action:()=>T):T {
  const lockPath=path.join(storeRoot,'installation-bootstrap.lock');
  const token=randomUUID();
  const stat=acquireStorePreparationLease(storeRoot,lockPath,token);
  const guard=platform.captureFileGuard(stat,'file');
  try { waitForStoreAccessToDrain(storeRoot); return action(); }
  finally { const current=lstatSync(lockPath,{throwIfNoEntry:false}); if(current?.isFile()&&platform.matchesFileGuard(current,guard)&&JSON.parse(readFileSync(lockPath,'utf8')).token===token) unlinkSync(lockPath); }
}
