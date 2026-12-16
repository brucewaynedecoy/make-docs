import { stdin, stdout } from "node:process";
import path from "node:path";
import { confirm, isCancel } from "@clack/prompts";
import type { CliOperationLaunch } from "../../operations/context";
import { resolveStoreRoot } from "../../store/paths";
import { readPackageMeta } from "../../utils";
import { isAgentContext } from "./agent-context";
import { applyUpdate, outcomeExitCode, type ApplyParts } from "./apply";
import { handOverToNewerVersion, type HandoverOptions } from "./handover";
import { buildUpdatePlan, hasWork, planExitCode, planStatus, planToJson, readBlockersAgain, type BuildUpdatePlanOptions } from "./plan";
import { renderBlocked, renderDryRun, renderNothingToDo, renderPlan, renderQuestion } from "./render";
import { renderEnd } from "./render-end";
import { renderDeclined, renderNeedsPerson } from "./render-run";
import { createSearchScope } from "./search-scope";

/**
 * `make-docs update --dry-run` and `make-docs update --json` (W38 R0 P1; PRD 07
 * R-SETUP-CLI-45). Both give the plan only. Neither asks, and neither changes anything.
 */
export async function runUpdatePlanCommand(options: BuildUpdatePlanOptions & { dryRun: boolean; json: boolean; write?: (text: string) => void }): Promise<0 | 1 | 2> {
  const write = options.write ?? ((text) => { process.stdout.write(text); });
  const plan = await buildUpdatePlan(options);
  write(options.json ? `${JSON.stringify(planToJson(plan, options.dryRun), null, 2)}\n` : renderDryRun(plan));
  return planExitCode(planStatus(plan, options.dryRun));
}

export interface RunUpdateOptions extends BuildUpdatePlanOptions {
  /** `--yes` is accepted, and it does not approve (R-UPDATE-12). */
  yes?: boolean;
  launch?: CliOperationLaunch;
  write?: (text: string) => void;
  /** The parts that a test can replace. */
  parts?: ApplyParts;
  terminal?: boolean;
  ask?: (question: string) => Promise<boolean>;
  handover?: Partial<Pick<HandoverOptions, "run" | "start">>;
}

/**
 * `make-docs update` (W38 R0 P2; PRD 39 R-UPDATE). Read everything, show one screen, ask one
 * question, and then update the copies of the tool, the Store, and the projects.
 */
export async function runUpdateCommand(options: RunUpdateOptions = {}): Promise<number> {
  const write = options.write ?? ((text) => { process.stdout.write(text); });
  const scope = options.scope ?? createSearchScope();
  const currentFolder = path.resolve(options.currentFolder ?? process.cwd());
  const agent = isAgentContext(scope.env, options.launch);
  const terminal = options.terminal ?? Boolean(stdin.isTTY && stdout.isTTY);
  const build = { ...options, scope, currentFolder };

  if (agent || !terminal) {
    const plan = await buildUpdatePlan(build);
    const status = planStatus(plan, false);
    write(renderDryRun(plan));
    if (status === "approval-required") write(`\n${renderNeedsPerson(plan, agent ? "agent" : "no-terminal")}`);
    return planExitCode(status);
  }

  const newer = await handOverToNewerVersion({ ...options.handover, version: readPackageMeta().version, scope, args: ["--target", currentFolder, ...(options.yes ? ["--yes"] : [])], write });
  if (newer !== null) return newer;

  const plan = await buildUpdatePlan(build);
  if (plan.store.blockers.length > 0) { write(renderBlocked(plan)); return 1; }
  if (!hasWork(plan)) { write(renderNothingToDo(plan)); return 0; }
  write(`${renderPlan(plan)}\n`);
  const approved = await (options.ask ?? askOnce)(renderQuestion(plan));
  if (!approved) { write(renderDeclined()); return 1; }

  // The person can wait with the answer. What stops the run is read again before the first change.
  const storeRoot = resolveStoreRoot({ storeRoot: options.storeRoot });
  const blockers = await readBlockersAgain(plan, storeRoot);
  if (blockers.length > 0) { write(renderBlocked({ ...plan, store: { ...plan.store, blockers } })); return 1; }
  const outcome = await applyUpdate({ plan, storeRoot, approvedAt: new Date().toISOString() }, write, options.parts);
  try { write(`\n${renderEnd(outcome)}`); } catch { /* The terminal is closed. The work is done. */ }
  return outcomeExitCode(outcome);
}

/** The one question. "Yes" is first. No, Ctrl+C, and a closed input change nothing. */
async function askOnce(question: string): Promise<boolean> {
  const closed = new AbortController();
  const close = (): void => { closed.abort(); };
  // The prompt never ends by itself when its input closes. With Ctrl+D, the input also sends no
  // "end". Then nothing is left to wait for, and Node.js says so right before it would exit.
  stdin.once("end", close).once("close", close).once("error", close);
  process.once("beforeExit", close);
  try {
    const answer = await confirm({ message: question, active: "Yes", inactive: "No", initialValue: true, signal: closed.signal });
    return !isCancel(answer) && answer;
  } finally {
    stdin.off("end", close).off("close", close).off("error", close);
    process.off("beforeExit", close);
  }
}
