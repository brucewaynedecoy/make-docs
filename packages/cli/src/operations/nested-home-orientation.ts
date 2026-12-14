import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { getExistingInstallationCheckoutId } from "../store/installation-state";

/** Informational only: never participates in project selection or admission. */
export function nestedHomeOrientation(cwd: string, storeRoot: string): string | null {
  const homes: Array<{ root: string; name: string }> = [];
  for (let root = path.resolve(cwd); ; root = path.dirname(root)) {
    const config = path.join(root, ".make-docs/config.yaml");
    if (existsSync(config)) {
      try { const value = parse(readFileSync(config, "utf8")); if (value?.projectId) homes.push({ root, name: value.projectName ?? value.projectId }); } catch { return null; }
    }
    if (root === path.dirname(root)) break;
  }
  if (homes.length < 2) return null;
  const current = homes[0]!;
  let checkout: string | null;
  try { checkout = getExistingInstallationCheckoutId(current.root, storeRoot); } catch { return null; }
  if (!checkout) return null;
  return `This folder belongs to project ${current.name} (checkout ${checkout.slice(0, 8)}). A parent folder belongs to project ${homes[1]!.name}. Pass --project <name> to choose.`;
}
