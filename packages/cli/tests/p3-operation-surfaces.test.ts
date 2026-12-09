import { LEGACY_COMPATIBILITY_OPERATION_IDS } from "../src/migration";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { withInstallationDatabase } from "../src/store/installation-state";
import { getStoreDatabasePath, resolveStoreRoot } from "../src/store/paths";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../src/cli";
import {
  callMakeDocsMcpTool,
  deriveMcpToolName,
  MAKE_DOCS_MCP_TOOLS,
} from "../src/mcp/tools";
import { listNativeMcpResources, readNativeMcpResource } from "../src/mcp/resources";
import { createMakeDocsMcpServer } from "../src/mcp/server";
import * as resourceProvider from "../src/operations/resource/provider";
import {
  createExecutionContext,
  OperationApprovalRequiredError,
  OperationWriteDeniedError,
} from "../src/operations/context";
import {
  ADMITTED_OPERATION_IDS,
  getOperation,
  invokeOperation,
  listAdmittedOperations,
  operationCliCommand,
} from "../src/operations/registry";
import { HarnessOperationAccessDeniedError } from "../src/operations/harness-policy";
import { runCliEntry } from "../src/run/entry";
import {
  __setResourceOperationRuntimeForTests,
  loadSystemResourceProvider,
  ResourceOperationError,
  SYSTEM_RESOURCE_ENSURE_APPROVAL,
  SYSTEM_RESOURCE_TYPES,
  SYSTEM_RESOURCE_TYPE_DIRECTORIES,
  type SystemResourceProjectContext,
  type SystemResourceProviderEntry,
  type SystemResourceProviderInventory,
} from "../src/operations/resource";

const tempRoots: string[] = [];

afterEach(() => {
  __setResourceOperationRuntimeForTests(null);
  vi.restoreAllMocks();
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("W19 R1 P3 admitted operation surfaces", () => {
  it("pins the exact 24 P3 IDs and separate later-phase admissions", () => {
    const admitted = listAdmittedOperations();
    const r2P4Ids = ["performance.evidence.validate"];
    const r3Ids = ["project.state.status", "project.state.recover"];
    const r4Ids = [
      "project.persona.list",
      "project.layout.preview",
      "project.layout.prepare",
      "project.layout.apply",
      "project.layout.verify",
    ];
    const w23R0P2Ids = ["work.backlog.snapshot"];
    const w23R0P5Ids = ["work.backlog-cache.lookup", "work.backlog-cache.write"];
    // W32 R0 P3 admits `project.register.list` (`make-docs project list`) separately.
    const w32R0P3Ids = ["project.register.list"];
    // W34 R0 P1 admits the four Skill check operations (PRD 39 R-SKILL-CHECK-1).
    const w34R0P1Ids = ["decomposition.output.validate", "project.relations.list", "project.markdown-style.validate", "project.markdown-style.repair"];
    // W35 R0 P1 admits the project checkpoint (PRD 39 R-CHECKPOINT-CMD-1).
    const w35R0P1Ids = ["project.checkpoint.run"];
    expect(admitted.filter(entry => w35R0P1Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual([{ id: "project.checkpoint.run", status: "active" }]);
    // W29 R0 P4 admits the nine work queue operations (PRD 52 R-WORK-QUEUE-12).
    const w29R0P4Ids = ["status", "sync", "next", "claim", "release", "report", "close", "export", "add"].map((verb) => `work.queue.${verb}`);
    // W30 R0 P3 admits the ten factory operations (PRD 53 R-FACTORY-49).
    const w30R0P3Ids = ["factory.pattern.save","factory.pattern.list","factory.pattern.show","factory.pattern.export","factory.pattern.import","factory.pattern.remove","factory.status","factory.tools.save","factory.workflow.save","factory.workflow.show","factory.workflow.list","factory.proof.save","factory.assignment.start","factory.assignment.save","factory.assignment.list","factory.restore","factory.tools.list","factory.file-backup.save","factory.grant-use.record","factory.workflow.clean"];
    expect(admitted.filter(entry => w30R0P3Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual(
      w30R0P3Ids.map(id => ({ id, status: "active" })),
    );
    expect(admitted.filter(entry => w29R0P4Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual(
      w29R0P4Ids.map(id => ({ id, status: "active" })),
    );
    expect(admitted.filter(entry => w34R0P1Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual(
      w34R0P1Ids.map(id => ({ id, status: "active" })),
    );
    const p3Admitted = admitted.filter((entry) => !entry.id.startsWith("decision.") && !["work.evidence.checkpoint", "work.evidence.export", "work.evidence.import"].includes(entry.id) && !w34R0P1Ids.includes(entry.id) && !w35R0P1Ids.includes(entry.id) && !w29R0P4Ids.includes(entry.id) && !w30R0P3Ids.includes(entry.id) && !w32R0P3Ids.includes(entry.id) && !entry.id.startsWith("backlog.review.") && !entry.id.startsWith("project.path-hygiene.") && !entry.id.startsWith("project.doctor.") && !entry.id.startsWith("setup.store.") && !entry.id.startsWith("project.checkout-release.") && !entry.id.startsWith("project.checkout-move.") && !entry.id.startsWith("project.checkout-register.") && !r2P4Ids.includes(entry.id) && !r3Ids.includes(entry.id) && !r4Ids.includes(entry.id) && !w23R0P2Ids.includes(entry.id) && !w23R0P5Ids.includes(entry.id));
    expect(admitted.filter(entry => r2P4Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual([
      { id: "performance.evidence.validate", status: "active" },
    ]);
    expect(admitted.filter(entry => r3Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual([
      { id: "project.state.status", status: "active" },
      { id: "project.state.recover", status: "active" },
    ]);
    expect(admitted.filter(entry => r4Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual(
      r4Ids.map(id => ({ id, status: "active" })),
    );
    expect(admitted.filter(entry => w23R0P2Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual([
      { id: "work.backlog.snapshot", status: "active" },
    ]);
    expect(admitted.filter(entry => w23R0P5Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual([
      { id: "work.backlog-cache.lookup", status: "active" },
      { id: "work.backlog-cache.write", status: "active" },
    ]);
    expect(admitted.filter(entry => w32R0P3Ids.includes(entry.id)).map(entry => ({ id: entry.id, status: entry.status }))).toEqual([
      { id: "project.register.list", status: "active" },
    ]);
    const p5Admitted = admitted.filter((entry) => entry.id.startsWith("project.path-hygiene."));
    expect(admitted.map((entry) => entry.id)).toEqual([...ADMITTED_OPERATION_IDS]);
    expect(p3Admitted).toHaveLength(24);
    expect(p3Admitted.filter((entry) => entry.status === "active")).toHaveLength(24);
    expect(p3Admitted.filter((entry) => entry.status === "pending")).toHaveLength(0);
    expect(p5Admitted).toEqual([
      expect.objectContaining({ id: "project.path-hygiene.validate", status: "active" }),
      expect.objectContaining({ id: "project.path-hygiene.repair", status: "active" }),
    ]);

    for (const entry of admitted) {
      expect(typeof getOperation(entry.id).handler).toBe(
        entry.status === "active" ? "function" : "undefined",
      );
      expect(operationCliCommand(entry.id)).toBe(entry.cli.command);
    }

    // W33 R0 P5: the usage line comes from each command's help entry.
    expect(operationCliCommand("resource.list")).toBe(
      "make-docs resource list [--type <contract|prompt|reference|template>] [--prefix <path>] [--origin <effective|local|installed>] [--format table|json] [--target <dir>]",
    );
    expect(operationCliCommand("resource.read")).toBe(
      "make-docs resource read <uri> [--origin <effective|local|installed>] [--format raw|json] [--target <dir>]",
    );
    expect(operationCliCommand("resource.ensure")).toBe(
      "make-docs resource ensure <uri> --allow-write --approve resource-projection-write [--dry-run] [--target <dir>]",
    );
    expect(operationCliCommand("project.surface.ensure")).toBe(
      "make-docs project surface ensure <archive|artifacts|assets> [--dry-run] [--target-root <path>] [--json]",
    );
    expect(operationCliCommand("uat.evidence-reference.validate")).toBe(
      "make-docs check uat evidence [--payload-json <file-or-json>] [--target-root <project>] [--persona <slug>] [--json]",
    );

    const lineages = Object.fromEntries(
      admitted
        .filter((entry) => entry.status === "pending")
        .map((entry) => [entry.id, entry.pendingLineage]),
    );
    expect(lineages["project.surface.ensure"]).toBeUndefined();
    expect(Object.entries(lineages).filter(([id]) => id.startsWith("lifecycle."))).toHaveLength(0);
    expect(Object.entries(lineages).filter(([id]) => id.startsWith("uat."))).toHaveLength(0);
    expect(new Set(Object.entries(lineages).filter(([id]) => id.startsWith("uat.")).map(([, value]) => value))).toEqual(new Set());
  });

  it("rejects the 14 retired Playbook and four package registry projections", () => {
    expect(LEGACY_COMPATIBILITY_OPERATION_IDS).toHaveLength(18);
    expect(LEGACY_COMPATIBILITY_OPERATION_IDS.filter((id) => id.startsWith("playbook."))).toHaveLength(14);
    expect(LEGACY_COMPATIBILITY_OPERATION_IDS.filter((id) => id.startsWith("package."))).toHaveLength(4);
    expect(LEGACY_COMPATIBILITY_OPERATION_IDS.some((id) => id.startsWith("protocol."))).toBe(false);
    for (const id of LEGACY_COMPATIBILITY_OPERATION_IDS) {
      expect(() => operationCliCommand(id)).toThrow("Unknown operation identifier");
      expect(() => deriveMcpToolName(id)).toThrow("Unknown operation identifier");
    }
  });

  it("keeps activated UAT inputs strict and rejects unknown IDs", async () => {
    await expect(invokeOperation("uat.scenario.validate", {}, createExecutionContext({ surface: "test" }))).rejects.toThrow();
    // Register D-069, option B (W29 R0 P6): with no Store, a write command refuses before it opens the Store and creates none.
    // The refusal for a Store without installation evidence is covered in w22-r1-ownership.test.ts.
    await expect(runCli(["project", "surface", "ensure", "assets"])).rejects.toThrow("This computer has no Make Docs Store. Nothing changed, and Make Docs created no Store.");
    expect(existsSync(getStoreDatabasePath(resolveStoreRoot()))).toBe(false);
    expect(() => getOperation("unknown.operation")).toThrow("Unknown operation identifier");
  });

  it("has no remaining pending admitted operation after P7 activation", async () => {
    expect(listAdmittedOperations().filter((entry) => entry.status === "pending")).toEqual([]);
    let humanError = "";
    await runCliEntry(runCli, ["project", "surface", "ensure", "assets"], {
      machineReadable: false, writeError: (value) => { humanError += value; },
    });
    // Register D-069, option B (W29 R0 P6): no Store gives the typed Store refusal and creates no Store.
    expect(humanError).toContain("This computer has no Make Docs Store. Nothing changed, and Make Docs created no Store.");
    expect(humanError).toContain("Run make-docs setup to create the Store, then run this command again.");
    expect(existsSync(getStoreDatabasePath(resolveStoreRoot()))).toBe(false);
  });

  it("keeps CLI, derived MCP tools, and native MCP resources byte- and provenance-equivalent", async () => {
    const provider = createProvider();
    vi.spyOn(resourceProvider, "loadInstalledSystemResourceProvider").mockReturnValue({ ok: true, value: provider });
    const project = createProject();
    __setResourceOperationRuntimeForTests(() => ({ provider, project: projectContext(project) }));

    const directList = await invokeOperation(
      "resource.list",
      { targetRoot: project },
      createExecutionContext({ surface: "cli", cwd: project }),
    );
    const toolList = await callMakeDocsMcpTool("resource_list", { targetRoot: project });
    expect(toolList.result).toEqual(directList.value);

    const nativeList = await listNativeMcpResources(project);
    const directUris = (directList.value as { resources: Array<{ uri: string }> }).resources.map(
      (entry) => entry.uri,
    );
    expect(nativeList.resources.map((entry) => entry.uri)).toEqual(directUris);
    expect(directUris).toHaveLength(4);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createMakeDocsMcpServer();
    const client = new Client({ name: "p3-test", version: "1.0.0" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    const protocolList = await client.listResources({});
    expect(protocolList.resources.map((entry) => entry.uri)).toEqual([...directUris, "ui://make-docs/backlog-review/v1.html"]);

    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await runCli(["resource", "list", "--target", project, "--format", "json"]);
    const cliList = JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join(""));
    expect(cliList).toEqual(directList.value);
    stdout.mockClear();

    for (const type of SYSTEM_RESOURCE_TYPES) {
      const entry = provider.resources.find((candidate) => candidate.identity.type === type)!;
      const directRead = await invokeOperation(
        "resource.read",
        { uri: entry.identity.uri, targetRoot: project },
        createExecutionContext({ surface: "cli", cwd: project }),
      );
      const toolRead = await callMakeDocsMcpTool("resource_read", {
        uri: entry.identity.uri,
        targetRoot: project,
      });
      expect(toolRead.result).toEqual(directRead.value);
      await runCli([
        "resource",
        "read",
        entry.identity.uri,
        "--target",
        project,
        "--format",
        "json",
      ]);
      expect(
        JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join("")),
      ).toEqual(directRead.value);
      stdout.mockClear();

      const nativeRead = await readNativeMcpResource(entry.identity.uri, project);
      const resource = (directRead.value as { resource: Record<string, unknown> & { content: { data: string }; mediaType: string; provenance: unknown } }).resource;
      expect(nativeRead.contents[0]).toMatchObject({
        uri: entry.identity.uri,
        mimeType: resource.mediaType,
        blob: resource.content.data,
        _meta: { makeDocs: expect.objectContaining({ provenance: resource.provenance }) },
      });
      const protocolRead = await client.readResource({ uri: entry.identity.uri });
      expect(protocolRead.contents[0]).toMatchObject({
        uri: entry.identity.uri,
        mimeType: resource.mediaType,
        blob: resource.content.data,
      });
    }

    await client.close();
    await server.close();

    expect(existsSync(path.join(project, ".make-docs"))).toBe(false);
  });

  it("implements resource filters, origins, table, raw, and JSON modes", async () => {
    const provider = createProvider();
    const project = createProject();
    const contract = provider.resources.find((entry) => entry.identity.type === "contract")!;
    const overrideBytes = Buffer.from("local contract bytes\n");
    const relativePath = projectionPath(contract);
    mkdirSync(path.dirname(path.join(project, relativePath)), { recursive: true });
    writeFileSync(path.join(project, relativePath), overrideBytes);
    const overrideEvidence = {
      ...managedEvidence(provider, contract),
      ownership: "project-override" as const,
      expectedDigest: createHash("sha256").update(overrideBytes).digest("hex"),
    };
    __setResourceOperationRuntimeForTests(() => ({
      provider,
      project: projectContext(project, [overrideEvidence]),
    }));

    const listTool = MAKE_DOCS_MCP_TOOLS.find((tool) => tool.name === "resource_list")!;
    const readTool = MAKE_DOCS_MCP_TOOLS.find((tool) => tool.name === "resource_read")!;
    expect(Object.keys(listTool.inputSchema)).toEqual(
      expect.arrayContaining(["origin", "prefix", "targetRoot", "type"]),
    );
    expect(Object.keys(readTool.inputSchema)).toEqual(
      expect.arrayContaining(["origin", "targetRoot", "uri"]),
    );
    expect(listTool.inputSchema).not.toHaveProperty("format");
    expect(readTool.inputSchema).not.toHaveProperty("format");

    const mcpLocalList = await callMakeDocsMcpTool("resource_list", {
      targetRoot: project,
      type: "contract",
      prefix: contract.identity.path,
      origin: "local",
    });
    expect(mcpLocalList.result).toMatchObject({ schemaVersion: 1, origin: "local" });
    expect(
      (mcpLocalList.result as { resources: Array<{ result: { value: { origin: string } } }> })
        .resources,
    ).toEqual([
      expect.objectContaining({
        result: expect.objectContaining({
          value: expect.objectContaining({ origin: "project-override" }),
        }),
      }),
    ]);

    const mcpInstalledRead = await callMakeDocsMcpTool("resource_read", {
      uri: contract.identity.uri,
      targetRoot: project,
      origin: "installed",
    });
    expect(mcpInstalledRead.result).toMatchObject({
      schemaVersion: 1,
      origin: "installed",
      resource: {
        origin: "installed-machine",
        content: { data: Buffer.from("contract bytes\n").toString("base64") },
      },
    });

    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await runCli(["resource", "list", "--target", project]);
    const table = stdout.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(table).toContain("TYPE\tURI\tORIGIN\tSTATE");
    expect(table).toContain(`${contract.identity.uri}\tproject-override\texplicit-override`);
    stdout.mockClear();

    await runCli([
      "resource",
      "list",
      "--target",
      project,
      "--type",
      "contract",
      "--prefix",
      contract.identity.path,
      "--origin",
      "local",
      "--format",
      "json",
    ]);
    const localList = JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join(""));
    expect(localList).toMatchObject({ schemaVersion: 1, origin: "local" });
    expect(localList.resources).toHaveLength(1);
    expect(localList.resources[0].result.value.origin).toBe("project-override");
    stdout.mockClear();

    await runCli([
      "resource",
      "list",
      "--target",
      project,
      "--origin",
      "installed",
      "--format",
      "json",
    ]);
    const installedList = JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join(""));
    expect(installedList.resources).toHaveLength(4);
    expect(
      installedList.resources.every(
        (entry: { result: { value: { origin: string } } }) =>
          entry.result.value.origin === "installed-machine",
      ),
    ).toBe(true);
    stdout.mockClear();

    await runCli(["resource", "read", contract.identity.uri, "--target", project]);
    expect(Buffer.concat(stdout.mock.calls.map(([chunk]) => Buffer.from(chunk as Uint8Array)))).toEqual(
      overrideBytes,
    );
    stdout.mockClear();

    await runCli([
      "resource",
      "read",
      contract.identity.uri,
      "--target",
      project,
      "--origin",
      "installed",
    ]);
    expect(Buffer.concat(stdout.mock.calls.map(([chunk]) => Buffer.from(chunk as Uint8Array)))).toEqual(
      Buffer.from("contract bytes\n"),
    );
    stdout.mockClear();

    await runCli([
      "resource",
      "read",
      contract.identity.uri,
      "--target",
      project,
      "--origin",
      "local",
      "--format",
      "json",
    ]);
    const localRead = JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join(""));
    expect(localRead).toMatchObject({
      schemaVersion: 1,
      origin: "local",
      resource: {
        origin: "project-override",
        provenance: { source: "project-override" },
        content: { data: overrideBytes.toString("base64") },
      },
    });
  });

  it("rejects invalid resource formats and command-specific flags", async () => {
    await expect(runCli(["resource", "list", "--format", "raw"])).rejects.toThrow(
      "Resource list format must be table or json",
    );
    await expect(
      runCli(["resource", "read", "make-docs://system/contract/x.md", "--format", "table"]),
    ).rejects.toThrow("Resource read format must be raw or json");
    await expect(runCli(["resource", "list", "--json"])).rejects.toThrow("Unknown option");
    await expect(
      runCli(["resource", "read", "make-docs://system/contract/x.md", "--type", "contract"]),
    ).rejects.toThrow("not valid for resource read");
    await expect(
      runCli([
        "resource",
        "ensure",
        "make-docs://system/contract/x.md",
        "--origin",
        "local",
      ]),
    ).rejects.toThrow("not valid for resource ensure");
    await expect(runCli(["resource", "list", "--origin", "remote"])).rejects.toThrow(
      "requires effective, local, or installed",
    );
  });

  it("enforces ensure write permission, approval, and stable failure codes", async () => {
    const provider = createProvider();
    const project = createProject();
    const entry = provider.resources[0]!;
    const secondEntry = provider.resources[1]!;
    const projectState = projectContext(
      project,
      provider.resources.map((candidate) => managedEvidence(provider, candidate)),
    );
    __setResourceOperationRuntimeForTests(() => ({ provider, project: projectState }));
    const input = { uri: entry.identity.uri, targetRoot: project };
    // A write command no longer creates a missing Store (register D-069, option B, W29 R0 P6).
    // Create it here the way the shared Store session used to, so this test keeps checking permission and approval.
    withInstallationDatabase(project, () => undefined);

    await expect(
      runCli(["resource", "ensure", entry.identity.uri, "--target", project]),
    ).rejects.toBeInstanceOf(OperationWriteDeniedError);

    await expect(
      invokeOperation("resource.ensure", input, createExecutionContext({ surface: "test" })),
    ).rejects.toBeInstanceOf(OperationWriteDeniedError);
    await expect(
      invokeOperation(
        "resource.ensure",
        input,
        createExecutionContext({ surface: "test", writesAllowed: true }),
      ),
    ).rejects.toBeInstanceOf(OperationApprovalRequiredError);

    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await runCli([
      "resource",
      "ensure",
      entry.identity.uri,
      "--target",
      project,
      "--allow-write",
      "--approve",
      SYSTEM_RESOURCE_ENSURE_APPROVAL,
    ]);
    expect(JSON.parse(stdout.mock.calls.map(([chunk]) => String(chunk)).join(""))).toMatchObject({
      action: "created",
    });
    expect(existsSync(path.join(project, projectionPath(entry)))).toBe(true);

    const secondInput = { uri: secondEntry.identity.uri, targetRoot: project };
    await expect(
      callMakeDocsMcpTool("resource_ensure", secondInput),
    ).rejects.toBeInstanceOf(OperationWriteDeniedError);
    await expect(
      callMakeDocsMcpTool("resource_ensure", {
        ...secondInput,
        allowWrite: true,
      }),
    ).rejects.toBeInstanceOf(OperationApprovalRequiredError);
    await expect(callMakeDocsMcpTool("resource_ensure", {
      ...secondInput,
      allowWrite: true,
      approvals: [SYSTEM_RESOURCE_ENSURE_APPROVAL],
    })).rejects.toBeInstanceOf(HarnessOperationAccessDeniedError);
    expect(existsSync(path.join(project, projectionPath(secondEntry)))).toBe(false);

    const missing = invokeOperation(
      "resource.read",
      { uri: "make-docs://system/contract/missing.md", targetRoot: project },
      createExecutionContext({ surface: "test" }),
    );
    await expect(missing).rejects.toBeInstanceOf(ResourceOperationError);
    await expect(missing).rejects.toMatchObject({ code: "resource-not-found" });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createMakeDocsMcpServer();
    const client = new Client({ name: "p3-failure-test", version: "1.0.0" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    await expect(
      client.readResource({ uri: "make-docs://system/contract/missing.md" }),
    ).rejects.toMatchObject({
      code: ErrorCode.InvalidParams,
      data: {
        makeDocs: expect.objectContaining({
          code: "resource-not-found",
          uri: "make-docs://system/contract/missing.md",
        }),
      },
    });
    await client.close();
    await server.close();
  });
});

function createProvider(): SystemResourceProviderInventory {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-p3-provider-"));
  tempRoots.push(root);
  mkdirSync(path.join(root, ".make-docs"), { recursive: true });
  writeFileSync(
    path.join(root, ".make-docs/system-resources.catalog.json"),
    JSON.stringify({
      schemaVersion: 1,
      pathBase: "template-root",
      identityTemplate: "make-docs://system/{type}/{path}",
      defaultMediaType: "text/markdown; charset=utf-8",
      mcpResources: SYSTEM_RESOURCE_TYPES.map((type) => ({
        uri: `make-docs://system/${type}/${type}.md`,
        profiles: ["core"],
      })),
      resourceTypes: SYSTEM_RESOURCE_TYPES.map((type) => ({
        type,
        sourceRoot: `.make-docs/system/${SYSTEM_RESOURCE_TYPE_DIRECTORIES[type]}`,
        include: ["*.md"],
        exclude: [],
      })),
    }),
  );
  for (const type of SYSTEM_RESOURCE_TYPES) {
    const directory = path.join(
      root,
      ".make-docs",
      "system",
      SYSTEM_RESOURCE_TYPE_DIRECTORIES[type],
    );
    mkdirSync(directory, { recursive: true });
    writeFileSync(path.join(directory, `${type}.md`), `${type} bytes\n`);
  }
  const loaded = loadSystemResourceProvider({
    root,
    packageName: "p3-fixture",
    version: "1.0.0",
    immutableRef: "p3-fixture@1.0.0",
    source: "test",
  });
  if (!loaded.ok) throw new Error(loaded.error.message);
  return loaded.value;
}

function createProject(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-p3-project-"));
  tempRoots.push(root);
  return root;
}

function projectContext(
  projectRoot: string,
  evidence: SystemResourceProjectContext["evidence"] = [],
): SystemResourceProjectContext {
  return { projectRoot, evidence };
}

function managedEvidence(
  provider: SystemResourceProviderInventory,
  entry: SystemResourceProviderEntry,
) {
  return {
    uri: entry.identity.uri,
    selected: true,
    ownership: "managed-projection" as const,
    expectedDigest: entry.digest,
    providerImmutableRef: provider.provider.identity.immutableRef,
    localPath: projectionPath(entry),
  };
}

function projectionPath(entry: SystemResourceProviderEntry): string {
  return `.make-docs/system/${SYSTEM_RESOURCE_TYPE_DIRECTORIES[entry.identity.type]}/${entry.identity.path}`;
}

function pendingCliArgs(command: string): string[] {
  return command
    .replace("<archive|artifacts|assets>", "assets")
    .split(" ")
    .slice(1);
}
