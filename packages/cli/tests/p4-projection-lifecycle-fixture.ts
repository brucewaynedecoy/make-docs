import { applyInstallPlan, planInstall } from "../src/install";
import { defaultSelections } from "../src/profile";
import { loadManifest } from "../src/manifest";

export async function installProjection(
  targetDir: string,
  resourceProjection?: Array<"contract" | "prompt" | "reference" | "template">,
) {
  const selections = defaultSelections();
  if (resourceProjection !== undefined) selections.resourceProjection = resourceProjection;
  const plan = await planInstall({ targetDir, selections, existingManifest: null });
  return applyInstallPlan({ targetDir, plan, existingManifest: null });
}

export function firstProjectedPath(manifest: NonNullable<ReturnType<typeof loadManifest>>): string {
  const resource = Object.values(manifest.resourceProjection?.resources ?? {})[0];
  if (!resource) throw new Error("Expected a selected projected resource.");
  return resource.managedDestination;
}
