import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  NAME_CATALOG,
  NAME_GROUPS,
  NAME_END_WORDS,
  NAME_OWNER_DECISIONS,
  checkNameCatalogCoverage,
  compareBacklogAppPaths,
  compareMcpProfileNames,
  comparePrdCommandList,
  compareRRun1,
  compareRRun4,
  markdownSection,
  mcpNameForCliPath,
  parsePrdGroupedOperationTable,
  parsePrdOperationTable,
  validateNameCatalog,
  type NameCatalogEntry,
  type NameCatalogSources,
} from "../src/operations/name-catalog";
import { ADMITTED_OPERATION_IDS, listOperations } from "../src/operations/registry";
import { MAKE_DOCS_MCP_TOOLS, listDerivedMcpOperationTools } from "../src/mcp/tools";
import { WORK_STORE_OPERATIONS } from "../src/operations/work/work-store";
import { PACKAGE_ROOT } from "../src/utils";

import { CURRENT_STORE_SCHEMA_VERSION } from "../src/store/database";

const REPO_ROOT = path.resolve(PACKAGE_ROOT, "../..");
const readPrd = (file: string) => readFileSync(path.join(REPO_ROOT, "docs/prd", file), "utf8");
const PRD_39 = readPrd("39-cli-command-model-and-operation-registry.md");
const PRD_52 = readPrd("52-work-store-and-work-queue.md");
const PRD_53 = readPrd("53-factory-setup-and-orchestration.md");
const PRD_25 = readPrd("25-typescript-runtime-cli-mcp-operation-boundaries.md");
const PRD_51 = readPrd("51-backlog-review-and-reporting.md");

function realSources(): NameCatalogSources {
  const operations = listOperations();
  return {
    registeredOperationIds: operations.map((operation) => operation.id),
    currentCliByOperation: new Map(operations.map((operation) => [operation.id, `${operation.cli.root} ${operation.cli.path}`])),
    currentMcpByOperation: new Map(listDerivedMcpOperationTools().map((tool) => [tool.operation, tool.name])),
    handDefinedTools: MAKE_DOCS_MCP_TOOLS.filter((tool) => tool.operation === undefined).map((tool) => tool.name),
    mutatesByOperation: new Map(operations.map((operation) => [operation.id, operation.mutates])),
  };
}

function requirementLine(markdown: string, id: string): string {
  const line = markdown.split("\n").find((candidate) => candidate.startsWith(`- ${id} `));
  if (!line) throw new Error(`${id} not found`);
  return line;
}

// Decision #35: Track A ships schema 9. Only these schema-10 release-unit
// names are deferred; the integrated branch (schema 10) checks every PRD row.
const TRACK_A = CURRENT_STORE_SCHEMA_VERSION < 10;
const SCHEMA_10_OPERATIONS = new Set([
  "work.evidence.checkpoint", "work.evidence.export", "work.evidence.import",
  "factory.pattern.save", "factory.pattern.list", "factory.pattern.show",
  "factory.pattern.export", "factory.pattern.import", "factory.pattern.remove",
]);
const SCHEMA_10_TOOLS = new Set([
  "work_evidence_checkpoint", "work_evidence_export", "work_evidence_import",
  "factory_pattern_save", "factory_pattern_list", "factory_pattern_show",
  "factory_pattern_export", "factory_pattern_import", "factory_pattern_remove",
  "decision_scope_start", "decision_scope_show", "decision_scope_change",
  "decision_scope_end", "decision_scope_revoke", "decision_log_add",
  "decision_log_list", "decision_overrule",
  "project_release_path_preview", "project_release_path_apply",
]);
function trackARows<T extends { id: string }>(rows: T[]): T[] {
  return TRACK_A ? rows.filter((row) => !SCHEMA_10_OPERATIONS.has(row.id)) : rows;
}
function trackAMcpProfiles(markdown: string): string {
  return TRACK_A ? markdown.replace(/`([^`]+)`/g, (token, name: string) =>
    SCHEMA_10_TOOLS.has(name) ? name : token) : markdown;
}

const PRD_LISTS = {
  prd52: (markdown: string) =>
    comparePrdCommandList(
      "PRD 52 Operations",
      trackARows(parsePrdOperationTable(markdownSection(markdown, "### Operations"))),
      NAME_CATALOG,
      // W35 R0 P1: the Operations table also holds the project checkpoint row (PRD 52 R-WORK-CHECKPOINT).
      (item) => item.id.startsWith("work.queue.") || item.id === "project.checkpoint.run",
    ),
  prd53: (markdown: string) =>
    comparePrdCommandList(
      "PRD 53 Operations",
      trackARows(parsePrdGroupedOperationTable(markdownSection(markdown, "### Operations"))),
      NAME_CATALOG,
      (item) => item.id.startsWith("factory."),
    ),
  doctor: (markdown: string) =>
    comparePrdCommandList(
      "PRD 39 R-DOCTOR",
      parsePrdOperationTable(markdownSection(markdown, "### Project Doctor Commands (R-DOCTOR)")),
      NAME_CATALOG,
      (item) => item.id.startsWith("project.doctor."),
    ),
  skillCheck: (markdown: string) =>
    comparePrdCommandList(
      "PRD 39 R-SKILL-CHECK",
      parsePrdOperationTable(markdownSection(markdown, "### Skill Check Commands (R-SKILL-CHECK)")),
      NAME_CATALOG,
      (item) => item.addedBy === "W34 R0",
    ),
  // W35 R0 P1: the checkpoint command table (PRD 39 R-CHECKPOINT-CMD).
  checkpointCmd: (markdown: string) =>
    comparePrdCommandList(
      "PRD 39 R-CHECKPOINT-CMD",
      parsePrdOperationTable(markdownSection(markdown, "### Project Checkpoint Command (R-CHECKPOINT-CMD)")),
      NAME_CATALOG,
      (item) => item.id === "project.checkpoint.run",
    ),
  storeCmd: (markdown: string) =>
    comparePrdCommandList(
      "PRD 39 R-STORE-CMD",
      parsePrdOperationTable(markdownSection(markdown, "### Project List and Store Maintenance Commands (R-STORE-CMD)")),
      NAME_CATALOG,
      (item) => ["project.register.list", "setup.store.check", "setup.store.clean"].includes(item.id),
    ),
  rRun4: (markdown: string) => compareRRun4(requirementLine(markdown, "R-RUN-4"), NAME_CATALOG),
  rRun1: (markdown: string) => compareRRun1(requirementLine(markdown, "R-RUN-1"), NAME_CATALOG),
  mcpProfiles: (markdown: string) => compareMcpProfileNames(trackAMcpProfiles(markdown), NAME_CATALOG),
  backlogApp: (markdown: string) => compareBacklogAppPaths(markdown, NAME_CATALOG),
};

function find(id: string): NameCatalogEntry {
  const item = NAME_CATALOG.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`No entry ${id}`);
  return item;
}

function rulesFor(entries: readonly NameCatalogEntry[]): string[] {
  return validateNameCatalog(entries).map((problem) => problem.rule);
}

/** A rule-clean fixture entry to break one field at a time. */
function fixture(overrides: Partial<NameCatalogEntry>): NameCatalogEntry {
  const newCli = overrides.newCli ?? "work fixture add";
  return {
    id: "work.fixture.add",
    kind: "operation",
    status: "planned",
    plannedBy: "W29 R0",
    group: "work",
    currentCli: null,
    currentMcp: null,
    formerCli: null,
    formerMcp: null,
    cliCommand: true,
    ...overrides,
    newCli,
    newMcp: overrides.newMcp ?? mcpNameForCliPath(newCli),
  };
}

describe("W33 R0 P1 name catalog", () => {
  it("lists 84 current operations, 6 hand-defined tools, and no planned operations", () => {
    const currentOperations = NAME_CATALOG.filter((item) => item.kind === "operation" && item.status === "current");
    const tools = NAME_CATALOG.filter((item) => item.kind === "hand-defined-tool");
    const plannedOperations = NAME_CATALOG.filter((item) => item.status === "planned");
    expect(currentOperations).toHaveLength(ADMITTED_OPERATION_IDS.length);
    // W33 R0 named 48. W34 R0 P1 planned and landed 4 more, W29 R0 P4 landed 9, W30 R0 P3 landed 10, the W30 R0 follow-up landed 3, the W30 R0 Store lifecycle fixes landed 1, and W35 R0 P1 landed 1.
    expect(currentOperations).toHaveLength(95);
    expect(currentOperations.filter((item) => item.addedBy === "W35 R0").map((item) => item.id)).toEqual(["project.checkpoint.run"]);
    expect(currentOperations.filter((item) => item.addedBy === "W30 R0").map((item) => item.newCli).sort()).toEqual([
      "factory assignment list", "factory assignment save", "factory assignment start", "factory file-backup save", "factory grant-use record",
      "factory proof save", "factory restore", "factory status", "factory tools list", "factory tools save",
      "factory workflow clean", "factory workflow list", "factory workflow save", "factory workflow show",
    ]);
    expect(currentOperations.filter((item) => item.addedBy === "W29 R0").map((item) => item.newCli).sort()).toEqual([
      "work add", "work claim", "work close", "work export", "work next", "work release", "work report", "work status", "work sync",
    ]);
    expect(currentOperations.filter((item) => item.addedBy === "W34 R0").map((item) => item.id).sort()).toEqual([
      "decomposition.output.validate",
      "project.markdown-style.repair",
      "project.markdown-style.validate",
      "project.relations.list",
    ]);
    // W33 R0 P2: a hand-defined tool's ID is its current MCP name.
    expect(tools.map((item) => item.id).sort()).toEqual(
      ["mcp_domains_list", "setup_compatibility_check", "setup_config_read", "setup_manifest_read", "setup_plan", "setup_status"],
    );
    expect(tools.map((item) => item.formerMcp).sort()).toEqual(
      ["compatibility", "config", "domains", "install_plan", "install_status", "manifest"],
    );
    const byWave = (wave: string) => plannedOperations.filter((item) => item.plannedBy === wave).length;
    expect({ w29: byWave("W29 R0"), w30: byWave("W30 R0"), w31: byWave("W31 R0"), w32: byWave("W32 R0"), w34: byWave("W34 R0") }).toEqual({
      w29: 0,
      w30: 0,
      w31: 0,
      w32: 0,
      w34: 0,
    });
  });

  it("passes R-NAME-1 to R-NAME-4 and has unique names", () => {
    expect(validateNameCatalog(NAME_CATALOG)).toEqual([]);
  });

  it("covers every registry operation and hand-defined tool with their current names, and nothing else", () => {
    expect(checkNameCatalogCoverage(NAME_CATALOG, realSources())).toEqual([]);
  });

  it("W33 R0 P2: the live CLI paths and MCP names are the new names", () => {
    const sources = realSources();
    for (const item of NAME_CATALOG.filter((candidate) => candidate.kind === "operation" && candidate.status === "current")) {
      expect(sources.currentCliByOperation.get(item.id), item.id).toBe(item.newCli);
      expect(sources.currentMcpByOperation.get(item.id), item.id).toBe(item.newMcp);
    }
    for (const item of NAME_CATALOG.filter((candidate) => candidate.kind === "hand-defined-tool")) {
      expect(sources.handDefinedTools, item.id).toContain(item.newMcp);
    }
    expect([...sources.currentCliByOperation.values()].some((cli) => cli.startsWith("run "))).toBe(false);
  });

  it("W33 R0 P2: keeps every name from before W33 R0 for the P3 aliases", () => {
    const current = NAME_CATALOG.filter((item) => item.status === "current" && item.addedBy === undefined);
    for (const item of current) {
      expect(item.formerMcp, item.id).toBeTruthy();
      expect(item.formerCli === null, item.id).toBe(!item.cliCommand);
    }
    // W34 R0 P1: an entry added after W33 R0 never had another name.
    for (const item of NAME_CATALOG.filter((candidate) => candidate.addedBy !== undefined)) {
      expect([item.formerCli, item.formerMcp], item.id).toEqual([null, null]);
    }
    expect(NAME_CATALOG.filter((item) => item.status === "planned").every((item) => item.formerCli === null && item.formerMcp === null)).toBe(true);
    expect([find("prd.authority.validate").formerCli, find("prd.authority.validate").formerMcp]).toEqual(["run prd authority validate", "prd_validate"]);
    expect([find("project.checkout-move.preview").formerCli, find("project.checkout-move.preview").formerMcp]).toEqual([
      "project checkout-move preview",
      "checkout_move_preview",
    ]);
    expect(find("setup_status").formerMcp).toBe("install_status");
    const renamedCli = current.filter((item) => item.formerCli !== null && item.formerCli !== item.newCli);
    const renamedMcp = current.filter((item) => item.formerMcp !== item.newMcp);
    expect({ cli: renamedCli.length, mcp: renamedMcp.length }).toEqual({ cli: 32, mcp: 31 });
  });

  it("W33 R0 P2: fails a current entry whose current name is not its new name, or a planned entry with a former name", () => {
    const stale = fixture({ id: "work.stale.add", status: "current", plannedBy: undefined, currentCli: "run work stale add", currentMcp: "work_stale_add", newCli: "work stale add" });
    expect(rulesFor([stale])).toContain("shape");
    expect(rulesFor([fixture({ formerMcp: "fixture_add" })])).toContain("shape");
  });

  it("uses only the eleven groups and retires `run`", () => {
    expect(NAME_GROUPS).toHaveLength(12);
    expect(new Set(NAME_CATALOG.map((item) => item.group))).toEqual(
      new Set(NAME_GROUPS.filter((group) => !["update", "uninstall"].includes(group))),
    );
    expect(NAME_CATALOG.some((item) => item.newCli.startsWith("run "))).toBe(false);
  });

  it("keeps the design's example rows except where a rule or the owner changed them", () => {
    const designRows: Array<[string, string, string]> = [
      ["work.evidence.record", "work evidence record", "work_evidence_record"],
      ["work.evidence.read", "work evidence read", "work_evidence_read"],
      ["work.backlog.snapshot", "backlog snapshot", "backlog_snapshot"],
      ["work.backlog-cache.lookup", "backlog cache lookup", "backlog_cache_lookup"],
      ["work.backlog-cache.write", "backlog cache write", "backlog_cache_write"],
      ["backlog.review.open", "backlog review open", "backlog_review_open"],
      ["lifecycle.start", "lifecycle start", "lifecycle_start"],
      ["prd.authority.validate", "check prd", "check_prd"],
      ["work.queue.next", "work next", "work_next"],
      ["factory.workflow.save", "factory workflow save", "factory_workflow_save"],
      ["project.checkout-move.preview", "project move preview", "project_move_preview"],
      ["project.doctor.check", "project doctor check", "project_doctor_check"],
      ["project.register.list", "project list", "project_list"],
      ["setup.store.check", "setup store check", "setup_store_check"],
    ];
    for (const [id, cli, mcp] of designRows) {
      expect([find(id).newCli, find(id).newMcp], id).toEqual([cli, mcp]);
    }
    // The owner kept `work item resolve` instead of the design row `work resolve` (ND-09).
    expect([find("work.item.resolve").newCli, find("work.item.resolve").newMcp]).toEqual(["work item resolve", "work_item_resolve"]);
    // R-NAME-2 forces a final verb, so the design row `project personas` changes (ND-02).
    expect(find("project.persona.list").newCli).toBe("project persona list");
    expect(rulesFor([fixture({ id: "project.persona.list", group: "project", newCli: "project personas" })])).toContain("R-NAME-2");
  });

  it("records a reason and an owner decision for every shortened path and every MCP-only tool", () => {
    for (const item of NAME_CATALOG) {
      if (item.unshortenedCli !== undefined || !item.cliCommand) {
        expect(item.reason, item.id).toBeTruthy();
        expect(item.decision, item.id).toBeTruthy();
      }
    }
    const used = new Set(NAME_CATALOG.map((item) => item.decision).filter(Boolean));
    expect(NAME_OWNER_DECISIONS.map((decision) => decision.id).filter((id) => !used.has(id))).toEqual([]);
  });

  it("applies the owner's 2026-11-22 decisions", () => {
    const names = (id: string) => [find(id).newCli, find(id).newMcp];
    expect(names("performance.evidence.validate")).toEqual(["check performance-evidence", "check_performance_evidence"]);
    expect(names("project.checkout-register.preview")).toEqual(["project checkout preview", "project_checkout_preview"]);
    expect(names("project.checkout-register.apply")).toEqual(["project checkout apply", "project_checkout_apply"]);
    expect(names("project.state.status")).toEqual(["project state status", "project_state_status"]);
    expect(names("project.state.recover")).toEqual(["project state recover", "project_state_recover"]);
    expect(names("work.item.resolve")).toEqual(["work item resolve", "work_item_resolve"]);
    expect(NAME_CATALOG.some((item) => item.newCli.startsWith("project register "))).toBe(false);
    const outcomes = Object.fromEntries(NAME_OWNER_DECISIONS.map((decision) => [decision.id, decision.outcome]));
    expect(outcomes).toEqual({
      "ND-01": "accepted",
      "ND-02": "accepted",
      "ND-03": "changed",
      "ND-04": "accepted",
      "ND-05": "changed",
      "ND-06": "accepted",
      "ND-07": "changed",
      "ND-08": "accepted",
      "ND-09": "changed",
      "ND-10": "accepted",
      "ND-11": "changed",
    });
    expect(NAME_OWNER_DECISIONS.find(decision=>decision.id==="ND-11")!.choice).toContain("#21");
    for (const decision of NAME_OWNER_DECISIONS) {
      expect(decision.decidedOn, decision.id).toBe(decision.id === "ND-11" ? "2026-12-09" : "2026-11-22");
      expect(Boolean(decision.proposed), decision.id).toBe(decision.outcome === "changed");
    }
  });

  it("lists only end words that are verbs or documented exceptions, and only words the catalog uses", () => {
    const exceptions = NAME_END_WORDS.filter((word) => word.form === "exception");
    expect(exceptions.map((word) => word.word)).toEqual(["lookup", "next", "status"]);
    for (const word of NAME_END_WORDS) {
      expect(Boolean(word.note), word.word).toBe(word.form === "exception");
    }
    const words = NAME_END_WORDS.map((word) => word.word);
    expect(new Set(words).size).toBe(words.length);
    const used = new Set(NAME_CATALOG.filter((item) => item.group !== "check").map((item) => item.newCli.split(" ").at(-1)!));
    expect(words.filter((word) => !used.has(word))).toEqual([]);
  });

  it("puts only read-only registry operations in `check`", () => {
    const checks = NAME_CATALOG.filter((item) => item.group === "check");
    expect(checks).toHaveLength(9);
    const operations = new Map(listOperations().map((operation) => [operation.id, operation]));
    for (const item of checks) expect(operations.get(item.id)?.mutates, item.id).toBe("read");
  });

  it("agrees with the W29 R0 P1 work store operation list", () => {
    for (const operation of WORK_STORE_OPERATIONS) {
      expect([`make-docs ${find(operation.id).newCli}`, find(operation.id).newMcp]).toEqual([operation.cli, operation.mcp]);
    }
  });

  describe("PRD command lists match the catalog", () => {
    it("PRD 52 Operations table", () => expect(PRD_LISTS.prd52(PRD_52)).toEqual([]));
    it("PRD 53 Operations table", () => expect(PRD_LISTS.prd53(PRD_53)).toEqual([]));
    it("PRD 39 R-DOCTOR table", () => expect(PRD_LISTS.doctor(PRD_39)).toEqual([]));
    it("PRD 39 R-STORE-CMD table", () => expect(PRD_LISTS.storeCmd(PRD_39)).toEqual([]));
    it("W34 R0 P1: PRD 39 R-SKILL-CHECK table", () => expect(PRD_LISTS.skillCheck(PRD_39)).toEqual([]));
    it("W35 R0 P1: PRD 39 R-CHECKPOINT-CMD table", () => expect(PRD_LISTS.checkpointCmd(PRD_39)).toEqual([]));
    it("PRD 39 R-RUN-4", () => expect(PRD_LISTS.rRun4(PRD_39)).toEqual([]));
    it("PRD 39 R-RUN-1", () => expect(PRD_LISTS.rRun1(PRD_39)).toEqual([]));
    it("PRD 25 R-MCP-PROFILE tool names", () => expect(PRD_LISTS.mcpProfiles(PRD_25)).toEqual([]));
    it("PRD 51 R-BACKLOG-APP-1 paths", () => expect(PRD_LISTS.backlogApp(PRD_51)).toEqual([]));

    it("reads every row of each table", () => {
      expect(parsePrdOperationTable(markdownSection(PRD_52, "### Operations"))).toHaveLength(15);
      expect(trackARows(parsePrdOperationTable(markdownSection(PRD_52, "### Operations")))).toHaveLength(TRACK_A ? 12 : 15);
      expect(parsePrdGroupedOperationTable(markdownSection(PRD_53, "### Operations"))).toHaveLength(20);
      expect(trackARows(parsePrdGroupedOperationTable(markdownSection(PRD_53, "### Operations")))).toHaveLength(TRACK_A ? 14 : 20);
      expect(parsePrdOperationTable(markdownSection(PRD_39, "### Skill Check Commands (R-SKILL-CHECK)"))).toHaveLength(4);
      expect(parsePrdOperationTable(markdownSection(PRD_39, "### Project Checkpoint Command (R-CHECKPOINT-CMD)"))).toHaveLength(1);
    });
  });
});

describe("W33 R0 P1 name catalog fails on broken fixtures", () => {
  it("accepts the clean fixture", () => {
    expect(validateNameCatalog([fixture({})])).toEqual([]);
  });

  it("R-NAME-1: a group outside R-TOP-1, a path outside its group, or a group word inside another group", () => {
    expect(rulesFor([fixture({ group: "run" as never, newCli: "run work fixture add" })])).toContain("R-NAME-1");
    expect(rulesFor([fixture({ group: "work", newCli: "backlog fixture add" })])).toContain("R-NAME-1");
    expect(rulesFor([fixture({ newCli: "work backlog snapshot" })])).toContain("R-NAME-1");
  });

  it("R-NAME-2: bad words, no final verb, or a verb at the end of a `check` path", () => {
    expect(rulesFor([fixture({ newCli: "work Fixture add" })])).toContain("R-NAME-2");
    expect(rulesFor([fixture({ newCli: "work fixture_x add" })])).toContain("R-NAME-2");
    expect(rulesFor([fixture({ newCli: "work fixture" })])).toContain("R-NAME-2");
    expect(rulesFor([fixture({ newCli: "work" })])).toContain("R-NAME-2");
    expect(rulesFor([fixture({ group: "check", newCli: "check fixture validate" })])).toContain("R-NAME-2");
  });

  it("R-NAME-3: an MCP name that is not the path with underscores", () => {
    expect(rulesFor([fixture({ newMcp: "fixture_add" })])).toContain("R-NAME-3");
    expect(rulesFor([fixture({ newMcp: "work-fixture-add" })])).toContain("R-NAME-3");
  });

  it("R-NAME-4: a name longer than 26 characters", () => {
    expect(rulesFor([fixture({ newCli: "work fixture-with-long-words add" })])).toContain("R-NAME-4");
  });

  it("a duplicate CLI path or MCP name", () => {
    const first = fixture({});
    expect(rulesFor([first, fixture({ id: "work.fixture.other" })])).toEqual(
      expect.arrayContaining(["duplicate-cli", "duplicate-mcp"]),
    );
    // `work fixture-add` and `work fixture add` differ as paths but share one MCP name.
    expect(rulesFor([first, fixture({ id: "work.fixture-add.x", newCli: "work fixture-add" })])).toContain("duplicate-mcp");
    expect(rulesFor([first, first])).toContain("shape");
  });

  it("a new name that is another entry's old name", () => {
    const old = fixture({
      id: "work.old.add",
      status: "current",
      plannedBy: undefined,
      currentCli: "work old add",
      currentMcp: "work_old_add",
      formerCli: "run work old add",
      formerMcp: "work_fixture_add",
      newCli: "work old add",
    });
    expect(rulesFor([fixture({}), old])).toContain("alias-collision");
  });

  it("one operation family split across two groups", () => {
    expect(
      rulesFor([fixture({}), fixture({ id: "work.fixture.close", group: "backlog", newCli: "backlog fixture close" })]),
    ).toContain("family-split");
  });

  it("a full command that also starts a longer command", () => {
    expect(
      rulesFor([fixture({ newCli: "work fixture add" }), fixture({ id: "work.fixture-x.add", newCli: "work fixture add list" })]),
    ).toContain("prefix-collision");
  });

  it("a `check` entry that writes or that the registry does not hold", () => {
    const sources = realSources();
    const writes: NameCatalogSources = {
      ...sources,
      mutatesByOperation: new Map([...sources.mutatesByOperation, ["prd.authority.validate", "write"]]),
    };
    expect(checkNameCatalogCoverage(NAME_CATALOG, writes)).toEqual([
      "Check entry prd.authority.validate is not a read-only registry operation.",
    ]);
    // W34 R0 P1: a planned `check` entry passes until the registry holds it.
    const plannedCheck = fixture({ id: "check.fixture.thing", group: "check", newCli: "check fixture" });
    expect(checkNameCatalogCoverage([...NAME_CATALOG, plannedCheck], sources)).toEqual([]);
    // Once the registry holds it, it must be a read-only operation.
    const landedWrite: NameCatalogSources = {
      ...sources,
      registeredOperationIds: [...sources.registeredOperationIds, "check.fixture.thing"],
      mutatesByOperation: new Map([...sources.mutatesByOperation, ["check.fixture.thing", "write"]]),
    };
    expect(checkNameCatalogCoverage([...NAME_CATALOG, plannedCheck], landedWrite)).toEqual(
      expect.arrayContaining(["Check entry check.fixture.thing is not a read-only registry operation."]),
    );
    // A current `check` entry that the registry does not hold still fails the rule.
    const currentCheck = fixture({
      id: "check.ghost.thing",
      group: "check",
      status: "current",
      plannedBy: undefined,
      currentCli: "check ghost",
      currentMcp: "check_ghost",
      newCli: "check ghost",
    });
    expect(checkNameCatalogCoverage([...NAME_CATALOG, currentCheck], sources)).toEqual([
      "Catalog operation check.ghost.thing is current but not in the registry.",
      "Check entry check.ghost.thing is not a read-only registry operation.",
    ]);
  });

  it("a path that takes the place of a command outside the registry", () => {
    expect(rulesFor([fixture({ id: "setup.skills.list", group: "setup", newCli: "setup skills list" })])).toContain(
      "non-registry-collision",
    );
  });

  it("a shortened path with no reason, a shortening that is not forced, an MCP-only tool with no reason, or an unknown decision", () => {
    expect(rulesFor([fixture({ unshortenedCli: "work fixture-with-long-words add" })])).toContain("missing-reason");
    expect(rulesFor([fixture({ unshortenedCli: "work fixture add", reason: "x" })])).toContain("shortening-not-forced");
    expect(rulesFor([fixture({ cliCommand: false })])).toContain("missing-reason");
    expect(rulesFor([fixture({ decision: "ND-99" })])).toContain("unknown-decision");
  });

  it("coverage: a missing or extra operation, a missing or extra tool, a planned entry that landed, or a changed current name", () => {
    const sources = realSources();
    const without = (id: string) => NAME_CATALOG.filter((item) => item.id !== id);
    expect(checkNameCatalogCoverage(without("lifecycle.start"), sources)).toEqual([
      "Registry operation lifecycle.start has no catalog entry.",
    ]);
    expect(checkNameCatalogCoverage(without("setup_manifest_read"), sources)).toEqual([
      "Hand-defined tool setup_manifest_read has no catalog entry.",
    ]);
    const extraOperation = fixture({
      id: "work.ghost.add",
      status: "current",
      plannedBy: undefined,
      currentCli: "work ghost add",
      currentMcp: "work_ghost_add",
      formerCli: "run work ghost add",
      formerMcp: "ghost",
      newCli: "work ghost add",
    });
    expect(checkNameCatalogCoverage([...NAME_CATALOG, extraOperation], sources)).toEqual([
      "Catalog operation work.ghost.add is current but not in the registry.",
    ]);
    const extraTool = { ...find("setup_manifest_read"), id: "ghost_tool", currentMcp: "ghost_tool", newCli: "setup ghost read", newMcp: "setup_ghost_read" };
    expect(checkNameCatalogCoverage([...NAME_CATALOG, extraTool], sources)).toEqual([
      "Catalog tool ghost_tool is not a hand-defined MCP tool.",
    ]);
    // No planned entry is left since W30 R0 P3, so a fixture plays one.
    const plannedFactory = fixture({ id: "factory.ghost.save", group: "factory", newCli: "factory ghost save" });
    const landed: NameCatalogSources = { ...sources, registeredOperationIds: [...sources.registeredOperationIds, "factory.ghost.save"] };
    expect(checkNameCatalogCoverage([...NAME_CATALOG, plannedFactory], landed)).toContain(
      "Catalog operation factory.ghost.save is planned but the registry holds it. Mark it current.",
    );
    const renamed = NAME_CATALOG.map((item) => (item.id === "lifecycle.show" ? { ...item, currentMcp: "show" } : item));
    expect(checkNameCatalogCoverage(renamed, sources)).toEqual([
      "lifecycle.show: catalog current MCP `show` differs from the server `lifecycle_show`.",
    ]);
  });

  it("a PRD 52 list that differs: a changed path, a changed tool, or a missing row", () => {
    expect(PRD_LISTS.prd52(PRD_52.replace("| `make-docs work next` |", "| `make-docs work queue next` |"))).toEqual([
      "PRD 52 Operations gives work.queue.next the path `work queue next`; the catalog has `work next`.",
    ]);
    expect(PRD_LISTS.prd52(PRD_52.replace("| `work_add` |", "| `work_item_add` |"))).toEqual([
      "PRD 52 Operations gives work.queue.add the tool `work_item_add`; the catalog has `work_add`.",
    ]);
    const withoutAdd = PRD_52.split("\n").filter((line) => !line.startsWith("| `work.queue.add`")).join("\n");
    expect(PRD_LISTS.prd52(withoutAdd)).toEqual(["PRD 52 Operations misses work.queue.add, which the catalog has."]);
  });

  it("a PRD 53 list that differs: a dropped grouped operation or an unknown one", () => {
    const dropped = PRD_53.replace("`factory.workflow.save`, `.show`, `.list` | `make-docs factory workflow save \\| show \\| list`", "`factory.workflow.save`, `.show` | `make-docs factory workflow save \\| show`");
    expect(dropped).not.toBe(PRD_53);
    expect(PRD_LISTS.prd53(dropped)).toEqual(["PRD 53 Operations misses factory.workflow.list, which the catalog has."]);
    const unknown = PRD_53.replace("`factory.restore` | `make-docs factory restore`", "`factory.reset` | `make-docs factory reset`");
    expect(PRD_LISTS.prd53(unknown)).toEqual([
      "PRD 53 Operations lists factory.reset, which the catalog does not have.",
      "PRD 53 Operations misses factory.restore, which the catalog has.",
    ]);
  });

  it("W34 R0 P1: a PRD 39 R-SKILL-CHECK table that differs", () => {
    expect(PRD_LISTS.skillCheck(PRD_39.replace("| `make-docs check decomposition [--target-root", "| `make-docs check decomposition-output [--target-root"))).toEqual([
      "PRD 39 R-SKILL-CHECK gives decomposition.output.validate the path `check decomposition-output`; the catalog has `check decomposition`.",
    ]);
    expect(PRD_LISTS.skillCheck(PRD_39.replace("| `project_markdown_repair` |", "| `project_markdown_style_repair` |"))).toEqual([
      "PRD 39 R-SKILL-CHECK gives project.markdown-style.repair the tool `project_markdown_style_repair`; the catalog has `project_markdown_repair`.",
    ]);
    const withoutRelations = PRD_39.split("\n").filter((line) => !line.startsWith("| `project.relations.list`")).join("\n");
    expect(PRD_LISTS.skillCheck(withoutRelations)).toEqual(["PRD 39 R-SKILL-CHECK misses project.relations.list, which the catalog has."]);
  });

  it("W35 R0 P1: a PRD 39 R-CHECKPOINT-CMD table that differs", () => {
    const otherPath = PRD_39.replace("| `make-docs project checkpoint [--event <name>]", "| `make-docs project checkpoint run [--event <name>]");
    expect(otherPath).not.toBe(PRD_39);
    expect(PRD_LISTS.checkpointCmd(otherPath)).toEqual([
      "PRD 39 R-CHECKPOINT-CMD gives project.checkpoint.run the path `project checkpoint run`; the catalog has `project checkpoint`.",
    ]);
    const otherTool = PRD_39.replace("| `project_checkpoint` |", "| `project_checkpoint_run` |");
    expect(otherTool).not.toBe(PRD_39);
    expect(PRD_LISTS.checkpointCmd(otherTool)).toEqual([
      "PRD 39 R-CHECKPOINT-CMD gives project.checkpoint.run the tool `project_checkpoint_run`; the catalog has `project_checkpoint`.",
    ]);
    const withoutRow = PRD_39.split("\n").filter((line) => !line.startsWith("| `project.checkpoint.run`")).join("\n");
    expect(PRD_LISTS.checkpointCmd(withoutRow)).toEqual(["PRD 39 R-CHECKPOINT-CMD misses project.checkpoint.run, which the catalog has."]);
    const unknownRow = PRD_39.replace("| `project.checkpoint.run` |", "| `project.checkpoint.start` |");
    expect(PRD_LISTS.checkpointCmd(unknownRow)).toEqual([
      "PRD 39 R-CHECKPOINT-CMD lists project.checkpoint.start, which the catalog does not have.",
      "PRD 39 R-CHECKPOINT-CMD misses project.checkpoint.run, which the catalog has.",
    ]);
  });

  it("W35 R0 P1: the checkpoint name passes R-NAME-4 with 18 characters", () => {
    const item = find("project.checkpoint.run");
    expect([item.newCli, item.newMcp, item.newMcp.length, item.group]).toEqual(["project checkpoint", "project_checkpoint", 18, "project"]);
  });

  it("a PRD 39 R-DOCTOR or R-STORE-CMD table that differs", () => {
    expect(PRD_LISTS.doctor(PRD_39.replace("`make-docs project doctor fix --review", "`make-docs project doctor repair --review"))).toEqual([
      "PRD 39 R-DOCTOR gives project.doctor.fix the path `project doctor repair`; the catalog has `project doctor fix`.",
    ]);
    expect(PRD_LISTS.storeCmd(PRD_39.replace("`make-docs project list [--json]`", "`make-docs project register list [--json]`"))).toEqual([
      "PRD 39 R-STORE-CMD gives project.register.list the path `project register list`; the catalog has `project list`.",
    ]);
  });

  it("a PRD 39 R-RUN-4 list that differs", () => {
    expect(PRD_LISTS.rRun4(PRD_39.replace(", and `work.queue.add`, with CLI paths", ", with CLI paths"))).toEqual([
      "R-RUN-4 misses work.queue.add, which the catalog has.",
    ]);
    expect(PRD_LISTS.rRun4(PRD_39.replace("for example `factory_workflow_save`", "for example `factory_flow_save`"))).toEqual([
      "R-RUN-4 example `factory_flow_save` is not a catalog MCP name.",
    ]);
  });

  it("W34 R0 P1: a PRD 39 R-RUN-1 list without `check decomposition` fails", () => {
    expect(PRD_LISTS.rRun1(PRD_39.replace("`prd`, `decomposition`, `performance-evidence`", "`prd`, `performance-evidence`"))).toEqual([
      "R-RUN-1 misses active `check decomposition`.",
    ]);
  });

  it("a PRD 39 R-RUN-1 list that differs", () => {
    expect(PRD_LISTS.rRun1(PRD_39.replace("`cache lookup`, `cache write`, `review open`", "`cache lookup`, `review open`"))).toEqual([
      "R-RUN-1 misses active `backlog cache write`.",
    ]);
    expect(PRD_LISTS.rRun1(PRD_39.replace("`item resolve`, `evidence record`", "`item resolve`, `item delete`, `evidence record`"))).toEqual([
      "R-RUN-1 lists active `work item delete`, which the registry does not have.",
    ]);
    expect(PRD_LISTS.rRun1(PRD_39.replace("`export`, and `add`, active `backlog`", "and `export`, active `backlog`"))).toEqual([
      "R-RUN-1 misses active `work add`.",
    ]);
    expect(PRD_LISTS.rRun1(PRD_39.replace("and `workflow clean`.", "`workflow clean`, and planned `work` commands for `next`."))).toEqual([
      "R-RUN-1 lists planned `work next`, which the catalog does not plan.",
    ]);
  });

  it("W33 R0 P4: a PRD 39 R-RUN-1 list that names a former `run` path fails", () => {
    const stale = PRD_39.replace("active `check` commands for `prd`, `decomposition`, `performance-evidence`,", "active `run prd authority validate`, active `check` commands for `decomposition`, `performance-evidence`,");
    expect(stale).not.toBe(PRD_39);
    expect(PRD_LISTS.rRun1(stale)).toEqual([
      "R-RUN-1 names the former path `run prd authority validate`; the current path is `check prd`.",
      "R-RUN-1 misses active `check prd`.",
    ]);
  });

  it("a PRD 25 R-MCP-PROFILE line with a name the catalog does not have", () => {
    expect(PRD_LISTS.mcpProfiles(PRD_25.replace("`project_list` and `setup_store_check` read only", "`project_register_list` and `setup_store_check` read only"))).toEqual([
      "R-MCP-PROFILE-10 names the tool `project_register_list`, which is not a current catalog name.",
    ]);
    expect(PRD_LISTS.mcpProfiles(PRD_25.replace("`project_list` and `setup_store_check` read only", "`project_status` and `setup_store_check` read only"))).toEqual([
      "R-MCP-PROFILE-10 names the former tool `project_status`; the current name is `project_state_status`.",
    ]);
    expect(PRD_LISTS.mcpProfiles(PRD_25.replace("includes `work.backlog.snapshot`", "includes `work.backlog.snap`"))).toEqual([
      "R-MCP-PROFILE-5 names the operation `work.backlog.snap`, which the catalog does not have.",
    ]);
  });

  it("a PRD 51 R-BACKLOG-APP-1 path that differs", () => {
    const appLine = PRD_51.split("\n").find((line) => line.startsWith("- R-BACKLOG-APP-1 "))!;
    expect(PRD_LISTS.backlogApp(PRD_51.replace(appLine, appLine.replace("`make-docs backlog cache lookup`", "`make-docs backlog-cache lookup`")))).toEqual([
      "R-BACKLOG-APP-1 names `backlog-cache lookup`, which is not a catalog `backlog` path.",
      "R-BACKLOG-APP-1 misses `backlog cache lookup`.",
    ]);
  });
});
