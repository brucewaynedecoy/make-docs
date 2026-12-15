import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  booleanOption,
  parseOperationOptions,
  printJson,
  requiredPositionals,
  requiredValue,
  type OperationOptions,
} from "../operations/cli-options";
import {
  createExecutionContext,
  resolveCliOperationLaunch,
  type CliOperationLaunch,
} from "../operations/context";
import {
  invokeOperation,
  listOperations,
  operationFullCliPath,
  type OperationDescriptor,
} from "../operations/registry";
import { OperationError, type JsonValue } from "../operations/types";
import { ensureParentDir, writeTextFile } from "../utils";
import { renderRunOperationText, resolveRunRenderMode } from "./render";
import { leafHelpEntry } from "../operations/leaf-help-table";
import {
  listLifecycleRuns,
  resolveProjectIdentity,
  resolveStoreRoot,
  withStoreDatabase,
} from "../store";

/** CLI arguments map to typed operations in the canonical registry. */
interface RunCliInvocation {
  input: Record<string, unknown>;
  /** Dry-run and named approvals ride the execution context, not the input. */
  context?: { dryRun?: boolean; approvals?: string[] };
  /**
   * The `--output <path>` seam (R-GRAM-1, UAT X3): after a successful
   * invocation the dispatcher writes `select(value)` to `path` as JSON.
   * Stdout is unchanged — this only removes the jq surgery from the
   * plan-to-write handoff.
   */
  artifact?: { path: string; select: (value: JsonValue) => JsonValue };
}

type RunCliAdapter = (options: OperationOptions) => RunCliInvocation;

/**
 * The top-level groups (PRD 39 R-TOP-1) whose commands this dispatcher runs.
 * They held the old `make-docs run` tree. `project`, `resource`, and
 * `setup store` keep their own routers in `root-operations.ts` and
 * `setup-store.ts`. `factory` holds the W30 R0 P3 factory commands.
 */
export const OPERATION_GROUPS = ["decision", "work", "backlog", "lifecycle", "factory", "check"] as const;
export type OperationGroup = (typeof OPERATION_GROUPS)[number];

export function isOperationGroup(value: string | undefined): value is OperationGroup {
  return value !== undefined && (OPERATION_GROUPS as readonly string[]).includes(value);
}

/** Plain-words capability of each group, for help text. */
export const OPERATION_GROUP_SUMMARIES: Readonly<Record<OperationGroup, string>> = {
  work: "Run the work queue, sync the work store, find work items, and record work evidence.",
  backlog: "Read the backlog, use its review cache, and open the review app.",
  lifecycle: "Start, track, and finish lifecycle runs.",
  decision: "Keep bounded delegation and a durable decision log.",
  factory: "Run approved backlog work through workers and review.",
  check: "Check PRDs, decomposition output, performance evidence, and user test records. Changes nothing.",
};

/**
 * Intent-named CLI spellings over existing registry operations (R-GRAM-1..2).
 * A spelling maps a full CLI path (after `make-docs`) to a registry
 * identifier plus a fixed execution-context overlay; it is
 * presentation-layer routing only — the registry, the operation input, and
 * the MCP surface are untouched. Every spelling still dispatches through a
 * registry identifier, honoring registry parity rule.
 */
const RUN_CLI_SPELLINGS: Record<
  string,
  { operation: string; dryRun: boolean; summary: string }
> = {
};

/** Full CLI path of an identifier after `make-docs`, from the registry projection. */
const operationPath = operationFullCliPath;

/**
 * `--repo-root` default (R-FLAG-1): the nearest ancestor of the working
 * directory carrying `.make-docs/config.yaml`; the working directory
 * itself when no ancestor carries one. The flag remains as an override.
 */
function defaultRepoRoot(): string {
  const start = path.resolve(".");
  let current = start;
  while (true) {
    if (existsSync(path.join(current, ".make-docs", "config.yaml"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return start;
    }
    current = parent;
  }
}

function resolveRepoRoot(options: OperationOptions): string {
  const explicit = options.values["repo-root"];
  return explicit ? path.resolve(explicit) : defaultRepoRoot();
}

/** Optional repo/store roots stay absent so handlers fall back to context. */
function optionalPathValue(
  options: OperationOptions,
  key: string,
  inputKey: string,
): Record<string, string> {
  const value = options.values[key];
  return value ? { [inputKey]: path.resolve(value) } : {};
}

/** Lifecycle run selector with the unambiguous prefix and --last support. */
function resolveLifecycleRunIdOption(options: OperationOptions, operation: string): string {
  const last = options.booleans.has("last");
  const runId = options.values["run-id"];
  if (last && runId) {
    throw new OperationError("`--last` cannot be combined with `--run-id`; pass one selector.");
  }
  if (!last && !runId) {
    throw new OperationError(`\`${operation}\` requires --run-id (or --last).`);
  }
  const repoRoot = resolveRepoRoot(options);
  const identity = resolveProjectIdentity(repoRoot);
  if (identity.status !== "resolved") {
    if (last) {
      throw new OperationError("`--last` requires a repository with a configured project identifier.");
    }
    return runId!;
  }
  let runs: ReturnType<typeof listLifecycleRuns>;
  try {
    runs = withStoreDatabase(
      resolveStoreRoot(options.values["store-root"] ? { storeRoot: options.values["store-root"] } : {}),
      (db) => listLifecycleRuns(db, identity.projectId),
    );
  } catch (error) {
    if (!last) return runId!;
    throw error;
  }
  if (last) {
    const latest = [...runs].sort((left, right) =>
      left.startedAt === right.startedAt
        ? left.runId.localeCompare(right.runId)
        : left.startedAt.localeCompare(right.startedAt),
    ).pop();
    if (!latest) {
      throw new OperationError(
        "`--last` found no lifecycle runs for this project; start one with `make-docs lifecycle start`.",
      );
    }
    return latest.runId;
  }
  if (runs.some((run) => run.runId === runId)) return runId!;
  const candidates = runs
    .map((run) => run.runId)
    .filter((candidate) => candidate.startsWith(runId!))
    .sort();
  if (candidates.length === 1) return candidates[0]!;
  if (candidates.length > 1) {
    throw new OperationError(
      `Run id prefix \`${runId}\` is ambiguous; candidates:\n${candidates
        .map((candidate) => `  ${candidate}`)
        .join("\n")}`,
    );
  }
  return runId!;
}

function requiredPositiveInteger(
  options: OperationOptions,
  key: string,
  operation: string,
): number {
  const raw = requiredValue(options, key, operation);
  if (!/^[1-9][0-9]*$/.test(raw)) {
    throw new OperationError(`\`${operation}\` requires --${key} to be a positive integer.`);
  }
  return Number(raw);
}

function optionalMetadata(options: OperationOptions): JsonValue | undefined {
  const raw = options.values["metadata-json"];
  return raw === undefined ? undefined : parseJsonPayload(raw, "metadata-json");
}

function lifecycleVersionedInput(
  options: OperationOptions,
  operationId: string,
): RunCliInvocation {
  const operation = operationPath(operationId);
  return {
    input: {
      repoRoot: resolveRepoRoot(options),
      ...optionalPathValue(options, "store-root", "storeRoot"),
      runId: resolveLifecycleRunIdOption(options, operation),
      expectedVersion: requiredPositiveInteger(options, "expected-version", operation),
    },
  };
}

function readJsonFile(filePath: string): unknown {
  return JSON.parse(readFileSync(path.resolve(filePath), "utf8")) as unknown;
}

/** Accepts a JSON file path or inline JSON for evidence payloads. */
function parseJsonPayload(raw: string, flag: string): JsonValue {
  const candidatePath = path.resolve(raw);
  const text = existsSync(candidatePath) ? readFileSync(candidatePath, "utf8") : raw;
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    throw new OperationError(`\`--${flag}\` must be a path to a JSON file or inline JSON.`);
  }
}

/**
 * Per-identifier argv adapters, keyed by registry identifier. Adapters do
 * argv-to-typed-input adaptation ONLY; validation, write gating, approvals,
 * and execution all happen in the registry dispatch.
 */
const RUN_CLI_ADAPTERS: Record<string, RunCliAdapter> = {
  "prd.authority.validate": (options) => ({
    input: {
      targetRoot: path.resolve(options.values["target-root"] ?? "."),
    },
  }),
  "performance.evidence.validate": (options) => ({
    input: {
      targetRoot: path.resolve(options.values["target-root"] ?? "."),
    },
  }),
  "decomposition.output.validate": (options) => ({
    input: {
      targetRoot: path.resolve(options.values["target-root"] ?? "."),
    },
  }),
  "lifecycle.start": (options) => ({
    input: {
      repoRoot: resolveRepoRoot(options),
      ...optionalPathValue(options, "store-root", "storeRoot"),
      runId: options.values["run-id"],
      lifecycleStage: requiredValue(options, "stage", operationPath("lifecycle.start")),
      checkpoint: options.values.checkpoint,
      metadata: optionalMetadata(options),
    },
  }),
  "lifecycle.show": (options) => ({
    input: {
      repoRoot: resolveRepoRoot(options),
      ...optionalPathValue(options, "store-root", "storeRoot"),
      runId: resolveLifecycleRunIdOption(options, operationPath("lifecycle.show")),
    },
  }),
  "lifecycle.list": (options) => ({
    input: {
      repoRoot: resolveRepoRoot(options),
      ...optionalPathValue(options, "store-root", "storeRoot"),
    },
  }),
  "lifecycle.checkpoint": (options) => ({
    input: {
      repoRoot: resolveRepoRoot(options),
      ...optionalPathValue(options, "store-root", "storeRoot"),
      runId: resolveLifecycleRunIdOption(options, operationPath("lifecycle.checkpoint")),
      expectedVersion: requiredPositiveInteger(
        options,
        "expected-version",
        operationPath("lifecycle.checkpoint"),
      ),
      checkpoint: requiredValue(options, "checkpoint", operationPath("lifecycle.checkpoint")),
      lifecycleStage: options.values.stage,
      metadata: optionalMetadata(options),
    },
  }),
  "lifecycle.pause": (options) => lifecycleVersionedInput(options, "lifecycle.pause"),
  "lifecycle.resume": (options) => lifecycleVersionedInput(options, "lifecycle.resume"),
  "lifecycle.attach-evidence": (options) => ({
    input: {
      ...lifecycleVersionedInput(options, "lifecycle.attach-evidence").input,
      evidenceId: requiredValue(
        options,
        "evidence-id",
        operationPath("lifecycle.attach-evidence"),
      ),
      evidenceKind: requiredValue(options, "kind", operationPath("lifecycle.attach-evidence")),
      projectPath: options.values["project-path"],
      externalReference: options.values["external-reference"],
      digest: options.values.digest,
    },
  }),
  "lifecycle.complete": (options) => lifecycleVersionedInput(options, "lifecycle.complete"),
  "lifecycle.fail": (options) => lifecycleVersionedInput(options, "lifecycle.fail"),
  "lifecycle.abandon": (options) => lifecycleVersionedInput(options, "lifecycle.abandon"),
  "work.item.resolve": (options) => ({
    input: {
      target: requiredPositionals(options, operationPath("work.item.resolve")).join(" "),
      ...optionalPathValue(options, "repo-root", "repoRoot"),
    },
  }),
  "work.evidence.checkpoint": (options) => ({input:{
    target:requiredPositionals(options,operationPath('work.evidence.checkpoint')).join(' '),
    ...Object.fromEntries(['checkpoint-id','validation-status','review-status','closeout-status','commit-status','commit-sha','push-status','commit-policy','reason'].filter(k=>options.values[k]!==undefined).map(k=>[k.replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase()),options.values[k]])),
    ...(options.values['findings-json']?{findings:parseJsonPayload(options.values['findings-json'],'findings-json')}:{}),
    ...(options.booleans.has('review-required')?{reviewRequired:true}:options.booleans.has('no-review-required')?{reviewRequired:false}:{}),
    notes:options.arrays.note??[],resolve:options.arrays.resolve??[],supersede:options.arrays.supersede??[],validationCommands:options.arrays['validation-command'],
    ...optionalPathValue(options,'repo-root','repoRoot'),...optionalPathValue(options,'store-root','storeRoot'),
  }}),
  "work.evidence.record": (options) => ({
    input: {
      target: requiredPositionals(options, operationPath("work.evidence.record")).join(" "),
      eventId:options.values["event-id"],
      evidenceKind: requiredValue(options, "kind", operationPath("work.evidence.record")),
      payload: parseJsonPayload(
        requiredValue(options, "payload-json", operationPath("work.evidence.record")),
        "payload-json",
      ),
      ...optionalPathValue(options, "repo-root", "repoRoot"),
      ...optionalPathValue(options, "store-root", "storeRoot"),
    },
  }),
  "work.evidence.export": (options) => ({input:{file: path.resolve(requiredValue(options,"out",operationPath("work.evidence.export"))), ...optionalPathValue(options,"repo-root","repoRoot"), ...optionalPathValue(options,"store-root","storeRoot")}}),
  "work.evidence.import": (options) => ({input:{file: path.resolve(requiredPositionals(options, operationPath("work.evidence.import")).join(" ")), ...optionalPathValue(options,"repo-root","repoRoot"), ...optionalPathValue(options,"store-root","storeRoot")}}),
  "work.evidence.read": (options) => ({
    input: {
      history:options.booleans.has("history"),before:options.values.before,
      target: requiredPositionals(options, operationPath("work.evidence.read")).join(" "),
      ...optionalPathValue(options, "repo-root", "repoRoot"),
      ...optionalPathValue(options, "store-root", "storeRoot"),
    },
  }),
  "work.backlog.snapshot": (options) => ({
    input: {
      targetRoot: path.resolve(
        requiredValue(options, "target-root", operationPath("work.backlog.snapshot")),
      ),
      ...(options.booleans.has("work-store") ? { workStore: true } : {}),
      ...(options.booleans.has("factory") ? { factory: true } : {}),
    },
  }),
  "backlog.review.open": (options) => ({ input: { report: parseJsonPayload(
    requiredValue(options, "report-json", operationPath("backlog.review.open")), "report-json") } }),
  "backlog.review.refresh": (options) => ({ input: { envelope: parseJsonPayload(
    requiredValue(options, "envelope-json", operationPath("backlog.review.refresh")), "envelope-json") } }),
  "work.backlog-cache.lookup": (options) => ({
    input: {
      targetRoot: path.resolve(
        requiredValue(options, "target-root", operationPath("work.backlog-cache.lookup")),
      ),
      snapshot: parseJsonPayload(
        requiredValue(options, "snapshot-json", operationPath("work.backlog-cache.lookup")),
        "snapshot-json",
      ),
    },
  }),
  "work.backlog-cache.write": (options) => ({
    input: {
      targetRoot: path.resolve(
        requiredValue(options, "target-root", operationPath("work.backlog-cache.write")),
      ),
      snapshot: parseJsonPayload(
        requiredValue(options, "snapshot-json", operationPath("work.backlog-cache.write")),
        "snapshot-json",
      ),
      records: parseJsonPayload(
        requiredValue(options, "records-json", operationPath("work.backlog-cache.write")),
        "records-json",
      ),
    },
  }),
};

/* W29 R0 P4 work queue adapters (PRD 52). */

const SETTLE_FLAGS = ["keep-file", "keep-store", "restore", "accept-deletion", "reimport", "remove-file"] as const;

function workTargetRoot(options: OperationOptions): Record<string, string> {
  return optionalPathValue(options, "target-root", "targetRoot");
}

function optionalPositiveInteger(options: OperationOptions, key: string, operation: string): number | undefined {
  return options.values[key] === undefined ? undefined : requiredPositiveInteger(options, key, operation);
}

function workUnitArgument(options: OperationOptions, operationId: string): string {
  return requiredPositionals(options, operationPath(operationId)).join(" ");
}

function optionalText(options: OperationOptions, key: string, inputKey: string): Record<string, string> {
  const value = options.values[key];
  return value === undefined ? {} : { [inputKey]: value };
}

/**
 * Reads one value of a flag that the shared parser stores as repeatable
 * (`options.arrays`), for a command whose record holds one value (issue #84:
 * `decision overrule --source`). It refuses a second value before any write.
 */
function singleRepeatableText(options: OperationOptions, key: string, inputKey: string, command: string): Record<string, string> {
  const given = options.arrays[key] ?? [];
  if (given.length > 1) {
    throw new OperationError(`\`${command}\` accepts one \`--${key}\`, because the entry holds one source. Give \`--${key}\` once. Nothing was saved.`);
  }
  return given.length === 0 ? {} : { [inputKey]: given[0]! };
}

function patternSelector(options:OperationOptions,id:string,required=false):{selector:string;revision?:number}{
 const value=factoryPositional(options,id);
 const match=/^(.+)@([1-9]\d*)$/.exec(value);
 if(match && Number.isSafeInteger(Number(match[2])))return {selector:match[1]!,revision:Number(match[2])};
 if(required || value.includes('@'))throw new OperationError('Name the saved workflow (`factory pattern`) as <id>@<revision>.');
 return {selector:value};
}

for (const id of ['decision.scope.start','decision.scope.show','decision.scope.change','decision.scope.end','decision.scope.revoke','decision.log.add','decision.log.list','decision.overrule']) {
 RUN_CLI_ADAPTERS[id]=(options)=>{
  const fields=options.values['request-json']?JSON.parse(options.values['request-json']):{};
  const reads=id.endsWith('.show')||id.endsWith('.list');
  const input:Record<string,unknown>={...fields,...optionalText(options,'target-root','targetRoot'),...optionalText(options,'store-root','storeRoot')};
  if(!reads)Object.assign(input,optionalText(options,'request-id','requestId'));
  if(id!=='decision.scope.start'&&!reads){const version=optionalPositiveInteger(options,'expected-version',operationPath(id));if(version!==undefined)input.expectedVersion=version;}
  if(id!=='decision.scope.start'&&id!=='decision.scope.show'&&options.positionals[0])input.scopeId=options.positionals[0];
  if(id==='decision.scope.show'){if(options.booleans.has('active'))input.active=true;if(options.values['for'])input.for={coordinate:options.values['for']};}
  if(id==='decision.overrule'){if(options.positionals[1])input.supersedes=options.positionals[1];Object.assign(input,optionalText(options,'pick','pick'),optionalText(options,'reason','reason'),optionalText(options,'effect','overruleEffect'),singleRepeatableText(options,'source','basisSource',operationPath(id)));if(options.arrays.affects)input.affects=options.arrays.affects;if(options.arrays.documents)input.documents=options.arrays.documents;input.subject??=input.pick;}
  if(id==='decision.log.list'){const before=optionalPositiveInteger(options,'before',operationPath(id));if(before!==undefined)input.before=before;}
  if(id==='decision.scope.end'||id==='decision.scope.revoke')Object.assign(input,optionalText(options,'reason','reason'),{actor:options.values['actor']??fields.actor??'owner'});
  return {input};
 };
}
Object.assign(RUN_CLI_ADAPTERS, {
  "factory.pattern.save": (options:OperationOptions) => ({input:{...optionalText(options,'from-workflow','fromWorkflow'),...optionalText(options,'name','name'),...optionalText(options,'target-root','targetRoot')}}),
  "factory.pattern.list": (_options:OperationOptions) => ({input:{}}),
  "factory.pattern.show": (options:OperationOptions) => ({input:patternSelector(options,'factory.pattern.show')}),
  "factory.pattern.export": (options:OperationOptions) => ({input:{...optionalText(options,'out','out'),...patternSelector(options,'factory.pattern.export',true)}}),
  "factory.pattern.import": (options:OperationOptions) => ({input:{file:factoryPositional(options,'factory.pattern.import'),...optionalText(options,'name','name')}}),
  "factory.pattern.remove": (options:OperationOptions) => ({input:{...patternSelector(options,'factory.pattern.remove'),...optionalText(options,'review','review')}}),

  "work.queue.status": (options: OperationOptions) => ({ input: { ...workTargetRoot(options) } }),
  "work.queue.sync": (options: OperationOptions) => {
    const operation = operationPath("work.queue.sync");
    const choices = SETTLE_FLAGS.filter((flag) => options.booleans.has(flag));
    const settle = options.values.settle;
    const target = workTargetRoot(options);
    const dryRun = options.booleans.has("dry-run");
    const revision = options.values["expected-revision"];
    if (choices.length > 1) throw new OperationError(`\`${operation}\` takes one settle choice, not ${choices.map((flag) => `--${flag}`).join(" and ")}.`);
    if ((settle === undefined) !== (choices.length === 0)) {
      throw new OperationError(`\`${operation}\` needs --settle <path> together with one choice: ${SETTLE_FLAGS.map((flag) => `--${flag}`).join(", ")}.`);
    }
    const expectedRevision = revision === undefined ? undefined : optionalPositiveInteger(options, "expected-revision", operation);
    return {
      input: {
        ...target,
        ...(settle === undefined ? {} : { settle, choice: choices[0] }),
        ...(expectedRevision === undefined ? {} : { expectedRevision }),
      },
      context: { dryRun },
    };
  },
  "work.queue.next": (options: OperationOptions) => {
    const operation = operationPath("work.queue.next");
    const limit = optionalPositiveInteger(options, "limit", operation);
    return {
      input: {
        ...workTargetRoot(options),
        ...optionalText(options, "level", "level"),
        ...optionalText(options, "claimant", "claimant"),
        quickItems: !options.booleans.has("no-quick-items"),
        ...(limit === undefined ? {} : { limit }),
      },
    };
  },
  "work.queue.claim": (options: OperationOptions) => {
    const operation = operationPath("work.queue.claim");
    const ttl = optionalPositiveInteger(options, "ttl", operation);
    return {
      input: {
        unit: workUnitArgument(options, "work.queue.claim"),
        claimant: requiredValue(options, "claimant", operation),
        expectedVersion: requiredPositiveInteger(options, "expected-version", operation),
        ...optionalText(options, "claim-id", "claimId"),
        ...optionalText(options, "task-handle", "taskHandle"),
        ...(ttl === undefined ? {} : { ttlSeconds: ttl }),
        ...optionalText(options, "takeover-from", "takeoverFrom"),
        ...optionalText(options, "handle", "handle"),
        ...workTargetRoot(options),
      },
    };
  },
  "work.queue.release": (options: OperationOptions) => ({
    input: {
      unit: workUnitArgument(options, "work.queue.release"),
      expectedVersion: requiredPositiveInteger(options, "expected-version", operationPath("work.queue.release")),
      ...optionalText(options, "claim-id", "claimId"),
      ...optionalText(options, "handle", "handle"),
      ...workTargetRoot(options),
    },
  }),
  "work.queue.report": (options: OperationOptions) => ({
    input: {
      unit: workUnitArgument(options, "work.queue.report"),
      expectedVersion: requiredPositiveInteger(options, "expected-version", operationPath("work.queue.report")),
      ...optionalText(options, "claim-id", "claimId"),
      ...optionalText(options, "status", "status"),
      ...optionalText(options, "evidence", "evidence"),
      clearBlockers: options.booleans.has("clear-blockers"),
      metGates: options.arrays["met-gate"] ?? [],
      ...optionalText(options, "note", "note"),
      ...workTargetRoot(options),
    },
  }),
  "work.queue.close": (options: OperationOptions) => ({
    input: {
      unit: workUnitArgument(options, "work.queue.close"),
      expectedVersion: requiredPositiveInteger(options, "expected-version", operationPath("work.queue.close")),
      ...optionalText(options, "claim-id", "claimId"),
      ...optionalText(options, "handle", "handle"),
      ...optionalText(options, "outcome", "outcome"),
      ...workTargetRoot(options),
    },
  }),
  "work.queue.export": (options: OperationOptions) => ({
    input: {
      ...optionalText(options, "to", "to"),
      ...optionalText(options, "quick", "quick"),
      paths: options.arrays.path ?? [],
      ...workTargetRoot(options),
    },
  }),
  "work.queue.add": (options: OperationOptions) => ({
    input: {
      title: requiredPositionals(options, operationPath("work.queue.add")).join(" "),
      ...optionalText(options, "body", "body"),
      ...optionalText(options, "request", "request"),
      ...workTargetRoot(options),
    },
  }),
} satisfies Record<string, RunCliAdapter>);

/* W30 R0 P3 factory adapters (PRD 53). */

/** A project call names its project with --target-root or --project (R-FACTORY-63). */
function factoryProject(options: OperationOptions): Record<string, string> {
  return { ...optionalPathValue(options, "target-root", "targetRoot"), ...optionalText(options, "project", "project") };
}

function factoryOptionalVersion(options: OperationOptions, operationId: string): { expectedVersion?: number | null } {
  return options.values["expected-version"] === undefined ? {} : { expectedVersion: requiredPositiveInteger(options, "expected-version", operationPath(operationId)) };
}

function factoryPositional(options: OperationOptions, operationId: string): string {
  return requiredPositionals(options, operationPath(operationId)).join(" ");
}

Object.assign(RUN_CLI_ADAPTERS, {
  "factory.status": (options: OperationOptions) => ({ input: { ...factoryProject(options), ...optionalText(options, "run", "run") } }),
  "factory.tools.save": (options: OperationOptions) => {
    // The file holds the tool list, or an object with the list under `tools`, as the MCP input does.
    const payload = parseJsonPayload(requiredValue(options, "tools-json", operationPath("factory.tools.save")), "tools-json");
    const tools = payload !== null && typeof payload === "object" && !Array.isArray(payload) && "tools" in payload ? payload.tools : payload;
    return { input: { tools } };
  },
  "factory.workflow.save": (options: OperationOptions) => {
    const binding = options.values["binding-json"];
    const grants = options.values["grants-json"];
    return {
      input: {
        workflow: factoryPositional(options, "factory.workflow.save"),
        ...optionalText(options,"request-id","requestId"),
        ...(options.values["owner-answer-json"] === undefined ? {} : {ownerAnswer:parseJsonPayload(options.values["owner-answer-json"]!,"owner-answer-json")}),
        ...optionalText(options,"pattern","pattern"),...optionalText(options,"review","review"),
        ...factoryOptionalVersion(options, "factory.workflow.save"),
        ...(binding === undefined ? {} : { binding: parseJsonPayload(binding, "binding-json") }),
        ...(grants === undefined ? {} : { grants: parseJsonPayload(grants, "grants-json") }),
        ...(options.booleans.has("ready") ? { readiness: "ready" } : {}),
        ...factoryProject(options),
      },
    };
  },
  "factory.workflow.show": (options: OperationOptions) => {
    const revision = optionalPositiveInteger(options, "revision", operationPath("factory.workflow.show"));
    return { input: { workflow: factoryPositional(options, "factory.workflow.show"), ...(revision === undefined ? {} : { revision }), ...optionalText(options, "uses-before", "usesBefore"), ...factoryProject(options) } };
  },
  "factory.workflow.list": (options: OperationOptions) => ({ input: { ...factoryProject(options) } }),
  "factory.proof.save": (options: OperationOptions) => {
    const operation = operationPath("factory.proof.save");
    return {
      input: {
        workflow: factoryPositional(options, "factory.proof.save"),
        outcome: requiredValue(options, "outcome", operation),
        testTask: requiredValue(options, "test-task", operation),
        planDigest: requiredValue(options, "plan-digest", operation),
        path: options.arrays.path ?? [],
        manualSteps: options.arrays["manual-step"] ?? [],
        ...factoryOptionalVersion(options, "factory.proof.save"),
        ...factoryProject(options),
      },
    };
  },
  "factory.assignment.start": (options: OperationOptions) => {
    const operation = operationPath("factory.assignment.start");
    return {
      input: {
        unit: factoryPositional(options, "factory.assignment.start"),
        workflow: requiredValue(options, "workflow", operation),
        role: requiredValue(options, "role", operation),
        runId: requiredValue(options, "run-id", operation),
        ...optionalText(options, "claim-id", "claimId"),
        ...optionalText(options, "part", "partLabel"),
        ...optionalText(options, "tool", "toolId"),
        ...optionalText(options, "task-handle", "taskHandle"),
        ...optionalText(options,"request-id","requestId"),...optionalText(options,"attempt","attempt"),
        ...(options.values.findings ? {findings:options.values.findings.split(",")} : {}),
        ...(options.values["snapshot-json"] ? {snapshot:parseJsonPayload(options.values["snapshot-json"],"snapshot-json")} : {}),
        resetRounds: options.booleans.has("reset-rounds"),
        ...(options.arrays["reset-subject"]?.length ? {resetSubjects:options.arrays["reset-subject"].flatMap(v=>v.split(","))} : {}),
        ...factoryProject(options),
      },
    };
  },
  "factory.assignment.save": (options: OperationOptions) => ({
    input: {
      assignmentId: factoryPositional(options, "factory.assignment.save"),
      ...optionalText(options,"request-id","requestId"),
      ...(options.values.findings ? {findings:options.values.findings.split(",")} : {}),
      ...optionalText(options,"launch-state","launchState"),...optionalText(options,"not-started-proof","notStartedProof"),
      ...optionalText(options,"subject","subject"),...optionalText(options,"continues","continues"),...optionalText(options,"failure-code","failureCode"),
      expectedVersion: requiredPositiveInteger(options, "expected-version", operationPath("factory.assignment.save")),
      ...optionalText(options, "claim-id", "claimId"),
      ...optionalText(options, "status", "status"),
      ...optionalText(options, "reason", "reason"),
      ...optionalText(options, "task-handle", "taskHandle"),
      ...(options.values["observed-json"] === undefined ? {} : { observed: parseJsonPayload(requiredValue(options, "observed-json", operationPath("factory.assignment.save")), "observed-json") }),
      ...optionalText(options, "grant-use", "grantUse"),
      ...factoryProject(options),
    },
  }),
  "factory.assignment.list": (options: OperationOptions) => ({
    input: { ...optionalText(options, "workflow", "workflow"), all: options.booleans.has("all"), ...factoryProject(options) },
  }),
  "factory.restore": (options: OperationOptions) => ({ input: { ...factoryProject(options) } }),
  // W30 R0 follow-up commands (PRD 53 R-FACTORY-69 to R-FACTORY-71).
  "factory.tools.list": () => ({ input: {} }),
  "factory.file-backup.save": (options: OperationOptions) => {
    const files = options.arrays.file ?? [];
    if (files.length === 0) throw new OperationError(`\`${operationPath("factory.file-backup.save")}\` names no file. Give --file <path>.`);
    return {
      input: {
        assignmentId: factoryPositional(options, "factory.file-backup.save"),
        files,
        ...optionalText(options, "claim-id", "claimId"),
        ...factoryProject(options),
      },
    };
  },
  "factory.grant-use.record": (options: OperationOptions) => {
    const operation = operationPath("factory.grant-use.record");
    return {
      input: {
        unit: factoryPositional(options, "factory.grant-use.record"),
        workflow: requiredValue(options, "workflow", operation),
        action: requiredValue(options, "action", operation),
        runId: requiredValue(options, "run-id", operation),
        ...optionalText(options, "claim-id", "claimId"),
        ...factoryProject(options),
      },
    };
  },
  "factory.workflow.clean": (options: OperationOptions) => ({
    input: { workflow: factoryPositional(options, "factory.workflow.clean"), ...optionalText(options, "review", "review"), ...factoryProject(options) },
  }),
} satisfies Record<string, RunCliAdapter>);

/** Flags that take a value in one command although the shared parser lists them as booleans. */
const COMMAND_VALUE_FLAGS: Readonly<Record<string, readonly string[]>> = { "factory.status": ["run"] };

function parseUatPayload(raw: string): Record<string, unknown> {
  const value = parseJsonPayload(raw, "payload-json");
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new OperationError("UAT --payload-json must contain an object.");
  return value;
}

// UAT uses the shared typed payload; transports do not own validation policy.
for (const operation of listOperations().filter((entry) => entry.domain === "uat")) {
  RUN_CLI_ADAPTERS[operation.id] = (options) => ({
    input: options.values["payload-json"] === undefined
      ? { ...optionalPathValue(options, "target-root", "targetRoot"), ...(options.values.persona === undefined ? {} : { persona: options.values.persona }) }
      : parseUatPayload(options.values["payload-json"]),
  });
}

// Pending projections have no semantics to adapt. They still resolve to
// their reserved identifiers and the registry returns the typed lineage
// refusal before input validation. Active adapters remain explicit above.
for (const operation of listOperations()) {
  if (
    operation.status === "pending" &&
    isOperationGroup(operation.cli.root) &&
    RUN_CLI_ADAPTERS[operation.id] === undefined
  ) {
    RUN_CLI_ADAPTERS[operation.id] = () => ({ input: {} });
  }
}

/**
 * Conformance seam (R-TEST-1, CLI side): tests pin the adapter-map keys to
 * the registry identifier set in both directions.
 */
export function listRunCliAdapters(): string[] {
  return Object.keys(RUN_CLI_ADAPTERS);
}

/**
 * Test seam (W33 R0 P5): the argv adapter of one registry identifier, so a
 * test can record which options it reads and compare them with its help.
 */
export function runCliAdapterForTests(id: string): ((options: OperationOptions) => unknown) | undefined {
  return RUN_CLI_ADAPTERS[id];
}

/** Test seam: the adapter table, so a test can prove which option names each adapter reads. */
export const RUN_CLI_ADAPTERS_FOR_TESTS: Readonly<Record<string, (options: OperationOptions) => RunCliInvocation>> = RUN_CLI_ADAPTERS;

/** Conformance seam for the spelling table: spelling path -> registry id. */
export function listRunCliSpellings(): { spelling: string; operation: string }[] {
  return Object.entries(RUN_CLI_SPELLINGS).map(([spelling, entry]) => ({
    spelling,
    operation: entry.operation,
  }));
}

/** Registry operations that the dispatcher runs, in registry order. */
function groupOperations(group?: OperationGroup): OperationDescriptor[] {
  return listOperations().filter((operation) =>
    group === undefined ? isOperationGroup(operation.cli.root) : operation.cli.root === group,
  );
}

/** Every dispatchable full CLI path, mapped to its operation ID or spelling key. */
function dispatchablePaths(group: OperationGroup): Map<string, string> {
  const paths = new Map<string, string>();
  for (const operation of groupOperations(group)) paths.set(operationPath(operation.id), operation.id);
  for (const spelling of Object.keys(RUN_CLI_SPELLINGS)) {
    if (spelling.split(" ", 1)[0] === group) paths.set(spelling, spelling);
  }
  return paths;
}

/**
 * Resolves the operation from leading non-flag argv tokens. `argv[0]` is the
 * group (PRD 39 R-TOP-1). The longest full CLI path in the registry
 * projection (or the declared spelling table) wins. Never a hand-maintained
 * path list. The returned id may be a spelling key; the dispatcher maps it
 * to its registry identifier and context overlay.
 */
export function resolveRunOperationPath(argv: string[]): { id: string; rest: string[] } {
  const group = argv[0];
  if (!isOperationGroup(group)) {
    throw new OperationError(
      `Unknown make-docs command group: \`${group ?? ""}\`. Groups with registry commands: ${OPERATION_GROUPS.join(", ")}.`,
    );
  }
  const paths = dispatchablePaths(group);
  const longest = Math.max(1, ...[...paths.keys()].map((cliPath) => cliPath.split(" ").length));
  const leading: string[] = [];
  for (const arg of argv) {
    if (arg.startsWith("--") || leading.length === longest) {
      break;
    }
    leading.push(arg);
  }
  for (let length = leading.length; length >= 2; length -= 1) {
    const id = paths.get(leading.slice(0, length).join(" "));
    if (id !== undefined) {
      return { id, rest: argv.slice(length) };
    }
  }
  const attempted = leading.join(" ") || argv.join(" ");
  const known = [...paths.keys()].sort().map((pathName) => `  make-docs ${pathName}`).join("\n");
  throw new OperationError(
    paths.size === 0
      ? `Unknown make-docs command: \`${attempted}\`. The ${group} group has no commands yet.`
      : `Unknown make-docs command: \`${attempted}\`. Valid ${group} commands:\n${known}`,
  );
}

/** Help for one group: its capability in plain words and each of its commands. */
export function renderOperationGroupHelp(group: OperationGroup): string {
  const operations = groupOperations(group);
  const lines: string[] = [
    `make-docs ${group}`,
    "",
    OPERATION_GROUP_SUMMARIES[group],
    "",
    `Usage: make-docs ${group} <command> [options]`,
    "",
  ];
  const spellings = Object.entries(RUN_CLI_SPELLINGS).filter(([spelling]) => spelling.split(" ", 1)[0] === group);
  if (operations.length === 0 && spellings.length === 0) {
    lines.push("This group has no commands yet.");
  } else {
    lines.push("Commands:", ...renderCommandLines(operations));
    // Declared spellings render inside their group so the intent-named
    // grammar is discoverable from the derived help (R-GRAM-1).
    for (const [spelling, entry] of spellings) {
      lines.push(`  make-docs ${spelling}`);
      lines.push(`      ${entry.summary}`);
    }
  }
  lines.push(...renderCommandListFooter(operations));
  return lines.join("\n");
}

/**
 * One command per entry: its path with markers, then its plain-words summary
 * from the leaf help table (W33 R0 P5). Every group's help uses this, so flags
 * appear only in each command's own `--help`.
 */
export function renderCommandLines(operations: readonly OperationDescriptor[]): string[] {
  return operations.flatMap((operation) => {
    const markers = [
      ...(operation.mutates === "write" ? ["[write]"] : []),
      ...(operation.status === "pending"
        ? [`[pending: lands with ${operation.pendingLineage}]`]
        : []),
    ];
    const marker = markers.length > 0 ? ` ${markers.join(" ")}` : "";
    return [`  make-docs ${operationPath(operation.id)}${marker}`, `      ${leafHelpEntry(operation.id).summary}`];
  });
}

/** The lines after a command list: the write marker note and the `--help` hint. */
export function renderCommandListFooter(operations: readonly OperationDescriptor[]): string[] {
  const lines: string[] = [];
  if (operations.some((operation) => operation.mutates === "write")) {
    lines.push("", "[write] commands change files or Store records.");
  }
  if (operations.length > 0) {
    lines.push("", "Use --help or -h with a command to see its options.");
  }
  lines.push("");
  return lines;
}

/** The option names that the help of one command lists, without the two dashes. `--[no-]x` gives `x` and `no-x`. */
export function listedOptionNames(operationId: string): Set<string> {
  const names = new Set<string>();
  for (const option of leafHelpEntry(operationId).options) {
    for (const match of option.name.matchAll(/--(\[no-\])?([a-z][a-z0-9-]*)/g)) {
      names.add(match[2]!);
      if (match[1]) names.add(`no-${match[2]}`);
    }
  }
  return names;
}

/**
 * W35 R0 P7 (register entry R-042, PRD 39 R-FLAG-3): a write command refuses an option that its help does not
 * list. The shared option parser takes each flag of its shared list for every command, and each other `--name
 * value` pair as a value, and a command adapter reads only the names that it knows. So before this check a write
 * command ran with an option that it did not know, and dropped it: `make-docs work add "x" --dry-run` wrote the
 * quick item. The check runs before the parser and before the adapter, so the refusal writes nothing.
 *
 * Each argument that starts with two dashes is an option name: the parser refuses a value that starts with two
 * dashes. A read command is not checked here.
 */
function refuseUnknownWriteOptions(operationId: string, rest: readonly string[]): void {
  const operation = listOperations().find((candidate) => candidate.id === operationId);
  if (operation?.mutates !== "write") return;
  const listed = listedOptionNames(operationId);
  for (const arg of rest) {
    if (!arg.startsWith("--") || listed.has(arg.slice(2))) continue;
    const command = `make-docs ${operationPath(operationId)}`;
    throw new OperationError(`\`${command}\` does not know the option \`${arg}\`. The command changed nothing. Run \`${command} --help\` to see its options.`);
  }
}

/**
 * The adapted form of one group command argv (`argv[0]` is the group).
 * Operation routing and safety tests use this value to check the real parser,
 * registry identifier, typed input, and context overlay without running the operation.
 */
export interface AdaptedRunCliInvocation {
  /** The resolved CLI path id; may be a declared spelling key. */
  id: string;
  /** The registry identifier the invocation dispatches. */
  operationId: string;
  options: OperationOptions;
  invocation: RunCliInvocation;
  /** The spelling's dry-run context overlay, when the id is a spelling. */
  spellingDryRun: boolean | undefined;
}

/**
 * Resolves and adapts one group command argv through the registry-derived
 * path resolver and the per-identifier adapters, throwing exactly where the
 * real dispatch would (unknown operation, missing required flags, malformed
 * values) — without invoking the operation. {@link runRunCommand} routes
 * through this same seam so the validation surface can never drift from the
 * executing surface.
 */
export function adaptRunCliArgv(argv: string[]): AdaptedRunCliInvocation {
  const { id, rest } = resolveRunOperationPath(argv);
  const spelling = RUN_CLI_SPELLINGS[id];
  const operationId = spelling?.operation ?? id;
  const adapter = RUN_CLI_ADAPTERS[operationId];
  if (!adapter) {
    // Registry/adapter drift: the conformance test pins this, but fail loudly
    // rather than silently for an identifier added without a CLI adapter.
    throw new OperationError(
      `Operation \`${operationId}\` is registered but has no CLI adapter; add one in src/run/cli.ts.`,
    );
  }
  refuseUnknownWriteOptions(operationId, rest);
  const options = parseOperationOptions(rest, COMMAND_VALUE_FLAGS[operationId] ?? [], operationId === "work.evidence.checkpoint" ? ["note"] : []);
  return {
    id,
    operationId,
    options,
    invocation: adapter(options),
    spellingDryRun: spelling?.dryRun,
  };
}

/**
 * Injectable seams for the render layer (R-TEST-4): tests simulate a TTY by
 * passing `isTty` since vitest's captured stdout is never one; production
 * reads `process.stdout.isTTY`.
 */
export interface RunCommandSeams {
  isTty?: boolean;
}

export async function runRunCommand(
  argv: string[],
  seams: RunCommandSeams = {},
  launch: CliOperationLaunch = resolveCliOperationLaunch(),
): Promise<void> {
  const group = argv[0];
  if (isOperationGroup(group) && (argv.length === 1 || argv[1] === "--help" || argv[1] === "-h")) {
    process.stdout.write(renderOperationGroupHelp(group));
    return;
  }
  const { id, operationId, options, invocation: adapted, spellingDryRun } = adaptRunCliArgv(argv);
  const { input, context, artifact } = adapted;
  const invocation = await invokeOperation(
    operationId,
    input,
    createExecutionContext({
      surface: "cli",
      route: launch.route,
      callerIdentityRaw: launch.callerIdentityRaw,
      callerReference: launch.callerReference,
      writesAllowed: true,
      // A declared spelling may supply the dry-run overlay.
      dryRun: spellingDryRun ?? context?.dryRun ?? false,
      approvals: context?.approvals ?? [],
    }),
  );
  if (artifact) {
    ensureParentDir(artifact.path);
    writeTextFile(artifact.path, `${JSON.stringify(artifact.select(invocation.value), null, 2)}\n`);
  }
  // The render seam (R-RENDER-1, R-INV-1): `--json` and non-TTY emit the full
  // operation result byte-identical to the pre-render-layer output; a TTY
  // defaults to the per-operation-family human text keyed by the SPELLED id.
  const mode = resolveRunRenderMode({
    jsonFlag: options.booleans.has("json"),
    isTty: seams.isTty ?? process.stdout.isTTY === true,
  });
  if (mode === "text") {
    const lines = renderRunOperationText(id, invocation.value);
    if (lines) {
      process.stdout.write(`${lines.join("\n")}\n`);
      setValidationExitCode(operationId, invocation.value);
      return;
    }
  }
  printJson(invocation.value);
  setValidationExitCode(operationId, invocation.value);
}

/** Explicit validators report their complete result and then fail the CLI. */
function setValidationExitCode(operationId: string, value: JsonValue): void {
  // A refused work queue or factory call prints its result and exits 1 (W29 R0 P4, W30 R0 P3).
  if ((operationId.startsWith("work.queue.") || operationId.startsWith("factory.")) && value !== null && typeof value === "object" && !Array.isArray(value) &&
      (value.result === "refused" || value.accepted === false)) {
    process.exitCode = 1;
    return;
  }
  if (
    (operationId === "prd.authority.validate" ||
      operationId === "performance.evidence.validate" ||
      operationId === "decomposition.output.validate") &&
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.status !== "passed"
  ) {
    process.exitCode = 1;
  }
}
