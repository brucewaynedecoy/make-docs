import { commandPathWord } from "../../project-folder-next-action";
import { remoteUpdateCommand } from "../invocation";
import type { CopyResult, ProjectCommit, ProjectResult, RenderEnd, UpdateOutcome } from "./apply-types";
import { behindGuidance, behindNote } from "./behind-guidance";
import type { UpdatePlan } from "./plan";
import type { PlannedProject } from "./projects";
import { agentEntryLines, count, finish, homePath, list, names, olderSkillLines, personRow, stepLines } from "./render";

/**
 * The end screen of `make-docs update` (W38 R0 P3; PRD 07 R-SETUP-CLI-43 and R-SETUP-CLI-46).
 * It takes the results as data and gives text. It reads nothing.
 *
 * A folder path is never in a command (PRD 39 R-RENDER-6). Each commit command names files from
 * the top folder of the repository, and the folder comes after it as text.
 */
export const renderEnd: RenderEnd = (outcome) => {
  // The command already sets the Store of this plan to its state after the run.
  const { plan } = outcome;
  const results = outcome.projects;
  const commits = commitsByRepository(results);
  const open = isOpen(outcome);
  const changed = outcome.agentRepair === "verified" || outcome.copies.some((copy) => copy.result === "updated") || outcome.store.result === "converted" || results.some((result) => result.result === "updated" || result.result === "recorded");
  const steps: string[][] = [];
  if (changed) steps.push(restartStep(outcome));
  if (commits.length > 0) steps.push(commitStep(plan, commits), otherComputersStep());
  return finish([
    ...(open ? openLines(plan, outcome) : [doneLine(plan, results)]),
    ...(!open && outcome.agentRepair === "verified" ? ["Repaired and verified the Codex command rules."] : []),
    ...(steps.length > 0 ? ["", "Do this now", ...steps.flatMap((lines, index) => lines.map((line, row) => row === 0 ? `  ${index + 1}. ${line}` : line === "" ? "" : `     ${line}`))] : []),
    "",
    ...(outcome.agentRepair === "failed" || outcome.agentRepair === "unconfirmed" ? [
      `Check the Codex command rules in ${homePath(plan, plan.agentRepair!.file)}.`,
      ...stepLines(plan, "setup system", "to review the rules and finish any interrupted repair."),
    ] : []),
    ...needsYouLines(plan, outcome),
    "",
    // The command needs a project with no open change, so a project that did not finish is not named.
    ...olderSkillLines(plan, plan.projects.filter((project) => !results.some((result) => result.project === project && ["failed", "skipped", "not-run"].includes(result.result)))),
    "",
    "Projects that are not in this list: Make Docs does not search the disk.",
    ...stepLines(plan, "setup", "in the folder of such a project to add it.").map((line) => `  ${line}`),
    "",
    `You can run \`${plan.invocation.command} update\` again at any time. It does only what is left.`,
  ]);
};

/** Work of the approved plan that this run did not do. */
function isOpen(outcome: UpdateOutcome): boolean {
  return outcome.stopped || (outcome.agentRepair !== undefined && outcome.agentRepair !== "verified")
    || outcome.copies.some((copy) => ["failed", "unknown", "not-run"].includes(copy.result))
    || ["blocked", "failed", "not-run"].includes(outcome.store.result)
    || outcome.projects.some((result) => ["failed", "not-run"].includes(result.result));
}

function workWords(results: readonly ProjectResult[]): string[] {
  const updated = results.filter((result) => result.result === "updated").length;
  const recorded = results.filter((result) => result.result === "recorded").length;
  const skipped = results.filter((result) => result.result === "skipped").length;
  return [
    ...(updated > 0 ? [`${count(updated, "project is", "projects are")} updated.`] : []),
    ...(recorded > 0 ? [`The ${recorded === 1 ? "record of 1 project is" : `records of ${recorded} projects are`} updated.`] : []),
    ...(skipped > 0 ? [`${count(skipped, "project", "projects")} changed after the screen, so this run skipped ${skipped === 1 ? "it" : "them"}.`] : []),
  ];
}

function doneLine(plan: UpdatePlan, results: readonly ProjectResult[]): string {
  return ["Done.", ...(plan.copies.length > 0 ? [`Make Docs ${plan.version} is on this computer.`] : []), ...workWords(results)].join(" ");
}

/** Done, failed, and not run, each in its own list. */
function openLines(plan: UpdatePlan, outcome: UpdateOutcome): string[] {
  const projects = (...kinds: ProjectResult["result"][]): PlannedProject[] => outcome.projects.filter((result) => kinds.includes(result.result)).map((result) => result.project);
  const copies = (...kinds: CopyResult["result"][]): string[] => outcome.copies.filter((copy) => kinds.includes(copy.result)).map((copy) => homePath(plan, copy.copy.path));
  const row = (title: string, values: readonly string[]): string[] => values.length > 0 ? [`    ${title}: ${values.join(", ")}`] : [];
  const projectRow = (title: string, values: readonly PlannedProject[]): string[] => values.length > 0 ? [`    ${title}: ${names(values)}`] : [];
  const { store } = outcome;
  const group = (title: string, lines: string[]): string[] => lines.length > 0 ? [`  ${title}`, ...lines] : [];
  return [
    `${outcome.stopped ? "You stopped the run." : "Not finished."} What is done stays done.`,
    ...group("Done", [
      ...(outcome.agentRepair === "verified" ? ["    Repaired and verified the Codex command rules."] : []),
      ...row(`Make Docs ${plan.version}`, copies("updated", "current")),
      ...(store.result === "converted" ? ["    The Store has the new format."] : []),
      ...projectRow("Projects updated", projects("updated")),
      ...projectRow("Records of projects updated", projects("recorded")),
      ...projectRow("Projects that were done already", projects("unchanged")),
    ]),
    ...group("Failed", [
      ...(outcome.agentRepair === "unconfirmed" ? ["    Codex rules may have changed. Make Docs could not confirm the change and its receipt."] : []),
      ...(outcome.agentRepair === "failed" ? ["    Codex command rule repair"] : []),
      ...row("Make Docs copies", copies("failed", "unknown")),
      ...(store.result === "failed" || store.result === "blocked" ? ["    The change of the Store"] : []),
      ...projectRow("Projects", projects("failed")),
    ]),
    ...group("Not changed, because something is different now", projectRow("Projects", projects("skipped"))),
    ...group("Not run", [
      ...(outcome.agentRepair === "not-run" ? [
        "    Codex command rule repair",
        `      Settings file: ${homePath(plan, plan.agentRepair!.file)}`,
        `      Missing: ${homePath(plan, plan.agentRepair!.launch)}`,
        ...(outcome.stopped ? ["      You stopped the run before the repair. Run the update again when you are ready."]
          : outcome.agentRepairBlockers?.length
            ? outcome.agentRepairBlockers.flatMap(({ text, nextAction }) => [`      ${homePath(plan, text)}`, `      ${homePath(plan, nextAction)}`])
            : ["      The Store is not ready. Follow the Store steps below, then run the update again."]),
      ] : []),
      ...row("Make Docs copies", copies("not-run")),
      ...(store.result === "not-run" ? ["    The change of the Store"] : []),
      ...projectRow("Projects", projects("not-run")),
    ]),
    `Follow the steps below. Then run \`${plan.invocation.command} update\` again. It continues from here.`,
  ];
}

function restartStep(outcome: UpdateOutcome): string[] {
  const usedBy = new Set(outcome.plan.copies.flatMap((copy) => copy.usedBy));
  if (outcome.agentRepair === "verified") usedBy.add("Codex");
  const agents = [...usedBy].sort();
  return [`Restart your agent apps${agents.length > 0 ? ` (${list(agents)})` : ""}. Open sessions still use the old version.`];
}

interface RepositoryCommit extends ProjectCommit { projects: string[] }

/** One commit for each Git work folder, also when it holds several projects. */
function commitsByRepository(results: readonly ProjectResult[]): RepositoryCommit[] {
  const commits = new Map<string, RepositoryCommit>();
  for (const result of results) {
    if (!result.commit) continue;
    const known = commits.get(result.commit.repository);
    if (!known) commits.set(result.commit.repository, { ...result.commit, projects: [result.project.name] });
    else {
      known.projects.push(result.project.name);
      for (const key of ["files", "add", "ownText", "ignored"] as const) known[key] = [...new Set([...known[key], ...result.commit[key]])].sort();
    }
  }
  return [...commits.values()].sort((left, right) => left.repository.localeCompare(right.repository));
}

const commitMessage = (plan: UpdatePlan): string => `Update Make Docs to ${plan.version}`;

function commitStep(plan: UpdatePlan, commits: readonly RepositoryCommit[]): string[] {
  const lines = [
    ...behindGuidance(commits.filter((commit) => commit.files.length > 0), "person"),
    "Save the change in Git. Make Docs does not commit. Each command names only the files that this run changed.",
    "The old files are also in `.make-docs/backup` of each project. You do not have to commit that folder.",
  ];
  // Repositories with the same command share one block. Each folder still gets its own command run.
  const blocks = new Map<string, { command: string[]; commits: RepositoryCommit[] }>();
  for (const commit of commits.filter((entry) => entry.files.length > 0)) {
    const command = commitCommand(plan, commit);
    const key = command.join("\n");
    blocks.set(key, { command, commits: [...(blocks.get(key)?.commits ?? []), commit] });
  }
  for (const block of blocks.values()) {
    lines.push("", block.commits.length === 1 ? "Go to this folder:" : "Do this in each of these folders:");
    for (const commit of block.commits) {
      lines.push(`  ${homePath(plan, commit.repository)}`);
      for (const note of commitNotes(commit)) lines.push(`    ${note}`);
    }
    lines.push(`${block.commits.length === 1 ? "Run" : "In each one, run"}:`, ...block.command.map((line) => `  ${line}`));
  }
  const hidden = commits.filter((commit) => commit.ignored.length > 0);
  for (const commit of hidden) lines.push("", `Git ignores ${list(commit.ignored)} here, so there is nothing to commit for ${commit.ignored.length === 1 ? "it" : "them"}:`, `  ${homePath(plan, commit.repository)}`);
  if (blocks.size > 0) lines.push("", ...agentText(plan, commits.filter((commit) => commit.files.length > 0)));
  return lines;
}

function commitNotes(commit: RepositoryCommit): string[] {
  const whole = commit.ownText.filter((file) => commit.add.includes(file));
  const own = commit.ownText.filter((file) => !commit.add.includes(file));
  return [
    ...(commit.branch === null ? ["No branch is open here. Open a branch before you commit."] : []),
    ...behindNote(commit),
    ...(own.length > 0 ? [`Careful: ${list(own)} also ${own.length === 1 ? "has" : "have"} your own text that is not committed. This command commits it too.`] : []),
    ...(whole.length > 0 ? [`Careful: ${list(whole)} ${whole.length === 1 ? "was" : "were"} here before, but Git does not have ${whole.length === 1 ? "it" : "them"} yet. This command commits the whole file, also your own text.`] : []),
  ];
}

/** A file name that a shell can change is not in the command. It comes after it as text (R-RENDER-6). */
function commitCommand(plan: UpdatePlan, commit: RepositoryCommit): string[] {
  const word = (file: string): string | null => file.startsWith(":") ? null : commandPathWord(file);
  const unsafe = commit.files.filter((file) => word(file) === null);
  const files = (values: readonly string[]): string => [...values.flatMap((file) => word(file) ?? []), ...(values.some((file) => word(file) === null) ? ["<file>"] : [])].join(" ");
  return [
    ...(commit.add.length > 0 ? [`git add -- ${files(commit.add)}`] : []),
    `git commit -m "${commitMessage(plan)}" -- ${files(commit.files)}`,
    ...(unsafe.length > 0 ? ["Put each of these names in the place of <file>. Each line is one name:", ...unsafe.map((file) => `  ${file}${commit.add.includes(file) ? "   (new)" : ""}`)] : []),
  ];
}

function agentText(plan: UpdatePlan, commits: readonly RepositoryCommit[]): string[] {
  return [
    "Or paste this text to your agent:",
    ...behindGuidance(commits, "agent").map((line) => `  ${line}`),
    `  Commit the Make Docs update. Make one commit in each folder below, with the message "${commitMessage(plan)}". Commit only the files that I name, and keep all other changes as they are. Use \`git add\` first for a file that is new. Do not push.`,
    ...commits.flatMap((commit) => [
      `  Folder: ${homePath(plan, commit.repository)}`,
      ...(commit.files.every((file) => commandPathWord(file) !== null)
        ? [`    Files: ${commit.files.map((file) => `${file}${commit.add.includes(file) ? " (new)" : ""}`).join(", ")}`]
        : ["    Files, one on each line:", ...commit.files.map((file) => `      ${file}${commit.add.includes(file) ? "   (new)" : ""}`)]),
      ...(commit.branch === null ? ["    No branch is open here. Ask me which branch to use."] : []),
      ...behindNote(commit).map((line) => `    ${line}`),
      ...(commit.ownText.length > 0 ? [`    ${list(commit.ownText)} also ${commit.ownText.length === 1 ? "has" : "have"} my own text. Ask me before you commit ${commit.ownText.length === 1 ? "it" : "them"}.`] : []),
    ]),
  ];
}

function otherComputersStep(): string[] {
  return [`Push the commits. On your other computers, run \`git pull\` in these projects first. Then run \`${remoteUpdateCommand}\` there.`];
}

/** Each copy, the Store, and each project that the person must look at: one reason and one next step. */
/** The facts that setup shows after the same change (R-SETUP-CLI-43). */
function storeChangeLines(plan: UpdatePlan, store: UpdateOutcome["store"], section: (...text: string[]) => void): void {
  const { backupDigest = null, converted = null } = store.change ?? {};
  if (store.backupPath) section("The backup of the Store from before this update:", `  ${homePath(plan, store.backupPath)}`, ...(backupDigest ? [`  Checksum: ${backupDigest}`] : []));
  if (!converted) return;
  section(
    "What changed in the Store",
    `  ${count(converted.rowsConverted, "saved work result has", "saved work results have")} the new format.`,
    ...(converted.legacySubjects > 0 ? [`  ${count(converted.legacySubjects, "open correction count", "open correction counts")} came over from the old format.`] : []),
    ...converted.atLimit.map((entry) => `  ${entry.unit} is at or past its correction limit: ${count(entry.rounds, "round", "rounds")} (${entry.subjectId}).`),
    "  The old format kept only the last result of each kind. Results that were written over before this update cannot come back.",
  );
}

function needsYouLines(plan: UpdatePlan, outcome: UpdateOutcome): string[] {
  const lines: string[] = [];
  const section = (...text: string[]): void => { lines.push("", ...text); };
  const copies = outcome.copies.filter((copy) => !["updated", "current"].includes(copy.result) && (copy.reason || copy.nextAction));
  if (copies.length > 0) {
    section(`${count(copies.length, "copy of Make Docs needs", "copies of Make Docs need")} you.`, ...copies.flatMap((copy) => [
      `  ${homePath(plan, copy.copy.path)}`, ...[copy.reason, copy.nextAction].flatMap((text) => text ? homePath(plan, text).split("\n").map((line) => `    ${line}`) : []),
    ]));
  }
  const { store } = outcome;
  if (["blocked", "failed", "not-run"].includes(store.result) && (store.reason || store.nextAction)) {
    section("The Store did not change.", ...[store.reason, store.nextAction].flatMap((text) => text ? homePath(plan, text).split("\n").map((line) => `  ${line}`) : []));
  }
  if (store.result === "converted") storeChangeLines(plan, store, section);
  const entries = agentEntryLines(plan);
  if (entries.length > 0) section("Settings of your agent tools", ...entries);

  const current = (result: ProjectResult): PlannedProject => ({ ...result.project, reason: result.reason, nextStep: result.nextStep });
  const left = outcome.projects.filter((result) => result.result === "failed" || result.result === "skipped").map(current);
  const needs = [...left, ...plan.projects.filter((project) => project.group === "needs-you")];
  if (needs.length > 0) {
    section(`${count(needs.length, "project needs", "projects need")} you.`, ...needs.flatMap((project) => ["", ...personRow(plan, project, true)]).slice(1));
  }
  const busy = plan.projects.filter((project) => project.group === "busy");
  if (busy.length > 0) section(`${count(busy.length, "project is", "projects are")} in use now. This run did not change ${busy.length === 1 ? "it" : "them"}.`, ...busy.flatMap((project) => personRow(plan, project, true)));
  const waiting = outcome.projects.filter((result) => result.result === "not-run");
  if (waiting.length > 0 && !outcome.stopped) {
    const reasons = [...new Set(waiting.map((result) => [result.reason, result.nextStep?.text].filter(Boolean).join(" ")).filter(Boolean))];
    if (reasons.length > 0) section(`${count(waiting.length, "project", "projects")} did not run.`, ...reasons.map((reason) => `  ${homePath(plan, reason)}`));
  }
  return lines.slice(1);
}
