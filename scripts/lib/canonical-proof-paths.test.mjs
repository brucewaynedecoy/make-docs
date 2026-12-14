import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, rmSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { canonicalProofPath, proofPathContains, containsPrivateProofPath, pathComparisonKey } from './canonical-proof-paths.mjs';

test('canonical comparisons resolve aliases and preserve directory boundaries', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'proof-paths-'));
    try {
        const physical = path.join(root, 'physical'), alias = path.join(root, 'alias');
        mkdirSync(physical); mkdirSync(path.join(physical, 'child')); mkdirSync(path.join(root, 'physical-other'));
        symlinkSync(physical, alias, process.platform === 'win32' ? 'junction' : 'dir');
        assert.equal(canonicalProofPath(alias), canonicalProofPath(physical));
        assert(proofPathContains(physical, path.join(alias, 'child')));
        assert(!proofPathContains(physical, path.join(root, 'physical-other')));
        assert(containsPrivateProofPath({ next: `Inspect ${realpathSync.native(physical)}` }, alias));
        assert(containsPrivateProofPath({ nested: [path.join(alias, 'child')] }, physical));
        assert(!containsPrivateProofPath({ next: 'Run setup' }, physical));
    } finally { rmSync(root, { recursive: true, force: true }); }
});

test('Windows comparison ignores case and separator spelling, POSIX preserves case', () => {
    assert.equal(pathComparisonKey('C:\\Users\\Runner\\Store', 'win32'), pathComparisonKey('c:/users/runner/store', 'win32'));
    assert.notEqual(pathComparisonKey('/Store', 'darwin'), pathComparisonKey('/store', 'darwin'));
});
