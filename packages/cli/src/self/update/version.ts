/** Compare two package versions. Null: one of them is not a version. */
export function compareVersions(left: string, right: string): number | null {
  const a = parse(left);
  const b = parse(right);
  if (!a || !b) return null;
  for (let index = 0; index < 3; index += 1) if (a.numbers[index] !== b.numbers[index]) return a.numbers[index]! < b.numbers[index]! ? -1 : 1;
  // A version with a prerelease part comes before the same version without one.
  if (a.prerelease.length === 0 || b.prerelease.length === 0) return Math.sign(b.prerelease.length - a.prerelease.length);
  for (let index = 0; index < Math.max(a.prerelease.length, b.prerelease.length); index += 1) {
    const [x, y] = [a.prerelease[index], b.prerelease[index]];
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    if (x === y) continue;
    const [numberX, numberY] = [x, y].map((part) => (/^\d+$/.test(part) ? Number(part) : null));
    if (numberX !== null && numberY !== null) return numberX! < numberY! ? -1 : 1;
    if (numberX !== null || numberY !== null) return numberX !== null ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

function parse(version: string): { numbers: number[]; prerelease: string[] } | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(version.trim());
  return match ? { numbers: match.slice(1, 4).map(Number), prerelease: match[4]?.split(".") ?? [] } : null;
}

/** The newest of these versions. A value that is no version does not count. */
export function newestVersion(first: string, ...others: (string | null)[]): string {
  return others.reduce<string>((newest, value) => value !== null && (compareVersions(value, newest) ?? 0) > 0 ? value : newest, first);
}
