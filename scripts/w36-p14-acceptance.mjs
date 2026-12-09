import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, renameSync, symlinkSync, readdirSync, existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { parse as yaml, stringify as yamlStringify } from 'yaml';
import { createAcceptanceProof } from './lib/w36-acceptance.mjs';
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, i) => [process.argv[2 + i * 2].slice(2), process.argv[3 + i * 2]]));
for (const key of ['candidate-cli', 'baseline210', 'baseline211', 'tarball', 'output'])
    assert(options[key], key);
const p = createAcceptanceProof(), candidate = path.resolve(options['candidate-cli']), results = [];
const none = ['--codex-method', 'none', '--claude-code-method', 'none', '--github-copilot-method', 'none'];
const args = f => ['--target', f.project, '--project-resources', 'none', '--no-skills', ...none];
function snapshot(f) { return { project: p.fileSnapshot(f.project), host: p.fileSnapshot(f.home).filter(x => !x.path.startsWith('.make-docs/')), rows: existsSync(path.join(f.env.MAKE_DOCS_HOME, "store.db")) ? p.rows(f.env.MAKE_DOCS_HOME) : [] }; }
function ledger(f) { if (!existsSync(path.join(f.env.MAKE_DOCS_HOME, 'store.db')))
    return []; const db = new DatabaseSync(path.join(f.env.MAKE_DOCS_HOME, 'store.db'), { readOnly: true }); try {
    return db.prepare('SELECT manifest_json FROM installation_ledgers').all().map(x => JSON.parse(x.manifest_json));
}
finally {
    db.close();
} }
const enabled = name => !options.sections || options.sections.split(',').includes(name);
let failure;
try {
    // U43 finite budget: both published versions; only supported setup/adopt/
    // reconfigure writers. No SQL/ledger mutations manufacture a historical state.
    if (enabled('probe'))
        for (const version of ['210', '211'])
            for (const route of ['setup', 'repeat', 'reconfigure-keep', 'adopt-clean', 'adopt-keep']) {
                const f = p.fixture('probe-' + version + '-' + route), baseline = path.resolve(options['baseline' + version]);
                try {
                    const initial = p.ok(f, baseline, ['setup', '--yes', ...args(f)]);
                    if (route.includes('keep')) {
                        const file = path.join(f.project, 'AGENTS.md');
                        writeFileSync(file, readFileSync(file, 'utf8').replace('# Agent Instructions', '# User edited instructions'));
                    }
                    let routeResult = initial;
                    if (route.startsWith('adopt')) {
                        const clone = path.join(f.dir, 'clone');
                        cpSync(f.project, clone, { recursive: true });
                        f.project = clone;
                        f.home = path.join(f.dir, 'adopt-home');
                        f.env = p.environment(f.home);
                        const anchor = path.join(f.dir, 'registration-anchor');
                        mkdirSync(anchor);
                        p.ok({ ...f, project: anchor }, baseline, ['setup', '--yes', ...args({ ...f, project: anchor })]);
                        routeResult = p.cli(f, baseline, ['setup', '--adopt', '--yes', '--conflicts', 'keep', ...args(f)]);
                    }
                    else if (route !== 'setup')
                        routeResult = p.cli(f, baseline, ['setup', ...(route === 'repeat' ? [] : ['reconfigure']), '--yes', '--conflicts', 'keep', ...args(f)]);
                    const before = snapshot(f), status = p.ok(f, candidate, ['project', 'state', 'status', '--target-root', f.project, '--json']);
                    assert.deepEqual(snapshot(f), before);
                    const ownership = Object.values(ledger(f).find(x => x.projectId === yaml(readFileSync(path.join(f.project, '.make-docs/config.yaml'), 'utf8')).projectId)?.routerOwnership?.routers ?? {}).map(x => ({ path: x.relativePath, ownershipClass: x.ownershipClass, provenanceState: x.provenanceState, lifecycleDisposition: x.lifecycleDisposition, adoptionReceipt: !!x.adoptionReceipt }));
                    results.push({ case: 'MD7-U43', version: '2.1.' + (version === '210' ? '0' : '1'), route, routeResult, ownership, status });
                }
                finally {
                    rmSync(f.dir, { recursive: true, force: true });
                }
            }
    // Check U28/U29/U31 on the real project-owned state produced by adopt-keep.
    if (enabled('adoption'))
        for (const method of (options.methods ? options.methods.split(',') : ['headless', 'interactive', 'partial-machine'])) {
            const f = p.fixture('adoption-' + method), baseline = path.resolve(options.baseline210);
            try {
                p.ok(f, baseline, ['setup', '--yes', ...args(f)]);
                const file = path.join(f.project, 'AGENTS.md');
                writeFileSync(file, 'User prefix stays.\n' + readFileSync(file, 'utf8').replace('# Agent Instructions', '# Older kept instructions'));
                const clone = path.join(f.dir, 'clone');
                cpSync(f.project, clone, { recursive: true });
                f.project = clone;
                f.home = path.join(f.dir, 'adopt-home');
                f.env = p.environment(f.home);
                const anchor = path.join(f.dir, 'anchor');
                mkdirSync(anchor);
                p.ok({ ...f, project: anchor }, baseline, ['setup', '--yes', ...args({ ...f, project: anchor })]);
                p.ok(f, baseline, ['setup', '--adopt', '--yes', '--conflicts', 'keep', ...args(f)]);
                let ownershipTransport;
                if (method === 'headless') {
                    const connected = p.ok(f, candidate, ['setup', 'system', '--yes', '--target', f.project, '--generic-mcp-client', 'p14', ...none]);
                    const configuration = connected.genericMcp?.configuration ?? connected.machine?.genericMcp?.configuration;
                    assert(configuration);
                    const credentials = configuration.mcpServers['make-docs'].env;
                    const configPath = path.join(f.project, '.make-docs/config.yaml'), config = yaml(readFileSync(configPath, 'utf8'));
                    config.harnessIntegrations ??= [];
                    config.harnessIntegrations.push({ harness: 'generic-mcp-p14', mode: 'narrow', method: 'mcp', accessCeiling: { store: 'write', project: 'write', hostConfig: 'none' } });
                    writeFileSync(configPath, yamlStringify(config));
                    const frozen = snapshot(f);
                    ownershipTransport = await p.transport(f, candidate, call => call('setup_plan', { targetDir: f.project, methods: { codex: 'none', 'claude-code': 'none', 'github-copilot': 'none' } }), f.project, credentials);
                    assert(ownershipTransport.ownershipItems.some(x => x.path === 'AGENTS.md' && Array.isArray(x.missingProof) && Array.isArray(x.argv)));
                    assert.deepEqual(snapshot(f), frozen);
                }
                const before = snapshot(f), guard = p.cli(f, candidate, ['project', 'surface', 'ensure', 'assets', '--target-root', f.project, '--json']);
                assert.deepEqual(snapshot(f), before);
                const preview = p.ok(f, candidate, ['setup', 'reconfigure', '--dry-run', ...args(f)]);
                assert.deepEqual(snapshot(f), before);
                assert(preview.ownershipItems.some(x => x.path === 'AGENTS.md' && x.classification === 'project-owned'));
                const review = { method, guard, preview, before, ownershipTransport };
                if (method === 'partial-machine') {
                    writeFileSync(path.join(f.home, '.claude.json'), '{ malformed fixture');
                    const machineFlags = ['--codex-method', 'mcp', '--claude-code-method', 'mcp', '--github-copilot-method', 'none'];
                    const partial = p.cli(f, candidate, ['setup', 'system', '--yes', '--target', f.project, ...machineFlags]);
                    assert.equal(partial.value.status, 'partial');
                    const partialReview = p.cli(f, candidate, ['setup', 'reconfigure', '--dry-run', '--target', f.project, '--project-resources', 'none', '--no-skills', ...machineFlags]);
                    assert(partialReview.value.ownershipItems.some(x => x.path === 'AGENTS.md'));
                    review.partial = { machine: partial, review: partialReview };
                    rmSync(path.join(f.home, '.claude.json'));
                    p.ok(f, candidate, ['setup', 'system', '--yes', '--target', f.project, ...none]);
                }
                if (method === 'interactive') {
                    const driver = fileURLToPath(new URL('./lib/w36-pty.py', import.meta.url));
                    const run = spawnSync('python3', [driver, process.execPath, candidate, 'setup', 'reconfigure', ...args(f)], { cwd: f.project, env: f.env, encoding: 'utf8', timeout: 70000 });
                    review.interactive = { status: run.status, output: run.stdout, stderr: run.stderr };
                    assert.equal(run.status, 0, run.stderr + run.stdout);
                    assert.match(run.stdout, /Reconfigured make-docs/);
                }
                else {
                    const dry = p.ok(f, candidate, ['setup', 'reconfigure', '--yes', '--conflict-resolution', 'AGENTS.md=overwrite', '--dry-run', ...args(f)]);
                    review.adoptionDryRun = dry;
                    review.adopted = p.ok(f, candidate, ['setup', 'reconfigure', '--yes', '--conflict-resolution', 'AGENTS.md=overwrite', ...args(f)]);
                }
                assert.match(readFileSync(path.join(f.project, 'AGENTS.md'), 'utf8'), /User prefix stays/);
                const after = snapshot(f), again = p.ok(f, candidate, ['setup', 'reconfigure', '--yes', '--dry-run', ...args(f)]);
                assert(again.project.actions.every(x => x.action === 'noop'));
                assert.deepEqual(snapshot(f), after);
                p.ok(f, candidate, ['project', 'surface', 'ensure', 'assets', '--target-root', f.project, '--json']);
                const stable = snapshot(f);
                p.ok(f, candidate, ['project', 'surface', 'ensure', 'assets', '--target-root', f.project, '--json']);
                assert.deepEqual(snapshot(f), stable);
                results.push({ case: 'MD7-U28/U29/U31', ...review, after, repeatUnchanged: true });
            }
            finally {
                rmSync(f.dir, { recursive: true, force: true });
            }
        }
    // U36(a): explicit none versus preserved four-type evidence.
    if (enabled('resources')) {
        const f = p.fixture('resources-explicit-none');
        try {
            const baseline = path.resolve(options.baseline210), initial = args(f);
            initial[initial.indexOf('--project-resources') + 1] = 'all';
            p.ok(f, baseline, ['setup', '--yes', ...initial]);
            const configPath = path.join(f.project, '.make-docs/config.yaml'), config = yaml(readFileSync(configPath, 'utf8'));
            delete config.resourceProjection;
            writeFileSync(configPath, yamlStringify(config));
            const configBefore = readFileSync(configPath, 'utf8'), before = snapshot(f), dry = p.ok(f, candidate, ['setup', 'reconfigure', '--yes', '--dry-run', ...args(f)]);
            assert.deepEqual(snapshot(f), before);
            const applied = p.ok(f, candidate, ['setup', 'reconfigure', '--yes', ...args(f)]);
            assert.equal(readFileSync(configPath, 'utf8'), configBefore);
            const own = ledger(f).find(x => x.projectId === config.projectId);
            assert.equal(Object.keys(own.resourceProjection.resources).length, 0);
            const after = snapshot(f), removed = before.project.filter(x => !after.project.some(y => y.path === x.path));
            assert(removed.length > 0);
            results.push({ case: 'MD7-U36 explicit none', dry, applied, before, after, removed });
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
    // U7/U18: genuine user edit whose block happens to equal the running body.
    if (enabled('edited-current')) {
        const f = p.fixture('edited-current');
        const reference = p.fixture('current-reference');
        try {
            p.ok(f, path.resolve(options.baseline210), ['setup', '--yes', ...args(f)]);
            p.ok(reference, candidate, ['setup', '--yes', ...args(reference)]);
            const file = path.join(f.project, 'AGENTS.md'), current = readFileSync(path.join(reference.project, 'AGENTS.md'), 'utf8'), body = /<!-- make-docs:begin -->[\s\S]*?<!-- make-docs:end -->/.exec(current)[0];
            writeFileSync(file, 'User prefix stays.\n' + readFileSync(file, 'utf8').replace(/<!-- make-docs:begin -->[\s\S]*?<!-- make-docs:end -->/, body));
            const before = snapshot(f), refused = p.cli(f, candidate, ['project', 'surface', 'ensure', 'assets', '--target-root', f.project, '--json']);
            assert.equal(refused.value.code, 'managed-asset-conflict');
            assert.deepEqual(snapshot(f), before);
            const preview = p.cli(f, candidate, ['setup', 'reconfigure', '--dry-run', '--yes', ...args(f)]);
            assert.deepEqual(snapshot(f), before);
            const keep = p.ok(f, candidate, ['setup', 'reconfigure', '--yes', '--conflict-resolution', 'AGENTS.md=keep', ...args(f)]);
            assert(readFileSync(file, 'utf8').includes(body));
            assert.match(readFileSync(file, 'utf8'), /User prefix stays/);
            const after = snapshot(f), again = p.cli(f, candidate, ['project', 'surface', 'ensure', 'assets', '--target-root', f.project, '--json']);
            assert.equal(again.value.code, 'managed-asset-conflict');
            assert.deepEqual(snapshot(f), after);
            results.push({ case: 'MD7-U7/U18 edited to current body', refused, preview, keep, before, after });
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
            rmSync(reference.dir, { recursive: true, force: true });
        }
    }
    // W36-I9, installed published boundary: prepare before the actual repair.
    if (enabled('layout')) {
        const f = p.fixture('layout-recovery');
        try {
            p.ok(f, path.resolve(options.baseline210), ['setup', '--yes', ...args(f)]);
            mkdirSync(path.join(f.project, 'docs/artifacts'), { recursive: true });
            writeFileSync(path.join(f.project, 'docs/artifacts/note.md'), 'User note.\n');
            const router = path.join(f.project, 'AGENTS.md');
            writeFileSync(router, readFileSync(router, 'utf8') + '\n[Note](docs/artifacts/note.md)\n');
            const preview = p.ok(f, candidate, ['project', 'layout', 'preview', '--target-root', f.project, '--json']);
            const prepared = p.ok(f, candidate, ['project', 'layout', 'prepare', '--target-root', f.project, '--review', preview.reviewDigest, '--mode', 'cli', '--json']);
            const initial = p.cli(f, candidate, ['project', 'layout', 'apply', prepared.operationId, '--target-root', f.project, '--json']);
            assert.equal(initial.value.code, 'upgrade-required');
            const recovery = p.cli(f, candidate, initial.value.recovery.argv.slice(1));
            results.push({ case: 'W36-I9', preview, prepared, initial, recovery });
            assert.equal(recovery.value.status, 'complete', 'Printed recovery must complete with the prior layout still prepared');
            const stale = p.cli(f, candidate, ['project', 'layout', 'apply', prepared.operationId, '--target-root', f.project, '--json']);
            assert.notEqual(stale.status, 0);
            assert.match(JSON.stringify(stale), /changed|differs|snapshot/i);
            const fresh = p.ok(f, candidate, ['project', 'layout', 'preview', '--target-root', f.project, '--json']), next = p.ok(f, candidate, ['project', 'layout', 'prepare', '--target-root', f.project, '--review', fresh.reviewDigest, '--mode', 'cli', '--json']);
            const applied = p.ok(f, candidate, ['project', 'layout', 'apply', next.operationId, '--target-root', f.project, '--json']);
            results.push({ case: 'W36-I9 final', stale, fresh, next, applied });
            assert.equal(readFileSync(path.join(f.project, 'docs/assets/project/note.md'), 'utf8'), 'User note.\n');
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
    // U42: two real installed project identities, then a child with backups only.
    if (enabled('nested')) {
        const f = p.fixture('nested');
        try {
            p.setup(f, candidate);
            const credentials = p.native(f).env;
            const parent = f.project, child = path.join(parent, 'child');
            mkdirSync(child);
            f.project = child;
            p.setup(f, candidate);
            const beforeChild = p.ok(f, candidate, ['project', 'state', 'status', '--target-root', child, '--json']);
            rmSync(path.join(child, '.make-docs'), { recursive: true, force: true });
            mkdirSync(path.join(child, '.make-docs/backup'), { recursive: true });
            writeFileSync(path.join(child, '.make-docs/backup/fixture.txt'), 'Backup only.\n');
            const before = snapshot(f), cli = p.ok(f, candidate, ['project', 'state', 'status', '--target-root', child, '--json']);
            const transported = await p.transport(f, candidate, async (call) => ({ status: await call('project_state_status', { targetRoot: child }), compatibility: await call('setup_compatibility_check', { targetDir: child }) }), child, credentials);
            results.push({ case: 'MD7-U42', childId: beforeChild.projectId, cli, transported });
            assert.deepEqual(snapshot(f), before);
            assert.equal(transported.status.projectId, beforeChild.projectId, 'U42 authenticated status must identify the child');
            assert.equal(transported.status.missingLocalInstallationFiles, true);
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
}
catch (error) {
    failure = { name: error.name, message: error.message };
    throw error;
}
finally {
    const scrub = (key, value) => key === 'MAKE_DOCS_MCP_CONNECTION_KEY' ? '<redacted>' : typeof value === 'string' ? value.replace(/\/var\/folders\/[^\r\n]*\r?\n[│\s]+[^\r\n]*?\/T\/make-docs-[^/\s]+/g, '<fixture>').replaceAll(realpathSync(p.root), '<fixture>').replaceAll(p.root, '<fixture>').replaceAll(path.dirname(candidate), '<candidate-dist>').replaceAll(process.cwd(), '<worktree>').replaceAll(os.homedir(), '<host-home>') : value;
    writeFileSync(path.resolve(options.output), JSON.stringify({ candidateSha256: p.hash(readFileSync(options.tarball)), status: failure ? 'failed' : 'passed', failure, results }, scrub, 2) + '\n');
    rmSync(p.root, { recursive: true, force: true });
}
