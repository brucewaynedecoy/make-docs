import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import path from "node:path";
import type { InstallManifest, SkillExposureMetadata } from "./types";
import { hashText, normalizeRelativePath as slashes, relativePathToTarget } from "./utils";

/**
 * The proof for the link or the copy of a Skill for one agent tool (PRD 18 R-UPGRADE-CLASS-2).
 * The caller proved that the path is there, that it has its recorded form, and that no folder
 * above it is a link. The check reads the link itself and never follows it.
 */
export function skillExposureProblem(root: string, relativePath: string, manifest: InstallManifest): "link" | "copy" | null {
  const exposure = manifest.files[relativePath]?.skillExposure;
  if (!exposure) return null;
  const absolute = path.resolve(relativePathToTarget(root, relativePath));
  const isLink = lstatSync(absolute).isSymbolicLink();
  const problem = isLink ? "link" : "copy";
  const shared = path.resolve(relativePathToTarget(root, exposure.canonicalPayloadPath));
  const aim = (target: string): string => path.resolve(path.dirname(absolute), target);
  // The record of the link and the records of the Skill files must name the same folder.
  if (slashes(exposure.exposurePath) !== slashes(relativePath) || !samePlace(aim(exposure.symlinkTarget), shared) || recordedBody(manifest, exposure).size === 0) return problem;
  if (!isLink) return isCleanOwnedSkillCopy(root, { relativePath, skillExposure: exposure }, manifest) ? null : problem;
  const target = aim(readlinkSync(absolute));
  return samePlace(target, shared) || samePlace(target, realSpelling(shared)) ? null : problem;
}

/** Compare the text of two full paths. A folder that is only a link to the right place is another place. */
function samePlace(left: string, right: string): boolean {
  if (process.platform !== "win32") return left === right;
  // A junction holds a full path, and Windows can put a prefix before it.
  const plain = (value: string): string => path.resolve(value.replace(/^\\\\\?\\(?!UNC\\)/i, "")).toLowerCase();
  return plain(left) === plain(right);
}

/** A link with a full path can have the real name of a folder above the project, such as `/private/var` for `/var`. */
function realSpelling(file: string): string {
  try { return path.join(realpathSync.native(path.dirname(file)), path.basename(file)); } catch { return file; }
}

/** The path of each recorded file inside the shared folder of the Skill, with its recorded hash. */
function recordedBody(manifest: InstallManifest, exposure: SkillExposureMetadata): Map<string, string> {
  const folder = `${slashes(exposure.canonicalPayloadPath)}/`;
  return new Map(Object.entries(manifest.files).filter(([file]) => slashes(file).startsWith(folder)).map(([file, entry]) => [slashes(file).slice(folder.length), entry.hash]));
}

/** True when a copy has exactly the recorded files of the shared Skill, each with its recorded bytes. */
export function isCleanOwnedSkillCopy(root: string, asset: { relativePath: string; skillExposure: SkillExposureMetadata }, manifest: InstallManifest | null): boolean {
  const absolute = relativePathToTarget(root, asset.relativePath);
  if (!manifest || !lstatSync(absolute).isDirectory()) return false;
  const expected = recordedBody(manifest, asset.skillExposure);
  const inside = (target: string): string => slashes(path.relative(absolute, target));
  const files: string[] = [];
  const visit = (directory: string): boolean => readdirSync(directory, { withFileTypes: true }).every((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return [...expected.keys()].some((file) => file.startsWith(`${inside(target)}/`)) && visit(target);
    if (!entry.isFile()) return false;
    files.push(target);
    return true;
  });
  return visit(absolute) && files.length === expected.size && files.every((file) => hashText(readFileSync(file)) === expected.get(inside(file)));
}
