import { buildUpdatePlan, planExitCode, planStatus, planToJson, type BuildUpdatePlanOptions } from "./plan";
import { renderDryRun } from "./render";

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
