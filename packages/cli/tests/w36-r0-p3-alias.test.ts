import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { createExecutionContext } from "../src/operations/context";
import { invokeOperation } from "../src/operations/registry";
import { assertHarnessOperationAllowed } from "../src/operations/harness-policy";
import { withInstallationOperation } from "../src/store/installation-state";

it("MD10-D11: production preview through a root alias reports the physical path's claim", async () => {
  const temporary = mkdtempSync(path.join(os.tmpdir(), "w36-p3-alias-"));
  try {
    const physical = path.join(temporary, "physical");
    const alias = path.join(temporary, "alias");
    const storeRoot = path.join(temporary, "store");
    const config = path.join(physical, ".make-docs/config.yaml");
    mkdirSync(path.dirname(config), { recursive: true });
    const holder = randomUUID();
    const occupant = randomUUID();
    writeFileSync(config, `projectId: ${holder}\n`);
    withInstallationOperation(physical, "test.seed", () => {}, { storeRoot, projectId: holder });
    writeFileSync(config, `projectId: ${occupant}\n`);
    symlinkSync(physical, alias, process.platform === "win32" ? "junction" : "dir");
    const context = createExecutionContext({
      cwd: temporary, storeRoot, surface: "cli", route: "direct-cli",
    });
    for (const operation of ["project.checkout-register.preview", "project.checkout-move.preview"]) {
      const direct = await invokeOperation(operation, { targetRoot: physical }, context);
      const throughAlias = await invokeOperation(operation, { targetRoot: alias }, context);
      expect(direct.value).toMatchObject({
        pathClaim: { holder: { projectId: holder }, occupant: { projectId: occupant } },
      });
      expect(throughAlias.value).toEqual(direct.value);
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

it("S.3: an alias cannot hide a Store inside the project and denials retain its spelling", () => {
  const temporary = mkdtempSync(path.join(os.tmpdir(), "w36-p3-alias-containment-"));
  try {
    const physical = path.join(temporary, "physical");
    const alias = path.join(temporary, "alias");
    const storeRoot = path.join(physical, "store");
    const config = path.join(physical, ".make-docs/config.yaml");
    mkdirSync(path.dirname(config), { recursive: true });
    mkdirSync(storeRoot);
    writeFileSync(config, `projectId: ${randomUUID()}\n`);
    symlinkSync(physical, alias, process.platform === "win32" ? "junction" : "dir");
    const input = {
      operation: "project.checkout-register.preview",
      required: { store: "read", project: "read", hostConfig: "none" } as const,
      targetRoot: alias, storeRoot, route: "mcp" as const,
    };
    // The configuration is read physically; the missing-grant message still
    // names the spelling supplied by the caller.
    expect(() => assertHarnessOperationAllowed(input)).toThrow(
      // Issue #88: the folder path is text after the command, never inside it.
      `Project folder: ${alias}`,
    );
    writeFileSync(config, JSON.stringify({
      projectId: randomUUID(),
      harnessIntegrations: [{ harness: "codex", mode: "narrow", method: "mcp" }],
    }));
    try {
      assertHarnessOperationAllowed(input);
      throw new Error("Expected the Store containment refusal");
    } catch (error) {
      expect(error).toMatchObject({
        code: "store-unavailable",
        message: expect.stringContaining("The Store is inside this folder"),
        details: { projectRoot: alias, issue: { code: "unsafe-path" } },
      });
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
