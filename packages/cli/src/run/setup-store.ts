import { readFileSync } from "node:fs";
import { stdin as input, stdout as output } from "node:process";
import { confirm, isCancel } from "@clack/prompts";
import { createExecutionContext, type CliOperationLaunch } from "../operations/context";
import { invokeOperation } from "../operations/registry";
import { OperationError } from "../operations/types";
import { formatBytes, type StoreCheckReport, type StoreCleanReport, type StoreMaintenanceRuleReport } from "../store/maintenance";

export const SETUP_STORE_HELP = [
  "Usage: make-docs setup store check [--installations [--confirmations FILE]] [--json]",
  "       make-docs setup store clean [--yes] [--dry-run] [--json]",
  "",
  "Check reads the Make Docs Store and changes nothing. It shows what each fixed",
  "rule would remove, the items that need your decision, and the crash leftovers",
  "that block this computer. It also reads a Store that was changed outside Make Docs.",
  "",
  "Clean backs up the Store under ~/.make-docs/backup/ and keeps the three newest",
  "backups. Then it removes only what the fixed rules prove, in one transaction,",
  "shrinks the file, and tells you how to restore the backup.",
  "Check also lists the hook run files in the Store folder. Clean removes the run",
  "files of a project only when the folder of that project is gone and the folder",
  "that held it is still there. These small files go with no backup. When a project",
  "went with the folder that held it, or its drive is not connected, its run files stay.",
  "An interactive run asks once. A non-interactive run needs --yes.",
  "--dry-run shows what clean would do and changes nothing.",
  "",
  "Run these commands yourself in a terminal. An agent uses the setup_store_check",
  "and setup_store_clean MCP tools instead; they are not native command rules.",
  "",
].join("\n");

export function renderStoreCheck(report: StoreCheckReport, options: { hookRunFiles?: boolean } = {}): string {
  const lines = [`Store check: ${report.summary}`];
  lines.push(`Store: ${report.store.databasePath} (schema ${report.store.schemaVersion}, ${formatBytes(report.store.sizeBytes)}).`);
  for (const note of report.notes) lines.push(`Note: ${note}`);
  lines.push("", "Fixed rules:");
  for (const rule of report.rules) lines.push(...renderRule(rule));
  if (report.decisions.length > 0) {
    lines.push("", "Needs your decision (never removed by a rule):");
    for (const item of report.decisions) lines.push(`  ${item.id} ${item.title}: ${item.reason}`, `    Next: ${item.nextAction}`);
  }
  if (report.leftovers.length > 0) {
    lines.push("", "Crash leftovers that block this computer:");
    for (const leftover of report.leftovers) {
      lines.push(`  ${leftover.id} ${leftover.key}: ${leftover.title}. ${leftover.why}`);
      lines.push(`    It blocks: ${leftover.blocks}`);
      lines.push(`    ${leftover.clearedByClean ? "Clean clears it." : "Clean does not clear it."} Next: ${leftover.nextAction}`);
    }
  }
  if (report.gitHookRecords.length > 0) {
    lines.push("", "Git hook records (kept; no rule removes them):");
    for (const record of report.gitHookRecords) {
      lines.push(`  ${record.key}: the Make Docs blocks of ${record.hooks.join(", ")} in the clone with the git folder ${record.gitCommonDir}. ${record.checkouts} checkout${record.checkouts === 1 ? "" : "s"} selected them.${record.gitFolderExists ? "" : " That git folder is gone."}`);
      lines.push(`    Next: ${record.nextAction}`);
    }
  }
  if (report.hookRunFiles.length > 0 && options.hookRunFiles !== false) {
    lines.push("", "Hook run files (clean removes one only when its project folder is gone):");
    for (const file of report.hookRunFiles) {
      lines.push(`  ${file.outcome === "act" ? "Remove" : file.outcome === "skip" ? "Skip" : "Keep"}: ${file.path} (${formatBytes(file.bytes)}). ${file.reason}`);
    }
  }
  lines.push("", `Next: ${report.nextAction}`, "");
  return lines.join("\n");
}

function renderHookRunRemoval(report: StoreCleanReport): string[] {
  const lines: string[] = [];
  if (report.hookRunFiles.removed.length > 0) {
    lines.push("", "Hook run files that clean removed:");
    for (const file of report.hookRunFiles.removed) lines.push(`  ${file.path}. ${file.reason}`);
  }
  if (report.hookRunFiles.kept.length > 0) {
    lines.push("", "Hook run files that clean kept:");
    for (const file of report.hookRunFiles.kept) lines.push(`  ${file.path}. ${file.reason}`);
  }
  return lines;
}

function renderRule(rule: StoreMaintenanceRuleReport): string[] {
  const state = rule.state === "active" ? "" : " (not on yet)";
  const head = rule.act.rows > 0
    ? `would remove or trim ${rule.act.rows} row${rule.act.rows === 1 ? "" : "s"} (about ${formatBytes(rule.act.bytes)})`
    : "would remove nothing";
  const lines = [`  ${rule.id} ${rule.title}${state}: ${head}.${rule.kept > 0 ? ` Keeps ${rule.kept}.` : ""}${rule.skipped.rows > 0 ? ` Skips ${rule.skipped.rows}.` : ""}`];
  for (const row of rule.act.entries) lines.push(`    Remove: ${row.key}${row.reason ? ` (${row.reason})` : ""}`);
  if (rule.act.more > 0) lines.push(`    ...and ${rule.act.more} more.`);
  for (const row of rule.skipped.entries) lines.push(`    Skip: ${row.key}: ${row.reason ?? "no reason given"}`);
  if (rule.skipped.more > 0) lines.push(`    ...and ${rule.skipped.more} more skipped.`);
  return lines;
}

export function renderStoreClean(report: StoreCleanReport): string {
  const lines = [`Store clean: ${report.summary}`, `Store: ${report.databasePath}.`];
  if (!report.dryRun && report.backup) {
    lines.push("", "Each rule:");
    for (const rule of report.rules) {
      const state = rule.state === "active" ? "" : " (not on yet)";
      lines.push(`  ${rule.id} ${rule.title}${state}: ${rule.changed} row${rule.changed === 1 ? "" : "s"} (about ${formatBytes(rule.bytes)}).${rule.skipped.rows > 0 ? ` Skipped ${rule.skipped.rows}.` : ""}`);
      for (const row of rule.skipped.entries) lines.push(`    Skip: ${row.key}: ${row.reason ?? "no reason given"}`);
      if (rule.skipped.more > 0) lines.push(`    ...and ${rule.skipped.more} more skipped.`);
    }
    lines.push("", `Space: ${formatBytes(report.space.beforeBytes)} before, ${formatBytes(report.space.afterBytes)} after, ${formatBytes(report.space.freedBytes)} freed.`);
    lines.push(`Backup: ${report.backup.path}`);
    if (report.backup.removedOldBackups.length > 0) lines.push(`Removed older backups: ${report.backup.removedOldBackups.join(", ")}`);
    lines.push("", "To restore this backup:");
    report.restore.forEach((step, index) => lines.push(`  ${index + 1}. ${step}`));
    lines.push(...renderHookRunRemoval(report));
  } else {
    // A dry run or a clean with nothing to prove shows the check. Its summary,
    // Store line, and next action are already above or below, so each is stated once.
    // After a real clean the lists of what clean removed and kept stand in the place of the plan of the check.
    const check = renderStoreCheck(report.check, { hookRunFiles: report.dryRun }).trimEnd().split("\n").slice(1);
    if (check.at(-1)?.startsWith("Next: ")) check.pop();
    while (check.at(-1) === "") check.pop();
    lines.splice(1, 1, ...check);
    if (!report.dryRun) lines.push(...renderHookRunRemoval(report));
  }
  lines.push("", `Next: ${report.nextAction}`, "");
  return lines.join("\n");
}

/** `make-docs setup store check|clean` (PRD 39 R-STORE-CMD-3, R-STORE-CMD-4). */
export async function runSetupStoreCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  const [verb, ...args] = argv;
  // `setup store check --help` and `setup store clean --help` are answered by the leaf help (W33 R0 P5).
  if (!verb || verb === "--help" || verb === "-h") {
    output.write(SETUP_STORE_HELP);
    return;
  }
  if (verb !== "check" && verb !== "clean") throw new OperationError(`Unknown setup store command: ${verb}. Use check or clean.`);
  let json = false, yes = false, dryRun = false;
  const seen = new Set<string>();
  let installations = false;
  let confirmations: unknown;
  while (args.length) {
    const arg = args.shift()!;
    if (seen.has(arg)) throw new OperationError(`Option ${arg} can be given only once.`);
    seen.add(arg);
    if (arg === "--json") json = true;
    else if (arg === "--installations" && verb === "check") installations = true;
    else if (arg === "--confirmations" && verb === "check") {
      const file = args.shift();
      if (!file) throw new OperationError("Supply a JSON file after --confirmations.");
      try { confirmations = JSON.parse(readFileSync(file, "utf8")); }
      catch { throw new OperationError("Cannot read the confirmations file as JSON."); }
    }
    else if (arg === "--yes" && verb === "clean") yes = true;
    else if (arg === "--dry-run" && verb === "clean") dryRun = true;
    else throw new OperationError(`Unexpected argument for setup store ${verb}: ${arg}.`);
  }
  const context = (writesAllowed: boolean, planOnly: boolean) => createExecutionContext({
    surface: "cli",
    route: launch.route,
    callerIdentityRaw: launch.callerIdentityRaw,
    callerReference: launch.callerReference,
    writesAllowed,
    dryRun: planOnly,
  });
  if (verb === "check") {
    if (confirmations !== undefined && !installations) throw new OperationError("--confirmations requires --installations.");
    if (installations) {
      const report = await invokeOperation("setup.store.check", { installations, confirmations }, context(false, false));
      output.write(JSON.stringify(report.value, null, 2) + "\n");
      return;
    }
    const report = (await invokeOperation("setup.store.check", {}, context(false, false))).value as unknown as StoreCheckReport;
    output.write(json ? `${JSON.stringify(report, null, 2)}\n` : renderStoreCheck(report));
    return;
  }
  const interactive = !yes && !dryRun && !json && Boolean(input.isTTY && output.isTTY);
  if (interactive) {
    const preview = (await invokeOperation("setup.store.clean", { yes: false }, context(true, true))).value as unknown as StoreCleanReport;
    output.write(renderStoreCheck(preview.check));
    const rows = preview.check.totals.actRows;
    const runFiles = preview.check.totals.hookRunFiles;
    if (rows === 0 && runFiles === 0) {
      output.write("Clean has nothing to remove. Nothing was changed.\n");
      return;
    }
    const answer = await confirm({
      message: rows > 0 && runFiles > 0
        ? `Back up the Store, remove or trim ${rows} row(s), and remove ${runFiles} hook run file entr${runFiles === 1 ? "y" : "ies"}?`
        : rows > 0
          ? `Back up the Store and remove or trim ${rows} row(s)?`
          : `Remove ${runFiles} hook run file entr${runFiles === 1 ? "y" : "ies"} of projects that are gone?`,
      initialValue: false,
      active: "Yes",
      inactive: "No",
      withGuide: true,
    });
    if (isCancel(answer) || !answer) {
      output.write("Clean stopped. Nothing was changed.\n");
      return;
    }
    yes = true;
  }
  const report = (await invokeOperation("setup.store.clean", { yes }, context(true, dryRun))).value as unknown as StoreCleanReport;
  output.write(json ? `${JSON.stringify(report, null, 2)}\n` : renderStoreClean(report));
}
