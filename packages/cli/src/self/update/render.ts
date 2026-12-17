import { SCHEMA_ELEVEN_MINIMUM_VERSION } from "../../store/database";
import path from "node:path";
import type { PlannedCopy } from "./copies";
import { hasWork, resolveStep, WORK_GROUPS, type UpdatePlan } from "./plan";
import type { PlannedProject, ProjectFileChange } from "./projects";

/**
 * The only text of the whole-computer update (W38 R0 P1; PRD 07 R-SETUP-CLI-40 to
 * R-SETUP-CLI-44). It takes the plan as data and gives lines. It reads nothing.
 */
const SHORT_LIST = 20;

export interface RenderOptions {
  /** Show every project and every next step (`--dry-run`). */
  all: boolean;
}

/** The whole screen of `--dry-run`. */
export function renderDryRun(plan: UpdatePlan): string {
  const blocked = plan.store.blockers.length > 0;
  const lines: string[] = [];
  if (blocked) lines.push(...blockedLines(plan), "", "The rest of the plan, for your information:", "");
  if (hasWork(plan)) {
    lines.push(...planLines(plan, { all: true }));
    if (!blocked) lines.push("", `The question of \`${plan.invocation.command} update\`: ${renderQuestion(plan)}`);
  } else {
    lines.push(...nothingLines(plan), "", ...copyLines(plan), ...projectLines(plan, { all: true }));
  }
  lines.push("", "Projects that are not in this list: Make Docs does not search the disk.", ...stepLines(plan, "setup", "in the folder of such a project to add it.").map((line) => `  ${line}`));
  lines.push("This was a look only. Nothing changed.");
  return finish(lines);
}

/** The screen before the question. */
export function renderPlan(plan: UpdatePlan, options: RenderOptions = { all: false }): string {
  return finish(planLines(plan, options));
}

/** Nothing is left that one Yes can approve. */
export function renderNothingToDo(plan: UpdatePlan): string {
  const lines = [...nothingLines(plan), ...agentEntryLines(plan)];
  lines.push(...olderSkillLines(plan, plan.projects));
  if (plan.projects.some((project) => project.group === "needs-you" || project.group === "busy")) lines.push(`To see the steps, run: ${plan.invocation.command} update --dry-run`);
  return finish(lines);
}

/** The Store must change, and it cannot change now. */
export function renderBlocked(plan: UpdatePlan): string {
  return finish(blockedLines(plan));
}

/** The one question. It names exactly what changes. */
export function renderQuestion(plan: UpdatePlan): string {
  const parts: { verb: string; what: string }[] = [];
  const copies = plan.copies.filter((copy) => copy.action === "update").length;
  const updated = plan.projects.filter((project) => project.group === "update" || project.group === "older-text").length;
  const recorded = plan.projects.filter((project) => project.group === "already-new").length;
  if (copies > 0) parts.push({ verb: "update", what: `${count(copies, "copy", "copies")} of Make Docs` });
  if (plan.store.action === "convert") parts.push({ verb: "change", what: "the Store" });
  if (updated > 0) parts.push({ verb: "update", what: count(updated, "project") });
  if (recorded > 0) parts.push({ verb: "update", what: `the records of ${count(recorded, "project")}` });
  if (plan.toolRecords.length > 0) parts.push({ verb: "save", what: `the result of ${count(plan.toolRecords.length, "earlier tool update")}` });
  if (plan.agentRepair) parts.push({ verb: "repair", what: "the Codex command rules" });
  const words = parts.map((part, index) => parts[index - 1]?.verb === part.verb ? part.what : `${part.verb} ${part.what}`);
  const text = words.length > 1 ? `${words.slice(0, -1).join(", ")}${words.length > 2 ? "," : ""} and ${words.at(-1)}` : words[0] ?? "";
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} now?`;
}

function planLines(plan: UpdatePlan, options: RenderOptions): string[] {
  return [
    `Make Docs ${plan.version}: update this computer`,
    "Nothing changes until you say Yes.",
    "",
    "Close your agent apps first. Open sessions keep the old version until you restart them.",
    "Did you already update these projects on another computer? Choose No, run `git pull` in them, then run this command again.",
    "",
    ...copyLines(plan),
    ...storeLines(plan),
    ...projectLines(plan, options),
  ];
}

function nothingLines(plan: UpdatePlan): string[] {
  if (plan.store.action === "absent" && plan.projects.length === 0) {
    return [`Nothing to update. There is no Make Docs Store on this computer, so Make Docs knows no projects. Make Docs ${plan.version}, ${plan.copies.length === 0 ? "no installed copy" : count(plan.copies.length, "copy", "copies")}.`];
  }
  const done = plan.projects.filter((project) => project.group === "done").length;
  const needs = plan.projects.filter((project) => project.group === "needs-you");
  const busy = plan.projects.filter((project) => project.group === "busy");
  const left = plan.copies.filter((copy) => copy.action === "named-only").length;
  return [
    `${needs.length + busy.length + left + plan.agentEntryProblems.length > 0 ? "Nothing is left that this command can update now." : "Everything is up to date."} Make Docs ${plan.version}, ${plan.copies.length === 0 ? "no installed copy" : count(plan.copies.length, "copy", "copies")}. ${count(done, "project is", "projects are")} done.`,
    ...(left > 0 ? [`${count(left, "copy needs", "copies need")} you.`] : []),
    ...(busy.length > 0 ? [`${count(busy.length, "project is", "projects are")} in use now: ${names(busy)}`] : []),
    ...(needs.length > 0 ? [`${count(needs.length, "project needs", "projects need")} you: ${names(needs)}`] : []),
  ];
}

function blockedLines(plan: UpdatePlan): string[] {
  const steps = [...new Set(plan.store.blockers.map((blocker) => blocker.nextAction))];
  return [
    plan.store.blockers.every((blocker) => blocker.kind === "tool-update") || plan.store.action !== "convert" ? "Make Docs cannot update this computer now. Nothing changed." : "Make Docs cannot change the Store now. Nothing changed.",
    ...plan.store.blockers.map((blocker) => `  ${homePath(plan, blocker.text)}`),
    ...steps.map((text) => homePath(plan, text)),
  ];
}

function copyLines(plan: UpdatePlan): string[] {
  const lines = [plan.copies.length === 0 ? "Make Docs tool: no installed copy" : `Make Docs tool: ${count(plan.copies.length, "copy", "copies")}`];
  if (plan.copies.length === 0) lines.push("  You use npx. There is no installed copy to update, and this command installs none.");
  const label = (copy: PlannedCopy): string => copy.action === "update" ? `${copy.version ?? "?"} -> ${copy.target}` : copy.version ?? "unknown version";
  const width = Math.max(0, ...plan.copies.map((copy) => label(copy).length));
  for (const copy of plan.copies) {
    const notes = [
      copy.action === "current" ? "up to date" : copy.action === "named-only" ? "needs you" : null,
      copy.usedBy.length > 0 ? `${list(copy.usedBy)} ${copy.usedBy.length === 1 ? "uses" : "use"} this copy` : null,
    ].filter((note) => note !== null);
    lines.push(`  ${label(copy).padEnd(width)}   ${homePath(plan, copy.path)}${notes.length > 0 ? `   ${notes.join("; ")}` : ""}`);
    if (copy.reason) lines.push(`    ${copy.reason}`);
    if (copy.nextAction) lines.push(`    ${homePath(plan, copy.nextAction)}`);
  }
  lines.push(...agentEntryLines(plan));
  return [...lines, ""];
}

/** Entries of agent tools that start Make Docs in a wrong way, each with its repair. */
export function agentEntryLines(plan: UpdatePlan): string[] {
  const lines: string[] = [];
  for (const entry of plan.agentEntryProblems) {
    if (entry.problem === "unknown") {
      lines.push(`  ${entry.agent} starts Make Docs in a way that Make Docs does not know. This update cannot check that copy.`, "    Look at the Make Docs entry in the settings file.", `    Settings file: ${homePath(plan, entry.file)}`);
      continue;
    }
    if (plan.agentRepair?.file === entry.file) {
      lines.push(`  Repair ${entry.agent} command rules`, `    Settings file: ${homePath(plan, entry.file)}`,
        `    Missing: ${homePath(plan, plan.agentRepair.launch)}`, `    Replace with: ${homePath(plan, plan.agentRepair.replacement)}`);
      continue;
    }
    lines.push(
      entry.problem === "runner-cache"
        ? `  ${entry.agent} starts Make Docs from a temporary npx folder. This update cannot change that copy.`
        : `  ${entry.agent} starts a Make Docs file that is not there.`,
      `    Settings file: ${homePath(plan, entry.file)}`,
      ...(entry.problem === "missing" && entry.launch ? [`    Missing: ${homePath(plan, entry.launch)}`] : []),
      ...(entry.reviewReason ? [`    ${entry.reviewReason}`] : []),
      ...stepLines(plan, "setup system", "to repair it.").map((line) => `    ${line}`),
    );
  }
  for (const entry of plan.unreadableAgentFiles) lines.push(`  Make Docs cannot read this ${entry.agent} settings file: ${homePath(plan, entry.file)}`);
  return lines;
}

function storeLines(plan: UpdatePlan): string[] {
  const { store } = plan;
  const lines = [`Your records (the Store in ${homePath(plan, store.root)})`];
  if (store.action === "absent") lines.push("  There is no Store on this computer. No change.");
  else if (store.action === "current") lines.push("  Already in the new format. No change.");
  else {
    lines.push(
      `  Make Docs makes a backup first. Then it changes the Store to the new format (schema ${store.from} -> ${store.to}).`,
      `  This is one-way. An older Make Docs (before ${SCHEMA_ELEVEN_MINIMUM_VERSION}) cannot open the Store after it.`,
      "  If another computer uses this same Store folder, update Make Docs there first.",
    );
  }
  if (store.unfinishedToolUpdates > 0) lines.push(`  ${count(store.unfinishedToolUpdates, "earlier update")} of the tool did not save ${store.unfinishedToolUpdates === 1 ? "its" : "their"} result. The versions above come from the files. After your Yes, Make Docs first asks ${store.unfinishedToolUpdates === 1 ? "that copy" : "those copies"} for the real version.`);
  return [...lines, ""];
}

function projectLines(plan: UpdatePlan, options: RenderOptions): string[] {
  const group = (...groups: PlannedProject["group"][]): PlannedProject[] => plan.projects.filter((project) => groups.includes(project.group));
  const withChange = (kinds: ProjectFileChange["change"][]): PlannedProject[] => group(...WORK_GROUPS).filter((project) => project.files.some((file) => kinds.includes(file.change)));
  const lines: string[] = [];
  const section = (...text: string[]): void => { lines.push(...text, ""); };

  const plain = withChange(["update", "create", "remove"]);
  if (plain.length > 0) {
    const shown = options.all ? plain : plain.slice(0, SHORT_LIST);
    section(
      `Projects: ${plain.length} to update`,
      ...shown.flatMap((project) => projectRow(plan, project, fileCount(project), nameWidth(shown))),
      ...(shown.length < plain.length ? [`  and ${plain.length - shown.length} more. To see all: ${plan.invocation.command} update --dry-run`] : []),
      "  In AGENTS.md and CLAUDE.md, only the Make Docs part changes. Your own text stays.",
      "  Your agent tool choices stay. Make Docs does not commit.",
    );
  }

  // A record update and a replaced text need the person's review, so no path is ever left out (R-SETUP-CLI-42).
  const recorded = withChange(["record"]);
  if (recorded.length > 0) {
    section(
      `Files that are already new: ${count(recorded.length, "project")}`,
      "  These files do not change. Only the record of this computer changes.",
      ...recorded.flatMap((project) => [...projectRow(plan, project, null, nameWidth(recorded)), ...project.files.filter((file) => file.change === "record").map((file) => `      ${file.path}`)]),
    );
  }
  const replaced = withChange(["replace"]);
  if (replaced.length > 0) {
    section(
      `Older Make Docs text, cause unknown: ${count(replaced.length, "project")}`,
      "  A branch change or `git restore` can cause this. Git has the older text committed. The update puts the new text in these files.",
      ...replaced.flatMap((project) => [...projectRow(plan, project, null, nameWidth(replaced)), ...project.files.filter((file) => file.change === "replace").map((file) => `      ${file.path}${file.olderTextVersion ? `   text from Make Docs ${file.olderTextVersion}` : ""}`)]),
      ...newTextLines(replaced),
    );
  }

  const done = group("done");
  if (done.length > 0) section(`Projects: ${done.length} already done`, `  ${names(done)}`);
  const busy = group("busy");
  if (busy.length > 0) section(`Projects: ${busy.length} in use now. This run skips ${busy.length === 1 ? "it" : "them"}.`, ...busy.flatMap((project) => personRow(plan, project, true)));
  const needs = group("needs-you");
  if (needs.length > 0) {
    section(
      `Projects: ${needs.length} ${needs.length === 1 ? "needs" : "need"} you. This run does not change ${needs.length === 1 ? "it" : "them"}.${options.all ? "" : " The steps come at the end."}`,
      ...(options.all ? needs.flatMap((project) => personRow(plan, project, true)) : [`  ${names(needs)}`]),
    );
  }
  const also: string[] = [];
  if (plan.missingFolders.length > 0) also.push(`${count(plan.missingFolders.length, "old project folder is", "old project folders are")} gone. Make Docs skips ${plan.missingFolders.length === 1 ? "it" : "them"}.`);
  for (const entry of plan.disconnectedDrives) also.push(`${count(entry.folders.length, "project is", "projects are")} on a drive that is not connected: ${entry.drive}`);
  if (plan.unlistedWorktrees > 0) also.push(`${count(plan.unlistedWorktrees, "linked Git work tree is", "linked Git work trees are")} not in the Store. ${plan.unlistedWorktrees === 1 ? "It gets" : "They get"} the new files when you merge the updated branch.`);
  also.push(...olderSkillLines(plan, group("update", "already-new", "older-text", "done")));
  if (also.length > 0) section(...also);
  while (lines.at(-1) === "") lines.pop();
  return lines;
}

/** Update does not change Skill files. It counts the projects with older ones and names the command (R-UPDATE-11). */
export function olderSkillLines(plan: UpdatePlan, projects: readonly PlannedProject[]): string[] {
  const older = projects.filter((project) => project.olderSkills);
  if (older.length === 0) return [];
  const [first, second] = stepLines(plan, "setup skills", older.length === 1 ? "in that project folder." : "in each of these project folders.");
  return [`${count(older.length, "project has", "projects have")} older Skill files: ${names(older)}. This update does not change Skills. ${second ? `${first}. Then: ${second}` : first}`];
}

/** Names of one list line up. A very long name does not push the others away. */
function nameWidth(projects: readonly PlannedProject[]): number {
  return Math.min(28, Math.max(0, ...projects.map((project) => project.name.length)));
}

function projectRow(plan: UpdatePlan, project: PlannedProject, files: string | null, width: number): string[] {
  const branch = project.git ? project.git.branch ? `branch ${project.git.branch}` : "no branch is open" : "no Git";
  const own = project.files.filter((file) => file.ownUncommittedText).map((file) => file.path);
  return [
    `  ${project.name.padEnd(width)}   ${homePath(plan, project.root)}   ${branch}${files ? `   ${files}` : ""}`,
    ...(project.otherWork ? ["      You have other uncommitted work here. It stays as it is."] : []),
    ...(own.length > 0 ? [`      ${list(own)} also ${own.length === 1 ? "has" : "have"} a change that is not committed. It stays.`] : []),
    ...(project.git?.behind ? [`      ${count(project.git.behind, "commit")} behind (last known). Local Git data may be stale. Follow the checks in the update results before committing.`] : []),
  ];
}

/** A project that this run does not change: one reason and one next step. */
export function personRow(plan: UpdatePlan, project: PlannedProject, steps: boolean): string[] {
  const next = project.nextStep ? resolveStep(plan, project.nextStep) : null;
  return [
    `  ${project.name}   ${homePath(plan, project.root)}`,
    ...(project.reason ? [`    ${project.reason}`] : []),
    ...(steps && next?.first ? [`    ${next.first}`] : []),
    ...(steps && next ? [next.command ? `    In that folder, run \`${next.command}\` ${next.text}` : `    ${next.text}`] : []),
  ];
}

/** The new text of the replaced files. Files with the same new text share one block. */
function newTextLines(projects: readonly PlannedProject[]): string[] {
  const texts = new Map<string, Set<string>>();
  for (const file of projects.flatMap((project) => project.files)) {
    if (file.change === "replace" && file.newText !== undefined) texts.set(file.newText, (texts.get(file.newText) ?? new Set()).add(file.path));
  }
  return [...texts].flatMap(([text, paths]) => [`  The new text of ${list([...paths])}:`, ...text.replace(/\n+$/, "").split("\n").map((line) => `    | ${line}`.trimEnd())]);
}

function fileCount(project: PlannedProject): string {
  const number = (kind: ProjectFileChange["change"]): number => project.files.filter((file) => file.change === kind).length;
  const total = number("update") + number("create") + number("remove");
  const parts = [...(number("create") ? [`${number("create")} new`] : []), ...(number("remove") ? [`${number("remove")} removed`] : [])];
  return `${count(total, "file")}${parts.length > 0 ? ` (${parts.join(", ")})` : ""}`;
}

export function stepLines(plan: UpdatePlan, command: string, purpose: string): string[] {
  const next = resolveStep(plan, { command, text: purpose });
  return [...(next.first ? [next.first] : []), next.command ? `Run \`${next.command}\` ${next.text}` : next.text];
}

export function count(number: number, one: string, many = `${one}s`): string {
  return `${number} ${number === 1 ? one : many}`;
}

export function list(values: readonly string[]): string {
  return values.length > 1 ? `${values.slice(0, -1).join(", ")} and ${values.at(-1)}` : values[0] ?? "";
}

export function names(projects: readonly PlannedProject[]): string {
  return projects.map((project) => project.name).join(", ");
}

/** A path in the home folder starts with `~` on the screen. Commands never hold such a path. */
export function homePath(plan: UpdatePlan, text: string): string {
  // The longest spelling goes first: on macOS, /private/var/x also holds /var/x.
  return [...plan.homes].sort((left, right) => right.length - left.length).filter((folder) => path.dirname(folder) !== folder).reduce((result, folder) => result.replaceAll(`${folder}${path.sep}`, `~${path.sep}`), text);
}

export function finish(lines: string[]): string {
  return `${lines.filter((line, index) => line !== "" || lines[index - 1] !== "").join("\n")}\n`;
}
