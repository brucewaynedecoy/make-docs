import { assertInstalledAssetsCompatible } from "./operations/installed-assets";
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { assertManagedPathHasNoSymlinks } from "./utils";
import { readInstallationManifest } from "./store/installation-state";
import { getStoreDatabasePath, resolveStoreRoot } from "./store/paths";

export const PATH_HYGIENE_ALLOW_TOKEN = "make-docs-path-hygiene: allow";

export type PathHygieneFindingKind =
  | "repo_root_absolute_path"
  | "posix_user_home_path"
  | "wsl_user_home_path"
  | "windows_user_home_path"
  | "macos_temp_path"
  | "absolute_markdown_link_destination";

export interface PathHygieneFinding {
  file: string;
  line: number;
  column: number;
  kind: PathHygieneFindingKind;
  match: string;
  suggestion: string | null;
  autoFixable: boolean;
  allowed: boolean;
  reason: string | null;
}

export interface PathHygieneScanResult {
  inventorySource: "store" | "content" | "legacy-manifest";
  inventoryNotice?: string;
  checkedFiles: number;
  changedFiles: string[];
  findings: PathHygieneFinding[];
  ioErrors: string[];
}

export interface PathHygieneValidationResult extends PathHygieneScanResult {
  schemaVersion: 1;
  targetRoot: string;
  valid: boolean;
  failingFindings: number;
}

export interface PathHygieneInput {
  projectRoot: string;
  scope?: "content" | "managed";
  paths?: string[];
  manifestPath?: string;
  includeSkills?: boolean;
  allowToken?: string;
}

export function validateProjectPathHygiene(input: PathHygieneInput): PathHygieneValidationResult {
  const targetRoot = realpathSync(path.resolve(input.projectRoot));
  const result = scanPathHygieneManifest({
    ...input,
    projectRoot: targetRoot,
    ...(input.manifestPath ? { manifestPath: input.manifestPath } : {}),
    ...(input.includeSkills !== undefined ? { includeSkills: input.includeSkills } : {}),
    ...(input.allowToken ? { allowToken: input.allowToken } : {}),
  });
  const failingFindings = failingPathHygieneFindings(result.findings).length;
  return {
    schemaVersion: 1,
    targetRoot,
    ...result,
    valid: failingFindings === 0 && result.ioErrors.length === 0,
    failingFindings,
  };
}

const TEXT_EXTENSIONS = new Set([".md", ".rst", ".txt"]);
const SKILL_TEXT_EXTENSIONS = new Set([
  ...TEXT_EXTENSIONS,
  ".json",
  ".py",
  ".toml",
  ".yaml",
  ".yml",
]);
const POSIX_HOME = /\/(?:Users|home)\/[^/\s`"'<>()\[\]{}]+(?:\/[^\s`"'<>()\[\]{}]+)*/g;
const WSL_HOME = /\/mnt\/[A-Za-z]\/Users\/[^/\s`"'<>()\[\]{}]+(?:\/[^\s`"'<>()\[\]{}]+)*/g;
const WINDOWS_HOME = /[A-Za-z]:\\Users\\[^\\\s`"'<>()\[\]{}]+(?:\\[^\s`"'<>()\[\]{}]+)*/g;
const MACHINE_TEMP = /\/(?:private\/)?var\/folders\/[^\s`"'<>()\[\]{}]+/g;
const MARKDOWN_LINK = /!?\[[^\]]+\]\(([^)\s]+)([^)]*)\)/g;

export function scanPathHygieneText(input: {
  file: string;
  text: string;
  repoRoot: string;
  allowToken?: string;
}): PathHygieneFinding[] {
  const allowToken = input.allowToken ?? PATH_HYGIENE_ALLOW_TOKEN;
  const lines = input.text.split(/\r?\n/);
  const findings: PathHygieneFinding[] = [];
  for (const [index, line] of lines.entries()) {
    const allowLine = [line, ...(index > 0 ? [lines[index - 1]!] : [])]
      .find((candidate) => candidate.includes(allowToken));
    const allowed = allowLine !== undefined;
    const reason = allowLine
      ? allowLine.split(allowToken, 2)[1]!.trim().replace(/^[-:<>\s]+|[-:<>\s]+$/g, "") ||
        "allow comment present"
      : null;
    const seen = new Set<string>();
    const occupied: Array<[number, number]> = [];
    const add = (
      kind: PathHygieneFindingKind,
      match: string,
      column: number,
      suggestion: string | null,
      autoFixable: boolean,
    ) => {
      const key = `${kind}:${column}:${match}`;
      if (seen.has(key)) return;
      seen.add(key);
      findings.push({
        file: input.file,
        line: index + 1,
        column: column + 1,
        kind,
        match,
        suggestion,
        autoFixable,
        allowed,
        reason,
      });
    };

    const normalizedRoot = input.repoRoot.replace(/[\\/]+$/, "") || input.repoRoot;
    for (let position = line.indexOf(normalizedRoot); position >= 0; position = line.indexOf(normalizedRoot, position + 1)) {
      const tail = line.slice(position + normalizedRoot.length).match(/^[^\s`"'<>()\[\]{}]*/)?.[0] ?? "";
      if (tail && !tail.startsWith("/") && !tail.startsWith("\\")) continue;
      if (position > 0 && /[^\s`"'(<>=]/.test(line[position - 1]!)) continue;
      const match = `${normalizedRoot}${tail}`;
      add(
        "repo_root_absolute_path",
        match,
        position,
        repositorySuggestion(normalizedRoot, match, markdownDestinationAt(line, position, position + match.length), input.file),
        true,
      );
      occupied.push([position, position + match.length]);
    }
    const addPattern = (
      pattern: RegExp,
      kind: PathHygieneFindingKind,
      suggestion: (match: string) => string | null,
    ) => collectRegex(line, pattern, (match, column) => {
      if (occupied.some(([start, end]) => start <= column && column < end)) return;
      add(kind, match, column, suggestion(match), false);
      occupied.push([column, column + match.length]);
    });
    addPattern(WSL_HOME, "wsl_user_home_path", homeSuggestion);
    addPattern(WINDOWS_HOME, "windows_user_home_path", homeSuggestion);
    addPattern(POSIX_HOME, "posix_user_home_path", homeSuggestion);
    addPattern(MACHINE_TEMP, "macos_temp_path", tempSuggestion);
    collectRegex(line, MARKDOWN_LINK, (_whole, column, groups) => {
      const destination = groups[0]!;
      const destinationColumn = column + line.slice(column).indexOf(destination);
      if (
        destination.startsWith("/") &&
        !destination.startsWith("//") &&
        !occupied.some(([start, end]) => start <= destinationColumn && destinationColumn < end)
      ) {
        add(
          "absolute_markdown_link_destination",
          destination,
          destinationColumn,
          destination.startsWith(normalizedRoot)
            ? repositorySuggestion(normalizedRoot, destination, true)
            : destination.startsWith("/")
              ? destination.slice(1)
              : homeSuggestion(destination),
          false,
        );
        occupied.push([destinationColumn, destinationColumn + destination.length]);
      }
    });
  }
  return findings.sort((left, right) =>
    left.line - right.line || left.column - right.column || compareCodeUnits(left.kind, right.kind),
  );
}

export function scanPathHygieneManifest(input: PathHygieneInput): PathHygieneScanResult {
  const projectRoot = realpathSync(path.resolve(input.projectRoot));
  if (input.paths && (input.scope === "managed" || input.manifestPath !== undefined)) {
    throw new Error("--path cannot be combined with managed scope or a legacy manifest.");
  }
  if (input.scope === "content" && input.manifestPath !== undefined) {
    throw new Error("Content scope cannot use a legacy manifest.");
  }
  // The public name remains compatible. Local manifests are read only when
  // explicitly selected as legacy inventory, never as installation authority.
  let inventorySource: PathHygieneScanResult["inventorySource"] = "content";
  let inventoryNotice: string | undefined;
  let inventory: { files?: unknown; skillFiles?: unknown } | null = null;
  if (input.manifestPath !== undefined) {
    const absolute = path.resolve(projectRoot, input.manifestPath);
    const relative = path.relative(projectRoot, absolute).split(path.sep).join("/");
    if (!isSafeManifestPath(relative)) throw new Error("Legacy inventory must stay inside the project.");
    assertManagedPathHasNoSymlinks(projectRoot, relative);
    const value: unknown = JSON.parse(readFileSync(absolute, "utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("Legacy inventory must be a JSON object.");
    }
    inventory = value as { files?: unknown; skillFiles?: unknown };
    inventorySource = "legacy-manifest";
  } else if (input.scope === "managed") {
    inventory = readInstallationManifest(projectRoot);
    if (!inventory) throw new Error("Managed installation inventory is unavailable. Use content scope to check local docs.");
    inventorySource = "store";
  }
  const paths = new Set<string>();
  if (inventory) {
    const skillPaths = new Set<string>();
    collectManifestPaths(skillPaths, inventory.skillFiles);
    collectManifestPaths(paths, inventory.files);
    for (const skillPath of skillPaths) paths.delete(skillPath);
    if (input.includeSkills) {
      for (const skillPath of skillPaths) {
        if (!path.isAbsolute(skillPath)) paths.add(skillPath);
      }
    }
  } else {
    inventoryNotice = "Checked local content only. This is not installation evidence.";
    collectContentPaths(projectRoot, paths, Boolean(input.includeSkills), input.paths);
  }
  const findings: PathHygieneFinding[] = [];
  const ioErrors: string[] = [];
  let checkedFiles = 0;
  for (const relativePath of [...paths].sort(compareCodeUnits)) {
    const extension = path.posix.extname(relativePath).toLowerCase();
    const accepted = input.includeSkills
      ? SKILL_TEXT_EXTENSIONS.has(extension)
      : TEXT_EXTENSIONS.has(extension);
    if (!accepted || isProtectedContentPath(relativePath)) continue;
    if (!isSafeManifestPath(relativePath)) {
      ioErrors.push(`${relativePath}: inventory path is not repository-relative POSIX.`);
      continue;
    }
    try {
      assertManagedPathHasNoSymlinks(projectRoot, relativePath);
      const absolutePath = path.join(projectRoot, ...relativePath.split("/"));
      if (!existsSync(absolutePath)) {
        ioErrors.push(`missing managed file: ${relativePath}`);
        continue;
      }
      if (!lstatSync(absolutePath).isFile()) {
        ioErrors.push(`cannot read ${relativePath}: expected a regular text file`);
        continue;
      }
      checkedFiles += 1;
      findings.push(
        ...scanPathHygieneText({
          file: relativePath,
          text: readFileSync(absolutePath, "utf8"),
          repoRoot: projectRoot,
          allowToken: input.allowToken,
        }),
      );
    } catch (error) {
      ioErrors.push(`${relativePath}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { inventorySource, ...(inventoryNotice ? { inventoryNotice } : {}), checkedFiles, changedFiles: [], findings, ioErrors };
}

export function failingPathHygieneFindings(
  findings: readonly PathHygieneFinding[],
): PathHygieneFinding[] {
  return findings.filter((finding) => !finding.allowed);
}

export function fixRepositoryRootPaths(text: string, repoRoot: string, file = "README.md", allowToken?: string): string {
  const findings = scanPathHygieneText({ file, text, repoRoot, allowToken })
    .filter(finding => finding.autoFixable && !finding.allowed);
  const lines = text.split(/(\r?\n)/);
  for (const finding of findings.reverse()) {
    const index = (finding.line - 1) * 2;
    const line = lines[index]!;
    lines[index] = line.slice(0, finding.column - 1) + finding.suggestion + line.slice(finding.column - 1 + finding.match.length);
  }
  return lines.join("");
}

export interface PathHygieneRepairResult extends PathHygieneValidationResult {
  dryRun: boolean;
  proposedChanges: Array<{ file: string; before: string; after: string }>;
}

export function repairProjectPathHygiene(input: PathHygieneInput & { apply?: boolean }): PathHygieneRepairResult {
  const result = validateProjectPathHygiene(input);
  const proposedChanges = [...new Set(result.findings.filter(f => f.autoFixable && !f.allowed).map(f => f.file))].map(file => {
    assertManagedPathHasNoSymlinks(result.targetRoot, file);
    const before = readFileSync(path.join(result.targetRoot, file), "utf8");
    return { file, before, after: fixRepositoryRootPaths(before, result.targetRoot, file, input.allowToken) };
  }).filter(change => change.before !== change.after);
  if (!input.apply || result.ioErrors.length) return { ...result, dryRun: !input.apply, proposedChanges };
  const manifest = proposedChanges.length && existsSync(getStoreDatabasePath(resolveStoreRoot())) ? readInstallationManifest(result.targetRoot) : null;
  if (manifest && proposedChanges.some(change => manifest.files[change.file])) assertInstalledAssetsCompatible(result.targetRoot);
  const check = (change: typeof proposedChanges[number]) => {
    assertManagedPathHasNoSymlinks(result.targetRoot, change.file);
    if (readFileSync(path.join(result.targetRoot, change.file), "utf8") !== change.before) throw new Error("Content changed before repair: " + change.file);
  };
  proposedChanges.forEach(check);
  const changedFiles: string[] = [];
  for (const change of proposedChanges) {
    try {
      check(change);
      writeFileSync(path.join(result.targetRoot, change.file), change.after);
      changedFiles.push(change.file);
    } catch (error) {
      return { ...result, valid: false, ioErrors: [String(error)], changedFiles, dryRun: false, proposedChanges };
    }
  }
  return { ...validateProjectPathHygiene(input), changedFiles, dryRun: false, proposedChanges };
}

function collectRegex(
  line: string,
  pattern: RegExp,
  collect: (match: string, column: number, groups: string[]) => void,
): void {
  pattern.lastIndex = 0;
  for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
    collect(match[0], match.index, match.slice(1));
    if (match[0].length === 0) pattern.lastIndex += 1;
  }
}

function repositorySuggestion(root: string, matched: string, inLink = false, file = "README.md"): string {
  const relative = matched.slice(root.length).replace(/^[/\\]+/, "").replace(/\\/g, "/");
  if (inLink) {
    const suffix = relative.search(/[?#]/);
    const target = suffix < 0 ? relative : relative.slice(0, suffix);
    return (path.posix.relative(path.posix.dirname(file), target || ".") || ".") + (suffix < 0 ? "" : relative.slice(suffix));
  }
  if (relative.length === 0) return ".";
  return `./${relative}`;
}

function homeSuggestion(value: string): string {
  const normalized = value.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  const userIndex = segments.findIndex((segment) => segment === "Users" || segment === "home");
  const tail = userIndex >= 0 ? segments.slice(userIndex + 2).join("/") : "";
  const separator = value.includes("\\") ? "\\" : "/";
  return tail ? `<user-home>${separator}${tail.replace(/\//g, separator)}` : "<user-home>";
}

function tempSuggestion(value: string): string {
  const match = value.match(/^\/(?:private\/)?var\/folders\/[^/]+\/[^/]+\/(.*)$/);
  return match?.[1] ? `<temp-dir>/${match[1]}` : "<temp-dir>/...";
}

function markdownDestinationAt(line: string, start: number, end: number): boolean {
  MARKDOWN_LINK.lastIndex = 0;
  for (let match = MARKDOWN_LINK.exec(line); match; match = MARKDOWN_LINK.exec(line)) {
    const destination = match[1]!;
    const destinationStart = match.index + match[0].indexOf(destination);
    if (destinationStart <= start && end <= destinationStart + destination.length) return true;
  }
  return false;
}

const DEFAULT_CONTENT_ROOTS = ["README.md", "AGENTS.md", "CLAUDE.md", "docs", ".make-docs/system"];
// Include the retired root only to inspect existing content during migration.
const SKILL_CONTENT_ROOTS = [".make-docs/agentics/skills", ".agents/skills", ".claude/skills", ".codex/skills"];
const EXCLUDED_CONTENT_DIRECTORIES = new Set([".git", ".backup", "node_modules", "__pycache__", ".venv"]);

export function isProtectedContentPath(relativePath: string): boolean {
  const parts = relativePath.split("/");
  return parts.some(part => EXCLUDED_CONTENT_DIRECTORIES.has(part)) ||
    relativePath === ".make-docs/manifest.json" ||
    parts.some((part, index) => part === ".make-docs" &&
      // W30 R0 P2 T10: `.make-docs/factory/` holds generated copies that Make Docs never reads as input.
      ["state", "backup", "conflicts", "archive", "factory"].includes(parts[index + 1]));
}

/** Select readable content only. This does not mint or infer managed ownership. */
function collectContentPaths(projectRoot: string, paths: Set<string>, includeSkills: boolean, selected?: string[]): void {
  const visit = (relativePath: string): void => {
    if (isProtectedContentPath(relativePath)) return;
    const absolute = path.join(projectRoot, ...relativePath.split("/"));
    if (!existsSync(absolute)) return;
    // Check every component so a symlinked content root is skipped as well.
    let component = projectRoot;
    for (const part of relativePath.split("/")) {
      component = path.join(component, part);
      if (lstatSync(component).isSymbolicLink()) return;
    }
    const stat = lstatSync(absolute);
    if (stat.isFile()) { paths.add(relativePath); return; }
    if (!stat.isDirectory()) return;
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || (!includeSkills && entry.name === "skills")) continue;
      visit(path.posix.join(relativePath, entry.name));
    }
  };
  const roots = selected?.map(value => {
    if (value.split("/").includes("..")) throw new Error(`Invalid content path: ${value}`);
    return path.posix.normalize(value).replace(/\/$/, "") || "/";
  });
  for (const root of roots ?? []) {
    if (!isSafeManifestPath(root) || isProtectedContentPath(root)) throw new Error(`Invalid content path: ${root}`);
    assertManagedPathHasNoSymlinks(projectRoot, root);
    if (!existsSync(path.join(projectRoot, root))) throw new Error(`Content path not found: ${root}`);
  }
  for (const root of [...(roots ?? DEFAULT_CONTENT_ROOTS), ...(includeSkills ? SKILL_CONTENT_ROOTS : [])]) visit(root);
}

function collectManifestPaths(paths: Set<string>, value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string") paths.add(item);
      else if (
        typeof item === "object" &&
        item !== null &&
        typeof (item as { path?: unknown }).path === "string"
      ) {
        paths.add((item as { path: string }).path);
      }
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    for (const item of Object.keys(value)) paths.add(item);
  }
}

function isSafeManifestPath(value: string): boolean {
  return (
    value.length > 0 &&
    !value.includes("\\") &&
    !/^[A-Za-z]:/.test(value) &&
    !path.posix.isAbsolute(value) &&
    path.posix.normalize(value) === value &&
    !value.startsWith("../") &&
    value !== ".."
  );
}

function compareCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
