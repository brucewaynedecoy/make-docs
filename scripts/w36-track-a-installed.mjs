import { proofPathContains } from './lib/canonical-proof-paths.mjs';
// W36 P14: only packed executables run product operations. The checkout supplies
// proof dependencies, never source implementations. All mutable state is temporary.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync, existsSync, realpathSync, symlinkSync, renameSync, cpSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createAcceptanceProof } from './lib/w36-acceptance.mjs';
import { schemaTen } from './w36-p15-acceptance.mjs';
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, i) => [process.argv[2 + i * 2].slice(2), process.argv[3 + i * 2]]));
const { phase } = options;
const trackOnly = options['track-a-only'] === 'true';
assert(process.argv.at(-1) !== '--phase' && (phase === undefined || ['track-a-core', 'schema-ten'].includes(phase)), 'Expected --phase track-a-core or --phase schema-ten');
assert(!(phase && trackOnly), 'Cannot combine --phase with --track-a-only true');
assert(options.tarball && options.output, 'Use --tarball <candidate> --output <report>');
const tarball = path.resolve(options.tarball), output = path.resolve(options.output);
const proof = createAcceptanceProof({ npmCache: options['npm-cache'] });
const { root, hash, reports, environment, install, cli, ok, fixture, flags, setup, native, fileSnapshot, rows, transport } = proof;
const packageName = '@brucewaynedecoy/make-docs';
let candidate, baseline, failure, uncPrefix;

// Phase reports can refer to temporary roots other than the parent's.
function pathPattern(paths, suffix = '') {
    // Windows diagnostics can include JSON-escaped paths or forward slashes.
    const variants = paths.flatMap(file => process.platform === 'win32'
        ? [file, file.replaceAll('\\', '\\\\'), file.replaceAll('\\', '/')] : [file]);
    return new RegExp('(?:' + [...new Set(variants)].map(RegExp.escape).join('|') + ')' + suffix,
        process.platform === 'win32' ? 'gi' : 'g');
}
const fixturePattern = pathPattern([os.tmpdir(), realpathSync.native(os.tmpdir())]
    .map(dir => path.join(dir, 'make-docs-w36-installed-')), '[a-zA-Z0-9_-]+');
const tarballPattern = pathPattern([tarball]);
const sourcePattern = pathPattern([process.cwd()]);
const homePattern = pathPattern([os.homedir()]);
function scrub(key, value) {
    if (key === 'MAKE_DOCS_MCP_CONNECTION_KEY') return '<redacted>';
    if (typeof value !== 'string') return value;
    if (uncPrefix) value = value.replaceAll(uncPrefix, '<fixture-share>');
    const secret = process.env.MAKE_DOCS_MCP_CONNECTION_KEY;
    if (secret) value = value.replaceAll(secret, '<redacted>');
    return value.replace(/(MAKE_DOCS_MCP_CONNECTION_KEY["']?\s*[:=]\s*["']?)[^"'\s,}]+/g, '$1<redacted>')
        .replace(tarballPattern, '<candidate-tarball>').replace(fixturePattern, '<fixture>')
        .replace(sourcePattern, '<source>').replace(homePattern, '<host-home>');
}

async function runPhase(name, baseline211) {
    const file = path.join(root, 'phase-' + name + '.json');
    const args = [fileURLToPath(import.meta.url), '--phase', name, '--tarball', tarball,
        '--output', file, '--candidate-cli', candidate, '--baseline210', baseline];
    if (baseline211) args.push('--baseline211', baseline211);
    if (options['npm-cache']) args.push('--npm-cache', options['npm-cache']);
    // Only structured phase reports may supply diagnostics to the uploaded artifact.
    let code, signal, spawnError;
    try {
        const child = spawn(process.execPath, args, { stdio: 'ignore', env: process.env });
        // Even on error, wait for close so neither phase loses its shared installs.
        child.on('error', error => { spawnError = error; });
        [code, signal] = await new Promise(resolve => child.once('close', (...result) => resolve(result)));
    } catch (error) {
        spawnError = error;
    }
    const reason = spawnError ? `spawn error ${spawnError.code ?? 'UNKNOWN'}` : signal ? `signal ${signal}` : `exit ${code}`;
    let part;
    try {
        part = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
        // Parse errors can quote arbitrary bytes from a partial report.
        return { error: `phase ${name} failed (${reason}, no readable phase report)` };
    }
    if (!spawnError && code === 0 && part?.status === 'passed' && Array.isArray(part.reports)) return part;
    const message = part?.failure?.message;
    if (typeof message === 'string' && message) {
        return { error: `${name} failed: ${reason}: ${scrub('message', message)}` };
    }
    return { error: `phase ${name} failed (${reason}, Invalid phase report)` };
}

async function trackACore() {
    // EB4: published setup, real installed relocation, exact native launch, same key.
    {
        const f = fixture('relocation');
        try {
            setup(f, baseline);
            const before = native(f);
            const initial = rows(f.env.MAKE_DOCS_HOME);
            const blocked = ok(f, candidate, ['setup', 'system', '--yes', '--target', f.project, ...flags]);
            assert.equal(blocked.status, 'recovery');
            assert.deepEqual(rows(f.env.MAKE_DOCS_HOME), initial);
            assert.deepEqual(native(f), before);
            setup(f, candidate);
            const plan = ok(f, candidate, ['setup', 'system', '--dry-run', '--target', f.project, ...flags]);
            assert.equal(ok(f, candidate, ['setup', 'system', '--yes', '--target', f.project, ...flags]).status, 'unchanged');
            const after = native(f);
            assert.equal(realpathSync(after.command), realpathSync(candidate));
            assert.deepEqual(after.env, before.env);
            const client = new Client({ name: 'w36-r32-exact', version: '1' }, { capabilities: {} });
            await client.connect(new StdioClientTransport({ command: after.command, args: after.args, cwd: f.project, env: { ...f.env, ...after.env }, stderr: 'pipe' }));
            assert((await client.listTools()).tools.length);
            await client.close();
            const file = path.join(f.home, '.codex/config.toml'), beforeFile = fileSnapshot(path.dirname(file));
            {
                const alias = path.join(f.dir, 'alias.js');
                symlinkSync(candidate, alias, process.platform === 'win32' ? 'file' : undefined);
                ok(f, alias, ['setup', 'system', '--yes', '--target', f.project, ...flags]);
                assert.deepEqual(fileSnapshot(path.dirname(file)), beforeFile);
            }
            // Saved real Codex 0.172 rewrite, including its unrelated table and moved marker.
            const savedFixture = readFileSync(new URL('../packages/cli/tests/fixtures/w36/codex-0.172-rewrite.toml', import.meta.url), 'utf8');
            const rewrittenText = savedFixture.replace('<fixture-command>', after.command.replaceAll('\\', '\\\\')).replace('args = ["mcp"]', 'args = ' + JSON.stringify(after.args)).replace('00000000-0000-0000-0000-000000000001', after.env.MAKE_DOCS_MCP_CONNECTION_ID).replace('fixture-key-only', after.env.MAKE_DOCS_MCP_CONNECTION_KEY);
            writeFileSync(file, rewrittenText);
            const rewritten = native(f);
            assert.deepEqual(rewritten, after);
            ok(f, candidate, ['setup', 'system', '--yes', '--target', f.project, ...flags]);
            assert.deepEqual(native(f).env, after.env);
            assert(readFileSync(file, 'utf8').endsWith(rewrittenText.slice(rewrittenText.indexOf('[mcp_servers.unrelated]'))));
            reports.push({ cases: ['MD12-R1', 'MD12-R3', 'MD12-R8', 'MD12-R32'], status: 'passed', keySha256: hash(after.env.MAKE_DOCS_MCP_CONNECTION_KEY), plan, exactNativeLaunch: true });
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
    // Shared key ownership across all three supported native MCP adapters.
    {
        const f = fixture('shared-keys');
        try {
            const all = ['--codex-method', 'mcp', '--claude-code-method', 'mcp', '--github-copilot-method', 'mcp'];
            ok(f, candidate, ['setup', '--yes', '--target', f.project, '--project-resources', 'none', '--no-skills', ...all]);
            const nativeFiles = { codex: path.join(f.home, '.codex/config.toml'), 'claude-code': path.join(f.home, '.claude.json'), 'github-copilot': path.join(f.home, '.copilot/mcp-config.json') };
            const entries = Object.fromEntries(Object.entries(nativeFiles).map(([h, file]) => [h, h === 'codex' ? native(f) : JSON.parse(readFileSync(file, 'utf8')).mcpServers['make-docs']]));
            assert.equal(new Set(Object.values(entries).map(x => x.env.MAKE_DOCS_MCP_CONNECTION_KEY)).size, 3);
            const hostBefore = fileSnapshot(f.home).filter(x => !x.path.startsWith('.make-docs/'));
            ok(f, candidate, ['setup', 'system', '--yes', '--target', f.project, ...all]);
            assert.deepEqual(fileSnapshot(f.home).filter(x => !x.path.startsWith('.make-docs/')), hostBefore);
            for (const [h, entry] of Object.entries(entries)) {
                await transport(f, candidate, async (call) => { const status = await call('project_state_status', { targetRoot: f.project }); assert.equal(status.status, 'ready'); }, f.project, entry.env);
                const file = nativeFiles[h], bytes = readFileSync(file), other = Object.entries(entries).find(([name]) => name !== h)[1];
                try {
                    writeFileSync(file, bytes.toString().replace(entry.env.MAKE_DOCS_MCP_CONNECTION_ID, other.env.MAKE_DOCS_MCP_CONNECTION_ID).replace(entry.env.MAKE_DOCS_MCP_CONNECTION_KEY, other.env.MAKE_DOCS_MCP_CONNECTION_KEY));
                    const plan = ok(f, candidate, ['setup', 'system', '--dry-run', '--target', f.project, ...all]);
                    const row = plan.machine.states.find(x => x.harness === h);
                    assert(row);
                    assert.notEqual(row.keyDecision, 'keep');
                    reports.push({ case: 'MD12-R7/R26/R35', harness: h, decision: row });
                }
                finally {
                    writeFileSync(file, bytes);
                }
            }
            const other = fixture('other-store');
            try {
                setup(other, candidate);
                const denied = await transport(other, candidate, call => call('project_state_status', { targetRoot: other.project }), other.project, entries.codex.env);
                assert(['store-denied', 'store-not-configured'].includes(denied.code));
                reports.push({ case: 'MD12-R6', status: 'passed', refusal: denied });
            }
            finally {
                rmSync(other.dir, { recursive: true, force: true });
            }
            reports.push({ case: 'MD12 shared key rule', status: 'passed', harnesses: Object.keys(entries) });
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
    // EB4 classifier, CLI/MCP refusal parity, printed recovery, no-op repeat.
    {
        const f = fixture('upgrade');
        try {
            setup(f, baseline);
            const before = { project: fileSnapshot(f.project), home: fileSnapshot(f.home).filter(x => !x.path.startsWith(".make-docs/")), rows: rows(f.env.MAKE_DOCS_HOME) };
            const args = ['project', 'surface', 'ensure', 'assets', '--target-root', f.project, '--json'];
            const refused = cli(f, candidate, args);
            assert.equal(refused.value.code, 'upgrade-required');
            assert.deepEqual({ project: fileSnapshot(f.project), home: fileSnapshot(f.home).filter(x => !x.path.startsWith(".make-docs/")), rows: rows(f.env.MAKE_DOCS_HOME) }, before);
            await transport(f, candidate, async (call) => { for (const name of ['setup_status', 'setup_plan', 'setup_compatibility_check', 'project_state_status'])
                reports.push({ tool: name, result: await call(name, name === 'project_state_status' ? { targetRoot: f.project } : { targetDir: f.project }) }); const denied = await call('project_surface_ensure', { targetRoot: f.project, surface: 'assets', allowWrite: true }); assert.equal(denied.code, refused.value.code); assert.deepEqual(denied.recovery, refused.value.recovery); });
            ok(f, candidate, [...refused.value.recovery.argv.slice(1), ...(refused.value.recovery.argv.includes('--yes') ? [] : ['--yes'])]);
            ok(f, candidate, args);
            const stable = { project: fileSnapshot(f.project), rows: rows(f.env.MAKE_DOCS_HOME) };
            ok(f, candidate, args);
            assert.deepEqual({ project: fileSnapshot(f.project), rows: rows(f.env.MAKE_DOCS_HOME) }, stable);
            reports.push({ cases: ['MD7-U1', 'MD7-U2', 'MD7-U3', 'MD7-U12'], status: 'passed' });
            // Actual authenticated maintenance tools, both cwd-based and explicit grants.
            await transport(f, candidate, async (call) => {
                for (const input of [{}, { targetRoot: f.project }]) {
                    const result = await call('setup_store_check', input);
                    assert.equal(result.kind, 'store-check');
                    reports.push({ tool: 'setup_store_check', input, result });
                }
                const result = await call('setup_store_clean', { targetRoot: f.project, yes: true, allowWrite: true });
                assert.equal(result.kind, 'store-clean');
                reports.push({ tool: 'setup_store_clean', result });
            });
            await transport(f, candidate, async (call) => {
                for (const name of ['setup_store_check', 'setup_store_clean']) {
                    const result = await call(name, name === 'setup_store_clean' ? { yes: true, allowWrite: true } : {});
                    assert.equal(result.code, 'store-not-configured');
                    assert.match(result.nextAction, /in a terminal/);
                    reports.push({ tool: name, cwd: 'home', result });
                }
                const admitted = await call('setup_store_check', { targetRoot: f.project });
                assert.equal(admitted.kind, 'store-check');
                reports.push({ case: 'MD10-S4/S5/S6', result: admitted });
                // S4: an explicit target that contains the Store is refused, as before.
                const containing = await call('setup_store_check', { targetRoot: path.dirname(f.env.MAKE_DOCS_HOME) });
                assert.notEqual(containing.kind, 'store-check');
                assert.ok(containing.code, 'S4 needs a refusal code');
                reports.push({ case: 'MD10-S4', input: 'targetRoot contains the Store', result: containing });
            }, f.home);
            // S4: no supported route grants a folder that holds the Store; setup refuses to make one.
            {
                const inner = fixture('store-inside-project');
                try {
                    const env = { ...inner.env, MAKE_DOCS_HOME: path.join(inner.project, '.md-store') };
                    const refusedSetup = cli({ ...inner, env }, candidate, ['setup', '--yes', '--target', inner.project, '--project-resources', 'none', '--no-skills', ...flags]);
                    assert.notEqual(refusedSetup.status, 0);
                    assert.equal(refusedSetup.value?.code, 'store-unavailable');
                    reports.push({ case: 'MD10-S4', input: 'setup of a project that holds the Store', result: refusedSetup.value });
                }
                finally {
                    rmSync(inner.dir, { recursive: true, force: true });
                }
            }
            // Store inspection from profile and its data-root parent (S13), without containment.
            const check1 = ok(f, candidate, ['setup', 'store', 'check'], f.home);
            const check2 = ok(f, candidate, ['setup', 'store', 'check'], path.dirname(f.env.MAKE_DOCS_HOME));
            assert.deepEqual(check1, check2);
            // S1: the home report equals the report from a neutral folder outside home and the Store.
            const neutral = mkdtempSync(path.join(os.tmpdir(), 'w36-neutral-'));
            try {
                assert.ok(!neutral.startsWith(f.home) && !neutral.startsWith(f.env.MAKE_DOCS_HOME));
                const check3 = ok(f, candidate, ['setup', 'store', 'check'], neutral);
                assert.deepEqual(check3, check1);
            }
            finally {
                rmSync(neutral, { recursive: true, force: true });
            }
            reports.push({ cases: ['MD10-S1', 'MD10-S13'], status: 'passed' });
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
    // Separate checkout registration prints the final install step and reuses host setup.
    {
        const f = fixture('registration');
        try {
            setup(f, candidate);
            const original = native(f), hostBefore = fileSnapshot(f.home).filter(x => !x.path.startsWith('.make-docs/'));
            const clone = path.join(f.dir, 'clone');
            cpSync(f.project, clone, { recursive: true });
            const preview = ok(f, candidate, ['project', 'checkout', 'preview', '--target-root', clone, '--json']);
            const registered = ok(f, candidate, ['project', 'checkout', 'apply', '--target-root', clone, '--review', preview.separateReviewDigest, '--json']);
            assert.match(registered.nextAction, /setup --adopt --yes/);
            assert.match(registered.nextAction, /machine setup is reused/);
            const adopted = ok(f, candidate, ['setup', '--adopt', '--yes', '--target', clone, '--json']);
            assert.equal(adopted.status, 'complete');
            assert.deepEqual(fileSnapshot(f.home).filter(x => !x.path.startsWith('.make-docs/')), hostBefore);
            assert.deepEqual(native(f).env, original.env);
            await transport(f, candidate, async (call) => { const status = await call('project_state_status', { targetRoot: clone }); assert.equal(status.status, 'ready'); }, clone, original.env);
            reports.push({ cases: ['MD12-R17', 'MD12-R18', 'MD12-R24'], registered, adopted, hostUnchanged: true, keyUnchanged: true });
        }
        finally {
            rmSync(f.dir, { recursive: true, force: true });
        }
    }
}

try {
    candidate = options['candidate-cli'] ? path.resolve(options['candidate-cli']) : install('candidate', tarball);
    baseline = options.baseline210 ? path.resolve(options.baseline210) : install('published210', packageName + '@2.1.0');
    assert(!proofPathContains(process.cwd(), candidate), 'Product must run outside the source checkout');
    if (trackOnly || phase === 'track-a-core') {
        await trackACore();
    } else {
        const published = options.baseline211 ? path.resolve(options.baseline211) : install('published211', packageName + '@2.1.1');
        if (phase === 'schema-ten') {
            await schemaTen(proof, candidate, baseline, published, tarball);
        } else {
            const [core, schema] = await Promise.all([runPhase('track-a-core'), runPhase('schema-ten', published)]);
            const errors = [core.error, schema.error].filter(Boolean);
            if (errors.length) throw new Error(errors.join('\n'));
            reports.push(...core.reports, ...schema.reports);
        }
    }
    if (trackOnly) {
        const f = fixture('claim');
        try {
            setup(f, baseline);
            const saved = path.join(f.dir, 'moved-holder');
            renameSync(f.project, saved);
            const b = fixture('occupant');
            try {
                b.project = path.join(b.dir, 'occupant-project');
                mkdirSync(b.project);
                setup(b, baseline);
                const git = (args, cwd = b.project) => { const result = spawnSync('git', args, { cwd, env: b.env, encoding: 'utf8', timeout: 30000 }); assert.equal(result.status, 0, result.stderr); };
                const remote = path.join(f.dir, 'remote.git');
                git(['init', '-q']);
                git(['add', '-A']);
                git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture']);
                git(['init', '--bare', '-q', remote], f.dir);
                git(['remote', 'add', 'origin', remote]);
                git(['push', '-q', 'origin', 'HEAD:main']);
                git(['clone', '-q', '--branch', 'main', remote, f.project], f.dir);
            }
            finally {
                rmSync(b.dir, { recursive: true, force: true });
            }
            const getClaim = () => ok(f, candidate, ['project', 'state', 'status', '--target-root', f.project, '--json']).pathClaim;
            const files = () => ({ project: fileSnapshot(f.project), moved: fileSnapshot(saved) });
            const original = files(), initial = rows(f.env.MAKE_DOCS_HOME);
            const legacy = getClaim();
            assert.deepEqual(legacy.release, { supported: false, blocker: 'store-conversion-needed' });
            for (const command of [['setup'], ['setup', 'reconfigure']]) {
                const plan = ok(f, candidate, [...command, '--dry-run', '--yes', '--target', f.project, '--json']);
                assert.equal(plan.status, 'planned');
            }
            const remove = cli(f, candidate, ['setup', 'remove', '--yes', '--target', f.project]);
            assert.notEqual(remove.status, 0);
            assert.equal(remove.value.code, 'store-unavailable');
            assert.match(remove.value.message, /make-docs update/);
            assert.deepEqual(rows(f.env.MAKE_DOCS_HOME), initial);
            assert.deepEqual(files(), original);
            // Approval can convert the Store. It must never transfer this checkout.
            const converted = cli(f, candidate, ['setup', '--yes', '--target', f.project, '--json']);
            assert.notEqual(converted.status, 0);
            assert.equal(converted.value.code, 'ownership-unverified');
            const claim = getClaim();
            assert.deepEqual(claim.holder, legacy.holder);
            assert.deepEqual(claim.release, { supported: true, blocker: null });
            assert.match(claim.nextAction, /project release preview/);
            assert.deepEqual(converted.value.pathClaim, claim);
            assert.deepEqual(files(), original);
            const alias = path.join(f.dir, 'alias');
            symlinkSync(f.project, alias, process.platform === 'win32' ? 'junction' : 'dir');
            for (const target of [f.project, alias]) {
                const result = ok(f, candidate, ['project', 'checkout', 'preview', '--target-root', target, '--json']);
                assert.deepEqual(result.pathClaim, claim);
            }
            const unchanged = rows(f.env.MAKE_DOCS_HOME);
            for (const command of [['setup'], ['setup', 'reconfigure'], ['setup', 'remove']]) {
                const refused = cli(f, candidate, [...command, '--yes', '--target', f.project, ...(command.includes('remove') ? [] : ['--json'])]);
                assert.notEqual(refused.status, 0);
                assert.equal(refused.value.code, 'ownership-unverified');
                assert.deepEqual(refused.value.pathClaim, claim);
                assert(!/Run.*(?:state status|setup remove|store clean|--adopt)/.test(claim.nextAction));
                assert.deepEqual(files(), original);
                assert.deepEqual(rows(f.env.MAKE_DOCS_HOME), unchanged);
                reports.push({ case: 'MD10-D3/W36-I15', command, refusal: refused.value ?? refused.text });
            }
            await transport(f, candidate, async (call) => { for (const name of ['project_state_status', 'checkout_register_preview', 'checkout_move_preview']) {
                const result = await call(name, { targetRoot: f.project });
                assert.deepEqual(result.pathClaim, claim);
                reports.push({ tool: name, result });
            } }, f.project);
            const config = readFileSync(path.join(f.project, '.make-docs/config.yaml'));
            rmSync(f.project, { recursive: true, force: true });
            mkdirSync(path.join(f.project, '.make-docs'), { recursive: true });
            writeFileSync(path.join(f.project, '.make-docs/config.yaml'), config);
            assert.deepEqual(ok(f, candidate, ['project', 'move', 'preview', '--target-root', f.project, '--json']).pathClaim, claim);
            if (process.platform === 'win32' || process.platform === 'darwin') {
                const changedCase = f.project.slice(0, -7) + 'PROJECT';
                assert.deepEqual(ok(f, candidate, ['project', 'state', 'status', '--target-root', changedCase, '--json']).pathClaim, claim);
            }
            else {
                assert(!existsSync(f.project.slice(0, -7) + 'PROJECT'));
            }
            if (process.platform === 'win32') {
                const share = 'mdw36_' + process.pid;
                const opened = spawnSync('net.exe', ['share', share + '=' + f.dir, '/grant:Everyone,FULL'], { encoding: 'utf8' });
                try {
                    assert.equal(opened.status, 0, 'Required UNC boundary unavailable: ' + opened.stderr);
                    const unc = '\\\\localhost\\' + share + '\\project';
                    uncPrefix = unc.slice(0, unc.lastIndexOf(path.win32.sep));
                    const response = ok(f, candidate, ['project', 'state', 'status', '--target-root', unc, '--json']);
                    if (!response.pathClaim) console.error('UNC status missing pathClaim:', JSON.stringify(response));
                    assert.deepEqual(response.pathClaim, claim);
                }
                finally {
                    spawnSync('net.exe', ['share', share, '/delete', '/y'], { encoding: 'utf8' });
                }
            }
            reports.push({ cases: ['MD10-D1', 'MD10-D3', 'MD10-D11'], status: 'passed', aliases: process.platform === 'win32' ? ['drive', 'UNC', 'junction', 'recreated', 'case-insensitive'] : ['symlink', 'recreated', process.platform === 'linux' ? 'case-sensitive' : 'case-insensitive'], limit: null });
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
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, JSON.stringify({ candidateSha256: hash(readFileSync(tarball)), platform: process.platform, status: failure ? "failed" : "passed", failure, reports }, scrub, 2) + '\n');
    rmSync(root, { recursive: true, force: true });
}
