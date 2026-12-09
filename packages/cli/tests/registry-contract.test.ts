import { describe, expect, it } from "vitest";
import {
  createExecutionContext,
  OperationPendingError,
  OperationWriteDeniedError,
} from "../src/operations/context";
import {
  ADMITTED_OPERATION_IDS,
  getOperation,
  hasOperation,
  invokeOperation,
  listAdmittedOperations,
  listOperations,
  OPERATION_ID_PATTERN,
} from "../src/operations/registry";

/**
 * R-REG-1 / R-RUN-1 / R-RUN-2 contract pins. The registry is append-only:
 * adding an identifier extends EXPECTED_IDENTIFIERS; removing or renaming an
 * existing identifier is a contract break and must fail here.
 */
const LITERAL_LEGACY_COMPATIBILITY_IDENTIFIERS = [
  "playbook.validate",
  "playbook.catalog",
  "playbook.resolve",
  "playbook.capabilities",
  "playbook.start",
  "playbook.invoke",
  "playbook.status",
  "playbook.next",
  "playbook.advance",
  "playbook.gate",
  "playbook.resume",
  "playbook.close",
  "playbook.run.export",
  "playbook.run.import",
  "package.plan",
  "package.surface-resolve",
  "package.write",
  // Appended by W18 R12 P3 (PRD 41 R-GRAM-3): the composite single-entry
  // packaging operation, registered per the append-only rule.
  "package.ship",
] as const;

const LITERAL_P3_ADMITTED_IDENTIFIERS = [
  "prd.authority.validate",
  "work.item.resolve",
  "work.evidence.record",
  "work.evidence.read",
  "resource.list",
  "resource.read",
  "resource.ensure",
  "project.surface.ensure",
  "lifecycle.start",
  "lifecycle.show",
  "lifecycle.list",
  "lifecycle.checkpoint",
  "lifecycle.pause",
  "lifecycle.resume",
  "lifecycle.attach-evidence",
  "lifecycle.complete",
  "lifecycle.fail",
  "lifecycle.abandon",
  "uat.scenario.validate",
  "uat.persona.resolve",
  "uat.target.validate",
  "uat.evidence-reference.validate",
  "uat.finding.validate",
  "uat.result.validate",
] as const;

const LITERAL_P5_ADMITTED_IDENTIFIERS = ["project.path-hygiene.validate", "project.path-hygiene.repair"] as const;
const LITERAL_W31_R0_P3_ADMITTED_IDENTIFIERS = ["project.doctor.check", "project.doctor.fix"] as const;
/** W32 R0 P4 Store maintenance (PRD 39 R-STORE-CMD-1). */
const LITERAL_W32_R0_P4_ADMITTED_IDENTIFIERS = ["setup.store.check", "setup.store.clean"] as const;
const LITERAL_R2_P4_ADMITTED_IDENTIFIERS = ["performance.evidence.validate"] as const;
const LITERAL_R3_ADMITTED_IDENTIFIERS = ["project.state.status", "project.state.recover"] as const;
const LITERAL_R4_ADMITTED_IDENTIFIERS = [
  "project.persona.list",
  "project.layout.preview",
  "project.layout.prepare",
  "project.layout.apply",
  "project.layout.verify",
] as const;
const LITERAL_W23_R0_P2_ADMITTED_IDENTIFIERS = ["work.backlog.snapshot"] as const;
/** W34 R0 P1 Skill check operations (PRD 39 R-SKILL-CHECK-1). */
const LITERAL_W34_R0_P1_ADMITTED_IDENTIFIERS = [
  "decomposition.output.validate",
  "project.relations.list",
  "project.markdown-style.validate",
  "project.markdown-style.repair",
] as const;
/** W35 R0 P1: the project checkpoint (PRD 39 R-CHECKPOINT-CMD-1). */
const LITERAL_W35_R0_P1_ADMITTED_IDENTIFIERS = ["project.checkpoint.run"] as const;
const LITERAL_W25_R0_P4_ADMITTED_IDENTIFIERS = ["backlog.review.open", "backlog.review.refresh"] as const;
/** W30 R0 P3: the factory (PRD 53 R-FACTORY-49). */
const LITERAL_W30_R0_P3_ADMITTED_IDENTIFIERS = ["decision.scope.start","decision.scope.show","decision.scope.change","decision.scope.end","decision.scope.revoke","decision.log.add","decision.log.list","decision.overrule","factory.pattern.save","factory.pattern.list","factory.pattern.show","factory.pattern.export","factory.pattern.import","factory.pattern.remove","factory.status","factory.tools.save","factory.workflow.save","factory.workflow.show","factory.workflow.list","factory.proof.save","factory.assignment.start","factory.assignment.save","factory.assignment.list","factory.restore","factory.tools.list","factory.file-backup.save","factory.grant-use.record","factory.workflow.clean"] as const;
/** W29 R0 P4: the work queue (PRD 52 R-WORK-QUEUE-12). */
const LITERAL_W29_R0_P4_ADMITTED_IDENTIFIERS = [
  "work.queue.status",
  "work.queue.sync",
  "work.queue.next",
  "work.queue.claim",
  "work.queue.release",
  "work.queue.report",
  "work.queue.close",
  "work.queue.export",
  "work.queue.add",
] as const;
const LITERAL_W23_R0_P5_ADMITTED_IDENTIFIERS = [
  "work.backlog-cache.lookup",
  "work.backlog-cache.write",
] as const;

/** Pruned per the migrated-operations inventory disposition (R-RUN-2). */
const PRUNED_SEGMENTS = [
  "wave-resolve",
  "wave-status",
  "work-phase-state",
  "phase-plan",
  "phase-gate",
  "scope-guard",
  "closeout-probe",
  "closeout-validate",
  "closeout-history",
];

describe("operation registry contract", () => {
  it("keeps prior admissions and records the separate W19 R2 P4, R3, and R4 admissions", () => {
    const ids = listOperations()
      .map((operation) => operation.id)
      .sort();
    for (const id of LITERAL_LEGACY_COMPATIBILITY_IDENTIFIERS) expect(hasOperation(id)).toBe(false);
    expect(LITERAL_P3_ADMITTED_IDENTIFIERS).toHaveLength(24);
    const admittedIds = [...ADMITTED_OPERATION_IDS];
    expect(admittedIds.filter((id) => !["work.evidence.checkpoint", "work.evidence.export", "work.evidence.import"].includes(id) && !id.startsWith("backlog.review.") && !id.startsWith("project.path-hygiene.") && !id.startsWith("project.doctor.") && !id.startsWith("setup.store.") && !id.startsWith("project.checkout-release.") && !id.startsWith("project.checkout-move.") && !id.startsWith("project.checkout-register.") && id !== "project.register.list" && !LITERAL_R2_P4_ADMITTED_IDENTIFIERS.some(r2 => r2 === id) && !LITERAL_R3_ADMITTED_IDENTIFIERS.some(r3 => r3 === id) && !LITERAL_R4_ADMITTED_IDENTIFIERS.some(r4 => r4 === id) && !LITERAL_W23_R0_P2_ADMITTED_IDENTIFIERS.some(w23 => w23 === id) && !LITERAL_W23_R0_P5_ADMITTED_IDENTIFIERS.some(w23 => w23 === id) && !LITERAL_W34_R0_P1_ADMITTED_IDENTIFIERS.some(w34 => w34 === id) && !LITERAL_W35_R0_P1_ADMITTED_IDENTIFIERS.some(w35 => w35 === id) && !LITERAL_W29_R0_P4_ADMITTED_IDENTIFIERS.some(w29 => w29 === id) && !LITERAL_W30_R0_P3_ADMITTED_IDENTIFIERS.some(w30 => w30 === id))).toEqual(
      LITERAL_P3_ADMITTED_IDENTIFIERS,
    );
    expect(admittedIds.filter((id) => id.startsWith("project.path-hygiene."))).toEqual(
      LITERAL_P5_ADMITTED_IDENTIFIERS,
    );
    expect(admittedIds.filter((id) => id.startsWith("project.doctor."))).toEqual(LITERAL_W31_R0_P3_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter((id) => id.startsWith("setup.store."))).toEqual(LITERAL_W32_R0_P4_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_R2_P4_ADMITTED_IDENTIFIERS.some(r2 => r2 === id))).toEqual(LITERAL_R2_P4_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_R3_ADMITTED_IDENTIFIERS.some(r3 => r3 === id))).toEqual(LITERAL_R3_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_R4_ADMITTED_IDENTIFIERS.some(r4 => r4 === id))).toEqual(LITERAL_R4_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_W23_R0_P2_ADMITTED_IDENTIFIERS.some(w23 => w23 === id))).toEqual(LITERAL_W23_R0_P2_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_W23_R0_P5_ADMITTED_IDENTIFIERS.some(w23 => w23 === id))).toEqual(LITERAL_W23_R0_P5_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_W34_R0_P1_ADMITTED_IDENTIFIERS.some(w34 => w34 === id))).toEqual(LITERAL_W34_R0_P1_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_W29_R0_P4_ADMITTED_IDENTIFIERS.some(w29 => w29 === id))).toEqual(LITERAL_W29_R0_P4_ADMITTED_IDENTIFIERS);
    expect(admittedIds.filter(id => LITERAL_W30_R0_P3_ADMITTED_IDENTIFIERS.some(w30 => w30 === id))).toEqual(LITERAL_W30_R0_P3_ADMITTED_IDENTIFIERS);
    expect(listAdmittedOperations().map((entry) => entry.id)).toEqual(admittedIds);
    expect(ids).toEqual(
      [
        "work.evidence.checkpoint",
        "work.evidence.export",
        "work.evidence.import",
        ...LITERAL_P3_ADMITTED_IDENTIFIERS,
        ...LITERAL_P5_ADMITTED_IDENTIFIERS,
        ...LITERAL_R2_P4_ADMITTED_IDENTIFIERS,
        ...LITERAL_R3_ADMITTED_IDENTIFIERS,
        ...LITERAL_R4_ADMITTED_IDENTIFIERS,
        ...LITERAL_W23_R0_P2_ADMITTED_IDENTIFIERS,
        ...LITERAL_W23_R0_P5_ADMITTED_IDENTIFIERS,
        ...LITERAL_W25_R0_P4_ADMITTED_IDENTIFIERS,
        "project.checkout-release.preview",
        "project.checkout-release.apply",
        "project.checkout-move.preview",
        "project.checkout-move.apply",
        "project.checkout-register.preview",
        "project.checkout-register.apply",
        ...LITERAL_W31_R0_P3_ADMITTED_IDENTIFIERS,
        ...LITERAL_W32_R0_P4_ADMITTED_IDENTIFIERS,
        // W32 R0 P3: `make-docs project list` (PRD 39 R-STORE-CMD-1).
        "project.register.list",
        ...LITERAL_W34_R0_P1_ADMITTED_IDENTIFIERS,
        ...LITERAL_W35_R0_P1_ADMITTED_IDENTIFIERS,
        ...LITERAL_W29_R0_P4_ADMITTED_IDENTIFIERS,
        ...LITERAL_W30_R0_P3_ADMITTED_IDENTIFIERS,
      ].sort(),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every identifier follows the domain.verb / domain.object.verb convention", () => {
    for (const operation of listOperations()) {
      expect(operation.id, `identifier ${operation.id}`).toMatch(OPERATION_ID_PATTERN);
      expect(operation.id).toBe(operation.id.toLowerCase());
    }
  });

  it("gives active identifiers one handler and pending identifiers no handler claim", () => {
    for (const operation of listOperations()) {
      const definition = getOperation(operation.id);
      expect(typeof definition.handler, operation.id).toBe(
        operation.status === "active" ? "function" : "undefined",
      );
      expect(["read", "write"], operation.id).toContain(definition.mutates);
      expect(definition.inputSchema, operation.id).toBeDefined();
    }
  });

  it("contains no pruned operation (R-RUN-2)", () => {
    for (const operation of listOperations()) {
      for (const pruned of PRUNED_SEGMENTS) {
        expect(
          operation.id.includes(pruned),
          `pruned operation ${pruned} must not appear in registry (found in ${operation.id})`,
        ).toBe(false);
      }
    }
    expect(hasOperation("lifecycle.checkpoint")).toBe(true);
    expect(hasOperation("closeout.probe")).toBe(false);
  });

  it("contains no tool lifecycle command as an operation (R-SURF-1)", () => {
    const domains = new Set(listOperations().map((operation) => operation.domain));
    for (const lifecycle of ["mcp", "update", "uninstall"]) {
      expect(domains.has(lifecycle), `lifecycle command ${lifecycle}`).toBe(false);
    }
    // PRD 39 R-STORE-CMD-1 admits only Store maintenance in the `setup` domain. `setup` itself stays a lifecycle command.
    expect(listOperations().filter((operation) => operation.domain === "setup").map((operation) => operation.id)).toEqual(["setup.store.check", "setup.store.clean"]);
  });

  it("refuses write operations uniformly without write permission", async () => {
    const context = createExecutionContext({ surface: "test", writesAllowed: false });
    for (const operation of listOperations()) {
      if (operation.mutates !== "write") continue;
      // PRD 25 R-ACCESS-17: only an operation that declares the `step` Store
      // admission checks the write permission in its handler. The W35 R0 P1
      // checkpoint tests prove what it returns without the permission.
      if (operation.storeAdmission === "step") {
        expect(operation.id).toBe("project.checkpoint.run");
        continue;
      }
      // Release apply bypasses the generic write gate so every non-direct caller gets its terminal instruction.
      if(operation.id === "project.checkout-release.apply") {
        const denied=invokeOperation(operation.id,{checkoutId:"reviewed-checkout",reviewDigest:"a".repeat(64)},createExecutionContext({surface:"mcp",route:"mcp",writesAllowed:false}));
        await expect(denied).rejects.toMatchObject({code:"store-denied",nextAction:expect.stringContaining("project release apply")});
        continue;
      }
      const attempt = invokeOperation(operation.id, {}, context);
      if (operation.status === "pending") {
        await expect(attempt, operation.id).rejects.toBeInstanceOf(OperationPendingError);
      } else {
        await expect(attempt, operation.id).rejects.toBeInstanceOf(OperationWriteDeniedError);
      }
    }
  });

  it("names the owning lineage when refusing a pending identifier", async () => {
    const context = createExecutionContext({ surface: "test", writesAllowed: true });
    for (const operation of listOperations()) {
      if (operation.status !== "pending") continue;
      const attempt = invokeOperation(operation.id, {}, context);
      await expect(attempt, operation.id).rejects.toBeInstanceOf(OperationPendingError);
      await expect(attempt, operation.id).rejects.toMatchObject({
        code: "operation-pending",
        operation: operation.id,
        pendingLineage: operation.pendingLineage,
        handlerAvailable: false,
      });
    }
  });
});
