import { createHash, randomUUID } from "node:crypto";
import { reservation } from "./factory-launch-fixture";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

import { applyGenericMcpSetup, prepareGenericMcpSetup } from "../src/generic-mcp-setup";
import { verifyMakeDocsExecutable } from "../src/harness-access";
import { MCP_CONNECTION_ID_ENV, MCP_CONNECTION_KEY_ENV } from "../src/mcp-connection";
import { readNativeMcpResource } from "../src/mcp/resources";
import { callMakeDocsMcpTool } from "../src/mcp/tools";
import { createExecutionContext } from "../src/operations/context";
import { StoreAccessStateError } from "../src/operations/store-access";
import { FACTORY_OPERATION_IDS, FACTORY_OPERATION_SCOPES } from "../src/operations/factory/project-scope";
import { FACTORY_DRIFT_WORDS, FACTORY_SHIPPED_TYPES, shippedTypeBytes } from "../src/operations/factory/live-plan";
import { FACTORY_CAPABILITY_IDS, FACTORY_DRIFT_CODES, FACTORY_REFUSAL_CODES, FACTORY_STATUS_HISTORY_CODES } from "../src/operations/factory/records";
import { leafHelpEntry } from "../src/operations/leaf-help-table";
import { NAME_CATALOG } from "../src/operations/name-catalog";
import { ADMITTED_OPERATION_IDS, getOperation, invokeOperation, listHarnessCommandRules, validateRegistryHarnessCommandRules } from "../src/operations/registry";
import { validateHarnessCommandRules } from "../src/harness-access/contract";
import { ResourceOperationError } from "../src/operations/resource";
import { platform } from "../src/platform";
import { getInstallationCheckoutId, previewInstallationCheckoutMove, registerSeparateInstallationCheckout } from "../src/store/installation-state";
import { claimWorkUnit, createQuickItem, writeWorkStore } from "../src/store/work-store";
import { withStoreDatabase } from "../src/store/database";
import { createLifecycleRun, readLifecycleRun } from "../src/store/lifecycle-runs";
import { adaptRunCliArgv } from "../src/run/cli";
import { cleanupTempDir, createTempDir } from "./helpers";

/**
 * W30 R0 P3: the `factory` operations (A19 to A25, A56 to A63, A73 to A80,
 * A83). Tool names are generic, such as `tool-a`. Every run uses a temporary
 * MAKE_DOCS_HOME, so no test reaches the real Store.
 */

const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const CONTRACT = readFileSync(path.join(REPO_ROOT, ".make-docs/system/contracts/factory-contract.md"), "utf8");
const NOW = new Date("2042-06-15T12:00:00.000Z");
const PROJECT_ID = "factory-p3-project";

const WORKFLOW_YAML = (overrides: { roundLimit?: number; typeVersion?: number; type?: string; extraCapability?: string; noForeman?: boolean; noReviewer?: boolean } = {}) => `factory:
  workflows:
    ship:
      type: ${overrides.type ?? "build-then-review"}
      typeVersion: ${overrides.typeVersion ?? 1}
      roundLimit: ${overrides.roundLimit ?? 3}
      roles:
${overrides.noForeman ? "" : `        foreman:
          job: Claim the unit, brief, judge, and accept.
          capabilities: [read-write-files, run-commands, launch-agent, wait-for-agent, read-agent-result]
          returns: Accepted units and escalations.
`}        builder:
          job: Build the unit.
          capabilities: [read-write-files, run-commands${overrides.extraCapability ? `, ${overrides.extraCapability}` : ""}]
          returns: The result and its evidence.
${overrides.noReviewer ? "" : `        reviewer:
          job: Review the result.
          capabilities: [read-write-files]
          returns: A pass or a defect list.
`}      humanChannel: wait-in-session
`;

const TOOLS = (versionA = "1.0", stateA = "available", expected: { a: number | null; b: number | null } = { a: null, b: null }) => [
  {
    toolId: "tool-a",
    kind: "agent-harness",
    label: "Tool A",
    state: stateA,
    reportedVersion: versionA,
    capabilities: ["read-write-files", "run-commands", "launch-agent", "wait-for-agent", "read-agent-result"],
    proofs: [
      { capabilityId: "read-write-files", method: "Wrote and read a scratch file.", toolVersion: "1.0", provedAt: NOW.toISOString(), result: "proved", notCovered: [] },
      { capabilityId: "run-commands", method: "Ran a harmless command.", toolVersion: "1.0", provedAt: NOW.toISOString(), result: "proved", notCovered: ["long output"] },
      { capabilityId: "launch-agent", method: "Started a fresh agent with a one-line brief.", toolVersion: "1.0", provedAt: NOW.toISOString(), result: "proved", notCovered: [] },
      { capabilityId: "wait-for-agent", method: "Waited for that agent to finish.", toolVersion: "1.0", provedAt: NOW.toISOString(), result: "proved", notCovered: [] },
      { capabilityId: "read-agent-result", method: "Read the agent's returned line.", toolVersion: "1.0", provedAt: NOW.toISOString(), result: "proved", notCovered: [] },
    ],
    expectedVersion: expected.a,
  },
  {
    toolId: "tool-b",
    kind: "agent-harness",
    label: "Tool B",
    state: "available",
    reportedVersion: "2.0",
    capabilities: ["read-write-files"],
    proofs: [{ capabilityId: "read-write-files", method: "Wrote and read a scratch file.", toolVersion: "2.0", provedAt: NOW.toISOString(), result: "proved", notCovered: [] }],
    expectedVersion: expected.b,
  },
];

const BINDING = { roles: { foreman: "tool-a", builder: "tool-a", reviewer: "tool-b" }, worktreeMethod: "none", channelRef: null, wakeMethod: "person", wakeRef: null, knownLosses: ["No tool can wake on its own."] };

const roots: string[] = [];
let temp: string;
let store: string;

beforeEach(() => {
  temp = platform.describePath(createTempDir("make-docs-w30-p3-")).canonicalPath;
  roots.push(temp);
  store = path.join(temp, "store");
  vi.stubEnv("HOME", temp);
  vi.stubEnv("MAKE_DOCS_HOME", store);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  while (roots.length) {
    const root = roots.pop()!;
    const unlock = (folder: string) => {
      if (!existsSync(folder)) return;
      for (const name of readdirSync(folder)) {
        const entry = path.join(folder, name);
        try {
          chmodSync(entry, 0o755);
        } catch {
          // Best effort.
        }
        if (statSync(entry).isDirectory()) unlock(entry);
      }
    };
    unlock(root);
    cleanupTempDir(root);
  }
});

/* ------------------------------------------------------------------------ */
/* Helpers                                                                  */
/* ------------------------------------------------------------------------ */

type Value = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function project(name = "aurora", config = WORKFLOW_YAML(), projectId = PROJECT_ID, bind = true): string {
  const root = path.join(temp, name);
  mkdirSync(path.join(root, ".make-docs"), { recursive: true });
  writeFileSync(path.join(root, ".make-docs/config.yaml"), `projectId: ${projectId}\nprojectName: ${name}\n${config}`);
  const canonical = platform.describePath(root).canonicalPath;
  if (bind) getInstallationCheckoutId(canonical, store);
  return canonical;
}

/** A second bound checkout of the same project (a separate checkout registration). */
function secondCheckout(name: string, config = WORKFLOW_YAML(), projectName = "aurora"): string {
  const root = path.join(temp, name);
  mkdirSync(path.join(root, ".make-docs"), { recursive: true });
  writeFileSync(path.join(root, ".make-docs/config.yaml"), `projectId: ${PROJECT_ID}\nprojectName: ${projectName}\n${config}`);
  const canonical = platform.describePath(root).canonicalPath;
  const preview = previewInstallationCheckoutMove(canonical, undefined, store);
  registerSeparateInstallationCheckout(canonical, preview.separateReviewDigest!, store);
  return canonical;
}

async function call(id: string, input: Record<string, unknown>, cwd = temp, now = NOW): Promise<Value> {
  const invocation = await invokeOperation(id, input, createExecutionContext({ surface: "test", writesAllowed: true, storeRoot: store, cwd, now: () => now.toISOString() }));
  return invocation.value as Value;
}

function dump(): string {
  const db = new DatabaseSync(path.join(store, "store.db"), { readOnly: true });
  try {
    const tables = (db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name LIKE 'factory_%' ORDER BY name").all() as Array<{ name: string }>).map((row) => row.name);
    return JSON.stringify(tables.map((table) => [table, db.prepare(`SELECT * FROM ${table}`).all()]));
  } finally {
    db.close();
  }
}

function setConfig(root: string, config: string, projectName = "aurora"): void {
  writeFileSync(path.join(root, ".make-docs/config.yaml"), `projectId: ${PROJECT_ID}\nprojectName: ${projectName}\n${config}`);
}

/** The lifecycle runs that the assignment fixtures use, as active runs of the project. */
function ensureRuns(projectId = PROJECT_ID): void {
  withStoreDatabase(store, (db) => {
    for (const runId of ["run-1", "run-2", "run-9"]) {
      if (!readLifecycleRun(db, projectId, runId)) createLifecycleRun(db, { projectId, runId, lifecycleStage: "implementation", committedAt: NOW.toISOString() });
    }
  });
}

/** A claimed quick item in the project, as the factory foreman holds it, and the fixture lifecycle runs. */
function claimedUnit(root: string, title = "Write the notes"): { unit: string; claimId: string } {
  ensureRuns();
  return writeWorkStore(root, (db, workProject) => {
    const unit = createQuickItem(db, workProject.projectId, { title, body: null, links: [] });
    const claimed = claimWorkUnit(db, { unitStoreId: unit.storeId, claimant: "foreman", taskHandle: "run-1", ttlSeconds: 3600, expectedVersion: unit.revision, takeover: null }, { now: NOW });
    if (claimed.result !== "claimed") throw new Error(`claim refused: ${claimed.refusal}`);
    return { unit: unit.coordinate, claimId: claimed.claim.claimId };
  }, { storeRoot: store, now: NOW });
}

/** Save the tools and the workflow, pass a test task, and return the ready plan digest. */
async function readyWorkflow(root: string, options: { saveTools?: boolean } = {}): Promise<string> {
  if (options.saveTools !== false) expect((await call("factory.tools.save", { tools: TOOLS() })).result).toBe("saved");
  const saved = await call("factory.workflow.save", { targetRoot: root, workflow: "ship", binding: BINDING });
  expect(saved.result, JSON.stringify(saved)).toBe("saved");
  expect(saved.readiness).toBe("wired");
  const proof = await call("factory.proof.save", { targetRoot: root, workflow: "ship", outcome: "passed", testTask: "Write one line and review it.", planDigest: saved.revision.planDigest, path: ["builder: tool-a", "reviewer: tool-b"], manualSteps: ["Approve the app permission."] });
  expect(proof.result, JSON.stringify(proof)).toBe("saved");
  expect(proof.readiness).toBe("ready");
  return saved.revision.planDigest as string;
}

/* ------------------------------------------------------------------------ */
/* Registry, names, profile, and scope (T1, T10, T25, A25)                  */
/* ------------------------------------------------------------------------ */


describe("W36 P10 selection through shared operation core", () => {
  const catalog = [{ provider: "fixture-provider", model: "fixture-model", efforts: ["fixture-effort"], source: "tool own listing", observedAt: NOW.toISOString(), toolVersion: "1.0" }];
  for (const surface of ["shared-core"] as const) {
    for (const [model, effort, refusal] of [["fixture-model", "fixture-effort", null], ["absent", "fixture-effort", "model-not-in-catalog"], ["fixture-model", "absent", "effort-not-supported"]] as const) {
      it(`${surface}: ${model} / ${effort}`, async () => {
        const config = WORKFLOW_YAML().replace("          job: Build the unit.", `          selection: {provider: fixture-provider, model: ${model}, effort: ${effort}}\n          job: Build the unit.`);
        const root = project("selection", config);
        const tools = TOOLS().map(tool => ({ ...tool, selectionCatalog: catalog }));
        const saved = await call("factory.tools.save", { tools });
        expect(saved.tools[0].selectionCatalog).toEqual(catalog);
        const ctx = createExecutionContext({ surface: "test", writesAllowed: true, storeRoot: store, cwd: root, now: () => NOW.toISOString(), storeSession: async (_a, _o, _d, _t, run) => run() });
        const result = (await invokeOperation("factory.workflow.save", { targetRoot: root, workflow: "ship", binding: BINDING }, ctx)).value as Value;
        if (refusal) expect(result.refusal).toBe(refusal);
        else expect(result.revision.number).toBe(1);
      });
    }
  }
});

import { InstallationStateError } from "../src/store/installation-state";
import { StoreUnavailableError, storeAccessCause } from "../src/store/database";
import { nestedHomeOrientation } from "../src/operations/nested-home-orientation";
describe("MD3-D Store causes and orientation", () => {
  for (const [code, cause] of [["access-denied", "write-permission-denied"], ["contention-timeout", "lock-held"], ["owner-unverified", "owner-uncertain"], ["unsafe-path", "unsafe-path"]] as const) {
    it(code, () => {
      const issue = { code, path: "fixture/store", operation: "open", retryable: code === "contention-timeout", attempts: 1, waitedMs: 0, cause: "fixture" };
      const error = new StoreUnavailableError(issue);
      expect(error.cause).toBe(cause);
      const wrapped = new InstallationStateError("store-unavailable", error.message, issue);
      expect(wrapped.cause).toBe(cause);
      expect(wrapped.nextAction).toBe(error.nextAction);
      expect(error.message).toContain(storeAccessCause(issue)!.nextAction);
    });
  }
  it("nested home line leaves selection alone", () => {
    const outer = project("outer", WORKFLOW_YAML(), "outer-project");
    const inner = path.join(outer, "inner");
    mkdirSync(path.join(inner, ".make-docs"), { recursive: true });
    writeFileSync(path.join(inner, ".make-docs/config.yaml"), "projectId: inner-project\nprojectName: inner\n");
    getInstallationCheckoutId(inner, store);
    expect(nestedHomeOrientation(inner, store)).toContain("This folder belongs to project inner (checkout");
    expect(nestedHomeOrientation(inner, store)).toContain("A parent folder belongs to project outer");
    expect(nestedHomeOrientation(outer, store)).toBeNull();
  });
});

describe("MD3-R4 to R8 observation acceptance", () => {
  const selection = { provider: "fixture-provider", model: "fixture-model", effort: "fixture-effort" };
  for (const [label, observed, losses, refusal] of [
    ["attested", { ...selection, source: "tool-reported" }, [], null],
    ["effort mismatch", { ...selection, effort: "other", source: "tool-reported" }, [], "model-mismatch"],
    ["provider mismatch", { ...selection, provider: "other", source: "harness-metadata" }, [], "model-mismatch"],
    ["absent", undefined, [], "model-unattested"],
    ["partial", { model: selection.model, source: "tool-reported" }, [], "model-unattested"],
    ["self report", { ...selection, source: "agent-self-report" }, [], "model-unattested"],
    ["self mismatch", { ...selection, model: "other", source: "agent-self-report" }, [], "model-mismatch"],
    ["accepted loss", undefined, ["builder:model-unattested", "builder:effort-unattested"], null],
    ["effort unattested", { provider: selection.provider, model: selection.model, source: "harness-metadata" }, [], "effort-unattested"],
    ["default", undefined, [], null],
  ] as const) {
    it(label, async () => {
      const config = label === "default" ? WORKFLOW_YAML() : WORKFLOW_YAML().replace("          job: Build the unit.", "          selection: {provider: fixture-provider, model: fixture-model, effort: fixture-effort}\n          job: Build the unit.");
      const root = project("observation", config);
      const catalog = { provider: selection.provider, model: selection.model, efforts: [selection.effort], source: "own listing", observedAt: NOW.toISOString(), toolVersion: "1.0" };
      await call("factory.tools.save", { tools: TOOLS().map(tool => ({ ...tool, selectionCatalog: [{ ...catalog, toolVersion: tool.reportedVersion }] })) });
      const saved = await call("factory.workflow.save", { targetRoot: root, workflow: "ship", binding: { ...BINDING, knownLosses: [...losses] } });
      expect(saved.result, JSON.stringify(saved)).toBe("saved");
      await call("factory.proof.save", { targetRoot: root, workflow: "ship", outcome: "passed", testTask: "Fixture", planDigest: saved.revision.planDigest, path: ["builder: tool-a", "reviewer: tool-b"], manualSteps: [] });
      const { unit, claimId } = claimedUnit(root);
      const started = await call("factory.assignment.start", { ...reservation(store, PROJECT_ID, "builder", catalog), targetRoot: root, workflow: "ship", unit, role: "builder", runId: "run-1", claimId });
      expect(started.result, JSON.stringify(started)).toBe("started");
      const mark = await call("factory.assignment.save", { requestId: randomUUID(), targetRoot: root, assignmentId: started.assignment.assignmentId, expectedVersion: started.assignment.version, claimId, launchState: "launching" });
      expect(mark.assignment.launch.launch_state).toBe("launching");
      let version = mark.assignment.version;
      const move = async (status: string, reason: string, observation?: unknown) => {
        const value = await call("factory.assignment.save", { requestId: randomUUID(), targetRoot: root, assignmentId: started.assignment.assignmentId, expectedVersion: version, claimId, status, reason, ...(status === "running" ? { taskHandle: "builder-task" } : {}), ...(observation ? { observed: observation } : {}) });
        if (value.result === "updated") version = value.assignment.version;
        return value;
      };
      await move("running", "tool-started");
      await move("returned", "result-returned");
      await move("in-review", "sent-to-review");
      const result = await move("accepted", "review-passed", observed);
      if (refusal) expect(result.refusal).toBe(refusal);
      else { expect(result.result).toBe("updated"); expect(result.assignment.observedSelection.provider).toBe(observed?.provider ?? "unknown"); }
    });
  }
});

const CLI_PATH = path.resolve(import.meta.dirname, "../dist/index.js");

function runCliIn(cwd: string, args: string[]) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], { cwd, encoding: "utf8", env: { ...process.env, MAKE_DOCS_HOME: store } });
}

describe("P10 CLI and MCP selection parity", () => {
  /** A project set up with a generic MCP client grant, as an agent's working folder. */
  function grantedHome(): string {
    const home = path.join(temp, "home");
    mkdirSync(home);
    const plan = prepareGenericMcpSetup({ clientLabel: "p3-grants", storeRoot: store, executable: verifyMakeDocsExecutable({ executablePath: CLI_PATH }) });
    const connection = (plan.configuration as { mcpServers: { "make-docs": { env: Record<string, string> } } }).mcpServers["make-docs"].env;
    applyGenericMcpSetup(plan);
    const setup = runCliIn(home, ["setup", "--target", home, "--yes", "--no-codex", "--no-claude-code", "--no-skills", "--generic-mcp-client", "p3-grants", "--json"]);
    expect(setup.status, setup.stdout + setup.stderr).toBe(0);
    vi.stubEnv(MCP_CONNECTION_ID_ENV, connection.MAKE_DOCS_MCP_CONNECTION_ID!);
    vi.stubEnv(MCP_CONNECTION_KEY_ENV, connection.MAKE_DOCS_MCP_CONNECTION_KEY!);
    return platform.describePath(home).canonicalPath;
  }

  /** A project that setup made with the same generic MCP client grant, with the factory block added. */
  function grantedProject(name: string): { root: string; projectId: string } {
    const root = path.join(temp, name);
    mkdirSync(root);
    const setup = runCliIn(root, ["setup", "--target", root, "--yes", "--no-codex", "--no-claude-code", "--no-skills", "--generic-mcp-client", "p3-grants", "--json"]);
    expect(setup.status, setup.stdout + setup.stderr).toBe(0);
    const file = path.join(root, ".make-docs/config.yaml");
    const config: Record<string, unknown> = { ...(parseYaml(readFileSync(file, "utf8")) as Record<string, unknown>), projectName: name, ...(parseYaml(WORKFLOW_YAML()) as Record<string, unknown>) };
    writeFileSync(file, stringifyYaml(config));
    const canonical = platform.describePath(root).canonicalPath;
    // A Store write records the project name in the project register.
    writeWorkStore(canonical, () => null, { storeRoot: store, now: NOW });
    return { root: canonical, projectId: String(config.projectId) };
  }


  it("records the catalog through CLI and MCP and refuses the same unavailable selection", async () => {
    const home = grantedHome();
    const { root } = grantedProject("parity");
    vi.spyOn(process, "cwd").mockReturnValue(home);
    const catalog = [{ provider: "fixture-provider", model: "fixture-model", efforts: ["fixture-effort"], source: "own listing", observedAt: NOW.toISOString(), toolVersion: "1" }];
    const tools = TOOLS().map(tool => ({ ...tool, selectionCatalog: catalog }));
    const cli = runCliIn(home, ["factory", "tools", "save", "--tools-json", JSON.stringify(tools), "--json"]);
    expect(cli.status, cli.stdout + cli.stderr).toBe(0);
    expect(JSON.parse(cli.stdout).tools[0].selectionCatalog).toEqual(catalog);
    const mcp = (await callMakeDocsMcpTool("factory_tools_save", { tools: tools.map(tool => ({ ...tool, expectedVersion: 1 })), allowWrite: true })).result as Value;
    expect(mcp.tools[0].selectionCatalog).toEqual(catalog);
    const config = path.join(root, ".make-docs/config.yaml");
    writeFileSync(config, readFileSync(config, "utf8").replace("job: Build the unit.", "selection: {provider: fixture-provider, model: absent, effort: fixture-effort}\n          job: Build the unit."));
    const fromCli = JSON.parse(runCliIn(home, ["factory", "workflow", "save", "ship", "--target-root", root, "--binding-json", JSON.stringify(BINDING), "--json"]).stdout);
    const fromMcp = (await callMakeDocsMcpTool("factory_workflow_save", { targetRoot: root, workflow: "ship", binding: BINDING, allowWrite: true })).result as Value;
    expect(fromCli.refusal).toBe("model-not-in-catalog");
    expect(fromCli).toEqual(fromMcp);
    writeFileSync(config, readFileSync(config, "utf8").replace("model: absent", "model: fixture-model"));
    const validCli = JSON.parse(runCliIn(home, ["factory", "workflow", "save", "ship", "--target-root", root, "--binding-json", JSON.stringify(BINDING), "--json"]).stdout);
    const validMcp = (await callMakeDocsMcpTool("factory_workflow_save", { targetRoot: root, workflow: "ship", binding: BINDING, expectedVersion: validCli.version, allowWrite: true })).result as Value;
    expect(validCli.result).toBe("saved");
    expect(validMcp.revision.planDigest).toBe(validCli.revision.planDigest);
  });
});

describe("P10 pattern routing and agentic twins", () => {
  it("preserves configured role preferences through a pattern and destination plan adoption", async () => {
    const config = WORKFLOW_YAML().replace("          job: Build the unit.", "          selection: {provider: fixture-provider, model: fixture-model}\n          job: Build the unit.");
    const source = project("pattern-source", config);
    const destination = project("pattern-destination", WORKFLOW_YAML(), "pattern-destination");
    const pattern = await call("factory.pattern.save", { targetRoot: source, fromWorkflow: "ship", name: "Routing preference" });
    const pin = `${pattern.value.patternId}@${pattern.value.revision}`;
    await call("factory.tools.save", { tools: TOOLS().map(tool => ({ ...tool, selectionCatalog: [{ provider: "fixture-provider", model: "fixture-model", efforts: ["fixture-effort"], source: "own listing", observedAt: NOW.toISOString(), toolVersion: "1" }] })) });
    const preview = await call("factory.workflow.save", { targetRoot: destination, workflow: "ship", pattern: pin });
    expect(preview.result).toBe("review");
    const saved = await call("factory.workflow.save", { targetRoot: destination, workflow: "ship", pattern: pin, review: preview.reviewDigest, binding: BINDING });
    expect(saved.result, JSON.stringify(saved)).toBe("saved");
    const configAfter = parseYaml(readFileSync(path.join(destination, ".make-docs/config.yaml"), "utf8"));
    expect(configAfter.factory.workflows.ship.roles.builder.selection).toEqual({ provider: "fixture-provider", model: "fixture-model", effort: "tool-default" });
    withStoreDatabase(store, db => {
      const plan = db.prepare("SELECT plan_json FROM factory_workflow_plans WHERE project_id = ?").get("pattern-destination") as {plan_json: string};
      expect(JSON.parse(plan.plan_json).definition.roles.builder.selection).toEqual(configAfter.factory.workflows.ship.roles.builder.selection);
    });
  });
  for (const [upstream, installed] of [
    ["packages/docs/template/.make-docs/system/contracts/factory-contract.md", ".make-docs/system/contracts/factory-contract.md"],
    ["packages/skills/factory/references/run-loop.md", ".agents/skills/factory/references/run-loop.md"],
  ]) {
    it(`copies ${upstream} byte for byte`, () => {
      expect(readFileSync(path.join(REPO_ROOT, installed!))).toEqual(readFileSync(path.join(REPO_ROOT, upstream!)));
    });
  }
});


describe("P10 correction attempt 1", () => {
  it("omits informational orientation in nested homes without a Store", () => {
    const outer = project("no-store-outer", WORKFLOW_YAML(), "outer", false);
    const inner = path.join(outer, "inner");
    mkdirSync(path.join(inner, ".make-docs"), { recursive: true });
    writeFileSync(path.join(inner, ".make-docs/config.yaml"), "projectId: inner\nprojectName: inner\n");
    const absentStore = path.join(temp, "absent-store");
    expect(nestedHomeOrientation(inner, absentStore)).toBeNull();
    expect(existsSync(absentStore)).toBe(false);
  });
  it("runs work status through the registry in nested homes without a Store or orientation", async () => {
    const outer = project("registry-no-store-outer", WORKFLOW_YAML(), "outer", false);
    const inner = path.join(outer, "inner");
    mkdirSync(path.join(inner, ".make-docs"), { recursive: true });
    writeFileSync(path.join(inner, ".make-docs/config.yaml"), "projectId: inner\nprojectName: inner\n");
    const absentStore = path.join(temp, "registry-absent-store");
    const invocation = await invokeOperation("work.queue.status", { targetRoot: inner }, createExecutionContext({
      surface: "test", cwd: inner, storeRoot: absentStore, now: () => NOW.toISOString(),
    }));
    expect(invocation.value).toMatchObject({ operation: "work.queue.status", mode: "files", storeState: "not-configured" });
    expect(invocation.value).not.toHaveProperty("orientation");
    expect(existsSync(absentStore)).toBe(false);
  });
  it.each([false, true])("does not tell a self-owned lock caller to wait (retryable=%s)", retryable => {
    const error = new StoreUnavailableError({ code: "contention-timeout", path: "fixture/lock", operation: "open", retryable, attempts: 1, waitedMs: 0, cause: "This process already owns the exclusive Store lock." });
    expect(error.cause).toBe("self-owned-lock");
    expect(error.nextAction).toContain("Finish the enclosing Store operation");
    expect(error.message).not.toContain("Wait and run again");
  });
  it("retains an omitted catalog and replaces an explicit empty catalog", async () => {
    project();
    const catalog = [{ provider: "fixture-provider", model: "fixture-model", efforts: [], source: "own listing", observedAt: NOW.toISOString(), toolVersion: "1" }];
    await call("factory.tools.save", { tools: TOOLS().map(tool => ({ ...tool, selectionCatalog: catalog })) });
    const retained = await call("factory.tools.save", { tools: TOOLS("1.1", "available", { a: 1, b: 1 }) });
    expect(retained.tools[0].selectionCatalog).toEqual(catalog);
    const cleared = await call("factory.tools.save", { tools: TOOLS("1.2", "available", { a: 2, b: 2 }).map(tool => ({ ...tool, selectionCatalog: [] })) });
    expect(cleared.tools[0].selectionCatalog).toEqual([]);
  });
  it("tests setup twin instructions from their package source", () => {
    const listing = readFileSync(path.join(REPO_ROOT, "packages/skills/factory-setup/references/find-and-read.md"), "utf8");
    const binding = readFileSync(path.join(REPO_ROOT, "packages/skills/factory-setup/references/wire-and-prove.md"), "utf8");
    expect(listing).toContain("selectionCatalog");
    expect(listing).toContain("tool's own listing");
    expect(binding).toContain("tool-default");
    expect(binding).toContain("<role>:model-unattested");
    expect(binding).toContain("<role>:effort-unattested");
  });
});

/**
 * Make Docs 2.2.0 gave these values for these exact inputs. The full text of
 * a shipped workflow type goes into the plan digest and into the digest of a
 * saved workflow (`factory pattern`). So a change to a shipped type file, or
 * to how a digest is made, ends the `ready` state of each workflow that was
 * ready on 2.2.0. The saved-workflow fixture is a 2.2.0 export of the workflow
 * in WORKFLOW_YAML. The ready-store fixture holds the factory rows that the
 * 2.2.0 code (tag v2.2.0) wrote for that workflow: the tools, their proofs,
 * the saved choices, the `ready` plan revision, and the passing test task.
 * Change a value here only together with a type version bump.
 */
describe("2.2.0 compatibility of ready workflows and saved workflows", () => {
  const TYPE_DIGESTS_2_2_0: Record<string, string> = {
    "build-then-review": "55f89d66034017f21596a866d66561827fd1f2031a7c8cfcbf60ea22f31e04f2",
    "lead-and-specialists": "b7b2c202d332adf59b1ec385b91c1177255b1e723d03b88819b486b463389e5a",
    "staged-backlog": "ed7763ba2b4e6b669dfc4ad84088d4d59f2c8782d5c94dda5fbeefc4e1e220af",
  };
  const READY_PLAN_DIGEST_2_2_0 = "9e116609c6ad3c7828772072b82536c65452f94863facb6cd21cb006537461a0";
  const SAVED_WORKFLOW_FILE = path.join(import.meta.dirname, "fixtures/factory-saved-workflow-2-2-0.json");
  const SAVED_WORKFLOW_ID = "fp-3a7e82a9-6ab7-4908-a2de-b6579bc10506";
  const SAVED_WORKFLOW_DIGEST_2_2_0 = "ffe9fbf5dcc5df8be8d81b5494cd277dad7687ca171663c4e28713236bc74782";
  const PINNED_PLAN_DIGEST_2_2_0 = "9c5bb66e0cd5d7d02eacce49a36d45e59a8bdb4c1c4f335b9383c244834b4811";
  const READY_STORE_FILE = path.join(import.meta.dirname, "fixtures/factory-ready-store-2-2-0.json");
  /** Put the factory rows of a 2.2.0 Store into the test Store, as 2.2.0 wrote them. No operation of this version runs. */
  const seedFactoryRows = (tables: Record<string, Array<Record<string, string | number | null>>>): void => {
    withStoreDatabase(store, (db) => {
      db.exec("BEGIN IMMEDIATE");
      for (const [table, rows] of Object.entries(tables)) {
        for (const row of rows) {
          const columns = Object.keys(row);
          db.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...columns.map((column) => row[column]!));
        }
      }
      db.exec("COMMIT");
    });
  };
  const readiness = async (root: string) => (await call("factory.workflow.show", { targetRoot: root, workflow: "ship" })).live.readiness;

  it("ships each workflow type file with its 2.2.0 bytes", () => {
    expect(Object.keys(TYPE_DIGESTS_2_2_0)).toEqual([...FACTORY_SHIPPED_TYPES]);
    for (const [name, digest] of Object.entries(TYPE_DIGESTS_2_2_0)) {
      const upstream = readFileSync(path.join(REPO_ROOT, "packages/docs/template/.make-docs/system/references/factory/workflows", `${name}.md`));
      expect(createHash("sha256").update(upstream).digest("hex"), name).toBe(digest);
      expect(createHash("sha256").update(shippedTypeBytes(temp, name)!).digest("hex"), `${name} as installed`).toBe(digest);
    }
  });

  it("keeps the ready revision that 2.2.0 saved: ready, same revision, same plan digest, with no new save or proof", async () => {
    const seed = JSON.parse(readFileSync(READY_STORE_FILE, "utf8"));
    expect(seed.producer).toEqual({ name: "make-docs", version: "2.2.0" });
    expect(seed.planDigest).toBe(READY_PLAN_DIGEST_2_2_0);
    const root = project(seed.projectId, WORKFLOW_YAML(), seed.projectId);
    seedFactoryRows(seed.tables);
    const before = dump();
    expect(JSON.parse(before).find(([table]: [string]) => table === "factory_workflow_bindings")[1]).toMatchObject([{ readiness: "ready", ready_revision: seed.readyRevision }]);
    const shown = await call("factory.workflow.show", { targetRoot: root, workflow: seed.workflow });
    expect(shown.live).toMatchObject({ readiness: "ready", readyRevision: seed.readyRevision, matchedRevision: seed.readyRevision, latestRevision: seed.readyRevision, currentPlanDigest: READY_PLAN_DIGEST_2_2_0, drift: [] });
    expect(shown.revision).toMatchObject({ number: seed.readyRevision, planDigest: READY_PLAN_DIGEST_2_2_0, isReady: true });
    expect(shown.revision.createdAt).toBe(seed.tables.factory_workflow_plans[0].created_at);
    expect(dump()).toBe(before);
  });

  it("makes the 2.2.0 plan digest again from a new save and proof", async () => {
    const root = project("compat-source", WORKFLOW_YAML(), "compat-source");
    expect(await readyWorkflow(root)).toBe(READY_PLAN_DIGEST_2_2_0);
    expect(await readiness(root)).toBe("ready");
  });

  it("imports a 2.2.0 saved workflow with the same digest, and its workflow gets the same plan digest and is ready", async () => {
    const text = readFileSync(SAVED_WORKFLOW_FILE, "utf8");
    expect(JSON.parse(text).producer.version).toBe("2.2.0");
    expect(JSON.parse(text).blobs[0].digest).toBe(TYPE_DIGESTS_2_2_0["build-then-review"]);
    const root = project("compat-destination", WORKFLOW_YAML(), "compat-destination");
    expect((await call("factory.tools.save", { tools: TOOLS() })).result).toBe("saved");
    const imported = await call("factory.pattern.import", { file: SAVED_WORKFLOW_FILE });
    expect(imported.value).toMatchObject({ result: "imported", patternId: SAVED_WORKFLOW_ID, revision: 1 });
    expect((await call("factory.pattern.import", { file: SAVED_WORKFLOW_FILE })).value.result).toBe("already-present");
    expect((await call("factory.pattern.show", { selector: SAVED_WORKFLOW_ID })).value.digest).toBe(SAVED_WORKFLOW_DIGEST_2_2_0);
    const pin = `${SAVED_WORKFLOW_ID}@1`;
    const preview = await call("factory.workflow.save", { targetRoot: root, workflow: "ship", pattern: pin });
    expect(preview.result, JSON.stringify(preview)).toBe("review");
    const saved = await call("factory.workflow.save", { targetRoot: root, workflow: "ship", pattern: pin, review: preview.reviewDigest, binding: BINDING });
    expect(saved.result, JSON.stringify(saved)).toBe("saved");
    expect(saved.revision.planDigest).toBe(PINNED_PLAN_DIGEST_2_2_0);
    const proof = await call("factory.proof.save", { targetRoot: root, workflow: "ship", outcome: "passed", testTask: "Write one line and review it.", planDigest: saved.revision.planDigest, path: ["builder: tool-a", "reviewer: tool-b"], manualSteps: [] });
    expect(proof.readiness, JSON.stringify(proof)).toBe("ready");
    expect(await readiness(root)).toBe("ready");
  });
});
