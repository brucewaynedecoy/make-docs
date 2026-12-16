import { lstatSync } from "node:fs";
import path from "node:path";
import { parseHarnessCallerIdentityArgument, verifyMakeDocsExecutable, type HarnessAccessPlan } from "../../harness-access/contract";
import { planCodexRuleUpdate } from "../../setup-system";
import { programOf } from "./copies";
import type { UpdatePlan } from "./plan";
import { SearchScope } from "./search-scope";

export interface AgentRepair {
  file: string;
  launch: string;
  replacement: string;
  fingerprint: string;
  sha256: string;
  limit: string | null;
}

// Setup owns the entire rules file. Even with a matching receipt, a different
// set of allowed commands needs a separate review. Only the program and the
// executable in its encoded caller identity may change.
function rulesWithoutExecutable(value: unknown, program: string): string[] {
  if (typeof value !== "string") throw new Error("Missing rules");
  return value.split("\n").map((line) => {
    if (!line.startsWith("prefix_rule(")) return line;
    const match = /^prefix_rule\(pattern = (\[.*\]), decision = "allow"\)$/.exec(line);
    if (!match) throw new Error("Unknown rule");
    const [file, flag, encoded, ...args] = JSON.parse(match[1]!);
    const { executable, ...identity } = parseHarnessCallerIdentityArgument(encoded);
    if (file !== program || executable.path !== program) throw new Error("Mixed launch paths");
    return JSON.stringify([flag, identity, ...args]);
  });
}

export function reviewAgentRepair(scope: SearchScope, store: string, repair: Omit<AgentRepair, "fingerprint" | "sha256">, version: string) {
  const { file, launch, replacement } = repair;
  if (scope.lstat(file)?.nlink !== 1 || scope.assertMayRun(replacement) !== replacement) return null;
  const executable = verifyMakeDocsExecutable({ executablePath: replacement });
  if (executable.path !== replacement || executable.packageVersion !== version) return null;
  let fingerprint: string | undefined;
  // Machine rules belong to their own directory. The working directory may contain the Store.
  const setup = planCodexRuleUpdate(scope.home, path.dirname(file), store, executable, (plan: HarnessAccessPlan) => {
    const [change] = plan.changes;
    if (plan.changes.length !== 1 || change?.action !== "update" || change.ownership !== "make-docs-owned"
        || path.resolve(scope.home, change.path) !== file) return;
    const before = rulesWithoutExecutable(change.beforeEntryValue, launch);
    const after = rulesWithoutExecutable(change.afterEntryValue, replacement);
    if (JSON.stringify(before) === JSON.stringify(after)) fingerprint = plan.reviewFingerprint;
  });
  if (!setup) return null;
  if (!fingerprint || !setup.changed || setup.status === "blocked") return null;
  // A missing parent is common after removing a Node installation. With a
  // search limit, refuse links instead of following them outside the limit.
  if (scope.limit) {
    if (!launch.startsWith(scope.limit + path.sep) || path.resolve(launch) !== launch) return null;
    let parent = scope.limit;
    for (const part of path.relative(parent, launch).split(path.sep).slice(0, -1)) {
      parent = path.join(parent, part);
      const stat = scope.lstat(parent);
      if (!stat) break;
      if (!stat.isDirectory()) return null;
    }
  }
  if (lstatSync(launch, { throwIfNoEntry: false })) return null;
  return { fingerprint, setup, sha256: executable.sha256 };
}

export function planAgentRepair(plan: UpdatePlan, scope: SearchScope, storeCopy: string): void {
  const file = path.join(scope.home, ".codex/rules/make-docs.rules");
  const problems = plan.agentEntryProblems.filter((entry) => entry.file === file);
  for (const entry of plan.agentEntryProblems) {
    if (entry.problem !== "missing" || !entry.launch) continue;
    if (entry.file !== file) {
      entry.reviewReason = "Setup needs to check the ownership and launch settings of this entry.";
      continue;
    }
    if (problems.length !== 1 || !path.isAbsolute(entry.launch) || !scope.covers(entry.launch)
        || (scope.env.CODEX_HOME && path.resolve(scope.env.CODEX_HOME) !== path.dirname(path.dirname(file)))) {
      entry.reviewReason = "The active Codex rules or their launch path are ambiguous.";
      continue;
    }
    entry.reviewReason = "Setup needs to confirm that command rules are selected and match their ownership receipt.";
    if (!plan.store.identity || !scope.realpath(file) || scope.lstat(entry.launch)) continue;
    try {
      // The setup verifier is anchored to this process's own package.
      // Never execute a different copy merely because its version matches.
      const replacement = process.argv[1] && scope.realpath(process.argv[1]);
      const candidates = plan.copies.filter((copy) => copy.owner === "npm" && copy.commandFile === "ok"
        && copy.action === "current" && copy.version === plan.version && programOf(scope, copy.packageRoot) === replacement);
      if (!replacement || candidates.length !== 1) {
        const npx = replacement && replacement.split(path.sep).includes("_npx");
        const upgrading = plan.copies.some(copy => copy.owner === "npm" && copy.action === "update");
        entry.reviewReason = npx
          ? "The rules need a permanent installation. A temporary npx copy can disappear."
            + (upgrading ? " After the npm upgrade succeeds, run `make-docs update` from the updated npm copy." : "")
          : "Only an up-to-date copy installed with npm can repair these rules. Make Docs could not verify this copy as one.";
        continue;
      }
      const repair = { file, launch: entry.launch, replacement, limit: scope.limit };
      const checked = reviewAgentRepair(scope, storeCopy, repair, plan.version);
      if (!checked) continue;
      plan.agentRepair = { ...repair, fingerprint: checked.fingerprint, sha256: checked.sha256 };
      delete entry.reviewReason;
    } catch { /* Never print native settings or Store errors. */ }
  }
}
