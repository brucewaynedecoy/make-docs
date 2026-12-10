import { realpathSync } from 'node:fs';
import path from 'node:path';

export function pathComparisonKey(value, platform = process.platform) {
    const normalized = value.replaceAll('\\', '/');
    return platform === 'win32' ? normalized.toLowerCase() : normalized;
}

export function canonicalProofPath(value) {
    return pathComparisonKey(realpathSync.native(value));
}

export function proofPathContains(root, candidate) {
    const base = canonicalProofPath(root);
    const target = canonicalProofPath(candidate);
    return target === base || target.startsWith(`${base}/`);
}

// Check decoded strings, including embedded paths in diagnostics. Recognize both
// the supplied spelling (e.g. an 8.3 name) and the physical native spelling.
export function containsPrivateProofPath(value, root) {
    const spellings = [root, path.resolve(root), realpathSync(root), realpathSync.native(root)].map(p => pathComparisonKey(p));
    function contains(item) {
        if (typeof item === 'string') {
            const text = pathComparisonKey(item);
            if (spellings.some(p => text.includes(p))) return true;
            try { return proofPathContains(root, item); } catch { return false; }
        }
        return item !== null && typeof item === 'object' && Object.values(item).some(contains);
    }
    return contains(value);
}
