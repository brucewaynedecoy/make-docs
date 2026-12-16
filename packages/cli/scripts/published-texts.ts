/**
 * Make the list of every managed text that a published version shipped (W38 R0 P1; PRD 18
 * R-UPGRADE-CLASS-15).
 *
 *   node --import tsx scripts/published-texts.ts            write the list again from npm
 *   node --import tsx scripts/published-texts.ts --check    stop when a published version is missing
 *   ... --packages <folder>                                 use package files that are already there
 *
 * Run it from packages/cli after each publication, and commit the result. The running version
 * knows its own texts from its template, so the list holds only versions that are public.
 * The script reads the template files in each package. It runs no code of a package.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { getManifestFileHash } from "../src/manifest";
import { SELF_PACKAGE_NAME } from "../src/self/install-manager";
import { compareVersions } from "../src/self/update/version";

interface PublishedTexts {
  schemaVersion: 1;
  versions: string[];
  /** Project path, then the managed hash, then the first version that shipped the text. */
  texts: Record<string, Record<string, string>>;
}

const FILE = fileURLToPath(new URL("../src/self/update/published-texts.json", import.meta.url));
/** A source file that setup writes to another project path. */
const INSTALLED_AS: Record<string, string> = { "docs/AGENTS.codex-only.md": "docs/AGENTS.md", "docs/CLAUDE.claude-only.md": "docs/CLAUDE.md" };

function npm(args: string[], cwd?: string): string {
  const result = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", args, { cwd, encoding: "utf8", shell: process.platform === "win32" });
  if (result.status !== 0) throw new Error(`npm ${args[0]} failed: ${result.stderr || result.error}`);
  return result.stdout;
}

function* packedFiles(archive: Buffer): Generator<{ name: string; content: Buffer }> {
  const tar = gunzipSync(archive);
  const text = (start: number, length: number): string => tar.toString("utf8", start, start + length).replace(/\0.*$/s, "");
  let longName: string | null = null;
  for (let offset = 0; offset + 512 <= tar.length;) {
    const short = text(offset, 100);
    if (!short) break;
    const size = Number.parseInt(text(offset + 124, 12).trim() || "0", 8);
    const type = text(offset + 156, 1);
    const prefix = text(offset + 345, 155);
    const content = tar.subarray(offset + 512, offset + 512 + size);
    if (type === "x") longName = /\d+ path=(.*)\n/.exec(content.toString("utf8"))?.[1] ?? null;
    else {
      if (type === "" || type === "0") yield { name: longName ?? (prefix ? `${prefix}/${short}` : short), content };
      longName = null;
    }
    offset += 512 + Math.ceil(size / 512) * 512;
  }
}

function readVersions(): string[] {
  const versions = JSON.parse(npm(["view", SELF_PACKAGE_NAME, "versions", "--json"])) as string[];
  return versions.sort((left, right) => compareVersions(left, right) ?? 0);
}

const packagesAt = process.argv.indexOf("--packages");
const packages = packagesAt < 0 ? null : path.resolve(process.argv[packagesAt + 1] ?? "");
const versions = packages
  ? readdirSync(packages).flatMap((name) => /^brucewaynedecoy-make-docs-(.+)\.tgz$/.exec(name)?.[1] ?? []).sort((left, right) => compareVersions(left, right) ?? 0)
  : readVersions();

if (process.argv.includes("--check")) {
  const known = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as PublishedTexts).versions : [];
  const missing = versions.filter((version) => !known.includes(version));
  if (missing.length > 0) throw new Error(`published-texts.json has no texts of ${missing.join(", ")}. Run this script without --check, and commit the result.`);
  process.stdout.write(`published-texts.json has all ${versions.length} published versions.\n`);
} else {
  const texts: PublishedTexts["texts"] = {};
  const folder = packages ?? mkdtempSync(path.join(os.tmpdir(), "make-docs-published-texts-"));
  try {
    for (const version of versions) {
      const file = path.join(folder, `brucewaynedecoy-make-docs-${version}.tgz`);
      if (!existsSync(file)) npm(["pack", `${SELF_PACKAGE_NAME}@${version}`, "--ignore-scripts", "--silent", "--pack-destination", folder], folder);
      for (const { name, content } of packedFiles(readFileSync(file))) {
        if (!name.startsWith("package/template/")) continue;
        const source = name.slice("package/template/".length);
        const installed = INSTALLED_AS[source] ?? source;
        const hash = getManifestFileHash(installed, content.toString("utf8"));
        if (hash !== null) (texts[installed] ??= {})[hash] ??= version;
      }
    }
  } finally {
    if (!packages) rmSync(folder, { recursive: true, force: true });
  }
  const sorted = Object.fromEntries(Object.entries(texts).sort(([left], [right]) => (left < right ? -1 : 1)));
  writeFileSync(FILE, `${JSON.stringify({ schemaVersion: 1, versions, texts: sorted } satisfies PublishedTexts, null, 1)}\n`);
  process.stdout.write(`Wrote ${Object.values(sorted).reduce((total, hashes) => total + Object.keys(hashes).length, 0)} texts of ${versions.length} versions.\n`);
}
