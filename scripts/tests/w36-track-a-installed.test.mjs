import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../w36-track-a-installed.mjs', import.meta.url));

function run(t, extra = [], fail = '') {
    const dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'w36 phase ')));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const tarball = path.join(dir, 'candidate.tgz');
    const output = path.join(dir, 'report.json');
    const preload = path.join(dir, 'fixture.cjs');
    writeFileSync(tarball, 'test');
    writeFileSync(path.join(dir, 'candidate'), '');
    const cacheTest = extra.includes('--npm-cache');
    // Replace phase children and the cache test's npm install with offline fixtures.
    writeFileSync(preload, `
        const fs = require('node:fs');
        const path = require('node:path');
        const arg = flag => process.argv[process.argv.indexOf(flag) + 1];
        if (process.argv.includes('--npm-cache') && !process.argv.includes('--phase')) {
            const cp = require('node:child_process');
            const spawnSync = cp.spawnSync;
            cp.spawnSync = (file, args, options) => {
                if (!args.includes('install')) return spawnSync(file, args, options);
                fs.writeFileSync(path.join(__dirname, 'npm-cache'), args[args.indexOf('--cache') + 1]);
                return { status: 0 };
            };
        }
        if (process.argv[2] === '--phase') {
            const phase = arg('--phase');
            const file = arg('--output');
            const core = phase === 'track-a-core';
            const assert = require('node:assert/strict');
            assert.equal(arg('--candidate-cli'), path.join(__dirname, 'candidate'));
            if (process.argv.includes('--npm-cache')) {
                fs.writeFileSync(path.join(__dirname, phase + '-cache'), arg('--npm-cache'));
            } else assert.equal(arg('--baseline210'), path.join(__dirname, 'baseline'));
            assert.equal(process.argv.includes('--baseline211'), !core);
            if (!core) assert.equal(arg('--baseline211'), path.join(__dirname, 'published'));
            fs.writeFileSync(path.join(__dirname, phase), path.dirname(file));
            // Core can finish only once schema has written its report.
            if (core) {
                const schema = path.join(path.dirname(file), 'phase-schema-ten.json');
                const deadline = Date.now() + 5000;
                while (!fs.existsSync(schema) && Date.now() < deadline)
                    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
                assert(fs.existsSync(schema), 'phases must overlap');
            }
            const reports = [phase, { path: arg('--tarball'), MAKE_DOCS_MCP_CONNECTION_KEY: 'secret' }];
            const fail = process.env.FAIL_PHASE;
            if (core && (fail === 'missing' || fail === 'malformed')) {
                const os = require('node:os');
                const raw = path.join(os.tmpdir(), 'make-docs-w36-installed-Ab12Cd', 'project');
                const real = path.join(fs.realpathSync.native(os.tmpdir()), 'make-docs-w36-installed-Xy98Zz', 'home');
                const nested = JSON.stringify({ detail: JSON.stringify({ MAKE_DOCS_MCP_CONNECTION_KEY: 'nested-secret' }) });
                const diagnostics = ['crash', raw, real, JSON.stringify(raw), file, arg('--tarball'), process.cwd(), os.homedir(),
                    process.env.MAKE_DOCS_MCP_CONNECTION_KEY, 'MAKE_DOCS_MCP_CONNECTION_KEY=child-secret', nested,
                    'NPM_TOKEN=secret-npm-token-value'].join(' ');
                fs.writeSync(1, diagnostics);
                fs.writeSync(2, diagnostics);
                if (fail === 'malformed') fs.writeFileSync(file, diagnostics);
                process.exit(9);
            }
            if (fail === phase || fail === 'both') {
                fs.writeFileSync(file, JSON.stringify({ status: 'failed', failure: { message: phase + ' diagnostic ' + arg('--tarball') } }));
                fs.writeSync(2, 'NPM_TOKEN=secret-npm-token-value');
                process.exit(7);
            }
            fs.writeFileSync(file, JSON.stringify({ status: 'passed', reports: fail === 'invalid' ? null : reports }));
            process.exit(0);
        }
    `);
    const result = spawnSync(process.execPath, [script, '--tarball', tarball, '--output', output,
        '--candidate-cli', path.join(dir, 'candidate'), ...(cacheTest ? [] : ['--baseline210', path.join(dir, 'baseline')]),
        '--baseline211', path.join(dir, 'published'), ...extra], {
        encoding: 'utf8', timeout: 20000,
        env: { ...process.env, FAIL_PHASE: fail, NODE_OPTIONS: `--require "${preload.replaceAll('\\', '/')}"`,
            MAKE_DOCS_PROOF_NPM_CACHE: 'env-cache', MAKE_DOCS_MCP_CONNECTION_KEY: 'parent-secret' },
    });
    assert.ifError(result.error);
    if (extra.includes('--phase')) return result;
    for (const phase of ['track-a-core', 'schema-ten']) {
        assert(existsSync(path.join(dir, phase)), result.stderr);
        const root = readFileSync(path.join(dir, phase), 'utf8');
        assert.equal(existsSync(root), false, 'parent should clean up after both phases');
    }
    const serialized = readFileSync(output, 'utf8');
    return { ...result, dir, serialized, report: JSON.parse(serialized) };
}

test('explicit npm cache wins over the environment and reaches both phases', t => {
    const cache = 'explicit cache';
    const { status, stderr, dir } = run(t, ['--npm-cache', cache]);
    assert.equal(status, 0, stderr);
    assert.equal(readFileSync(path.join(dir, 'npm-cache'), 'utf8'), path.resolve(cache));
    for (const phase of ['track-a-core', 'schema-ten']) {
        assert.equal(readFileSync(path.join(dir, phase + '-cache'), 'utf8'), cache);
    }
});

for (const fail of ['missing', 'malformed']) {
    test(`a crash with a ${fail} report excludes both child output streams`, t => {
        const { status, report, serialized, stderr } = run(t, [], fail);
        assert.notEqual(status, 0);
        assert.equal(report.status, 'failed');
        assert.doesNotMatch(serialized + stderr, /make-docs-w36-installed-|parent-secret|child-secret|nested-secret|secret-npm-token-value|MAKE_DOCS_MCP_CONNECTION_KEY|NPM_TOKEN/);
        assert.equal(report.failure.message, 'phase track-a-core failed (exit 9, no readable phase report)');
    });
}

test('rejects unknown and missing phase values', t => {
    for (const args of [['--phase', 'unknown'], ['--phase']]) {
        const result = run(t, args);
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /Expected --phase/);
    }
});

test('rejects a phase combined with Track A only', t => {
    const result = run(t, ['--phase', 'schema-ten', '--track-a-only', 'true']);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Cannot combine --phase with --track-a-only true/);
});

test('overlaps phases and merges scrubbed reports in core then schema order', t => {
    const { status, stderr, report } = run(t);
    assert.equal(status, 0, stderr);
    assert.equal(report.status, 'passed');
    const scrubbed = { path: '<candidate-tarball>', MAKE_DOCS_MCP_CONNECTION_KEY: '<redacted>' };
    assert.deepEqual(report.reports, ['track-a-core', scrubbed, 'schema-ten', scrubbed]);
});

for (const fail of ['track-a-core', 'schema-ten', 'both', 'invalid']) {
    test(`rejects phase failure without partial results (${fail})`, t => {
        const { status, report } = run(t, [], fail);
        assert.notEqual(status, 0);
        assert.equal(report.status, 'failed');
        assert.deepEqual(report.reports, []);
        if (fail === 'invalid') assert.match(report.failure.message, /Invalid phase report/);
        else for (const phase of fail === 'both' ? ['track-a-core', 'schema-ten'] : [fail]) {
            assert.match(report.failure.message, new RegExp(phase + ' failed: exit 7.*' + phase + ' diagnostic <candidate-tarball>'));
            assert.doesNotMatch(report.failure.message, /secret-npm-token-value/);
        }
    });
}
