import { projectFolderNextAction } from "./project-folder-next-action";
import { inspectCodex } from './harness-access/codex-mcp';
import { confirm, isCancel, select } from "@clack/prompts";
import { noteSetupChange, stopOnCancel } from "./setup-stop";
import path from "node:path";
import { accessSync, constants, existsSync, lstatSync, readFileSync } from "node:fs";
import { createMcpConnection, hashMcpConnectionKey, matchMcpConnection } from "./mcp-connection";
import { classifyPendingNativeConnectionChange, classifyPendingNativeHookChange, readHarnessHookCommands, readHarnessHookNodePath, readHarnessHookPrograms, readNativeMcpConnection, nativeMcpEntryMissing, nativeMcpEntryBlockReason, renderManualMcpEntry, undoPendingNativeConnectionChange, undoPendingNativeHookChange, verifyManualMcpEntry } from "./harness-access/native";
import { HARNESS_HOOK_METHOD, HARNESS_HOOK_RUN_ENV, isHarnessHookMethod, type HarnessAdapter, type HarnessHookMethod, type HarnessHookMethodDefinition, type HarnessHookSelection } from "./harness-access/index.js";
import { ExecutableVerificationError, FIRST_PARTY_HARNESS_ADAPTERS, listBoundedHarnessCommandRules, requireFirstPartyHarnessAdapter, resolveHarnessMethodSupport, verifyMakeDocsExecutable, type HarnessAccessReceipt, type HarnessCommandRule, type HarnessCommandRuleAuthority, type HarnessMethodDefinition, type HarnessMethodSelection, type VerifiedExecutableIdentity } from "./harness-access/index.js";
import { loadMakeDocsConfigOrThrow, resolveEffectiveHarnessIntegration, type ProjectHarnessIntegrationRecord } from "./config";
import { listHarnessCommandRules, listOperationAccessFacts, validateRegistryHarnessCommandRules } from "./operations/registry";
import { getStoreDatabasePath, resolveStoreRoot } from "./store/paths";
import { loadGlobalConfig, readGitHooksPreference, writeGitHooksPreference, writeGlobalConfig, type GlobalConfig, type GlobalHarnessIntent } from "./store/global-config";
import { inspectCurrentCodexReceipt, readCurrentHarnessIntegrationReceipt, recordHarnessIntegrationReceipt, recordHarnessIntegrationReceiptObservation } from "./store/harness-integration-receipts";
import { completeHarnessSystemOperation, failHarnessSystemOperation, prepareHarnessSystemOperation, readPendingHarnessSystemOperation, type PendingHarnessSystemOperation } from "./store/harness-system-operations";
import { readInstallationStatus, pendingLayoutApplyNextAction } from "./store/installation-state";
import type { SetupHarnessState } from "./setup-state";
import type { Harness, HarnessSelections } from "./types";
import { platform } from "./platform";

export const SYSTEM_COMMAND_RULE_AUTHORITY: HarnessCommandRuleAuthority = Object.freeze({
  list: listHarnessCommandRules,
  validate: validateRegistryHarnessCommandRules,
});

export type SystemSetupStatus = "configured" | "skipped-none" | "blocked" | "partial" | "failed" | "recovery" | "unchanged";
export interface SystemSetupResult { machine?: { states: ReturnType<typeof projectSystemHarnessPlan>[] }; schemaVersion: 2; status: SystemSetupStatus; scope: "machine"; selections: HarnessMethodSelections; configured: Harness[]; skipped: Harness[]; blocked: Array<{ harness: Harness; reason: string; nextAction: string }>; attemptedWork: string[]; mutationState: "none" | "planned" | "partial" | "verified"; failedCondition: string | null; nextAction: string | null; recoveryAction: string | null; projectMayProceed?: boolean; manualInstructions?: Array<{ harness: Harness; path: string; entryId: string; text: string }>; /** W35 R0 P5: the machine preference for git hooks. `value` is null when the person gave no answer yet, which means "No". */ gitHooksPreference?: { value: boolean | null; changed: boolean }; /** W35 R0 P6: one item for each hook method that this run had an explicit hook input for. A run with no hook input has no item. */ hooks?: SystemHookResult[]; /** W35 R0 P6 and P7: one line for each unfinished machine change of an earlier run that this run settled first, for a hook method and for a connection method. */ notices?: string[]; }
type HarnessMethodSelections = Record<"claude-code" | "codex", HarnessMethodSelection> & Partial<Record<"github-copilot", HarnessMethodSelection>>;
export type SystemHarnessState = "current" | "update" | "drifted" | "blocked" | "unsupported" | "incomplete" | "pending";
export interface SystemHarnessOperationEffect { operation: string; store: "none" | "read" | "write"; project: "none" | "read" | "write"; hostConfig: "none" | "read" | "write"; }
export interface SystemHarnessPlan { entryFile?: string; entryState?: import("./harness-access/contract").HarnessAccessPlan["entryState"]; entryLine?: number | null; codexOwnership?: import("./harness-access/codex-ownership").CodexOwnershipReport; refreshReceipt?: boolean; keyDecision?: "keep" | "mint" | "rotate" | "none"; keyReason?: string; fieldChanges?: Array<{ field: string; before: unknown; after: unknown }>; harness: Harness; method: string; status: SystemHarnessState; operations: string[]; operationEffects: SystemHarnessOperationEffect[]; allowedStoreOperations: HarnessMethodDefinition["allowedStoreOperations"]; ownedEntries: string[]; machineFiles: string[]; changed: boolean; detail: string; manualMcpEligible?: boolean; manualMcpOffer?: { connection: ReturnType<typeof createMcpConnection>; path: string; entryId: string; text: string }; apply(): Promise<void>; verify(): Promise<boolean>; pendingOperation?(): boolean; /** W35 R0 P7: true when a failed apply ended its pending record, because the native file did not change. */ closedWithoutChange?(): boolean; }
export interface RunSystemSetupOptions { dryRun: boolean; yes: boolean; harnesses: import("./types").HarnessSelections; methods?: Partial<Record<Harness, HarnessMethodSelection>>; rotateMcp?: boolean; /** Per-entry rotation approved by the interactive replacement question. */ rotateMcpEntries?: readonly Harness[]; replaceMcpEntry?: readonly Harness[]; promptForMethods?: boolean; promptForMcpReplacement?: boolean; projectHarnessIntegrations?: readonly ProjectHarnessIntegrationRecord[]; manualMcpOutput?: boolean; targetRoot?: string; storeRoot?: string; machineRoot?: string; executable?: VerifiedExecutableIdentity; appliedVersion?: string; persistIntent?: boolean; /** W35 R0 P5: the explicit answer to the machine preference for git hooks. `--yes` alone never gives one. */ gitHooksPreference?: boolean; /** Ask the preference question in an interactive run. `always` shows it again with the current value first. `when-absent` asks only when global config holds no answer. */ promptForGitHooksPreference?: "always" | "when-absent"; /** W35 R0 P6: the explicit hook input for each agent tool. With no input for a tool, setup plans no hook method for it, in every mode. */ hooks?: Partial<Record<Harness, HarnessHookSelection>>; /** The platform of this computer. Only a test sets it. */ hostPlatform?: NodeJS.Platform; onReview?: (review: string) => void; afterNativeApplyForTests?: () => void | Promise<void>; afterReceiptWriteForTests?: () => void | Promise<void>; }

/** W35 R0 P6: what setup did with one hook method. */
export interface SystemHookResult {
  harness: Harness;
  method: HarnessHookMethod;
  selection: HarnessHookSelection;
  /** `planned`: reviewed, and not applied in this run. `unchanged`: the file already matches the selection. */
  status: "planned" | "installed" | "removed" | "unchanged" | "blocked" | "failed";
  file: string;
  ownedEntries: string[];
  /**
   * What the hook runs, and when. `command` is the exact command of the entry, with the two programs that it
   * names. `checkpoint` is the Make Docs command that the entry command runs.
   */
  runs: Array<{ event: string; nativeEvent: string; command: string; checkpoint: string; when: string }>;
  /** The two programs that the entry command names, or null when no entry is planned or recorded. */
  programs: { nodePath: string; commandFile: string } | null;
  timeoutSeconds: number | null;
  supportStatus: "stable" | "preview" | null;
  provenWith: string | null;
  afterSetup: string | null;
  detail: string;
}

/** The reviewed plan of one hook method. It is no connection method, so it changes no selection and no intent. */
export interface SystemHookPlan extends Omit<SystemHookResult, "status"> {
  state: SystemHarnessState | "absent";
  changed: boolean;
  apply(): Promise<void>;
}

interface SystemIntentChange {
  harness: Harness;
  before: HarnessMethodSelection;
  after: HarnessMethodSelection;
}

export interface SystemIntentProjection {
  config: GlobalConfig;
  changes: SystemIntentChange[];
}

export interface PreparedSystemSetup {
  options: RunSystemSetupOptions;
  machineRoot: string;
  targetRoot: string;
  storeRoot: string;
  selections: Record<Harness, HarnessMethodSelection>;
  plans: SystemHarnessPlan[];
  /** W35 R0 P6: the hook methods that this run has an explicit hook input for. */
  hookPlans?: SystemHookPlan[];
  /** W35 R0 P6: one line for each unfinished hook change of an earlier run that this run settled first. */
  notices?: string[];
  intent: SystemIntentProjection;
  /** W35 R0 P5: the machine preference for git hooks, before and after this run. `undefined` is no answer. */
  gitHooksPreference?: GitHooksPreferenceChange;
  review: string;
  changed: boolean;
}

export interface GitHooksPreferenceChange {
  before: boolean | undefined;
  after: boolean | undefined;
  changed: boolean;
}

interface ExecutableVerificationAttempt {
  executable?: VerifiedExecutableIdentity;
  error?: Error;
}

export async function runSystemSetupCommand(options: RunSystemSetupOptions): Promise<SystemSetupResult> {
  // W35 R0 P7: the input checks come before the settle step. A run that ends with an input error settles nothing.
  assertSystemSetupInputs(options);
  const resumed = await resumePendingSystemSetupCommand(options);
  if (resumed) {
    // The run worked only on the unfinished machine change. A hook input of this run did not run, and its item says so.
    const machineRoot = options.machineRoot ?? platform.userHome();
    const reason = resumed.status === "configured"
      ? "This hook change did not run. This run finished an unfinished machine change of a connection method and did nothing else. Next: run `make-docs setup system` again with the same hook input."
      : "This hook change did not run, because an unfinished machine change of a connection method is recorded, and the Store allows one at a time. Next: settle that change as the result says, then run `make-docs setup system` again with the same hook input.";
    return withHookResults(resumed, notRunHookResults(options, machineRoot, reason));
  }
  let prepared: PreparedSystemSetup;
  try {
    prepared = await prepareSystemSetupCommand(options);
  } catch (error) {
    // A run that settled an unfinished machine change and then stops keeps the line of that change in its error.
    const key = hookNoticeKey(options.storeRoot ?? resolveStoreRoot(), options.targetRoot ?? process.cwd());
    const settled = settledHookNotices.get(key) ?? [];
    settledHookNotices.delete(key);
    dryRunPendingHooks.delete(key);
    if (settled.length > 0 && error instanceof Error) error.message = `${error.message} Before this error, setup settled an unfinished machine change: ${settled.join(" ")}`;
    throw error;
  }
  const result = takeHookNotices(await runPreparedSystemSetup(options, prepared), prepared);
  return { ...result, machine: { states: prepared.plans.map(plan => ({
    ...projectSystemHarnessPlan(plan),
    state: !options.dryRun && result.configured.includes(plan.harness) ? "current" : plan.status,
    entryState: !options.dryRun && result.configured.includes(plan.harness) ? "current" : projectSystemHarnessPlan(plan).entryState,
  })) } };
}

async function runPreparedSystemSetup(options: RunSystemSetupOptions, prepared: PreparedSystemSetup): Promise<SystemSetupResult> {
  options.onReview?.(prepared.review);
  const blockedPlans = prepared.plans.filter(plan => plan.status === "blocked" || plan.status === "unsupported");
  const runnablePlans = prepared.plans.filter(plan => plan.status !== "blocked" && plan.status !== "unsupported");
  if (blockedPlans.length && runnablePlans.length === 0 && !(prepared.hookPlans ?? []).some(plan => plan.changed)) {
    const blocked = blockedPlans.map(plan => ({ harness: plan.harness, reason: plan.detail, nextAction: plan.detail }));
    return withHookResults(withGitHooksPreference(makeResult("blocked", prepared.selections, [], blocked, blocked[0]?.nextAction ?? null), prepared.gitHooksPreference, false), plannedHookResults(prepared.hookPlans ?? []));
  }
  if (options.dryRun) {
    const blocked = blockedPlans.map(plan => ({ harness: plan.harness, reason: plan.detail, nextAction: plan.detail }));
    return withHookResults(withGitHooksPreference(makeResult(
      blocked.length || prepared.changed ? "partial" : prepared.plans.length ? "unchanged" : "skipped-none",
      prepared.selections,
      [],
      blocked,
      prepared.changed ? "Run `make-docs setup system --yes` to apply the reviewed machine changes." : blocked[0]?.nextAction ?? null,
    ), prepared.gitHooksPreference, false), plannedHookResults(prepared.hookPlans ?? []));
  }
  if (prepared.changed && !options.yes) {
    const approved = await confirm({ message: "Apply the reviewed changes to this computer?", initialValue: false, active: "Yes", inactive: "No", withGuide: true });
    stopOnCancel(approved);
    if (isCancel(approved) || !approved) return withHookResults(withGitHooksPreference(makeResult("blocked", prepared.selections, [], [], "Run `make-docs setup system` and approve the reviewed machine changes."), prepared.gitHooksPreference, false), plannedHookResults(prepared.hookPlans ?? []));
  }
  return applyPreparedSystemSetup(prepared);
}

/**
 * W35 R0 P7: the input errors of machine setup that need no file and no Store. The settle step of an unfinished
 * machine change can take an entry out of a native file. So these checks run first: a run that ends with one of
 * these errors changed nothing, and no notice of a settled change is lost. `selectMethods` and
 * `prepareSystemSetupCommand` hold the same two rules for the later steps.
 */
export function assertSystemSetupInputs(options: RunSystemSetupOptions): void {
  const prompts = options.promptForMethods === true && !options.yes && !options.dryRun;
  if (prompts) return;
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    if (options.harnesses[adapter.harnessId] && !options.methods?.[adapter.harnessId]) {
      throw new Error(`${adapter.displayName} is included but has no explicit method. Pass the matching method flag, including \`none\` to disable it.`);
    }
  }
  if (options.rotateMcp && !FIRST_PARTY_HARNESS_ADAPTERS.some(adapter => options.harnesses[adapter.harnessId] && options.methods?.[adapter.harnessId] === "mcp")) {
    throw new Error("MCP key rotation needs a selected MCP method.");
  }
}

export async function resumePendingSystemSetupCommand(
  options: RunSystemSetupOptions,
): Promise<SystemSetupResult | null> {
  assertSystemSetupInputs(options);
  return resumePendingSystemSetup(
    options,
    options.machineRoot ?? platform.userHome(),
    options.targetRoot ?? process.cwd(),
    options.storeRoot ?? resolveStoreRoot(),
  );
}

export async function prepareSystemSetupCommand(options: RunSystemSetupOptions): Promise<PreparedSystemSetup> {
  const machineRoot = options.machineRoot ?? platform.userHome();
  const targetRoot = options.targetRoot ?? process.cwd();
  const storeRoot = options.storeRoot ?? resolveStoreRoot();
  const executableAttempt: ExecutableVerificationAttempt = options.executable
    ? { executable: options.executable }
    : tryVerifyCurrentExecutable();
  const selections = await selectMethods(options, machineRoot, storeRoot, executableAttempt);
  if (options.rotateMcp && !(Object.keys(selections) as Harness[]).some(harness =>
    options.harnesses[harness] && selections[harness] === "mcp")) {
    throw new Error("MCP key rotation needs a selected MCP method.");
  }
  validateProjectHarnessIntegrations(options.projectHarnessIntegrations, selections, options.harnesses);
  let plans = buildAdapterPlans(options, selections, machineRoot, targetRoot, storeRoot, executableAttempt);
  if ((options.promptForMethods || options.promptForMcpReplacement) && !options.yes && !options.dryRun) {
    let replace = [...(options.replaceMcpEntry ?? [])];
    const rotateMcpEntries = [...(options.rotateMcpEntries ?? [])];
    for (const plan of plans) {
      if (plan.entryState !== 'owned-user-changed' && plan.entryState !== 'untrusted') continue;
      const answer = await confirm({ message: `${plan.detail} Replace this ${plan.harness} entry${plan.keyDecision === 'keep' ? ', keeping its key' : ' and create a new key'}?`, initialValue: false });
      stopOnCancel(answer);
      if (answer === true) { replace.push(plan.harness); if (plan.keyDecision !== 'keep') rotateMcpEntries.push(plan.harness); }
    }
    if (replace.length !== (options.replaceMcpEntry?.length ?? 0)) {
      options = { ...options, replaceMcpEntry: replace, rotateMcpEntries };
      plans = buildAdapterPlans(options, selections, machineRoot, targetRoot, storeRoot, executableAttempt);
    }
  }
  const hookPlans = buildHookPlans(options, machineRoot, targetRoot, storeRoot, executableAttempt);
  const intent = buildIntentProjection(storeRoot, selections, options.harnesses, options.persistIntent !== false);
  const gitHooksPreference = await resolveGitHooksPreference(options, storeRoot);
  const detection = inspectSystemHarnesses(machineRoot).filter(state => options.harnesses[state.harness]);
  const settled = [...(settledHookNotices.get(hookNoticeKey(storeRoot, targetRoot)) ?? [])];
  // The review holds the line of a hook whose programs are gone in its hook part. The result holds it in `notices`.
  const notices = [...settled, ...goneHookProgramNotices(options, hookPlans, machineRoot, targetRoot, storeRoot, executableAttempt)];
  const review = [
    ...(settled.length > 0 ? [...settled, ""] : []),
    ...detection.map(state => `${label(state.harness)} detection: ${state.state}${state.detail ? ` (${state.detail})` : ""}${state.nextAction ? ` Next: ${state.nextAction}` : ""}`),
    "Detection is a hint. It does not prove support or limit your choice.",
    "",
    ...renderMethodSupport(machineRoot, options.harnesses, executableAttempt),
    "Generic MCP client: available; Make Docs prints a standard configuration and does not edit client-owned files. Next: rerun setup with `--generic-mcp-client <label>`.",
    "",
    renderSystemPlans(plans),
    "",
    renderHookReview(options, hookPlans, machineRoot, targetRoot, storeRoot, executableAttempt),
    ...plans.filter(plan => plan.manualMcpOffer).map(plan => `${label(plan.harness)} manual MCP path: after approval, issue one connection key for this project. The key appears once after project setup finishes. The native file stays client-owned.`),
    "",
    renderIntentChanges(storeRoot, intent.changes),
    "",
    renderGitHooksPreference(storeRoot, gitHooksPreference),
  ].join("\n");
  return {
    options,
    machineRoot,
    targetRoot,
    storeRoot,
    selections,
    plans,
    hookPlans,
    ...(notices.length > 0 ? { notices } : {}),
    intent,
    gitHooksPreference,
    review,
    changed: plans.some(plan => plan.changed || plan.manualMcpOffer) || hookPlans.some(plan => plan.changed) || intent.changes.length > 0 || gitHooksPreference.changed,
  };
}

/** Run only the method screens. Full project setup uses this between harness selection and shared Skills. */
export async function promptForSystemSetupMethods(
  options: RunSystemSetupOptions,
): Promise<Record<Harness, HarnessMethodSelection>> {
  const machineRoot = options.machineRoot ?? platform.userHome();
  const storeRoot = options.storeRoot ?? resolveStoreRoot();
  return selectMethods(
    { ...options, promptForMethods: true, yes: false, dryRun: false },
    machineRoot,
    storeRoot,
    options.executable ? { executable: options.executable } : tryVerifyCurrentExecutable(),
  );
}

/**
 * Apply the reviewed machine plan. The machine preference for git hooks is one value of global config. It is
 * written first, and it depends on no agent tool. Writing it installs no hook in any project, and removes none.
 */
export async function applyPreparedSystemSetup(prepared: PreparedSystemSetup): Promise<SystemSetupResult> {
  return takeHookNotices(await applyPreparedSystemSetupSteps(prepared), prepared);
}

async function applyPreparedSystemSetupSteps(prepared: PreparedSystemSetup): Promise<SystemSetupResult> {
  const preference = prepared.gitHooksPreference;
  const written = preference !== undefined && preference.changed && preference.after !== undefined && prepared.options.persistIntent !== false;
  if (written) writeGitHooksPreference(prepared.storeRoot, preference.after!);
  const harnessResult = await applyPreparedHarnessSetup(prepared);
  // W35 R0 P6: the hook methods come last. A hook method is no connection method: it changes no selection, no
  // intent, and no access, and a hook that fails does not undo the connection methods. A pending machine change
  // of a connection method stops the hook work, because the Store allows one pending machine change. A hook
  // method that fails ends its own pending record, so it never blocks a connection method of a later run.
  const hookResults = harnessResult.recoveryAction
    ? (prepared.hookPlans ?? []).map(plan => plan.changed
      ? hookResult(plan, "blocked", "This hook change did not run, because a machine change of a connection method did not finish in this run, and the Store allows one unfinished machine change at a time. Next: settle that change as the result says, then run `make-docs setup system` again with the same hook input.")
      : hookResult(plan, stillStatus(plan)))
    : await applyHookPlans(prepared.hookPlans ?? []);
  const hookChanged = hookResults.some(item => item.status === "installed" || item.status === "removed");
  const result = hookChanged && (harnessResult.status === "skipped-none" || harnessResult.status === "unchanged")
    ? { ...harnessResult, status: "configured" as const, mutationState: "verified" as const }
    : harnessResult;
  if (written && (result.status === "skipped-none" || result.status === "unchanged")) {
    return withHookResults(withGitHooksPreference({ ...result, status: "configured", mutationState: "verified" }, preference, true), hookResults);
  }
  return withHookResults(withGitHooksPreference(result, preference, written), hookResults);
}

async function applyPreparedHarnessSetup(prepared: PreparedSystemSetup): Promise<SystemSetupResult> {
  const { options, plans, selections, targetRoot, storeRoot } = prepared;
  const blockedPlans = plans.filter(plan => plan.status === "blocked" || plan.status === "unsupported");
  const blocked: SystemSetupResult["blocked"] = blockedPlans.map(plan => ({
    harness: plan.harness,
    reason: plan.detail,
    nextAction: plan.detail,
  }));
  const runnable = plans.filter(plan => plan.status !== "blocked" && plan.status !== "unsupported");
  const changed = runnable.filter(plan => plan.changed);
  const configured: Harness[] = [];
  let recoveryAction: string | null = null;
  for (const plan of runnable) {
    if (!plan.changed && !plan.refreshReceipt) {
      if (options.persistIntent !== false) {
        persistReviewedHarnessIntent(storeRoot, prepared.intent.config, plan.harness, plan.method, prepared.machineRoot);
      }
      configured.push(plan.harness);
      continue;
    }
    try {
      await plan.apply();
      if (!(await plan.verify())) {
        const recovery = recoveryActionForPlanFailure(
          plan,
          "The applied native entry did not verify.",
          targetRoot,
          storeRoot,
        );
        blocked.push({ harness: plan.harness, reason: "The applied native entry did not verify.", nextAction: recovery });
        recoveryAction ??= recovery;
        if (plan.pendingOperation?.()) break;
        continue;
      }
      if (options.persistIntent !== false) {
        persistReviewedHarnessIntent(storeRoot, prepared.intent.config, plan.harness, plan.method, prepared.machineRoot);
      }
      configured.push(plan.harness);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (/changed after review/.test(reason)) plan.entryState = "changed-since-plan";
      const recovery = recoveryActionForPlanFailure(
        plan,
        reason,
        targetRoot,
        storeRoot,
      );
      blocked.push({ harness: plan.harness, reason, nextAction: recovery });
      recoveryAction ??= recovery;
      if (plan.pendingOperation?.()) break;
    }
  }
  if (options.persistIntent !== false) {
    persistReviewedDisabledIntents(storeRoot, prepared.intent.config, selections, options.harnesses);
  }
  if (blocked.length > 0) {
    const safePendingMcp = !recoveryAction && blockedPlans.length === blocked.length &&
      blockedPlans.every(plan => plan.status === "blocked" && plan.method === "mcp" && !plan.changed && !plan.pendingOperation?.());
    const manualInstructions: NonNullable<SystemSetupResult["manualInstructions"]> = [];
    if (safePendingMcp && options.persistIntent !== false) {
      for (const plan of blockedPlans) {
        if (!plan.manualMcpOffer) {
          if (plan.manualMcpEligible && options.manualMcpOutput === false) {
            const blockedItem = blocked.find(item => item.harness === plan.harness);
            if (blockedItem) blockedItem.nextAction = "Review the blocked native entry. Run setup in a terminal for a one-time manual entry if it remains blocked.";
          }
          continue;
        }
        persistPendingManualMcpIntent(storeRoot, prepared.intent.config, plan, targetRoot);
        manualInstructions.push({ harness: plan.harness, path: plan.manualMcpOffer.path,
          entryId: plan.manualMcpOffer.entryId, text: plan.manualMcpOffer.text });
        const blockedItem = blocked.find(item => item.harness === plan.harness);
        if (blockedItem) blockedItem.nextAction = "Add the printed client-owned MCP entry, then run setup again to verify this platform.";
      }
    }
    const status: SystemSetupStatus = recoveryAction
      ? configured.length > 0 ? "partial" : "recovery"
      : configured.length > 0 || safePendingMcp ? "partial" : "blocked";
    return { ...makeResult(status, selections, configured, blocked, recoveryAction),
      projectMayProceed: safePendingMcp, manualInstructions };
  }
  if (!changed.length) {
    if (prepared.intent.changes.length > 0) {
      if ((Object.keys(options.harnesses) as Harness[]).some(harness => options.harnesses[harness] && selections[harness] !== "none")) {
        return makeResult("configured", selections, [], [], null);
      }
      return makeResult("skipped-none", selections, [], [], null);
    }
    if (plans.length) {
      return makeResult("unchanged", selections, plans.map(plan => plan.harness), [], null);
    }
    return makeResult("skipped-none", selections, [], [], null);
  }
  return makeResult("configured", selections, configured, [], null);
}

function persistPendingManualMcpIntent(
  storeRoot: string,
  projected: GlobalConfig,
  plan: SystemHarnessPlan,
  targetRoot: string,
): void {
  const offer = plan.manualMcpOffer;
  const intent = projected.settings.harnesses[plan.harness];
  if (!offer || !intent) throw new Error("The reviewed manual MCP intent is missing.");
  const current = loadGlobalConfig(storeRoot).config;
  current.settings.harnesses[plan.harness] = {
    ...intent,
    accessCeiling: { ...intent.accessCeiling },
    mcpConnection: { ...offer.connection.record, active: false },
    manualMcpPending: {
      targetRoot: path.resolve(targetRoot),
      id: offer.connection.id,
      keySha256: offer.connection.record.keySha256,
    },
  };
  writeGlobalConfig(storeRoot, current);
}

function persistReviewedHarnessIntent(
  storeRoot: string,
  projected: GlobalConfig,
  harness: Harness,
  method?: string,
  machineRoot?: string,
): void {
  const intent = projected.settings.harnesses[harness];
  if (!intent) return;
  const current = loadGlobalConfig(storeRoot).config;
  const next = { ...intent, accessCeiling: { ...intent.accessCeiling } };
  if (method === "mcp" && machineRoot) {
    const connection = readNativeMcpConnection(requireFirstPartyHarnessAdapter(harness), machineRoot);
    if (!connection) throw new Error("The verified MCP host entry has no connection key.");
    next.mcpConnection = {
      id: connection.id,
      keySha256: hashMcpConnectionKey(connection.key),
      active: true,
      method: "mcp",
      owner: harness,
    };
  } else if (next.mcpConnection) {
    next.mcpConnection = { ...next.mcpConnection, active: false };
  }
  if (JSON.stringify(current.settings.harnesses[harness]) === JSON.stringify(next)) return;
  current.settings.harnesses[harness] = next;
  writeGlobalConfig(storeRoot, current);
}

function persistReviewedDisabledIntents(
  storeRoot: string,
  projected: GlobalConfig,
  selections: Record<Harness, HarnessMethodSelection>,
  included: HarnessSelections,
): void {
  for (const harness of Object.keys(selections) as Harness[]) {
    if (included[harness] && selections[harness] === "none") {
      persistReviewedHarnessIntent(storeRoot, projected, harness);
    }
  }
}

function recoveryActionForPlanFailure(
  plan: SystemHarnessPlan,
  reason: string,
  targetRoot: string,
  storeRoot: string,
): string {
  if (reason.includes("The Store uses supported legacy schema")) {
    return "Run `make-docs setup` to review and apply the Store compatibility bridge. Full setup will retry the approved machine work after that prerequisite verifies.";
  }
  if (reason.includes("Store operation is already pending")) {
    try {
      const currentProject = readInstallationStatus(targetRoot, storeRoot);
      const pendingProject = "pendingOperation" in currentProject
        ? currentProject.pendingOperation
        : null;
      if (currentProject.status === "recovery-required" && pendingProject) {
        return pendingLayoutApplyNextAction(targetRoot, storeRoot) ?? "Run `make-docs setup` again. Setup will review the unfinished work for this project before it builds a new computer plan.";
      }
      if (
        currentProject.status === "recovery-required" &&
        "toolOperations" in currentProject &&
        currentProject.toolOperations.length > 0
      ) {
        return "A machine-wide Store operation is still pending. Finish or recover that recorded tool operation, then run `make-docs setup` again to build a current computer plan.";
      }
      if (currentProject.status === "writer-active") {
        return "This project has an active writer. Wait for it to finish, then run `make-docs setup` again to build a current computer plan.";
      }
      return "This project has no pending operation to recover. Wait for the reported Store writer to finish, then run `make-docs setup` again. Setup will build a new computer plan from current Store state.";
    } catch {
      return "Run `make-docs setup` again. Setup will read the current project state before it builds a new computer plan.";
    }
  }
  if (plan.pendingOperation?.()) {
    return `Run \`make-docs setup system\` to resume the recorded ${label(plan.harness)} machine change. Setup settles that change first. With the same method for this tool, it finishes a written change. With another method, or with \`none\`, it takes a written change out again. It changes no entry that is not the reviewed one.`;
  }
  if (plan.closedWithoutChange?.()) {
    return `Setup did not change the file, and no unfinished change is recorded. Correct the reported ${label(plan.harness)} prerequisite, then run \`make-docs setup system\` to review a new machine plan.`;
  }
  return `Correct the reported ${label(plan.harness)} prerequisite, then run \`make-docs setup system\` to review a new machine plan.`;
}

async function selectMethods(
  options: RunSystemSetupOptions,
  root: string,
  storeRoot: string,
  executableAttempt: ExecutableVerificationAttempt,
): Promise<Record<Harness, HarnessMethodSelection>> {
  const chosen: Record<Harness, HarnessMethodSelection> = { codex: "none", "claude-code": "none", "github-copilot": "none" };
  const existing = loadGlobalConfig(storeRoot).config.settings.harnesses;
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    const saved = existing[adapter.harnessId];
    const savedMethod = saved?.selected && adapter.methods.some(method => method.id === saved.maximumMethod)
      ? saved.maximumMethod as HarnessMethodSelection
      : "none";
    chosen[adapter.harnessId] = savedMethod;
    if (!options.harnesses[adapter.harnessId]) continue;
    const supplied = options.methods?.[adapter.harnessId];
    if (supplied) { chosen[adapter.harnessId] = supplied; continue; }
    if (!options.promptForMethods || options.yes || options.dryRun) {
      throw new Error(
        `${adapter.displayName} is included but has no explicit method. Pass the matching method flag, including \`none\` to disable it.`,
      );
    }
    const answer = await select<HarnessMethodSelection>({ message: `${adapter.displayName} connection method`, options: [
      { value: "none", label: "None", hint: "No native file changes. Resource reads still need no Store access." },
      ...adapter.methods.map(method => { const support = resolveHarnessMethodSupport(adapter, method.id); const available = support.selectable && executableAttempt.executable !== undefined; const prerequisite = executableAttempt.error ? formatExecutableVerificationFailure(executableAttempt.error) : null; return { value: method.id, label: `${method.id} (${available ? "available" : "unavailable"})`, hint: `${path.resolve(root, method.nativeFile("machine"))}. ${prerequisite ?? `${support.reason} Next: ${support.nextAction}`}` }; }),
    ], initialValue: savedMethod });
    stopOnCancel(answer);
    if (isCancel(answer) || typeof answer !== "string") continue;
    const method = answer as HarnessMethodSelection;
    if (method === "none") { chosen[adapter.harnessId] = "none"; continue; }
    chosen[adapter.harnessId] = method;
  }
  return chosen;
}

/** Review one rule file without selecting or persisting any other setup choices. */
export function planCodexRuleUpdate(root: string, targetRoot: string, storeRoot: string, executable: VerifiedExecutableIdentity,
  review: (plan: import("./harness-access/contract").HarnessAccessPlan) => void): SystemHarnessPlan | null {
  const intent = loadGlobalConfig(storeRoot).config.settings.harnesses.codex;
  if (!intent?.selected || intent.maximumMethod !== "command-rules") return null;
  return buildAdapterPlans(
    { dryRun: true, yes: false, harnesses: { codex: true, "claude-code": false, "github-copilot": false } },
    { codex: "command-rules", "claude-code": "none", "github-copilot": "none" },
    root, targetRoot, storeRoot, { executable }, review,
  )[0]!;
}

function buildAdapterPlans(options: RunSystemSetupOptions, selections: Record<Harness, HarnessMethodSelection>, root: string, targetRoot: string, storeRoot: string, executableAttempt: ExecutableVerificationAttempt, review?: (plan: import("./harness-access/contract").HarnessAccessPlan) => void): SystemHarnessPlan[] {
  const rules = listBoundedHarnessCommandRules(SYSTEM_COMMAND_RULE_AUTHORITY);
  const plans: SystemHarnessPlan[] = [];
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    const method = selections[adapter.harnessId];
    if (!options.harnesses[adapter.harnessId] || method === "none") continue;
    const support = resolveHarnessMethodSupport(adapter, method);
    const definition = adapter.methods.find(item => item.id === method)!;
    const nativeFile = path.resolve(root, definition.nativeFile("machine"));
    const reviewFacts = methodReviewFacts(definition, rules);
    if (adapter.harnessId === "github-copilot") {
      const blocker = copilotConfigBlocker(root, targetRoot);
      if (blocker) { plans.push(blockedPlan(adapter.harnessId, method, blocker, nativeFile, reviewFacts)); continue; }
    }
    const codexReceipt = adapter.harnessId === 'codex' && method === 'mcp' && existsSync(getStoreDatabasePath(storeRoot))
      ? inspectCurrentCodexReceipt(targetRoot, storeRoot) : null;
    const currentReceipt: HarnessAccessReceipt | null = codexReceipt ? codexReceipt.receipt : existsSync(getStoreDatabasePath(storeRoot))
      ? readCurrentHarnessIntegrationReceipt(targetRoot, storeRoot, "machine", adapter.harnessId, method)
      : null;
    if (!support.selectable) { plans.push(blockedPlan(adapter.harnessId, method, `${support.reason} Next: ${support.nextAction}`, nativeFile, reviewFacts)); continue; }
    if (!executableAttempt.executable) {
      plans.push(blockedPlan(adapter.harnessId, method, formatExecutableVerificationFailure(executableAttempt.error), nativeFile, reviewFacts));
      continue;
    }
    const executable = executableAttempt.executable;
    const pendingManual = loadGlobalConfig(storeRoot).config.settings.harnesses[adapter.harnessId]?.manualMcpPending;
    if (method === "mcp" && pendingManual && typeof pendingManual === "object" && !Array.isArray(pendingManual)) {
      const pending = pendingManual as Record<string, unknown>;
      let connection: { id: string; key: string } | null = null;
      try { connection = readNativeMcpConnection(adapter, root); } catch { /* Keep the native blocker. */ }
      if (connection &&
          pending.id === connection.id && pending.keySha256 === hashMcpConnectionKey(connection.key) &&
          verifyManualMcpEntry(adapter, root, executable, connection)) {
        plans.push({ harness: adapter.harnessId, method, status: "current", keyDecision: "keep", keyReason: "valid", fieldChanges: [], ...reviewFacts,
          machineFiles: [nativeFile], changed: false,
          detail: "The client-owned manual MCP entry matches the reviewed command and connection key.",
          async apply() {}, async verify() { return true; } });
        continue;
      }
    }
    const commandRules = definition.requiresCommandRules ? rules : undefined;
    const planInput = { method, scope: "machine" as const, root, executable,
      ...(commandRules ? { commandRules, commandRuleAuthority: SYSTEM_COMMAND_RULE_AUTHORITY } : {}),
      ...(currentReceipt ? { receipt: currentReceipt } : {}),
    };
    let existingMcpConnection: { id: string; key: string } | null = null;
    if (method === "mcp") {
      try { existingMcpConnection = readNativeMcpConnection(adapter, root); }
      catch { /* The adapter reports the native blocker. */ }
    }
    const harnesses = loadGlobalConfig(storeRoot).config.settings.harnesses;
    const valid = existingMcpConnection && matchMcpConnection(harnesses, adapter.harnessId, existingMcpConnection.id, existingMcpConnection.key);
    const missing = method === "mcp" && nativeMcpEntryMissing(adapter, root);
    const record = Object.values(harnesses).find(intent => intent.mcpConnection?.id === existingMcpConnection?.id)?.mcpConnection;
    const rotateRequested = options.rotateMcp === true || options.rotateMcpEntries?.includes(adapter.harnessId) === true;
    let keyReason = valid ? (rotateRequested ? "rotate-requested" : "valid")
      : missing ? "first-install" : !currentReceipt ? "untrusted"
      : !existingMcpConnection || !/^[0-9a-f-]{36}$/.test(existingMcpConnection.id) || !/^[A-Za-z0-9_-]{43}$/.test(existingMcpConnection.key) ? "unreadable" : record?.owner !== undefined && record.owner !== adapter.harnessId ? "other-harness"
      : record && !record.active ? "inactive" : "not-in-this-store";
    let keyDecision: "none" | "keep" | "mint" | "rotate" = method !== "mcp" ? "none" : valid ? (rotateRequested ? "rotate" : "keep")
      : missing ? "mint" : currentReceipt || (rotateRequested && options.replaceMcpEntry?.includes(adapter.harnessId)) ? "rotate" : "none";
    const plannedConnection = method === "mcp" && (keyDecision === "mint" || keyDecision === "rotate") ? createMcpConnection(adapter.harnessId) : undefined;
    const adapterPlan = adapter.plan({ ...planInput, receiptUnreadable: codexReceipt?.unreadable, legacyReceiptUnreadable: codexReceipt?.legacyUnreadable, mcpKeyValid: !!valid, mcpKeyReason: keyReason, ...(harnesses[adapter.harnessId]?.mcpConnection ? { mcpRecord: harnesses[adapter.harnessId]!.mcpConnection! } : {}), replaceMcpEntry: options.replaceMcpEntry?.includes(adapter.harnessId) && (!!valid || rotateRequested), ...(plannedConnection ? { mcpConnection: plannedConnection } : {}) });
    review?.(adapterPlan);
    let receipt: HarnessAccessReceipt | undefined;
    let pending: PendingHarnessSystemOperation | undefined;
    let closedWithoutChange = false;
    const manualMcpEligible = method === "mcp" && missing && adapterPlan.entryState !== "unsupported" && adapterPlan.entryState !== "malformed" && !nativeFileWritable(nativeFile) &&
      options.projectHarnessIntegrations !== undefined && options.persistIntent !== false;
    const manualMcpOffer = manualMcpEligible && options.manualMcpOutput === true
      ? (() => {
          const connection = plannedConnection!;
          return { connection, ...renderManualMcpEntry(adapter, root, executable, connection) };
        })()
      : undefined;
    const changed = adapterPlan.changes.some(change => change.action !== "none");
    const blocked = manualMcpEligible || adapterPlan.state === "blocked" || (adapterPlan.state === "drifted" && !changed) || (method === "mcp" && keyDecision === "none");
    if (blocked && method === "mcp" && !valid && !manualMcpEligible) {
      keyDecision = "none";
      const blockReason = adapterPlan.entryState === "owned-user-changed" ? "launch-changed" : adapterPlan.entryState === "malformed" ? "malformed" : nativeMcpEntryBlockReason(adapter, root, currentReceipt);
      if (blockReason) keyReason = blockReason;
      if (adapterPlan.entryState === "untrusted") keyReason = "untrusted";
    }
    const status: SystemHarnessState = blocked ? "blocked" : keyDecision === "rotate" ? "pending"
      : keyDecision === "keep" && changed ? "update" : adapterPlan.state === "missing" ? "incomplete" : adapterPlan.state;
    const reasonText: Record<string, string> = { "not-in-this-store": "it is not known to this Store", "other-harness": "it belongs to another tool's entry", inactive: "it was turned off", unreadable: "it is missing or not readable" };
    let detail = manualMcpEligible ? `Setup cannot write ${nativeFile}. The Make Docs entry is missing. Run setup in a terminal to review a one-time manual entry.` : blocked ? adapterPlan.nextAction : keyDecision === "rotate"
      ? keyReason === "rotate-requested"
        ? `You asked for a new key. Setup writes a new key to ${nativeFile}. The old key stops working after the new entry is verified. Restart ${adapter.displayName}.`
        : `The current key in ${nativeFile} does not work with this Make Docs Store (${reasonText[keyReason]}). Setup writes a new key. Restart ${adapter.displayName}.`
      : keyDecision === "keep" && changed && (adapterPlan.codexOwnership?.fieldIntegrity.command === 'missing' || adapterPlan.codexOwnership?.fieldIntegrity.args === 'missing')
        ? `The Make Docs entry in ${nativeFile} is missing a launch setting. Setup restores command or args. The key stays the same. Restart ${adapter.displayName}.`
      : keyDecision === "keep" && changed
        ? keptKeyEntryChangeDetail({
            replaceRequested: options.replaceMcpEntry?.includes(adapter.harnessId) === true,
            commandChanged: mcpFieldChanges(adapterPlan.changes).some(change => change.field === "command"),
            nativeFile, displayName: adapter.displayName,
          })
        : adapterPlan.nextAction;
    if (!blocked && keyDecision === 'rotate' && (adapterPlan.codexOwnership?.fieldIntegrity.command === 'missing' || adapterPlan.codexOwnership?.fieldIntegrity.args === 'missing')) detail += `\nSetup also restores the missing command or args in ${nativeFile}.`;
    const refreshReceipt = adapterPlan.entryState === 'current' && (adapterPlan.codexOwnership?.receiptState !== 'semantic-receipt' || currentReceipt?.entries[0]?.entryFingerprint !== adapterPlan.changes[0]?.afterEntryFingerprint);
    plans.push({ harness: adapter.harnessId, method, status, entryFile: nativeFile, entryState: adapterPlan.entryState, entryLine: adapterPlan.entryLine, codexOwnership: adapterPlan.codexOwnership, refreshReceipt, ...reviewFacts, machineFiles: adapterPlan.changes.map(change => change.path), changed: !blocked && changed, detail,
      ...(method === "mcp" ? { keyDecision, keyReason, fieldChanges: blocked ? [] : mcpFieldChanges(adapterPlan.changes) } : {}),
      ...(manualMcpEligible ? { manualMcpEligible } : {}),
      ...(manualMcpOffer ? { manualMcpOffer } : {}),
      async apply() {
        pending = prepareHarnessSystemOperation({ targetRoot, storeRoot, adapterId: adapter.id, harnessId: adapter.harnessId, plan: adapterPlan, appliedVersion: options.appliedVersion ?? executable.packageVersion, verifiedAt: new Date().toISOString() });
        try {
          receipt = adapter.apply({ plan: adapterPlan, approved: true, operationId: pending.operationId, appliedVersion: pending.appliedVersion, verifiedAt: pending.verifiedAt }).receipt;
          await options.afterNativeApplyForTests?.();
        } catch (error) {
          // W35 R0 P7 (register entry R-051): a failed apply ends its pending record when the native file did not
          // change. So it never locks a later run, and no later run writes a change that this run did not write.
          // When the Store does not take the end of the record, the record stays, and the next run settles it first.
          if (classifyPendingNativeConnectionChange(adapter, adapterPlan) === "none") {
            try {
              failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: error instanceof Error ? error.message : String(error), changeOutcome: "none" });
              pending = undefined;
              closedWithoutChange = true;
            } catch { /* The record stays pending. */ }
          }
          throw error;
        }
      },
      async verify() { const exactReceipt = receipt ?? currentReceipt; const verification = adapter.verify({ method, scope: "machine", root, executable, ...(commandRules ? { commandRules, commandRuleAuthority: SYSTEM_COMMAND_RULE_AUTHORITY } : {}), ...(exactReceipt ? { receipt: exactReceipt } : {}) }); if (verification.state !== "current" || !exactReceipt) return false; if (receipt) { recordHarnessIntegrationReceipt(targetRoot, storeRoot, receipt); await options.afterReceiptWriteForTests?.(); } if (pending) completeHarnessSystemOperation(targetRoot, storeRoot, pending, exactReceipt); return true; },
      pendingOperation() { return pending !== undefined; },
      closedWithoutChange() { return closedWithoutChange; },
    });
  }
  return plans;
}

/** The CLI user entry is the only file this adapter may own. */
function copilotConfigBlocker(machineRoot: string, targetRoot: string): string | null {
  const expectedHome = path.resolve(machineRoot, ".copilot");
  if (process.env.COPILOT_HOME && !platform.samePath(path.resolve(process.env.COPILOT_HOME), expectedHome)) {
    return "COPILOT_HOME points to a different directory. Use the generic MCP setup path for this custom Copilot home, or use the default CLI home and review a new plan.";
  }
  for (const relative of [".mcp.json", ".github/mcp.json"]) {
    const file = path.join(targetRoot, relative);
    if (!existsSync(file)) continue;
    try {
      if (!lstatSync(file).isFile()) return `The project MCP file ${relative} is not a regular file. Review it before Copilot setup.`;
      const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return `The project MCP file ${relative} is not a JSON object. Review it before Copilot setup.`;
      const servers = (parsed as Record<string, unknown>).mcpServers;
      if (servers !== undefined && (!servers || typeof servers !== "object" || Array.isArray(servers))) return `The project MCP file ${relative} has an invalid mcpServers value. Review it before Copilot setup.`;
      if (servers && Object.hasOwn(servers, "make-docs")) return `The project MCP file ${relative} has a make-docs entry that can shadow the CLI user entry. Review the project entry before Copilot setup.`;
    } catch {
      return `The project MCP file ${relative} cannot be read as JSON. Review it before Copilot setup.`;
    }
  }
  return null;
}

async function resumePendingSystemSetup(
  options: RunSystemSetupOptions,
  machineRoot: string,
  targetRoot: string,
  storeRoot: string,
): Promise<SystemSetupResult | null> {
  const pending = readPendingHarnessSystemOperation(targetRoot, storeRoot);
  if (!pending) return null;
  const selections: Record<Harness, HarnessMethodSelection> = { codex: "none", "claude-code": "none", "github-copilot": "none" };
  // W35 R0 P6: an unfinished hook change never becomes a resume that installs a hook. This run settles it by the
  // rule of `settlePendingHookOperation`, says so in one line, and then goes on as a run with no pending change.
  if (isHarnessHookMethod(pending.connectionMethod)) {
    const settled = settlePendingHookOperation(options, pending, machineRoot, targetRoot, storeRoot);
    if (settled.blocked) {
      const nextAction = `Follow the next step of the reported line, or correct the reported Store state. ${projectFolderNextAction("make-docs setup system", "again.", targetRoot)}`;
      return makeResult("recovery", selections, [], [{ harness: pending.harnessId, reason: settled.line, nextAction }], nextAction);
    }
    const key = hookNoticeKey(storeRoot, targetRoot);
    settledHookNotices.set(key, [...(settledHookNotices.get(key) ?? []), settled.line]);
    if (!options.dryRun) noteSetupChange("computer", settled.line);
    if (options.dryRun) dryRunPendingHooks.set(key, { harness: pending.harnessId, line: settled.line });
    // A dry run changed nothing, so the pending change is still there. No second pending change can exist.
    return options.dryRun ? null : resumePendingSystemSetup(options, machineRoot, targetRoot, storeRoot);
  }
  // W35 R0 P7 (register entry R-051): an unfinished change of a connection method follows the same rule. A later
  // run finishes a written change only with the same explicit method, and takes it out otherwise.
  const settled = settlePendingConnectionOperation(options, pending, machineRoot, targetRoot, storeRoot);
  if (settled.result) return settled.result;
  const key = hookNoticeKey(storeRoot, targetRoot);
  settledHookNotices.set(key, [...(settledHookNotices.get(key) ?? []), settled.line]);
  if (!options.dryRun) noteSetupChange("computer", settled.line);
  return resumePendingSystemSetup(options, machineRoot, targetRoot, storeRoot);
}

/**
 * W35 R0 P7 (register entry R-051): the rule for a change of a connection method that an earlier run started and
 * did not finish. It is the rule of `settlePendingHookOperation`, for a connection method.
 *
 * 1. The change is not in the file: the pending record ends as failed with no change, and this run writes nothing
 *    from that record. For the method `mcp` the run then ends with `recovery` one time, because the reviewed key
 *    is lost and a new key needs a new review. For each other method the run goes on with its own inputs.
 * 2. The entry is in the file, and this run has the same explicit method for the same agent tool: setup finishes
 *    the change. It checks the entry, saves the receipt, and completes the record.
 * 3. The entry is in the file, and this run has another method, the method `none`, or no method for that tool:
 *    setup takes the entry out again, back to the entry from before the change, and the record ends as failed with
 *    no change. A recovery never installs a method that the current run did not select.
 * 4. Setup cannot tell, or cannot take the entry out: the record ends as failed with an unknown change, setup
 *    changes no file, and the line names the file and the next step.
 *
 * `result` ends the run. With no `result`, the run goes on as a run with no pending change, and `line` is its
 * notice. A dry run changes nothing and ends with `recovery`, as before, and says what a real run does.
 */
/**
 * W35 R0 P7: why a run cannot settle a pending record, or null. A run with another home folder, or a build with
 * another adapter, cannot read the native file of the record. Such a run keeps the record and changes no file, so
 * that a later run with the right home folder still settles the change and says so.
 */
function pendingMismatch(adapter: HarnessAdapter, pending: PendingHarnessSystemOperation, machineRoot: string): string | null {
  if (!platform.samePath(pending.plan.root, machineRoot)) {
    return `That run used the home folder ${pending.plan.root}, and this run uses ${machineRoot}. So this run cannot read the file of that change.`;
  }
  if (adapter.id !== pending.adapterId) {
    return `That run used the adapter ${pending.adapterId}, and this version of Make Docs has the adapter ${adapter.id}. So this run cannot check the file of that change.`;
  }
  return null;
}

function mismatchNext(pending: PendingHarnessSystemOperation, machineRoot: string): string {
  return platform.samePath(pending.plan.root, machineRoot) ? "with the version of Make Docs that started the change" : `with the home folder ${pending.plan.root}`;
}

function settlePendingConnectionOperation(options: RunSystemSetupOptions, pending: PendingHarnessSystemOperation, machineRoot: string, targetRoot: string, storeRoot: string): { line: string; result: SystemSetupResult | null } {
  const selections: Record<Harness, HarnessMethodSelection> = { codex: "none", "claude-code": "none", "github-copilot": "none" };
  const tool = label(pending.harnessId);
  const method = pending.connectionMethod;
  const file = path.resolve(pending.plan.root, pending.plan.changes[0]?.path ?? "");
  const asked = options.harnesses[pending.harnessId] === true && options.methods?.[pending.harnessId] === method;
  // The folder path is text after the command, never inside it (`projectFolderNextAction`).
  const rerun = (purpose: string): string => projectFolderNextAction("make-docs setup system", purpose, targetRoot);
  let adapter: HarnessAdapter | null = null;
  let state: "none" | "applied" | "absent" | "unknown" = "unknown";
  // Why this run cannot read the file of the record, or null. Then the record stays, and no file is read or changed.
  let mismatch: string | null = null;
  try {
    adapter = requireFirstPartyHarnessAdapter(pending.harnessId);
    mismatch = pendingMismatch(adapter, pending, machineRoot);
    if (mismatch === null && adapter.methods.some(item => item.id === method)) state = classifyPendingNativeConnectionChange(adapter, pending.plan);
  } catch { /* The state stays unknown. */ }
  const start = `${tool} ${method}: an earlier run started this machine change and did not finish it.`;
  const where = platform.samePath(pending.targetRoot, targetRoot) ? "" : ` That run was in ${pending.targetRoot}.`;
  const handLine = `Next: review the Make Docs entry in ${file}. No receipt covers it. Take it out by hand. ${rerun("with the method that you want.")}`;
  const recovery = (reason: string, nextAction: string): { line: string; result: SystemSetupResult } => ({
    line: reason,
    result: makeResult("recovery", { ...selections, ...(state === "applied" ? { [pending.harnessId]: method } : {}) }, [], [{ harness: pending.harnessId, reason, nextAction }], nextAction),
  });
  if (mismatch !== null) {
    return recovery(`${start}${where} ${mismatch} Setup kept that record, read no file, and changed no file.`, rerun(`again ${mismatchNext(pending, machineRoot)}. That run settles the unfinished change.`));
  }
  if (options.dryRun) {
    const real = state === "none" ? "closes the record and writes nothing from it, because the entry of that change is not in the file"
      : state === "absent" ? `closes the record and changes no file, because ${file} holds no Make Docs entry now`
      : state === "applied" ? (asked ? `finishes the change in ${file}, because the run has the same method for this tool` : `takes the entry of that change out of ${file} again, because no completed run confirmed it and the run does not select the same method for this tool`)
        : `closes the record and changes no file, because the entry in ${file} is not the reviewed one`;
    return recovery(`${start}${where} Machine setup ${pending.operationId} is pending. This dry run changes nothing. A run that is not a dry run settles it first: it ${real}.`, rerun(`again, with no dry run, to settle machine setup ${pending.operationId}.`));
  }
  try {
    if (state === "none") {
      if (method === "mcp") {
        failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: "The reviewed key was lost before the host file changed.", changeOutcome: "none" });
        return recovery("The prior MCP setup stopped before the host file changed.", "Run `make-docs setup system` again to review a new MCP key.");
      }
      failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: "The entry of the change is not in the file.", changeOutcome: "none" });
      return { result: null, line: `${start}${where} The entry of that change is not in ${file}. Setup closed that record and wrote nothing from it. This run uses only its own inputs.` };
    }
    if (state === "applied" && adapter) {
      if (asked) {
        let finished = false;
        try {
          finishPendingConnectionOperation(adapter, pending, machineRoot, targetRoot, storeRoot);
          finished = true;
        } catch { /* The exact record cannot be made. The entry goes out, and this run plans it new. */ }
        if (finished) {
          // The record is complete. The saved selection follows it, as before this rule.
          try {
            if (options.persistIntent !== false) persistRecoveredHarnessIntent(storeRoot, pending, machineRoot);
          } catch (error) {
            return recovery(error instanceof Error ? error.message : String(error), rerun("again to review the current machine state."));
          }
          return { line: "", result: makeResult("configured", { ...selections, [pending.harnessId]: method }, [pending.harnessId], [], null) };
        }
      }
      // The file changes only when the Store takes the end of the record: the undo runs inside the write of the
      // Store, before its commit. When the Store is held, nothing changes, and the next run settles the change.
      const exactAdapter = adapter;
      let undoError: unknown = null;
      let undone: "restored" | "removed" = "restored";
      try {
        failHarnessSystemOperation(targetRoot, storeRoot, pending, {
          reason: asked ? "The entry was written with no complete record. Setup took it out again and plans it new." : "The entry was written, no completed run confirmed it, and the next run did not select the same method. Setup took it out again.",
          changeOutcome: "none",
        }, () => {
          try { undone = undoPendingNativeConnectionChange(exactAdapter, pending.plan); } catch (error) { undoError = error ?? new Error("The undo failed."); throw error; }
        });
      } catch (error) {
        if (undoError === null) throw error;
        const reason = undoError instanceof Error ? undoError.message : String(undoError);
        failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: `The entry was written, and setup could not take it out: ${reason}`, changeOutcome: "unknown" });
        // The undo makes its new file text in memory and checks it before any write. Only a fault after that
        // check, at the write itself, can leave a changed file, so the line does not say that no file changed.
        return { result: null, line: `${start}${where} The entry of that change is in ${file}, and setup could not take it out: ${reason} Setup closed that record. The entry of that change can still be in the file. ${handLine}` };
      }
      if ((undone as "restored" | "removed") === "removed") {
        // The change replaced an older entry, and the record cannot make that entry again: an `mcp` record holds
        // no connection key. So the Make Docs entry is out of the file, and the line says so with the next command.
        const flag = `--${pending.harnessId}-method`;
        return { result: null, line: `${start}${where} That change replaced an older Make Docs entry in ${file}, and no completed run confirmed the new entry. Setup could not put the older entry back, because its record holds no connection key. So setup took the Make Docs entry out of ${file}. Each other entry of the file stayed. ${tool} has no Make Docs \`${method}\` entry now. Next: to connect ${tool} again, run \`make-docs setup system ${flag} ${method}\`.` };
      }
      const what = pending.plan.changes[0]?.beforeEntryValue === null
        ? `Setup took the Make Docs entry of that change out of ${file} again`
        : `Setup put the older Make Docs entry back in ${file}, in place of the entry of that change`;
      return { result: null, line: asked
        ? `${start}${where} The entry was in ${file} with no complete record. ${what}, and this run plans the method new.`
        : `${start}${where} No completed run confirmed that entry, and this run does not select the method \`${method}\` for this tool. ${what}. Each other entry of the file stayed.` };
    }
    if (state === "absent") {
      // The person took the entry or the file away after the write. Nothing is there to review or to take out.
      const gone = !existsSync(file);
      failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: gone ? "The native file is not there now." : "The native file holds no Make Docs entry now.", changeOutcome: "unknown" });
      return { result: null, line: `${start}${where} ${gone ? `The file ${file} is not there now` : `No Make Docs entry is in ${file} now`}: neither the entry of that change nor the older entry that it replaced. Setup closed that record and changed no file. ${tool} has no Make Docs \`${method}\` entry. Next: to connect ${tool} again, run \`make-docs setup system --${pending.harnessId}-method ${method}\`.` };
    }
    failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: "The entry in the file is not the entry of the reviewed change.", changeOutcome: "unknown" });
    return { result: null, line: `${start}${where} The entry in ${file} is not the reviewed one, so setup closed that record and changed no file. ${handLine}` };
  } catch (error) {
    const reason = `${start}${where} Setup could not close its record, and it changed no file: ${error instanceof Error ? error.message : String(error)}`;
    return recovery(reason, `Correct the reported Store state. ${rerun("again.")}`);
  }
}

/** Finish a change of a connection method whose entry is in the file: check the entry, save its receipt, and complete the record. It throws when it cannot. */
function finishPendingConnectionOperation(adapter: HarnessAdapter, pending: PendingHarnessSystemOperation, machineRoot: string, targetRoot: string, storeRoot: string): void {
  const executable = verifyMakeDocsExecutable({ executablePath: pending.plan.executable.path, expectedSha256: pending.plan.executable.sha256 });
  if (JSON.stringify(executable) !== JSON.stringify(pending.plan.executable)) throw new Error("The pending executable identity does not match this installed Make Docs binary.");
  const definition = adapter.methods.find(item => item.id === pending.connectionMethod);
  if (!definition) throw new Error(`The pending ${pending.connectionMethod} method is not implemented by this adapter.`);
  const commandRules = definition.requiresCommandRules ? listBoundedHarnessCommandRules(SYSTEM_COMMAND_RULE_AUTHORITY) : undefined;
  const appliedReceipt = pending.connectionMethod === "mcp"
    ? receiptFromPendingMcpPlan(pending)
    : adapter.apply({ plan: pending.plan, approved: true, operationId: pending.operationId, appliedVersion: pending.appliedVersion, verifiedAt: pending.verifiedAt }).receipt;
  const verification = adapter.verify({
    method: pending.connectionMethod,
    scope: "machine",
    root: machineRoot,
    executable,
    ...(commandRules ? { commandRules, commandRuleAuthority: SYSTEM_COMMAND_RULE_AUTHORITY } : {}),
    receipt: appliedReceipt,
  });
  if (verification.state !== "current") throw new Error(`Pending machine setup did not verify: ${verification.reason ?? verification.state}`);
  recordHarnessIntegrationReceipt(targetRoot, storeRoot, appliedReceipt);
  completeHarnessSystemOperation(targetRoot, storeRoot, pending, appliedReceipt);
}

function persistRecoveredHarnessIntent(
  storeRoot: string,
  pending: PendingHarnessSystemOperation,
  machineRoot: string,
): void {
  const current = loadGlobalConfig(storeRoot).config;
  const previous = current.settings.harnesses[pending.harnessId];
  const connection = pending.connectionMethod === "mcp"
    ? readNativeMcpConnection(requireFirstPartyHarnessAdapter(pending.harnessId), machineRoot)
    : null;
  if (pending.connectionMethod === "mcp" && !connection) {
    throw new Error("The recovered MCP host entry has no connection key.");
  }
  current.settings.harnesses[pending.harnessId] = {
    ...(previous ?? {}),
    selected: true,
    maximumMethod: pending.connectionMethod,
    accessCeiling: selectedHarnessAccessCeiling(previous, pending.connectionMethod as HarnessMethodSelection),
    ...(connection ? { mcpConnection: {
      id: connection.id,
      keySha256: hashMcpConnectionKey(connection.key),
      active: true,
      method: "mcp" as const,
      owner: pending.harnessId,
    } } : previous?.mcpConnection ? { mcpConnection: { ...previous.mcpConnection, active: false } } : {}),
  };
  writeGlobalConfig(storeRoot, current);
}

function receiptFromPendingMcpPlan(pending: PendingHarnessSystemOperation): HarnessAccessReceipt {
  return {
    schemaVersion: 2,
    operationId: pending.operationId,
    adapterId: pending.adapterId,
    adapterVersion: pending.plan.adapterVersion,
    harnessId: pending.harnessId,
    connectionMethod: "mcp",
    scope: "machine",
    appliedVersion: pending.appliedVersion,
    verifiedAt: pending.verifiedAt,
    entries: pending.plan.changes.map(change => {
      if (!change.afterEntryFingerprint || !change.afterFileFingerprint || change.afterEntryValue === null) {
        throw new Error("The pending MCP change has no verified target.");
      }
      return {
        path: change.path,
        entryId: change.entryId,
        ownership: "make-docs" as const,
        beforeEntryFingerprint: change.beforeEntryFingerprint,
        beforeFileFingerprint: change.beforeFileFingerprint,
        beforeValue: change.beforeEntryValue,
        entryFingerprint: change.afterEntryFingerprint,
        fileFingerprint: change.afterFileFingerprint,
        value: change.afterEntryValue,
      };
    }),
    result: "verified",
    verificationResult: "passed",
    driftState: "current",
    recoveryStatus: "complete",
  };
}

function buildIntentProjection(
  storeRoot: string,
  selections: Record<Harness, HarnessMethodSelection>,
  included: HarnessSelections,
  enabled: boolean,
): SystemIntentProjection {
  const loaded = loadGlobalConfig(storeRoot);
  const changes: SystemIntentChange[] = [];
  if (!enabled) return { config: loaded.config, changes };
  for (const harness of Object.keys(selections) as Harness[]) {
    if (!included[harness]) continue;
    const method = selections[harness];
    const previous = loaded.config.settings.harnesses[harness];
    const intent = {
      selected: method !== "none",
      maximumMethod: method === "none" ? null : method,
      accessCeiling: selectedHarnessAccessCeiling(previous, method),
    };
    resolveEffectiveHarnessIntegration(undefined, intent, harness);
    const next = { ...(previous ?? {}), ...intent };
    if (JSON.stringify(previous ?? null) !== JSON.stringify(next)) {
      changes.push({
        harness,
        before: previous?.selected && previous.maximumMethod
          ? previous.maximumMethod as HarnessMethodSelection
          : "none",
        after: method,
      });
    }
    loaded.config.settings.harnesses[harness] = next;
  }
  return { config: loaded.config, changes };
}

function renderIntentChanges(storeRoot: string, changes: readonly SystemIntentChange[]): string {
  const configPath = path.join(storeRoot, "config.json");
  if (changes.length === 0) {
    return `Global intent file: ${configPath}\n- Effect: no global harness intent change.`;
  }
  return [
    `Global intent file: ${configPath}`,
    ...changes.map(change => `- ${label(change.harness)} intent: ${change.before} -> ${change.after}`),
    "- Effect: saves the reviewed machine access ceiling only after its native harness state verifies.",
  ].join("\n");
}

function validateProjectHarnessIntegrations(records: readonly ProjectHarnessIntegrationRecord[] | undefined, selections: Record<Harness, HarnessMethodSelection>, included: HarnessSelections): void {
  for (const harness of Object.keys(selections) as Harness[]) {
    if (!included[harness]) continue;
    const method = selections[harness];
    resolveEffectiveHarnessIntegration(
      records?.find(record => record.harness === harness),
      {
        selected: method !== "none",
        maximumMethod: method === "none" ? null : method,
        accessCeiling: deriveHarnessAccessCeiling(method),
      },
      harness,
    );
  }
}
function methodReviewFacts(
  method: HarnessMethodDefinition,
  rules: readonly HarnessCommandRule[],
): Pick<SystemHarnessPlan, "operations" | "operationEffects" | "allowedStoreOperations" | "ownedEntries"> {
  const ruleOperations = new Set(rules.flatMap(rule => [...rule.operationIds]));
  const admitted = listOperationAccessFacts().filter(fact =>
    method.allowedStoreOperations === "active-operation-registry"
      ? fact.mcpReady
      : fact.status === "active" && ruleOperations.has(fact.operation),
  );
  return {
    operations: admitted.map(fact => fact.operation),
    operationEffects: admitted.map(fact => ({ operation: fact.operation, ...fact.access })),
    allowedStoreOperations: method.allowedStoreOperations,
    ownedEntries: [...method.ownedEntries],
  };
}

export function deriveHarnessAccessCeiling(method: HarnessMethodSelection): { store: "none" | "read" | "write"; project: "none" | "read" | "write"; hostConfig: "none" } {
  if (method === "none") return { store: "none", project: "none", hostConfig: "none" };
  const facts = listOperationAccessFacts().filter(fact => fact.status === "active" && (method === "mcp" || fact.commandRuleCandidate));
  const maximum = (values: Array<"none" | "read" | "write">): "none" | "read" | "write" =>
    values.includes("write") ? "write" : values.includes("read") ? "read" : "none";
  return {
    store: maximum(facts.map(fact => fact.access.store)),
    project: maximum(facts.map(fact => fact.access.project)),
    hostConfig: "none",
  };
}

function selectedHarnessAccessCeiling(
  previous: GlobalHarnessIntent | undefined,
  method: HarnessMethodSelection,
): GlobalHarnessIntent["accessCeiling"] {
  if (previous && !(previous.maximumMethod === null &&
      previous.accessCeiling.store === "none" && previous.accessCeiling.project === "none")) {
    return previous.accessCeiling;
  }
  return deriveHarnessAccessCeiling(method);
}

function verifyCurrentExecutable(): VerifiedExecutableIdentity {
  const executablePath = path.resolve(process.argv[1] ?? "");
  return verifyMakeDocsExecutable({ executablePath });
}
function tryVerifyCurrentExecutable(): ExecutableVerificationAttempt {
  try {
    return { executable: verifyCurrentExecutable() };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }
}
function formatExecutableVerificationFailure(error?: Error): string {
  if (error instanceof ExecutableVerificationError) {
    return [
      `${error.code}: ${error.message}`,
      `Launch path: ${error.launchPath}.`,
      `Resolved path: ${error.resolvedPath ?? "unresolved"}.`,
      `Failed rule: ${error.failedRule}.`,
      `Next: ${error.nextAction}`,
    ].join(" ");
  }
  return `package-identity-unproved: ${error?.message ?? "The active packaged Make Docs executable could not be verified."} Next: Run setup from the installed package command and review the exact failure.`;
}
function blockedPlan(harness: Harness, method: string, detail: string, file: string, reviewFacts: Pick<SystemHarnessPlan, "operations" | "operationEffects" | "allowedStoreOperations" | "ownedEntries">): SystemHarnessPlan { return { harness, method, status: "blocked", keyDecision: "none", keyReason: method === "mcp" ? "untrusted" : undefined, fieldChanges: [], ...reviewFacts, machineFiles: [file], changed: false, detail, async apply() {}, async verify() { return false; } }; }
function makeResult(status: SystemSetupStatus, selections: Record<Harness, HarnessMethodSelection>, configured: Harness[], blocked: SystemSetupResult["blocked"], recoveryAction: string | null): SystemSetupResult { const mutationState: SystemSetupResult["mutationState"] = status === "configured" ? "verified" : status === "partial" || status === "recovery" ? "partial" : "none"; return { schemaVersion: 2, status, scope: "machine", selections, configured, skipped: (Object.keys(selections) as Harness[]).filter(h => selections[h] === "none"), blocked, attemptedWork: [...configured.map(harness => `verified ${harness}`), ...blocked.map(item => `checked ${item.harness}`)], mutationState, failedCondition: blocked[0]?.reason ?? null, nextAction: recoveryAction ?? blocked[0]?.nextAction ?? null, recoveryAction, projectMayProceed: blocked.length === 0 }; }
function label(harness: Harness): string { return harness === "claude-code" ? "Claude Code" : harness === "github-copilot" ? "GitHub Copilot CLI" : "Codex"; }

export function renderSystemPlans(plans: SystemHarnessPlan[]): string {
  if (!plans.length) return ["No native harness method is selected.", "Choosing none makes no native file changes.", "Resource reads need no Store access."].join("\n");
  return plans.flatMap(plan => {
    const ceiling = deriveHarnessAccessCeiling(plan.method as HarnessMethodSelection);
    return [
      `${label(plan.harness)} — ${plan.method}`,
      `- State: ${plan.status}`,
      `- Native files: ${plan.machineFiles.join(", ") || "none"}`,
      `- Owned native entries: ${plan.ownedEntries.join(", ") || "none"}`,
      `- Admitted operation IDs: ${plan.operations.join(", ") || "none"}`,
      `- Store effects: ${plan.operationEffects.map(effect => `${effect.operation} (Store ${effect.store})`).join(", ") || "none"}`,
      `- Access ceiling: Store ${ceiling.store}; project ${ceiling.project}; host config ${ceiling.hostConfig}`,
      `- Effect: ${plan.detail}`,
      ...(plan.harness === "github-copilot" ? [
        `- GitHub Copilot CLI: ${plan.status}; this plan checks the CLI user entry.`,
        "- GitHub Copilot app: blocked until a real app session proves which entry it uses. App-installed entries stay user-owned.",
      ] : []),
      "- None effect: no native file changes; Store-backed agent operations stay unavailable; resource reads still need no Store access.",
    ];
  }).join("\n");
}
export function inspectSystemHarnesses(root = platform.userHome()): SetupHarnessState[] { return FIRST_PARTY_HARNESS_ADAPTERS.map(adapter => { const detection = adapter.detect({ scope: "machine", root }); return { harness: adapter.harnessId, state: detection.state, detail: detection.reason ?? (detection.evidence.length ? detection.evidence.join(", ") : "No native entry found"), ...(detection.state === "blocked" ? { nextAction: `Resolve access to the ${adapter.displayName} native files, then run \`make-docs setup system\` again.` } : {}) }; }); }
function renderMethodSupport(root: string, selected: HarnessSelections, executableAttempt: ExecutableVerificationAttempt): string[] { return FIRST_PARTY_HARNESS_ADAPTERS.filter(adapter => selected[adapter.harnessId]).flatMap(adapter => adapter.methods.map(method => { const support = resolveHarnessMethodSupport(adapter, method.id); const state = support.selectable && executableAttempt.executable ? support.state : "blocked"; const detail = support.selectable && executableAttempt.error ? formatExecutableVerificationFailure(executableAttempt.error) : `${support.reason} Next: ${support.nextAction}`; return `${adapter.displayName} ${method.id}: ${state}; ${detail}; native file ${path.resolve(root, method.nativeFile("machine"))}; owned native entries ${method.ownedEntries.join(", ")}.`; })); }

/* ------------------------------------------------------------------------ */
/* W35 R0 P5: the machine preference for git hooks                          */
/* ------------------------------------------------------------------------ */

const NO_GIT_HOOKS_PREFERENCE_CHANGE: GitHooksPreferenceChange = { before: undefined, after: undefined, changed: false };

function withGitHooksPreference(result: SystemSetupResult, preference: GitHooksPreferenceChange | undefined, written: boolean): SystemSetupResult {
  const change = preference ?? NO_GIT_HOOKS_PREFERENCE_CHANGE;
  const value = written ? change.after : change.before;
  return { ...result, gitHooksPreference: { value: value ?? null, changed: written } };
}

/**
 * The answer to the machine preference question (PRD 07 R-SETUP-CLI-17). An explicit input decides. With no input,
 * an interactive run asks. `--yes` alone never changes the preference, and no answer leaves global config as it is.
 */
async function resolveGitHooksPreference(options: RunSystemSetupOptions, storeRoot: string): Promise<GitHooksPreferenceChange> {
  const before = readGitHooksPreference(storeRoot);
  let after = before;
  if (options.gitHooksPreference !== undefined) {
    after = options.gitHooksPreference;
  } else if (options.promptForGitHooksPreference && !options.yes && !options.dryRun &&
      (options.promptForGitHooksPreference === "always" || before === undefined)) {
    const answer = await promptForGitHooksPreference(before);
    if (answer !== undefined) after = answer;
  }
  return { before, after, changed: after !== before };
}

/** The machine preference question. "No" is selected first when global config holds no answer. */
export async function promptForGitHooksPreference(current: boolean | undefined): Promise<boolean | undefined> {
  const answer = await select<"no" | "yes">({
    message: "Install the Make Docs git hooks automatically in each new project on this computer?",
    options: [
      { value: "no", label: "No", hint: "Project setup still offers the git hooks for one project, and an explicit hook input still installs them." },
      { value: "yes", label: "Yes", hint: "Setup of a new project then installs the git hooks, also with `make-docs setup --yes`. This choice changes no project now, and it never installs a hook of an agent tool." },
    ],
    initialValue: current === true ? "yes" : "no",
  });
  stopOnCancel(answer);
  if (isCancel(answer) || typeof answer !== "string") return undefined;
  return answer === "yes";
}

function preferenceWord(value: boolean | undefined): string {
  return value === undefined ? "no answer, which means No" : value ? "Yes" : "No";
}

function renderGitHooksPreference(storeRoot: string, preference: GitHooksPreferenceChange): string {
  const configPath = path.join(storeRoot, "config.json");
  if (!preference.changed) {
    return `Git hooks for new projects: ${preferenceWord(preference.before)}\n- Effect: no change to this preference.`;
  }
  return [
    `Git hooks for new projects: ${preferenceWord(preference.before)} -> ${preferenceWord(preference.after)}`,
    `- Effect: writes one value, settings.gitHooksForNewProjects, in ${configPath}. It changes no other value.`,
    preference.after
      ? "- With Yes, setup of a new project installs the Make Docs git hooks, also with `make-docs setup --yes`. This change installs no hook in any project now. An older project gets the hooks only by `make-docs setup --git-hooks` or by your yes in an interactive setup of that project."
      : "- With No, `make-docs setup --yes` installs no git hook. This change removes no hook that a project already has.",
    "- This preference never installs a hook that belongs to one agent tool.",
  ].join("\n");
}

/* ------------------------------------------------------------------------ */
/* W35 R0 P6: the hook method of an agent tool                              */
/* ------------------------------------------------------------------------ */

/** The hook input of setup for each agent tool that has a hook method. */
export const HARNESS_HOOK_FLAGS: Partial<Record<Harness, string>> = { codex: "--codex-hook", "claude-code": "--claude-code-hook", "github-copilot": "--github-copilot-hook" };

/** W35 R0 P7: true when the hook file at this path is a file that Make Docs owns alone, by its name. */
function isOwnedHookFilePath(file: string): boolean {
  return FIRST_PARTY_HARNESS_ADAPTERS.some(adapter => adapter.hookMethods.some(method => method.ownsFile === true && path.basename(method.nativeFile("machine")) === path.basename(file)));
}

/**
 * W35 R0 P7: why the hook method of one tool cannot be planned in this place, or null. The third agent tool reads
 * its hook files from its own home folder. With a custom home folder of that tool, the file of setup would be in
 * a folder that the tool does not read.
 */
function hookPlaceBlocker(adapter: HarnessAdapter, machineRoot: string): string | null {
  if (adapter.harnessId !== "github-copilot") return null;
  const expectedHome = path.resolve(machineRoot, ".copilot");
  return process.env.COPILOT_HOME && !platform.samePath(path.resolve(process.env.COPILOT_HOME), expectedHome)
    ? `${adapter.displayName} ${HARNESS_HOOK_METHOD} cannot be installed here: COPILOT_HOME points to a different directory, so the agent tool does not read the hook folder that setup would write. Next: use the default home folder of the tool, or use the router rule and the reminder line.`
    : null;
}

function hookDefinition(adapter: HarnessAdapter): HarnessHookMethodDefinition | undefined {
  return adapter.hookMethods.find(method => method.id === HARNESS_HOOK_METHOD);
}

/**
 * Why this computer cannot have the hook method, or null. The hook entry is POSIX shell text, and each real run of
 * the hook contract was on macOS. On Windows no run proves that the agent tool runs the entry with a POSIX shell,
 * so setup refuses installation and repair there (PRD 30 R-ADMIT-1 and R-ADMIT-4).
 * Explicit removal still needs an exact ownership receipt and never starts the hook.
 */
function hookPlatformBlocker(adapter: HarnessAdapter, hostPlatform: NodeJS.Platform): string | null {
  return hostPlatform === "win32"
    ? `${adapter.displayName} ${HARNESS_HOOK_METHOD} has no proof on Windows. The hook entry is POSIX shell text, and no real run shows how the agent tool runs it there. Next: use the router rule and the reminder line on this computer.`
    : null;
}

function supportLine(definition: HarnessHookMethodDefinition): string {
  return `${definition.supportStatus} in the agent tool. Proven with ${definition.provenWith}. No proof on Linux or Windows.${definition.unproven ? ` ${definition.unproven}` : ""}`;
}

/** The entry command of each event. With no planned or recorded entry, `command` is the Make Docs command alone. */
function hookRuns(definition: HarnessHookMethodDefinition, value: import("./harness-access/index.js").NativeEntryValue | null = null): SystemHookPlan["runs"] {
  const commands = readHarnessHookCommands(value);
  return definition.events.map(event => {
    const checkpoint = event.event === "post-tool-use"
      ? "make-docs project checkpoint --post-tool-use (read-only check)"
      : `make-docs project checkpoint --event ${event.event}`;
    return { event: event.event, nativeEvent: event.nativeEvent, command: commands[event.nativeEvent] ?? checkpoint, checkpoint, when: event.when };
  });
}

/**
 * What the result says after an install. Setup checks the bytes that it wrote. For a method with a part that no
 * real run proved, the words say that too, so "verified" never reads as "the agent tool runs it".
 */
function installedHookWords(harness: Harness): string {
  const unproven = hookDefinition(requireFirstPartyHarnessAdapter(harness))?.unproven;
  return unproven
    ? `The hook file is installed, and setup checked the bytes that it wrote. ${unproven}`
    : "The hook entry is installed and verified.";
}

/** The lines that tell a person how to take a Make Docs hook entry out by hand. */
function handRemovalLine(file: string): string {
  if (isOwnedHookFilePath(file)) {
    return `To remove a Make Docs hook file by hand, open ${file}, check that each command in it holds \`${HARNESS_HOOK_RUN_ENV}=\`, and then delete the file.`;
  }
  return `To remove a Make Docs hook entry by hand, open ${file} and delete, in the lists \`hooks.SessionStart\` and \`hooks.Stop\`, each hook group whose command holds \`${HARNESS_HOOK_RUN_ENV}=\`.`;
}

/**
 * Each refusal of a hook method names its reason and the next step. The adapter gives the reason. This adds the
 * next step where the message of the adapter has none.
 */
function withHookAdvice(message: string, file: string, harness: Harness): string {
  if (/\bNext: /.test(message)) return message;
  const flag = HARNESS_HOOK_FLAGS[harness];
  const install = flag ? `\`make-docs setup system ${flag} checkpoint\`` : "setup with the hook input";
  if (/symbolic link/i.test(message)) {
    return `${message} Setup does not write through a link, because the real file is in another place that setup did not review. Next: put a real file at ${file}, or add the entry to the real file by hand. A dry run with a real file in that place shows the exact entry.`;
  }
  if (/no exact Make Docs ownership receipt/.test(message)) {
    return `${message} Setup changes no entry that it cannot prove as its own. Next: ${handRemovalLine(file)} Then ${install} installs the hook with a receipt.`;
  }
  if (/changed after the (last verified )?receipt/.test(message)) {
    return `${message} Setup neither repairs nor removes an entry that changed. Next: ${handRemovalLine(file)} Then ${install} installs the hook again, or leave it out.`;
  }
  if (/malformed|two times in one object|not an object|not an array|not valid UTF-8/.test(message)) {
    return `${message} Next: correct ${file} so that it is strict JSON, with no comment, with each key one time in an object, with an object as its \`hooks\` value, and with a list for each event. Then run setup again.`;
  }
  return message;
}

/* The unfinished hook changes that a run settled, by Store and project, until a result of that run takes them. */
const settledHookNotices = new Map<string, string[]>();
/* The unfinished hook change that a dry run found and did not settle, by Store and project. */
const dryRunPendingHooks = new Map<string, { harness: Harness; line: string }>();
function hookNoticeKey(storeRoot: string, targetRoot: string): string { return `${path.resolve(storeRoot)}\0${path.resolve(targetRoot)}`; }
function takeHookNotices(result: SystemSetupResult, prepared: PreparedSystemSetup): SystemSetupResult {
  settledHookNotices.delete(hookNoticeKey(prepared.storeRoot, prepared.targetRoot));
  dryRunPendingHooks.delete(hookNoticeKey(prepared.storeRoot, prepared.targetRoot));
  return prepared.notices && prepared.notices.length > 0 ? { ...result, notices: [...prepared.notices] } : result;
}

/**
 * W35 R0 P6: the rule for a hook change that an earlier run started and did not finish. Each run of machine setup
 * applies it first, with or without a hook input, so an unfinished hook change never blocks a connection method.
 *
 * 1. The change is not in the file: the pending record ends as failed with no change.
 * 2. The entry is in the file, and this run has the explicit input `checkpoint` for the same agent tool: setup
 *    finishes the change. It checks the entry, saves the receipt, and completes the record.
 * 3. The entry is in the file, and this run has no such input (no hook input, or `none`): setup takes the entry out
 *    again, back to the entry from before the change, and the pending record ends as failed with no change. A
 *    recovery never installs a hook that the current run did not ask for.
 * 4. Setup cannot tell, or cannot take the entry out: the pending record ends as failed with an unknown change,
 *    setup changes no file, and the line names the file and how to remove the entry by hand.
 *
 * A dry run changes nothing and says what a real run does. `blocked` is true only when the Store did not take the
 * end of the record. Windows only closes the record and changes no hook file.
 */
function settlePendingHookOperation(options: RunSystemSetupOptions, pending: PendingHarnessSystemOperation, machineRoot: string, targetRoot: string, storeRoot: string): { line: string; blocked: boolean } {
  const tool = label(pending.harnessId);
  const file = path.resolve(pending.plan.root, pending.plan.changes[0]?.path ?? "");
  const asked = options.hooks?.[pending.harnessId] === "checkpoint";
  let adapter: HarnessAdapter | null = null;
  let state: "none" | "applied" | "unknown" = "unknown";
  let mismatch: string | null = null;
  try {
    adapter = requireFirstPartyHarnessAdapter(pending.harnessId);
    mismatch = pendingMismatch(adapter, pending, machineRoot);
    if (mismatch === null) state = classifyPendingNativeHookChange(adapter, pending.plan);
  } catch { /* The state stays unknown. */ }
  const start = `${tool} hook: an earlier run started a hook change and did not finish it.`;
  const where = platform.samePath(pending.targetRoot, targetRoot) ? "" : ` That run was in ${pending.targetRoot}.`;
  // A run with another home folder or another adapter keeps the record and reads no file. `blocked` ends the run with `recovery`.
  if (mismatch !== null) {
    return { blocked: true, line: `${start}${where} ${mismatch} Setup kept that record, read no file, and changed no file. Next: run \`make-docs setup system\` again ${mismatchNext(pending, machineRoot)}. That run settles the unfinished change.` };
  }
  // Windows cannot finish or undo a POSIX hook change. Close its record without writing settings.
  if ((options.hostPlatform ?? process.platform) === "win32") {
    const reason = "The hook method has no proof on Windows. Setup neither finishes nor undoes that change here.";
    const outcome = state === "none" ? "none" : "unknown";
    const advice = `Next: use the router rule and the reminder line on this computer. ${handRemovalLine(file)}`;
    if (options.dryRun) return { blocked: false, line: `${start}${where} This dry run changes nothing. A real run closes the record and changes no file. ${reason} ${advice}` };
    try {
      failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason, changeOutcome: outcome });
      return { blocked: false, line: `${start}${where} Setup closed that record and changed no file. ${reason} ${advice}` };
    } catch (error) {
      return { blocked: true, line: `${start}${where} Setup could not close its record, and it changed no file: ${error instanceof Error ? error.message : String(error)}` };
    }
  }
  const why = "No completed run confirmed that entry, and this run has no `checkpoint` hook input for this tool.";
  if (options.dryRun) {
    return { blocked: false, line: `${start}${where} This dry run changes nothing. A run that is not a dry run settles it first: ${
      state === "none" ? "it closes the record, because the entry of that change is not in the file."
        : state === "applied" ? (asked ? `it finishes the change in ${file}, because the run has the same hook input.` : `it takes the Make Docs hook entry of that change out of ${file} again, because no completed run confirmed it and the run has no \`checkpoint\` hook input for this tool.`)
          : `it closes the record and changes no file, because the entry in ${file} is not the reviewed one.`}` };
  }
  try {
    if (state === "none") {
      failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: "The entry of the hook change is not in the file.", changeOutcome: "none" });
      return { blocked: false, line: `${start}${where} The entry of that change is not in ${file}. Setup closed that record and changed no file.` };
    }
    if (state === "applied" && adapter) {
      if (asked) {
        try {
          finishPendingHookOperation(adapter, pending, machineRoot, targetRoot, storeRoot);
          return { blocked: false, line: `${start}${where} The entry was in ${file}. This run has the same hook input, so setup finished the change and saved its receipt.` };
        } catch { /* The exact record cannot be made. The entry goes out, and this run plans it new. */ }
      }
      // The file changes only when the Store takes the end of the record: the undo runs inside the write of the
      // Store, before its commit. When the Store is held, nothing changes, and the next run settles the change.
      const exactAdapter = adapter;
      let undoError: unknown = null;
      try {
        failHarnessSystemOperation(targetRoot, storeRoot, pending, {
          reason: asked ? "The hook entry was written with no complete record. Setup took it out again and plans it new." : "The hook entry was written, no completed run confirmed it, and the next run had no hook input for it. Setup took it out again.",
          changeOutcome: "none",
        }, () => {
          try { undoPendingNativeHookChange(exactAdapter, pending.plan); } catch (error) { undoError = error ?? new Error("The undo failed."); throw error; }
        });
      } catch (error) {
        if (undoError === null) throw error;
        const reason = undoError instanceof Error ? undoError.message : String(undoError);
        failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: `The hook entry was written, and setup could not take it out: ${reason}`, changeOutcome: "unknown" });
        return { blocked: false, line: `${start}${where} The entry is in ${file}, and setup could not take it out: ${reason} Setup closed that record and changed no file. No receipt covers the entry. ${handRemovalLine(file)}` };
      }
      const what = isOwnedHookFilePath(file) && pending.plan.changes[0]?.beforeEntryValue === null
        ? `Setup removed the Make Docs hook file of that change, ${file}`
        : pending.plan.changes[0]?.beforeEntryValue === null
        ? `Setup took the Make Docs hook entry of that change (hooks.make-docs-checkpoint: one hook group in \`hooks.SessionStart\` and one in \`hooks.Stop\`) out of ${file} again`
        : `Setup put the older Make Docs hook entry back in ${file}, in place of the entry of that change`;
      return { blocked: false, line: asked
        ? `${start}${where} The entry was in ${file} with no complete record. ${what}, and this run plans the hook new.`
        : `${start}${where} ${why} ${what}. Setup changed nothing else in the file.` };
    }
    failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason: "The hook entry in the file is not the entry of the reviewed change.", changeOutcome: "unknown" });
    return { blocked: false, line: `${start}${where} The hook entry in ${file} is not the reviewed one, so setup closed that record and changed no file. ${handRemovalLine(file)}` };
  } catch (error) {
    return { blocked: true, line: `${start}${where} Setup could not close its record, and it changed no file: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Finish a hook change whose entry is in the file: check the entry, save its receipt, and complete the record. It throws when it cannot. */
function finishPendingHookOperation(adapter: HarnessAdapter, pending: PendingHarnessSystemOperation, machineRoot: string, targetRoot: string, storeRoot: string): void {
  const executable = verifyMakeDocsExecutable({ executablePath: pending.plan.executable.path, expectedSha256: pending.plan.executable.sha256 });
  if (JSON.stringify(executable) !== JSON.stringify(pending.plan.executable)) throw new Error("The pending executable identity does not match this installed Make Docs binary.");
  // The hook entry holds the `node` program of the run that reviewed it. The check uses that same entry.
  const hookNodePath = readHarnessHookNodePath(pending.plan.changes[0]?.afterEntryValue ?? null);
  const receipt = adapter.apply({ plan: pending.plan, approved: true, operationId: pending.operationId, appliedVersion: pending.appliedVersion, verifiedAt: pending.verifiedAt }).receipt;
  const verification = adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root: machineRoot, executable, ...(hookNodePath ? { hookNodePath } : {}), receipt });
  if (verification.state !== "current") throw new Error(verification.reason ?? verification.state);
  recordHarnessIntegrationReceipt(targetRoot, storeRoot, receipt);
  completeHarnessSystemOperation(targetRoot, storeRoot, pending, receipt);
}

/** One plan for each hook input. With no hook input for a tool there is no plan, in every mode. */
function buildHookPlans(options: RunSystemSetupOptions, root: string, targetRoot: string, storeRoot: string, executableAttempt: ExecutableVerificationAttempt): SystemHookPlan[] {
  const plans: SystemHookPlan[] = [];
  const hostPlatform = options.hostPlatform ?? process.platform;
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    const selection = options.hooks?.[adapter.harnessId];
    if (selection === undefined) continue;
    const definition = hookDefinition(adapter);
    const facts = {
      harness: adapter.harnessId,
      method: HARNESS_HOOK_METHOD,
      selection,
      file: definition ? path.resolve(root, definition.nativeFile("machine")) : "",
      ownedEntries: definition ? [...definition.ownedEntries] : [],
      runs: definition ? hookRuns(definition) : [],
      programs: null as SystemHookPlan["programs"],
      timeoutSeconds: definition?.timeoutSeconds ?? null,
      supportStatus: definition?.supportStatus ?? null,
      provenWith: definition?.provenWith ?? null,
      afterSetup: definition?.afterSetup ?? null,
    };
    const still = (state: SystemHookPlan["state"], detail: string): SystemHookPlan => ({ ...facts, state, changed: false, detail, async apply() {} });
    const platformBlocker = hookPlatformBlocker(adapter, hostPlatform);
    if (definition && selection === "checkpoint" && platformBlocker) { plans.push(still("blocked", platformBlocker)); continue; }
    const placeBlocker = hookPlaceBlocker(adapter, root);
    if (definition && selection === "checkpoint" && placeBlocker) { plans.push(still("blocked", placeBlocker)); continue; }
    // A dry run does not settle an unfinished hook change, so a plan from the file of now would not be the plan
    // of the real run. The item says what the real run does first, in the words of the notice.
    const unfinished = options.dryRun ? dryRunPendingHooks.get(hookNoticeKey(storeRoot, targetRoot)) : undefined;
    if (unfinished && unfinished.harness === adapter.harnessId) {
      plans.push({ ...facts, state: "pending", changed: true, detail: `${unfinished.line} Then it reviews a new plan for this hook input.`, async apply() {} });
      continue;
    }
    if (!definition) {
      plans.push(still("unsupported", `${adapter.displayName} has no hook method in this version. No real run of its hook contract exists yet.`));
      continue;
    }
    try {
      const currentReceipt: HarnessAccessReceipt | null = existsSync(getStoreDatabasePath(storeRoot))
        ? readCurrentHarnessIntegrationReceipt(targetRoot, storeRoot, "machine", adapter.harnessId, HARNESS_HOOK_METHOD)
        : null;
      if (selection === "none" && !executableAttempt.executable) {
        plans.push(still("blocked", formatExecutableVerificationFailure(executableAttempt.error)));
        continue;
      }
      if (selection === "none") {
        const executable = executableAttempt.executable!;
        if (!currentReceipt) {
          const probe = adapter.plan({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable });
          // With no receipt, setup removes nothing: the Store that held the receipt can be gone, or the entry is
          // of another owner. When the file holds such an entry, the line says how to take it out by hand.
          const holdsEntry = probe.state === "blocked" && /ownership receipt/.test(probe.nextAction);
          plans.push(still("absent", probe.state === "blocked"
            ? `No receipt proves a Make Docs hook entry in this file, so nothing is removed. ${holdsEntry ? handRemovalLine(facts.file) : withHookAdvice(probe.nextAction, facts.file, adapter.harnessId)}`
            : "No Make Docs hook entry with a receipt exists. No change is needed."));
          continue;
        }
        const removal = adapter.planRemoval({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt: currentReceipt });
        if (removal.state === "missing") { plans.push(still("absent", removal.nextAction)); continue; }
        if (removal.state !== "current") { plans.push(still(removal.state === "drifted" ? "drifted" : "blocked", withHookAdvice(removal.nextAction, facts.file, adapter.harnessId))); continue; }
        const recorded = currentReceipt.entries[0]?.value ?? null;
        plans.push({
          ...facts,
          runs: hookRuns(definition, recorded),
          programs: readHarnessHookPrograms(recorded),
          state: "current",
          changed: true,
          detail: definition.ownsFile
            ? "Review and approve removal of this exact Make Docs-owned hook file. Setup removes the file, and each folder that setup made for it when that folder is empty."
            : "Review and approve removal of this exact Make Docs-owned hook entry. Each other entry of the file stays byte for byte.",
          async apply() {
            adapter.applyRemoval({ plan: removal, approved: true });
            // The receipt history keeps the removal. The ownership receipt of the last install stays as it is.
            recordHarnessIntegrationReceiptObservation(targetRoot, storeRoot, { ...currentReceipt, verifiedAt: new Date().toISOString(), driftState: "missing" });
          },
        });
        continue;
      }
      if (definition.availability === "blocked") { plans.push(still("blocked", `${definition.blocker ?? "This hook method is blocked."} Next: ${definition.nextAction}`)); continue; }
      if (!executableAttempt.executable) { plans.push(still("blocked", formatExecutableVerificationFailure(executableAttempt.error))); continue; }
      const executable = executableAttempt.executable;
      const adapterPlan = adapter.plan({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, ...(currentReceipt ? { receipt: currentReceipt } : {}) });
      const changed = adapterPlan.changes.some(change => change.action !== "none");
      const state: SystemHookPlan["state"] = adapterPlan.state === "missing" ? "incomplete" : adapterPlan.state;
      if (state === "blocked" || state === "unsupported" || (state === "drifted" && !changed)) { plans.push(still(state, withHookAdvice(adapterPlan.nextAction, facts.file, adapter.harnessId))); continue; }
      const planned = adapterPlan.changes[0]?.afterEntryValue ?? null;
      plans.push({
        ...facts,
        runs: hookRuns(definition, planned),
        programs: readHarnessHookPrograms(planned),
        state,
        changed,
        detail: adapterPlan.nextAction,
        async apply() {
          const pending = prepareHarnessSystemOperation({ targetRoot, storeRoot, adapterId: adapter.id, harnessId: adapter.harnessId, plan: adapterPlan, appliedVersion: options.appliedVersion ?? executable.packageVersion, verifiedAt: new Date().toISOString() });
          try {
            const receipt = adapter.apply({ plan: adapterPlan, approved: true, operationId: pending.operationId, appliedVersion: pending.appliedVersion, verifiedAt: pending.verifiedAt }).receipt;
            await options.afterNativeApplyForTests?.();
            const verification = adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root, executable, receipt });
            if (verification.state !== "current") throw new Error(verification.reason ?? "The applied hook entry did not verify.");
            recordHarnessIntegrationReceipt(targetRoot, storeRoot, receipt);
            completeHarnessSystemOperation(targetRoot, storeRoot, pending, receipt);
          } catch (error) {
            // A hook change that failed ends its pending record with the truth about the file. So it never
            // blocks a later run, and no later run finishes it without the explicit hook input.
            const reason = withHookAdvice(error instanceof Error ? error.message : String(error), facts.file, adapter.harnessId);
            if (classifyPendingNativeHookChange(adapter, adapterPlan) === "none") {
              try {
                failHarnessSystemOperation(targetRoot, storeRoot, pending, { reason, changeOutcome: "none" });
              } catch (recordError) {
                throw new HookApplyFailure(`${reason} Setup did not change the file. Setup could not close the record of this change: ${recordError instanceof Error ? recordError.message : String(recordError)} Next: run \`make-docs setup system\` again. It closes the record first.`);
              }
              throw new HookApplyFailure(`${reason} Setup did not change the file, and no unfinished change is recorded. Next: correct the cause, then run \`make-docs setup system\` again with the same hook input to review a new plan.`);
            }
            throw new HookApplyFailure(`${reason} The entry can be in ${facts.file}, and its record is not complete. Next: run \`make-docs setup system\` again. With the same hook input, setup finishes the change. With no hook input, or with \`none\`, setup takes the entry out again.`);
          }
        },
      });
    } catch (error) {
      plans.push(still("blocked", withHookAdvice(error instanceof Error ? error.message : String(error), facts.file, adapter.harnessId)));
    }
  }
  return plans;
}

/** A failed hook change whose message already says what the person does next. */
class HookApplyFailure extends Error {}

function hookResult(plan: SystemHookPlan, status: SystemHookResult["status"], detail = plan.detail): SystemHookResult {
  const { state: _state, changed: _changed, apply: _apply, ...facts } = plan;
  return { ...facts, status, detail };
}

function stillStatus(plan: SystemHookPlan): SystemHookResult["status"] {
  return plan.state === "current" || plan.state === "absent" ? "unchanged" : "blocked";
}

/** The results of a run that applies no hook plan: a dry run, a refusal, or a stop before the hook work. */
function plannedHookResults(plans: readonly SystemHookPlan[]): SystemHookResult[] {
  return plans.map(plan => hookResult(plan, plan.changed ? "planned" : stillStatus(plan)));
}

async function applyHookPlans(plans: readonly SystemHookPlan[]): Promise<SystemHookResult[]> {
  const results: SystemHookResult[] = [];
  for (const plan of plans) {
    if (!plan.changed) { results.push(hookResult(plan, stillStatus(plan))); continue; }
    try {
      await plan.apply();
      results.push(hookResult(plan, plan.selection === "none" ? "removed" : "installed",
        plan.selection === "none"
          ? (isOwnedHookFilePath(plan.file) ? "The Make Docs hook file is removed." : "The Make Docs hook entry is removed. Each other entry of the file stayed.")
          : plan.afterSetup ?? installedHookWords(plan.harness)));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // A failure before the pending record, or in a removal, changed no record. The same input reviews a new plan.
      results.push(hookResult(plan, "failed", error instanceof HookApplyFailure ? message : `${message} No unfinished change is recorded. Next: correct the cause, then run \`make-docs setup system\` again with the same hook input to review a new plan.`));
    }
  }
  return results;
}

/** The item of each hook input of a run that planned no hook work. */
function notRunHookResults(options: RunSystemSetupOptions, machineRoot: string, detail: string): SystemHookResult[] {
  const results: SystemHookResult[] = [];
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    const selection = options.hooks?.[adapter.harnessId];
    if (selection === undefined) continue;
    const definition = hookDefinition(adapter);
    results.push({
      harness: adapter.harnessId, method: HARNESS_HOOK_METHOD, selection, status: "blocked",
      file: definition ? path.resolve(machineRoot, definition.nativeFile("machine")) : "",
      ownedEntries: definition ? [...definition.ownedEntries] : [],
      runs: definition ? hookRuns(definition) : [], programs: null,
      timeoutSeconds: definition?.timeoutSeconds ?? null, supportStatus: definition?.supportStatus ?? null,
      provenWith: definition?.provenWith ?? null, afterSetup: definition?.afterSetup ?? null, detail,
    });
  }
  return results;
}

/**
 * Put the hook items into the result, and make the top status true to them (PRD 07 R-SETUP-CLI-25). A hook that
 * the run was asked to install or remove and that is `failed` or `blocked` never leaves a top status that reads
 * as a good end. It changes no status of a connection method that failed, and it undoes nothing.
 *
 * - With a connection method that is configured in the same run: `partial`.
 * - With nothing else done (`skipped-none` or `unchanged`): `failed` for a failed hook, `blocked` for a blocked one.
 * - `blocked`, `recovery`, and `partial` of the connection methods stay.
 */
function withHookResults(result: SystemSetupResult, hooks: SystemHookResult[]): SystemSetupResult {
  if (hooks.length === 0) return result;
  const failed = hooks.find(item => item.status === "failed");
  const problem = failed ?? hooks.find(item => item.status === "blocked");
  if (!problem) return { ...result, hooks };
  const status: SystemSetupStatus = result.status === "configured" ? "partial"
    : result.status === "skipped-none" || result.status === "unchanged" ? (failed ? "failed" : "blocked")
      : result.status;
  return {
    ...result,
    status,
    mutationState: status === "partial" ? "partial" : status === "failed" || status === "blocked" ? "none" : result.mutationState,
    failedCondition: result.failedCondition ?? `${label(problem.harness)} ${problem.method}: ${problem.detail}`,
    nextAction: result.nextAction ?? `Read the \`hooks\` item of ${label(problem.harness)}: it names the reason and the next step.`,
    hooks,
  };
}

/** The hook part of the review: one line for each hook method that is off, and the full plan of each selected one. */
/**
 * The line of the review for a hook method with no hook input in this run. With a receipt in the Store it says
 * that the hook is installed, and it reports an entry whose programs are gone: such a hook does nothing and
 * tells nobody. The check reads one receipt and two file names. It changes nothing.
 */
function installedHookLine(adapter: HarnessAdapter, definition: HarnessHookMethodDefinition, flag: string, machineRoot: string, targetRoot: string, storeRoot: string, executableAttempt: ExecutableVerificationAttempt): string | null {
  return installedHookState(adapter, definition, flag, machineRoot, targetRoot, storeRoot, executableAttempt)?.line ?? null;
}

/** Report installed hooks whose programs are gone or whose platform is unsupported, also without a terminal. */
function goneHookProgramNotices(options: RunSystemSetupOptions, plans: readonly SystemHookPlan[], machineRoot: string, targetRoot: string, storeRoot: string, executableAttempt: ExecutableVerificationAttempt): string[] {
  const lines: string[] = [];
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    if (!options.harnesses[adapter.harnessId] || plans.some(plan => plan.harness === adapter.harnessId)) continue;
    const definition = hookDefinition(adapter);
    const flag = HARNESS_HOOK_FLAGS[adapter.harnessId];
    const state = definition && flag ? installedHookState(adapter, definition, flag, machineRoot, targetRoot, storeRoot, executableAttempt) : null;
    const blocker = hookPlatformBlocker(adapter, options.hostPlatform ?? process.platform);
    if (state && blocker) lines.push(`${blocker} This run changes no hook file. \`make-docs setup system ${flag} none\` removes only an exact receipt-proven entry.`);
    else if (state?.gone) lines.push(state.line);
  }
  return lines;
}

function installedHookState(adapter: HarnessAdapter, definition: HarnessHookMethodDefinition, flag: string, machineRoot: string, targetRoot: string, storeRoot: string, executableAttempt: ExecutableVerificationAttempt): { line: string; gone: boolean } | null {
  try {
    if (!existsSync(getStoreDatabasePath(storeRoot))) return null;
    const receipt = readCurrentHarnessIntegrationReceipt(targetRoot, storeRoot, "machine", adapter.harnessId, HARNESS_HOOK_METHOD);
    const value = receipt?.entries[0]?.value ?? null;
    const programs = readHarnessHookPrograms(value);
    if (!receipt || !programs) return null;
    const file = path.resolve(machineRoot, definition.nativeFile("machine"));
    if (executableAttempt.executable) {
      const state = adapter.verify({ method: HARNESS_HOOK_METHOD, scope: "machine", root: machineRoot, executable: executableAttempt.executable, hookNodePath: programs.nodePath, receipt }).state;
      // The entry that setup installed is no longer in the file. The hook is off.
      if (state === "missing") return null;
    }
    const gone = [programs.nodePath, programs.commandFile].filter(program => !existsSync(program));
    const start = `${adapter.displayName} ${HARNESS_HOOK_METHOD}: installed in ${file}.`;
    if (gone.length > 0) {
      return { gone: true, line: `${start} It does not run now: ${gone.join(" and ")} ${gone.length === 1 ? "is" : "are"} gone, so the hook does nothing and prints nothing. Next: \`make-docs setup system ${flag} checkpoint\` writes the entry again with the programs of this computer, or \`make-docs setup system ${flag} none\` removes it.` };
    }
    return { gone: false, line: `${start} It runs the \`node\` program ${programs.nodePath} with the Make Docs command file ${programs.commandFile}. This run has no hook input, so it does not change the hook. \`make-docs setup system ${flag} none\` removes it.` };
  } catch {
    return null;
  }
}

function renderHookReview(options: RunSystemSetupOptions, plans: readonly SystemHookPlan[], machineRoot: string, targetRoot: string, storeRoot: string, executableAttempt: ExecutableVerificationAttempt): string {
  const lines: string[] = ["Hooks of agent tools: each one is off until you give its explicit hook input. No preference installs one."];
  for (const adapter of FIRST_PARTY_HARNESS_ADAPTERS) {
    if (!options.harnesses[adapter.harnessId] || plans.some(plan => plan.harness === adapter.harnessId)) continue;
    const definition = hookDefinition(adapter);
    const flag = HARNESS_HOOK_FLAGS[adapter.harnessId];
    const blocker = hookPlatformBlocker(adapter, options.hostPlatform ?? process.platform);
    if (definition && blocker) {
      lines.push(`${blocker} Setup changes no hook file without a removal input. \`make-docs setup system ${flag} none\` removes only an entry proved by this computer's receipt in ${path.resolve(machineRoot, definition.nativeFile("machine"))}.`);
      continue;
    }
    const installed = definition && flag ? installedHookLine(adapter, definition, flag, machineRoot, targetRoot, storeRoot, executableAttempt) : null;
    lines.push(installed ?? (definition && flag
      ? `${adapter.displayName} ${HARNESS_HOOK_METHOD}: off. \`make-docs setup system ${flag} checkpoint\` installs it in ${path.resolve(machineRoot, definition.nativeFile("machine"))}. Support status: ${supportLine(definition)}`
      : `${adapter.displayName} ${HARNESS_HOOK_METHOD}: not available in this version. No real run of its hook contract exists yet.`));
  }
  for (const plan of plans) {
    const adapter = requireFirstPartyHarnessAdapter(plan.harness);
    const definition = hookDefinition(adapter);
    const flag = HARNESS_HOOK_FLAGS[plan.harness];
    lines.push(
      "",
      `${adapter.displayName} hook — ${plan.method}`,
      "- This is a hook of the agent tool. It is not a connection method, and it changes no access.",
      `- Selection: ${plan.selection === "none" ? "none (remove the Make Docs hook entry)" : "checkpoint (install the Make Docs hook entry)"}`,
      `- State: ${plan.state}`,
      `- Native file: ${plan.file || "none"}`,
      `- Owned native entry: ${plan.ownedEntries.join(", ") || "none"}${plan.runs.length ? (definition?.ownsFile ? ` (the whole file, which Make Docs owns alone, with one hook for each event: ${plan.runs.map(run => run.nativeEvent).join(", ")})` : ` (one hook group for each event: ${plan.runs.map(run => run.nativeEvent).join(", ")})`) : ""}`,
      ...plan.runs.map(run => `- Runs \`${run.checkpoint}\` ${run.when}.${run.command === run.checkpoint ? "" : ` The entry command: \`${run.command}\``}`),
      ...(plan.programs ? [
        `- Programs: the entry command names two fixed paths, the \`node\` program ${plan.programs.nodePath} and the Make Docs command file ${plan.programs.commandFile}. It uses no \`make-docs\` command from PATH. When one of the two moves or is removed, for example after a change of the Node version, the hook does nothing and prints nothing, until \`make-docs setup system${flag ? ` ${flag} checkpoint` : ""}\` runs again. Each run of \`make-docs setup system\` reports an installed hook whose programs are gone.`,
        `- Shell: the entry command starts \`/bin/sh\` with the shell text and the two paths as arguments. It needs no other shell.`,
      ] : []),
      ...(definition ? [
        definition.outputNote
          ? `- What a run does: ${definition.outputNote} Each error ends with no output and exit code 0, so it never fails or blocks the agent tool. At the end of a turn it does nothing when no work file changed. To see what waits, run \`make-docs work status\`.`
          : "- What a run does: it imports changed work files into the work store, and it writes no project file. It prints at most two lines, and only when something is due. Each error ends with no output and exit code 0, so it never fails or blocks the agent tool. At the end of a turn it does nothing when no work file changed.",
        `- Time limit: ${definition.timeoutSeconds} seconds for each run.`,
        `- Support status: ${supportLine(definition)}`,
        ...(definition.afterSetup && plan.selection === "checkpoint" ? [`- After setup: ${definition.afterSetup}`] : []),
        ...(flag ? [`- Removal: \`make-docs setup system ${flag} none\` takes out only this ${definition.ownsFile ? "file" : "entry"}.`] : []),
      ] : []),
      `- Effect: ${plan.changed || plan.state !== "current" ? plan.detail : "No change is needed."}`,
    );
  }
  return lines.join("\n");
}

function nativeFileWritable(file: string): boolean {
  let candidate = file;
  while (!existsSync(candidate) && path.dirname(candidate) !== candidate) candidate = path.dirname(candidate);
  try { accessSync(candidate, constants.W_OK); if (existsSync(file)) accessSync(path.dirname(file), constants.W_OK); return true; } catch { return false; }
}

/**
 * The review text for an entry that setup writes again with the same key. It gives the true reason (issue #88):
 * the person asked for a replacement, or the command of Make Docs has a new path, or another part of the entry is
 * out of date. Only a changed command is a move of Make Docs.
 */
function keptKeyEntryChangeDetail(input: { replaceRequested: boolean; commandChanged: boolean; nativeFile: string; displayName: string }): string {
  if (input.replaceRequested) {
    return `You asked to replace the Make Docs entry in ${input.nativeFile}. Setup writes the entry again. The key stays the same. Restart ${input.displayName}.`;
  }
  if (input.commandChanged) {
    return `Make Docs moved to a new path. Setup updates the command in ${input.nativeFile}. The key stays the same. Restart ${input.displayName} to use the new path.`;
  }
  return `The Make Docs entry in ${input.nativeFile} is out of date. Setup updates it. The key stays the same. Restart ${input.displayName}.`;
}

function mcpFieldChanges(changes: readonly { beforeEntryValue: unknown; afterEntryValue: unknown }[]): Array<{ field: string; before: unknown; after: unknown }> {
  function fields(value: unknown): Record<string, unknown> {
    if (typeof value === "string") {
      if (value.includes('[mcp_servers.make_docs]')) return fields(inspectCodex(value).value);
      return Object.fromEntries([...value.matchAll(/^(command|args|MAKE_DOCS_MCP_CONNECTION_ID|MAKE_DOCS_MCP_CONNECTION_KEY)\s*=\s*(.*)$/gm)].map(match => [match[1]!, match[2]]));
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const obj = value as Record<string, unknown>;
    const env = obj.env as Record<string, unknown> | undefined;
    return { command: obj.command ?? null, args: obj.args ?? null,
      MAKE_DOCS_MCP_CONNECTION_ID: env?.MAKE_DOCS_MCP_CONNECTION_ID ?? env?.id ?? null,
      MAKE_DOCS_MCP_CONNECTION_KEY: env?.MAKE_DOCS_MCP_CONNECTION_KEY ?? env?.keySha256 ?? null };
  }
  return changes.flatMap(change => {
    const before = fields(change.beforeEntryValue), after = fields(change.afterEntryValue);
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(field => JSON.stringify(before[field]) !== JSON.stringify(after[field])).map(field => ({ field, before: field === "MAKE_DOCS_MCP_CONNECTION_KEY" ? "<redacted>" : before[field] ?? null, after: field === "MAKE_DOCS_MCP_CONNECTION_KEY" ? "<redacted>" : after[field] ?? null }));
  });
}

/** Secret-free machine projection shared by setup's CLI and MCP surfaces. */
export function projectSystemHarnessPlan(plan: SystemHarnessPlan) {
  return { harness: plan.harness, method: plan.method, state: plan.status,
    keyDecision: plan.keyDecision ?? "none", keyReason: plan.keyReason ?? null,
    entryState: plan.entryState ?? (plan.status === 'current' ? 'current' : plan.status === 'update' ? 'update' : plan.keyReason === 'first-install' ? 'missing' : /unsupported/.test(plan.detail) ? 'unsupported' : /malformed/.test(plan.detail) ? 'malformed' : /different command|changed after/.test(plan.detail) ? 'owned-user-changed' : 'untrusted'),
    file: plan.entryFile ?? plan.machineFiles[0] ?? null, line: plan.entryLine ?? (Number(plan.detail.match(/line (\d+)/)?.[1]) || null),
    ...(plan.codexOwnership ? { ...plan.codexOwnership } : {}),
    fieldChanges: plan.fieldChanges ?? [], detail: plan.detail,
    nextAction: plan.detail, manualMcpEligible: plan.manualMcpEligible === true };
}

/** Registration may promise reuse only after P1's read-only key/adapter plan proves every selection current. */
export async function isMachineSetupCurrent(targetRoot: string, storeRoot: string): Promise<boolean> {
  try {
    const saved = loadGlobalConfig(storeRoot).config.settings.harnesses;
    const selected = Object.entries(saved).filter(([, intent]) => intent.selected);
    if (!selected.length || selected.some(([id]) => !['codex', 'claude-code', 'github-copilot'].includes(id))) return false;
    const harnesses = { codex: false, 'claude-code': false, 'github-copilot': false };
    const methods: NonNullable<RunSystemSetupOptions['methods']> = {};
    for (const [id, intent] of selected) {
      const harness = id as Harness;
      harnesses[harness] = true;
      const method = intent.maximumMethod;
      if (method !== 'mcp' && method !== 'command-rules' && method !== 'permission-rules') return false;
      methods[harness] = method;
    }
    const prepared = await prepareSystemSetupCommand({ targetRoot, storeRoot, dryRun: true, yes: true,
      harnesses, methods, persistIntent: false,
      projectHarnessIntegrations: loadMakeDocsConfigOrThrow(targetRoot).config.harnessIntegrations });
    return prepared.plans.length === selected.length && prepared.plans.every(plan => plan.status === 'current');
  } catch {
    return false; // An unreadable or unverified selection cannot justify the reuse promise.
  }
}
