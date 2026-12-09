import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
const reads = vi.hoisted(() => ({ forbidden: "" }));
vi.mock("node:fs", async original => {
  const actual = await original<typeof import("node:fs")>();
  return { ...actual, readFileSync: (...args: Parameters<typeof actual.readFileSync>) => {
    const file = String(args[0]);
    if (reads.forbidden && (file === reads.forbidden || file.startsWith(reads.forbidden + path.sep))) {
      throw new Error("Read through unsafe ownership path");
    }
    return actual.readFileSync(...args);
  } };
});
import { planInstall, applyInstallPlan } from "../src/install";
import { defaultSelections } from "../src/profile";
import { classifyInstalledAssets } from "../src/operations/installed-assets";
import { writeRawStoreLedger } from "./store-ledger-fixture";

it.each(["project-owned", "incomplete"].flatMap(state => ["file", "parent"].map(link => ({ state, link }))))(
  "MD7-U41/U22: $state with a symlinked $link is unsafe without following it", async ({ state, link }) => {
    const root = mkdtempSync(path.join(os.tmpdir(), "w36-p14-links-"));
    try {
      for (const [key, relative] of Object.entries({ HOME: "home", MAKE_DOCS_HOME: "store", CODEX_HOME: "codex", CLAUDE_CONFIG_DIR: "claude", COPILOT_HOME: "copilot", NPM_CONFIG_PREFIX: "prefix", npm_config_userconfig: "npmrc" })) vi.stubEnv(key, path.join(root, relative));
      const targetDir = path.join(root, "project"), selections = defaultSelections();
      selections.resourceProjection = [];
      const initial = await planInstall({ targetDir, selections, existingManifest: null });
      const { manifest } = applyInstallPlan({ targetDir, plan: initial, existingManifest: null });
      const relative = link === "file" ? "AGENTS.md" : "docs/work/AGENTS.md";
      const record = manifest.routerOwnership!.routers[relative];
      if (state === "project-owned") {
        manifest.files[relative].ownershipClass = "project-owned";
        Object.assign(record, { ownershipClass: "project-owned", adoptionReceipt: { receiptId: "fixture-kept", adoptedAt: manifest.updatedAt, priorOwnershipClass: "managed-snapshot", evidenceRefs: ["fixture:keep"] } });
      } else record.provenanceState = "incomplete";
      writeRawStoreLedger(targetDir, manifest);
      const outside = path.join(root, "outside"); mkdirSync(outside);
      writeFileSync(path.join(outside, "AGENTS.md"), "Do not read this target.\n");
      const linked = path.join(targetDir, link === "file" ? relative : "docs/work");
      rmSync(linked, { recursive: true, force: true });
      symlinkSync(link === "file" ? path.join(outside, "AGENTS.md") : outside, linked, link === "parent" && process.platform === "win32" ? "junction" : undefined);
      reads.forbidden = linked;
      expect(classifyInstalledAssets(targetDir, manifest).items.find(item => item.path === relative)).toMatchObject({ integrity: "unsafe", freshness: "not-checked" });
      await expect(planInstall({ targetDir, selections, existingManifest: manifest })).rejects.toThrow(/symbolic link|unsafe/i);
    } finally {
      reads.forbidden = ""; vi.unstubAllEnvs(); rmSync(root, { recursive: true, force: true });
    }
  },
);
