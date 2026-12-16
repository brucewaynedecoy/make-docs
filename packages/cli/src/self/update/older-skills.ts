import { getDesiredSkillAssets } from "../../skill-catalog";
import { loadSkillRegistry } from "../../skill-registry";
import { getManifestFileHash } from "../../manifest";
import type { InstalledAssetClassification } from "../../operations/installed-assets";
import type { InstallManifest } from "../../types";
import { PACKAGE_ROOT } from "../../utils";

/**
 * True when a project has a Skill file of an older Make Docs (W38 R0 P3; PRD 39 R-UPDATE-11).
 *
 * Only proven facts count. The file must be a Skill of Make Docs itself, its record must be
 * trusted, its bytes must still match that record, and this version must ship other bytes for the
 * same path. So a file that a person changed is never called older, and a Skill from another
 * Skill manifest is not judged. The new bytes come from the package, and no network is used.
 */
export async function hasOlderSkills(manifest: InstallManifest, items: readonly InstalledAssetClassification[]): Promise<boolean> {
  const { selections } = manifest;
  if (!selections.skills || selections.selectedSkills.length === 0 || (selections.skillManifest && selections.skillManifest.sourcePolicyKind !== "first-party")) return false;
  const intact = new Set(items.filter((item) => item.trust === "trusted" && item.integrity === "intact").map((item) => item.path));
  if (!manifest.skillFiles.some((file) => intact.has(file))) return false;
  try {
    const registry = loadSkillRegistry(PACKAGE_ROOT);
    const assets = await getDesiredSkillAssets(selections, { ...registry, skills: registry.skills.filter((entry) => entry.source.startsWith("embedded:")) });
    return assets.some((asset) => {
      if (!("content" in asset) || !intact.has(asset.relativePath)) return false;
      return getManifestFileHash(asset.relativePath, asset.content) !== manifest.files[asset.relativePath]?.hash;
    });
  } catch {
    // The folders of the agent tools do not fit this selection. Then nothing is proven.
    return false;
  }
}
