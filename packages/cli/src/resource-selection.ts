import { existsSync, lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import type { InstallManifest, ProjectResourceType } from "./types";
import { PROJECT_RESOURCE_TYPES } from "./types";
import { assertManagedPathHasNoSymlinks, hashText } from "./utils";
import { loadInstalledSystemResourceProvider } from "./operations/resource/provider";
import { SYSTEM_RESOURCE_TYPE_DIRECTORIES } from "./operations/resource/types";

export interface ResourceSelection {
  types: ProjectResourceType[] | undefined;
  source: "flag" | "config" | "ledger" | "records" | "unset" | "proposed-from-files" | "unresolved";
  removes: boolean;
  paths: string[];
}
/** R1/R2 are choices; records and file presence never authorize removal. */
export function resolveResourceSelection(input: {
  explicit?: readonly ProjectResourceType[];
  configured?: readonly ProjectResourceType[];
  manifest: InstallManifest | null;
  targetRoot?: string;
}): ResourceSelection {
  if (input.explicit !== undefined) return {types: [...input.explicit], source: "flag", removes: true, paths: []};
  if (input.configured !== undefined) return {types: [...input.configured], source: "config", removes: true, paths: []};
  const manifest = input.manifest;
  if (manifest?.selections.resourceProjection !== undefined) return {types: [...manifest.selections.resourceProjection], source: "ledger", removes: false, paths: []};
  const records = Object.values(manifest?.resourceProjection?.resources ?? {}).filter(record => record.ownershipClass === "managed-snapshot");
  const types = PROJECT_RESOURCE_TYPES.filter(type => records.some(record => record.uri.startsWith(`make-docs://system/${type}/`)));
  const paths = records.map(record => record.managedDestination);
  if (records.length && manifest) {
    let coherent = records.every(record => record.lifecycleDisposition === "active" && manifest.files[record.managedDestination]?.sourceId === `resource:${record.uri}` && manifest.files[record.managedDestination]?.ownershipClass === "managed-projection" && manifest.files[record.managedDestination]?.hash === record.installedDigest);
    if (input.targetRoot) {
      const provider = loadInstalledSystemResourceProvider();
      if (!provider.ok) throw Object.assign(new Error(provider.error.message), {code: provider.error.code, recovery: provider.error.recovery});
      coherent &&= records.every(record => provider.value.resources.some(resource => resource.identity.uri === record.uri && resource.digest === record.installedDigest)) && provider.value.resources.filter(resource => types.includes(resource.identity.type)).every(resource => records.some(record => record.uri === resource.identity.uri));
      for (const record of records) {
        assertInferencePath(input.targetRoot, record.managedDestination);
        coherent &&= existsSync(path.join(input.targetRoot, record.managedDestination)) && hashText(readFileSync(path.join(input.targetRoot, record.managedDestination))) === record.installedDigest;
      }
    }
    return {types: coherent ? [...types] : undefined, source: coherent ? "records" : "unresolved", removes: false, paths};
  }
  if (input.targetRoot) {
    const provider = loadInstalledSystemResourceProvider();
    if (!provider.ok) throw Object.assign(new Error(provider.error.message), {code: provider.error.code, recovery: provider.error.recovery});
    const present: string[] = [];
    const presentTypes = new Set<ProjectResourceType>();
    let partial = false;
    for (const type of PROJECT_RESOURCE_TYPES) {
      const entries = provider.value.resources.filter(entry => entry.identity.type === type);
      let count = 0;
      for (const entry of entries) {
        const relative = `.make-docs/system/${SYSTEM_RESOURCE_TYPE_DIRECTORIES[type]}/${entry.identity.path}`;
        assertInferencePath(input.targetRoot, relative);
        const stat = lstatSync(path.join(input.targetRoot, relative), {throwIfNoEntry: false});
        if (stat) { count++; present.push(relative); presentTypes.add(type); }
      }
      if (count && count < entries.length) partial = true;
    }
    if (present.length) return {types: PROJECT_RESOURCE_TYPES.filter(type => presentTypes.has(type)), source: partial ? "unresolved" : "proposed-from-files", removes: false, paths: present};
  }

  return {types: undefined, source: "unset", removes: false, paths};
}

function assertInferencePath(root: string, relative: string): void {
  try {
    assertManagedPathHasNoSymlinks(root, relative);
    const stat = lstatSync(path.join(root, relative), {throwIfNoEntry: false});
    if (stat && !stat.isFile()) throw new Error("expected a plain file");
  } catch (error) {
    throw Object.assign(new Error(`Unsafe resource inference path ${relative}: ${error instanceof Error ? error.message : String(error)}`), {code: "managed-asset-unsafe", recovery: null});
  }
}
