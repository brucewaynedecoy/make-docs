import { commandPathWord, projectFolderNextAction } from "../../project-folder-next-action";
import { makeDocsInvocation } from "../../self/invocation";
import { assertInstalledAssetsCompatible, classifyInstalledAssets, installedAssetRecovery, installedAssetsNextAction } from "../installed-assets";
import { existsSync, lstatSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { registerSkillAdoptionRecovery } from "../../skills-adoption";
import { previewInstallationCheckoutRelease, applyInstallationCheckoutRelease, readInstallationStatus, readProjectRegisterList, recoverInstallationOperation, preparePlannedFileChange, sealInstallationOperation, withInstallationOperation, previewInstallationCheckoutMove, applyInstallationCheckoutMove, registerSeparateInstallationCheckout } from "../../store/installation-state";
import { z } from "zod";
import {
  PROJECT_READ_ACCESS,
  PROJECT_WRITE_ACCESS,
  STORE_READ_PROJECT_READ_ACCESS,
  STORE_WRITE_PROJECT_READ_ACCESS,
  STORE_WRITE_PROJECT_WRITE_ACCESS,
} from "../access";
import {
  getManifestFileHash,
  loadManifest,
  MANIFEST_RELATIVE_PATH,
  writeManifest,
} from "../../manifest";
import {
  assertLifecyclePlanSnapshotCurrent,
  createLifecycleMutationReceipt,
  createLifecyclePlanSnapshot,
} from "../../lifecycle-plan";
import { parseManagedBlock, upsertManagedBlock } from "../../managed-block";
import {
  createProjectSurfaceRouterAssets,
  createRouterOwnershipManifestEntry,
} from "../../project-projection";
import { resolveInstallProfile } from "../../profile";
import { getConfiguredRouterPaths } from "../../router-paths";
import type { LifecycleMutationReceipt, PlannedAction } from "../../types";
import { HARNESS_TO_INSTRUCTION } from "../../types";
import { assertManagedPathHasNoSymlinks, relativePathToTarget, writeTextFile } from "../../utils";
import {
  planMigrationRoutingSurface,
} from "../../migration";
import {
  validateProjectPathHygiene,
  repairProjectPathHygiene,
  type PathHygieneValidationResult,
} from "../../path-hygiene";
import type { OperationDefinition } from "../registry";
import { OperationError, type JsonValue } from "../types";

const inputSchema = z.object({
  surface: z.enum(["archive", "artifacts", "assets"]),
  targetRoot: z.string().min(1).optional(),
}).strict();

const pathHygieneInputSchema = z.object({
  scope: z.enum(["content", "managed"]).optional(),
  paths: z.array(z.string().min(1)).min(1).optional(),
  targetRoot: z.string().min(1).optional(),
  manifest: z.string().min(1).optional(),
  includeSkills: z.boolean().optional(),
  allowCommentToken: z.string().min(1).optional(),
}).strict();

export interface ProjectSurfaceEnsureOutput {
  schemaVersion: 1;
  targetRoot: string;
  surface: "archive" | "artifacts" | "assets";
  ensuredPath: string;
  contentDestination: string;
  contentDestinationExists: boolean;
  dryRun: boolean;
  plan: { snapshotId: string; actions: PlannedAction[] };
  receipt: LifecycleMutationReceipt | null;
}

export type ProjectPathHygieneValidateOutput = PathHygieneValidationResult;

const stateStatusInput = z.object({ targetRoot: z.string().min(1).optional() }).strict();
const projectListInput = z.object({ targetRoot: z.string().min(1).optional() }).strict();
const stateRecoverInput = z.object({
  targetRoot: z.string().min(1).optional(),
  operationId: z.string().min(1),
  mode: z.enum(["resume", "rollback"]),
}).strict();
const checkoutMovePreviewInput = z.object({
  targetRoot: z.string().min(1).optional(),
  sourceCheckoutId: z.string().min(1).optional(),
}).strict();
const checkoutMoveApplyInput = z.object({
  targetRoot: z.string().min(1).optional(),
  sourceCheckoutId: z.string().min(1),
  sourceRoot: z.string().min(1).optional(),
  source: z.object({kind:z.literal("released"),releaseId:z.string().min(1)}).strict().optional(),
  reviewDigest: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
const checkoutReleaseApplyInput = z.object({targetRoot:z.string().min(1).optional(),checkoutId:z.string().min(1),reviewDigest:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
const checkoutRegisterApplyInput = z.object({
  targetRoot: z.string().min(1).optional(),
  reviewDigest: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export const projectOperations: OperationDefinition[] = [{
  id: "project.checkout-release.preview",
  mcp: {profiles:["setup"],defaultExposure:"deferred"},
  summary: "Review releasing one foreign path lookup while keeping every project record.",
  mutates:"read",access:STORE_READ_PROJECT_READ_ACCESS,status:"active",inputSchema:projectListInput,
  handler(rawInput,context) {const input=projectListInput.parse(rawInput);return previewInstallationCheckoutRelease(path.resolve(input.targetRoot??context.cwd),context.storeRoot,context.route);},
}, {
  id: "project.checkout-release.apply",
  mcp: {profiles:["setup"],defaultExposure:"deferred"},
  summary: "Release one reviewed path lookup; keep all identities, records and files.",
  mutates:"write",access:STORE_WRITE_PROJECT_READ_ACCESS,status:"active",inputSchema:checkoutReleaseApplyInput,
  handler(rawInput,context) {const input=checkoutReleaseApplyInput.parse(rawInput);return applyInstallationCheckoutRelease(path.resolve(input.targetRoot??context.cwd),input.checkoutId,input.reviewDigest,context.storeRoot,{route:context.route,dryRun:context.dryRun});},
}, {
  id: "project.checkout-register.preview",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Review a new checkout ID for an existing project without changing files or Store rows.",
  mutates: "read",
  access: STORE_READ_PROJECT_READ_ACCESS,
  status: "active",
  inputSchema: z.object({targetRoot: z.string().min(1).optional()}).strict(),
  handler(rawInput, context) {
    const input = z.object({targetRoot: z.string().min(1).optional()}).strict().parse(rawInput);
    return previewInstallationCheckoutMove(path.resolve(input.targetRoot ?? context.cwd), undefined, context.storeRoot);
  },
}, {
  id: "project.checkout-register.apply",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Register a distinct reviewed checkout ID for a managed project install.",
  mutates: "write",
  access: STORE_WRITE_PROJECT_WRITE_ACCESS,
  status: "active",
  inputSchema: checkoutRegisterApplyInput,
  async handler(rawInput, context) {
    const input = checkoutRegisterApplyInput.parse(rawInput);
    if (context.dryRun) return previewInstallationCheckoutMove(path.resolve(input.targetRoot ?? context.cwd), undefined, context.storeRoot);
    const root = path.resolve(input.targetRoot ?? context.cwd);
    const result = registerSeparateInstallationCheckout(root, input.reviewDigest, context.storeRoot);
    const { isMachineSetupCurrent } = await import("../../setup-system");
    if (await isMachineSetupCurrent(root, context.storeRoot)) result.nextAction += " Your machine setup is reused.";
    return result;
  },
}, {
  id: "project.checkout-move.preview",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Review saved checkout paths and target ownership without changing Store or project files.",
  mutates: "read",
  access: STORE_READ_PROJECT_READ_ACCESS,
  status: "active",
  inputSchema: checkoutMovePreviewInput,
  handler(rawInput, context) {
    const input = checkoutMovePreviewInput.parse(rawInput);
    return previewInstallationCheckoutMove(path.resolve(input.targetRoot ?? context.cwd), input.sourceCheckoutId, context.storeRoot);
  },
}, {
  id: "project.checkout-move.apply",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Move one reviewed checkout binding in the Store. Project files stay unchanged.",
  mutates: "write",
  access: STORE_WRITE_PROJECT_READ_ACCESS,
  status: "active",
  inputSchema: checkoutMoveApplyInput,
  handler(rawInput, context) {
    const input = checkoutMoveApplyInput.parse(rawInput);
    if(Boolean(input.sourceRoot)===Boolean(input.source)) throw new OperationError("Give exactly one of sourceRoot or a typed released source.");
    if (context.dryRun) return previewInstallationCheckoutMove(path.resolve(input.targetRoot ?? context.cwd), input.sourceCheckoutId, context.storeRoot);
    return applyInstallationCheckoutMove(path.resolve(input.targetRoot ?? context.cwd), input.sourceCheckoutId, input.source ?? input.sourceRoot!, input.reviewDigest, context.storeRoot);
  },
}, {
  id: "project.state.status",
  mcp: { profiles: ["core", "setup"], defaultExposure: "eager" },
  summary: "Read installation state and the next safe action from the global Store.",
  mutates: "read",
  access: STORE_READ_PROJECT_READ_ACCESS,
  status: "active",
  inputSchema: stateStatusInput,
  handler(rawInput, context) {
    const input = stateStatusInput.parse(rawInput);
    registerSkillAdoptionRecovery();
    const root = path.resolve(input.targetRoot ?? context.cwd);
    const status = readInstallationStatus(root, context.storeRoot);
    const manifest = "installationVersion" in status && typeof status.installationVersion === "string" && !("ledgerDefect" in status && status.ledgerDefect) ? loadManifest(root, context.storeRoot) : null;
    if (!manifest) return status;
    const installedAssets = classifyInstalledAssets(root, manifest);
    // "No recovery is required" is true for the Store record only. Files from another version still need a step.
    const nextAction = status.status === "ready" ? installedAssetsNextAction(root, manifest, installedAssets) : null;
    return { ...status, ...(nextAction ? { nextAction } : {}), installedAssets };
  },
}, {
  id: "project.register.list",
  mcp: { profiles: ["core"], defaultExposure: "deferred" },
  summary: "List every project that the Store knows, with its name, ID, checkouts, and missing checkout folders.",
  mutates: "read",
  access: STORE_READ_PROJECT_READ_ACCESS,
  status: "active",
  inputSchema: projectListInput,
  handler(rawInput, context) {
    const input = projectListInput.parse(rawInput);
    return readProjectRegisterList(path.resolve(input.targetRoot ?? context.cwd), context.storeRoot) as unknown as JsonValue;
  },
}, {
  id: "project.state.recover",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Resume or roll back one verified pending installation operation.",
  mutates: "write",
  access: STORE_WRITE_PROJECT_WRITE_ACCESS,
  status: "active",
  inputSchema: stateRecoverInput,
  handler(rawInput, context) {
    const input = stateRecoverInput.parse(rawInput);
    registerSkillAdoptionRecovery();
    return recoverInstallationOperation(path.resolve(input.targetRoot ?? context.cwd), input.operationId, input.mode, context.dryRun);
  },
}, {
  id: "project.surface.ensure",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Ensure one selected project support surface and its configured routers.",
  mutates: "write",
  access: STORE_WRITE_PROJECT_WRITE_ACCESS,
  status: "active",
  inputSchema,
  handler(rawInput, context) {
    const input = inputSchema.parse(rawInput);
    const targetRoot = path.resolve(input.targetRoot ?? context.cwd);
    const manifest = loadManifest(targetRoot);
    if (!manifest?.projectId || !manifest.resourceProjection || !manifest.routerOwnership) {
      throw new OperationError(
        "This project does not have verified installation evidence in the Store. Run `make-docs setup reconfigure` before you ensure a project surface.",
      );
    }
    const profile = resolveInstallProfile(manifest.selections);
    const missingConfiguredRouters = manifest.routerOwnership.configuredHarnesses
      .flatMap((harness) => {
        const instructionKind = HARNESS_TO_INSTRUCTION[harness];
        return getConfiguredRouterPaths(profile, instructionKind);
      })
      .filter((relativePath) =>
        manifest.routerOwnership!.routers[relativePath]?.routerClass !== "bootstrap"
      );
    if (missingConfiguredRouters.length > 0) {
      throw new OperationError(
        `Configured router repair is required before a project surface can be ensured: ${missingConfiguredRouters.join(", ")}. Run \`make-docs setup reconfigure\` first.`,
      );
    }
    assertInstalledAssetsCompatible(targetRoot, manifest);
    const actions: PlannedAction[] = [];
    const surfaceAction = planMigrationRoutingSurface(targetRoot, input.surface);
    const surfaceRouterAssets = createProjectSurfaceRouterAssets(
      profile,
      input.surface,
    );
    const surfaceRouterPaths = new Set(
      surfaceRouterAssets.map((asset) => asset.relativePath),
    );
    actions.push(surfaceAction);
    for (const entry of Object.values(manifest.routerOwnership!.routers)) {
      if (entry.routerClass !== "bootstrap") continue;
      const relativePath = entry.relativePath;
      if (surfaceRouterPaths.has(relativePath)) continue;
      assertManagedPathHasNoSymlinks(targetRoot, relativePath);
      actions.push({ type: "noop", disposition: "preserve", relativePath, reason: "Configured router is valid and unchanged." });
    }
    const surfaceRouterActions: PlannedAction[] = [];
    const expectedRouterClass = "on-demand-surface";
    for (const asset of surfaceRouterAssets) {
      assertManagedPathHasNoSymlinks(targetRoot, asset.relativePath);
      const absolutePath = relativePathToTarget(targetRoot, asset.relativePath);
      const contentHash = getManifestFileHash(asset.relativePath, asset.content);
      if (!contentHash) {
        throw new OperationError(`Generated project surface router is malformed: ${asset.relativePath}.`);
      }
      if (!existsSync(absolutePath)) {
        const action: PlannedAction = {
          type: "create",
          disposition: "create",
          relativePath: asset.relativePath,
          sourceId: asset.sourceId,
          content: asset.content,
          contentHash,
          reason: "Configured project surface router is absent.",
        };
        actions.push(action);
        surfaceRouterActions.push(action);
        continue;
      }
      if (!lstatSync(absolutePath).isFile() || lstatSync(absolutePath).isSymbolicLink()) {
        throw new OperationError(`Project surface router is not a safe file: ${asset.relativePath}.`);
      }
      const currentContent = readFileSync(absolutePath, "utf8");
      const currentHash = getManifestFileHash(asset.relativePath, currentContent);
      const fileEntry = manifest.files[asset.relativePath];
      const ownershipEntry = manifest.routerOwnership!.routers[asset.relativePath];
      const unclaimedMatchingBlock = !fileEntry && !ownershipEntry && currentHash === contentHash;
      const unclaimedPlainRouter = !fileEntry && !ownershipEntry && parseManagedBlock(currentContent).state === "absent";
      const adoptUnclaimed = unclaimedMatchingBlock || unclaimedPlainRouter;
      const adoptedContent = unclaimedPlainRouter
        ? upsertManagedBlock(currentContent, parseManagedBlock(asset.content).body!).content
        : currentContent;
      if (!adoptUnclaimed && (
        currentHash !== contentHash ||
        fileEntry?.hash !== contentHash ||
        fileEntry.sourceId !== asset.sourceId ||
        fileEntry.ownershipClass !== "managed-block" ||
        ownershipEntry?.sourceId !== asset.sourceId ||
        (ownershipEntry.routerClass !== expectedRouterClass && ownershipEntry.routerClass !== "bootstrap") ||
        ownershipEntry.ownershipClass !== "managed-snapshot" ||
        ownershipEntry.provenanceState !== "verified" ||
        ownershipEntry.lifecycleDisposition !== "active" ||
        ownershipEntry.installedHash !== contentHash
      )) {
        throw new OperationError(
          `You chose to keep this file as yours, or its surface ownership needs review: ${asset.relativePath}. ${projectFolderNextAction(`${makeDocsInvocation()} setup reconfigure --conflict-resolution ${commandPathWord(asset.relativePath) ?? "<path>"}=overwrite`, `to return it to management.${commandPathWord(asset.relativePath) ? "" : " Put the path of this file in place of `<path>`."}`, targetRoot)}`,
        );
      }
      const action: PlannedAction = {
        type: adoptUnclaimed ? "update" : "noop",
        disposition: "preserve",
        content: adoptUnclaimed ? adoptedContent : undefined,
        relativePath: asset.relativePath,
        sourceId: asset.sourceId,
        contentHash,
        reason: adoptUnclaimed ? "Explicit ensure adopts the root managed block and preserves project text." : "Configured project surface router is valid and unchanged.",
      };
      actions.push(action);
      surfaceRouterActions.push(action);
    }
    const snapshot = createLifecyclePlanSnapshot(targetRoot, actions);
    if (!context.dryRun && actions.every(action => action.type === "noop")) {
      const state = readInstallationStatus(targetRoot);
      if (state.status !== "ready") throw new OperationError(`Installation requires review: ${state.status}. ${state.nextAction}`);
    }
    if (!context.dryRun && actions.some(action => action.type !== "noop")) {
      withInstallationOperation(targetRoot, "project.surface.ensure", () => {
        if (JSON.stringify(loadManifest(targetRoot)) !== JSON.stringify(manifest)) throw new OperationError("Installation state changed after review. Create a fresh surface plan.");
        assertLifecyclePlanSnapshotCurrent(targetRoot, snapshot);
        assertManagedPathHasNoSymlinks(targetRoot, MANIFEST_RELATIVE_PATH);
        for (const action of actions) {
          assertManagedPathHasNoSymlinks(targetRoot, action.relativePath);
        }
        const updatedAt = context.now();
        const nextFiles = { ...manifest.files };
        const nextRouters = { ...manifest.routerOwnership!.routers };
        for (const asset of surfaceRouterAssets) {
          const contentHash = getManifestFileHash(asset.relativePath, asset.content)!;
          nextFiles[asset.relativePath] = {
            hash: contentHash,
            sourceId: asset.sourceId,
            ownershipClass: "managed-block",
          };
          const harness = asset.sourceId.split(":")[1] as keyof typeof HARNESS_TO_INSTRUCTION;
          nextRouters[asset.relativePath] = createRouterOwnershipManifestEntry({
            asset,
            harness,
            instructionKind: HARNESS_TO_INSTRUCTION[harness],
            profile,
            packageMeta: { name: manifest.packageName, version: manifest.packageVersion },
            verifiedAt: updatedAt,
            previous: manifest.routerOwnership!.routers[asset.relativePath],
          });
        }
        writeManifest(targetRoot, {
          ...manifest,
          updatedAt,
          files: nextFiles,
          routerOwnership: {
            ...manifest.routerOwnership!,
            routers: nextRouters,
          },
        });
        const changes: Array<() => void> = [];
        if (surfaceAction.type !== "noop") changes.push(preparePlannedFileChange(targetRoot, surfaceAction.relativePath, { kind: "directory" }, () => mkdirSync(relativePathToTarget(targetRoot, surfaceAction.relativePath), { recursive: true })));
        for (const action of surfaceRouterActions) {
          const content = action.content;
          if (action.type !== "noop" && typeof content === "string") changes.push(preparePlannedFileChange(targetRoot, action.relativePath, { kind: "file", content }, () => writeTextFile(relativePathToTarget(targetRoot, action.relativePath), content)));
        }
        sealInstallationOperation(targetRoot);
        for (const change of changes) change();
      });
    }
    const receipt = context.dryRun || actions.every((action) => action.type === "noop")
      ? null
      : createLifecycleMutationReceipt({
          operation: "project.surface.ensure",
          projectId: manifest.projectId,
          manifestSchemaVersion: manifest.schemaVersion,
          profileId: manifest.profileId,
          selectedResourceTypes: manifest.selections.resourceProjection ?? [],
          actions,
          committedAt: context.now(),
        });
    return {
      schemaVersion: 1,
      targetRoot,
      surface: input.surface,
      ensuredPath: surfaceAction.relativePath,
      contentDestination: input.surface === "artifacts" ? "docs/assets/project" : surfaceAction.relativePath,
      contentDestinationExists: existsSync(path.join(targetRoot, input.surface === "artifacts" ? "docs/assets/project" : surfaceAction.relativePath)),
      dryRun: context.dryRun,
      plan: { snapshotId: snapshot.id, actions },
      receipt,
    } satisfies ProjectSurfaceEnsureOutput;
  },
}, {
  id: "project.path-hygiene.validate",
  mcp: { profiles: ["setup", "quality"], defaultExposure: "deferred" },
  summary: "Check local documentation paths.",
  mutates: "read",
  access: PROJECT_READ_ACCESS,
  status: "active",
  inputSchema: pathHygieneInputSchema,
  handler(rawInput, context) {
    const input = pathHygieneInputSchema.parse(rawInput);
    const targetRoot = path.resolve(input.targetRoot ?? context.cwd);
    return validateProjectPathHygiene({
      projectRoot: targetRoot,
      scope: input.scope,
      paths: input.paths,
      ...(input.manifest ? { manifestPath: input.manifest } : {}),
      ...(input.includeSkills !== undefined ? { includeSkills: input.includeSkills } : {}),
      ...(input.allowCommentToken ? { allowToken: input.allowCommentToken } : {}),
    });
  },
}, {
  id: "project.path-hygiene.repair",
  mcp: { profiles: ["setup"], defaultExposure: "deferred" },
  summary: "Preview or apply repairs to current-project paths in documentation.",
  mutates: "write",
  access: PROJECT_WRITE_ACCESS,
  status: "active",
  inputSchema: pathHygieneInputSchema.extend({ apply: z.boolean().optional() }),
  handler(rawInput, context) {
    const input = pathHygieneInputSchema.extend({ apply: z.boolean().optional() }).parse(rawInput);
    return repairProjectPathHygiene({
      projectRoot: path.resolve(input.targetRoot ?? context.cwd),
      scope: input.scope,
      paths: input.paths,
      manifestPath: input.manifest,
      includeSkills: input.includeSkills,
      allowToken: input.allowCommentToken,
      apply: input.apply === true && !context.dryRun,
    });
  },
}];
