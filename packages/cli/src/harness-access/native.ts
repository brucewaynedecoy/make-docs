import { codexSetupInvocation } from './setup-invocation';
import { proveCodexOwnership, semantic } from './codex-ownership';
import { CodexInspectionError, inspectCodex, editCodex } from './codex-mcp';
import {
  chmodSync,
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
  type BigIntStats,
} from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createMcpConnection, isRedactedMcpNativeValue, MCP_CONNECTION_ID_ENV, MCP_CONNECTION_KEY_ENV } from "../mcp-connection";
import { MCP_SERVER_PROFILES, type McpServerProfile } from "../operations/mcp-metadata";
import { assertManagedPathHasNoSymlinks } from "../utils";
import { platform, type FileMutationGuard } from "../platform";
import { applyHookEntry, inspectHookEntry, removeHookEntry } from "./hook-json";
import {
  HARNESS_CALLER_IDENTITY_ARG,
  HARNESS_CALLER_IDENTITY_ENV,
  HARNESS_CALLER_REFERENCE_ARG,
  HARNESS_HOOK_RUN_ENV,
  canonicalJson,
  encodeHarnessCallerIdentityArgument,
  encodeHarnessCallerReference,
  fingerprintEntry as rawFingerprintEntry,
  reverifyMakeDocsExecutableIdentity,
  sha256,
  validateHarnessCommandRules,
  type HarnessAccessPlan,
  type HarnessAccessReceipt,
  type HarnessAdapter,
  type HarnessApplyResult,
  type HarnessCommandRule,
  type HarnessCommandRuleAuthority,
  type HarnessCallerIdentity,
  type HarnessConnectionMethod,
  type HarnessDetectionResult,
  type HarnessHookEvent,
  type HarnessHookMethodDefinition,
  type HarnessId,
  type HarnessMethodDefinition,
  type HarnessMethodId,
  type HarnessNativeChange,
  type HarnessNativeFormat,
  type HarnessPlanInput,
  type HarnessReceiptEntry,
  type HarnessRemovalResult,
  type HarnessRemoveInput,
  type HarnessScope,
  type HarnessVerificationResult,
  type HarnessVerifyInput,
  type NativeEntryValue,
  type VerifiedExecutableIdentity,
} from "./contract";

function fingerprintEntry(value: NativeEntryValue): string {
  if (typeof value === "string" && value.startsWith("# make-docs:begin harness-access codex mcp\n")) return rawFingerprintEntry(inspectCodex(value).value);
  return rawFingerprintEntry(value);
}

export interface HarnessAdapterDefinition {
  id: string;
  version: number;
  harnessId: HarnessId;
  displayName: string;
  executableNames: readonly string[];
  projectRouterFiles: readonly string[];
  skillRoots: readonly string[];
  methods: readonly HarnessMethodDefinition[];
  /** W35 R0 P6: the hook methods of the adapter. The default is none. */
  hookMethods?: readonly HarnessHookMethodDefinition[];
}

type AnyMethodDefinition = HarnessMethodDefinition | HarnessHookMethodDefinition;

interface DesiredEntry {
  path: string;
  entryId: string;
  value: NativeEntryValue;
}

interface InspectedEntry {
  exists: boolean;
  value: NativeEntryValue | null;
}

interface LocatedManagedBlock {
  start: number;
  end: number;
  content: string;
}

interface HarnessNativeMutationHookContext {
  action: "remove" | "replace";
  absolutePath: string;
  relativePath: string;
}

let harnessNativeMutationHookForTests:
  | ((context: HarnessNativeMutationHookContext) => void)
  | null = null;

/** Test-only seam for a path swap at the final mutation boundary. */
export function __setHarnessNativeMutationHookForTests(
  hook: ((context: HarnessNativeMutationHookContext) => void) | null,
): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("The harness native mutation hook is available only to tests.");
  }
  harnessNativeMutationHookForTests = hook;
}

const CODEX_MCP_BEGIN = "# make-docs:begin harness-access codex mcp";
const CODEX_MCP_END = "# make-docs:end harness-access codex mcp";

export function createHarnessAdapter(definition: HarnessAdapterDefinition): HarnessAdapter {
  const adapter: HarnessAdapter = {
    ...definition,
    hookMethods: definition.hookMethods ?? Object.freeze([]),
    detect: input => detectHarness(definition, input.scope, input.root, input.path),
    plan: input => planHarnessAccess(adapter, input),
    apply: input =>
      applyHarnessAccessPlan(
        adapter,
        input.plan,
        input.approved,
        input.operationId,
        input.appliedVersion,
        input.verifiedAt,
      ),
    applyRemoval: input => applyHarnessRemovalPlan(adapter, input.plan, input.approved),
    verify: input => verifyHarnessAccess(adapter, input),
    repair: input => planHarnessAccess(adapter, input),
    planRemoval: input => planHarnessAccessRemoval(adapter, input),
  };
  return Object.freeze(adapter);
}

function detectHarness(
  adapter: HarnessAdapterDefinition,
  scope: HarnessScope,
  root: string,
  executablePath?: string,
): HarnessDetectionResult {
  try {
    assertSafeRoot(root);
    const evidence = new Set<string>();
    for (const executableName of adapter.executableNames) {
      if (findExecutableOnPath(executableName, executablePath)) evidence.add(`executable:${executableName}`);
    }
    for (const method of adapter.methods.filter(candidate => candidate.scopes.includes(scope))) {
      const relativePath = method.nativeFile(scope);
      assertNativePath(root, relativePath);
      const absolutePath = path.join(root, relativePath);
      if (existsSync(absolutePath)) evidence.add(relativePath);
      const nativeRoot = path.normalize(relativePath).split(path.sep)[0];
      if (nativeRoot && existsSync(path.join(root, nativeRoot))) evidence.add(nativeRoot);
    }
    return {
      adapterId: adapter.id,
      harnessId: adapter.harnessId,
      scope,
      state: evidence.size > 0 ? "detected" : "not-detected",
      evidence: [...evidence].sort(),
    };
  } catch (error) {
    return {
      adapterId: adapter.id,
      harnessId: adapter.harnessId,
      scope,
      state: "blocked",
      evidence: [],
      reason: toMessage(error),
    };
  }
}

function findExecutableOnPath(executableName: string, executablePath = process.env.PATH ?? ""): string | null {
  return platform.findExecutable(executableName, executablePath);
}

/**
 * The command that replaces the Make Docs MCP entry of one agent tool. It must run as printed. `setup system`
 * includes Codex and Claude Code unless a flag leaves them out, and it includes GitHub Copilot only with its
 * method flag. So the command names the MCP method of its tool and leaves the other tools out of the run. A tool
 * that is left out keeps its files and its saved method.
 */
export function replaceMcpEntryCommand(invocation: string, harness: string, rotate: boolean): string {
  const others = ["codex", "claude-code"].filter(other => other !== harness).map(other => ` --no-${other}`).join("");
  return `${invocation} setup system${others} --${harness}-method mcp${rotate ? " --rotate-mcp" : ""} --replace-mcp-entry ${harness}`;
}
/** `setup system` asks for the approval in a terminal. With no terminal, `--yes` is the approval. */
const REPLACE_WITHOUT_TERMINAL = "With no terminal, add --yes.";

function planHarnessAccess(adapter: HarnessAdapter, input: HarnessPlanInput): HarnessAccessPlan {
  const method = requireMethod(adapter, input.method, input.scope);
  validateExecutableIdentity(input.executable);
  assertSafeRoot(input.root);
  const nativePath = method.nativeFile(input.scope);
  const beforeContent = readNativeContent(input.root, nativePath);
  const mcpConnection = method.id === "mcp"
    ? input.mcpConnection ?? parseNativeMcpConnection(method.nativeFormat, beforeContent)
      ?? createMcpConnection(adapter.harnessId)
    : undefined;
  // A person can add one known profile to the launch arguments by hand. Setup keeps it only when the key of the
  // entry works with this Store, or when the receipt already holds the same profile. No other change is kept.
  const nativeProfile = method.id === "mcp" ? readNativeMcpProfile(method.nativeFormat, beforeContent) : null;
  // When a Codex entry has no launch arguments, setup restores them, and then the recorded profile comes back too.
  // An explicit replacement writes the default launch.
  const recordedProfile = method.id === "mcp" ? mcpProfileOfEntry(input.receipt?.entries[0]?.value) : null;
  const restoreRecordedProfile = recordedProfile !== null && input.replaceMcpEntry !== true && codexMcpArgsMissing(method.nativeFormat, beforeContent);
  const mcpProfile = restoreRecordedProfile ? recordedProfile
    : nativeProfile !== null && (input.mcpKeyValid === true || recordedProfile === nativeProfile)
      ? nativeProfile : null;
  const desired = desiredEntry(
    adapter,
    method,
    input.scope,
    input.root,
    input.executable,
    input.commandRules,
    input.commandRuleAuthority,
    mcpConnection,
    input.hookNodePath,
    mcpProfile,
  );
  assertNativePath(input.root, desired.path);
  if (method.nativeFormat === 'codex-mcp-toml') return planCodexAccess(adapter, input, desired, beforeContent);
  const receiptEntry = receiptEntryFor(adapter, input, desired.path, desired.entryId);
  let entryState: HarnessAccessPlan["entryState"];
  // With a key that works with this Store, the profile is the one launch value that may differ from the receipt.
  const profileOnlyChange = (inspected: InspectedEntry) => method.id === "mcp" && receiptEntry !== undefined &&
    (mcpProfile !== null || input.mcpKeyValid === true) &&
    sameMcpEntryExceptProfile(inspected.value, receiptEntry, input.mcpConnection !== undefined);

  // Only an MCP entry has a replace command. With a key that works with this Store, the replace keeps the key.
  // With any other key, the replace needs a new key (see `replaceMcpEntry` in buildAdapterPlans).
  const replaceCommand = method.id === "mcp"
    ? ` Setup did not change it. To let setup replace it${input.mcpKeyValid === true ? " and keep its key" : " and write a new key"}, run ${replaceMcpEntryCommand(codexSetupInvocation(input.executable), adapter.harnessId, input.mcpKeyValid !== true)} and approve the change. ${REPLACE_WITHOUT_TERMINAL}`
    : "";

  let change: HarnessNativeChange;
  let state: HarnessAccessPlan["state"];
  if (method.nativeFormat === "claude-permission-json") {
    ({ change, state } = planClaudePermissionChange(desired, beforeContent, receiptEntry));
  } else try {
    const inspected = inspectEntry(method.nativeFormat, beforeContent, desired.value);
    const beforeEntryFingerprint = inspected.exists && inspected.value !== null
      ? fingerprintEntry(inspected.value)
      : null;

    if (inspected.exists && !receiptEntry && !input.replaceMcpEntry) {
      change = blockedChange(
        desired,
        beforeContent,
        beforeEntryFingerprint,
        `The matching native entry has no exact Make Docs ownership receipt.${replaceCommand}`,
      );
      state = "blocked";
    } else if (
      inspected.exists &&
      receiptEntry &&
      beforeEntryFingerprint !== receiptEntry.entryFingerprint &&
      !input.replaceMcpEntry &&
      !(method.id === "mcp" && input.mcpConnection && sameMcpNonKeyFields(inspected.value, receiptEntry.value)) &&
      !profileOnlyChange(inspected)
    ) {
      change = blockedChange(
        desired,
        beforeContent,
        beforeEntryFingerprint,
        `The native entry changed after the last verified receipt. Preserve it and review the change.${replaceCommand}`,
      );
      state = "drifted";
    } else if (
      inspected.exists &&
      beforeEntryFingerprint === fingerprintEntry(desired.value)
    ) {
      change = {
        path: desired.path,
        entryId: desired.entryId,
        action: "none",
        ownership: "make-docs-owned",
        beforeFileFingerprint: fingerprintFile(beforeContent),
        afterFileFingerprint: fingerprintFile(beforeContent),
        beforeEntryValue: inspected.value,
        beforeEntryFingerprint,
        afterEntryFingerprint: beforeEntryFingerprint,
        afterEntryValue: desired.value,
      };
      state = "current";
      // The entry is as setup wants it, but its receipt is from before the profile. Setup saves a new receipt.
      if (receiptEntry && beforeEntryFingerprint !== receiptEntry.entryFingerprint && profileOnlyChange(inspected)) entryState = "current";
    } else {
      if (isHookFormat(method.nativeFormat)) assertHookFileCanChange(input.root, nativePath);
      const afterContent = applyEntry(method.nativeFormat, beforeContent, desired.value);
      change = {
        path: desired.path,
        entryId: desired.entryId,
        action: beforeContent === null ? "create" : "update",
        ownership: inspected.exists ? "make-docs-owned" : "missing",
        beforeFileFingerprint: fingerprintFile(beforeContent),
        afterFileFingerprint: fingerprintFile(afterContent),
        beforeEntryValue: inspected.value,
        beforeEntryFingerprint,
        afterEntryFingerprint: fingerprintEntry(desired.value),
        afterEntryValue: desired.value,
        // W35 R0 P6: a repair of an owned hook entry carries on the fingerprint of the file from before the first
        // install. A first install, and a new install after the entry was gone, start with the file of now.
        ...(isHookFormat(method.nativeFormat) ? {
          originFileFingerprint: inspected.exists && receiptEntry
            ? (receiptEntry.originFileFingerprint !== undefined ? receiptEntry.originFileFingerprint : receiptEntry.beforeFileFingerprint)
            : fingerprintFile(beforeContent),
        } : {}),
        // W35 R0 P7: a first install records the folders that it makes. A repair carries the record on.
        ...(isOwnedHookFile(method.nativeFormat) ? {
          createdFolders: inspected.exists && receiptEntry
            ? [...(receiptEntry.createdFolders ?? [])]
            // A new install after the file was gone keeps the folders of the receipt that are still there.
            : [...new Set([...(receiptEntry?.createdFolders ?? []).filter(folder => lstatSync(path.join(input.root, folder), { throwIfNoEntry: false })?.isDirectory() === true), ...missingParentFolders(input.root, nativePath)])],
        } : {}),
      };
      state = inspected.exists ? "drifted" : "missing";
    }
  } catch (error) {
    change = blockedChange(desired, beforeContent, null, toMessage(error));
    state = "blocked";
  }

  return sealPlan({
    schemaVersion: 1,
    kind: "apply",
    ...(input.replaceMcpEntry ? { replaceMcpEntry: true } : {}),
    adapterId: adapter.id,
    adapterVersion: adapter.version,
    harnessId: adapter.harnessId,
    connectionMethod: method.id,
    scope: input.scope,
    root: path.normalize(input.root),
    executable: input.executable,
    state,
    changes: [change],
    ...(entryState ? { entryState } : {}),
    reviewFingerprint: "",
    nextAction:
      state === "blocked" || (state === "drifted" && change.action === "none")
        ? change.blockedReason ?? "Review the native entry before any change."
        : change.action === "none"
          ? "No change is needed."
          : "Review and approve this exact native-file change.",
  });
}

function applyHarnessAccessPlan(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
  approved: boolean,
  operationId: string,
  appliedVersion: string,
  verifiedAt = new Date().toISOString(),
): HarnessApplyResult {
  assertPlanForAdapter(adapter, plan, "apply");
  assertReviewFingerprint(plan);
  if (!approved) throw new Error("Harness access apply needs explicit approval.");
  if (!operationId.trim()) throw new Error("Harness access apply needs an operation identifier.");
  if (!appliedVersion.trim()) throw new Error("Harness access apply needs an applied product version.");
  if (!Number.isFinite(Date.parse(verifiedAt))) {
    throw new Error("Harness access apply needs a valid verification time.");
  }
  if (plan.state === "blocked" || plan.state === "unsupported") {
    throw new Error(`Harness access cannot apply while its state is ${plan.state}.`);
  }
  const blocker = plan.changes.find(change => change.blockedReason);
  if (blocker?.blockedReason) throw new Error(blocker.blockedReason);

  const changedPaths: string[] = [];
  for (const change of plan.changes) {
    if (change.action === "none") continue;
    if (change.blockedReason) throw new Error(change.blockedReason);
    const liveContent = readNativeContent(plan.root, change.path);
    if (fingerprintFile(liveContent) === change.afterFileFingerprint) continue;
    if (fingerprintFile(liveContent) !== change.beforeFileFingerprint) {
      throw new Error(`Native configuration changed after review: ${change.path}.`);
    }
    if (change.afterEntryValue === null) {
      throw new Error(`The reviewed plan has no target native entry for ${change.path}.`);
    }
    const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
    if (isHookFormat(method.nativeFormat)) assertHookFileCanChange(plan.root, change.path);
      const afterContent = applyEntry(
        method.nativeFormat,
        liveContent,
        change.afterEntryValue,
        change.beforeEntryValue,
      );
    if (fingerprintFile(afterContent) !== change.afterFileFingerprint) {
      throw new Error(`The live native file cannot reproduce the reviewed change: ${change.path}.`);
    }
    writeNativeContent(
      plan.root,
      change.path,
      afterContent,
      change.beforeFileFingerprint,
      { keepMode: isHookFormat(method.nativeFormat) },
    );
    changedPaths.push(change.path);
  }

  const entries = receiptEntriesFromPlan(plan);
  const receipt: HarnessAccessReceipt = {
    schemaVersion: 2,
    operationId,
    adapterId: adapter.id,
    adapterVersion: adapter.version,
    harnessId: adapter.harnessId,
    connectionMethod: plan.connectionMethod,
    scope: plan.scope,
    appliedVersion,
    verifiedAt,
    entries,
    result: "verified",
    verificationResult: "passed",
    driftState: "current",
    recoveryStatus: "complete",
  };
  const verification = verifyAgainstReceipt(adapter, plan.root, receipt);
  if (verification.state !== "current") {
    throw new Error(verification.reason ?? "The native harness change did not verify.");
  }
  return { changedPaths, verification, receipt };
}

function verifyHarnessAccess(
  adapter: HarnessAdapter,
  input: HarnessVerifyInput,
): HarnessVerificationResult {
  const method = requireMethod(adapter, input.method, input.scope);
  validateExecutableIdentity(input.executable);
  assertSafeRoot(input.root);
  const nativeContent = method.id === "mcp"
    ? readNativeContent(input.root, method.nativeFile(input.scope))
    : null;
  const mcpConnection = method.id === "mcp"
    ? parseNativeMcpConnection(method.nativeFormat, nativeContent)
    : null;
  if (method.id === "mcp" && !mcpConnection) {
    try {
      const inspected = inspectEntry(method.nativeFormat, nativeContent, "");
      return verification(adapter, method.id, input.scope, inspected.exists ? "blocked" : "missing", [],
        inspected.exists ? "The native MCP entry has no valid connection key." : "The native entry is absent.");
    } catch (error) {
      return verification(adapter, method.id, input.scope, "blocked", [], toMessage(error));
    }
  }
  const desired = desiredEntry(
    adapter,
    method,
    input.scope,
    input.root,
    input.executable,
    input.commandRules,
    input.commandRuleAuthority,
    mcpConnection ?? undefined,
    input.hookNodePath,
    // The receipt must still equal the entry exactly, so a profile passes here only when a receipt records it.
    method.id === "mcp" ? readNativeMcpProfile(method.nativeFormat, nativeContent) : null,
  );
  const receiptEntry = receiptEntryFor(adapter, input, desired.path, desired.entryId);
  const content = method.id === "mcp" ? nativeContent : readNativeContent(input.root, desired.path);
  try {
    const inspected = inspectEntry(method.nativeFormat, content, desired.value);
    if (!inspected.exists || inspected.value === null) {
      return verification(adapter, method.id, input.scope, "missing", [], "The native entry is absent.");
    }
    const entryFingerprint = fingerprintEntry(inspected.value);
    if (!receiptEntry) {
      return verification(
        adapter,
        method.id,
        input.scope,
        "blocked",
        [],
        "The native entry exists, but no exact Make Docs ownership receipt proves it.",
      );
    }
    if (entryFingerprint !== receiptEntry.entryFingerprint) {
      return verification(
        adapter,
        method.id,
        input.scope,
        "drifted",
        [],
        "The native entry differs from the verified receipt.",
      );
    }
    if (entryFingerprint !== fingerprintEntry(desired.value)) {
      return verification(
        adapter,
        method.id,
        input.scope,
        "drifted",
        [],
        "The verified native entry does not match the current reviewed intent.",
      );
    }
    return verification(adapter, method.id, input.scope, "current", [
      makeReceiptEntry(desired.path, desired.entryId, inspected.value, content, receiptEntry),
    ]);
  } catch (error) {
    return verification(adapter, method.id, input.scope, "blocked", [], toMessage(error));
  }
}

function planHarnessAccessRemoval(
  adapter: HarnessAdapter,
  input: HarnessRemoveInput,
): HarnessAccessPlan {
  const method = requireMethod(adapter, input.method, input.scope);
  validateExecutableIdentity(input.executable);
  assertSafeRoot(input.root);
  validateReceiptIdentity(adapter, input, input.receipt);
  const receiptEntry = input.receipt.entries[0];
  if (!receiptEntry || input.receipt.entries.length !== 1) {
    throw new Error("This adapter expects one exact native entry receipt.");
  }
  assertNativePath(input.root, receiptEntry.path);
  const beforeContent = readNativeContent(input.root, receiptEntry.path);
  let change: HarnessNativeChange;
  let state: HarnessAccessPlan["state"] = "current";
  try {
    const inspected = inspectEntry(method.nativeFormat, beforeContent, receiptEntry.value);
    if (!inspected.exists || inspected.value === null) {
      change = {
        path: receiptEntry.path,
        entryId: receiptEntry.entryId,
        action: "none",
        ownership: "missing",
        beforeFileFingerprint: fingerprintFile(beforeContent),
        afterFileFingerprint: fingerprintFile(beforeContent),
        beforeEntryValue: null,
        beforeEntryFingerprint: null,
        afterEntryFingerprint: null,
        afterEntryValue: null,
      };
      state = "missing";
    } else if (fingerprintEntry(inspected.value) !== receiptEntry.entryFingerprint) {
      change = blockedChange(
        { path: receiptEntry.path, entryId: receiptEntry.entryId, value: receiptEntry.value },
        beforeContent,
        fingerprintEntry(inspected.value),
        "The native entry changed after the receipt. Preserve it and review removal manually.",
      );
      state = "drifted";
    } else {
      if (isHookFormat(method.nativeFormat)) assertHookFileCanChange(input.root, receiptEntry.path);
      // The removal leads back to the file from before the first install, also after a repair.
      const origin = receiptEntry.originFileFingerprint !== undefined ? receiptEntry.originFileFingerprint : receiptEntry.beforeFileFingerprint;
      const afterContent = removeEntry(method.nativeFormat, beforeContent, inspected.value, origin);
      change = {
        path: receiptEntry.path,
        entryId: receiptEntry.entryId,
        action: "remove",
        ownership: "make-docs-owned",
        beforeFileFingerprint: fingerprintFile(beforeContent),
        afterFileFingerprint: fingerprintFile(afterContent),
        beforeEntryValue: inspected.value,
        beforeEntryFingerprint: receiptEntry.entryFingerprint,
        afterEntryFingerprint: null,
        afterEntryValue: null,
        ...(receiptEntry.createdFolders !== undefined ? { createdFolders: receiptEntry.createdFolders } : {}),
      };
    }
  } catch (error) {
    change = blockedChange(
      { path: receiptEntry.path, entryId: receiptEntry.entryId, value: receiptEntry.value },
      beforeContent,
      null,
      toMessage(error),
    );
    state = "blocked";
  }

  return sealPlan({
    schemaVersion: 1,
    kind: "remove",
    adapterId: adapter.id,
    adapterVersion: adapter.version,
    harnessId: adapter.harnessId,
    connectionMethod: method.id,
    scope: input.scope,
    root: path.normalize(input.root),
    executable: input.executable,
    state,
    changes: [change],
    reviewFingerprint: "",
    nextAction:
      change.blockedReason ??
      (change.action === "none"
        ? "The exact Make Docs entry is already absent."
        : method.nativeFormat === "codex-mcp-toml" ? "Review and approve removal of the owned statements. Unowned settings and their table headers stay in the file." : "Review and approve removal of this exact Make Docs-owned entry."),
  });
}

function applyHarnessRemovalPlan(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
  approved: boolean,
): HarnessRemovalResult {
  assertPlanForAdapter(adapter, plan, "remove");
  assertReviewFingerprint(plan);
  if (!approved) throw new Error("Harness access removal needs explicit approval.");
  if (plan.state === "blocked" || plan.state === "drifted" || plan.state === "unsupported") {
    throw new Error(`Harness access cannot be removed while its state is ${plan.state}.`);
  }
  const changedPaths: string[] = [];
  for (const change of plan.changes) {
    if (change.action === "none") continue;
    const liveContent = readNativeContent(plan.root, change.path);
    if (fingerprintFile(liveContent) === change.afterFileFingerprint) continue;
    if (fingerprintFile(liveContent) !== change.beforeFileFingerprint) {
      throw new Error(`Native configuration changed after removal review: ${change.path}.`);
    }
    if (change.beforeEntryValue === null) {
      throw new Error(`The reviewed removal has no exact native entry for ${change.path}.`);
    }
    const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
    if (isHookFormat(method.nativeFormat)) assertHookFileCanChange(plan.root, change.path);
    const afterContent = removeEntry(method.nativeFormat, liveContent, change.beforeEntryValue, change.afterFileFingerprint);
    if (fingerprintFile(afterContent) !== change.afterFileFingerprint) {
      throw new Error(`The live native file cannot reproduce the reviewed removal: ${change.path}.`);
    }
    writeNativeContent(
      plan.root,
      change.path,
      afterContent,
      change.beforeFileFingerprint,
      { keepMode: isHookFormat(method.nativeFormat) },
    );
    changedPaths.push(change.path);
    // W35 R0 P7: an owned hook file is gone now. The folders that its install made go too, when they are empty.
    if (afterContent === null) removeCreatedFolders(plan.root, change.createdFolders);
  }
  const removalVerification = verifyRemovalPlan(adapter, plan);
  if (removalVerification.state !== "missing") {
    throw new Error(removalVerification.reason ?? "The native harness removal did not verify.");
  }
  return { changedPaths, verification: removalVerification };
}

function verifyRemovalPlan(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
): HarnessVerificationResult {
  const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
  try {
    for (const change of plan.changes) {
      if (change.beforeEntryValue === null) continue;
      const content = readNativeContent(plan.root, change.path);
      const inspected = inspectEntry(method.nativeFormat, content, change.beforeEntryValue);
      if (inspected.exists && !(method.nativeFormat === "codex-mcp-toml" && inspectCodex(content ?? "").spans.length === 0)) {
        return verification(
          adapter,
          plan.connectionMethod,
          plan.scope,
          "drifted",
          [],
          `The exact Make Docs-owned native entry remains after removal: ${change.path}.`,
        );
      }
    }
    return verification(
      adapter,
      plan.connectionMethod,
      plan.scope,
      "missing",
      [],
      "The exact Make Docs-owned native entry is absent.",
    );
  } catch (error) {
    return verification(adapter, plan.connectionMethod, plan.scope, "blocked", [], toMessage(error));
  }
}

function desiredEntry(
  adapter: HarnessAdapter,
  method: AnyMethodDefinition,
  scope: HarnessScope,
  root: string,
  executable: VerifiedExecutableIdentity,
  commandRules: readonly HarnessCommandRule[] | undefined,
  commandRuleAuthority: HarnessCommandRuleAuthority | undefined,
  mcpConnection?: { id: string; key: string },
  hookNodePath?: string,
  mcpProfile?: McpServerProfile | null,
): DesiredEntry {
  const nativePath = method.nativeFile(scope);
  const mcpArgs = mcpProfile ? ["mcp", "--profile", mcpProfile] : ["mcp"];
  switch (method.nativeFormat) {
    case "claude-hooks-json":
    case "codex-hooks-json": {
      const definition = method as HarnessHookMethodDefinition;
      const nodePath = hookNodePath ?? defaultHookNodePath();
      const value: Record<string, NativeEntryValue> = {};
      for (const event of definition.events) {
        value[event.nativeEvent] = {
          ...(event.matcher ? { matcher: event.matcher } : {}),
          hooks: [{
            type: "command",
            command: renderHarnessHookCommand(adapter.harnessId, nodePath, executable.path, event.event),
            timeout: definition.timeoutSeconds,
          }],
        };
      }
      return { path: nativePath, entryId: definition.ownedEntries[0]!, value };
    }
    case "copilot-hooks-file-json": {
      // W35 R0 P7: the whole file is the entry, and Make Docs owns it alone. The file form and event names,
      // and the entry fields are from the real run of 2026-11-30. An entry has `bash` and no `powershell`,
      // because setup refuses the method on Windows.
      const definition = method as HarnessHookMethodDefinition;
      const nodePath = hookNodePath ?? defaultHookNodePath();
      const hooks: Record<string, unknown> = {};
      for (const event of definition.events) {
        hooks[event.nativeEvent] = [{
          type: "command",
          bash: renderHarnessHookCommand(adapter.harnessId, nodePath, executable.path, event.event),
          timeoutSec: definition.timeoutSeconds,
        }];
      }
      return { path: nativePath, entryId: definition.ownedEntries[0]!, value: `${JSON.stringify({ version: 1, hooks }, null, 2)}\n` };
    }
    case "codex-mcp-toml": {
      if (!mcpConnection) throw new Error("MCP setup needs a connection key.");
      const command = tomlString(executable.path);
      const value = [
        CODEX_MCP_BEGIN,
        "[mcp_servers.make_docs]",
        `command = ${command}`,
        `args = [${mcpArgs.map(tomlString).join(", ")}]`,
        "[mcp_servers.make_docs.env]",
        `${MCP_CONNECTION_ID_ENV} = ${tomlString(mcpConnection.id)}`,
        `${MCP_CONNECTION_KEY_ENV} = ${tomlString(mcpConnection.key)}`,
        CODEX_MCP_END,
      ].join("\n");
      return { path: nativePath, entryId: "mcp_servers.make_docs", value };
    }
    case "copilot-mcp-json":
      if (!mcpConnection) throw new Error("MCP setup needs a connection key.");
      return {
        path: nativePath,
        entryId: "mcpServers.make-docs",
        value: {
          type: "local",
          command: executable.path,
          args: mcpArgs,
          env: {
            [MCP_CONNECTION_ID_ENV]: mcpConnection.id,
            [MCP_CONNECTION_KEY_ENV]: mcpConnection.key,
          },
          tools: ["*"],
        },
      };
    case "claude-mcp-json":
      if (!mcpConnection) throw new Error("MCP setup needs a connection key.");
      return {
        path: nativePath,
        entryId: "mcpServers.make-docs",
        value: {
          command: executable.path,
          args: mcpArgs,
          env: {
            [MCP_CONNECTION_ID_ENV]: mcpConnection.id,
            [MCP_CONNECTION_KEY_ENV]: mcpConnection.key,
          },
        },
      };
    case "codex-command-rules": {
      const callerIdentity = makeHarnessCallerIdentity(adapter, method.id, root, executable);
      if (/\s/.test(executable.path)) {
        throw new Error("Codex command rules need an executable path with no whitespace.");
      }
      const rules = validateHarnessCommandRules(commandRules, commandRuleAuthority);
      const launchPrefix = codexRuleLaunchPrefix(
        encodeHarnessCallerIdentityArgument(callerIdentity),
        executable.path,
      );
      const lines = [
        "# Managed by Make Docs. Review through make-docs setup.",
        ...[...rules]
          .sort((left, right) => left.id.localeCompare(right.id))
          .map(rule =>
            `prefix_rule(pattern = [${[...launchPrefix, ...rule.commandPrefix]
              .map(word => JSON.stringify(word))
              .join(", ")}], decision = "allow")`,
          ),
        "",
      ];
      return { path: nativePath, entryId: "make-docs.command-rules", value: lines.join("\n") };
    }
    case "claude-permission-json": {
      const callerIdentity = makeHarnessCallerIdentity(adapter, method.id, root, executable);
      if (/\s/.test(executable.path)) {
        throw new Error("Claude Code permission rules need an executable path with no whitespace.");
      }
      const rules = validateHarnessCommandRules(commandRules, commandRuleAuthority);
      const launchPrefix = claudePermissionRuleLaunchPrefix(
        encodeHarnessCallerReference(callerIdentity),
        executable.path,
      );
      const values = [...rules]
        .sort((left, right) => left.id.localeCompare(right.id))
        .map(rule => `Bash(${[...launchPrefix, ...rule.commandPrefix].join(" ")}:*)`)
        .sort();
      return { path: nativePath, entryId: "permissions.allow.make-docs", value: values };
    }
  }
}

function defaultHookNodePath(): string {
  try { return realpathSync(process.execPath); } catch { return process.execPath; }
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

/** The shell that runs the text of a hook entry. It is a fixed path, so the shell of the person is not used for it. */
export const HARNESS_HOOK_SHELL = "/bin/sh";
/** The name that the shell text of a hook entry has as its `$0`. */
const HARNESS_HOOK_ARG0 = "make-docs-hook";
const QUOTED_WORD = "'((?:[^']|'\\\\'')*)'";
const HOOK_COMMAND_PATTERN = new RegExp(`^${HARNESS_HOOK_SHELL} -c '[^']*' ${HARNESS_HOOK_ARG0} ${QUOTED_WORD} ${QUOTED_WORD}$`);

/**
 * W35 R0 P6: the command of one hook entry, in one line. Each proven agent tool gives the command to a shell, and
 * no run shows which shell. So the command asks that shell for one thing only: to start one program with four
 * arguments in single quotes. The program is `/bin/sh`. Its first argument is the POSIX shell text, which holds
 * no quote and no path. The `node` program and the Make Docs command file are the arguments `$1` and `$2`.
 *
 * The text runs the recorded `node` program with the recorded command file. It uses no `make-docs` command from
 * PATH. When one of the two is gone, it does nothing. The post-tool entry preserves hook input for its read-only
 * check; the importing entries discard input. It sends no error text to the agent tool, and it always
 * ends with exit code 0, the code that each proven agent tool takes as "go on". So it never fails or blocks the
 * tool.
 */
export function renderHarnessHookCommand(
  harnessId: HarnessId,
  nodePath: string,
  commandFile: string,
  event: HarnessHookEvent["event"],
): string {
  if (/[\r\n\0]/.test(nodePath) || /[\r\n\0]/.test(commandFile)) {
    throw new Error("A hook entry needs a node path and a command path with no line break.");
  }
  const script = [
    `if [ -x "$1" ] && [ -f "$2" ]; then`,
    `${HARNESS_HOOK_RUN_ENV}=${harnessId} "$1" "$2" project checkpoint ${event === "post-tool-use" ? "--post-tool-use" : `--event ${event}`} ${event === "post-tool-use" ? "" : "</dev/null "}2>/dev/null;`,
    "fi; exit 0",
  ].join(" ");
  return `${HARNESS_HOOK_SHELL} -c '${script}' ${HARNESS_HOOK_ARG0} ${shellQuote(nodePath)} ${shellQuote(commandFile)}`;
}

/** W35 R0 P7: the command of each event of an owned hook file, from its text. A text that is no such file gives none. */
function ownedHookFileCommands(text: string): Record<string, string> {
  const commands: Record<string, string> = {};
  try {
    const root = JSON.parse(text) as unknown;
    const hooks = isRecord(root) && isRecord(root.hooks) ? root.hooks : {};
    for (const [nativeEvent, list] of Object.entries(hooks)) {
      const first = Array.isArray(list) ? list[0] : null;
      if (isRecord(first) && typeof first.bash === "string") commands[nativeEvent] = first.bash;
    }
  } catch { /* No command. */ }
  return commands;
}

/** The `node` program and the Make Docs command file that a hook entry value names, or null. */
export function readHarnessHookPrograms(value: NativeEntryValue | null): { nodePath: string; commandFile: string } | null {
  if (typeof value === "string") {
    for (const command of Object.values(ownedHookFileCommands(value))) {
      const match = HOOK_COMMAND_PATTERN.exec(command);
      if (match) return { nodePath: match[1]!.replace(/'\\''/g, "'"), commandFile: match[2]!.replace(/'\\''/g, "'") };
    }
    return null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  for (const group of Object.values(value)) {
    const handlers = group && typeof group === "object" && !Array.isArray(group) ? group.hooks : null;
    const command = Array.isArray(handlers) && handlers[0] && typeof handlers[0] === "object" && !Array.isArray(handlers[0]) ? handlers[0].command : null;
    const match = typeof command === "string" ? HOOK_COMMAND_PATTERN.exec(command) : null;
    if (match) return { nodePath: match[1]!.replace(/'\\''/g, "'"), commandFile: match[2]!.replace(/'\\''/g, "'") };
  }
  return null;
}

/** The `node` program that a hook entry value names, or null. A resume of a pending hook change checks that same entry. */
export function readHarnessHookNodePath(value: NativeEntryValue | null): string | null {
  return readHarnessHookPrograms(value)?.nodePath ?? null;
}

/** The command of each event of a hook entry value, for the setup review. */
export function readHarnessHookCommands(value: NativeEntryValue | null): Record<string, string> {
  if (typeof value === "string") return ownedHookFileCommands(value);
  const commands: Record<string, string> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return commands;
  for (const [nativeEvent, group] of Object.entries(value)) {
    const handlers = group && typeof group === "object" && !Array.isArray(group) ? group.hooks : null;
    const command = Array.isArray(handlers) && handlers[0] && typeof handlers[0] === "object" && !Array.isArray(handlers[0]) ? handlers[0].command : null;
    if (typeof command === "string") commands[nativeEvent] = command;
  }
  return commands;
}

/**
 * W35 R0 P6: where the file stands for a hook change that did not finish.
 *
 * - `none`: the change is not in the file. The file is as it was at the review, or the entry is still the entry
 *   from before the change. The write of this module is one replacement of the file, so no half change exists.
 * - `applied`: the entry of the reviewed change is in the file.
 * - `unknown`: the entry is neither of the two, or the file cannot be read.
 */
export function classifyPendingNativeHookChange(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
): "none" | "applied" | "unknown" {
  try {
    const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
    if (!isHookFormat(method.nativeFormat) || plan.changes.length !== 1) return "unknown";
    const change = plan.changes[0]!;
    if (change.afterEntryValue === null) return "unknown";
    assertSafeRoot(plan.root);
    assertNativePath(plan.root, change.path);
    const content = readNativeContent(plan.root, change.path);
    if (fingerprintFile(content) === change.beforeFileFingerprint) return "none";
    const inspected = inspectEntry(method.nativeFormat, content, change.afterEntryValue);
    const entry = inspected.exists && inspected.value !== null ? fingerprintEntry(inspected.value) : null;
    if (entry === change.afterEntryFingerprint) return "applied";
    if (entry === change.beforeEntryFingerprint) return "none";
    return "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * W35 R0 P6: take a hook change that did not finish out of the file again. The entry of the reviewed change must
 * be in the file. After this call the file holds the entry from before the change: no entry, or the older entry
 * that the change replaced. A file that did not change since the write comes back byte for byte.
 */
export function undoPendingNativeHookChange(adapter: HarnessAdapter, plan: HarnessAccessPlan): void {
  if (classifyPendingNativeHookChange(adapter, plan) !== "applied") {
    throw new Error("The entry of the unfinished hook change is not in the file.");
  }
  const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
  const change = plan.changes[0]!;
  const content = readNativeContent(plan.root, change.path);
  assertHookFileCanChange(plan.root, change.path);
  const restored = change.beforeEntryValue === null
    ? removeEntry(method.nativeFormat, content, change.afterEntryValue!, change.beforeFileFingerprint)
    : applyEntry(method.nativeFormat, content, change.beforeEntryValue);
  writeNativeContent(plan.root, change.path, restored, fingerprintFile(content), { keepMode: true });
  if (restored === null) removeCreatedFolders(plan.root, change.createdFolders);
  const after = inspectEntry(method.nativeFormat, readNativeContent(plan.root, change.path), change.afterEntryValue!);
  const entry = after.exists && after.value !== null ? fingerprintEntry(after.value) : null;
  if (entry !== change.beforeEntryFingerprint) throw new Error("The file does not hold the entry from before the hook change.");
}

/**
 * W35 R0 P7 (register entry R-051): where the change of a connection method that did not finish stands in the
 * native file. It reads only.
 *
 * - `none`: the file is the file from before the change, or it holds the entry from before the change. No byte of
 *   the reviewed change is in it.
 * - `applied`: the file holds the entry of the reviewed change.
 * - `absent`: the change replaced an older entry, and the file holds no Make Docs entry now, or the file is gone.
 *   So neither the older entry nor the entry of the change is there.
 * - `unknown`: the file holds another Make Docs entry, or the file cannot be read.
 *
 * The permission rules of one tool are a set of strings in a list that the person also owns, and not one entry.
 * For that format only an unchanged file is `none`, and each other state is `unknown`.
 */
export function classifyPendingNativeConnectionChange(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
): "none" | "applied" | "absent" | "unknown" {
  try {
    const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
    if (isHookFormat(method.nativeFormat) || plan.changes.length !== 1) return "unknown";
    const change = plan.changes[0]!;
    if (change.afterEntryValue === null) return "unknown";
    assertSafeRoot(plan.root);
    assertNativePath(plan.root, change.path);
    const content = readNativeContent(plan.root, change.path);
    if (fingerprintFile(content) === change.beforeFileFingerprint) return "none";
    if (method.nativeFormat === "claude-permission-json") return "unknown";
    const inspected = inspectEntry(method.nativeFormat, content, change.afterEntryValue);
    const entry = inspected.exists && inspected.value !== null ? fingerprintEntry(inspected.value) : null;
    if (entry === change.afterEntryFingerprint) return "applied";
    if (entry === change.beforeEntryFingerprint) return "none";
    // The change replaced an older entry, and the file holds no Make Docs entry now, or the file is gone.
    if (entry === null) return "absent";
    return "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * W35 R0 P7 (register entry R-051): take the change of a connection method that did not finish out of the native
 * file again. The entry of the reviewed change must be in the file.
 *
 * The new text of the file is made in memory and checked before any write. So a call that throws wrote nothing.
 *
 * - `restored`: the file holds the entry from before the change again: no entry, or the older entry that the
 *   change replaced. A file that setup created, and that did not change since the write, is removed.
 * - `removed`: the change replaced an older entry, and that older entry cannot be made again exactly. The pending
 *   record holds the value of an `mcp` entry with no connection key, so the older entry of an `mcp` method is
 *   such a case. Then the Make Docs entry goes out of the file whole. No placeholder is ever written.
 *
 * Each byte of another owner stays.
 */
export function undoPendingNativeConnectionChange(adapter: HarnessAdapter, plan: HarnessAccessPlan): "restored" | "removed" {
  if (classifyPendingNativeConnectionChange(adapter, plan) !== "applied") {
    throw new Error("The entry of the unfinished change is not in the file.");
  }
  const method = requireMethod(adapter, plan.connectionMethod, plan.scope);
  const change = plan.changes[0]!;
  const content = readNativeContent(plan.root, change.path);
  const entryOf = (text: string | null): string | null => {
    const inspected = inspectEntry(method.nativeFormat, text, change.afterEntryValue!);
    if (method.nativeFormat === 'codex-mcp-toml' && inspectCodex(text ?? '').spans.length === 0) return null;
    return inspected.exists && inspected.value !== null ? fingerprintEntry(inspected.value) : null;
  };
  const createdAndUnchanged = change.beforeFileFingerprint === null && fingerprintFile(content) === change.afterFileFingerprint;
  let next: string | null;
  let outcome: "restored" | "removed" = "restored";
  if (createdAndUnchanged) next = null;
  else if (change.beforeEntryValue === null) next = removeEntry(method.nativeFormat, content, change.afterEntryValue!, change.beforeFileFingerprint);
  else {
    let candidate: string | null = null;
    try { candidate = applyEntry(method.nativeFormat, content, change.beforeEntryValue); } catch { candidate = null; }
    if (candidate !== null && entryOf(candidate) === change.beforeEntryFingerprint) next = candidate;
    else {
      // The older entry cannot be made again. The Make Docs entry goes out whole.
      next = removeEntry(method.nativeFormat, content, change.afterEntryValue!);
      outcome = "removed";
    }
  }
  // The check comes before the write: the new text holds the entry from before the change, or no Make Docs entry.
  const expected = outcome === "removed" ? null : change.beforeEntryFingerprint;
  if (entryOf(next) !== expected) throw new Error("Setup cannot make a file text with the entry from before the change, so it wrote nothing.");
  writeNativeContent(plan.root, change.path, next, fingerprintFile(content));
  if (entryOf(readNativeContent(plan.root, change.path)) !== expected) throw new Error("The file does not hold the entry from before the change.");
  return outcome;
}

/** Read only a Make Docs-owned MCP entry. The key never enters setup output. */
export function readNativeMcpConnection(
  adapter: HarnessAdapter,
  root: string,
): { id: string; key: string } | null {
  const method = adapter.methods.find(candidate => candidate.id === "mcp");
  if (!method) return null;
  assertSafeRoot(root);
  const nativePath = method.nativeFile("machine");
  assertNativePath(root, nativePath);
  return parseNativeMcpConnection(method.nativeFormat, readNativeContent(root, nativePath));
}

/** Render a reviewed, client-owned MCP entry without changing the native file. */
export function renderManualMcpEntry(
  adapter: HarnessAdapter,
  root: string,
  executable: VerifiedExecutableIdentity,
  connection: { id: string; key: string },
): { path: string; entryId: string; text: string } {
  const method = requireMethod(adapter, "mcp", "machine");
  const desired = desiredEntry(adapter, method, "machine", root, executable, undefined, undefined, connection);
  const value = method.nativeFormat === "codex-mcp-toml"
    ? String(desired.value)
    : JSON.stringify({ mcpServers: { "make-docs": desired.value } }, null, 2);
  return { path: path.resolve(root, desired.path), entryId: desired.entryId, text: value };
}

/** Check a manually added entry without claiming ownership of that entry. */
export function verifyManualMcpEntry(
  adapter: HarnessAdapter,
  root: string,
  executable: VerifiedExecutableIdentity,
  connection: { id: string; key: string },
): boolean {
  const method = requireMethod(adapter, "mcp", "machine");
  assertSafeRoot(root);
  const desired = desiredEntry(adapter, method, "machine", root, executable, undefined, undefined, connection);
  assertNativePath(root, desired.path);
  try {
    const content = readNativeContent(root, desired.path);
    const actual = inspectEntry(method.nativeFormat, content, desired.value);
    return actual.exists && actual.value !== null &&
      fingerprintEntry(actual.value) === fingerprintEntry(desired.value);
  } catch {
    return false;
  }
}

/** Inspect a pending MCP write without using the redacted plan as write input. */
export function classifyPendingNativeMcpChange(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
): "before" | "after" | "unknown" {
  if (plan.connectionMethod !== "mcp" || plan.changes.length !== 1) return "unknown";
  const method = requireMethod(adapter, "mcp", plan.scope);
  const change = plan.changes[0]!;
  assertSafeRoot(plan.root);
  assertNativePath(plan.root, change.path);
  const content = readNativeContent(plan.root, change.path);
  if (fingerprintFile(content) === change.beforeFileFingerprint) return "before";
  if (fingerprintFile(content) !== change.afterFileFingerprint) return "unknown";
  try {
    const inspected = inspectEntry(method.nativeFormat, content, change.afterEntryValue!);
    return inspected.exists && inspected.value !== null &&
      fingerprintEntry(inspected.value) === change.afterEntryFingerprint &&
      parseNativeMcpConnection(method.nativeFormat, content) !== null
      ? "after" : "unknown";
  } catch {
    return "unknown";
  }
}

function parseNativeMcpConnection(
  format: HarnessNativeFormat,
  content: string | null,
): { id: string; key: string } | null {
  if (!content) return null;
  let env: Record<string, unknown> | null = null;
  if (format === "codex-mcp-toml") {
    try { env = inspectCodex(content).table?.env ?? null; } catch { return null; }
  } else if (format === "claude-mcp-json" || format === "copilot-mcp-json") {
    try {
      const parsed = JSON.parse(content) as Record<string, unknown>;
      const servers = parsed.mcpServers as Record<string, unknown> | undefined;
      const server = servers?.["make-docs"] as Record<string, unknown> | undefined;
      const value = server?.env;
      if (value && typeof value === "object" && !Array.isArray(value)) env = value as Record<string, unknown>;
    } catch { return null; }
  }
  const id = env?.[MCP_CONNECTION_ID_ENV];
  const key = env?.[MCP_CONNECTION_KEY_ENV];
  return typeof id === "string" && typeof key === "string" ? { id, key } : null;
}

function codexRuleLaunchPrefix(
  encodedCallerIdentity: string,
  executablePath: string,
): readonly string[] {
  return Object.freeze([
    executablePath,
    HARNESS_CALLER_IDENTITY_ARG,
    encodedCallerIdentity,
  ]);
}

function claudePermissionRuleLaunchPrefix(
  callerReference: string,
  executablePath: string,
): readonly string[] {
  return Object.freeze([
    executablePath,
    HARNESS_CALLER_REFERENCE_ARG,
    callerReference,
  ]);
}

function makeHarnessCallerIdentity(
  adapter: HarnessAdapter,
  connectionMethod: HarnessConnectionMethod,
  root: string,
  executable: VerifiedExecutableIdentity,
): HarnessCallerIdentity {
  return {
    schemaVersion: 1,
    kind: "make-docs-harness-caller",
    adapterId: adapter.id,
    adapterVersion: adapter.version,
    harnessId: adapter.harnessId,
    connectionMethod,
    scope: "machine",
    root: platform.describePath(root).canonicalPath,
    executable: { ...executable },
  };
}

function planClaudePermissionChange(
  desired: DesiredEntry,
  content: string | null,
  receiptEntry: HarnessReceiptEntry | undefined,
): { change: HarnessNativeChange; state: HarnessAccessPlan["state"] } {
  try {
    const desiredInspected = inspectEntry("claude-permission-json", content, desired.value);
    const desiredFingerprint = fingerprintEntry(desired.value);
    const receiptValues = receiptEntry
      ? requireClaudePermissionRuleArray(receiptEntry.value, "receipt")
      : [];
    if (receiptValues.some(value => !isMakeDocsClaudePermissionRule(value))) {
      throw new Error("The receipt contains a permission rule that Make Docs cannot prove it owns.");
    }
    const receiptSet = new Set(receiptValues);
    const unowned = listMakeDocsClaudePermissionRules(content)
      .filter(value => !receiptSet.has(value));
    if (unowned.length > 0) {
      return {
        change: blockedChange(
          desired,
          content,
          desiredInspected.value === null ? null : fingerprintEntry(desiredInspected.value),
          "A Make Docs-shaped Claude permission rule has no exact ownership receipt.",
        ),
        state: "blocked",
      };
    }

    const desiredIsComplete = desiredInspected.exists &&
      desiredInspected.value !== null &&
      fingerprintEntry(desiredInspected.value) === desiredFingerprint;
    if (desiredIsComplete) {
      if (!receiptEntry) {
        return {
          change: blockedChange(
            desired,
            content,
            desiredFingerprint,
            "The matching native entry has no exact Make Docs ownership receipt.",
          ),
          state: "blocked",
        };
      }
      if (receiptEntry.entryFingerprint !== desiredFingerprint) {
        return {
          change: blockedChange(
            desired,
            content,
            desiredFingerprint,
            "The Claude permission rules do not match the exact rules in the ownership receipt.",
          ),
          state: "drifted",
        };
      }
      return {
        change: {
          path: desired.path,
          entryId: desired.entryId,
          action: "none",
          ownership: "make-docs-owned",
          beforeFileFingerprint: fingerprintFile(content),
          afterFileFingerprint: fingerprintFile(content),
          beforeEntryValue: desiredInspected.value,
          beforeEntryFingerprint: desiredFingerprint,
          afterEntryFingerprint: desiredFingerprint,
          afterEntryValue: desired.value,
        },
        state: "current",
      };
    }

    if (receiptEntry) {
      const ownedInspected = inspectEntry("claude-permission-json", content, receiptEntry.value);
      const ownedFingerprint = ownedInspected.value === null
        ? null
        : fingerprintEntry(ownedInspected.value);
      if (!ownedInspected.exists || ownedFingerprint !== receiptEntry.entryFingerprint) {
        return {
          change: blockedChange(
            desired,
            content,
            ownedFingerprint,
            "The receipt-owned Claude permission rules are missing, changed, or incomplete.",
          ),
          state: "drifted",
        };
      }
      const afterContent = applyEntry(
        "claude-permission-json",
        content,
        desired.value,
        receiptEntry.value,
      );
      return {
        change: {
          path: desired.path,
          entryId: desired.entryId,
          action: "update",
          ownership: "make-docs-owned",
          beforeFileFingerprint: fingerprintFile(content),
          afterFileFingerprint: fingerprintFile(afterContent),
          beforeEntryValue: ownedInspected.value,
          beforeEntryFingerprint: ownedFingerprint,
          afterEntryFingerprint: desiredFingerprint,
          afterEntryValue: desired.value,
        },
        state: "drifted",
      };
    }

    if (desiredInspected.exists) {
      return {
        change: blockedChange(
          desired,
          content,
          desiredInspected.value === null ? null : fingerprintEntry(desiredInspected.value),
          "The partial Make Docs Claude permission entry has no exact ownership receipt.",
        ),
        state: "blocked",
      };
    }
    const afterContent = applyEntry("claude-permission-json", content, desired.value);
    return {
      change: {
        path: desired.path,
        entryId: desired.entryId,
        action: content === null ? "create" : "update",
        ownership: "missing",
        beforeFileFingerprint: fingerprintFile(content),
        afterFileFingerprint: fingerprintFile(afterContent),
        beforeEntryValue: null,
        beforeEntryFingerprint: null,
        afterEntryFingerprint: desiredFingerprint,
        afterEntryValue: desired.value,
      },
      state: "missing",
    };
  } catch (error) {
    return {
      change: blockedChange(desired, content, null, toMessage(error)),
      state: "blocked",
    };
  }
}

function requireClaudePermissionRuleArray(
  value: NativeEntryValue,
  source: "receipt" | "reviewed",
): string[] {
  if (!Array.isArray(value) || value.some(entry => typeof entry !== "string")) {
    throw new Error(`The ${source} Claude permission entry is malformed.`);
  }
  return value as string[];
}

function listMakeDocsClaudePermissionRules(content: string | null): string[] {
  if (content === null) return [];
  const root = parseJsonObject(content);
  if (root.permissions === undefined) return [];
  if (!isRecord(root.permissions)) throw new Error("The native permissions value is not an object.");
  const allow = root.permissions.allow;
  if (allow === undefined) return [];
  if (!Array.isArray(allow) || allow.some(value => typeof value !== "string")) {
    throw new Error("The native permissions.allow value is not a string array.");
  }
  return (allow as string[]).filter(isMakeDocsClaudePermissionRule);
}

function isMakeDocsClaudePermissionRule(value: string): boolean {
  return value.startsWith(`Bash(/usr/bin/env ${HARNESS_CALLER_IDENTITY_ENV}=`) ||
    value.includes(` ${HARNESS_CALLER_REFERENCE_ARG} `);
}

function inspectEntry(
  format: HarnessNativeFormat,
  content: string | null,
  expectedValue: NativeEntryValue,
): InspectedEntry {
  if (content === null) return { exists: false, value: null };
  switch (format) {
    case "claude-hooks-json":
    case "codex-hooks-json": {
      const value = inspectHookEntry(content);
      return value === null ? { exists: false, value: null } : { exists: true, value };
    }
    case "codex-mcp-toml": {
      const entry = inspectCodex(content);
      return { exists: entry.exists, value: entry.value };
    }
    case "copilot-hooks-file-json":
      // A file at this path is the entry, also an empty one. So a file of another owner is never written over.
      return { exists: true, value: content };
    case "codex-command-rules":
      return { exists: content.length > 0, value: content.length > 0 ? content : null };
    case "claude-mcp-json":
    case "copilot-mcp-json": {
      const root = parseJsonObject(content);
      const servers = root.mcpServers;
      if (servers === undefined) return { exists: false, value: null };
      if (!isRecord(servers)) throw new Error("The native mcpServers value is not an object.");
      return Object.hasOwn(servers, "make-docs")
        ? { exists: true, value: asNativeValue(servers["make-docs"]) }
        : { exists: false, value: null };
    }
    case "claude-permission-json": {
      const root = parseJsonObject(content);
      const permissions = root.permissions;
      if (permissions === undefined) return { exists: false, value: null };
      if (!isRecord(permissions)) throw new Error("The native permissions value is not an object.");
      const allow = permissions.allow;
      if (allow === undefined) return { exists: false, value: null };
      if (!Array.isArray(allow) || allow.some(value => typeof value !== "string")) {
        throw new Error("The native permissions.allow value is not a string array.");
      }
      if (!Array.isArray(expectedValue) || expectedValue.some(value => typeof value !== "string")) {
        throw new Error("The reviewed Make Docs permission entry is malformed.");
      }
      const expected = new Set(expectedValue as string[]);
      const present = (allow as string[]).filter(value => expected.has(value)).sort();
      return present.length > 0 ? { exists: true, value: present } : { exists: false, value: null };
    }
  }
}

function applyEntry(
  format: HarnessNativeFormat,
  content: string | null,
  value: NativeEntryValue,
  priorOwnedValue?: NativeEntryValue | null,
): string {
  switch (format) {
    case "claude-hooks-json":
    case "codex-hooks-json":
      return applyHookEntry(content, value);
    case "codex-mcp-toml": {
      if (typeof value !== "string") throw new Error("The Codex MCP entry is malformed.");
      return editCodex(content, value);
    }
    case "copilot-hooks-file-json":
      if (typeof value !== "string") throw new Error("The hook file entry is malformed.");
      return value;
    case "codex-command-rules":
      if (typeof value !== "string") throw new Error("The Codex command-rule entry is malformed.");
      return value;
    case "claude-mcp-json":
    case "copilot-mcp-json": {
      const root = content === null ? {} : parseJsonObject(content);
      const servers = root.mcpServers === undefined ? {} : root.mcpServers;
      if (!isRecord(servers)) throw new Error("The native mcpServers value is not an object.");
      root.mcpServers = { ...servers, "make-docs": value };
      return `${JSON.stringify(root, null, 2)}\n`;
    }
    case "claude-permission-json": {
      const desired = requireClaudePermissionRuleArray(value, "reviewed");
      const root = content === null ? {} : parseJsonObject(content);
      const permissions = root.permissions === undefined ? {} : root.permissions;
      if (!isRecord(permissions)) throw new Error("The native permissions value is not an object.");
      const allow = permissions.allow === undefined ? [] : permissions.allow;
      if (!Array.isArray(allow) || allow.some(entry => typeof entry !== "string")) {
        throw new Error("The native permissions.allow value is not a string array.");
      }
      const remove = priorOwnedValue === undefined || priorOwnedValue === null
        ? new Set<string>()
        : new Set(requireClaudePermissionRuleArray(priorOwnedValue, "receipt"));
      const preserved = (allow as string[]).filter(entry => !remove.has(entry));
      const merged = [...new Set([...preserved, ...desired])];
      root.permissions = { ...permissions, allow: merged };
      return `${JSON.stringify(root, null, 2)}\n`;
    }
  }
}

function removeEntry(
  format: HarnessNativeFormat,
  content: string | null,
  receiptValue: NativeEntryValue,
  /** The fingerprint that the result must have when a format can give more than one sound result. */
  targetFileFingerprint?: string | null,
): string | null {
  if (content === null) return null;
  switch (format) {
    case "claude-hooks-json":
    case "codex-hooks-json":
      return removeHookEntry(content, targetFileFingerprint);
    case "codex-mcp-toml": {
      const result = editCodex(content, "[mcp_servers.make_docs]", true);
      // Remove our insert separator only when doing so reproduces the recorded original bytes.
      const withoutSeparator = result.endsWith('\r\n') ? result.slice(0, -2) : result.endsWith('\n') ? result.slice(0, -1) : result;
      if (targetFileFingerprint && sha256(withoutSeparator) === targetFileFingerprint) return withoutSeparator;
      return result.trim() ? result : null;
    }
    case "copilot-hooks-file-json":
    case "codex-command-rules":
      return null;
    case "claude-mcp-json":
    case "copilot-mcp-json": {
      const root = parseJsonObject(content);
      if (!isRecord(root.mcpServers)) throw new Error("The native mcpServers value is not an object.");
      const servers = { ...root.mcpServers };
      delete servers["make-docs"];
      root.mcpServers = servers;
      return `${JSON.stringify(root, null, 2)}\n`;
    }
    case "claude-permission-json": {
      if (!Array.isArray(receiptValue) || receiptValue.some(entry => typeof entry !== "string")) {
        throw new Error("The receipt permission entry is malformed.");
      }
      const root = parseJsonObject(content);
      if (!isRecord(root.permissions)) throw new Error("The native permissions value is not an object.");
      const permissions = { ...root.permissions };
      if (!Array.isArray(permissions.allow) || permissions.allow.some(entry => typeof entry !== "string")) {
        throw new Error("The native permissions.allow value is not a string array.");
      }
      const remove = new Set(receiptValue as string[]);
      permissions.allow = (permissions.allow as string[]).filter(entry => !remove.has(entry));
      root.permissions = permissions;
      return `${JSON.stringify(root, null, 2)}\n`;
    }
  }
}

function locateCodexMcpBlock(content: string): LocatedManagedBlock | null {
  if (content.includes("\0")) throw new Error("The Codex configuration contains a null byte.");
  if (/^(<{7}|={7}|>{7})/m.test(content)) {
    throw new Error("The Codex configuration contains unresolved conflict markers.");
  }
  validateCodexTomlContainer(content);
  const begins = indexesOf(content, CODEX_MCP_BEGIN);
  const ends = indexesOf(content, CODEX_MCP_END);
  if (begins.length !== ends.length || begins.length > 1) {
    throw new Error("The Codex Make Docs managed block markers are malformed.");
  }
  if (begins.length === 0) return null;
  if (ends[0] < begins[0]) throw new Error("The Codex Make Docs managed block markers are reversed.");
  const lineEnd = content.indexOf("\n", ends[0] + CODEX_MCP_END.length);
  const end = lineEnd === -1 ? content.length : lineEnd + 1;
  return { start: begins[0], end, content: content.slice(begins[0], ends[0] + CODEX_MCP_END.length) };
}

type TomlTableDeclaration =
  | "root"
  | "implicit-header"
  | "implicit-assignment"
  | "explicit";

interface TomlTableNode {
  kind: "table";
  declaration: TomlTableDeclaration;
  entries: Map<string, TomlContainerNode>;
}

interface TomlArrayTableNode {
  kind: "array-table";
  elements: TomlTableNode[];
}

interface TomlValueNode {
  kind: "value";
}

type TomlContainerNode = TomlTableNode | TomlArrayTableNode | TomlValueNode;

const TOML_VALUE_NODE: TomlValueNode = Object.freeze({ kind: "value" });

function tomlTable(declaration: TomlTableDeclaration): TomlTableNode {
  return { kind: "table", declaration, entries: new Map() };
}

function resolveTomlHeader(
  root: TomlTableNode,
  path: readonly string[],
  arrayTable: boolean,
): TomlTableNode {
  let parent = root;
  for (const part of path.slice(0, -1)) {
    const existing = parent.entries.get(part);
    if (existing === undefined) {
      const implicit = tomlTable("implicit-header");
      parent.entries.set(part, implicit);
      parent = implicit;
      continue;
    }
    if (existing.kind === "table") {
      parent = existing;
      continue;
    }
    if (existing.kind === "array-table") {
      const active = existing.elements.at(-1);
      if (active) {
        parent = active;
        continue;
      }
    }
    throw new Error("The Codex configuration has a duplicate or conflicting table header.");
  }

  const leaf = path.at(-1);
  if (leaf === undefined) {
    throw new Error("The Codex configuration has a malformed table header.");
  }
  const existing = parent.entries.get(leaf);
  if (arrayTable) {
    if (existing !== undefined && existing.kind !== "array-table") {
      throw new Error("The Codex configuration has a duplicate or conflicting table header.");
    }
    const array = existing ?? { kind: "array-table" as const, elements: [] };
    if (existing === undefined) parent.entries.set(leaf, array);
    const element = tomlTable("explicit");
    array.elements.push(element);
    return element;
  }

  if (existing === undefined) {
    const table = tomlTable("explicit");
    parent.entries.set(leaf, table);
    return table;
  }
  if (existing.kind !== "table" || existing.declaration !== "implicit-header") {
    throw new Error("The Codex configuration has a duplicate or conflicting table header.");
  }
  existing.declaration = "explicit";
  return existing;
}

function defineTomlValue(table: TomlTableNode, path: readonly string[]): void {
  let parent = table;
  for (const part of path.slice(0, -1)) {
    const existing = parent.entries.get(part);
    if (existing === undefined) {
      const implicit = tomlTable("implicit-assignment");
      parent.entries.set(part, implicit);
      parent = implicit;
      continue;
    }
    if (existing.kind !== "table") {
      throw new Error("The Codex configuration has a duplicate or conflicting assignment.");
    }
    parent = existing;
  }

  const leaf = path.at(-1);
  if (leaf === undefined || parent.entries.has(leaf)) {
    throw new Error("The Codex configuration has a duplicate or conflicting assignment.");
  }
  parent.entries.set(leaf, TOML_VALUE_NODE);
}

function validateCodexTomlContainer(content: string): void {
  if (content.includes('"""') || content.includes("'''")) {
    throw new Error("The Codex configuration contains multiline TOML that this bounded writer cannot validate.");
  }
  const root = tomlTable("root");
  let table = root;
  for (const statement of splitTomlStatements(content)) {
    if (statement.startsWith("[")) {
      const arrayTable = statement.startsWith("[[");
      const openLength = arrayTable ? 2 : 1;
      const close = arrayTable ? "]]" : "]";
      if (!statement.endsWith(close)) {
        throw new Error("The Codex configuration has a malformed table header.");
      }
      const key = statement.slice(openLength, -openLength).trim();
      table = resolveTomlHeader(root, parseTomlKeyPath(key, "table header"), arrayTable);
      continue;
    }

    const equals = findTopLevelTomlEquals(statement);
    if (equals < 0) {
      throw new Error("The Codex configuration has a malformed assignment.");
    }
    const keyPath = parseTomlKeyPath(statement.slice(0, equals).trim(), "assignment key");
    const valueSource = statement.slice(equals + 1).trim();
    if (!valueSource) throw new Error("The Codex configuration has an empty assignment value.");
    new TomlValueSyntaxParser(valueSource).parse();
    defineTomlValue(table, keyPath);
  }
}

function splitTomlStatements(content: string): string[] {
  const statements: string[] = [];
  let pending = "";
  let collectionStack: string[] = [];
  for (const sourceLine of content.split(/\r?\n/)) {
    const line = stripTomlComment(sourceLine);
    if (!line.trim() && !pending) continue;
    pending += `${pending ? "\n" : ""}${line}`;
    collectionStack = scanTomlCollections(line, collectionStack);
    if (collectionStack.includes("}")) {
      throw new Error("The Codex configuration has a multiline inline table.");
    }
    if (collectionStack.length === 0) {
      if (pending.trim()) statements.push(pending.trim());
      pending = "";
    }
  }
  if (collectionStack.length !== 0) {
    throw new Error("The Codex configuration has an unfinished collection value.");
  }
  if (pending.trim()) statements.push(pending.trim());
  return statements;
}

function stripTomlComment(line: string): string {
  let quote: "'" | '"' | null = null;
  let escaped = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (quote === '"' && character === "\\") {
        escaped = true;
        continue;
      }
      if (character === quote) quote = null;
      if (character === "\n" || character === "\r") {
        throw new Error("The Codex configuration has an unfinished string value.");
      }
      continue;
    }
    if (character === "#") return line.slice(0, index);
    if (character === "'" || character === '"') {
      quote = character;
    }
  }
  if (quote) throw new Error("The Codex configuration has an unfinished string value.");
  return line;
}

function scanTomlCollections(line: string, initial: readonly string[]): string[] {
  const stack = [...initial];
  let quote: "'" | '"' | null = null;
  let escaped = false;
  for (const character of line) {
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (quote === '"' && character === "\\") {
        escaped = true;
      } else if (character === quote) {
        quote = null;
      }
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      continue;
    }
    if (character === "[" || character === "{") {
      stack.push(character === "[" ? "]" : "}");
    } else if (character === "]" || character === "}") {
      if (stack.pop() !== character) {
        throw new Error("The Codex configuration has unbalanced collection delimiters.");
      }
    }
  }
  return stack;
}

function findTopLevelTomlEquals(source: string): number {
  let quote: "'" | '"' | null = null;
  let escaped = false;
  let depth = 0;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (quote === '"' && character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (character === "[" || character === "{") depth += 1;
    else if (character === "]" || character === "}") depth -= 1;
    else if (character === "=" && depth === 0) return index;
  }
  return -1;
}

function parseTomlKeyPath(source: string, location: string): string[] {
  const parser = new TomlKeySyntaxParser(source);
  const pathParts = parser.parse();
  if (pathParts.length === 0) {
    throw new Error(`The Codex configuration has an empty ${location}.`);
  }
  return pathParts;
}

class TomlKeySyntaxParser {
  private index = 0;

  constructor(private readonly source: string) {}

  parse(): string[] {
    const parts: string[] = [];
    while (true) {
      this.skipWhitespace();
      parts.push(this.parsePart());
      this.skipWhitespace();
      if (this.index === this.source.length) return parts;
      if (this.source[this.index] !== ".") {
        throw new Error("The Codex configuration has a malformed key.");
      }
      this.index += 1;
      this.skipWhitespace();
      if (this.index === this.source.length) {
        throw new Error("The Codex configuration has an unfinished dotted key.");
      }
    }
  }

  private parsePart(): string {
    const quote = this.source[this.index];
    if (quote === "'" || quote === '"') {
      const start = this.index;
      this.index = consumeTomlString(this.source, this.index);
      const quoted = this.source.slice(start, this.index);
      return quote === "'" ? quoted.slice(1, -1) : JSON.parse(quoted) as string;
    }
    const start = this.index;
    while (/[A-Za-z0-9_-]/.test(this.source[this.index] ?? "")) this.index += 1;
    if (start === this.index) throw new Error("The Codex configuration has a malformed key.");
    return this.source.slice(start, this.index);
  }

  private skipWhitespace(): void {
    while (this.source[this.index] === " " || this.source[this.index] === "\t") this.index += 1;
  }
}

class TomlValueSyntaxParser {
  private index = 0;

  constructor(private readonly source: string) {}

  parse(): void {
    this.skipWhitespaceAndNewlines();
    this.parseValue();
    this.skipWhitespaceAndNewlines();
    if (this.index !== this.source.length) {
      throw new Error("The Codex configuration has trailing text after a value.");
    }
  }

  private parseValue(): void {
    const character = this.source[this.index];
    if (character === "'" || character === '"') {
      this.index = consumeTomlString(this.source, this.index);
      return;
    }
    if (character === "[") return this.parseArray();
    if (character === "{") return this.parseInlineTable();
    const start = this.index;
    while (this.index < this.source.length && !/[\s,\]}]/.test(this.source[this.index])) {
      this.index += 1;
    }
    const token = this.source.slice(start, this.index);
    if (!isValidTomlBareValue(token)) {
      throw new Error(`The Codex configuration has an invalid TOML value: ${token || "<empty>"}.`);
    }
  }

  private parseArray(): void {
    this.index += 1;
    this.skipWhitespaceAndNewlines();
    if (this.source[this.index] === "]") {
      this.index += 1;
      return;
    }
    while (true) {
      this.parseValue();
      this.skipWhitespaceAndNewlines();
      if (this.source[this.index] === "]") {
        this.index += 1;
        return;
      }
      if (this.source[this.index] !== ",") {
        throw new Error("The Codex configuration has a malformed TOML array.");
      }
      this.index += 1;
      this.skipWhitespaceAndNewlines();
      if (this.source[this.index] === "]") {
        this.index += 1;
        return;
      }
    }
  }

  private parseInlineTable(): void {
    this.index += 1;
    this.skipInlineWhitespace();
    if (this.source[this.index] === "}") {
      this.index += 1;
      return;
    }
    while (true) {
      const keyStart = this.index;
      const equals = this.findInlineEquals();
      parseTomlKeyPath(this.source.slice(keyStart, equals).trim(), "inline-table key");
      this.index = equals + 1;
      this.skipInlineWhitespace();
      this.parseValue();
      this.skipInlineWhitespace();
      if (this.source[this.index] === "}") {
        this.index += 1;
        return;
      }
      if (this.source[this.index] !== ",") {
        throw new Error("The Codex configuration has a malformed TOML inline table.");
      }
      this.index += 1;
      this.skipInlineWhitespace();
      if (this.source[this.index] === "}") {
        throw new Error("The Codex configuration has a trailing inline-table comma.");
      }
    }
  }

  private findInlineEquals(): number {
    let quote: "'" | '"' | null = null;
    let escaped = false;
    for (let index = this.index; index < this.source.length; index += 1) {
      const character = this.source[index];
      if (quote) {
        if (escaped) escaped = false;
        else if (quote === '"' && character === "\\") escaped = true;
        else if (character === quote) quote = null;
        continue;
      }
      if (character === "'" || character === '"') quote = character;
      else if (character === "=") return index;
      else if (character === "," || character === "}" || character === "\n") break;
    }
    throw new Error("The Codex configuration has a malformed TOML inline table.");
  }

  private skipWhitespaceAndNewlines(): void {
    while (/\s/.test(this.source[this.index] ?? "")) this.index += 1;
  }

  private skipInlineWhitespace(): void {
    while (this.source[this.index] === " " || this.source[this.index] === "\t") this.index += 1;
    if (this.source[this.index] === "\n" || this.source[this.index] === "\r") {
      throw new Error("The Codex configuration has a multiline TOML inline table.");
    }
  }
}

function consumeTomlString(source: string, start: number): number {
  const quote = source[start];
  let escaped = false;
  for (let index = start + 1; index < source.length; index += 1) {
    const character = source[index];
    if (character === "\n" || character === "\r") {
      throw new Error("The Codex configuration has an unfinished string value.");
    }
    if (quote === '"' && escaped) {
      if (!/[btnfr"\\]/.test(character) && character !== "u" && character !== "U") {
        throw new Error("The Codex configuration has an invalid TOML string escape.");
      }
      if (character === "u" || character === "U") {
        const length = character === "u" ? 4 : 8;
        const hex = source.slice(index + 1, index + 1 + length);
        if (!new RegExp(`^[0-9A-Fa-f]{${length}}$`).test(hex)) {
          throw new Error("The Codex configuration has an invalid TOML Unicode escape.");
        }
        const codePoint = Number.parseInt(hex, 16);
        if (
          codePoint <= 0x08 ||
          (codePoint >= 0x0b && codePoint <= 0x1f) ||
          codePoint === 0x7f ||
          codePoint > 0x10ffff ||
          (codePoint >= 0xd800 && codePoint <= 0xdfff)
        ) {
          throw new Error("The Codex configuration has an invalid TOML Unicode code point.");
        }
        index += length;
      }
      escaped = false;
      continue;
    }
    if (quote === '"' && character === "\\") {
      escaped = true;
      continue;
    }
    if (character === quote) return index + 1;
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint <= 0x08 || (codePoint >= 0x0b && codePoint <= 0x1f) || codePoint === 0x7f) {
      throw new Error("The Codex configuration has a control character in a string.");
    }
  }
  throw new Error("The Codex configuration has an unfinished string value.");
}

function isValidTomlBareValue(value: string): boolean {
  if (value === "true" || value === "false" || value === "inf" || value === "+inf" || value === "-inf") {
    return true;
  }
  if (value === "nan" || value === "+nan" || value === "-nan") return true;
  if (/^0x[0-9A-Fa-f](?:_?[0-9A-Fa-f])*$/.test(value)) return true;
  if (/^0o[0-7](?:_?[0-7])*$/.test(value)) return true;
  if (/^0b[01](?:_?[01])*$/.test(value)) return true;
  if (/^[+-]?(?:0|[1-9](?:_?\d)*)$/.test(value)) return true;
  if (/^[+-]?(?:(?:0|[1-9](?:_?\d)*)\.\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?|(?:0|[1-9](?:_?\d)*)[eE][+-]?\d(?:_?\d)*)$/.test(value)) {
    return true;
  }
  return isValidTomlDateOrTime(value);
}

function isValidTomlDateOrTime(value: string): boolean {
  const dateTime = /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|([+-])(\d{2}):(\d{2}))?$/.exec(value);
  if (dateTime) {
    const [, year, month, day, hour, minute, second, , offsetHour, offsetMinute] = dateTime;
    return isValidTomlDate(year, month, day) && isValidTomlTime(hour, minute, second) &&
      (!offsetHour || (Number(offsetHour) <= 23 && Number(offsetMinute) <= 59));
  }
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (date) return isValidTomlDate(date[1], date[2], date[3]);
  const time = /^(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(value);
  return Boolean(time && isValidTomlTime(time[1], time[2], time[3]));
}

function isValidTomlDate(year: string, month: string, day: string): boolean {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 &&
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day);
}

function isValidTomlTime(hour: string, minute: string, second: string): boolean {
  return Number(hour) <= 23 && Number(minute) <= 59 && Number(second) <= 59;
}

function receiptEntryFor(
  adapter: HarnessAdapter,
  input: HarnessPlanInput,
  nativePath: string,
  entryId: string,
): HarnessReceiptEntry | undefined {
  if (!input.receipt) return undefined;
  try { validateReceiptIdentity(adapter, input, input.receipt); }
  catch (error) { if (entryId === 'mcp_servers.make_docs') return undefined; throw error; }
  if (input.receipt.entries.length !== 1) {
    throw new Error("This adapter expects one exact native entry receipt.");
  }
  const entry = input.receipt.entries[0];
  if (entry.path !== nativePath || entry.entryId !== entryId) {
    throw new Error("The harness receipt does not identify this exact native entry.");
  }
  if (entryId === "mcp_servers.make_docs" && typeof entry.value === "string") {
    try {
      const current = inspectCodex(readNativeContent(input.root, nativePath) ?? '');
      if (!current.value) return undefined;
      const proof = proveCodexOwnership(entry, current, semantic(current.value), input.mcpKeyValid === true, input.mcpRecord);
      if (!proof.recorded) return undefined;
      const value = { ...proof.recorded, env: { ...proof.recorded.env, keySha256: proof.report.legacyProof === 'reconstructed'
        ? semantic(current.value).env.keySha256
        : input.mcpRecord?.id === proof.recorded.env.id ? input.mcpRecord.keySha256 : null } } as unknown as NativeEntryValue;
      return { ...entry, value, entryFingerprint: rawFingerprintEntry(value) };
    } catch { return undefined; }
  }
  return entry;
}

function validateReceiptIdentity(
  adapter: HarnessAdapter,
  input: Pick<HarnessPlanInput, "method" | "scope">,
  receipt: HarnessAccessReceipt,
): void {
  if (
    (receipt.schemaVersion !== 1 && receipt.schemaVersion !== 2) ||
    receipt.adapterId !== adapter.id ||
    receipt.adapterVersion !== adapter.version ||
    receipt.harnessId !== adapter.harnessId ||
    receipt.connectionMethod !== input.method ||
    receipt.scope !== input.scope ||
    receipt.result !== "verified" ||
    receipt.verificationResult !== "passed" ||
    receipt.driftState !== "current" ||
    receipt.recoveryStatus !== "complete" ||
    !receipt.appliedVersion.trim() ||
    !Number.isFinite(Date.parse(receipt.verifiedAt)) ||
    receipt.entries.some(
      entry =>
        entry.ownership !== "make-docs" ||
        (rawFingerprintEntry(entry.value) !== entry.entryFingerprint &&
          !(receipt.connectionMethod === "mcp" && isRedactedMcpNativeValue(entry.value))) ||
        !/^[0-9a-f]{64}$/.test(entry.fileFingerprint),
    )
  ) {
    throw new Error("The harness receipt does not match this exact adapter, method, scope, and managed entry.");
  }
}

function receiptEntriesFromPlan(plan: HarnessAccessPlan): HarnessReceiptEntry[] {
  return plan.changes.map(change => {
    if (
      change.afterEntryValue === null ||
      !change.afterEntryFingerprint ||
      !change.afterFileFingerprint
    ) {
      throw new Error(`The reviewed plan has no verifiable result for ${change.path}.`);
    }
    const live = readNativeContent(plan.root, change.path);
    if (fingerprintFile(live) !== change.afterFileFingerprint) {
      throw new Error(`The applied native file does not match the reviewed result: ${change.path}.`);
    }
    return makeReceiptEntry(change.path, change.entryId, change.afterEntryValue, live, {
      beforeEntryFingerprint: change.beforeEntryFingerprint,
      beforeFileFingerprint: change.beforeFileFingerprint,
      beforeValue: change.beforeEntryValue,
      ...(change.originFileFingerprint !== undefined ? { originFileFingerprint: change.originFileFingerprint } : {}),
      ...(change.createdFolders !== undefined ? { createdFolders: change.createdFolders } : {}),
    });
  });
}

function verifyAgainstReceipt(
  adapter: HarnessAdapter,
  root: string,
  receipt: HarnessAccessReceipt,
): HarnessVerificationResult {
  const method = requireMethod(adapter, receipt.connectionMethod, receipt.scope);
  const verifiedEntries: HarnessReceiptEntry[] = [];
  try {
    for (const entry of receipt.entries) {
      const content = readNativeContent(root, entry.path);
      const inspected = inspectEntry(method.nativeFormat, content, entry.value);
      if (!inspected.exists || inspected.value === null) {
        return verification(adapter, method.id, receipt.scope, "missing", [], "The applied native entry is absent.");
      }
      if (fingerprintEntry(inspected.value) !== entry.entryFingerprint) {
        return verification(adapter, method.id, receipt.scope, "drifted", [], "The applied native entry differs from its receipt.");
      }
      verifiedEntries.push(makeReceiptEntry(entry.path, entry.entryId, inspected.value, content, entry));
    }
    return verification(adapter, method.id, receipt.scope, "current", verifiedEntries);
  } catch (error) {
    return verification(adapter, method.id, receipt.scope, "blocked", [], toMessage(error));
  }
}

function makeReceiptEntry(
  nativePath: string,
  entryId: string,
  value: NativeEntryValue,
  content: string | null,
  previous?: Pick<
    HarnessReceiptEntry,
    "beforeEntryFingerprint" | "beforeFileFingerprint" | "beforeValue" | "originFileFingerprint" | "createdFolders"
  >,
): HarnessReceiptEntry {
  if (entryId === "mcp_servers.make_docs" && typeof value === "string") value = inspectCodex(value).value;

  if (content === null) throw new Error(`Cannot record an absent native file: ${nativePath}.`);
  return {
    path: nativePath,
    entryId,
    ownership: "make-docs",
    beforeEntryFingerprint: previous?.beforeEntryFingerprint ?? null,
    beforeFileFingerprint: previous?.beforeFileFingerprint ?? null,
    beforeValue: previous?.beforeValue ?? null,
    entryFingerprint: fingerprintEntry(value),
    fileFingerprint: sha256(content),
    value,
    ...(previous?.originFileFingerprint !== undefined ? { originFileFingerprint: previous.originFileFingerprint } : {}),
    ...(previous?.createdFolders !== undefined ? { createdFolders: previous.createdFolders } : {}),
  };
}

function requireMethod(
  adapter: HarnessAdapter,
  methodId: HarnessMethodId,
  scope: HarnessScope,
): AnyMethodDefinition {
  const method: AnyMethodDefinition | undefined = adapter.methods.find(candidate => candidate.id === methodId) ??
    adapter.hookMethods.find(candidate => candidate.id === methodId);
  if (!method || !method.scopes.includes(scope)) {
    throw new Error(`${adapter.displayName} does not implement ${methodId} for ${scope} scope.`);
  }
  return method;
}

function assertSafeRoot(root: string): void {
  if (!path.isAbsolute(root)) throw new Error("A harness native-configuration root must be absolute.");
  const stat = lstatSync(root);
  if (stat.isSymbolicLink()) throw new Error("A harness native-configuration root must not be a symbolic link.");
  if (!stat.isDirectory()) throw new Error("A harness native-configuration root must be a directory.");
}

function assertNativePath(root: string, relativePath: string): void {
  if (!relativePath || path.isAbsolute(relativePath)) {
    throw new Error(`Harness native path must be relative: ${relativePath}.`);
  }
  assertManagedPathHasNoSymlinks(root, relativePath);
}

function readNativeContent(root: string, relativePath: string): string | null {
  assertNativePath(root, relativePath);
  const absolutePath = path.join(root, relativePath);
  const noFollow = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  let fd: number;
  try {
    fd = openSync(absolutePath, constants.O_RDONLY | noFollow);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    if ((error as NodeJS.ErrnoException).code === "ELOOP") {
      throw new Error(`Harness native file is a symbolic link: ${relativePath}.`);
    }
    throw error;
  }
  let bytes: Buffer;
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) {
      throw new Error(`Harness native path is not a regular file: ${relativePath}.`);
    }
    bytes = readFileSync(fd);
  } finally {
    closeSync(fd);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`Harness native file is not valid UTF-8: ${relativePath}.`);
  }
}

function isHookFormat(format: HarnessNativeFormat): boolean {
  return format === "claude-hooks-json" || format === "codex-hooks-json" || format === "copilot-hooks-file-json";
}

/** W35 R0 P7: true for a hook format whose whole file is the entry. */
function isOwnedHookFile(format: HarnessNativeFormat): boolean {
  return format === "copilot-hooks-file-json";
}

/** The folders above a native file that do not exist yet, from the root, each with forward slashes. It reads only. */
function missingParentFolders(root: string, relativePath: string): string[] {
  const missing: string[] = [];
  const segments = path.normalize(path.dirname(relativePath)).split(path.sep).filter(segment => segment && segment !== ".");
  let current = "";
  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    if (lstatSync(path.join(root, current), { throwIfNoEntry: false }) === undefined) missing.push(current);
  }
  return missing;
}

/**
 * W35 R0 P7: take out each folder that the first install made for an owned hook file, the deepest first, and only
 * a real folder that is empty now. A folder with any entry, a link, and a path outside the root stay.
 */
function removeCreatedFolders(root: string, folders: readonly string[] | undefined): void {
  for (const folder of [...(folders ?? [])].sort((left, right) => right.split("/").length - left.split("/").length)) {
    try {
      if (folder.split("/").some(segment => segment === "" || segment === "." || segment === "..")) continue;
      const absolute = path.join(root, folder);
      const stat = lstatSync(absolute, { throwIfNoEntry: false });
      if (!stat || stat.isSymbolicLink() || !stat.isDirectory() || readdirSync(absolute).length > 0) continue;
      rmdirSync(absolute);
    } catch { /* The folder stays. */ }
  }
}

/**
 * W35 R0 P6 (PRD 28 R-HARNESS-23): two files that the hook method refuses to change, because it could not give
 * them back byte for byte. It throws with the reason and the next step. A file that is absent passes.
 *
 * - A file that starts with a byte order mark. The reader of this module drops the mark, so a write would lose it.
 * - A file that its owner cannot write. A write would have to make it writable, and the person made it read-only.
 * - A file with more than one name, which is a hard link. A write puts a new file in the place of this name, so
 *   the other name would keep the old content, and the two would no longer be one file.
 */
function assertHookFileCanChange(root: string, relativePath: string): void {
  assertNativePath(root, relativePath);
  const absolutePath = path.join(root, relativePath);
  const noFollow = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  let fd: number;
  try {
    fd = openSync(absolutePath, constants.O_RDONLY | noFollow);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    if ((error as NodeJS.ErrnoException).code === "ELOOP") {
      throw new Error(`Harness native file is a symbolic link: ${relativePath}.`);
    }
    throw error;
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new Error(`Harness native path is not a regular file: ${relativePath}.`);
    const head = Buffer.alloc(3);
    const count = readSync(fd, head, 0, 3, 0);
    if (count === 3 && head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) {
      throw new Error(`The file ${relativePath} starts with a byte order mark. Make Docs does not change such a file, because it could not give it back byte for byte. Next: save the file as UTF-8 with no byte order mark, then run setup again.`);
    }
    if (stat.nlink > 1) {
      throw new Error(`The file ${relativePath} has ${stat.nlink} names: it is a hard link. Make Docs does not change such a file, because its other name would keep the old content. Next: make the file a file with one name, or add the hook entry by hand, then run setup again.`);
    }
    if ((stat.mode & 0o200) === 0) {
      throw new Error(`The file ${relativePath} is read-only. Make Docs does not make it writable. Next: make the file writable for its owner, then run setup again.`);
    }
  } finally {
    closeSync(fd);
  }
}

function writeNativeContent(
  root: string,
  relativePath: string,
  content: string | null,
  expectedBeforeFingerprint: string | null,
  /** `keepMode`: a file that exists keeps its permission bits. Only the hook method sets it. */
  options: { keepMode?: boolean } = {},
): void {
  assertNativePath(root, relativePath);
  const absolutePath = path.join(root, relativePath);
  if (content !== null) ensureNativeParent(root, relativePath);
  const parent = path.dirname(absolutePath);
  const guard = openParentGuard(parent);
  try {
    assertParentGuard(root, relativePath, guard);
    const liveBefore = readNativeContent(root, relativePath);
    if (fingerprintFile(liveBefore) !== expectedBeforeFingerprint) {
      throw new Error(`Native configuration changed immediately before replacement: ${relativePath}.`);
    }
    if (content === null) {
      if (liveBefore === null) return;
      const targetGuard = openTargetGuard(absolutePath, relativePath);
      try {
        prepareNativeMutationGuards(guard, targetGuard);
        harnessNativeMutationHookForTests?.({
          action: "remove",
          absolutePath,
          relativePath,
        });
        assertNativeMutationBoundary(root, relativePath, guard, targetGuard);
        unlinkSync(absolutePath);
        assertParentGuard(root, relativePath, guard);
        if (readNativeContent(root, relativePath) !== null) {
          throw new Error(`Harness native file still exists after removal: ${relativePath}.`);
        }
      } finally {
        closeTargetGuard(targetGuard);
      }
      return;
    }
    const temporary = path.join(
      parent,
      `.${path.basename(relativePath)}.${randomUUID()}.tmp`,
    );
    writeFileSync(temporary, content, { encoding: "utf8", flag: "wx", mode: 0o600 });
    try {
      // W35 R0 P6: the hook method keeps the permission bits of a file that exists. Each other method keeps its
      // rule: the new file has the mode 0600, because it can hold a connection key.
      if (options.keepMode && liveBefore !== null) {
        chmodSync(temporary, lstatSync(absolutePath).mode & 0o7777);
      }
      assertParentGuard(root, relativePath, guard);
      const finalBefore = readNativeContent(root, relativePath);
      if (fingerprintFile(finalBefore) !== expectedBeforeFingerprint) {
        throw new Error(
          `Native configuration changed immediately before replacement: ${relativePath}.`,
        );
      }
      const targetGuard = openTargetGuard(absolutePath, relativePath);
      try {
        prepareNativeMutationGuards(guard, targetGuard);
        harnessNativeMutationHookForTests?.({
          action: "replace",
          absolutePath,
          relativePath,
        });
        assertNativeMutationBoundary(root, relativePath, guard, targetGuard);
        platform.atomicReplace(temporary, absolutePath);
        assertParentGuard(root, relativePath, guard);
        if (fingerprintFile(readNativeContent(root, relativePath)) !== fingerprintFile(content)) {
          throw new Error(`Harness native file does not match the reviewed content: ${relativePath}.`);
        }
      } finally {
        closeTargetGuard(targetGuard);
      }
    } catch (error) {
      try {
        assertParentGuard(root, relativePath, guard);
        if (existsSync(temporary)) unlinkSync(temporary);
      } catch {
        // A replaced parent is unsafe to traverse for cleanup. The temporary
        // file stays in the original reviewed directory for manual recovery.
      }
      throw error;
    }
  } finally {
    if (guard.fd !== null) closeSync(guard.fd);
  }
}

interface ParentGuard {
  fd: number | null;
  path: string;
  guard: FileMutationGuard;
  objectIdentity: NativeObjectIdentity;
}

type TargetGuard =
  | { exists: false }
  | {
      exists: true;
      fd: number | null;
      guard: FileMutationGuard;
      objectIdentity: NativeObjectIdentity;
    };

interface NativeObjectIdentity {
  device: bigint;
  inode: bigint;
  mode: bigint;
  size: bigint;
  birthtimeNs: bigint;
  ctimeNs: bigint;
}

function captureNativeObjectIdentity(stats: BigIntStats): NativeObjectIdentity {
  return {
    device: stats.dev,
    inode: stats.ino,
    mode: stats.mode,
    size: stats.size,
    birthtimeNs: stats.birthtimeNs,
    ctimeNs: stats.ctimeNs,
  };
}

function matchesNativeObjectIdentity(
  stats: BigIntStats,
  identity: NativeObjectIdentity,
): boolean {
  if (identity.device !== 0n || identity.inode !== 0n) {
    return stats.dev === identity.device && stats.ino === identity.inode;
  }
  const stableBirth = identity.birthtimeNs > 0n && stats.birthtimeNs > 0n;
  return stats.mode === identity.mode && stats.size === identity.size &&
    (stableBirth ? stats.birthtimeNs === identity.birthtimeNs : stats.ctimeNs === identity.ctimeNs);
}

function ensureNativeParent(root: string, relativePath: string): void {
  const parentRelative = path.dirname(relativePath);
  if (parentRelative === ".") return;
  let current = root;
  for (const segment of path.normalize(parentRelative).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    try {
      mkdirSync(current, { mode: 0o700 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    assertManagedPathHasNoSymlinks(root, path.relative(root, current));
    const stat = lstatSync(current);
    if (!stat.isDirectory()) {
      throw new Error(`Harness native parent is not a directory: ${path.relative(root, current)}.`);
    }
  }
}

function openParentGuard(parent: string): ParentGuard {
  const noFollow = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  const directory = typeof constants.O_DIRECTORY === "number" ? constants.O_DIRECTORY : 0;
  const fd = openSync(parent, constants.O_RDONLY | noFollow | directory);
  const stat = fstatSync(fd);
  if (!stat.isDirectory()) {
    closeSync(fd);
    throw new Error("Harness native parent is not a directory.");
  }
  return {
    fd,
    path: parent,
    guard: platform.captureFileGuard(stat, "directory"),
    objectIdentity: captureNativeObjectIdentity(fstatSync(fd, { bigint: true })),
  };
}

function assertParentGuard(root: string, relativePath: string, guard: ParentGuard): void {
  assertNativePath(root, relativePath);
  const descriptor = guard.fd === null ? null : fstatSync(guard.fd);
  const descriptorIdentity = guard.fd === null ? null : fstatSync(guard.fd, { bigint: true });
  const live = lstatSync(guard.path);
  const liveIdentity = lstatSync(guard.path, { bigint: true });
  if (
    live.isSymbolicLink() ||
    !live.isDirectory() ||
    !platform.matchesFileGuard(live, guard.guard) ||
    !matchesNativeObjectIdentity(liveIdentity, guard.objectIdentity) ||
    (descriptorIdentity !== null &&
      !matchesNativeObjectIdentity(descriptorIdentity, guard.objectIdentity)) ||
    (descriptor !== null && !platform.matchesFileGuard(descriptor, guard.guard))
  ) {
    throw new Error(`Harness native parent changed after review: ${relativePath}.`);
  }
}

function openTargetGuard(absolutePath: string, relativePath: string): TargetGuard {
  const noFollow = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  let fd: number;
  try {
    fd = openSync(absolutePath, constants.O_RDONLY | noFollow);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { exists: false };
    if ((error as NodeJS.ErrnoException).code === "ELOOP") {
      throw new Error(`Harness native file is a symbolic link: ${relativePath}.`);
    }
    throw error;
  }
  try {
    const descriptor = fstatSync(fd);
    const live = lstatSync(absolutePath);
    if (
      !descriptor.isFile() ||
      live.isSymbolicLink() ||
      !live.isFile() ||
      !platform.sameFileObject(descriptor, live, "file")
    ) {
      throw new Error(`Harness native target changed after review: ${relativePath}.`);
    }
    return {
      exists: true,
      fd,
      guard: platform.captureFileGuard(descriptor, "file"),
      objectIdentity: captureNativeObjectIdentity(fstatSync(fd, { bigint: true })),
    };
  } catch (error) {
    closeSync(fd);
    throw error;
  }
}

function closeTargetGuard(guard: TargetGuard): void {
  if (guard.exists && guard.fd !== null) {
    closeSync(guard.fd);
    guard.fd = null;
  }
}

function prepareNativeMutationGuards(parentGuard: ParentGuard, targetGuard: TargetGuard): void {
  if (platform.canMutateOpenPaths) return;
  closeTargetGuard(targetGuard);
  if (parentGuard.fd !== null) {
    closeSync(parentGuard.fd);
    parentGuard.fd = null;
  }
}

function assertNativeMutationBoundary(
  root: string,
  relativePath: string,
  parentGuard: ParentGuard,
  targetGuard: TargetGuard,
): void {
  // Keep this check next to rename/unlink. Node does not expose renameat or
  // unlinkat, so the open descriptors prove that both reviewed path objects
  // still name the same directory and target at the last available boundary.
  assertParentGuard(root, relativePath, parentGuard);
  const absolutePath = path.join(root, relativePath);
  if (!targetGuard.exists) {
    try {
      lstatSync(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    throw new Error(`Harness native target changed after review: ${relativePath}.`);
  }
  const descriptor = targetGuard.fd === null ? null : fstatSync(targetGuard.fd);
  const descriptorIdentity = targetGuard.fd === null
    ? null
    : fstatSync(targetGuard.fd, { bigint: true });
  let live: ReturnType<typeof lstatSync>;
  let liveIdentity: BigIntStats;
  try {
    live = lstatSync(absolutePath);
    liveIdentity = lstatSync(absolutePath, { bigint: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Harness native target changed after review: ${relativePath}.`);
    }
    throw error;
  }
  if (
    (descriptor !== null && (!descriptor.isFile() || !platform.matchesFileGuard(descriptor, targetGuard.guard))) ||
    (descriptorIdentity !== null &&
      !matchesNativeObjectIdentity(descriptorIdentity, targetGuard.objectIdentity)) ||
    live.isSymbolicLink() ||
    !live.isFile() ||
    !platform.matchesFileGuard(live, targetGuard.guard) ||
    !matchesNativeObjectIdentity(liveIdentity, targetGuard.objectIdentity)
  ) {
    throw new Error(`Harness native target changed after review: ${relativePath}.`);
  }
}

function blockedChange(
  desired: DesiredEntry,
  beforeContent: string | null,
  beforeEntryFingerprint: string | null,
  reason: string,
): HarnessNativeChange {
  return {
    path: desired.path,
    entryId: desired.entryId,
    action: "none",
    ownership: "unverified",
    beforeFileFingerprint: fingerprintFile(beforeContent),
    afterFileFingerprint: fingerprintFile(beforeContent),
    beforeEntryValue: null,
    beforeEntryFingerprint,
    afterEntryFingerprint: null,
    afterEntryValue: null,
    blockedReason: reason,
  };
}

function verification(
  adapter: HarnessAdapter,
  connectionMethod: HarnessMethodId,
  scope: HarnessScope,
  state: HarnessVerificationResult["state"],
  entries: readonly HarnessReceiptEntry[],
  reason?: string,
): HarnessVerificationResult {
  return {
    adapterId: adapter.id,
    adapterVersion: adapter.version,
    harnessId: adapter.harnessId,
    connectionMethod,
    scope,
    state,
    entries,
    ...(reason ? { reason } : {}),
  };
}

function sealPlan(plan: HarnessAccessPlan): HarnessAccessPlan {
  const reviewFingerprint = planFingerprint(plan);
  return { ...plan, reviewFingerprint };
}

function planFingerprint(plan: HarnessAccessPlan): string {
  const { reviewFingerprint: _ignored, ...reviewed } = plan;
  return sha256(JSON.stringify(reviewed));
}

function assertReviewFingerprint(plan: HarnessAccessPlan): void {
  if (plan.reviewFingerprint !== planFingerprint(plan)) {
    throw new Error("The harness access plan changed after review.");
  }
}

function assertPlanForAdapter(
  adapter: HarnessAdapter,
  plan: HarnessAccessPlan,
  kind: HarnessAccessPlan["kind"],
): void {
  if (
    plan.schemaVersion !== 1 ||
    plan.kind !== kind ||
    plan.adapterId !== adapter.id ||
    plan.adapterVersion !== adapter.version ||
    plan.harnessId !== adapter.harnessId
  ) {
    throw new Error("The harness access plan does not belong to this adapter and action.");
  }
  assertSafeRoot(plan.root);
}

function validateExecutableIdentity(executable: VerifiedExecutableIdentity): void {
  if (
    executable.kind !== "make-docs" ||
    !path.isAbsolute(executable.path) ||
    !/^[0-9a-f]{64}$/.test(executable.sha256) ||
    !Number.isSafeInteger(executable.size) ||
    executable.size < 1 ||
    executable.productMarker !== "@brucewaynedecoy/make-docs:package-bin" ||
    executable.packageName !== "@brucewaynedecoy/make-docs" ||
    !executable.packageVersion.trim() ||
    !path.isAbsolute(executable.packageRoot) ||
    !executable.binRelativePath
  ) {
    throw new Error("The adapter needs a verified Make Docs executable identity.");
  }
  const stat = lstatSync(executable.path);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error("The verified Make Docs executable is no longer a regular file.");
  }
  const bytes = readFileSync(executable.path);
  if (bytes.byteLength !== executable.size || sha256(bytes) !== executable.sha256) {
    throw new Error("The verified Make Docs executable changed after verification.");
  }
  const verified = reverifyMakeDocsExecutableIdentity(executable);
  if (
    verified.productMarker !== executable.productMarker ||
    verified.packageName !== executable.packageName ||
    verified.packageVersion !== executable.packageVersion ||
    verified.packageRoot !== executable.packageRoot ||
    verified.binRelativePath !== executable.binRelativePath
  ) {
    throw new Error("The verified Make Docs package identity changed after verification.");
  }
}

function parseJsonObject(content: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch (error) {
    throw new Error(`The native JSON file is malformed: ${toMessage(error)}`);
  }
  if (!isRecord(value)) throw new Error("The native JSON root is not an object.");
  return value;
}

function asNativeValue(value: unknown): NativeEntryValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) return value;
  if (Array.isArray(value)) return value.map(asNativeValue);
  if (isRecord(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, asNativeValue(child)]));
  }
  throw new Error("The native entry contains a value that JSON cannot preserve.");
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function fingerprintFile(content: string | null): string | null {
  return content === null ? null : sha256(content);
}

function indexesOf(content: string, token: string): number[] {
  const indexes: number[] = [];
  let offset = 0;
  while (offset < content.length) {
    const index = content.indexOf(token, offset);
    if (index === -1) break;
    indexes.push(index);
    offset = index + token.length;
  }
  return indexes;
}

function tomlString(value: string): string {
  return JSON.stringify(value);
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Read the profile that a person added to the launch arguments by hand. The arguments must be exactly
 * `mcp --profile <name>` with a name that this version serves. Every other form gives null.
 */
function mcpProfileOfEntry(value: unknown): McpServerProfile | null {
  let args: unknown;
  try { args = typeof value === "string" ? semantic(value).args : isRecord(value) ? value.args : null; }
  catch { return null; }
  if (!Array.isArray(args) || args.length !== 3 || args[0] !== "mcp" || args[1] !== "--profile") return null;
  return MCP_SERVER_PROFILES.find(profile => profile === args[2]) ?? null;
}

/** True when the Make Docs entry of Codex exists and its `args` statement is missing. */
function codexMcpArgsMissing(format: HarnessNativeFormat, content: string | null): boolean {
  if (format !== "codex-mcp-toml" || !content) return false;
  try {
    const entry = inspectCodex(content);
    return entry.exists && entry.table.args === undefined;
  } catch { return false; }
}

function readNativeMcpProfile(format: HarnessNativeFormat, content: string | null): McpServerProfile | null {
  if (!content) return null;
  try { return mcpProfileOfEntry(inspectEntry(format, content, {}).value); }
  catch { return null; }
}

/**
 * The profile is the only launch change that a person can make by hand: add one, change it, or take it away.
 * With the recorded arguments put back, the entry must have the fingerprint of its receipt: command, env, and
 * every other field are as recorded. A receipt holds no key, so the fingerprint is the proof. A reviewed key
 * change may differ in the key only.
 */
function sameMcpEntryExceptProfile(inspected: NativeEntryValue | null, recorded: HarnessReceiptEntry, keyChangeReviewed: boolean): boolean {
  if (!isRecord(inspected) || !isRecord(recorded.value)) return false;
  const profileOrPlain = (value: unknown) => {
    const args = isRecord(value) ? value.args : null;
    return mcpProfileOfEntry(value) !== null || (Array.isArray(args) && args.length === 1 && args[0] === "mcp");
  };
  if (!profileOrPlain(inspected) || !profileOrPlain(recorded.value)) return false;
  const asRecorded = { ...inspected, args: (recorded.value as Record<string, NativeEntryValue>).args } as NativeEntryValue;
  return fingerprintEntry(asRecorded) === recorded.entryFingerprint || (keyChangeReviewed && sameMcpNonKeyFields(asRecorded, recorded.value));
}

/** Key repair never authorizes a change to the recorded launch or other settings. */
function sameMcpNonKeyFields(left: unknown, right: unknown): boolean {
  function strip(value: unknown): unknown {
    if (typeof value === "string") return value.replace(/^MAKE_DOCS_MCP_CONNECTION_(?:ID|KEY)\s*=.*\n?/gm, "");
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    const copy = structuredClone(value) as Record<string, unknown>;
    if (copy.env && typeof copy.env === "object") {
      delete (copy.env as Record<string, unknown>).MAKE_DOCS_MCP_CONNECTION_ID;
      delete (copy.env as Record<string, unknown>).MAKE_DOCS_MCP_CONNECTION_KEY;
    }
    return copy;
  }
  return canonicalJson(strip(left) as NativeEntryValue) === canonicalJson(strip(right) as NativeEntryValue);
}

/** Read the entry presence without minting a candidate connection. */
export function nativeMcpEntryMissing(adapter: HarnessAdapter, root: string): boolean {
  const method = requireMethod(adapter, "mcp", "machine");
  assertSafeRoot(root);
  const file = method.nativeFile("machine");
  assertNativePath(root, file);
  try { return !inspectEntry(method.nativeFormat, readNativeContent(root, file), {}).exists; }
  catch { return false; }
}

/** Classify a blocked native entry without mistaking a missing slot for launch drift. */
export function nativeMcpEntryBlockReason(
  adapter: HarnessAdapter,
  root: string,
  receipt: HarnessAccessReceipt | null,
): "launch-changed" | "malformed" | null {
  const method = requireMethod(adapter, "mcp", "machine");
  assertSafeRoot(root);
  const file = method.nativeFile("machine");
  assertNativePath(root, file);
  try {
    const inspected = inspectEntry(method.nativeFormat, readNativeContent(root, file), {});
    if (!inspected.exists || !receipt) return null;
    function launch(value: NativeEntryValue | null): unknown {
      if (typeof value === "string") return Object.fromEntries(
        [...value.matchAll(/^(command|args)\s*=\s*(.*)$/gm)].map(match => {
          try { return [match[1]!, JSON.parse(match[2]!)]; }
          catch { return [match[1]!, match[2]!.trim()]; }
        }),
      );
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      return [value.command ?? null, value.args ?? null];
    }
    const recorded = receipt.entries.find(entry => entry.path === file && method.ownedEntries.includes(entry.entryId));
    return recorded && JSON.stringify(launch(inspected.value)) !== JSON.stringify(launch(recorded.value)) ? "launch-changed" : null;
  } catch (error) {
    return /malformed/i.test(toMessage(error)) ? "malformed" : null;
  }
}

function planCodexAccess(adapter: HarnessAdapter, input: HarnessPlanInput, desired: DesiredEntry, before: string | null): HarnessAccessPlan {
  const file = path.resolve(input.root, desired.path);
  const invocation = codexSetupInvocation(input.executable);
  let entryState: NonNullable<HarnessAccessPlan['entryState']> = 'missing';
  let entryLine: number | null = null;
  let report: HarnessAccessPlan['codexOwnership'];
  let change: HarnessNativeChange;
  let state: HarnessAccessPlan['state'] = 'blocked';
  let nextAction = '';
  try {
    const current = inspectCodex(before ?? ''); entryLine = current.line;
    let entry: HarnessReceiptEntry | undefined;
    if (input.receipt) {
      try {
        validateReceiptIdentity(adapter, input, input.receipt);
        const candidate = input.receipt.entries[0];
        if (input.receipt.entries.length === 1 && candidate.path === desired.path && candidate.entryId === desired.entryId) entry = candidate;
      } catch { /* No receipt identity: use the independent key proof only. */ }
    }
    const proof = proveCodexOwnership(entry, current, semantic(desired.value), input.mcpKeyValid === true, input.mcpRecord);
    report = proof.report;
    if (input.receipt && !entry || input.receiptUnreadable) report = { ...report, receiptState: 'receipt-unreadable', ...(typeof input.receipt?.entries[0]?.value === 'string' || input.legacyReceiptUnreadable ? { legacyProof: 'unreadable' as const } : {}) };
    const trusted = report.receiptIdentity || input.mcpKeyValid === true;
    // The field permission holds the profile rule: with no valid key, arguments that differ from the receipt
    // are not permitted (see proveCodexOwnership).
    const protectedLaunch = !report.fieldPermission.command || !report.fieldPermission.args;
    const replace = input.replaceMcpEntry === true;
    if (current.exists && ((!trusted && !replace) || (trusted && protectedLaunch && !replace))) {
      entryState = trusted ? 'owned-user-changed' : 'untrusted';
      state = trusted ? 'drifted' : 'blocked';
      const location = `${file}${entryLine ? ` (line ${entryLine})` : ''}`;
      nextAction = entryState === 'untrusted'
        ? `The Make Docs entry in ${location} was not made by this Make Docs Store. Setup did not change it. To replace it with a new key, run ${replaceMcpEntryCommand(invocation, 'codex', true)} and approve the change. ${REPLACE_WITHOUT_TERMINAL}`
        : input.mcpKeyValid
          ? `The Make Docs entry in ${location} runs a different command than setup expects. Setup left it as is. To let setup replace that command, run ${replaceMcpEntryCommand(invocation, 'codex', false)} and approve the change. ${REPLACE_WITHOUT_TERMINAL}`
          : `The Make Docs entry in ${location} runs a different command than setup expects, and its key does not work with this Make Docs Store (${({ "not-in-this-store": "it is not known to this Store", "other-harness": "it belongs to another tool\'s entry", inactive: "it was turned off", unreadable: "it is missing or not readable" } as Record<string,string>)[input.mcpKeyReason ?? "unreadable"] ?? "it is missing or not readable"}). Setup did not write a key into a command it does not control, and changed nothing. To replace the command and get a new key, run ${replaceMcpEntryCommand(invocation, 'codex', true)} and approve the change. ${REPLACE_WITHOUT_TERMINAL}`;
      change = blockedChange(desired, before, current.exists ? fingerprintEntry(current.value) : null, nextAction);
    } else if (current.exists && report.receiptIdentity && report.fieldIntegrity.key === 'changed' && !input.mcpKeyValid && !input.mcpConnection) {
      state = 'drifted'; entryState = 'update'; nextAction = `The key in ${file} differs from its receipt. Run ${invocation} setup system to review its current Store key.`;
      change = blockedChange(desired, before, fingerprintEntry(current.value), nextAction);
    } else {
      const equal = current.exists && fingerprintEntry(current.value) === fingerprintEntry(desired.value);
      const after = equal ? before! : editCodex(before, String(desired.value));
      state = equal ? 'current' : current.exists ? 'drifted' : 'missing';
      entryState = equal ? 'current' : current.exists ? 'update' : 'missing';
      change = { path: desired.path, entryId: desired.entryId, action: equal ? 'none' : before === null ? 'create' : 'update', ownership: current.exists ? 'make-docs-owned' : 'missing', beforeFileFingerprint: fingerprintFile(before), afterFileFingerprint: fingerprintFile(after), beforeEntryValue: current.value, beforeEntryFingerprint: current.exists ? fingerprintEntry(current.value) : null, afterEntryValue: desired.value, afterEntryFingerprint: fingerprintEntry(desired.value) };
      // An entry that equals the desired entry can still differ from its receipt: a person changed the profile by
      // hand and setup keeps that, or Codex wrote the same entry in another form.
      const recordedProfile = entry ? mcpProfileOfEntry(entry.value) : null, currentProfile = mcpProfileOfEntry(current.value);
      nextAction = !equal ? 'Review and approve this exact native-file change.'
        : entry && currentProfile !== recordedProfile
          ? currentProfile
            ? `The Make Docs entry in ${file} has the launch argument --profile ${currentProfile}, which a person added. Setup keeps it. It still works. No change is needed.`
            : `A person removed the launch argument --profile ${recordedProfile} from the Make Docs entry in ${file}. Setup keeps the entry as it is. It still works. No change is needed.`
          : `Codex rewrote the Make Docs entry in ${file}. It still works. No change is needed.`;
    }
  } catch (error) {
    const e = error as CodexInspectionError;
    entryState = e instanceof CodexInspectionError ? e.state : 'unsupported'; entryLine = e instanceof CodexInspectionError ? e.line : null;
    nextAction = entryState === 'malformed'
      ? `${file} is not valid TOML (line ${entryLine}: ${e.problem}). Setup did not change it. Fix the file, then run setup again.`
      : `The Make Docs entry in ${file} uses a form setup cannot edit safely (line ${entryLine ?? 'unknown'}: ${e.problem ?? 'source span could not be verified'}). Setup did not change it. Rewrite it as a [mcp_servers.make_docs] table, then run setup again.`;
    change = blockedChange(desired, before, null, nextAction);
  }
  return sealPlan({ schemaVersion: 1, kind: 'apply', adapterId: adapter.id, adapterVersion: adapter.version, harnessId: adapter.harnessId, connectionMethod: input.method, scope: input.scope, root: path.normalize(input.root), executable: input.executable, state, changes: [change], entryState, entryLine, ...(report ? { codexOwnership: report } : {}), ...(input.replaceMcpEntry ? { replaceMcpEntry: true } : {}), reviewFingerprint: '', nextAction });
}
