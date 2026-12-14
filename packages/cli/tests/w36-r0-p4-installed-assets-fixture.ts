import { appendFileSync } from "node:fs";
import path from "node:path";
import { planInstall, applyInstallPlan } from "../src/install";
import { defaultSelections } from "../src/profile";

export function installedAssetHelpers(getRoot: () => string) {
  function captureAcceptance(name: string, value: unknown): void {
    if (!process.env.MAKE_DOCS_P4_CAPTURE) return;
    appendFileSync(process.env.MAKE_DOCS_P4_CAPTURE, JSON.stringify({name, value}, (_key, entry) =>
      typeof entry === "string" ? entry.replaceAll(getRoot(), "<fixture>").replaceAll(path.resolve("../.."), "<worktree>").replace(/\/Users\/[^/]+/g, "<host-home>") : entry) + "\n");
  }
  async function fixture(fullSnapshot = false) {
    const targetDir = path.join(getRoot(), "project");
    const selections = defaultSelections();
    if(fullSnapshot) delete selections.resourceProjection; else selections.resourceProjection = [];
    const plan = await planInstall({ targetDir, selections, existingManifest: null });
    const { manifest } = applyInstallPlan({ targetDir, plan, existingManifest: null });
    return { targetDir, manifest };
  }

  return { fixture, captureAcceptance };
}
