import { decisionOperations } from './decision/ops';
import { nestedHomeOrientation } from "./nested-home-orientation";
import type { ZodType } from "zod";
import path from "node:path";
import { platform } from "../platform";
import type {
  HarnessCallerReference,
  HarnessCommandRule,
  HarnessCommandRuleAuthority,
  HarnessConnectionMethod,
} from "../harness-access/contract";
import {
  assertOperationAccess,
  cloneOperationAccess,
  type OperationAccess,
} from "./access";
import {
  OperationApprovalRequiredError,
  OperationPendingError,
  OperationWriteDeniedError,
  type OperationExecutionContext,
} from "./context";
import { lifecycleOperations } from "./lifecycle/registry-ops";
import { performanceEvidenceOperations } from "./performance-evidence/ops";
import { projectOperations } from "./project/ops";
import { projectLayoutOperations } from "./project/layout";
import { projectDoctorOperations } from "./project/doctor/ops";
import { setupStoreOperations } from "./setup/store-ops";
import { uatOperations } from "./uat/ops";
import { prdOperations } from "./prd/ops";
import { resourceOperations } from "./resource/ops";
import { OperationError, type JsonValue } from "./types";
import { workOperations } from "./work/ops";
import { backlogReviewOperations } from "./work/backlog/review-operation";
import {
  accessAtMost,
  isUnconfiguredIdentityDiagnostic,
  assertHarnessOperationAllowed,
  projectFolderNextAction,
  resolveProjectHarnessAccessProjection,
} from "./harness-policy";
import { StoreAccessStateError, makeStoreAccessStateError } from "./store-access";
import { storeChangedOutsideNextAction } from "../store/database";
import { absentStoreCheckoutNextAction } from "../store/installation-state";
import { assertMcpToolMetadata, type McpToolMetadata } from "./mcp-metadata";
import { leafHelpEntry } from "./leaf-help-table";
import { decompositionOperations } from "./decomposition/ops";
import { projectSkillCheckOperations } from "./project/skill-check-ops";
import { projectCheckpointOperations } from "./project/checkpoint-ops";
import { workQueueOperations } from "./work/work-queue/operations";
import { factoryOperations } from "./factory/operations";
import {
  enterReminderScope,
  holdCliReminder,
  isReminderOperation,
  leaveReminderScope,
  workReminderFor,
} from "./work/work-queue/reminder";

/**
 * The operation registry (R-REG-1): the single source of truth for which
 * deterministic operations exist. Identifiers follow `domain.verb` or
 * `domain.object.verb` — lowercase, dot-separated, hyphenated multiword
 * segments — and are stable and append-only. The CLI groups and the MCP
 * tool list are surfaces derived from or conformance-checked against this
 * registry (R-REG-2, R-SURF-1).
 */

export type OperationMutation = "read" | "write";

/**
 * `active` operations execute today; `pending` identifiers are reserved in
 * the append-only namespace with their semantics owned by a named lineage
 * that has not landed yet (dispatch refuses them with the lineage named).
 */
export type OperationStatus = "active" | "pending";

/** PRD 39 R-TOP-1: the top-level groups. `run` is not a group. */
export type OperationCliRoot =
  | "decision"
  | "setup"
  | "project"
  | "resource"
  | "work"
  | "backlog"
  | "lifecycle"
  | "factory"
  | "check"
  | "mcp"
  | "update"
  | "uninstall";

export interface OperationCliProjection {
  root: OperationCliRoot;
  path: string;
  command: string;
}

/**
 * How an operation gets its Store admission (PRD 25 R-ACCESS-17).
 *
 * - `required`, the default: the registry checks the caller against the
 *   declared access and opens the Store session before the handler runs.
 * - `optional`: a read-only operation that obtains its own Store admission.
 * - `handler` (W30 R0 P3): the registry check still runs, and the handler
 *   opens its own Store session.
 * - `step` (W35 R0 P1, owner decision of 2026-11-27 on gate OG-1): a write
 *   operation whose write is one step. The registry skips exactly three
 *   things for it, and the handler does each one itself: the refusal when the
 *   surface did not allow writes, the caller check against the declared
 *   access, and the outer Store session. Every other check before the handler
 *   stays, and so does the guard that refuses a production Store operation
 *   with no explicit route. A caller without the write access or the write
 *   permission gets the read steps and a result that says the write step did
 *   not run. Only an operation that declares this kind gets it.
 */
export type OperationStoreAdmission = "required" | "optional" | "handler" | "step";

export interface OperationDefinition<TInput = unknown, TOutput = unknown> {
  /** Stable registry identifier, e.g. `resource.list`. */
  id: string;
  summary: string;
  mutates: OperationMutation;
  /** Exact Store, project, and host-config access needed by this operation. */
  access: OperationAccess;
  /**
   * Optional read-only sub-operations must obtain their own Store admission.
   * `handler` (W30 R0 P3): the harness check still runs, and the handler
   * opens its own Store session with no project folder, because the call acts
   * on this machine, not on the folder where it runs. `step` (W35 R0 P1): see
   * {@link OperationStoreAdmission}.
   */
  storeAdmission?: OperationStoreAdmission;
  status: OperationStatus;
  /** Required for MCP-ready operations; independent of admission and access. */
  mcp?: McpToolMetadata;
  /** Strict app result contract. Transport uses it instead of the generic JSON formatter. */
  mcpResultSchema?: ZodType;
  /** Lineage owning the not-yet-landed semantics when status is `pending`. */
  pendingLineage?: string;
  /** Named approvals the caller must grant before the handler runs. */
  requiredApprovals?: string[];
  /** Typed input contract; surfaces adapt argv/MCP args/step inputs into this. */
  inputSchema: ZodType<TInput>;
  /** Active operations have one handler. Pending reservations have none. */
  handler?(input: TInput, context: OperationExecutionContext): TOutput | Promise<TOutput>;
  /**
   * W30 R0 P3: find the folder whose harness grant and Store admission apply,
   * before the access check. A factory call names its project by path or by
   * name, so the target is that project's checkout, not the current folder
   * (PRD 53 R-FACTORY-63, R-FACTORY-67). It may instead return a typed refusal
   * value, which the call returns without any Store admission. `explainDenial`
   * may restate a Store access refusal, for example to name the project.
   */
  resolveTarget?(input: TInput, context: OperationExecutionContext): Promise<OperationTargetResolution> | OperationTargetResolution;
}

export type OperationTargetResolution =
  | { targetRoot: string; explainDenial?: (error: StoreAccessStateError) => StoreAccessStateError }
  | { refusal: JsonValue };

export interface OperationDescriptor {
  id: string;
  domain: string;
  summary: string;
  mutates: OperationMutation;
  access: OperationAccess;
  storeAdmission?: OperationStoreAdmission;
  status: OperationStatus;
  pendingLineage?: string;
  cli: OperationCliProjection;
}

export interface OperationAccessFact {
  operation: string;
  status: OperationStatus;
  cli: OperationCliProjection;
  access: OperationAccess;
  storeAdmission?: OperationStoreAdmission;
  mcpReady: boolean;
  commandRuleCandidate: boolean;
}

export interface OperationInvocation<TOutput = JsonValue> {
  operation: string;
  value: TOutput;
  /**
   * W35 R0 P2 (PRD 52 R-WORK-REMIND): the reminder line, when work files wait
   * for import after this operation ended. It is not part of `value`.
   */
  reminder?: string;
  provenance: {
    operation: string;
    domain: string;
    source: OperationExecutionContext["surface"];
  };
}

const SEGMENT = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
export const OPERATION_ID_PATTERN = new RegExp(`^${SEGMENT}\\.${SEGMENT}(?:\\.${SEGMENT})?$`);

export const ADMITTED_OPERATION_IDS = [
  "decision.scope.start",
  "decision.scope.show",
  "decision.scope.change",
  "decision.scope.end",
  "decision.scope.revoke",
  "decision.log.add",
  "decision.log.list",
  "decision.overrule",

  "prd.authority.validate",
  "performance.evidence.validate",
  "work.item.resolve",
  "work.evidence.checkpoint",
  "work.evidence.export",
  "work.evidence.import",
  "work.evidence.record",
  "work.evidence.read",
  "work.backlog.snapshot",
  "work.backlog-cache.lookup",
  "work.backlog-cache.write",
  "backlog.review.open",
  "backlog.review.refresh",
  "resource.list",
  "resource.read",
  "resource.ensure",
  "project.state.status",
  "project.state.recover",
  "project.checkout-release.preview",
  "project.checkout-release.apply",
  "project.checkout-move.preview",
  "project.checkout-move.apply",
  "project.checkout-register.preview",
  "project.checkout-register.apply",
  "project.persona.list",
  "project.register.list",
  "project.layout.preview",
  "project.layout.prepare",
  "project.layout.apply",
  "project.layout.verify",
  "project.surface.ensure",
  "project.path-hygiene.validate",
  "project.path-hygiene.repair",
  "project.doctor.check",
  "project.doctor.fix",
  "setup.store.check",
  "setup.store.clean",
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
  // W34 R0 P1: the Skill check operations (PRD 39 R-SKILL-CHECK).
  "decomposition.output.validate",
  "project.relations.list",
  "project.markdown-style.validate",
  "project.markdown-style.repair",
  // W35 R0 P1: the project checkpoint (PRD 39 R-CHECKPOINT-CMD).
  "project.checkpoint.run",
  // W29 R0 P4: the work queue (PRD 52 R-WORK-QUEUE-12, PRD 39 R-RUN-4).
  "work.queue.status",
  "work.queue.sync",
  "work.queue.next",
  "work.queue.claim",
  "work.queue.release",
  "work.queue.report",
  "work.queue.close",
  "work.queue.export",
  "work.queue.add",
  // W30 R0 P3: the factory (PRD 53 R-FACTORY-49, PRD 39 R-RUN-4).
  "factory.pattern.save",
  "factory.pattern.list",
  "factory.pattern.show",
  "factory.pattern.export",
  "factory.pattern.import",
  "factory.pattern.remove",
  "factory.status",
  "factory.tools.save",
  "factory.workflow.save",
  "factory.workflow.show",
  "factory.workflow.list",
  "factory.proof.save",
  "factory.assignment.start",
  "factory.assignment.save",
  "factory.assignment.list",
  "factory.restore",
  // W30 R0 follow-up commands (PRD 53 R-FACTORY-69 to R-FACTORY-71).
  "factory.tools.list",
  "factory.file-backup.save",
  "factory.grant-use.record",
  // W30 R0 Store lifecycle fixes (owner decision 2026-11-24): the reviewed workflow removal.
  "factory.workflow.clean",
] as const;

/**
 * Canonical CLI projection of each admitted operation (PRD 39 R-TOP-1,
 * R-TOP-3, R-NAME): the top-level group and the path under it. W33 R0 P2
 * moved every operation to its group from the name catalog
 * (`name-catalog.ts`). The MCP tool name is derived from this path
 * (R-NAME-3), so the two cannot drift.
 */
const ADMITTED_CLI_PATHS: Record<(typeof ADMITTED_OPERATION_IDS)[number], [OperationCliRoot, string]> = {
  "decision.scope.start": ["decision", "scope start"],
  "decision.scope.show": ["decision", "scope show"],
  "decision.scope.change": ["decision", "scope change"],
  "decision.scope.end": ["decision", "scope end"],
  "decision.scope.revoke": ["decision", "scope revoke"],
  "decision.log.add": ["decision", "log add"],
  "decision.log.list": ["decision", "log list"],
  "decision.overrule": ["decision", "overrule"],
  "prd.authority.validate": ["check", "prd"],
  "performance.evidence.validate": ["check", "performance-evidence"],
  "work.item.resolve": ["work", "item resolve"],
  "work.evidence.export": ["work", "evidence export"],
  "work.evidence.import": ["work", "evidence import"],
  "work.evidence.checkpoint": ["work", "evidence checkpoint"],
  "work.evidence.record": ["work", "evidence record"],
  "work.evidence.read": ["work", "evidence read"],
  "work.backlog.snapshot": ["backlog", "snapshot"],
  "work.backlog-cache.lookup": ["backlog", "cache lookup"],
  "work.backlog-cache.write": ["backlog", "cache write"],
  "backlog.review.open": ["backlog", "review open"],
  "backlog.review.refresh": ["backlog", "review refresh"],
  "resource.list": ["resource", "list"],
  "resource.read": ["resource", "read"],
  "resource.ensure": ["resource", "ensure"],
  "project.state.status": ["project", "state status"],
  "project.state.recover": ["project", "state recover"],
  "project.checkout-release.preview": ["project", "release preview"],
  "project.checkout-release.apply": ["project", "release apply"],
  "project.checkout-move.preview": ["project", "move preview"],
  "project.checkout-move.apply": ["project", "move apply"],
  "project.checkout-register.preview": ["project", "checkout preview"],
  "project.checkout-register.apply": ["project", "checkout apply"],
  "project.persona.list": ["project", "persona list"],
  "project.register.list": ["project", "list"],
  "project.layout.preview": ["project", "layout preview"],
  "project.layout.prepare": ["project", "layout prepare"],
  "project.layout.apply": ["project", "layout apply"],
  "project.layout.verify": ["project", "layout verify"],
  "project.surface.ensure": ["project", "surface ensure"],
  "project.path-hygiene.validate": ["project", "paths validate"],
  "project.path-hygiene.repair": ["project", "paths repair"],
  "project.doctor.check": ["project", "doctor check"],
  "project.doctor.fix": ["project", "doctor fix"],
  "setup.store.check": ["setup", "store check"],
  "setup.store.clean": ["setup", "store clean"],
  "lifecycle.start": ["lifecycle", "start"],
  "lifecycle.show": ["lifecycle", "show"],
  "lifecycle.list": ["lifecycle", "list"],
  "lifecycle.checkpoint": ["lifecycle", "checkpoint"],
  "lifecycle.pause": ["lifecycle", "pause"],
  "lifecycle.resume": ["lifecycle", "resume"],
  "lifecycle.attach-evidence": ["lifecycle", "attach-evidence"],
  "lifecycle.complete": ["lifecycle", "complete"],
  "lifecycle.fail": ["lifecycle", "fail"],
  "lifecycle.abandon": ["lifecycle", "abandon"],
  "uat.scenario.validate": ["check", "uat scenario"],
  "uat.persona.resolve": ["check", "uat persona"],
  "uat.target.validate": ["check", "uat target"],
  "uat.evidence-reference.validate": ["check", "uat evidence"],
  "uat.finding.validate": ["check", "uat finding"],
  "uat.result.validate": ["check", "uat result"],
  "decomposition.output.validate": ["check", "decomposition"],
  "project.relations.list": ["project", "relations list"],
  "project.markdown-style.validate": ["project", "markdown validate"],
  "project.markdown-style.repair": ["project", "markdown repair"],
  "project.checkpoint.run": ["project", "checkpoint"],
  "work.queue.status": ["work", "status"],
  "work.queue.sync": ["work", "sync"],
  "work.queue.next": ["work", "next"],
  "work.queue.claim": ["work", "claim"],
  "work.queue.release": ["work", "release"],
  "work.queue.report": ["work", "report"],
  "work.queue.close": ["work", "close"],
  "work.queue.export": ["work", "export"],
  "work.queue.add": ["work", "add"],
  "factory.pattern.save": ["factory", "pattern save"],
  "factory.pattern.list": ["factory", "pattern list"],
  "factory.pattern.show": ["factory", "pattern show"],
  "factory.pattern.export": ["factory", "pattern export"],
  "factory.pattern.import": ["factory", "pattern import"],
  "factory.pattern.remove": ["factory", "pattern remove"],
  "factory.status": ["factory", "status"],
  "factory.tools.save": ["factory", "tools save"],
  "factory.workflow.save": ["factory", "workflow save"],
  "factory.workflow.show": ["factory", "workflow show"],
  "factory.workflow.list": ["factory", "workflow list"],
  "factory.proof.save": ["factory", "proof save"],
  "factory.assignment.start": ["factory", "assignment start"],
  "factory.assignment.save": ["factory", "assignment save"],
  "factory.assignment.list": ["factory", "assignment list"],
  "factory.restore": ["factory", "restore"],
  "factory.tools.list": ["factory", "tools list"],
  "factory.file-backup.save": ["factory", "file-backup save"],
  "factory.grant-use.record": ["factory", "grant-use record"],
  "factory.workflow.clean": ["factory", "workflow clean"],
};

export function operationDomain(id: string): string {
  return id.split(".", 1)[0]!;
}

/**
 * CLI path of an identifier under its group (`project.checkout-move.preview`
 * -> `move preview` under `project`). The registry's explicit projection is
 * the only source; surfaces reuse it rather than hand-maintaining command
 * strings.
 */
export function operationCliPath(id: string): string {
  return operationCliProjection(id).path;
}

/** Full CLI path after `make-docs`: the group and the path (`project move preview`). */
export function operationFullCliPath(id: string): string {
  const projection = operationCliProjection(id);
  return `${projection.root} ${projection.path}`;
}

function operationUsageLine(id: string, path: string): string {
  const usage = leafHelpEntry(id).usage;
  return usage ? `${path} ${usage}` : path;
}

export function operationCliProjection(id: string): OperationCliProjection {
  getOperation(id);
  const projection = ADMITTED_CLI_PATHS[id as keyof typeof ADMITTED_CLI_PATHS];
  if (projection === undefined) {
    throw new OperationError(`Operation \`${id}\` has no CLI projection.`);
  }
  const [root, cliPath] = projection;
  return {
    root,
    path: cliPath,
    // W33 R0 P5: the usage line comes from the command's help entry, so
    // `operationCliCommand`, group help, and `--help` name the same flags.
    command: operationUsageLine(id, `make-docs ${root} ${cliPath}`),
  };
}

/**
 * The human CLI command form of a registered operation (R-TIER-1): the
 * command a reader runs by hand when the runner cannot execute the operation
 * itself. Read from the registry CLI projection via {@link operationCliProjection};
 * throws for unknown identifiers so a caller can never present a
 * command the CLI does not accept.
 */
export function operationCliCommand(id: string): string {
  return operationCliProjection(id).command;
}

/** MCP admission depends on executable status and host access, never profiles. */
export function isOperationMcpReady(
  operation: Pick<OperationDefinition, "status" | "access">,
): boolean {
  return operation.status === "active" && operation.access.hostConfig === "none";
}

export function assertOperationMcpMetadata(definition: OperationDefinition): void {
  if (isOperationMcpReady(definition) || definition.mcp !== undefined) {
    assertMcpToolMetadata(definition.id, definition.mcp);
  }
  if (Boolean(definition.mcp?.uiResourceUri) !== Boolean(definition.mcpResultSchema)) {
    throw new Error(`Operation ${definition.id} must declare its UI resource URI and strict MCP result schema together.`);
  }
}

export function assertOperationStoreAdmission(
  definition: Pick<OperationDefinition, "id" | "mutates" | "access" | "storeAdmission">,
): void {
  const admission = definition.storeAdmission ?? "required";
  if (admission !== "required" && admission !== "optional" && admission !== "handler" && admission !== "step") {
    throw new Error(`Operation ${definition.id} declares unknown Store admission.`);
  }
  if (admission === "optional" && (definition.mutates !== "read" || definition.access.store !== "read")) {
    throw new Error(`Optional Store admission requires a read-only operation with Store read access: ${definition.id}.`);
  }
  // PRD 25 R-ACCESS-17 (W35 R0 P1): only a write operation that declares its
  // full write access may check that access at the step that needs it.
  if (admission === "step" && (
    definition.mutates !== "write" || definition.access.store !== "write" ||
    definition.access.project === "none" || definition.access.hostConfig !== "none"
  )) {
    throw new Error(`Step Store admission requires a write operation that declares Store write access, project access, and no host configuration access: ${definition.id}.`);
  }
}

/** True when the handler checks its write access at the step that needs it (PRD 25 R-ACCESS-17). */
function checksWriteAtStep(definition: Pick<OperationDefinition, "storeAdmission">): boolean {
  return definition.storeAdmission === "step";
}

function assembleRegistry(): Map<string, OperationDefinition> {
  const registry = new Map<string, OperationDefinition>();
  const definitions: OperationDefinition[] = [
    ...prdOperations,
    ...performanceEvidenceOperations,
    ...projectOperations,
    ...projectLayoutOperations,
    ...projectDoctorOperations,
    ...setupStoreOperations,
    ...workOperations,
    ...backlogReviewOperations,
    ...resourceOperations,
    ...lifecycleOperations,
    ...uatOperations,
    ...decompositionOperations,
    ...projectSkillCheckOperations,
    ...projectCheckpointOperations,
    ...workQueueOperations,
    ...factoryOperations,
    ...decisionOperations,
  ];
  for (const definition of definitions) {
    if (!OPERATION_ID_PATTERN.test(definition.id)) {
      throw new Error(
        `Operation identifier \`${definition.id}\` violates the registry convention: ` +
          "lowercase dot-separated `domain.verb` or `domain.object.verb` with hyphenated multiword segments.",
      );
    }
    if (registry.has(definition.id)) {
      throw new Error(`Duplicate operation identifier in registry: \`${definition.id}\`.`);
    }
    assertOperationAccess(definition.id, definition.access, definition.mutates);
    assertOperationStoreAdmission(definition);
    assertOperationMcpMetadata(definition);
    if (definition.status === "pending" && !definition.pendingLineage) {
      throw new Error(`Pending operation \`${definition.id}\` must name its owning lineage.`);
    }
    if (definition.status === "pending" && definition.handler !== undefined) {
      throw new Error(`Pending operation \`${definition.id}\` must not claim a handler.`);
    }
    if (definition.status === "active" && definition.handler === undefined) {
      throw new Error(`Active operation \`${definition.id}\` must claim exactly one handler.`);
    }
    registry.set(definition.id, definition);
  }
  return registry;
}

const REGISTRY: Map<string, OperationDefinition> = assembleRegistry();

export function listOperations(): OperationDescriptor[] {
  return [...REGISTRY.values()].map((definition) => ({
    id: definition.id,
    domain: operationDomain(definition.id),
    summary: definition.summary,
    mutates: definition.mutates,
    access: cloneOperationAccess(definition.access),
    ...(definition.storeAdmission ? { storeAdmission: definition.storeAdmission } : {}),
    status: definition.status,
    cli: operationCliProjection(definition.id),
    ...(definition.pendingLineage ? { pendingLineage: definition.pendingLineage } : {}),
  }));
}

/** Structured access facts used by MCP, command-rule, setup, and conformance adapters. */
export function listOperationAccessFacts(): OperationAccessFact[] {
  return listAdmittedOperations().map((operation) => ({
    operation: operation.id,
    status: operation.status,
    cli: operation.cli,
    access: cloneOperationAccess(operation.access),
    ...(operation.storeAdmission ? { storeAdmission: operation.storeAdmission } : {}),
    mcpReady: isOperationMcpReady(operation),
    commandRuleCandidate:
      operation.status === "active" &&
      operation.access.hostConfig === "none" &&
      !operation.id.startsWith("lifecycle.") &&
      operation.id !== "project.state.recover" &&
      // A native command rule can never approve the `setup` word
      // (harness-access/contract.ts FORBIDDEN_COMMAND_WORDS), so Store
      // maintenance runs from a person's terminal or through MCP.
      operation.cli.root !== "setup" && operation.id !== "factory.pattern.remove",
  }));
}

/** The smallest canonical executable commands that a native rule adapter may review. */
export function listCommandRuleCandidates(): OperationAccessFact[] {
  return listOperationAccessFacts().filter((fact) => fact.commandRuleCandidate);
}

/** Exact native command-rule inputs, derived from admitted operation facts. */
export function listHarnessCommandRules(): HarnessCommandRule[] {
  return listCommandRuleCandidates().map((fact) => Object.freeze({
    id: `make-docs.${fact.operation}`,
    // The adapter adds the reviewed executable. These are argv tokens only.
    commandPrefix: Object.freeze([fact.cli.root, ...fact.cli.path.split(" ")]),
    operationIds: Object.freeze([fact.operation]),
    access: Object.freeze({
      store: fact.access.store,
      project: fact.access.project,
      hostConfig: "none" as const,
    }),
  }));
}

/** Project-aware rule facts. Machine installation still uses the full authority list. */
export function listEffectiveHarnessCommandRules(
  targetRoot: string,
  method: HarnessConnectionMethod,
  callerIdentityRaw?: string,
  callerReference?: HarnessCallerReference,
): HarnessCommandRule[] {
  const projection = resolveProjectHarnessAccessProjection(
    targetRoot,
    method,
    callerIdentityRaw,
    callerReference,
  );
  return listHarnessCommandRules().filter((rule) => accessAtMost(rule.access, projection.access));
}

/** Reject any command-rule list that is not an exact registry projection. */
export function validateRegistryHarnessCommandRules(
  rules: readonly HarnessCommandRule[],
): readonly HarnessCommandRule[] {
  const expected = listHarnessCommandRules();
  const byId = new Map(expected.map((rule) => [rule.id, rule]));
  if (rules.length !== expected.length) {
    throw new Error("Harness command rules must contain every exact registry candidate once.");
  }
  const seen = new Set<string>();
  for (const rule of rules) {
    const canonical = byId.get(rule.id);
    if (!canonical || seen.has(rule.id)) {
      throw new Error(`Harness command rule is not a unique registry candidate: ${rule.id}.`);
    }
    seen.add(rule.id);
    if (
      !sameStrings(rule.commandPrefix, canonical.commandPrefix) ||
      !sameStrings(rule.operationIds, canonical.operationIds) ||
      !sameAccess(rule.access, canonical.access)
    ) {
      throw new Error(`Harness command rule differs from registry authority: ${rule.id}.`);
    }
  }
  return rules;
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function sameAccess(left: OperationAccess, right: OperationAccess): boolean {
  return left.store === right.store &&
    left.project === right.project &&
    left.hostConfig === right.hostConfig;
}

export function listAdmittedOperations(): OperationDescriptor[] {
  return ADMITTED_OPERATION_IDS.map((id) => describeOperation(id));
}

function describeOperation(id: string): OperationDescriptor {
  const definition = getOperation(id);
  return {
    id: definition.id,
    domain: operationDomain(definition.id),
    summary: definition.summary,
    mutates: definition.mutates,
    access: cloneOperationAccess(definition.access),
    ...(definition.storeAdmission ? { storeAdmission: definition.storeAdmission } : {}),
    status: definition.status,
    cli: operationCliProjection(definition.id),
    ...(definition.pendingLineage ? { pendingLineage: definition.pendingLineage } : {}),
  };
}

/**
 * The reminder set (PRD 39 R-RENDER-4): each active operation that runs in a
 * Make Docs project and whose declared access includes a Store read, without
 * the four operations that say or do the same themselves. Built from the
 * registry, never from a hand list.
 */
export function listReminderOperationIds(): string[] {
  return listOperations().filter((operation) => isReminderOperation(operation)).map((operation) => operation.id);
}

export function hasOperation(id: string): boolean {
  return REGISTRY.has(id);
}

export function getOperation(id: string): OperationDefinition {
  const definition = REGISTRY.get(id);
  if (!definition) {
    throw new OperationError(`Unknown operation identifier: \`${id}\`.`);
  }
  return definition;
}

/**
 * Uniform dispatch for every registry surface (R-CORE-1): validates the
 * typed input, enforces the mutation classification against the injected
 * context's write permission and approvals, refuses pending identifiers
 * with their owning lineage named, and returns structured data with
 * provenance. Surfaces must route through this seam and add presentation
 * only.
 */
export async function invokeOperation(
  id: string,
  input: unknown,
  context: OperationExecutionContext,
): Promise<OperationInvocation> {
  const definition = getOperation(id);
  assertOperationStoreAdmission(definition);
  if (definition.status === "pending") {
    throw new OperationPendingError(
      `Operation \`${id}\` is a reserved registry identifier; its semantics land with ${definition.pendingLineage}.`,
      id,
      definition.pendingLineage!,
    );
  }
  // R-MOVE-ACCESS-7 requires a specific refusal on these routes, even without allowWrite.
  const refuseAgentRelease = id === "project.checkout-release.apply" &&
    (context.route === "mcp" || context.route === "native-rule");
  if (definition.mutates === "write" && !context.writesAllowed && !checksWriteAtStep(definition)) {
    if (!refuseAgentRelease) {
      throw new OperationWriteDeniedError(
        `Operation \`${id}\` mutates state and requires write permission from the calling surface ` +
          "(CLI write flags or MCP allowWrite=true).",
      );
    }
  }
  for (const approval of definition.requiredApprovals ?? []) {
    if (!context.approvals.has(approval)) {
      throw new OperationApprovalRequiredError(
        `Operation \`${id}\` requires the \`${approval}\` approval from the calling surface.`,
      );
    }
  }
  const parsed = definition.inputSchema.safeParse(input ?? {});
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(input)"}: ${issue.message}`)
      .join("; ");
    throw new OperationError(`Invalid input for operation \`${id}\`: ${issues}`);
  }
  const handler = definition.handler;
  if (!handler) {
    throw new OperationError(`Active operation \`${id}\` has no handler.`);
  }
  let resolved: OperationTargetResolution | null = null;
  if (definition.resolveTarget) {
    try {
      resolved = await definition.resolveTarget(parsed.data, context);
    } catch (error) {
      throw scopeStoreAccessFailure(error, id, path.resolve(context.cwd));
    }
    if ("refusal" in resolved) {
      return { operation: id, value: resolved.refusal, provenance: { operation: id, domain: operationDomain(id), source: context.surface } };
    }
  }
  const targetRoot = resolved && "targetRoot" in resolved ? resolved.targetRoot : operationTargetRoot(parsed.data, context.cwd);
  const targetSource = resolved || ["targetRoot", "targetDir", "repoRoot"].some(key => typeof (parsed.data as Record<string, unknown>)[key] === "string") ? "explicit" as const : "cwd" as const;
  const privateCopy = id === "setup.store.check" && (parsed.data as { installations?: boolean }).installations === true;
  const explainDenial = resolved && "targetRoot" in resolved ? resolved.explainDenial : undefined;
  if (
    (context.surface === "cli" || context.surface === "mcp") &&
    definition.access.store !== "none" && definition.storeAdmission !== "optional"
  ) {
    // The route guard holds for a `step` operation too: its handler does not repeat it.
    if (context.route === "test") {
      throw new OperationError("A production Store operation needs an explicit route.");
    }
    // A `step` operation checks the caller's access itself: the read access first, and the write access at its write step.
    if (!checksWriteAtStep(definition)) {
      const authority: HarnessCommandRuleAuthority = {
        list: listHarnessCommandRules,
        validate: validateRegistryHarnessCommandRules,
      };
      try {
        assertHarnessOperationAllowed({
          operation: id,
          required: definition.access,
          privateCopy,
          targetSource,
          targetRoot,
          storeRoot: context.storeRoot,
          route: context.route,
          callerIdentityRaw: context.callerIdentityRaw,
          callerReference: context.callerReference,
          mcpConnectionId: context.mcpConnectionId,
          mcpConnectionKey: context.mcpConnectionKey,
          commandRuleAuthority: authority,
        });
      } catch (error) {
        if (refuseAgentRelease && error instanceof StoreAccessStateError) {
          const {checkoutReleaseApplyNextAction}=await import('../store/installation-state');
          const fields=parsed.data as {checkoutId:string;reviewDigest:string};
          throw makeStoreAccessStateError({code:'store-denied',operation:id,reason:'This caller is not admitted to release the holder checkout.',nextAction:`Run this in a terminal: ${checkoutReleaseApplyNextAction(targetRoot,fields.checkoutId,fields.reviewDigest)}`,details:{reason:'claim-holder-not-admitted',priorCode:error.code}});
        }
        if (explainDenial && error instanceof StoreAccessStateError) throw explainDenial(error);
        throw error;
      }
      // A sandbox override must not redirect an admitted agent to a different Store.
      if (context.route === "mcp" || context.route === "native-rule") {
        const requested = (parsed.data as { storeRoot?: unknown }).storeRoot;
        if (typeof requested === "string" && !platform.samePath(requested, context.storeRoot)) {
          throw makeStoreAccessStateError({
            code: "store-denied", operation: id,
            reason: "This caller's access was checked for a different Store.",
            nextAction: "Omit the Store override to use the configured Store.",
          });
        }
      }
    }
  }
  // Only an admitted caller can read the holder. Never enter the write session or handler.
  if (refuseAgentRelease) {
    const { refuseCheckoutRelease } = await import("../store/installation-state");
    const { checkoutId, reviewDigest } = parsed.data as { checkoutId: string; reviewDigest: string };
    try {
      return refuseCheckoutRelease(targetRoot, checkoutId, reviewDigest, context.storeRoot);
    } catch (error) {
      throw scopeStoreAccessFailure(error, id, targetRoot);
    }
  }
  const run = async () => {
    const result = (await handler(parsed.data, context)) as JsonValue;
    if (/^(factory|work)\./.test(id) && result && typeof result === "object" && !Array.isArray(result)) {
      const line = nestedHomeOrientation(context.cwd, context.storeRoot);
      if (line) {
        result.orientation = line;
        if (Array.isArray(result.lines)) result.lines.push(line);
        if (typeof result.summary === "string") result.summary += `\n${line}`;
      }
    }
    return result;
  };
  let value: JsonValue;
  // W35 R0 P2: an operation that runs inside another one leaves the reminder to the outermost one.
  const outermost = enterReminderScope(context);
  try {
    value = definition.access.store === "none" || definition.storeAdmission === "optional" || definition.storeAdmission === "handler" || checksWriteAtStep(definition) || isUnconfiguredIdentityDiagnostic(id, targetRoot, context.route)
      ? await run()
      : await context.withStoreSession(
          definition.access.store,
          id,
          definition.access,
          targetRoot,
          run,
          targetSource,
          privateCopy,
        );
  } catch (error) {
    throw scopeStoreAccessFailure(error, id, targetRoot);
  } finally {
    leaveReminderScope(context);
  }
  // The reminder check runs after the operation, on the state that it left
  // (PRD 52 R-WORK-REMIND). It never throws and never changes `value`.
  const reminder = outermost ? await workReminderFor(definition, targetRoot, context) : null;
  if (outermost && context.surface === "cli") holdCliReminder(reminder);
  return {
    operation: id,
    value,
    ...(reminder ? { reminder } : {}),
    provenance: {
      operation: id,
      domain: operationDomain(id),
      source: context.surface,
    },
  };
}

/** Map a Store failure to its typed, operation-scoped Store result (exported for tests). */
export function scopeStoreAccessFailure(error: unknown, operation: string, targetRoot: string): unknown {
  if (error instanceof StoreAccessStateError) return error;
  const record = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const code = typeof record.code === "string" ? record.code : "";
  const issue = record.issue && typeof record.issue === "object"
    ? record.issue as Record<string, unknown>
    : null;
  if (error instanceof OperationError && code === "snapshot-drift" && ["project.layout.apply", "project.layout.verify"].includes(operation)) return error;
  if (code === "store-unavailable") {
    const changedOutside = issue?.code === "changed-outside" && typeof issue.path === "string";
    const unsafe = changedOutside || issue?.code === "corrupt" || issue?.code === "schema-newer" || issue?.code === "schema-unknown";
    return makeStoreAccessStateError({
      code: unsafe ? "store-unsafe" : "store-unavailable",
      operation,
      reason: error instanceof Error ? error.message : String(error),
      nextAction: changedOutside
        ? storeChangedOutsideNextAction(path.dirname(String(issue!.path)))
        : unsafe
        ? projectFolderNextAction("make-docs project state status", "and review the Store state.", targetRoot)
        : typeof record.nextAction === "string" && record.nextAction
        ? record.nextAction
        : absentStoreCheckoutNextAction(error, operation, targetRoot)
        ?? "Restore access to the configured Make Docs Store, then retry only this operation.",
      details: { projectRoot: targetRoot, ...(typeof record.cause === "string" ? { cause: record.cause } : {}), ...(issue ? { issue: { ...issue } } : {}) },
    });
  }
  if (["writer-active", "ownership-unverified", "recovery-required", "snapshot-drift"].includes(code)) {
    return makeStoreAccessStateError({
      code: "store-unsafe",
      operation,
      reason: error instanceof Error ? error.message : String(error),
      nextAction: record.pathClaim ? (record.pathClaim as {nextAction: string}).nextAction :
          typeof record.nextAction === "string" && record.nextAction ? record.nextAction :
          projectFolderNextAction("make-docs project state status", "and use its exact recovery action.", targetRoot),
      details: { projectRoot: targetRoot, priorCode: code, ...(record.pathClaim ? {pathClaim: record.pathClaim as any} : {}) },
    });
  }
  return error;
}

function operationTargetRoot(input: unknown, fallback: string): string {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const record = input as Record<string, unknown>;
    const candidate = typeof record.targetRoot === "string"
      ? record.targetRoot
      : typeof record.targetDir === "string"
        ? record.targetDir
        : typeof record.repoRoot === "string"
          ? record.repoRoot
        : undefined;
    if (candidate) return path.resolve(candidate);
  }
  return path.resolve(fallback);
}
