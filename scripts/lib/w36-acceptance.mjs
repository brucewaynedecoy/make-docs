// W36 P14: only packed executables run product operations. The checkout supplies
// proof dependencies, never source implementations. All mutable state is temporary.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync, existsSync, realpathSync, symlinkSync, renameSync, cpSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { parse as toml } from 'smol-toml';
import { parse as yaml, stringify as yamlStringify } from 'yaml';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { proofInstallFlags, resolveNpmLaunch } from './w22-p6-package-proof.mjs';
export function createAcceptanceProof({ npmCache } = {}) {
    const root = mkdtempSync(path.join(os.tmpdir(), 'make-docs-w36-installed-'));
    const hash = b => createHash('sha256').update(b).digest('hex'), reports = [];
    const packageName = '@brucewaynedecoy/make-docs';
    function environment(home, store = path.join(home, '.make-docs')) { mkdirSync(home, { recursive: true }); return { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => ['PATH', 'SystemRoot', 'WINDIR', 'PATHEXT', 'TMP', 'TEMP', 'TMPDIR', 'LANG'].includes(k))), HOME: home, USERPROFILE: home, MAKE_DOCS_HOME: store, CODEX_HOME: path.join(home, '.codex'), CLAUDE_CONFIG_DIR: path.join(home, '.claude'), COPILOT_HOME: path.join(home, '.copilot'), XDG_CONFIG_HOME: path.join(home, '.config'), NPM_CONFIG_PREFIX: path.join(home, 'prefix'), npm_config_cache: path.join(root, 'npm-cache'), npm_config_userconfig: path.join(home, '.npmrc') }; }
    const installEnv = environment(path.join(root, 'installer'));
    const npmPaths = process.platform === 'win32' ? spawnSync('where.exe', ['npm.cmd'], { encoding: 'utf8' }).stdout.trim().split(/\r?\n/) : [];
    const npm = resolveNpmLaunch({ npmCommandPaths: npmPaths });
    function install(name, spec) {
        const prefix = path.join(root, name);
        const flags = proofInstallFlags(prefix, { npmCache, fallbackCache: installEnv.npm_config_cache });
        const r = spawnSync(npm.file, [...npm.prefixArgs, 'install', '--global', ...flags, spec],
            { env: installEnv, encoding: 'utf8', timeout: 180000 });
        assert.equal(r.status, 0, r.stderr);
        return path.join(prefix, ...(process.platform === 'win32' ? ['node_modules'] : ['lib', 'node_modules']), ...packageName.split('/'), 'dist', 'index.js');
    }
    function cli(f, bin, args, cwd = f.project) { assert(f.env.MAKE_DOCS_HOME); const r = spawnSync(process.execPath, [bin, ...args], { cwd, env: f.env, encoding: 'utf8', timeout: 90000 }); assert.ifError(r.error); assert(!/ENOSPC|No space left on device/.test(r.stderr + r.stdout), 'ENOSPC: stop this run'); let value; for (const stream of [r.stdout, r.stderr]) {
        try {
            value ??= JSON.parse(stream.trim());
        }
        catch { }
        for (const line of stream.split('\n')) {
            try {
                const v = JSON.parse(line);
                if (!value && v && typeof v === 'object')
                    value = v;
            }
            catch { }
        }
    } return { status: r.status, value, ...(!value ? { text: r.stdout + r.stderr } : {}) }; }
    function ok(f, bin, args, cwd) { const r = cli(f, bin, args, cwd); assert.equal(r.status, 0, JSON.stringify(r)); return r.value; }
    function fixture(label) { const dir = path.join(root, label), home = path.join(dir, 'home'), project = path.join(dir, 'project'); mkdirSync(project, { recursive: true }); return { dir, home, project, env: environment(home) }; }
    const flags = ['--codex-method', 'mcp', '--claude-code-method', 'none', '--github-copilot-method', 'none'];
    function setup(f, bin, extra = []) { return ok(f, bin, ['setup', '--yes', '--target', f.project, '--project-resources', 'none', '--no-skills', ...flags, ...extra]); }
    function native(f) { return Object.values(toml(readFileSync(path.join(f.home, '.codex/config.toml'), 'utf8')).mcp_servers)[0]; }
    function fileSnapshot(dir) { if (!existsSync(dir))
        return []; return readdirSync(dir, { recursive: true }).sort().filter(p => statSync(path.join(dir, p)).isFile()).map(p => { const f = path.join(dir, p); return { path: p.split(path.sep).join('/'), hash: hash(readFileSync(f)), mtime: statSync(f).mtimeMs }; }); }
    function rows(store) { const db = new DatabaseSync(path.join(store, 'store.db'), { readOnly: true }); try {
        return db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({ name }) => ({ table: name, hash: hash(JSON.stringify(db.prepare(`SELECT * FROM "${name}"`).all().map(v => JSON.stringify(v)).sort())) }));
    }
    finally {
        db.close();
    } }
    async function transport(f, bin, fn, cwd = f.project, credentials = native(f).env) { const client = new Client({ name: 'w36-installed-proof', version: '1' }, { capabilities: {} }); await client.connect(new StdioClientTransport({ command: process.execPath, args: [bin, 'mcp', '--profile', 'all'], cwd, env: { ...f.env, ...credentials }, stderr: 'pipe' })); try {
        return await fn(async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); const value = JSON.parse(r.content.find(x => x.type === 'text').text); return value.result ?? value; });
    }
    finally {
        await client.close();
    } }
    return { root, hash, reports, environment, install, cli, ok, fixture, flags, setup, native, fileSnapshot, rows, transport };
}
