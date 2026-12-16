// All product calls go through installed binaries. SQLite is an independent read-only witness.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parse, stringify } from 'yaml';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const now = () => new Date().toISOString();
function read(f, query) {
    const db = new DatabaseSync(path.join(f.env.MAKE_DOCS_HOME, 'store.db'), { readOnly: true });
    try { return db.prepare(query).all().map(row => ({ ...row })); }
    finally { db.close(); }
}
export async function schemaTen(p, candidate, old210, old211, tarball) {
    const { fixture, setup, flags, rows, native, reports, fileSnapshot, hash } = p;
    const ok = (f, ...args) => p.ok(f, candidate, [...args, '--json']);
    const cli = (f, bin, ...args) => p.cli(f, bin, [...args, '--json']);
    const covered = new Map();
    let allTools, publishedTools;
    async function sdk(f, fn, profile = 'all', bin = candidate, credentials = native(f).env) {
        const client = new Client({ name: 'w36-installed', version: '1' }, { capabilities: {} });
        assert(credentials.MAKE_DOCS_MCP_CONNECTION_KEY);
        await client.connect(new StdioClientTransport({ command: process.execPath, args: [bin, 'mcp', '--profile', profile], cwd: f.project, env: { ...f.env, ...credentials }, stderr: 'pipe' }));
        try {
            const catalog = (await client.listTools()).tools;
            if (profile === 'all' && bin === candidate) allTools = catalog;
            if (profile === 'all' && bin === old211) publishedTools = catalog;
            const tools = catalog.map(t => t.name);
            await fn(async (name, args = {}, denied = false) => {
                assert(tools.includes(name), name);
                const result = await client.callTool({ name, arguments: args });
                const data = result.structuredContent ?? JSON.parse(result.content.find(x => x.type === 'text').text);
                const value = typeof data.result === 'object' && data.result !== null ? data.result : data;
                if (result.isError && !denied) throw Error(name + ' ' + JSON.stringify(value).slice(0, 550));
                if (bin !== old210 && bin !== old211) covered.set(name, (covered.get(name) ?? 0) + 1);
                return name.startsWith('decision_') && value.status === 'recorded' ? value.result : value;
            }, tools, client);
        } finally { await client.close(); }
    }
    { // migration
        const f = fixture('migration'), repoRoot = f.project;
        setup(f, old211);
        const dir = path.join(repoRoot, 'docs/work/2042-06-01-w1-r0-wave');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, '00-index.md'), '# Wave');
        const target = path.join(dir, '01-build.md');
        fs.writeFileSync(target, '---\ncoordinate: "W1 R0 P1"\n---\n# Build');
        const evidence = ['work', 'evidence'];
        const store = f.env.MAKE_DOCS_HOME;
        fs.writeFileSync(path.join(repoRoot, 'user.txt'), 'retained');
        const original = { custom: { value: 11 }, review: { status: 'raw' }, notes: ['one','two'].map(text => ({ at: now(), text })) };
        for (const [kind, payload] of Object.entries(original)) {
            p.ok(f, old211, [...evidence, 'record', target, '--kind', kind, '--payload-json', JSON.stringify(payload), '--json']);
        }
        const typed = path.join(dir, '02-review.md');
        fs.writeFileSync(typed, '---\ncoordinate: "W1 R0 P2"\n---\n# Review');
        p.ok(f, old211, [...evidence, 'record', typed, '--kind', 'review', '--payload-json', '{"status":"passed"}', '--json']);
        const prior = p.ok(f, old211, [...evidence, 'read', typed, '--json']);
        const before = p.ok(f, old211, [...evidence, 'read', target, '--json']);
        const identity = fileSnapshot(repoRoot).filter(v => v.path === 'user.txt');
        const { storeMigration } = ok(f, 'setup', '--yes', '--target', repoRoot, '--project-resources', 'none', '--no-skills', ...flags);
        assert.match(storeMigration.summary, /4 evidence rows converted.*cannot be recovered/);
        assert.equal('sha256:' + hash(fs.readFileSync(storeMigration.backupPath)), storeMigration.backupDigest);
        const after = ok(f, ...evidence, 'read', target);
        assert.deepEqual(after.evidence, before.evidence);
        assert.deepEqual(fileSnapshot(repoRoot).filter(v => v.path === 'user.txt'), identity);
        assert.match(read(f, 'SELECT description FROM store_schema_journal WHERE schema_version=10')[0].description, /2\.2\.0/);
        assert.deepEqual(ok(f, ...evidence, 'read', typed).evidence, prior.evidence);
        const unchanged = rows(store);
        const refusal = cli(f, old211, ...evidence, 'read', target);
        assert.notEqual(refusal.status, 0);
        assert.equal(refusal.value.code, 'store-unsafe');
        assert.match(refusal.value.message, /newer schema.*11.*9/);
        assert.deepEqual(rows(store), unchanged);
        await sdk(f, async call => {
            const base = { repoRoot, target }, write = { ...base, allowWrite: true };
            const check = { ...write, checkpointId: 'fixture', reviewStatus: 'passed', notes: ['three'] };
            const bad = await call('work_evidence_record', { ...write, evidenceKind: 'review', payload: { status: 'raw' } }, true);
            assert.equal(bad.code, 'reserved-evidence-kind');
            const result = await call('work_evidence_checkpoint', check);
            assert.equal(result.status, 'recorded', JSON.stringify(result));
            assert.equal((await call('work_evidence_checkpoint', check)).status, 'already-recorded');
            const history = await call('work_evidence_read', { ...base, history: true });
            assert.equal(history.total, 5);
            assert.equal(history.events.filter(e => e.origin === 'legacy-baseline').length, 3);
            assert.equal(history.events.find(e => e.payload.status === 'raw').schema, 'legacy-untyped');
            const current = Object.fromEntries(ok(f, ...evidence, 'read', target).evidence.map(e => [e.evidenceKind, e.payload]));
            assert.deepEqual(current.review, { status: 'passed' });
            assert.deepEqual(current.notes.slice(0, 2), original.notes);
            assert.equal(current.notes[2].text, 'three');
            const file = path.join(f.dir, 'transfer.json');
            for (const name of ['work_evidence_export', 'work_evidence_import']) {
                const value = await call(name, { repoRoot, file, allowWrite: true });
                assert.equal(value.status, name.endsWith('export') ? 'exported' : 'imported');
                assert.equal(value.events ?? value.addedEvents, name.endsWith('export') ? 6 : 0);
            }
        });
        reports.push({ cases: ['MD4-T7/T8/T12/T16/T25', 'MD7-U23'], migration: storeMigration.summary, olderClient: refusal.value.code });
    }
    { // factory
        const f = fixture('factory'), targetRoot = f.project, store = f.env.MAKE_DOCS_HOME;
        setup(f, candidate);
        const selection = { provider: 'fixture-provider', model: 'fixture-model', effort: 'standard' };
        const final = { ...selection, effort: 'extended' };
        const catalogEntry = { ...selection, efforts: ['standard', 'extended'], source: 'fixture-listing', observedAt: now(), toolVersion: '1' };
        delete catalogEntry.effort;
        const config = path.join(targetRoot, '.make-docs/config.yaml');
        const project = parse(fs.readFileSync(config, 'utf8'));
        const roles = Object.fromEntries(['builder', 'fixer'].map(role => [role, { job: 'Fix one issue', capabilities: ['read-write-files'], returns: 'Result and evidence', context: [], selection }]));
        project.factory = { workflows: { ship: { type: 'fixture-flow', typeVersion: 1, roles, finalEscalation: { enabled: true, selection: final }, humanChannel: 'wait-in-session' } } };
        const types = path.join(targetRoot, 'docs/assets/project/factory/workflows');
        fs.mkdirSync(types, { recursive: true });
        fs.writeFileSync(path.join(types, 'fixture-flow.md'), '# Fixture workflow\n\nType version: 1\n\n## Roles\n\n| Role | Job |\n| --- | --- |\n| builder | Build |\n');
        fs.writeFileSync(config, stringify(project));
        const runId = 'run-1', workflow = 'ship';
        ok(f, 'lifecycle', 'start', '--stage', 'implementation', '--run-id', runId, '--checkpoint', 'fixture', '--repo-root', targetRoot);
        const unit = ok(f, 'work', 'add', 'Fix issue', '--target-root', targetRoot).number;
        const { claimId } = ok(f, 'work', 'claim', unit, '--claimant', 'foreman', '--expected-version', '1', '--task-handle', runId, '--target-root', targetRoot);
        const base = { targetRoot, allowWrite: true };
        const scope = { ...base, requestId: 'scope', name: 'Run choices', target: { kind: 'run', runId }, delegation: ['design'], alsoStop: [], mode: 'decision-log', end: [{ kind: 'run-ended' }], source: { reference: 'owner-message', summary: 'Save answers', time: now() }, ownerLabel: 'Owner' };
        const file = path.join(f.dir, 'pattern.json');
        await sdk(f, async call => {
            const start = await call('decision_scope_start', scope);
            const { scopeId } = start;
            assert(scopeId);
            const answer = { scopeId, expectedVersion: 1, subject: 'One final attempt', basisSource: 'owner-message', pick: 'Run the configured final attempt', optionNotPicked: 'Stop now', reason: 'Owner authorized one attempt', work: { runId }, actor: { kind: 'owner', label: 'Owner' }, stopSet: { mandatory: [], levelOne: [] } };
            const decision = { ...base, ...answer, subject: 'Pick design', requestId: 'choice', basis: 'scope-delegation', category: 'design', actor: { kind: 'agent', label: 'builder' }, kind: 'agent-decision' };
            delete decision.basisSource;
            const entry = await call('decision_log_add', decision);
            assert.equal(entry.number, 2);
            const outside = await call('decision_log_add', { ...decision, requestId: 'outside', category: 'implementation' }, true);
            assert.equal(outside.code, 'not-delegated');
            const overrule = await call('decision_overrule', { ...base, ...answer, subject: 'Replace choice', requestId: 'overrule', basis: 'owner', supersedes: entry.entryId, overruleEffect: 'future-only' });
            assert.equal(overrule.number, 3);
            const toolId = 'tool-a', capabilityId = 'read-write-files';
            const tool = { toolId, expectedVersion: null, kind: 'agent-harness', label: 'Fixture tool', state: 'available', reportedVersion: '1', selectionCatalog: [catalogEntry], capabilities: [capabilityId], proofs: [{ capabilityId, method: 'Fixture write/read', toolVersion: '1', provedAt: now(), result: 'proved', notCovered: [] }] };
            assert.equal((await call('factory_tools_save', { allowWrite: true, tools: [tool] })).result, 'saved');
            const binding = { roles: { builder: toolId, fixer: toolId }, worktreeMethod: 'none', channelRef: null, wakeMethod: 'person', wakeRef: null, knownLosses: [] };
            for (const invalid of [{ model: 'missing' }, { effort: 'missing' }]) {
                project.factory.workflows.ship.roles.builder.selection = { ...selection, ...invalid };
                fs.writeFileSync(config, stringify(project));
                const refusal = await call('factory_workflow_save', { ...base, workflow, binding }, true);
                assert.equal(refusal.refusal, invalid.model ? 'model-not-in-catalog' : 'effort-not-supported');
                assert.match(JSON.stringify(refusal), /fixture-model|extended/);
            }
            roles.builder.selection = selection;
            fs.writeFileSync(config, stringify(project));
            const saved = await call('factory_workflow_save', { ...base, workflow, binding });
            assert.equal(saved.result, 'saved', JSON.stringify(saved));
            const proof = await call('factory_proof_save', { ...base, workflow, outcome: 'passed', testTask: 'Write/read fixture', planDigest: saved.revision.planDigest, path: ['worker', 'review'], manualSteps: [] });
            assert.equal(proof.result, 'saved');
            const grant = await call('factory_workflow_save', { ...base, workflow, requestId: 'grant', ownerAnswer: answer, grants: { add: [{ action: 'final-escalation', scope: 'once', grantedBy: 'Owner', permittedSelection: final }] } });
            assert.equal(grant.result, 'saved', JSON.stringify(grant));
            const log = await call('decision_log_list', { targetRoot, scopeId });
            assert.equal(log.entries.length, 4);
            const direct = ok(f, 'decision', 'log', 'list', scopeId, '--target-root', targetRoot, '--request-json', '{}');
            assert.deepEqual(direct.entries, log.entries);
            const state = { ...base, scopeId, expectedVersion: 1, actor: 'owner', reason: 'Change mode' };
            const change = await call('decision_scope_change', { ...state, requestId: 'change', mode: 'check-in' });
            assert.equal(change.version, 2);
            const stale = await call('decision_scope_end', { ...state, requestId: 'stale' }, true);
            assert.equal(stale.code, 'scope-changed');
            assert.equal((await call('decision_scope_end', { ...state, expectedVersion: 2, requestId: 'end' })).version, 3);
            const second = await call('decision_scope_start', { ...scope, requestId: 'second' });
            await call('decision_scope_show', { targetRoot, scopeId: second.scopeId });
            await call('decision_scope_revoke', { ...state, scopeId: second.scopeId, requestId: 'revoke' });
            const pattern = await call('factory_pattern_save', { ...base, fromWorkflow: workflow, name: 'Portable' });
            assert.equal(pattern.result, 'ok');
            const select = { targetRoot, selector: pattern.value.patternId, revision: pattern.value.revision };
            await call('factory_pattern_list', { targetRoot });
            await call('factory_pattern_show', select);
            await call('factory_pattern_export', { ...select, out: file, allowWrite: true });
            const review = await call('work_evidence_checkpoint', { target: unit, repoRoot: targetRoot, allowWrite: true, checkpointId: 'review', reviewStatus: 'defects-found', findings: [{ findingId: 'F1', severity: 'high', summary: 'First issue' }] });
            assert.equal(review.status, 'recorded');
            await call('factory_workflow_show', { targetRoot, workflow });
            await call('factory_tools_list');
        });
        const plan = read(f, 'SELECT * FROM factory_workflow_plans ORDER BY revision DESC LIMIT 1')[0];
        const sorted = (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v;
        const bindingDigest = hash(JSON.stringify(JSON.parse(plan.plan_json).binding, sorted));
        const snapshot = { planRevision: plan.revision, planDigest: plan.plan_digest, bindingDigest, selection, available: true, catalogEntry };
        let id = 0;
        for (const round of [1, 2, 3]) {
            await sdk(f, async call => {
                const role = round === 1 ? 'builder' : 'fixer';
                let result = await call('factory_assignment_start', { ...base, workflow, unit, role, runId, claimId, requestId: 'start-' + round, snapshot, ...(round === 3 ? { partLabel: 'resumed' } : {}) });
                assert.equal(result.result, 'started', JSON.stringify(result));
                const save = async fields => {
                    result = await call('factory_assignment_save', { ...base, assignmentId: result.assignment.assignmentId, expectedVersion: result.assignment.version, claimId, requestId: 'save-' + ++id, ...fields });
                    assert.equal(result.result, 'updated', JSON.stringify(result));
                };
                await save({ launchState: 'launching' });
                await save({ status: 'running', reason: 'tool-started', taskHandle: 'handle-' + round });
                await save({ status: 'returned', reason: 'result-returned' });
                await save({ status: 'needs-correction', reason: 'defects-found', findings: ['F1'] });
                await save({ status: 'cancelled', reason: 'stopped-by-foreman' });
                assert.deepEqual(read(f, 'SELECT root_finding_id, rounds_used FROM factory_correction_subjects'), [{ root_finding_id: 'F1', rounds_used: round }]);
                await call('factory_assignment_list', { targetRoot, all: true });
            });
        }
        assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /tool-a|final-escalation|provedAt|permissions|readiness|grants/i);
        const other = fixture('import');
        const bin = p.install('second', tarball);
        setup(other, bin);
        await sdk(other, async call => {
            const imported = await call('factory_pattern_import', { targetRoot: other.project, file, allowWrite: true });
            assert.equal(imported.value.result, 'imported');
            assert.match(imported.lines.join(' '), /factory workflow save.*prove destination tools.*save local grants/);
            const removal = await call('factory_pattern_remove', { targetRoot: other.project, selector: imported.value.patternId, revision: imported.value.revision, allowWrite: true }, true);
            assert.equal(removal.value.result, 'review');
        }, 'all', bin);
        const win = process.platform === 'win32';
        const acl = (...args) => {
            const r = spawnSync('icacls.exe', [store, ...args], { encoding: 'utf8' });
            assert.equal(r.status, 0, r.stderr);
        };
        if (win) acl('/deny', process.env.USERNAME + ':(WD,AD)');
        else fs.chmodSync(store, 0o500);
        try {
            const refused = cli(f, candidate, 'factory', 'tools', 'list');
            assert.equal(refused.value.details.cause, 'write-permission-denied');
            assert(refused.value.nextAction);
        } finally {
            if (win) acl('/remove:d', process.env.USERNAME);
            else fs.chmodSync(store, 0o700);
        }
        reports.push({ cases: ['MD3-D5/P2/R1/C1/D1', 'MD5-A12'], installations: 2, rounds: [1, 2, 3], stale: 'scope-changed', denied: 'write-permission-denied' });
    }
    { // release
        const f = fixture('holder'), targetRoot = f.project, store = f.env.MAKE_DOCS_HOME;
        setup(f, old211);
        // Only a verified move saves the ownership proof needed for later reclaim.
        for (const destination of [path.join(f.dir, 'intermediate'), targetRoot]) {
            fs.renameSync(f.project, destination);
            f.project = destination;
            const [source] = p.ok(f, old211, ['project', 'move', 'preview', '--target-root', destination, '--json']).candidates;
            p.ok(f, old211, ['project', 'move', 'apply', '--source-checkout', source.checkoutId, '--source-root', source.sourceRoot, '--review', source.reviewDigest, '--target-root', destination, '--json']);
        }
        const credentials = native(f).env;
        const [holder] = read(f, 'SELECT checkout_id, project_id FROM installation_checkouts');
        const b = fixture('occupant');
        b.project = path.join(b.dir, 'occupant-project');
        fs.mkdirSync(b.project);
        setup(b, candidate);
        const git = (args, cwd = b.project) => {
            const result = spawnSync('git', args, { cwd, env: b.env, encoding: 'utf8', timeout: 30000 });
            assert.equal(result.status, 0, result.stderr);
        };
        const remote = path.join(f.dir, 'remote.git');
        git(['init', '-q']);
        git(['add', '-A']);
        git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture']);
        git(['init', '--bare', '-q', remote], f.dir);
        git(['remote', 'add', 'origin', remote]);
        git(['push', '-q', 'origin', 'HEAD:main']);
        const moved = path.join(f.dir, 'moved holder Ω');
        fs.renameSync(targetRoot, moved);
        git(['clone', '-q', '--branch', 'main', remote, targetRoot], f.dir);
        const files = () => [targetRoot, moved, path.join(f.home, '.codex')].map(fileSnapshot);
        const original = files(), unchanged = rows(store);
        const status = ['project', 'state', 'status', '--target-root', targetRoot];
        const setupArgs = ['setup', '--target', targetRoot, '--no-skills', '--no-git-hooks', '--project-resources', 'none', ...flags];
        const claim = ok(f, ...status).pathClaim;
        assert.equal(claim.release.blocker, 'store-conversion-needed');
        for (const extra of [['--yes', '--dry-run'], []]) {
            cli(f, candidate, ...setupArgs, ...extra);
            assert.deepEqual(rows(store), unchanged);
            assert.deepEqual(files(), original);
        }
        const converted = cli(f, candidate, ...setupArgs, '--yes');
        assert.notEqual(converted.status, 0);
        assert.match(JSON.stringify(converted), /project release preview/);
        assert.deepEqual(files(), original);
        assert.deepEqual(read(f, 'SELECT checkout_id, project_id FROM installation_checkouts'), [holder]);
        const receipts = () => read(f, 'SELECT count(*) AS count FROM store_request_receipts')[0].count;
        const countBefore = receipts();
        const retained = rows(store), preview = ['project', 'release', 'preview', '--target-root'];
        const review = ok(f, ...preview, targetRoot);
        assert(review.reclaim.prerequisitesSaved);
        assert.equal(review.status, 'ready');
        const checkoutId = review.claim.checkoutId, reviewDigest = review.reviewDigest;
        assert.equal(checkoutId, holder.checkout_id);
        const win = process.platform === 'win32';
        // K23 requires the same checkout selection. R-CHECKOUT-7/17 also bind
        // each review to its canonical target. Native realpath keeps the UNC
        // share namespace even when Windows identifies the same drive folder.
        function checkAliasReview(alias, target, digest, driveDigest) {
            assert.match(digest, /^[0-9a-f]{64}$/);
            if (win && alias.startsWith('\\\\')) {
                assert.equal(target.toLowerCase(), alias.toLowerCase());
                assert.notEqual(digest, driveDigest);
            } else {
                assert.equal(digest, driveDigest);
            }
        }
        function aliases(folder, verify) {
            const link = folder + '-alias';
            fs.symlinkSync(folder, link, win ? 'junction' : 'dir');
            verify(link);
            const upper = path.join(f.dir, path.basename(folder).toUpperCase());
            if (process.platform === 'linux') {
                assert(!fs.existsSync(upper));
                fs.mkdirSync(upper);
                fs.cpSync(path.join(folder, '.make-docs'), path.join(upper, '.make-docs'), { recursive: true });
                verify(upper, true);
            } else verify(upper);
            if (win) {
                const share = 'mdw36_p15_' + process.pid;
                const opened = spawnSync('net.exe', ['share', share + '=' + f.dir, '/grant:Everyone,FULL'], { encoding: 'utf8' });
                assert.equal(opened.status, 0, opened.stderr);
                try { verify('\\\\localhost\\' + share + '\\' + path.basename(folder)); }
                finally {
                    const close = spawnSync('net.exe', ['share', share, '/delete', '/y'], { encoding: 'utf8' });
                    assert.equal(close.status, 0, close.stderr);
                }
            }
        }
        aliases(targetRoot, (alias, distinct) => {
            const aliasReview = ok(f, ...preview, alias);
            if (distinct) return assert.notEqual(aliasReview.status, 'ready');
            assert.equal(aliasReview.status, 'ready');
            assert.deepEqual(aliasReview.claim, review.claim);
            assert.deepEqual(aliasReview.occupant, review.occupant);
            assert.deepEqual(aliasReview.reclaim, review.reclaim);
            checkAliasReview(alias, aliasReview.targetRoot, aliasReview.reviewDigest, reviewDigest);
        });
        const params = { targetRoot, checkoutId, reviewDigest, allowWrite: true };
        for (const profile of ['setup', 'all', 'core', 'backlog']) {
            await sdk(f, async (call, tools, client) => {
                const listed = tools.filter(t => t.startsWith('project_release_')).sort();
                if (['core', 'backlog'].includes(profile)) {
                    assert.deepEqual(listed, []);
                    for (const [name, args] of [['project_release_apply', params], ['project_release_preview', { targetRoot }]]) {
                        const refusal = await client.callTool({ name, arguments: args });
                        assert.equal(refusal.isError, true);
                    }
                } else {
                    assert.deepEqual(listed, ['project_release_apply', 'project_release_preview']);
                    const result = await call('project_release_preview', { targetRoot });
                    assert.equal(result.reviewDigest, reviewDigest);
                    assert.equal(result.callerAdmitted, false);
                    const denial = await call('project_release_apply', params, true);
                    assert.equal(denial.code, 'store-denied');
                    assert(denial.message.includes(holder.project_id) || denial.message.includes(review.pathClaim.holder.projectName));
                    assert.match(denial.message, /terminal/);
                }
            }, profile);
            assert.deepEqual(rows(store), retained);
        }
        const apply = ['project', 'release', 'apply', '--checkout', checkoutId, '--review', reviewDigest, '--target-root', targetRoot];
        const released = ok(f, ...apply);
        assert.equal(released.release.status, 'completed');
        assert.equal(released.followUp.preview.status, 'portable-unregistered');
        assert.match(released.nextAction, /setup --adopt/);
        const same = list => list.filter(r => !['installation_checkouts','installation_checkout_releases','store_request_receipts'].includes(r.table));
        const snapshot = rows(store);
        assert.deepEqual(same(snapshot), same(retained));
        assert.deepEqual(read(f, 'SELECT claim_generation, claim_state, root_path, root_path_key FROM installation_checkouts'), [{ claim_generation: 1, claim_state: 'released', root_path: null, root_path_key: null }]);
        assert.equal(read(f, 'SELECT * FROM installation_checkout_releases').length, 1);
        assert.equal(ok(f, ...apply).release.status, 'already-recorded');
        assert.equal(receipts(), countBefore + 1);
        assert.deepEqual(files(), original);
        const guarded = ['project', 'surface', 'ensure', 'assets', '--target-root', targetRoot];
        for (const bin of [old210, old211]) {
            for (const command of [status, [...setupArgs.filter(a => a !== '--no-git-hooks'), '--yes'], guarded, ['project','list'], ['setup','store','check'], ['setup','store','clean','--yes']]) {
                const r = cli(f, bin, ...command);
                if (command === status) assert.equal(r.value.storeAvailable, false);
                else assert.notEqual(r.status, 0);
                assert.match(JSON.stringify(r), /schema|newer/i);
                assert.deepEqual(rows(store), snapshot);
                assert.deepEqual(files(), original);
            }
            await sdk(f, async call => {
                const denied = await call('project_state_status', { targetRoot }, true);
                assert.equal(denied.storeAvailable, false);
            }, 'all', bin, credentials);
            assert.deepEqual(rows(store), snapshot);
            assert.deepEqual(files(), original);
        }
        ok(f, ...setupArgs, '--adopt', '--yes');
        ok(f, ...guarded);
        ok(f, ...guarded);
        assert.deepEqual(fileSnapshot(moved), original[1]);
        const sourceCheckoutId = checkoutId;
        const bindings = read(f, 'SELECT checkout_id, project_id, claim_state FROM installation_checkouts');
        assert.equal(bindings.length, 2);
        assert(bindings.some(b => b.project_id !== holder.project_id && b.claim_state === 'bound'));
        assert(bindings.some(b => b.project_id === holder.project_id && b.claim_state === 'released'));
        await sdk(f, async call => {
            const move = await call('project_move_preview', { targetRoot: moved, sourceCheckoutId });
            aliases(moved, (alias, distinct) => {
                const preview = ok(f, 'project', 'move', 'preview', '--source-checkout', checkoutId, '--target-root', alias);
                assert.equal(preview.candidates[0].checkoutId, sourceCheckoutId);
                assert.equal(preview.candidates[0].source.releaseId, released.release.releaseId);
                const candidate = preview.candidates[0];
                if (distinct) return assert.notEqual(candidate.reviewDigest, move.candidates[0].reviewDigest);
                assert.equal(preview.status, 'ready');
                assert.equal(preview.projectId, move.projectId);
                assert.deepEqual(candidate.source, move.candidates[0].source);
                assert.equal(candidate.sourceRoot, null);
                assert.equal(candidate.available, true);
                checkAliasReview(alias, candidate.targetRoot, candidate.reviewDigest, move.candidates[0].reviewDigest);
            });
            assert.equal(move.status, 'ready');
            assert.equal(move.candidates[0].sourceRoot, null);
            const result = await call('project_move_apply', { targetRoot: moved, sourceCheckoutId, source: { kind: 'released', releaseId: released.release.releaseId }, reviewDigest: move.candidates[0].reviewDigest, allowWrite: true });
            assert.equal(result.sourceState, 'released');
            assert.equal(result.status, 'completed');
            assert.equal(result.projectFilesChanged, false);
            assert.deepEqual(fileSnapshot(moved), original[1]);
        });
        reports.push({ cases: ['W36-I14', 'MD10-K14/K16/K17/K23/K25'], aliases: win ? ['drive', 'junction', 'UNC', 'case-insensitive', 'recreated'] : ['symlink', 'recreated', process.platform === 'linux' ? 'case-sensitive' : 'case-insensitive'], oldClients: ['2.1.0', '2.1.1'], profiles: ['setup', 'all', 'core', 'backlog'] });
    }
    // The input contract only: a schema's own `description` is text for people. A field named `description` is an object and stays.
    const contract = tool => JSON.stringify(tool?.inputSchema, (key, value) => key === 'description' && typeof value === 'string' ? undefined : value);
    const changed = allTools.filter(t => !['setup_plan', 'setup_status'].includes(t.name) &&
        contract(t) !== contract(publishedTools.find(v => v.name === t.name))).map(t => t.name);
    for (const name of [...changed, 'project_move_preview']) assert(covered.has(name), name);
    reports.push({ changed, authenticatedCalls: Object.fromEntries(covered) });
}
