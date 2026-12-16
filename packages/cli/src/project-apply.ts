import type { CompatibilityClassification } from "./compatibility";
import type { ProjectHarnessIntegrationWritePlan } from "./config";
import { applyInstallPlan } from "./install";
import { RETIRED_PLAYBOOK_CONTRACT_PATH } from "./manifest";
import { executeInstallPlanMigration, skillChangesLeftForSkillsSetup, skillChangesNextAction } from "./migration";
import type { ApplyResult, InstallManifest, InstallPlan } from "./types";

/**
 * Apply a reviewed plan to one project (PRD 05 R-INSTALL-PLAN-7). Setup and `make-docs update`
 * use this one function, so the same project and the same choices give the same files and the
 * same records. The function asks nothing and writes no text. The snapshot check, the operation
 * record, the lock, and the recovery data belong to the two writers that it calls.
 */
export interface ApplyProjectPlanOptions {
  targetDir: string;
  storeRoot: string;
  plan: InstallPlan;
  existingManifest: InstallManifest | null;
  compatibility: CompatibilityClassification;
  /** Left out: the project config does not change. */
  projectHarnessConfig?: ProjectHarnessIntegrationWritePlan;
  /** The project has an install, and the plan changes it. A first install and an adoption are not that. */
  changesExistingInstall: boolean;
  /** State files of an older Make Docs were imported in this run. */
  importedLegacyState: boolean;
  adopt: boolean;
  /** The folder for the next step about Skill files. Left out: the person is in that folder. */
  skillRouteTarget?: string;
}

export function applyProjectPlan(options: ApplyProjectPlanOptions): ApplyResult {
  const { targetDir, storeRoot, plan, existingManifest, projectHarnessConfig } = options;
  const scopedManagedRepair = existingManifest?.schemaVersion === 4 && !options.importedLegacyState && !plan.actions.some(action => action.type === "remove-managed" && action.relativePath === RETIRED_PLAYBOOK_CONTRACT_PATH);
  if (!scopedManagedRepair && !options.adopt && options.changesExistingInstall) {
    return executeInstallPlanMigration({
      projectRoot: targetDir,
      storeRoot,
      compatibility: options.compatibility,
      installPlan: plan,
      existingManifest,
      projectHarnessConfig,
    });
  }
  // An existing install leaves its Skill file changes to `setup skills` (PRD 08 R-SKILL-SETUP-6).
  const deferredSkills = new Set(scopedManagedRepair && !options.adopt && options.changesExistingInstall ? skillChangesLeftForSkillsSetup(plan) : []);
  const scopedPlan = deferredSkills.size === 0 ? plan : {
    ...plan,
    actions: plan.actions.map(action => deferredSkills.has(action)
      ? { ...action, type: "skip" as const, reason: skillChangesNextAction(deferredSkills.size, options.skillRouteTarget) }
      : action),
    desiredSkillFiles: [...(existingManifest?.skillFiles ?? [])],
  };
  return applyInstallPlan({ targetDir, plan: scopedPlan, existingManifest, projectHarnessConfig });
}
