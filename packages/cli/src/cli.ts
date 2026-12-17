import { joinNextActions, projectFolderNextAction } from "./project-folder-next-action";
import { takePreparedStoreMigration, storeMigrationReport, type StoreMigrationReport } from './store/installation-state';
import { hasOnlyRetirableSetupLayouts, pendingLayoutApplyNextAction, readOlderStoreInstall, reviewSchema9CheckoutRegistered, reviewSchema9UnfinishedOperation, validateInstallationStoreRoot } from "./store/installation-state";
import { resolveResourceSelection } from "./resource-selection";
import { loadGlobalConfig } from "./store/global-config";
import { makeDocsInvocation, remoteUpdateCommand } from "./self/invocation";
import { importLegacyInstallationState, previewLegacyInstallationState } from "./store/legacy-installation";
import { existsSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { stdin as input, stdout as output } from "node:process";
import { confirm, isCancel, note, select } from "@clack/prompts";
import { noteSetupChange, runWithSetupStop, setupRunIsActive, stopOnCancel } from "./setup-stop";
import { formatAgenticSkillFileRole } from "./agentic-skill-roles";
import { runBackupCommand } from "./backup";
import {
  classifyCompatibilityState,
  formatCompatibilityClassification,
  scopeCompatibilityToInstallPlan,
  type CompatibilityClassification,
} from "./compatibility";
import {
  getConfigRenderingLabels,
  getMakeDocsConfigPath,
  loadMakeDocsConfigOrThrow,
  planProjectHarnessIntegrationWrite,
  type MakeDocsConfig,
  type ProjectHarnessIntegrationRecord,
} from "./config";
import {
  HARNESS_CALLER_IDENTITY_ARG,
  HARNESS_CALLER_IDENTITY_ENV,
  HARNESS_CALLER_REFERENCE_ARG,
  encodeHarnessCallerIdentity,
  parseHarnessCallerIdentity,
  parseHarnessCallerIdentityArgument,
  parseHarnessCallerReference,
  type HarnessMethodSelection,
} from "./harness-access";
import {
  findReviewableManagedFileConflicts,
  validatePlannedInstallationLedger,
  planInstall,
} from "./install";
import { loadManifest, validateAndMigrateManifest } from "./manifest";
import { applyProjectPlan } from "./project-apply";
import { installedAssetsNextAction } from "./operations/installed-assets";
import {
  getInstallPlanMigrationReviewBlock,
  Checkpoint9ReceiptProjectionError,
  skillChangesLeftForSkillsSetup,
  skillChangesNextAction,
  setupFollowUpAction,
  executeStoreCheckpoint9Migration,
  MigrationSafetyError,
} from "./migration";
import {
  createExecutionContext,
  resolveCliOperationLaunch,
  type CliOperationLaunch,
} from "./operations/context";
import { invokeOperation, listOperations } from "./operations/registry";
import {
  MCP_SERVER_PROFILES,
  parseMcpServerProfile,
  type McpServerProfile,
} from "./operations/mcp-metadata";
import { OperationError } from "./operations/types";
import { OPERATION_GROUP_SUMMARIES, isOperationGroup, renderCommandLines, renderCommandListFooter, renderOperationGroupHelp, runRunCommand } from "./run/cli";
import { resolveLeafHelp } from "./run/leaf-help";
import { runProjectCommand, runResourceCommand } from "./run/root-operations";
import {
  cliAliasNotice,
  formerRunGroupTargets,
  resolveCliMigration,
  runWithCliAlias,
  withCliRenamedTo,
} from "./operations/migration-aliases";
import {
  previewStoreCompatibilityBridge,
  getStoreDatabasePath,
  resolveStoreRoot,
  classifyStoreCheckpoint9State,
  CURRENT_STORE_SCHEMA_VERSION,
  loadSqliteDriver,
  openStoreSqliteConnection,
  ProjectNameInvalidError,
  ProjectNameTakenError,
  type StoreCompatibilityBridgePreview,
} from "./store";
import {
  addProjectNameToNewConfig,
  decideProjectNameForNewConfig,
  describeNewProjectNameForSetup,
  describeProjectNameForSetup,
  newProjectNameNextAction,
  readDeclaredProjectName,
  type NewProjectNameDecision,
} from "./store/project-register";
import {
  readInstallationStatus,
  readCheckoutPreviewProjectId,
  readDeclarativeProjectId,
  findProjectNameHolderForSetup,
  checkoutReleasedRefusal, previewInstallationCheckoutMove,
  applyInstallationCheckoutMove,
  type CheckoutMovePreview,
  reviewCompletedRemovalHandoff,
  type CompletedRemovalHandoffReview,
} from "./store/installation-state";
import { storedRootMatches } from "./store/root-path-match";
import { cloneSelections, defaultSelections, hasEffectiveCapabilities } from "./profile";
import { inferLocalResourceProjection } from "./project-projection";
import { applySkillRegistrySelectionMetadata } from "./skill-catalog";
import {
  getSkillRegistryNames,
  loadEffectiveSkillRegistry,
  type EffectiveSkillRegistry,
  type SkillRegistry,
} from "./skill-registry";
import type {
  InstallManifest,
  InstallPlan,
  InstallSelections,
  LifecyclePermissionsMode,
  ManagedFileConflictResolutions,
  PlannedAction,
  ProjectResourceType,
} from "./types";
import { CAPABILITIES, PROJECT_RESOURCE_TYPES } from "./types";
import { PACKAGE_ROOT, readPackageMeta } from "./utils";
import type { GitHookApplyResult } from "./git-hooks";
import {
  answerSetupGitHooks,
  applySetupGitHooks,
  decideSetupGitHooks,
  renderSetupGitHookReview,
  renderSetupGitHooksResult,
  setupGitHooksJson,
  type SetupGitHooksDecision,
} from "./setup-git-hooks";
import { readGitHooksPreference } from "./store/global-config";
import {
  promptForManagedFileConflictResolutions,
  runSelectionWizard,
} from "./wizard";
import {
  resolveUnifiedSetupState,
  type SetupProjectState,
} from "./setup-state";
import {
  applySetupProjectRecovery,
  blockSetupProjectRecovery,
  prepareSetupProjectRecoveryReview,
  renderSetupProjectRecovery,
  SetupProjectRecoveryError,
  type SetupProjectRecoveryMode,
  type SetupProjectRecoveryReview,
} from "./setup-project-recovery";
import {
  applyGenericMcpSetup,
  genericMcpProjectIntent,
  prepareGenericMcpSetup,
  renderGenericMcpSetupResult,
  type GenericMcpAction,
  type GenericMcpSetupPlan,
} from "./generic-mcp-setup";
import { redactMcpNativeValue } from "./mcp-connection";

/**
 * The eleven top-level groups per PRD 39 R-TOP-1. `run` is not a group.
 */
type Command =
  | "setup"
  | "project"
  | "resource"
  | "work"
  | "backlog"
  | "lifecycle"
  | "decision"
  | "factory"
  | "check"
  | "mcp"
  | "update"
  | "uninstall";

const COMMANDS: readonly Command[] = [
  "setup",
  "project",
  "resource",
  "work",
  "backlog",
  "lifecycle",
  "decision",
  "factory",
  "check",
  "mcp",
  "update",
  "uninstall",
];
type SetupSubcommand = "system" | "reconfigure" | "skills" | "backup" | "remove";
type InstallIntent = "apply" | "reconfigure";
type RenderedActionKind = "generate" | "update" | "skip" | "remove";

const RENDERED_ACTION_KIND_ORDER: Record<RenderedActionKind, number> = {
  generate: 0,
  update: 1,
  skip: 2,
  remove: 3,
};

interface ParsedArgs {
  command?: Command;
  setupSubcommand?: SetupSubcommand;
  targetDir?: string;
  dryRun: boolean;
  yes: boolean;
  help: boolean;
  backup: boolean;
  remove: boolean;
  removeStore?: boolean;
  noDesigns: boolean;
  noPlans: boolean;
  noPrd: boolean;
  noWork: boolean;
  noCodex: boolean;
  noClaudeCode: boolean;
  noGithubCopilot: boolean;
  codexMethod?: Extract<HarnessMethodSelection, "none" | "mcp" | "command-rules">;
  claudeCodeMethod?: Extract<HarnessMethodSelection, "none" | "mcp" | "permission-rules">;
  githubCopilotMethod?: Extract<HarnessMethodSelection, "none" | "mcp">;
  /** W35 R0 P6: the explicit hook input of an agent tool. Absent means no hook method is planned. */
  codexHook?: "none" | "checkpoint";
  claudeCodeHook?: "none" | "checkpoint";
  githubCopilotHook?: "none" | "checkpoint";
  genericMcpClient?: string;
  genericMcpAction?: GenericMcpAction;
  rotateMcp?: boolean;
  replaceMcpEntry?: import("./types").Harness[];
  mcpProfile?: McpServerProfile;
  json: boolean;
  noSkills: boolean;
  skillScope?: InstallSelections["skillScope"];
  selectedSkills?: string[];
  selectedSkillsValue?: string;
  projectResources?: ProjectResourceType[];
  adopt?: boolean;
  /** W35 R0 P5: the hook input of project setup. `true` is `--git-hooks`, and `false` is `--no-git-hooks`. */
  gitHooks?: boolean;
  /** Each hook input flag of the command line, to find a conflict before any write. */
  gitHooksFlags?: string[];
  /** W35 R0 P5: the explicit answer to the machine preference for git hooks (`setup system`). */
  gitHooksPreference?: boolean;
  conflicts?: "keep" | "overwrite";
  conflictResolutions?: ManagedFileConflictResolutions;
  skillsManifest?: string;
  adoptExisting?: string[];
  review?: string;
  projectRecovery?: SetupProjectRecoveryMode;
  runArgs: string[];
}

type UninstallCommandOptions = {
  targetDir: string;
  backup: boolean;
  permissions: LifecyclePermissionsMode;
};

type UninstallCommandRunner = (options: UninstallCommandOptions) => Promise<unknown>;
type UninstallCommandLoader = () => Promise<UninstallCommandRunner>;

type SkillsCommandOptions = {
  targetDir: string;
  dryRun: boolean;
  yes: boolean;
  remove: boolean;
  noCodex: boolean;
  noClaudeCode: boolean;
  noGithubCopilot?: boolean;
  skillScope?: InstallSelections["skillScope"];
  selectedSkills?: string[];
  skillsManifest?: string;
  adoptExisting?: string[];
  review?: string;
};

type SkillsCommandRunner = (options: SkillsCommandOptions) => Promise<void>;

let uninstallCommandLoaderOverride: UninstallCommandLoader | null = null;
let skillsCommandRunnerOverride: SkillsCommandRunner | null = null;

export interface ResolvedCliLaunchArgv {
  argv: string[];
  launch: CliOperationLaunch;
}

/** Remove the product-owned harness identity before parsing public commands. */
export function resolveCliLaunchArgv(
  argv: readonly string[],
  environmentCallerIdentityRaw = process.env[HARNESS_CALLER_IDENTITY_ENV],
): ResolvedCliLaunchArgv {
  const identityPositions = argv.flatMap((value, index) =>
    value === HARNESS_CALLER_IDENTITY_ARG ? [index] : [],
  );
  const referencePositions = argv.flatMap((value, index) =>
    value === HARNESS_CALLER_REFERENCE_ARG ? [index] : [],
  );
  if (identityPositions.length > 1) {
    throw new OperationError(`\`${HARNESS_CALLER_IDENTITY_ARG}\` can be given only once.`);
  }
  if (referencePositions.length > 1) {
    throw new OperationError(`\`${HARNESS_CALLER_REFERENCE_ARG}\` can be given only once.`);
  }
  if (identityPositions.length && referencePositions.length) {
    throw new OperationError("The Make Docs harness caller identity and reference cannot be used together.");
  }
  if (identityPositions.length === 1 && identityPositions[0] !== 0) {
    throw new OperationError(`\`${HARNESS_CALLER_IDENTITY_ARG}\` must come before the public command.`);
  }
  if (referencePositions.length === 1 && referencePositions[0] !== 0) {
    throw new OperationError(`\`${HARNESS_CALLER_REFERENCE_ARG}\` must come before the public command.`);
  }

  let argumentCallerIdentityRaw: string | undefined;
  let callerReference: ReturnType<typeof parseHarnessCallerReference> | undefined;
  let commandArgv = [...argv];
  if (identityPositions[0] === 0) {
    const argument = argv[1];
    if (!argument) {
      throw new OperationError(`\`${HARNESS_CALLER_IDENTITY_ARG}\` requires one caller identity.`);
    }
    try {
      argumentCallerIdentityRaw = encodeHarnessCallerIdentity(
        parseHarnessCallerIdentityArgument(argument),
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new OperationError(`The Make Docs harness caller identity is invalid: ${detail}`);
    }
    commandArgv = argv.slice(2);
    if (commandArgv.length === 0) {
      throw new OperationError(`\`${HARNESS_CALLER_IDENTITY_ARG}\` must be followed by a public command.`);
    }
  } else if (referencePositions[0] === 0) {
    const argument = argv[1];
    if (!argument) {
      throw new OperationError(`\`${HARNESS_CALLER_REFERENCE_ARG}\` requires one caller reference.`);
    }
    try {
      callerReference = parseHarnessCallerReference(argument);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new OperationError(`The Make Docs harness caller reference is invalid: ${detail}`);
    }
    commandArgv = argv.slice(2);
    if (commandArgv.length === 0) {
      throw new OperationError(`\`${HARNESS_CALLER_REFERENCE_ARG}\` must be followed by a public command.`);
    }
  }

  if (callerReference && environmentCallerIdentityRaw) {
    throw new OperationError("The Make Docs harness caller reference and environment identity cannot be used together.");
  }

  if (
    argumentCallerIdentityRaw &&
    environmentCallerIdentityRaw
  ) {
    let canonicalEnvironmentCallerIdentityRaw: string;
    try {
      canonicalEnvironmentCallerIdentityRaw = encodeHarnessCallerIdentity(
        parseHarnessCallerIdentity(environmentCallerIdentityRaw),
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new OperationError(`The Make Docs harness caller identity is invalid: ${detail}`);
    }
    if (argumentCallerIdentityRaw !== canonicalEnvironmentCallerIdentityRaw) {
      throw new OperationError("The command and environment harness caller identities do not match.");
    }
  }
  const callerIdentityRaw = argumentCallerIdentityRaw ?? environmentCallerIdentityRaw;
  return {
    argv: commandArgv,
    launch: resolveCliOperationLaunch(callerIdentityRaw, callerReference),
  };
}

/**
 * Parse and validate one Make Docs CLI argv without running it.
 * Safety tests use this parser to prove that generated commands use the real CLI grammar.
 * The `run` tree keeps its own deep validation in `adaptRunCliArgv`.
 */
export function validateMakeDocsCliArgv(argv: string[]): void {
  validateParsedArgs(parseArgs(resolveCliLaunchArgv(argv).argv));
}

function previewPostBridgeInstallationManifest(
  targetDir: string,
  storeRoot: string,
  bridge: StoreCompatibilityBridgePreview,
): InstallManifest | null {
  if ((bridge.sourceSchemaVersion ?? 0) < 3) return null;
  if (!existsSync(targetDir)) return null;
  const classification = classifyStoreCheckpoint9State(storeRoot);
  if (classification.state !== "supported-legacy") return null;
  const driver = loadSqliteDriver();
  if (!driver.available) return null;
  const targetRoot = realpathSync(targetDir);
  const db = openStoreSqliteConnection(classification.databasePath, { readOnly: true }, "predict post-bridge Store ledger");
  try {
    const rows = db.prepare(
      `SELECT installation_checkouts.root_path, installation_ledgers.manifest_json
       FROM installation_checkouts
       JOIN installation_ledgers USING (checkout_id) WHERE installation_checkouts.root_path IS NOT NULL`,
    ).all() as Array<{ root_path: string; manifest_json: string }>;
    // Compare with the platform key, as checkout lookup does. Schema 3 has no root_path_key
    // column, so the key comes from the path. More than one match is doubt, so no ledger is
    // predicted (W32 R0 P3).
    const matches = rows.filter((candidate) => storedRootMatches(candidate.root_path, targetRoot));
    const row = matches.length === 1 ? matches[0] : undefined;
    if (!row) return null;
    return validateAndMigrateManifest(
      JSON.parse(row.manifest_json),
      `predicted post-bridge Store ledger for ${targetRoot}`,
    );
  } finally {
    db.close();
  }
}

export async function runCli(
  argv = process.argv.slice(2),
  priorProjectRecovery: SetupProjectRecoveryReview | null = null,
  priorProjectMutationApplied = false,
): Promise<void> {
  const resolvedLaunch = resolveCliLaunchArgv(argv);
  // PRD 39 R-MIG-1: an old CLI path runs as a hidden alias in its window, or
  // returns `command-renamed` after it. The notice goes to stderr so stdout
  // JSON stays clean. It prints only after the command succeeds: a failure
  // writes one JSON error to stderr, and that error carries `renamedTo`.
  const migration = resolveCliMigration(resolvedLaunch.argv);
  if (!migration) {
    return runResolvedCli(resolvedLaunch, priorProjectRecovery, priorProjectMutationApplied);
  }
  await runWithCliAlias(migration.alias, () =>
    runResolvedCli({ ...resolvedLaunch, argv: migration.argv }, priorProjectRecovery, priorProjectMutationApplied),
  );
  process.stderr.write(cliAliasNotice(migration.alias));
}

async function runResolvedCli(
  resolvedLaunch: ReturnType<typeof resolveCliLaunchArgv>,
  priorProjectRecovery: SetupProjectRecoveryReview | null,
  priorProjectMutationApplied: boolean,
): Promise<void> {
  const run = () => runCliCommand(resolvedLaunch, priorProjectRecovery, priorProjectMutationApplied);
  const [command, subcommand] = resolvedLaunch.argv;
  // With no command, `make-docs` can start the guided setup. Setup also calls itself again inside one run.
  if (setupRunIsActive() || (command !== undefined && command !== "setup" && !command.startsWith("-"))) return run();
  const setupCommand = command === "setup" && subcommand && !subcommand.startsWith("-") ? `setup ${subcommand}` : "setup";
  const folder = resolvedLaunch.argv.includes("--target") ? " in the same project folder" : "";
  await runWithSetupStop(run, { write: text => { output.write(text); }, next: `run \`${makeDocsInvocation()} ${setupCommand}\` again${folder}.` });
  if (resolvedLaunch.argv.length === 0 && input.isTTY && output.isTTY) {
    const { newerVersionLine } = await import("./self/version-check");
    const line = await newerVersionLine({ terminal: true });
    if (line) output.write(`${line}\n`);
  }
}

async function runCliCommand(
  resolvedLaunch: ReturnType<typeof resolveCliLaunchArgv>,
  priorProjectRecovery: SetupProjectRecoveryReview | null,
  priorProjectMutationApplied: boolean,
): Promise<void> {
  const argv = resolvedLaunch.argv;
  // One run decides the name of a new project once. An earlier run in this process must not leak in.
  setupNewProjectName = null;
  setupNewProjectNameRefused = false;
  setupGitHooks = null;
  setupStoreMigration = null;
  takePreparedStoreMigration(resolveStoreRoot());
  if (argv[0] === "--version" || argv[0] === "-v") {
    output.write(`${readPackageMeta().version}\n`);
    return;
  }
  // W33 R0 P5: `--help` or `-h` after any registry command prints that
  // command's help before its own option parser runs. Help reads nothing.
  const leafHelp = resolveLeafHelp(argv);
  if (leafHelp !== null) {
    output.write(leafHelp);
    return;
  }
  if (argv[0] === "setup" && argv[1] === "store") {
    const { runSetupStoreCommand } = await import("./run/setup-store");
    await runSetupStoreCommand(argv.slice(2), resolvedLaunch.launch);
    return;
  }
  const parsed = parseArgs(argv);
  if (parsed.help) {
    printHelp(parsed.command, parsed.setupSubcommand);
    return;
  }

  if (isOperationGroup(parsed.command)) {
    await runRunCommand([parsed.command, ...parsed.runArgs], {}, resolvedLaunch.launch);
    return;
  }

  if (parsed.command === "resource") {
    await runResourceCommand(parsed.runArgs, resolvedLaunch.launch);
    return;
  }

  if (parsed.command === "project") {
    if (parsed.runArgs[0] === "paths" && ["validate", "repair"].includes(parsed.runArgs[1] ?? "")) {
      await runProjectPathHygieneCommand(
        parsed.runArgs.slice(2),
        parsed.runArgs[1] === "repair",
        resolvedLaunch.launch,
      );
      return;
    }
    await runProjectCommand(parsed.runArgs, resolvedLaunch.launch);
    return;
  }

  if (parsed.command === "mcp") {
    const { runMcpServer } = await import("./mcp/server");
    await runMcpServer({ profile: parsed.mcpProfile ?? "all" });
    return;
  }

  // The words decide here, not only the parsed options: a line that asks for a look never reaches the update below.
  if (parsed.command === "update" && (parsed.dryRun || parsed.json || argv.includes("--dry-run") || argv.includes("--json"))) {
    const { runUpdatePlanCommand } = await import("./self/update/command");
    process.exitCode = await runUpdatePlanCommand({
      dryRun: parsed.dryRun,
      json: parsed.json,
      write: (text) => { output.write(text); },
      ...(parsed.targetDir ? { currentFolder: path.resolve(parsed.targetDir) } : {}),
    });
    return;
  }

  if (parsed.command === "update") {
    const { runUpdateCommand } = await import("./self/update/command");
    process.exitCode = await runUpdateCommand({
      yes: parsed.yes,
      launch: resolvedLaunch.launch,
      write: (text) => { output.write(text); },
      ...(parsed.targetDir ? { currentFolder: path.resolve(parsed.targetDir) } : {}),
    });
    return;
  }

  if (parsed.command === "uninstall") {
    const { runToolUninstallCommand } = await import("./self");
    await runToolUninstallCommand({ yes: parsed.yes, removeStore: parsed.removeStore });
    return;
  }

  validateParsedArgs(parsed);

  if (parsed.setupSubcommand === "system") {
    const { runSystemSetupCommand } = await import("./setup-system");
    const result = await runSystemSetupCommand({
      dryRun: parsed.dryRun,
      yes: parsed.yes,
      rotateMcp: parsed.rotateMcp,
      replaceMcpEntry: parsed.replaceMcpEntry,
      promptForMethods: !parsed.yes && !parsed.dryRun && !parsed.json && Boolean(input.isTTY && output.isTTY),
      ...(parsed.gitHooksPreference !== undefined ? { gitHooksPreference: parsed.gitHooksPreference } : {}),
      ...(!parsed.yes && !parsed.dryRun && !parsed.json && input.isTTY && output.isTTY ? { promptForGitHooksPreference: "always" as const } : {}),
      // W35 R0 P6 (PRD 07 R-SETUP-CLI-25): only an explicit hook input plans the hook method of an agent tool.
      ...(parsed.codexHook !== undefined || parsed.claudeCodeHook !== undefined || parsed.githubCopilotHook !== undefined ? { hooks: {
        ...(parsed.codexHook !== undefined ? { codex: parsed.codexHook } : {}),
        ...(parsed.claudeCodeHook !== undefined ? { "claude-code": parsed.claudeCodeHook } : {}),
        ...(parsed.githubCopilotHook !== undefined ? { "github-copilot": parsed.githubCopilotHook } : {}),
      } } : {}),
      targetRoot: path.resolve(parsed.targetDir ?? process.cwd()),
      methods: {
        ...(parsed.codexMethod !== undefined ? { codex: parsed.codexMethod } : {}),
        ...(parsed.claudeCodeMethod !== undefined ? { "claude-code": parsed.claudeCodeMethod } : {}),
        ...(parsed.githubCopilotMethod !== undefined ? { "github-copilot": parsed.githubCopilotMethod } : {}),
      },
      harnesses: {
        "claude-code": parsed.claudeCodeMethod !== undefined || !parsed.noClaudeCode,
        codex: parsed.codexMethod !== undefined || !parsed.noCodex,
        "github-copilot": parsed.githubCopilotMethod !== undefined && !parsed.noGithubCopilot,
      },
      ...(!parsed.json && output.isTTY ? { onReview: (review: string) => note(review, "This computer") } : {}),
    });
    if (result.mutationState === "partial" || result.mutationState === "verified") noteSetupChange("computer", "The changes that you approved for your agent tools are there.");
    let genericPlan: GenericMcpSetupPlan | null = null;
    if (parsed.genericMcpClient) {
      genericPlan = prepareGenericMcpSetup({
        clientLabel: parsed.genericMcpClient,
        action: parsed.genericMcpAction,
      });
      if (!parsed.dryRun) {
        let approved = parsed.yes;
        if (!approved && input.isTTY && output.isTTY) {
          const answer = await confirm({
            message: `${genericPlan.review} Apply this Make Docs-owned profile?`,
            initialValue: false,
            active: "Yes",
            inactive: "No",
            withGuide: true,
          });
          stopOnCancel(answer);
          approved = !isCancel(answer) && Boolean(answer);
        }
        if (approved || !genericPlan.changed) genericPlan = applyGenericMcpSetup(genericPlan);
      }
    }
    if (parsed.json || !output.isTTY) {
      output.write(`${JSON.stringify(genericPlan ? { ...result, genericMcp: genericPlan } : result)}\n`);
    } else {
      output.write(renderSystemSetupResult(result));
      if (genericPlan) output.write(renderGenericMcpSetupResult(genericPlan));
    }
    return;
  }

  const effectiveSkillRegistry = loadEffectiveSkillRegistry({
    packageRoot: PACKAGE_ROOT,
    manifestReference: parsed.skillsManifest,
  });
  resolveParsedSelectedSkills(parsed, effectiveSkillRegistry.registry);
  validateParsedSelectedSkills(parsed, effectiveSkillRegistry.registry);

  const targetDir = path.resolve(parsed.targetDir ?? process.cwd());

  if (parsed.setupSubcommand === "backup") {
    await runBackupCommand({
      targetDir,
      permissions: parsed.yes ? "allow-all" : "confirm",
    });
    return;
  }

  if (parsed.setupSubcommand === "remove") {
    const runUninstallCommand = await loadUninstallCommand();
    await runUninstallCommand({
      targetDir,
      backup: parsed.backup,
      permissions: parsed.yes ? "allow-all" : "confirm",
    });
    return;
  }

  if (parsed.setupSubcommand === "skills") {
    await runSkillsCommand({
      targetDir,
      dryRun: parsed.dryRun,
      yes: parsed.yes,
      remove: parsed.remove,
      noCodex: parsed.noCodex,
      noClaudeCode: parsed.noClaudeCode,
      ...(parsed.noGithubCopilot ? { noGithubCopilot: true } : {}),
      skillScope: parsed.skillScope,
      selectedSkills:
        parsed.selectedSkills === undefined ? undefined : [...parsed.selectedSkills],
      skillsManifest: parsed.skillsManifest,
      ...(parsed.adoptExisting ? { adoptExisting: [...parsed.adoptExisting] } : {}),
      ...(parsed.review ? { review: parsed.review } : {}),
    });
    return;
  }

  const jsonOutput = parsed.json || !output.isTTY;
  const interactive = !parsed.yes && !parsed.json && Boolean(input.isTTY && output.isTTY);
  const recoveredProjectChanged =
    priorProjectMutationApplied || priorProjectRecovery !== null;

  // Context-aware bare invocation (R-BARE-1): with an install present, show
  // status and help and never auto-sync; with none, continue into the guided
  // interactive setup below, which asks before writing. The installer-first
  // posture survives without a forced command-router.
  if (parsed.command === undefined) {
    const bareClassification = await classifyCompatibilityState({ targetDir });
    if (bareClassification.evidence.manifestTrust.present) {
      const bareManifest = bareClassification.evidence.manifestTrust.parseable
        ? loadManifest(targetDir)
        : null;
      printInstallStatus({
        targetDir,
        manifest: bareManifest,
        classification: bareClassification,
      });
      return;
    }
    // W38 R0 P4: an older Store is not opened above, so its installs look absent there. Setup must not start for them.
    const olderInstall = readOlderStoreInstall(targetDir);
    if (olderInstall) {
      output.write([
        `make-docs install detected in ${targetDir}.`,
        "",
        `The Store on this computer uses the older schema ${olderInstall.schemaVersion}. This Make Docs cannot show the details of the install before an update.`,
        `Next: ${olderInstall.nextAction}`,
        "",
      ].join("\n"));
      return;
    }
    if (!input.isTTY || !output.isTTY) {
      output.write(
        [
          `No make-docs install was detected in ${targetDir}.`,
          "Bare `make-docs` starts a guided setup only in an interactive terminal.",
          "Run `make-docs setup` (interactive) or `make-docs setup --yes` (non-interactive) to install.",
          "",
        ].join("\n"),
      );
      return;
    }
  }

  const storeRoot = resolveStoreRoot();
  let storeBridgePreview = previewStoreCompatibilityBridge(storeRoot);
  if (storeBridgePreview.blockers.length) {
    throw new Error(
      `Store compatibility preview stopped setup: ${storeBridgePreview.blockers.join("; ")} ${storeBridgePreview.nextAction}`,
    );
  }
  // Schemas 9 and 10 need a Store-only migration, before any target identity admission.
  if(parsed.command==='setup' && storeBridgePreview.storeState==='supported-legacy') {
    const schema=classifyStoreCheckpoint9State(storeRoot);
    if(schema.state==='supported-legacy' && schema.schemaVersion >= 9) {
      // This refusal says that nothing changed, so it must come before the conversion (W38 R0).
      validateInstallationStoreRoot(targetDir,storeRoot);
      // An input error of the machine step must stop setup before the Store changes. `--yes` is the only path that
      // converts with no further question, and its machine inputs are known now. Other errors stay where they are,
      // so the foreign claim stop still comes after the conversion (W36 MD10-K16).
      if(parsed.yes && !parsed.dryRun) await assertSetupSystemInputsBeforeStoreMigration({parsed,targetDir,storeRoot,jsonOutput});
      if(!jsonOutput) output.write(`Store schema ${schema.schemaVersion} requires migration to schema ${CURRENT_STORE_SCHEMA_VERSION}. A verified Store backup is created before conversion. Records overwritten before this upgrade cannot be recovered. No project files change in this step.\n`);
      let approved=parsed.yes;
      if(!parsed.dryRun && interactive) { const answer=await confirm({message:`Back up and migrate this Store to schema ${CURRENT_STORE_SCHEMA_VERSION}?`,initialValue:true}); stopOnCancel(answer); approved=!isCancel(answer)&&Boolean(answer); }
      if(parsed.dryRun || !approved) {
        if(jsonOutput) writeCanonicalSetupResult({status:parsed.dryRun?'planned':'blocked',dryRun:parsed.dryRun,targetRoot:targetDir,storeBridge:storeBridgePreview,storeMutationState:'none',projectChanged:false,projectMutationState:'none',projectActions:[],failedCondition:parsed.dryRun?null:'Store migration was not approved.',nextAction:'Run make-docs setup --yes after reviewing the Store migration.'});
        if(!jsonOutput && !parsed.dryRun) output.write('Store migration was declined. No Store or project files changed.\n');
        return;
      }
      const converted=executeStoreCheckpoint9Migration({projectRoot:targetDir,storeRoot});
      if('storeOnly' in converted) {
        setupStoreMigration=storeMigrationReport(converted.migration);
        noteSetupChange('store',`It has the new schema ${converted.migration.schemaVersion} now. Backup: ${converted.migration.backupPath}`);
      }
      if('storeOnly' in converted && !jsonOutput) output.write(`${storeMigrationReport(converted.migration).summary}\nBackup: ${converted.migration.backupPath} (${converted.migration.backupDigest})\n`);
      storeBridgePreview=previewStoreCompatibilityBridge(storeRoot);
    }
  }
  // Project identity discovery comes before path-bound manifest and fresh-install checks.
  const checkoutMove = previewInstallationCheckoutMove(targetDir, undefined, storeRoot);
  if(checkoutMove.candidates.length && checkoutMove.candidates.every(candidate=>candidate.source?.kind==='released')) throw checkoutReleasedRefusal(targetDir);
  if (parsed.command === "setup" && parsed.setupSubcommand === undefined &&
      !parsed.adopt && checkoutMove.status === "portable-unregistered" &&
      !hasLegacyManifestFile(targetDir)) {
    const nextAction = checkoutMove.checkoutId ? `This checkout is registered but Make Docs is not installed in it yet. Run \`${makeDocsInvocation()} setup --adopt --yes\` to complete the install, or run interactive \`${makeDocsInvocation()} setup\` to choose a path.` : `Run \`${makeDocsInvocation()} setup --adopt --yes\` to register this checkout, or run interactive \`${makeDocsInvocation()} setup\` to choose a path.`;
    if (!interactive) {
      if (jsonOutput) writeCanonicalSetupResult({
        status: "blocked", dryRun: parsed.dryRun, targetRoot: targetDir,
        storeBridge: storeBridgePreview, checkoutMove, storeMutationState: "none",
        projectChanged: false, projectMutationState: "none", projectActions: [],
        // The same run can have converted a schema 9 or 10 Store before this stop, and `storeMigration` then names it. So the
        // text speaks only of project files.
        failedCondition: "This checkout has a project ID but no installed record in this Store. No project files changed. Choose adoption or normal setup.",
        nextAction,
      });
      else output.write(`Setup stopped. No project files changed. ${nextAction}\n`);
      return;
    }
    const choice = await select({
      message: "This checkout has a project ID but no installed record in this Store. How should setup continue?",
      options: [
        { value: "adopt", label: "Adopt this checkout", hint: "Keep its project ID and review file ownership." },
        { value: "normal", label: "Continue with normal setup", hint: "Review the normal setup plan before any project file changes." },
        { value: "cancel", label: "Cancel", hint: "Keep project files as they are." },
      ],
    });
    stopOnCancel(choice);
    if (isCancel(choice) || choice === "cancel") {
      output.write("Setup cancelled. No project files changed.\n");
      return;
    }
    if (choice === "adopt") parsed.adopt = true;
  }
  if (parsed.adopt && checkoutMove.pathClaim) {
    throw Object.assign(new Error(checkoutMove.pathClaim.nextAction), {
      code: "ownership-unverified", priorCode: "ownership-unverified",
      pathClaim: checkoutMove.pathClaim, nextAction: checkoutMove.pathClaim.nextAction,
    });
  }
  if (parsed.adopt && checkoutMove.candidates.length > 0) {
    throw new Error("This Store already has this project ID. Review checkout move or separate checkout registration before setup.");
  }
  if (parsed.adopt && checkoutMove.status === "blocked" && classifyStoreCheckpoint9State(storeRoot).state === "absent") {
    // Adoption needs a Store to adopt into. The refusal stays, and it names the command that makes the Store.
    const nextAction = `Run \`${makeDocsInvocation()} setup\` in this clone. It makes the Store. The project ID stays.`;
    throw Object.assign(
      new Error(`This checkout cannot be adopted yet. There is no Make Docs Store on this computer. Nothing changed. ${nextAction}`),
      { nextAction },
    );
  }
  if (parsed.adopt && checkoutMove.status === "bound") throw adoptionNotNeededError();
  if (parsed.adopt && checkoutMove.status !== "portable-unregistered") throw adoptionUnavailableError(checkoutMove);
  if (checkoutMove.candidates.length && !parsed.adopt) {
    if (!jsonOutput) {
      output.write(`Project ID: ${checkoutMove.projectId}\nCurrent path: ${checkoutMove.targetRoot}\n`);
      for (const candidate of checkoutMove.candidates) {
        output.write(`Saved checkout: ${candidate.sourceRoot} (${candidate.checkoutId})\n`);
        for (const blocker of candidate.blockers) output.write(`- ${blocker}\n`);
      }
      output.write("Choose Move this checkout, Register a separate checkout, or Cancel.\n");
    }
    if (!interactive || parsed.dryRun) {
      const nextAction = "Review the saved paths. Use an interactive setup to choose Move or Register separate, or use make-docs project move preview/apply with its exact digest.";
      if (jsonOutput) writeCanonicalSetupResult({ status: "blocked", dryRun: parsed.dryRun, targetRoot: targetDir, storeBridge: storeBridgePreview, checkoutMove, storeMutationState: "none", projectChanged: false, projectMutationState: "none", projectActions: [], failedCondition: "Checkout identity needs a path choice.", nextAction });
      else output.write(`Next: ${nextAction}\n`);
      return;
    }
    const selected = await select({
      message: "How should setup treat this path?",
      options: [
        ...checkoutMove.candidates.map(candidate => ({ value: `move:${candidate.checkoutId}`, label: `Move this checkout from ${candidate.sourceRoot}`, hint: candidate.blockers[0], disabled: !candidate.available })),
        { value: "separate", label: "Register a separate checkout", hint: "Create a new checkout ID for this project." },
        { value: "cancel", label: "Cancel", hint: "Keep all paths and Store rows as they are." },
      ],
    });
    stopOnCancel(selected);
    if (isCancel(selected) || selected === "cancel") { output.write("Setup cancelled. No checkout path changed.\n"); return; }
    if (selected === "separate") {
      const approved = await confirm({ message: `Register ${targetDir} as a separate checkout for project ${checkoutMove.projectId}?`, initialValue: false, active: "Yes", inactive: "No", withGuide: true });
      stopOnCancel(approved);
      if (isCancel(approved) || !approved) { output.write("Setup cancelled. No checkout was registered.\n"); return; }
      const digest = checkoutMove.separateReviewDigest;
      if (!digest) throw new Error("Separate checkout registration is blocked. Preview again.");
      const registration = await invokeOperation('project.checkout-register.apply', { targetRoot: targetDir, reviewDigest: digest }, createExecutionContext({
        surface: 'cli', route: resolvedLaunch.launch.route, callerIdentityRaw: resolvedLaunch.launch.callerIdentityRaw,
        callerReference: resolvedLaunch.launch.callerReference, cwd: targetDir, writesAllowed: true, storeRoot,
      }));
      const result = registration.value as {checkoutId: string};
      noteSetupChange("store", `It lists this folder as a separate checkout (${result.checkoutId}).`);
      output.write(`Separate checkout registered: ${result.checkoutId}. Project files have not changed.\n`);
      return runCli(argv, priorProjectRecovery, priorProjectMutationApplied);
    }
    const sourceCheckoutId = String(selected).slice("move:".length);
    const candidate = checkoutMove.candidates.find(item => item.checkoutId === sourceCheckoutId);
    if (!candidate?.available || !candidate.reviewDigest) throw new Error("The selected checkout move is blocked. Preview again.");
    const approved = await confirm({ message: `Move checkout ${sourceCheckoutId} from ${candidate.sourceRoot} to ${targetDir}? Review: ${candidate.reviewDigest}`, initialValue: false, active: "Yes", inactive: "No", withGuide: true });
    stopOnCancel(approved);
    if (isCancel(approved) || !approved) { output.write("Setup cancelled. No checkout path changed.\n"); return; }
    const result = applyInstallationCheckoutMove(targetDir, sourceCheckoutId, candidate.source ?? candidate.sourceRoot!, candidate.reviewDigest, storeRoot);
    noteSetupChange("store", `It has the new path of this checkout (${result.checkoutId}).`);
    output.write(`Checkout move completed: ${result.checkoutId}. Project files have not changed.\n`);
    return runCli(argv, priorProjectRecovery, priorProjectMutationApplied);
  }
  const projectRecoveryReview = prepareSetupProjectRecoveryReview(targetDir, storeRoot);
  const deferredLayoutReview = projectRecoveryReview && !parsed.projectRecovery && hasOnlyRetirableSetupLayouts(targetDir, storeRoot) ? projectRecoveryReview : null;
  if (projectRecoveryReview && !deferredLayoutReview) {
    if (!jsonOutput) output.write(renderSetupProjectRecovery(projectRecoveryReview));

    if (priorProjectRecovery) {
      const reason =
        "Setup found another unfinished project operation after one recovery. " +
        "No second recovery was applied. Run setup again to review this operation.";
      const blocked = blockSetupProjectRecovery(projectRecoveryReview, null, reason);
      if (jsonOutput) {
        writeCanonicalSetupResult({
          status: "blocked",
          dryRun: false,
          targetRoot: targetDir,
          storeBridge: storeBridgePreview,
          projectRecovery: blocked,
          storeMutationState: "none",
          projectChanged: true,
          projectMutationState: "applied",
          projectActions: [],
          failedCondition: "A new recovery review is required.",
          nextAction: reason,
        });
      } else {
        output.write(`Next: ${reason}\n`);
      }
      return;
    }

    let selectedMode = parsed.projectRecovery;
    const availableChoices = projectRecoveryReview.choices.filter((choice) => choice.available);
    if (!selectedMode && interactive && availableChoices.length > 0) {
      const selected = await select({
        message: "How should setup recover this unfinished project work?",
        options: projectRecoveryReview.choices.map((choice) => ({
          value: choice.mode,
          label: choice.label,
          hint: choice.available
            ? choice.mode === projectRecoveryReview.recommendation
              ? "Recommended"
              : undefined
            : choice.conflicts[0] ?? "This action is not safe for the saved operation.",
          disabled: !choice.available,
        })),
        initialValue: projectRecoveryReview.recommendation ?? undefined,
      });
      stopOnCancel(selected);
      if (isCancel(selected)) {
        output.write("Setup cancelled. The unfinished project work was not changed.\n");
        return;
      }
      selectedMode = selected as SetupProjectRecoveryMode;
    }

    const selectedChoice = selectedMode
      ? projectRecoveryReview.choices.find((choice) => choice.mode === selectedMode)
      : null;
    const mayApply = Boolean(
      selectedMode &&
      selectedChoice?.available &&
      !parsed.dryRun &&
      (interactive || parsed.yes),
    );
    if (!mayApply) {
      const reason = parsed.dryRun
        ? "Preview only. No project files or Store records changed."
        : selectedMode && !selectedChoice?.available
          ? `${selectedChoice?.label ?? selectedMode} is not safe for this operation. Review the listed conflicts.`
          : availableChoices.length === 0
            ? projectRecoveryReview.nextAction
          : !interactive && !parsed.yes && selectedMode
            ? "Run setup with --yes after you review this recovery choice."
            : "Run make-docs setup in an interactive terminal and choose one available recovery action.";
      const blocked = blockSetupProjectRecovery(projectRecoveryReview, selectedMode ?? null, reason);
      if (jsonOutput) {
        writeCanonicalSetupResult({
          status: "blocked",
          dryRun: parsed.dryRun,
          targetRoot: targetDir,
          storeBridge: storeBridgePreview,
          projectRecovery: blocked,
          storeMutationState: "none",
          projectChanged: recoveredProjectChanged,
          projectMutationState: recoveredProjectChanged ? "applied" : "none",
          projectActions: [],
          failedCondition: parsed.dryRun ? null : "Unfinished project work requires a recovery choice.",
          nextAction: reason,
        });
      } else {
        output.write(`Next: ${reason}\n`);
      }
      return;
    }

    try {
      const recovered = applySetupProjectRecovery(
        projectRecoveryReview,
        selectedMode!,
        storeRoot,
      );
      noteSetupChange("project", `Setup ${selectedMode === "resume" ? "finished" : "undid"} the unfinished work of an earlier run.`);
      if (!jsonOutput) output.write(renderSetupProjectRecovery(recovered));
      return runCli(argv, recovered, true);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const blocked = blockSetupProjectRecovery(projectRecoveryReview, selectedMode!, reason);
      const recoveryMutationState = error instanceof SetupProjectRecoveryError
        ? error.mutationState
        : "partial";
      const combinedProjectMutationState = recoveryMutationState === "partial"
        ? "partial"
        : recoveredProjectChanged
          ? "applied"
          : "none";
      if (jsonOutput) {
        writeCanonicalSetupResult({
          status: "blocked",
          dryRun: false,
          targetRoot: targetDir,
          storeBridge: storeBridgePreview,
          projectRecovery: blocked,
          storeMutationState: "none",
          projectChanged: combinedProjectMutationState !== "none",
          projectMutationState: combinedProjectMutationState,
          projectActions: [],
          failedCondition: reason,
          nextAction: "Keep the current files. Run setup again to review the current recovery state.",
        });
      } else {
        output.write(`${renderSetupProjectRecovery(blocked)}Keep the current files. Run setup again to review the current recovery state.\n`);
      }
      return;
    }
  }
  if (parsed.projectRecovery && !priorProjectRecovery) throw noSetupRecoveryError();
  let legacyState = previewLegacyInstallationState(targetDir);
  if (legacyState.blockers.length) {
    throw new Error(`Legacy installation state requires review before setup: ${legacyState.blockers.join("; ")}`);
  }
  if (!jsonOutput && legacyState.sources.length) {
    output.write("Legacy installation state will move to the global Make Docs Store. These verified records will be removed after Store readback:\n");
    for (const source of legacyState.sources) output.write(`- ${source.relativePath}\n`);
  }
  const installIntent = inferInstallIntent(parsed);
  const loadedConfig = loadMakeDocsConfigOrThrow(targetDir);
  const makeDocsConfig = loadedConfig.config;
  let compatibilityClassification = await classifyCompatibilityState({
    targetDir,
  });
  let completedRemovalHandoff = reviewCompletedRemovalHandoff(targetDir, storeRoot);
  assertCompletedRemovalHandoffUsable(completedRemovalHandoff);
  const predictedPostBridgeManifest = previewPostBridgeInstallationManifest(
    targetDir,
    storeRoot,
    storeBridgePreview,
  );
  let existingManifest = predictedPostBridgeManifest ?? (
    compatibilityClassification.evidence.manifestTrust.parseable
      ? loadManifest(targetDir) ?? legacyState.manifest
      : null
  );
  let planningManifest = existingManifest ?? (
    completedRemovalHandoff.status === "ready"
      ? completedRemovalHandoff.beforeManifest
      : null
  );
  const completedRemovalResourceProjection = completedRemovalHandoff.status === "ready" &&
    completedRemovalHandoff.beforeManifest.selections.resourceProjection === undefined
    ? inferCompletedRemovalResourceProjection(completedRemovalHandoff.beforeManifest)
    : undefined;
  let freshInstallTarget = isFreshInstallTarget({
    targetDir,
    existingManifest: planningManifest,
    installIntent,
    classification: compatibilityClassification,
  });

  if (
    installIntent === "reconfigure" &&
    !existingManifest &&
    !compatibilityClassification.evidence.manifestTrust.present
  ) {
    throw reconfigureWithoutInstallError();
  }

  assertFreshSetupDocumentTypes({ parsed, freshInstallTarget });

  if (!predictedPostBridgeManifest && completedRemovalHandoff.status !== "ready") {
    guardCompatibilityDisposition({
      classification: compatibilityClassification,
      interactive,
      freshInstallTarget,
    });
  }

  // Pre-v2 detection on `setup` and `setup reconfigure` (R-MIG-2): a
  // fingerprinted pre-v2 install gets the warning-and-choice flow — back up
  // and install the latest version (recommended) or cancel — before any
  // compatibility disposition or write path runs. Cancelling leaves the
  // install untouched; there are no aliases to fall back to (R-MIG-1).
  if (!freshInstallTarget) {
    const { detectPreV2Install, promptPreV2Choice } = await import("./self");
    const preV2 = detectPreV2Install({
      targetDir,
      classification: compatibilityClassification,
    });
    if (preV2.preV2) {
      const choice = await promptPreV2Choice({
        detection: preV2,
        interactive,
        command: installIntent === "reconfigure" ? "setup reconfigure" : "setup",
      });
      if (choice === "cancel") {
        output.write("Setup cancelled. The existing pre-v2 install was left untouched.\n");
        return;
      }
      // The fixed migration coordinator creates and verifies the one reviewed
      // backup after it acquires the project lock and freezes the snapshot.
    }
  }

  assertReconfigureSelectionFlags({ parsed, installIntent, interactive });

  if (
    completedRemovalResourceProjection === null &&
    !interactive &&
    parsed.projectResources === undefined
  ) {
    throw new Error(
      "The completed removal does not contain enough evidence to recover the prior local resource selection. Run `make-docs setup` interactively, or rerun with `--project-resources <csv|all|none>`.",
    );
  }

  const resolvedSelections = resolveSelections({ parsed, existingManifest: planningManifest, config: makeDocsConfig });
  const localProjection = adoptionLocalResourceProjection({ parsed, config: makeDocsConfig, targetDir });
  if (localProjection?.status === "partial" && !interactive) throw incompleteLocalResourcesError();
  if (localProjection?.status === "complete") {
    resolvedSelections.resourceProjection = [...localProjection.types];
  }
  if (
    parsed.projectResources === undefined &&
    completedRemovalResourceProjection !== undefined &&
    completedRemovalResourceProjection !== null
  ) {
    resolvedSelections.resourceProjection = [...completedRemovalResourceProjection];
  }
  let installationStatus = readInstallationStatus(targetDir, storeRoot);
  if (parsed.adopt) {
    if (!readDeclarativeProjectId(targetDir)) {
      throw new Error("`setup --adopt` requires a valid projectId in .make-docs/config.yaml.");
    }
    if (installationStatus.status === "ready") {
      throw new Error("This checkout already has a verified installation. Run `make-docs setup` without `--adopt`.");
    }
  }
  let projectState: SetupProjectState = freshInstallTarget
    ? "fresh"
    : (installationStatus.status === "recovery-required" && !hasOnlyRetirableSetupLayouts(targetDir, storeRoot))
      ? "recoverable"
    : compatibilityClassification.state === "modified-v1"
      ? "drifted"
      : completedRemovalResourceProjection === null ||
          compatibilityClassification.state === "partial-install" ||
          planningManifest?.effectiveCapabilities.length !== CAPABILITIES.length
        ? "partial"
        : "current";
  let selections = applySkillRegistrySelectionMetadata(
    resolveUnifiedSetupState({
      entry: installIntent === "reconfigure" ? "reconfigure" : "setup",
      projectState,
      selections: resolvedSelections,
      allowCapabilityExpansion: installIntent === "reconfigure",
    }).selections,
    effectiveSkillRegistry,
  );
  let selectionSource = describeSelectionSource({
    parsed,
    existingManifest: planningManifest,
    installIntent,
  });
  if (
    parsed.projectResources === undefined &&
    completedRemovalResourceProjection !== undefined &&
    completedRemovalResourceProjection !== null
  ) {
    selectionSource = "verified completed-removal resource records";
  }
  let interactiveMethodSelections: Partial<Record<"codex" | "claude-code" | "github-copilot", HarnessMethodSelection>> = {};
  // W35 R0 P5 (PRD 07 R-SETUP-CLI-17): the answer to the machine preference question of the inline machine step.
  // `null` means that the question ran and the person gave no answer.
  let inlineGitHooksPreference: boolean | null | undefined;

  if (interactive) {
    const { inspectSystemHarnesses, promptForGitHooksPreference, promptForSystemSetupMethods } = await import("./setup-system");
    const harnessSupport = inspectSystemHarnesses();
    const afterHarnessSelection = async (wizardSelections: InstallSelections): Promise<boolean> => {
      // The machine step asks the preference question only when global config holds no answer yet.
      if (inlineGitHooksPreference === undefined && !parsed.dryRun && readGitHooksPreference(storeRoot) === undefined) {
        inlineGitHooksPreference = (await promptForGitHooksPreference(undefined)) ?? null;
      }
      interactiveMethodSelections = await promptForSystemSetupMethods({
        dryRun: parsed.dryRun,
        yes: false,
        promptForMethods: true,
        methods: {
          ...(parsed.codexMethod !== undefined ? { codex: parsed.codexMethod } : {}),
          ...(parsed.claudeCodeMethod !== undefined ? { "claude-code": parsed.claudeCodeMethod } : {}),
          ...(parsed.githubCopilotMethod !== undefined ? { "github-copilot": parsed.githubCopilotMethod } : {}),
        },
        harnesses: {
          codex: wizardSelections.harnesses.codex,
          "claude-code": wizardSelections.harnesses["claude-code"],
          "github-copilot": wizardSelections.harnesses["github-copilot"],
        },
        projectHarnessIntegrations: makeDocsConfig.harnessIntegrations,
        targetRoot: targetDir,
        persistIntent: false,
      });
      return true;
    };
    if (!planningManifest && installIntent === "apply") {
      const wizardSelections = await runSelectionWizard({
        initialSelections: selections,
        introTitle: "Let's configure your make-docs install",
        projectState: parsed.adopt ? "partial" : "fresh",
        harnessSupport,
        afterHarnessSelection,
        config: makeDocsConfig,
        ...(parsed.skillsManifest
          ? { skillRegistry: effectiveSkillRegistry.registry }
          : {}),
      });
      if (!wizardSelections) {
        output.write("Installer cancelled.\n");
        return;
      }
      selections = applySkillRegistrySelectionMetadata(
        wizardSelections,
        effectiveSkillRegistry,
      );
      selectionSource = "interactive wizard selections";
    } else if (
      installIntent === "reconfigure" ||
      projectState === "partial" ||
      projectState === "drifted" ||
      projectState === "recoverable"
    ) {
      const wizardSelections = await runSelectionWizard({
        initialSelections: selections,
        introTitle: "Let's reconfigure your make-docs install",
        projectState,
        allowCapabilityExpansion: installIntent === "reconfigure",
        harnessSupport,
        afterHarnessSelection,
        config: makeDocsConfig,
        lockSkills: true,
        ...(parsed.skillsManifest
          ? { skillRegistry: effectiveSkillRegistry.registry }
          : {}),
      });
      if (!wizardSelections) {
        output.write("Installer cancelled.\n");
        return;
      }
      selections = applySkillRegistrySelectionMetadata(
        wizardSelections,
        effectiveSkillRegistry,
      );
      selectionSource = installIntent === "reconfigure"
        ? "interactive reconfigure wizard"
        : "interactive state review";
    }
  }

  const skillReconciliation = reconcileExistingInstallSkillSelection({
    existingManifest: planningManifest,
    selections,
  });
  selections = skillReconciliation.selections;
  if (skillReconciliation.routed && !jsonOutput) {
    output.write(`${EXISTING_INSTALL_SKILL_SELECTION_CHANGE_ERROR}\n`);
  }

  const {
    applyPreparedSystemSetup,
    prepareSystemSetupCommand,
    resumePendingSystemSetupCommand,
  } = await import("./setup-system");
  const systemOptions = buildProjectSetupSystemOptions({
    parsed, installIntent, makeDocsConfig, harnesses: selections.harnesses, storeRoot, targetDir,
    interactive, jsonOutput, interactiveMethodSelections, inlineGitHooksPreference,
  });
  const resumedSystemSetup = await resumePendingSystemSetupCommand(systemOptions);
  if (resumedSystemSetup) {
    if (jsonOutput) {
      writeCanonicalSetupResult({ status: resumedSystemSetup.status === "configured" ? "machine-recovered" : "blocked", dryRun: parsed.dryRun, targetRoot: targetDir, system: resumedSystemSetup, projectRecovery: priorProjectRecovery, projectChanged: recoveredProjectChanged, projectMutationState: recoveredProjectChanged ? "applied" : "none", projectActions: [], failedCondition: resumedSystemSetup.blocked[0]?.reason ?? null, nextAction: resumedSystemSetup.recoveryAction });
    } else output.write(
        resumedSystemSetup.status === "configured"
          ? "Pending machine setup is now verified. Run `make-docs setup` again for one current computer and project review.\n"
          : `Setup stopped at machine scope. ${resumedSystemSetup.recoveryAction ?? "Review the pending machine state."}\n`,
      );
    return;
  }
  let preparedSystemSetup = await prepareSystemSetupCommand(systemOptions);
  const genericMcpPlan = parsed.genericMcpClient
    ? prepareGenericMcpSetup({
        clientLabel: parsed.genericMcpClient,
        action: parsed.genericMcpAction,
      })
    : null;

  const packageMeta = readPackageMeta();
  const resourceChoice = resolveResourceSelection({explicit: parsed.projectResources, configured: makeDocsConfig.resourceProjection, manifest: planningManifest, targetRoot: targetDir});
  const resourceSelectionSource = interactive && selections.resourceProjection !== undefined ? "flag" : resourceChoice.source;
  const resourceProposal = !interactive && ["unresolved", "proposed-from-files"].includes(resourceChoice.source) ? {types: resourceChoice.types, paths: resourceChoice.paths} : undefined;
  let plan = await planInstall({
    targetDir,
    selections,
    existingManifest: planningManifest,
    completedRemovalHandoff: completedRemovalHandoff.status === "ready",
    packageMeta,
    managedFileConflictResolutions: parsed.conflictResolutions,
    skillRegistry: effectiveSkillRegistry.registry,
    preserveExistingSkills: skillReconciliation.routed,
    resourceSelectionSource,
    resourceProposal,
    operation: installIntent === "reconfigure" ? "setup.reconfigure" : "setup",
    adopt: parsed.adopt,
    allowUnresolvedReview: true,
  });

  if (parsed.adopt && parsed.conflicts === "overwrite" && findReviewableManagedFileConflicts(plan).length > 0) {
    const failedCondition = "Adoption cannot batch-overwrite files without prior local managed ownership proof.";
    const nextAction = "Run `make-docs setup --adopt --yes --conflicts keep` to preserve changed files, or review each file before replacing it.";
    if (jsonOutput) writeCanonicalSetupResult({
      status: "blocked", dryRun: parsed.dryRun, targetRoot: targetDir,
      storeBridge: storeBridgePreview, checkoutMove, storeMutationState: "none",
      projectChanged: false, projectMutationState: "none", projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
      failedCondition, nextAction,
    });
    else output.write(`${failedCondition}\n${nextAction}\n`);
    return;
  }

  const conflictPolicy = parsed.conflicts ?? (parsed.adopt ? "keep" : undefined);
  let managedFileConflictResolutions: ManagedFileConflictResolutions | undefined;
  if (conflictPolicy || parsed.conflictResolutions) {
    managedFileConflictResolutions = { ...(conflictPolicy ? resolveManagedFileConflictPolicy(plan, conflictPolicy) : {}), ...parsed.conflictResolutions };
    plan = await planInstall({
      targetDir,
      selections,
      existingManifest: planningManifest,
      completedRemovalHandoff: completedRemovalHandoff.status === "ready",
      packageMeta,
      managedFileConflictResolutions,
      skillRegistry: effectiveSkillRegistry.registry,
      preserveExistingSkills: skillReconciliation.routed,
      resourceSelectionSource,
    resourceProposal,
      operation: installIntent === "reconfigure" ? "setup.reconfigure" : "setup",
      adopt: parsed.adopt,
    });
  }
  if (interactive) {
    const managedFileConflicts = findReviewableManagedFileConflicts(plan, {includeKeptOwnership: true});
    if (managedFileConflicts.length > 0) {
      const promptedResolutions = await promptForManagedFileConflictResolutions(managedFileConflicts);
      if (!promptedResolutions) {
        output.write("Installer cancelled.\n");
        return;
      }

      managedFileConflictResolutions = {...managedFileConflictResolutions, ...promptedResolutions, ...parsed.conflictResolutions};
      plan = await planInstall({
        targetDir,
        selections,
        existingManifest: planningManifest,
        completedRemovalHandoff: completedRemovalHandoff.status === "ready",
        packageMeta,
        managedFileConflictResolutions,
        skillRegistry: effectiveSkillRegistry.registry,
        preserveExistingSkills: skillReconciliation.routed,
        resourceSelectionSource,
    resourceProposal,
        operation: installIntent === "reconfigure" ? "setup.reconfigure" : "setup",
        adopt: parsed.adopt,
      });
    }
  }

  try { validatePlannedInstallationLedger(plan, planningManifest); }
  catch(error) {
    const failedCondition=error instanceof Error?error.message:String(error);
    const nextAction=plan.resourceProposal?.nextAction ?? "Review and repair the named ownership item with an explicit --conflict-resolution <path>=overwrite where supported; no installation record was saved.";
    if(jsonOutput) writeCanonicalSetupResult({status:"blocked",dryRun:parsed.dryRun,targetRoot:targetDir,prepared:preparedSystemSetup,storeBridge:storeBridgePreview,projectRecovery:priorProjectRecovery,projectChanged:recoveredProjectChanged,projectMutationState:recoveredProjectChanged?"applied":"none",projectActions:plan.actions,ownershipItems:plan.ownershipItems,installedAssets:plan.installedAssets,resourcesSource:plan.resourcesSource,resourceProposal:plan.resourceProposal,failedCondition,nextAction});
    else output.write(`${failedCondition}\n${nextAction}\n`);
    return;
  }
  compatibilityClassification = scopeCompatibilityToInstallPlan({
    classification: compatibilityClassification,
    plan,
    completedRemovalHandoff: completedRemovalHandoff.status === "ready",
  });
  freshInstallTarget = isFreshInstallTarget({
    targetDir,
    existingManifest,
    installIntent,
    classification: compatibilityClassification,
  });
  if (!predictedPostBridgeManifest) {
    guardCompatibilityDisposition({
      classification: compatibilityClassification,
      interactive,
      freshInstallTarget,
    });
  }

  if (!hasEffectiveCapabilities(plan.profile)) {
    throw new Error("At least one capability must remain enabled.");
  }

  const buildReviewedHarnessIntegrations = (): ProjectHarnessIntegrationRecord[] => {
    const reviewed = (Object.keys(selections.harnesses) as Array<keyof typeof selections.harnesses>)
      .filter(harness => selections.harnesses[harness])
      .filter(harness => {
        const harnessPlan = preparedSystemSetup.plans.find(candidate => candidate.harness === harness);
        return harnessPlan?.status !== "blocked" && harnessPlan?.status !== "unsupported";
      })
      .map((harness): ProjectHarnessIntegrationRecord => {
        const method = preparedSystemSetup.selections[harness];
        if (method === "none") return { harness, mode: "disable" };
        const accessCeiling = preparedSystemSetup.intent.config.settings.harnesses[harness]?.accessCeiling;
        if (!accessCeiling) throw new Error(`No reviewed access ceiling exists for ${harness}.`);
        return { harness, mode: "narrow", method, accessCeiling: { ...accessCeiling } };
      });
    if (genericMcpPlan) reviewed.push(genericMcpProjectIntent(genericMcpPlan));
    return reviewed;
  };
  let reviewedHarnessIntegrations = buildReviewedHarnessIntegrations();
  let plannedConfigValue = plan.actions.find(action =>
    action.relativePath === ".make-docs/config.yaml" && action.content !== undefined
  )?.content ?? "{}\n";
  let plannedConfigContent = typeof plannedConfigValue === "string"
    ? plannedConfigValue
    : Buffer.from(plannedConfigValue).toString("utf8");
  // PRD 38 R-ID-8: setup writes the proposed name only into the config that it
  // creates for a new project. A config that exists is never given a name.
  const planNewProjectName = (): NewProjectNameDecision | null =>
    freshInstallTarget && !existsSync(getMakeDocsConfigPath(targetDir))
      ? decideProjectNameForNewConfig(targetDir, name => findProjectNameHolderForSetup(targetDir, name, storeRoot))
      : null;
  setupNewProjectName = planNewProjectName();
  // W35 R0 P5 (PRD 07 R-SETUP-CLI-19): "new project" has the meaning of the project name rule above. It is read here, before any write.
  const gitHookNewProject = freshInstallTarget && !existsSync(getMakeDocsConfigPath(targetDir));
  if (setupNewProjectName?.state === "write") {
    plannedConfigContent = addProjectNameToNewConfig(plannedConfigContent, setupNewProjectName.name);
  }
  let projectHarnessConfig = planProjectHarnessIntegrationWrite({
    targetDir,
    reviewed: reviewedHarnessIntegrations,
    reviewedResourceProjection: freshInstallTarget || makeDocsConfig.resourceProjection !== undefined
      ? selections.resourceProjection
      : undefined,
    contentWhenMissing: plannedConfigContent,
  });

  let hasPlannedChanges = Boolean(plan.forceManifestWrite) || plan.actions.some((action) => action.type !== "noop") || projectHarnessConfig.changed;
  let requiresProjectIdMigration = Boolean(existingManifest && !existingManifest.projectId);
  let hasInstallMutation = hasPlannedChanges || requiresProjectIdMigration || Boolean(parsed.adopt);
  let reviewedProjectFingerprint = setupProjectReviewFingerprint(
    plan,
    projectHarnessConfig,
  );

  const reloadProjectReview = async (): Promise<"changed" | "unchanged" | "cancelled"> => {
    const previousFingerprint = reviewedProjectFingerprint;
    legacyState = previewLegacyInstallationState(targetDir);
    if (legacyState.blockers.length) {
      throw new Error(
        `Legacy installation state requires review before setup: ${legacyState.blockers.join("; ")}`,
      );
    }
    compatibilityClassification = await classifyCompatibilityState({ targetDir });
    completedRemovalHandoff = reviewCompletedRemovalHandoff(targetDir, storeRoot);
    assertCompletedRemovalHandoffUsable(completedRemovalHandoff);
    existingManifest = compatibilityClassification.evidence.manifestTrust.parseable
      ? loadManifest(targetDir) ?? legacyState.manifest
      : null;
    planningManifest = existingManifest ?? (
      completedRemovalHandoff.status === "ready"
        ? completedRemovalHandoff.beforeManifest
        : null
    );
    freshInstallTarget = isFreshInstallTarget({
      targetDir,
      existingManifest: planningManifest,
      installIntent,
      classification: compatibilityClassification,
    });
    if (completedRemovalHandoff.status !== "ready") {
      guardCompatibilityDisposition({
        classification: compatibilityClassification,
        interactive,
        freshInstallTarget,
      });
    }
    installationStatus = readInstallationStatus(targetDir, storeRoot);
    projectState = freshInstallTarget
      ? "fresh"
      : (installationStatus.status === "recovery-required" && !hasOnlyRetirableSetupLayouts(targetDir, storeRoot))
        ? "recoverable"
        : compatibilityClassification.state === "modified-v1"
          ? "drifted"
          : completedRemovalResourceProjection === null ||
              compatibilityClassification.state === "partial-install" ||
              planningManifest?.effectiveCapabilities.length !== CAPABILITIES.length
            ? "partial"
            : "current";

    plan = await planInstall({
      targetDir,
      selections,
      existingManifest: planningManifest,
      completedRemovalHandoff: completedRemovalHandoff.status === "ready",
      packageMeta,
      ...(managedFileConflictResolutions ? { managedFileConflictResolutions } : {}),
      skillRegistry: effectiveSkillRegistry.registry,
      preserveExistingSkills: skillReconciliation.routed,
      resourceSelectionSource,
    resourceProposal,
      operation: installIntent === "reconfigure" ? "setup.reconfigure" : "setup",
      adopt: parsed.adopt,
    });
    if (conflictPolicy) {
      managedFileConflictResolutions = {
        ...managedFileConflictResolutions,
        ...resolveManagedFileConflictPolicy(plan, conflictPolicy),
        ...parsed.conflictResolutions,
      };
      plan = await planInstall({
        targetDir,
        selections,
        existingManifest: planningManifest,
        completedRemovalHandoff: completedRemovalHandoff.status === "ready",
        packageMeta,
        managedFileConflictResolutions,
        skillRegistry: effectiveSkillRegistry.registry,
        preserveExistingSkills: skillReconciliation.routed,
        resourceSelectionSource,
    resourceProposal,
        operation: installIntent === "reconfigure" ? "setup.reconfigure" : "setup",
        adopt: parsed.adopt,
      });
    }

    if (interactive) {
      const refreshedConflicts = findReviewableManagedFileConflicts(plan, {includeKeptOwnership: true});
      if (refreshedConflicts.length > 0) {
        const refreshedResolutions =
          await promptForManagedFileConflictResolutions(refreshedConflicts);
        if (!refreshedResolutions) {
          output.write("Installer cancelled.\n");
          return "cancelled";
        }
        managedFileConflictResolutions = {
          ...managedFileConflictResolutions,
          ...refreshedResolutions,
        };
        plan = await planInstall({
          targetDir,
          selections,
          existingManifest: planningManifest,
          completedRemovalHandoff: completedRemovalHandoff.status === "ready",
          packageMeta,
          managedFileConflictResolutions,
          skillRegistry: effectiveSkillRegistry.registry,
          preserveExistingSkills: skillReconciliation.routed,
          resourceSelectionSource,
    resourceProposal,
          operation: installIntent === "reconfigure" ? "setup.reconfigure" : "setup",
          adopt: parsed.adopt,
        });
      }
    }

    compatibilityClassification = scopeCompatibilityToInstallPlan({
      classification: compatibilityClassification,
      plan,
      completedRemovalHandoff: completedRemovalHandoff.status === "ready",
    });
    freshInstallTarget = isFreshInstallTarget({
      targetDir,
      existingManifest,
      installIntent,
      classification: compatibilityClassification,
    });
    guardCompatibilityDisposition({
      classification: compatibilityClassification,
      interactive,
      freshInstallTarget,
    });

    if (!hasEffectiveCapabilities(plan.profile)) {
      throw new Error("At least one capability must remain enabled.");
    }
    plannedConfigValue = plan.actions.find(action =>
      action.relativePath === ".make-docs/config.yaml" && action.content !== undefined
    )?.content ?? "{}\n";
    plannedConfigContent = typeof plannedConfigValue === "string"
      ? plannedConfigValue
      : Buffer.from(plannedConfigValue).toString("utf8");
    setupNewProjectName = planNewProjectName();
    if (setupNewProjectName?.state === "write") {
      plannedConfigContent = addProjectNameToNewConfig(plannedConfigContent, setupNewProjectName.name);
    }
    projectHarnessConfig = planProjectHarnessIntegrationWrite({
      targetDir,
      reviewed: reviewedHarnessIntegrations,
      reviewedResourceProjection: freshInstallTarget || makeDocsConfig.resourceProjection !== undefined
        ? selections.resourceProjection
        : undefined,
      contentWhenMissing: plannedConfigContent,
    });
    hasPlannedChanges = Boolean(plan.forceManifestWrite) || plan.actions.some((action) => action.type !== "noop") || projectHarnessConfig.changed;
    requiresProjectIdMigration = Boolean(existingManifest && !existingManifest.projectId);
    hasInstallMutation = hasPlannedChanges || requiresProjectIdMigration || Boolean(parsed.adopt);
    reviewedProjectFingerprint = setupProjectReviewFingerprint(
      plan,
      projectHarnessConfig,
    );
    return reviewedProjectFingerprint !== previousFingerprint ? "changed" : "unchanged";
  };
  const hasMachineMutation = preparedSystemSetup.changed || Boolean(genericMcpPlan?.changed) || storeBridgePreview.changes.store.length > 0;
  if (deferredLayoutReview && (!hasInstallMutation || hasMachineMutation)) {
    const nextAction = pendingLayoutApplyNextAction(targetDir, storeRoot) ?? installationStatus.nextAction;
    const reason = "This setup run cannot retire the prepared layout before its other work. Apply the reviewed layout first.";
    const review = {...blockSetupProjectRecovery(deferredLayoutReview, null, reason), nextAction};
    if (jsonOutput) writeCanonicalSetupResult({status: "blocked", dryRun: parsed.dryRun, targetRoot: targetDir, prepared: preparedSystemSetup, storeBridge: storeBridgePreview, projectRecovery: review, projectChanged: false, projectMutationState: "none", projectActions: plan.actions, failedCondition: reason, nextAction});
    else output.write(`${reason}\n${renderSetupProjectRecovery(review)}`);
    return;
  }

  if (!jsonOutput) note(preparedSystemSetup.review, "This computer");
  if (!jsonOutput && genericMcpPlan) note(renderGenericMcpSetupResult(genericMcpPlan), "Generic MCP client");
  if (!jsonOutput && storeBridgePreview.changes.store.length) {
    output.write("Store prerequisite for This computer:\n");
    for (const change of storeBridgePreview.changes.store) output.write(`- ${change}\n`);
    output.write("- Approval boundary: the This computer approval covers this prerequisite. It does not approve project files.\n");
    output.write(`Next: ${storeBridgePreview.nextAction}\n`);
  }
  // An existing-install sync applies through the setup migration, which leaves Skill file changes to `setup skills` (PRD 08 R-SKILL-SETUP-6).
  // Recomputed from the current plan, because a later review reload can replace the plan.
  const skillChangesLeftNow = () => !parsed.adopt && !freshInstallTarget && hasInstallMutation &&
    completedRemovalHandoff.status !== "ready" ? skillChangesLeftForSkillsSetup(plan) : [];
  // The folder is text after the command, so it is the full path, not the path as typed.
  const skillRouteTarget = parsed.targetDir ? targetDir : undefined;
  const skillChangesLeft = skillChangesLeftNow();
  const shownProjectActions: PlannedAction[] = skillChangesLeft.length === 0 ? plan.actions : plan.actions.map((action) =>
    skillChangesLeft.includes(action)
      ? { ...action, type: "skip" as const, reason: skillChangesNextAction(skillChangesLeft.length, skillRouteTarget) }
      : action,
  );
  if (!jsonOutput) printPlan({
    actions: shownProjectActions,
    dryRun: parsed.dryRun,
    existingManifest: planningManifest,
    installIntent,
    packageName: plan.packageName,
    packageVersion: plan.packageVersion,
    selectionSource,
    targetDir,
    compatibilityClassification: freshInstallTarget ? null : compatibilityClassification,
    config: makeDocsConfig,
    selectedResourceTypes: plan.profile.selections.resourceProjection,
    selectedCapabilities: plan.profile.effectiveCapabilities,
    stops: plan.stops ?? [],
  });
  if (!jsonOutput && projectHarnessConfig.changed) {
    output.write("Project harness intent: update .make-docs/config.yaml after machine verification.\n");
  }

  // W35 R0 P5 (PRD 07 R-SETUP-CLI-15 to R-SETUP-CLI-23): the git hooks of this project. Setup shows each hook path
  // and the exact block before it writes, and it installs the hooks only after the project is set up.
  let gitHooksDecision = decideSetupGitHooks({
    targetDir,
    storeRoot,
    hookInput: parsed.gitHooks,
    interactive,
    yes: parsed.yes,
    dryRun: parsed.dryRun,
    preferenceOn: preparedSystemSetup.gitHooksPreference?.after === true,
    newProject: gitHookNewProject,
  });
  setupGitHooks = { decision: gitHooksDecision, applied: null };
  if (!jsonOutput) {
    if (gitHooksDecision.mode === "install" || gitHooksDecision.mode === "ask") note(renderSetupGitHookReview(gitHooksDecision), "Git hooks");
    else if (gitHooksDecision.line) output.write(`${gitHooksDecision.line}\n`);
  }

  if (!jsonOutput && plan.resourceProposal) note(`Keep these bodies: ${plan.resourceProposal.paths.join(", ")}. Choose --project-resources <types|none> explicitly; physical presence does not select types or prove ownership.`, "Resource selection");
  if (!jsonOutput && plan.ownershipItems?.length) note(plan.ownershipItems.map(item => `${item.path}: ${item.classification}. ${item.outcome} Missing proof: ${item.missingProof.join(", ") || "none"}. Choices: ${item.allowedDispositions.join(", ")}.`).join("\n"), "File ownership");
  const unresolvedManagedFileConflicts = findReviewableManagedFileConflicts(plan);
  if (parsed.dryRun && unresolvedManagedFileConflicts.length === 0) {
    const skillRoute = skillChangesLeft.length > 0 ? ` ${skillChangesNextAction(skillChangesLeft.length, skillRouteTarget)}` : "";
    if (jsonOutput) writeCanonicalSetupResult({ status: "planned", dryRun: true, targetRoot: targetDir, prepared: preparedSystemSetup, genericMcp: genericMcpPlan, storeBridge: storeBridgePreview, projectRecovery: priorProjectRecovery, projectChanged: hasInstallMutation, projectActions: shownProjectActions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal, failedCondition: null, nextAction: hasInstallMutation || hasMachineMutation ? `Run setup with the same choices and --yes to apply this plan.${skillRoute}` : null });
    else output.write(`\nDry run complete.${skillRoute}\n`);
    return;
  }

  if (unresolvedManagedFileConflicts.length > 0) {
    const migrationReviewBlock = getInstallPlanMigrationReviewBlock(plan);
    const failedCondition = [
      "Non-interactive make-docs runs cannot apply unresolved managed-file diffs.",
      "",
      ...buildCompatibilitySummaryLines(compatibilityClassification),
      "",
      migrationReviewBlock?.failedCondition ??
        [
          "Conflicting managed files:",
          ...unresolvedManagedFileConflicts.map(
            (conflict) => `- ${conflict.relativePath}: ${conflict.reason}`,
          ),
        ].join("\n"),
    ].join("\n");
    const nextAction =
      migrationReviewBlock?.nextAction ??
      "Run setup with `--conflicts keep` to preserve changed files, or review the conflicts interactively.";
    if (jsonOutput) {
      writeCanonicalSetupResult({
        status: "blocked",
        dryRun: parsed.dryRun,
        targetRoot: targetDir,
        prepared: preparedSystemSetup,
        genericMcp: genericMcpPlan,
        storeBridge: storeBridgePreview,
        projectRecovery: priorProjectRecovery,
        storeMutationState: "none",
        projectChanged: recoveredProjectChanged,
        projectMutationState: recoveredProjectChanged ? "applied" : "none",
        projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
        failedCondition,
        nextAction,
      });
      return;
    }
    throw new Error(`${failedCondition}\n\nNext: ${nextAction}`);
  }

  if (
    !freshInstallTarget &&
    hasInstallMutation &&
    completedRemovalHandoff.status !== "ready"
  ) {
    const migrationReviewBlock = getInstallPlanMigrationReviewBlock(plan);
    if (migrationReviewBlock) {
      if (jsonOutput) {
        writeCanonicalSetupResult({
          status: "blocked",
          dryRun: false,
          targetRoot: targetDir,
          prepared: preparedSystemSetup,
          genericMcp: genericMcpPlan,
          storeBridge: storeBridgePreview,
          projectRecovery: priorProjectRecovery,
          storeMutationState: "none",
          projectChanged: recoveredProjectChanged,
          projectMutationState: recoveredProjectChanged ? "applied" : "none",
          projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
          failedCondition: migrationReviewBlock.failedCondition,
          nextAction: migrationReviewBlock.nextAction,
        });
      } else {
        output.write(
          `${migrationReviewBlock.failedCondition}\nNext: ${migrationReviewBlock.nextAction}\n`,
        );
      }
      return;
    }
  }

  let systemApproved = parsed.yes || !hasMachineMutation;
  if (interactive && hasMachineMutation) {
    const proceed = await confirm({
      message: "Apply the reviewed changes to this computer?",
      initialValue: false,
      active: "Yes",
      inactive: "No",
      withGuide: true,
    });
    stopOnCancel(proceed);
    systemApproved = !isCancel(proceed) && Boolean(proceed);
  }

  let projectApproved = parsed.yes || !hasInstallMutation;
  if (interactive && hasInstallMutation) {
    const proceed = await confirm({
      message: getApplyConfirmationMessage({
        existingManifest: planningManifest,
        installIntent,
      }),
      initialValue: true,
      active: "Yes",
      inactive: "No",
      withGuide: true,
    });
    stopOnCancel(proceed);
    projectApproved = !isCancel(proceed) && Boolean(proceed);
  }

  // The hook offer is for this one project. "No" is first, except with the machine preference on in a new project.
  if (gitHooksDecision.mode === "ask" && systemApproved && projectApproved) {
    const answer = await confirm({
      message: "Install these three Make Docs git hooks for this project?",
      initialValue: gitHooksDecision.askDefault,
      active: "Yes",
      inactive: "No",
      withGuide: true,
    });
    stopOnCancel(answer);
    gitHooksDecision = answerSetupGitHooks(gitHooksDecision, !isCancel(answer) && Boolean(answer));
    setupGitHooks = { decision: gitHooksDecision, applied: null };
    if (gitHooksDecision.line) output.write(`${gitHooksDecision.line}\n`);
  }

  if (!systemApproved) {
    if (jsonOutput) writeCanonicalSetupResult({ status: "blocked", dryRun: false, targetRoot: targetDir, prepared: preparedSystemSetup, genericMcp: genericMcpPlan, storeBridge: storeBridgePreview, projectRecovery: priorProjectRecovery, storeMutationState: "none", projectChanged: recoveredProjectChanged, projectMutationState: recoveredProjectChanged ? "applied" : "none", projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal, failedCondition: "Machine setup was not approved.", nextAction: "Run setup with --yes after you review the plan." });
    else output.write("Machine setup was not approved. No system or project files were changed.\n");
    return;
  }

  let appliedStoreBridge = storeBridgePreview;
  const storeWasThere = existsSync(getStoreDatabasePath(storeRoot));
  try {
    const checkpoint9 = executeStoreCheckpoint9Migration({
      projectRoot: targetDir,
      storeRoot,
    });
    if (!checkpoint9.setupMayContinue) {
      throw new Checkpoint9ReceiptProjectionError(checkpoint9);
    }
    if (!storeWasThere) noteSetupChange("store", "Setup created it.");
    else if (storeBridgePreview.changes.store.length > 0) noteSetupChange("store", `It has the new format now.${"migration" in checkpoint9 && checkpoint9.migration?.backupPath ? ` Backup: ${checkpoint9.migration.backupPath}` : ""}`);
    const observedStoreBridge = previewStoreCompatibilityBridge(storeRoot);
    appliedStoreBridge = {
      ...storeBridgePreview,
      storeState: observedStoreBridge.storeState,
      blockers: observedStoreBridge.blockers,
      nextAction: observedStoreBridge.nextAction,
    };
  } catch (error) {
    // A project name refusal states its reason once, and its own next action below.
    const nameRefusal = error instanceof ProjectNameInvalidError || error instanceof ProjectNameTakenError ? error : null;
    const failedCondition = nameRefusal
      ? `${nameRefusal.reason} Make Docs refused this Store write.`
      : error instanceof Error ? error.message : String(error);
    let observedStoreBridge = storeBridgePreview;
    try {
      observedStoreBridge = previewStoreCompatibilityBridge(storeRoot);
    } catch {
      // Keep the reviewed preview when the failed Store condition also blocks readback.
    }
    const nextAction = storePrerequisiteFailureAction(error);
    const failedStoreBridge = {
      ...storeBridgePreview,
      storeState: observedStoreBridge.storeState,
      blockers: observedStoreBridge.blockers,
      nextAction,
    };
    // A Store that needed no conversion was not changed by the bridge, so it reports "none".
    const storeMutationState = storeBridgePreview.changes.store.length === 0
      ? "none" as const
      : observedStoreBridge.storeState === "supported-current"
      ? "applied" as const
      : observedStoreBridge.storeState === storeBridgePreview.storeState &&
          observedStoreBridge.sourceSchemaVersion === storeBridgePreview.sourceSchemaVersion
        ? "none" as const
        : "partial" as const;
    if (jsonOutput) {
      writeCanonicalSetupResult({
        status: "blocked",
        dryRun: false,
        targetRoot: targetDir,
        prepared: preparedSystemSetup,
        genericMcp: genericMcpPlan,
        storeBridge: failedStoreBridge,
        projectRecovery: priorProjectRecovery,
        storeMutationState,
        projectChanged: recoveredProjectChanged,
        projectMutationState: recoveredProjectChanged ? "applied" : "none",
        projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
        failedCondition,
        nextAction,
      });
    } else {
      output.write(`${nameRefusal ? "Setup stopped at the project name." : "Setup stopped at the Store prerequisite."} ${failedCondition}\nNext: ${nextAction}\n`);
    }
    return;
  }

  const reviewedSystemFingerprint = setupSystemReviewFingerprint(preparedSystemSetup);
  const refreshedSystemSetup = await prepareSystemSetupCommand({
    ...systemOptions,
    promptForMethods: false,
    methods: { ...preparedSystemSetup.selections },
  });
  const systemReviewChanged = setupSystemReviewFingerprint(refreshedSystemSetup) !== reviewedSystemFingerprint;
  preparedSystemSetup = refreshedSystemSetup;
  reviewedHarnessIntegrations = buildReviewedHarnessIntegrations();
  if (systemReviewChanged) {
    if (!jsonOutput) {
      output.write(
        "The verified Store state changed the computer review. Review the current computer plan.\n",
      );
      note(preparedSystemSetup.review, "This computer");
    }
    systemApproved = parsed.yes || !preparedSystemSetup.changed;
    if (interactive && preparedSystemSetup.changed) {
      const proceed = await confirm({
        message: "Apply the reviewed changes to this computer?",
        initialValue: false,
        active: "Yes",
        inactive: "No",
        withGuide: true,
      });
      stopOnCancel(proceed);
      systemApproved = !isCancel(proceed) && Boolean(proceed);
    }
    if (!systemApproved) {
      const nextAction = "Run `make-docs setup` again to review the current computer and project plans.";
      if (jsonOutput) {
        writeCanonicalSetupResult({
          status: "blocked",
          dryRun: false,
          targetRoot: targetDir,
          prepared: preparedSystemSetup,
          genericMcp: genericMcpPlan,
          storeBridge: appliedStoreBridge,
          projectRecovery: priorProjectRecovery,
          storeMutationState: storeBridgePreview.changes.store.length > 0 ? "applied" : "none",
          projectChanged: recoveredProjectChanged,
          projectMutationState: recoveredProjectChanged ? "applied" : "none",
          projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
          failedCondition: "The refreshed computer setup was not approved.",
          nextAction,
        });
      } else {
        output.write(`The refreshed computer changes were not approved. Setup did not apply the refreshed computer or project plan. Next: ${nextAction}\n`);
      }
      return;
    }
  }

  const postStoreProjectReview = await reloadProjectReview();
  if (postStoreProjectReview === "cancelled") return;
  if ((installationStatus.status === "recovery-required" && !hasOnlyRetirableSetupLayouts(targetDir, storeRoot))) {
    return runCli(argv, priorProjectRecovery, recoveredProjectChanged);
  }
  if (postStoreProjectReview === "changed") {
    if (!jsonOutput) {
      output.write(
        "The verified Store state changed the project review. Review the current project plan.\n",
      );
      printPlan({
        actions: plan.actions,
        dryRun: false,
        existingManifest: planningManifest,
        installIntent,
        packageName: plan.packageName,
        packageVersion: plan.packageVersion,
        selectionSource,
        targetDir,
        compatibilityClassification: freshInstallTarget ? null : compatibilityClassification,
        config: makeDocsConfig,
        selectedResourceTypes: plan.profile.selections.resourceProjection,
        selectedCapabilities: plan.profile.effectiveCapabilities,
        stops: plan.stops ?? [],
      });
      if (projectHarnessConfig.changed) {
        output.write("Project harness intent: update .make-docs/config.yaml after machine verification.\n");
      }
    }
    const refreshedConflicts = findReviewableManagedFileConflicts(plan);
    if (!interactive && refreshedConflicts.length > 0) {
      throw new Error(
        [
          "The verified Store state changed the project plan and found unresolved managed-file diffs.",
          "Run `make-docs setup` without `--yes` to review the conflicts interactively.",
          "",
          ...buildCompatibilitySummaryLines(compatibilityClassification),
          "",
          "Conflicting managed files:",
          ...refreshedConflicts.map((conflict) => `- ${conflict.relativePath}`),
        ].join("\n"),
      );
    }
    if (projectApproved) {
      projectApproved = parsed.yes || !hasInstallMutation;
      if (interactive && hasInstallMutation) {
        const proceed = await confirm({
          message: getApplyConfirmationMessage({ existingManifest: planningManifest, installIntent }),
          initialValue: true,
          active: "Yes",
          inactive: "No",
          withGuide: true,
        });
        stopOnCancel(proceed);
        projectApproved = !isCancel(proceed) && Boolean(proceed);
      }
    }
  }

  const systemSetup = await applyPreparedSystemSetup(preparedSystemSetup);
  const appliedGenericMcpPlan = genericMcpPlan ? applyGenericMcpSetup(genericMcpPlan) : null;
  if (preparedSystemSetup.changed || genericMcpPlan?.changed) noteSetupChange("computer", "The changes that you approved for this computer are there.");
  if (!jsonOutput && appliedGenericMcpPlan?.configuration) {
    output.write(renderGenericMcpSetupResult(appliedGenericMcpPlan));
  }
  if (systemSetup.projectMayProceed === false ||
      (systemSetup.projectMayProceed === undefined && ["blocked", "failed", "recovery"].includes(systemSetup.status))) {
    if (jsonOutput) writeCanonicalSetupResult({ status: "blocked", dryRun: false, targetRoot: targetDir, system: systemSetup, prepared: preparedSystemSetup, genericMcp: appliedGenericMcpPlan, storeBridge: appliedStoreBridge, projectRecovery: priorProjectRecovery, projectChanged: recoveredProjectChanged, projectMutationState: recoveredProjectChanged ? "applied" : "none", projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal, failedCondition: systemSetup.blocked[0]?.reason ?? systemSetup.status, nextAction: systemSetup.nextAction });
    else output.write(`Setup stopped at machine scope. ${systemSetup.nextAction ?? "Review the machine state."}\n`);
    return;
  }

  if (!projectApproved) {
    if (jsonOutput) writeCanonicalSetupResult({ status: "blocked", dryRun: false, targetRoot: targetDir, system: systemSetup, prepared: preparedSystemSetup, genericMcp: appliedGenericMcpPlan, storeBridge: appliedStoreBridge, projectRecovery: priorProjectRecovery, projectChanged: recoveredProjectChanged, projectMutationState: recoveredProjectChanged ? "applied" : "none", projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal, failedCondition: "Project setup was not approved.", nextAction: "Run setup with --yes after you review the project plan." });
    else output.write("This computer remains configured. Project setup was not approved. Run `make-docs setup` to review the project change.\n");
    return;
  }

  let projectPrerequisiteChanged = recoveredProjectChanged;
  if (legacyState.sources.length) {
    const imported = importLegacyInstallationState(targetDir, storeRoot);
    projectPrerequisiteChanged = true;
    noteSetupChange("project", "The install record of this project moved from its old file into the Store.");
    if (imported.recoveryRequired) {
      return runCli(argv, priorProjectRecovery, true);
    }
    const postImportProjectReview = await reloadProjectReview();
    if (postImportProjectReview === "cancelled") return;
    if ((installationStatus.status === "recovery-required" && !hasOnlyRetirableSetupLayouts(targetDir, storeRoot))) {
      return runCli(argv, priorProjectRecovery, true);
    }
    if (postImportProjectReview === "changed") {
      if (!jsonOutput) {
        output.write(
          "The legacy installation transfer changed the project review. Review the current project plan.\n",
        );
        printPlan({
          actions: plan.actions,
          dryRun: false,
          existingManifest: planningManifest,
          installIntent,
          packageName: plan.packageName,
          packageVersion: plan.packageVersion,
          selectionSource,
          targetDir,
          compatibilityClassification: freshInstallTarget ? null : compatibilityClassification,
          config: makeDocsConfig,
          selectedResourceTypes: plan.profile.selections.resourceProjection,
          selectedCapabilities: plan.profile.effectiveCapabilities,
          stops: plan.stops ?? [],
        });
        if (projectHarnessConfig.changed) {
          output.write("Project harness intent: update .make-docs/config.yaml after machine verification.\n");
        }
      }
      const refreshedConflicts = findReviewableManagedFileConflicts(plan);
      if (!interactive && refreshedConflicts.length > 0) {
        throw new Error(
          [
            "The legacy installation transfer changed the project plan and found unresolved managed-file diffs.",
            "Run `make-docs setup` without `--yes` to review the conflicts interactively.",
            "",
            ...buildCompatibilitySummaryLines(compatibilityClassification),
            "",
            "Conflicting managed files:",
            ...refreshedConflicts.map((conflict) => `- ${conflict.relativePath}`),
          ].join("\n"),
        );
      }
      projectApproved = parsed.yes || !hasInstallMutation;
      if (interactive && hasInstallMutation) {
        const proceed = await confirm({
          message: getApplyConfirmationMessage({ existingManifest: planningManifest, installIntent }),
          initialValue: true,
          active: "Yes",
          inactive: "No",
          withGuide: true,
        });
        stopOnCancel(proceed);
        projectApproved = !isCancel(proceed) && Boolean(proceed);
      }
      if (!projectApproved) {
        if (jsonOutput) {
          writeCanonicalSetupResult({
            status: "blocked",
            dryRun: false,
            targetRoot: targetDir,
            system: systemSetup,
            prepared: preparedSystemSetup,
            genericMcp: appliedGenericMcpPlan,
            storeBridge: appliedStoreBridge,
            projectRecovery: priorProjectRecovery,
            projectChanged: true,
            projectMutationState: "applied",
            projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
            failedCondition: "The current project plan was not approved after legacy transfer.",
            nextAction: "Run setup again to review the current project plan.",
          });
        } else {
          output.write(
            "This computer remains configured. Legacy state was transferred. " +
            "The current project plan was not approved. Run `make-docs setup` to review it.\n",
          );
        }
        return;
      }
    }
  }
  let applied: ReturnType<typeof applyProjectPlan>;
  try {
    applied = applyProjectPlan({
      targetDir,
      storeRoot,
      plan,
      existingManifest,
      compatibility: compatibilityClassification,
      projectHarnessConfig,
      changesExistingInstall: !freshInstallTarget && hasInstallMutation && completedRemovalHandoff.status !== "ready",
      importedLegacyState: legacyState.sources.length > 0,
      adopt: Boolean(parsed.adopt),
      skillRouteTarget,
    });
  } catch (error) {
    const failedCondition = error instanceof Error ? error.message : String(error);
    if (jsonOutput) {
      const failedProjectStatus = readInstallationStatus(targetDir, storeRoot);
      const projectMutationState = failedProjectStatus.status === "recovery-required"
        ? "partial" as const
        : projectPrerequisiteChanged
          ? "applied" as const
          : "none" as const;
      writeCanonicalSetupResult({
        status: "blocked",
        dryRun: false,
        targetRoot: targetDir,
        system: systemSetup,
        prepared: preparedSystemSetup,
        genericMcp: appliedGenericMcpPlan,
        storeBridge: appliedStoreBridge,
        projectRecovery: priorProjectRecovery,
        projectChanged: projectMutationState !== "none",
        projectMutationState,
        projectActions: plan.actions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
        failedCondition,
        nextAction: pendingLayoutApplyNextAction(targetDir, storeRoot) ?? "Run make-docs setup again to review and recover the project change.",
      });
      return;
    }
    const pendingLayoutAction = pendingLayoutApplyNextAction(targetDir, storeRoot);
    if (pendingLayoutAction) output.write(`Next: ${pendingLayoutAction}\n`);
    else if (systemSetup.status === "configured" || systemSetup.status === "unchanged") {
      output.write(
        "This computer remains configured. Project scope failed. Run `make-docs setup` to review and resume the project change.\n",
      );
    }
    throw error;
  }

  // Explicit migration signal for pre-identifier installs (PRD 38 R-ID-1):
  // when an existing manifest predates the stable project identifier, this
  // apply minted one, and the user is told rather than it happening silently.
  if (existingManifest && !existingManifest.projectId && applied.manifest.projectId) {
    output.write(
      `Minted stable project identifier ${applied.manifest.projectId} in .make-docs/config.yaml ` +
        "(this install predated project identifiers; the identifier keys this project's " +
        "operational state in the global store and never changes).\n",
    );
  }

  if (hasInstallMutation && !jsonOutput) {
    writeApplyCompletionSummary({
      existingManifest: planningManifest,
      installIntent,
      manifest: applied.manifest,
      targetDir,
    });
  }

  // PRD 38 R-ID-8: say what setup did about the name of a new project. A name
  // problem never fails setup.
  if (setupNewProjectName?.state === "write" && readSetupWrittenProjectName(targetDir) === setupNewProjectName.name) {
    // Another project can take the name between the plan and the write. The Store then keeps no name for this project.
    setupNewProjectNameRefused = findProjectNameHolderForSetup(targetDir, setupNewProjectName.name, storeRoot) !== null;
    if (!jsonOutput) {
      output.write(setupNewProjectNameRefused
        ? `Project name: setup wrote projectName: ${setupNewProjectName.name} to .make-docs/config.yaml, but another project in this Store holds that name. ${SETUP_NAME_REFUSED_NEXT_ACTION}\n`
        : `Project name: setup wrote projectName: ${setupNewProjectName.name} to .make-docs/config.yaml. You can change it in that file.\n`);
    }
  } else if (setupNewProjectName?.state === "skip" && !jsonOutput) {
    output.write(`${describeNewProjectNameForSetup(setupNewProjectName).replace("Setup writes no name", "Setup wrote no name")}\n`);
  }

  // W35 R0 P5: install the git hooks that the person selected. A refusal here installs no hook, says why in one
  // line, and the setup result stays as it is.
  if (gitHooksDecision.mode === "install") {
    let appliedGitHooks: GitHookApplyResult;
    try {
      appliedGitHooks = applySetupGitHooks(gitHooksDecision, { targetDir, storeRoot, appliedVersion: packageMeta.version });
    } catch (error) {
      appliedGitHooks = { status: "refused", reason: `Make Docs could not write the git hooks: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`, hooks: [] };
    }
    setupGitHooks = { decision: gitHooksDecision, applied: appliedGitHooks };
    if (!jsonOutput) output.write(`${renderSetupGitHooksResult(appliedGitHooks)}\n`);
  }

  const retiredLayoutOperationIds = applied.retiredLayoutOperationIds ?? [];
  const retiredLayoutNextAction = retiredLayoutOperationIds.length ? "Preview and prepare a new layout." : null;
  if (retiredLayoutNextAction && !jsonOutput) output.write(`Retired prepared layout operations: ${retiredLayoutOperationIds.join(", ")}.\n${retiredLayoutNextAction}\n`);
  const keptPaths = [...new Set([...(plan.ownershipItems?.filter(item => item.disposition === "keep" || (item.classification === "project-owned" && item.disposition !== "overwrite")).map(item => item.path) ?? []), ...plan.actions.filter(action => action.reviewedConflictResolution === "skip").map(action => action.relativePath)])];
  const keptNextAction = keptPaths.length ? `${keptPaths.map(file => `${file} is kept unchanged.`).join(" ")} Guarded commands still refuse these paths. To return a path to management: ${projectFolderNextAction(`${makeDocsInvocation()} setup reconfigure --conflict-resolution <path>=overwrite`, "and review the plan.", targetDir)}` : null;
  if (keptNextAction && !jsonOutput) output.write(`${keptNextAction}\n`);
  const appliedSkillChangesLeft = skillChangesLeftNow();
  if (appliedSkillChangesLeft.length > 0 && !jsonOutput) {
    output.write(`${skillChangesNextAction(appliedSkillChangesLeft.length, skillRouteTarget)}\n`);
  }

  if (applied.conflictFiles.length > 0 && !jsonOutput) {
    output.write("Conflicts were staged for manual review:\n");
    for (const conflictFile of applied.conflictFiles) {
      output.write(`- ${conflictFile}\n`);
    }
  }

  if(!jsonOutput) {
    const preparedMigration=takePreparedStoreMigration(storeRoot);
    if(preparedMigration) output.write(`${preparedMigration.summary}\nBackup: ${preparedMigration.backupPath} (${preparedMigration.backupDigest})\n`);
  }
  if (jsonOutput) {
    writeCanonicalSetupResult({
      status: systemSetup.status === "partial" ? "partial" : "complete",
      dryRun: false,
      targetRoot: targetDir,
      system: systemSetup,
      prepared: preparedSystemSetup,
      genericMcp: appliedGenericMcpPlan,
      storeBridge: appliedStoreBridge,
      projectRecovery: priorProjectRecovery,
      projectChanged: projectPrerequisiteChanged || applied.mutationApplied,
      projectMutationState:
        projectPrerequisiteChanged || applied.mutationApplied ? "applied" : "none",
      retiredLayoutOperationIds,
      projectActions: applied.appliedActions, ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
      failedCondition: null,
      nextAction: joinNextActions([setupFollowUpAction(systemSetup.blocked[0]?.nextAction, appliedSkillChangesLeft.length, skillRouteTarget), keptNextAction, retiredLayoutNextAction].filter((action): action is string => Boolean(action))) || null,
    });
  } else if (systemSetup.status === "partial") {
    output.write("Project setup: ready. MCP setup still needs manual work for these platforms:\n");
    for (const item of systemSetup.blocked) {
      output.write(`- ${item.harness}: pending. ${item.reason}\n`);
      output.write(`  Next: ${item.nextAction}\n`);
      const manual = systemSetup.manualInstructions?.find(entry => entry.harness === item.harness);
      if (manual) {
        output.write(`  Add this one-time MCP entry in ${manual.path} (${manual.entryId}):\n`);
        output.write(`${manual.text}\n`);
        output.write("  The client may still block this entry by policy. Run setup again after you add it.\n");
      }
    }
  }


}

async function runProjectPathHygieneCommand(
  argv: string[],
  repair = false,
  launch = resolveCliOperationLaunch(),
): Promise<void> {
  try {
    let scope: "content" | "managed" | undefined;
    const paths: string[] = [];
    let format = "json";
    let apply = false;
    let preview = false;
    let targetRoot: string | undefined;
    let manifest: string | undefined;
    let includeSkills = false;
    let allowCommentToken: string | undefined;
    const args = [...argv];
    while (args.length > 0) {
      const arg = args.shift()!;
      if (arg === "--target" || arg === "--target-root") {
        const value = args.shift();
        if (!value) throw new Error(`\`${arg}\` requires a path.`);
        targetRoot = path.resolve(value);
      } else if (arg === "--manifest") {
        const value = args.shift();
        if (!value) throw new Error("`--manifest` requires a path.");
        manifest = value;
      } else if (arg === "--include-skills") {
        includeSkills = true;
      } else if (arg === "--allow-comment-token") {
        const value = args.shift();
        if (!value) throw new Error("`--allow-comment-token` requires text.");
        allowCommentToken = value;
      } else if (arg === "--scope") {
        const value = args.shift();
        if (value !== "content" && value !== "managed") throw new Error("--scope requires content or managed.");
        scope = value;
      } else if (arg === "--path") {
        const value = args.shift();
        if (!value) throw new Error("--path requires a path.");
        paths.push(value);
      } else if (arg === "--format") {
        const value = args.shift();
        if (value !== "text" && value !== "json") throw new Error("--format requires text or json.");
        format = value;
      } else if (repair && arg === "--apply") {
        apply = true;
      } else if (repair && arg === "--dry-run") {
        preview = true;
      } else {
        throw new Error(`Unknown project paths option: \`${arg}\`.`);
      }
    }
    if (apply && preview) throw new Error("--apply and --dry-run cannot be combined.");
    const invocation = await invokeOperation(
      repair ? "project.path-hygiene.repair" : "project.path-hygiene.validate",
      {
        ...(targetRoot ? { targetRoot } : {}),
        ...(manifest ? { manifest } : {}),
        ...(includeSkills ? { includeSkills } : {}),
        ...(allowCommentToken ? { allowCommentToken } : {}),
        ...(scope ? { scope } : {}),
        ...(paths.length ? { paths } : {}),
        ...(repair ? { apply } : {}),
      },
      createExecutionContext({
        surface: "cli",
        route: launch.route,
        callerIdentityRaw: launch.callerIdentityRaw,
        callerReference: launch.callerReference,
        cwd: targetRoot,
        writesAllowed: repair,
        dryRun: repair && !apply,
      }),
    );
    const result = invocation.value as unknown as import("./path-hygiene").PathHygieneRepairResult;
    if (format === "json") output.write(JSON.stringify(withCliRenamedTo(result), null, 2) + "\n");
    else {
      output.write("Scope: " + result.inventorySource + "; checked " + result.checkedFiles + " file(s).\n");
      for (const finding of result.findings) output.write(finding.file + ":" + finding.line + ":" + finding.column + " " + (finding.allowed ? "allowed " : "") + finding.kind + " " + finding.match + "\n");
      for (const error of result.ioErrors) output.write("ERROR: " + error + "\n");
      for (const change of result.proposedChanges ?? []) output.write((result.dryRun ? "Proposed: " : "Repair: ") + change.file + "\n" + change.after + "\n");
      output.write((result.valid ? "PASS" : "FAIL") + ": " + result.failingFindings + " finding(s), " + result.changedFiles.length + " file(s) changed.\n");
    }
    process.exitCode = result.ioErrors.length ? 2 : result.valid ? 0 : 1;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (typeof code === "string" && (["upgrade-required", "managed-asset-conflict", "managed-asset-unsafe", "ledger-invalid"].includes(code))) throw error;
    process.stderr.write("Path check error: " + (error instanceof Error ? error.message : String(error)) + "\n");
    process.exitCode = 2;
  }
}

function setupSystemReviewFingerprint(prepared: {
  changed: boolean;
  review: string;
}): string {
  return JSON.stringify([
    prepared.changed,
    prepared.review,
  ]);
}

function setupProjectReviewFingerprint(
  plan: InstallPlan,
  projectHarnessConfig: unknown,
): string {
  const stablePlan = {
    packageName: plan.packageName,
    packageVersion: plan.packageVersion,
    profile: plan.profile,
    systemAssetMaterialization: plan.systemAssetMaterialization,
    actions: plan.actions,
    desiredFiles: plan.desiredFiles,
    ownershipItems: plan.ownershipItems, installedAssets: plan.installedAssets, resourcesSource: plan.resourcesSource, resourcesPending: plan.resourcesPending, resourceProposal: plan.resourceProposal,
    desiredSkillFiles: plan.desiredSkillFiles,
    operation: plan.operation,
    stops: plan.stops,
    forceManifestWrite: plan.forceManifestWrite,
  };
  return JSON.stringify([
    stablePlan,
    projectHarnessConfig,
  ]);
}

type FirstPartyHarness = "codex" | "claude-code" | "github-copilot";

/**
 * The machine inputs of project setup. This is the one place that joins the saved methods of the project, the
 * machine methods that `setup reconfigure --yes` falls back to, and the method flags. The real run uses it, and
 * so does the input check that runs before a Store conversion.
 */
function buildProjectSetupSystemOptions(input: {
  parsed: ParsedArgs;
  installIntent: InstallIntent;
  makeDocsConfig: MakeDocsConfig;
  harnesses: InstallSelections["harnesses"];
  storeRoot: string;
  targetDir: string;
  interactive: boolean;
  jsonOutput: boolean;
  interactiveMethodSelections: Partial<Record<FirstPartyHarness, HarnessMethodSelection>>;
  inlineGitHooksPreference: boolean | null | undefined;
}) {
  const { parsed, installIntent, makeDocsConfig, storeRoot, interactive, interactiveMethodSelections } = input;
  const savedMethods = Object.fromEntries(
    makeDocsConfig.harnessIntegrations
      .filter(record => record.mode === "narrow" && record.method &&
        (record.harness === "codex" || record.harness === "claude-code" || record.harness === "github-copilot"))
      .map(record => [record.harness, record.method]),
  ) as Partial<Record<FirstPartyHarness, HarnessMethodSelection>>;
  if (installIntent === "reconfigure" && parsed.yes) {
    const machineMethods = loadGlobalConfig(storeRoot).config.settings.harnesses;
    for (const harness of ["codex", "claude-code", "github-copilot"] as const) {
      const machine = machineMethods[harness]?.maximumMethod;
      const project = makeDocsConfig.harnessIntegrations.find(record => record.harness === harness);
      const explicit = harness === "codex" ? parsed.codexMethod : harness === "claude-code" ? parsed.claudeCodeMethod : parsed.githubCopilotMethod;
      if (explicit !== undefined) continue;
      if (project?.method && machine && project.method !== machine) throw new Error(`Recorded methods disagree for ${harness}. Run interactive setup reconfigure to choose the method.`);
      if (project?.mode === "disable") savedMethods[harness] = "none";
      else if (!savedMethods[harness] && machine) savedMethods[harness] = machine as HarnessMethodSelection;
    }
  }
  return {
    rotateMcp: parsed.rotateMcp,
    replaceMcpEntry: parsed.replaceMcpEntry,
    dryRun: parsed.dryRun,
    yes: parsed.yes,
    promptForMethods: interactive && Object.keys(interactiveMethodSelections).length === 0,
    promptForMcpReplacement: interactive,
    methods: {
      ...savedMethods,
      ...interactiveMethodSelections,
      ...(parsed.codexMethod !== undefined ? { codex: parsed.codexMethod } : {}),
      ...(parsed.claudeCodeMethod !== undefined ? { "claude-code": parsed.claudeCodeMethod } : {}),
      ...(parsed.githubCopilotMethod !== undefined ? { "github-copilot": parsed.githubCopilotMethod } : {}),
    },
    harnesses: {
      "claude-code": input.harnesses["claude-code"],
      codex: input.harnesses.codex,
      "github-copilot": input.harnesses["github-copilot"],
    },
    projectHarnessIntegrations: makeDocsConfig.harnessIntegrations,
    manualMcpOutput: !input.jsonOutput,
    targetRoot: input.targetDir,
    persistIntent: true,
    ...(typeof input.inlineGitHooksPreference === "boolean" ? { gitHooksPreference: input.inlineGitHooksPreference } : {}),
  };
}

/**
 * `setup --yes` on a schema 9 or 10 Store: check the inputs of the run before the Store conversion. The check only reads.
 *
 * The rules, in their order (issue #87): never an error that differs from the first error of the real run on a
 * current Store; never a refusal of a valid run; then an input error before the conversion, when a read-only look
 * proves the state. When the last rule needs a guess, the check decides nothing. A conversion before an error in a
 * rare state is allowed. A wrong error is not.
 *
 * The body follows the stops of the real run (`runResolvedCli`) one by one, with the same functions. Each stop is
 * an input error, which the check gives, or a state stop, where the check decides nothing:
 *
 *  1. The project config cannot give a project ID: the check gives that refusal (`setupProjectIdentityError`).
 *  2. A Store that cannot be read, a path claim of another project, another checkout of the project, or unfinished
 *     work of this checkout: nothing. So the foreign claim stop stays after the conversion (W36 MD10-K16).
 *  3. The adoption choice stop of plain setup is not an error: nothing, also with `--recover`.
 *  4. `--adopt` with no project ID, and `--adopt` of a checkout that is bound: the check gives the error.
 *  5. A checkout row with no ledger and no `--adopt`: nothing. A completed removal can hold its own stops.
 *  6. `--recover` with no unfinished work: the check gives the error.
 *  7. Legacy installation state that needs review, or that the run would import: nothing.
 *  8. A project config that does not load: nothing.
 *  9. `setup reconfigure` with no installed project, then a document-type flag on a fresh target: the error.
 * 10. A compatibility state that stops setup, or an installation from before version 2: nothing, also with a ledger.
 * 11. `setup reconfigure --yes` with no selection flag: the error.
 * 12. Local resource copies that the run reads and cannot read safely: nothing about the machine inputs. This is
 *     one point for every kind of run (`resolveSelections`), so a method error never comes before that failure.
 * 13. `--adopt` with incomplete local resource copies: the error.
 * 14. The machine inputs (`buildProjectSetupSystemOptions`, `assertSystemSetupInputs`): the error.
 *
 * The rule is about the state of the target folder. Work of another project in the Store (a pending tool operation, an
 * installation lock, a live claim) is not compared: a schema 9 or 10 Store with a pending tool operation converts and setup
 * completes, so an input error is the true first error of that run, although a current Store stops on the operation.
 *
 * Every read is inside a guard, except the project ID read that the real run makes first. A read that fails decides
 * nothing. So a failure that is not an input error cannot come before the conversion.
 */
async function assertSetupSystemInputsBeforeStoreMigration(input: {
  parsed: ParsedArgs;
  targetDir: string;
  storeRoot: string;
  jsonOutput: boolean;
}): Promise<void> {
  const { parsed, targetDir, storeRoot } = input;
  const installIntent = inferInstallIntent(parsed);
  // The real run reads the project ID of the folder before every other check, so this refusal is its first error.
  const identityError = setupProjectIdentityError(targetDir);
  if (identityError) throw identityError;
  let manifest: InstallManifest | null = null;
  let makeDocsConfig: MakeDocsConfig | undefined;
  let reconfigureWithoutInstall = false;
  let freshInstallTarget = false;
  // An input error that the real run gives before it loads the project config.
  let first: Error | null = null;
  try {
    decide: {
      const checkoutMove = previewInstallationCheckoutMove(targetDir, undefined, storeRoot);
      // No project ID: the preview reads the folder only, and the real run stops an adoption on it at once.
      if (parsed.adopt && checkoutMove.status === "none") { first = adoptionUnavailableError(checkoutMove); break decide; }
      if (checkoutMove.pathClaim || checkoutMove.candidates.length) return;
      if (checkoutMove.status !== "none" && checkoutMove.status !== "bound" && checkoutMove.status !== "portable-unregistered") return;
      // The adoption choice stop: the real run prints it and ends with no error. A legacy manifest file skips it.
      if (installIntent === "apply" && !parsed.adopt && checkoutMove.status === "portable-unregistered" && !hasLegacyManifestFile(targetDir)) return;
      if (parsed.adopt && checkoutMove.status === "bound") { first = adoptionNotNeededError(); break decide; }
      manifest = loadManifest(targetDir, storeRoot, "review-schema-9");
      if (!manifest && !parsed.adopt && reviewSchema9CheckoutRegistered(targetDir, storeRoot) !== false) return;
      if (reviewSchema9UnfinishedOperation(targetDir, storeRoot) !== false) return;
      if (parsed.projectRecovery) { first = noSetupRecoveryError(); break decide; }
      const legacy = previewLegacyInstallationState(targetDir);
      if (legacy.blockers.length || (!manifest && (legacy.manifest || legacy.sources.length))) return;
      makeDocsConfig = loadMakeDocsConfigOrThrow(targetDir).config;
      // The ledger comes from the older Store, so the class is the one that the real run finds after the conversion.
      const classification = await classifyCompatibilityState({ targetDir, reviewSchema9StoreRoot: storeRoot });
      reconfigureWithoutInstall = installIntent === "reconfigure" && !manifest;
      if (reconfigureWithoutInstall) break decide;
      freshInstallTarget = isFreshInstallTarget({ targetDir, existingManifest: manifest, installIntent, classification });
      if (freshSetupDocumentTypeError({ parsed, freshInstallTarget })) break decide;
      // The state stops of the real run that come before the next input errors. A throw here decides nothing.
      guardCompatibilityDisposition({ classification, interactive: false, freshInstallTarget });
      if (!freshInstallTarget) {
        const { detectPreV2Install } = await import("./self");
        if (detectPreV2Install({ targetDir, classification }).preV2) return;
      }
    }
  } catch {
    return;
  }
  if (first) throw first;
  if (!makeDocsConfig) return;
  if (reconfigureWithoutInstall) throw reconfigureWithoutInstallError();
  assertFreshSetupDocumentTypes({ parsed, freshInstallTarget });
  assertReconfigureSelectionFlags({ parsed, installIntent, interactive: false });
  let harnesses: InstallSelections["harnesses"];
  let incompleteLocalResources: boolean;
  try {
    // The real run resolves all selections here, and that reads the local resource copies when no flag, config, or
    // ledger names the resource types. A read that fails is the next stop of the real run, and it is not an input error.
    harnesses = resolveSelections({ parsed, existingManifest: manifest, config: makeDocsConfig }).harnesses;
    incompleteLocalResources = adoptionLocalResourceProjection({ parsed, config: makeDocsConfig, targetDir })?.status === "partial";
  } catch {
    return;
  }
  if (incompleteLocalResources) throw incompleteLocalResourcesError();
  const { assertSystemSetupInputs } = await import("./setup-system");
  assertSystemSetupInputs(buildProjectSetupSystemOptions({
    parsed, installIntent, makeDocsConfig, harnesses, storeRoot, targetDir,
    interactive: false, jsonOutput: input.jsonOutput, interactiveMethodSelections: {}, inlineGitHooksPreference: undefined,
  }));
}

/**
 * The project ID refusal that the real run gives first: the checkout preview reads the project ID of the folder
 * before it reads the Store. The check before a Store conversion makes the same read (`readCheckoutPreviewProjectId`)
 * and gives the same error object. Every other failure of that read is not decided here.
 */
function setupProjectIdentityError(targetDir: string): unknown {
  try {
    readCheckoutPreviewProjectId(targetDir);
    return null;
  } catch (error) {
    return (error as { code?: unknown } | null)?.code === "ownership-unverified" ? error : null;
  }
}

/** The legacy manifest file of a folder. The real run and the check before a Store conversion share this rule. */
function hasLegacyManifestFile(targetDir: string): boolean {
  return existsSync(path.join(targetDir, ".make-docs/manifest.json"));
}

/**
 * The local resource copies that `setup --adopt` reads when the run has no `--project-resources` flag and the
 * project has no saved resource selection. `null`: the run does not read them. The real run and the check before a
 * Store conversion share this rule and the error.
 */
function adoptionLocalResourceProjection(input: { parsed: ParsedArgs; config: MakeDocsConfig; targetDir: string }): ReturnType<typeof inferLocalResourceProjection> | null {
  if (!input.parsed.adopt || input.parsed.projectResources !== undefined || input.config.resourceProjection !== undefined) return null;
  return inferLocalResourceProjection(input.targetDir);
}

function incompleteLocalResourcesError(): Error {
  return new Error("Local resource copies are incomplete. Supply `--project-resources <csv|all|none>` or review setup interactively.");
}

/**
 * `setup --adopt` in a folder that cannot be adopted. The real run and the check before a Store conversion share
 * this error. A folder with no project ID gets the text of adoption, not the text of the checkout move preview:
 * the person is not moving a checkout (issue #88). The text does not say "Nothing changed": the real run can have
 * converted a schema 9 or 10 Store before this stop.
 */
function adoptionUnavailableError(checkoutMove: { status: string; nextAction: string }): Error {
  if (checkoutMove.status === "none") {
    const nextAction = `To set up a new project in this folder, run \`${makeDocsInvocation()} setup\` without \`--adopt\`. To adopt an existing project, first restore its \`.make-docs/config.yaml\` with the \`projectId\`, then run \`${makeDocsInvocation()} setup --adopt\` again.`;
    return Object.assign(
      new Error(`This checkout cannot be adopted yet. \`.make-docs/config.yaml\` in this folder has no valid \`projectId\`, and \`setup --adopt\` keeps the project ID of a checkout. No project files changed. ${nextAction}`),
      { nextAction },
    );
  }
  return Object.assign(new Error(`This checkout cannot be adopted yet. ${checkoutMove.nextAction}`), { nextAction: checkoutMove.nextAction });
}

/**
 * `setup --adopt` in a checkout that this Store already has at this path. Adoption has nothing to do: plain setup
 * is the next step. The text does not say "Nothing changed": the real run can have converted a schema 9 or 10 Store
 * before this stop. The real run and the check before a Store conversion share this error.
 */
function adoptionNotNeededError(): Error {
  const nextAction = `Run \`${makeDocsInvocation()} setup\` in this checkout without \`--adopt\`.`;
  return Object.assign(
    new Error(`This checkout does not need adoption. This Store already has it at this path. No project files changed. ${nextAction}`),
    { nextAction },
  );
}

/** `setup --recover` with no unfinished work. The real run and the check before a Store conversion share this error. */
function noSetupRecoveryError(): Error {
  return new Error("No unfinished project operation is available for setup recovery.");
}

/** A fresh setup installs every document type. The real run and the check before a Store conversion share this rule. */
function freshSetupDocumentTypeError(input: { parsed: ParsedArgs; freshInstallTarget: boolean }): Error | null {
  const { parsed } = input;
  if (!input.freshInstallTarget || !(parsed.noDesigns || parsed.noPlans || parsed.noPrd || parsed.noWork)) return null;
  return new Error(
    "Fresh setup always installs Designs, Plans, PRD, and Work. Remove the document-type flags. You can review a later change with `make-docs setup reconfigure`.",
  );
}

function assertFreshSetupDocumentTypes(input: { parsed: ParsedArgs; freshInstallTarget: boolean }): void {
  const error = freshSetupDocumentTypeError(input);
  if (error) throw error;
}

/** `setup reconfigure` changes an installed project. The real run and the check before a Store conversion share this error. */
function reconfigureWithoutInstallError(): Error {
  return new Error("No make-docs manifest was found in the target directory. Run `make-docs setup` first.");
}

/** `setup reconfigure --yes` asks no question, so it needs a selection flag. The real run and the check before a Store conversion share this rule. */
function assertReconfigureSelectionFlags(input: { parsed: ParsedArgs; installIntent: InstallIntent; interactive: boolean }): void {
  if (!input.interactive && input.installIntent === "reconfigure" && !hasSelectionOverrides(input.parsed)) {
    throw new Error(
      "`make-docs setup reconfigure --yes` requires at least one selection flag. Provide selection flags or run `make-docs setup reconfigure` interactively.",
    );
  }
}

function inferInstallIntent(parsed: ParsedArgs): InstallIntent {
  return parsed.setupSubcommand === "reconfigure" ? "reconfigure" : "apply";
}

function printInstallStatus(options: {
  targetDir: string;
  manifest: InstallManifest | null;
  classification: CompatibilityClassification;
}): void {
  const { targetDir, manifest, classification } = options;
  const lines: string[] = [`make-docs install detected in ${targetDir}.`, ""];
  if (manifest) {
    const capabilities = Object.entries(manifest.selections.capabilities)
      .filter(([, enabled]) => enabled)
      .map(([name]) => name);
    const harnesses = Object.entries(manifest.selections.harnesses)
      .filter(([, enabled]) => enabled)
      .map(([name]) => name);
    lines.push(
      `Package: ${manifest.packageName}@${manifest.packageVersion}`,
      `Last applied: ${manifest.updatedAt}`,
      `Capabilities: ${capabilities.join(", ") || "none"}`,
      `Harnesses: ${harnesses.join(", ") || "none"}`,
      `Skills: ${manifest.selections.skills ? `${manifest.selections.selectedSkills.length} selected (${manifest.selections.skillScope} scope)` : "disabled"}`,
      `Local resource projection: ${(manifest.selections.resourceProjection ?? []).join(", ") || "none"}`,
    );
  } else {
    lines.push("A manifest is present but could not be parsed.");
  }
  lines.push(...buildCompatibilitySummaryLines(classification));
  const nextAction = manifest && classification.installedAssets ? installedAssetsNextAction(targetDir, manifest, classification.installedAssets) : null;
  if (nextAction) lines.push("", `Next: ${nextAction}`);
  lines.push(
    "",
    "Bare `make-docs` never syncs an existing install.",
    "Use `make-docs setup` to sync, `make-docs setup reconfigure` to change project selections, or `make-docs setup skills` to change skill selections.",
    "",
  );
  output.write(lines.join("\n"));
}

function describeSelectionSource(options: {
  parsed: ParsedArgs;
  existingManifest: InstallManifest | null;
  installIntent: InstallIntent;
}): string {
  const { parsed, existingManifest, installIntent } = options;

  if (installIntent === "reconfigure") {
    return hasSelectionOverrides(parsed)
      ? "saved manifest selections plus reconfigure flags"
      : "saved manifest selections";
  }

  if (existingManifest) {
    return hasSelectionOverrides(parsed)
      ? "saved manifest selections plus command-line flags"
      : "saved manifest selections";
  }

  return hasSelectionOverrides(parsed)
    ? "default selections plus command-line flags"
    : "default selections";
}

/** The agent tool part of the selections. It reads no file and no Store. */
function resolveHarnessSelections(options: {
  parsed: ParsedArgs;
  existingManifest: InstallManifest | null;
  config: MakeDocsConfig;
}): InstallSelections["harnesses"] {
  const { parsed, existingManifest, config } = options;
  const harnesses = { ...(existingManifest ? existingManifest.selections : defaultSelections()).harnesses };
  if (!existingManifest && parsed.adopt) {
    for (const record of config.harnessIntegrations) {
      if (record.harness === "codex" || record.harness === "claude-code" || record.harness === "github-copilot") {
        harnesses[record.harness] = record.mode !== "disable";
      }
    }
  }
  if (parsed.noCodex) {
    harnesses.codex = false;
  }
  if (parsed.noClaudeCode) {
    harnesses["claude-code"] = false;
  }
  if (parsed.noGithubCopilot) harnesses["github-copilot"] = false;
  if (parsed.codexMethod !== undefined) {
    harnesses.codex = true;
  }
  if (parsed.claudeCodeMethod !== undefined) {
    harnesses["claude-code"] = true;
  }
  if (parsed.githubCopilotMethod !== undefined) harnesses["github-copilot"] = true;
  return harnesses;
}

function resolveSelections(options: {
  parsed: ParsedArgs;
  existingManifest: InstallManifest | null;
  config: MakeDocsConfig;
}): InstallSelections {
  const { parsed, existingManifest, config } = options;
  const baseSelections = existingManifest ? existingManifest.selections : defaultSelections();

  const selections = cloneSelections(baseSelections);
  selections.harnesses = resolveHarnessSelections(options);
  const resourceChoice = resolveResourceSelection({explicit: parsed.projectResources, configured: config.resourceProjection, manifest: existingManifest, targetRoot: path.resolve(parsed.targetDir ?? process.cwd())});
  if (resourceChoice.types !== undefined && resourceChoice.source !== "proposed-from-files" && resourceChoice.source !== "unresolved") selections.resourceProjection = resourceChoice.types;

  if (parsed.noDesigns) {
    selections.capabilities.designs = false;
  }
  if (parsed.noPlans) {
    selections.capabilities.plans = false;
  }
  if (parsed.noPrd) {
    selections.capabilities.prd = false;
  }
  if (parsed.noWork) {
    selections.capabilities.work = false;
  }
  if (parsed.noSkills) {
    selections.skills = false;
    selections.selectedSkills = [];
  } else {
    if (parsed.skillScope || parsed.selectedSkills !== undefined) {
      selections.skills = true;
    }
    if (parsed.skillScope) {
      selections.skillScope = parsed.skillScope;
    }
    if (parsed.selectedSkills !== undefined) {
      selections.selectedSkills = [...parsed.selectedSkills];
    }
  }
  if (parsed.projectResources !== undefined) {
    selections.resourceProjection = [...parsed.projectResources];
  }
  return selections;
}

function resolveManagedFileConflictPolicy(
  plan: InstallPlan,
  policy: "keep" | "overwrite",
): ManagedFileConflictResolutions {
  return Object.fromEntries(
    findReviewableManagedFileConflicts(plan).filter(conflict => !plan.ownershipItems?.some(item => item.path === conflict.relativePath)).map(conflict => [
      conflict.relativePath,
      policy === "keep" ? "skip" : "overwrite",
    ]),
  );
}

function inferCompletedRemovalResourceProjection(
  manifest: InstallManifest,
): ProjectResourceType[] | null {
  const resourceUris = new Set<string>([
    ...Object.keys(manifest.resourceProjection?.resources ?? {}),
    ...Object.values(manifest.files)
      .map((entry) => entry.sourceId)
      .filter((sourceId) => sourceId.startsWith("resource:"))
      .map((sourceId) => sourceId.slice("resource:".length)),
  ]);
  if (resourceUris.size === 0) return null;

  const selected = new Set<ProjectResourceType>();
  for (const uri of resourceUris) {
    const type = PROJECT_RESOURCE_TYPES.find((candidate) =>
      uri.startsWith(`make-docs://system/${candidate}/`)
    );
    if (!type) return null;
    selected.add(type);
  }

  return PROJECT_RESOURCE_TYPES.filter((type) => selected.has(type));
}

const EXISTING_INSTALL_SKILL_SELECTION_CHANGE_ERROR =
  "Existing installs cannot change skill selections with `make-docs setup` or `make-docs setup reconfigure`. Use `make-docs setup skills` to change the enabled state, scope, selected names, source, or provenance. This setup kept the saved Skill selection. Other reviewed setup parts can continue.";

function reconcileExistingInstallSkillSelection(options: {
  existingManifest: InstallManifest | null;
  selections: InstallSelections;
}): { selections: InstallSelections; routed: boolean } {
  const { existingManifest, selections } = options;
  if (!existingManifest) {
    return { selections, routed: false };
  }

  const existingSelections = existingManifest.selections;
  const existingSkillNames = [...existingSelections.selectedSkills].sort();
  const requestedSkillNames = [...selections.selectedSkills].sort();
  const selectedSkillNamesChanged =
    existingSkillNames.length !== requestedSkillNames.length ||
    existingSkillNames.some((name, index) => name !== requestedSkillNames[index]);
  const existingSkillBinding = JSON.stringify({
    manifest: existingSelections.skillManifest ?? null,
    provenance: [...(existingSelections.skillSelectionProvenance ?? [])].sort((left, right) =>
      left.skillName.localeCompare(right.skillName),
    ),
  });
  const requestedSkillBinding = JSON.stringify({
    manifest: selections.skillManifest ?? null,
    provenance: [...(selections.skillSelectionProvenance ?? [])].sort((left, right) =>
      left.skillName.localeCompare(right.skillName),
    ),
  });

  if (
    existingSelections.skills !== selections.skills ||
    existingSelections.skillScope !== selections.skillScope ||
    selectedSkillNamesChanged ||
    existingSkillBinding !== requestedSkillBinding
  ) {
    const reconciled = cloneSelections(selections);
    reconciled.skills = existingSelections.skills;
    reconciled.skillScope = existingSelections.skillScope;
    reconciled.selectedSkills = [...existingSelections.selectedSkills];
    reconciled.skillManifest = existingSelections.skillManifest
      ? { ...existingSelections.skillManifest }
      : undefined;
    reconciled.skillSelectionProvenance = existingSelections.skillSelectionProvenance
      ? existingSelections.skillSelectionProvenance.map(record => ({ ...record }))
      : undefined;
    return { selections: reconciled, routed: true };
  }
  return { selections, routed: false };
}

function hasSelectionOverrides(parsed: ParsedArgs): boolean {
  return Boolean(
    parsed.noDesigns ||
      parsed.noPlans ||
      parsed.noPrd ||
      parsed.noWork ||
      parsed.noCodex ||
      parsed.noClaudeCode ||
      parsed.noGithubCopilot ||
      parsed.codexMethod !== undefined ||
      parsed.claudeCodeMethod !== undefined ||
      parsed.githubCopilotMethod !== undefined ||
      parsed.noSkills ||
      parsed.skillsManifest ||
      parsed.skillScope ||
      parsed.selectedSkills !== undefined ||
      parsed.projectResources !== undefined ||
      parsed.gitHooks !== undefined,
  );
}

function isLifecycleCommand(parsed: ParsedArgs): boolean {
  return parsed.setupSubcommand === "backup" || parsed.setupSubcommand === "remove";
}

export function __setUninstallCommandLoaderForTests(
  loader: UninstallCommandLoader | null,
): void {
  uninstallCommandLoaderOverride = loader;
}

export function __setSkillsCommandRunnerForTests(
  runner: SkillsCommandRunner | null,
): void {
  skillsCommandRunnerOverride = runner;
}

async function loadUninstallCommand(): Promise<UninstallCommandRunner> {
  if (uninstallCommandLoaderOverride) {
    return uninstallCommandLoaderOverride();
  }

  const uninstallModule = (await import("./uninstall")) as {
    runUninstallCommand?: UninstallCommandRunner;
  };

  if (typeof uninstallModule.runUninstallCommand !== "function") {
    throw new Error(
      "The `uninstall` command module must export `runUninstallCommand(options)`.",
    );
  }

  return uninstallModule.runUninstallCommand;
}

async function runSkillsCommand(options: SkillsCommandOptions): Promise<void> {
  if (skillsCommandRunnerOverride) {
    await skillsCommandRunnerOverride(options);
    return;
  }

  const skillsModule = (await import("./skills-command")) as {
    runSkillsCommand: SkillsCommandRunner;
  };
  await skillsModule.runSkillsCommand(options);
}

function getSelectionOverrideFlags(parsed: ParsedArgs): string[] {
  const flags: string[] = [];

  if (parsed.noDesigns) {
    flags.push("--no-designs");
  }
  if (parsed.noPlans) {
    flags.push("--no-plans");
  }
  if (parsed.noPrd) {
    flags.push("--no-prd");
  }
  if (parsed.noWork) {
    flags.push("--no-work");
  }
  if (parsed.noCodex) {
    flags.push("--no-codex");
  }
  if (parsed.noClaudeCode) {
    flags.push("--no-claude-code");
  }
  if (parsed.noGithubCopilot) flags.push("--no-github-copilot");
  if (parsed.codexMethod !== undefined) {
    flags.push("--codex-method");
  }
  if (parsed.claudeCodeMethod !== undefined) {
    flags.push("--claude-code-method");
  }
  if (parsed.githubCopilotMethod !== undefined) flags.push("--github-copilot-method");
  if (parsed.codexHook !== undefined) flags.push("--codex-hook");
  if (parsed.claudeCodeHook !== undefined) flags.push("--claude-code-hook");
  if (parsed.githubCopilotHook !== undefined) flags.push("--github-copilot-hook");
  if (parsed.genericMcpClient !== undefined) flags.push("--generic-mcp-client");
  if (parsed.genericMcpAction !== undefined) flags.push("--generic-mcp-action");
  if (parsed.noSkills) {
    flags.push("--no-skills");
  }
  if (parsed.skillsManifest) {
    flags.push("--skill-manifest");
  }
  if (parsed.skillScope) {
    flags.push("--skill-scope");
  }
  if (parsed.selectedSkillsValue !== undefined) {
    flags.push("--selected-skills");
  }
  if (parsed.projectResources !== undefined) {
    flags.push("--project-resources");
  }
  for (const flag of new Set(parsed.gitHooksFlags ?? [])) flags.push(flag);
  if (parsed.gitHooksPreference !== undefined) flags.push("--git-hooks-for-new-projects");

  return flags;
}

/**
 * The value of a flag. A flag in the place of a value must never turn into the value: in
 * `--target --dry-run`, the person asks for a look only. The parser stops before anything runs.
 */
function takeFlagValue(args: string[], flag: string, what: string, hint = ""): string {
  const value = args.shift();
  if (!value?.trim() || value.startsWith("-")) {
    throw new Error(`\`${flag}\` needs ${what} after it. Nothing changed.${hint ? ` ${hint}` : ""}`);
  }
  return value;
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    dryRun: false,
    yes: false,
    help: false,
    backup: false,
    remove: false,
    noDesigns: false,
    noPlans: false,
    noPrd: false,
    noWork: false,
    noCodex: false,
    noClaudeCode: false,
    noGithubCopilot: false,
    json: false,
    noSkills: false,
    runArgs: [],
  };

  const args = [...argv];
  rejectRemovedUpdateReconfigure(args);
  rejectRemovedReconfigureFlag(args);
  rejectRemovedCommand(args);

  if ((COMMANDS as readonly string[]).includes(args[0] ?? "")) {
    parsed.command = args.shift() as Command;
  }

  if (
    parsed.command === "setup" &&
    (args[0] === "system" || args[0] === "reconfigure" || args[0] === "skills" || args[0] === "backup" || args[0] === "remove")
  ) {
    parsed.setupSubcommand = args.shift() as SetupSubcommand;
  }

  if (
    isOperationGroup(parsed.command) ||
    parsed.command === "resource" ||
    parsed.command === "project"
  ) {
    parsed.runArgs = args;
    return parsed;
  }

  if (parsed.command === "update" || parsed.command === "uninstall") {
    while (args.length > 0) {
      const arg = args.shift();
      switch (arg) {
        case "--help":
        case "-h":
          parsed.help = true;
          break;
        case "--yes":
          parsed.yes = true;
          break;
        case "--dry-run":
        case "--json":
          if (parsed.command !== "update") throw new Error(`Unknown argument: ${arg}`);
          parsed[arg === "--json" ? "json" : "dryRun"] = true;
          break;
        case "--remove-store":
          if (parsed.command !== "uninstall") throw new Error("--remove-store is valid only with make-docs uninstall.");
          parsed.removeStore = true;
          break;
        case "--target":
          if (parsed.command !== "update") {
            throw new Error("`--target` is not valid with `make-docs uninstall`; it removes the machine-level footprint, not a project.");
          }
          parsed.targetDir = takeFlagValue(args, "--target", "a folder", "When the name of the folder starts with `-`, put `./` in front of it.");
          break;
        default:
          throw new Error(`Unknown argument: ${arg}`);
      }
    }
    return parsed;
  }

  if (parsed.command === "mcp") {
    while (args.length > 0) {
      const arg = args.shift();
      if (arg === "--help" || arg === "-h") {
        parsed.help = true;
        continue;
      }
      if (arg === "--profile") {
        if (parsed.mcpProfile !== undefined) {
          throw new Error("--profile can be supplied only once.");
        }
        const profile = args.shift();
        if (profile === undefined || profile.startsWith("-")) {
          throw new Error(`--profile requires a name. Allowed profiles: ${MCP_SERVER_PROFILES.join(", ")}.`);
        }
        parsed.mcpProfile = parseMcpServerProfile(profile);
        continue;
      }
      throw new Error(`Unknown argument: ${arg}`);
    }
    return parsed;
  }

  while (args.length > 0) {
    const arg = args.shift();
    switch (arg) {
      case "--target":
        parsed.targetDir = takeFlagValue(args, "--target", "a folder", "When the name of the folder starts with `-`, put `./` in front of it.");
        break;
      case "--dry-run":
        parsed.dryRun = true;
        break;
      case "--yes":
        parsed.yes = true;
        break;
      case "--adopt":
        parsed.adopt = true;
        break;
      case "--git-hooks":
      case "--no-git-hooks":
        parsed.gitHooksFlags = [...(parsed.gitHooksFlags ?? []), arg];
        parsed.gitHooks = arg === "--git-hooks";
        break;
      case "--git-hooks-for-new-projects": {
        const value = args.shift();
        if (value !== "yes" && value !== "no") {
          throw new Error("`--git-hooks-for-new-projects` must be yes or no.");
        }
        if (parsed.gitHooksPreference !== undefined && parsed.gitHooksPreference !== (value === "yes")) {
          throw new Error("`--git-hooks-for-new-projects` was given two times with different values.");
        }
        parsed.gitHooksPreference = value === "yes";
        break;
      }
      case "--conflict-resolution": {
        const value = args.shift() ?? "";
        const match = /^(.*)=(keep|overwrite)$/.exec(value);
        if (!match || !match[1] || match[1].split(/[\\/]/).includes("..") || path.isAbsolute(match[1])) throw new Error("--conflict-resolution requires a relative path=keep or path=overwrite.");
        const relativePath = path.posix.normalize(match[1].replaceAll("\\", "/"));
        if (relativePath === "." || /^[A-Za-z]:/.test(relativePath)) throw new Error("--conflict-resolution requires a project-relative file path.");
        const resolution = match[2] === "keep" ? "skip" : "overwrite";
        parsed.conflictResolutions ??= {};
        const prior = parsed.conflictResolutions[relativePath];
        if (prior && prior !== resolution) throw new Error(`Contradictory conflict resolutions for ${relativePath}.`);
        parsed.conflictResolutions[relativePath] = resolution;
        break;
      }
      case "--conflicts": {
        const value = args.shift();
        if (value !== "keep" && value !== "overwrite") {
          throw new Error("`--conflicts` must be keep or overwrite.");
        }
        parsed.conflicts = value;
        break;
      }
      case "--json":
        parsed.json = true;
        break;
      case "--recover": {
        const value = args.shift();
        if (value !== "resume" && value !== "restore") {
          throw new Error("`--recover` must be either `resume` or `restore`.");
        }
        parsed.projectRecovery = value;
        break;
      }
      case "--help":
      case "-h":
        parsed.help = true;
        break;
      case "--backup":
        parsed.backup = true;
        break;
      case "--remove":
        parsed.remove = true;
        break;
      case "--no-designs":
        parsed.noDesigns = true;
        break;
      case "--no-plans":
        parsed.noPlans = true;
        break;
      case "--no-prd":
        parsed.noPrd = true;
        break;
      case "--no-work":
        parsed.noWork = true;
        break;
      case "--no-codex":
      case "--no-agents":
        parsed.noCodex = true;
        break;
      case "--no-claude-code":
      case "--no-claude":
        parsed.noClaudeCode = true;
        break;
      case "--no-github-copilot":
        parsed.noGithubCopilot = true;
        break;
      case "--codex-method": {
        const value = args.shift();
        if (value !== "none" && value !== "mcp" && value !== "command-rules") {
          throw new Error("`--codex-method` must be none, mcp, or command-rules.");
        }
        parsed.codexMethod = value;
        break;
      }
      case "--claude-code-method": {
        const value = args.shift();
        if (value !== "none" && value !== "mcp" && value !== "permission-rules") {
          throw new Error("`--claude-code-method` must be none, mcp, or permission-rules.");
        }
        parsed.claudeCodeMethod = value;
        break;
      }
      case "--github-copilot-method": {
        const value = args.shift();
        if (value !== "none" && value !== "mcp") throw new Error("`--github-copilot-method` must be none or mcp.");
        parsed.githubCopilotMethod = value;
        break;
      }
      case "--codex-hook": {
        const value = args.shift();
        if (value !== "none" && value !== "checkpoint") throw new Error("`--codex-hook` must be none or checkpoint.");
        parsed.codexHook = value;
        break;
      }
      case "--claude-code-hook": {
        const value = args.shift();
        if (value !== "none" && value !== "checkpoint") throw new Error("`--claude-code-hook` must be none or checkpoint.");
        parsed.claudeCodeHook = value;
        break;
      }
      case "--github-copilot-hook": {
        const value = args.shift();
        if (value !== "none" && value !== "checkpoint") throw new Error("`--github-copilot-hook` must be none or checkpoint.");
        parsed.githubCopilotHook = value;
        break;
      }
      case "--generic-mcp-client": {
        const value = takeFlagValue(args, "--generic-mcp-client", "a stable local client label");
        parsed.genericMcpClient = value;
        break;
      }
      case "--generic-mcp-action": {
        const value = args.shift();
        if (value !== "configure" && value !== "rotate" && value !== "repair" && value !== "remove") {
          throw new Error("`--generic-mcp-action` must be configure, rotate, repair, or remove.");
        }
        parsed.genericMcpAction = value;
        break;
      }
      case "--replace-mcp-entry": {
        const harness = args.shift();
        if (!['codex', 'claude-code', 'github-copilot'].includes(harness ?? '')) throw new Error('--replace-mcp-entry needs a supported harness.');
        (parsed.replaceMcpEntry ??= []).push(harness as import("./types").Harness);
        break;
      }
      case "--rotate-mcp":
        parsed.rotateMcp = true;
        break;
      case "--no-skills":
        parsed.noSkills = true;
        break;
      case "--skill-manifest": {
        const value = takeFlagValue(args, "--skill-manifest", "a file path", "When the name of the file starts with `-`, put `./` in front of it.");
        parsed.skillsManifest = value;
        break;
      }
      case "--skill-scope": {
        const value = args.shift();
        if (value !== "project" && value !== "global") {
          throw new Error("`--skill-scope` must be either `project` or `global`.");
        }
        parsed.skillScope = value;
        break;
      }
      case "--selected-skills": {
        const value = takeFlagValue(args, "--selected-skills", "a comma-separated value, `all`, or `none`");
        parsed.selectedSkillsValue = value;
        break;
      }
      case "--adopt-existing": {
        if (parsed.command !== "setup" || parsed.setupSubcommand !== "skills") {
          throw new Error("`--adopt-existing` is valid only with `make-docs setup skills`.");
        }
        const value = args.shift();
        const names = value?.split(",").map((name) => name.trim());
        if (!names?.length || names.some((name) => !/^[a-z0-9][a-z0-9-]*$/.test(name) || name === "all" || name === "none")) {
          throw new Error("`--adopt-existing` requires comma-separated first-party Skill names, not `all` or `none`.");
        }
        parsed.adoptExisting = [...new Set(names)];
        break;
      }
      case "--review": {
        if (parsed.command !== "setup" || parsed.setupSubcommand !== "skills") {
          throw new Error("This `--review` flag is valid only with `make-docs setup skills --adopt-existing`.");
        }
        const value = args.shift();
        if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw new Error("`--review` requires the 64-character digest from the adoption preview.");
        parsed.review = value.toLowerCase();
        break;
      }
      case "--project-resources": {
        const value = takeFlagValue(args, "--project-resources", "a comma-separated value, `all`, or `none`");
        parsed.projectResources = parseProjectResourcesValue(value);
        break;
      }
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (parsed.review && !parsed.adoptExisting) throw new Error("`--review` requires `--adopt-existing`.");
  if (parsed.genericMcpAction && !parsed.genericMcpClient) throw new Error("`--generic-mcp-action` requires `--generic-mcp-client`.");
  if (parsed.adoptExisting && parsed.remove) throw new Error("`--adopt-existing` cannot be combined with `--remove`.");
  if (parsed.adoptExisting && parsed.yes && !parsed.dryRun && !parsed.review) {
    throw new Error("`--yes` alone cannot authorize adoption. Preview with `--dry-run`, then supply its matching `--review <digest>`.");
  }
  return parsed;
}

function parseProjectResourcesValue(value: string): ProjectResourceType[] {
  if (value === "none") return [];
  if (value === "all") return [...PROJECT_RESOURCE_TYPES];
  const values = Array.from(new Set(value.split(",").map((entry) => entry.trim()).filter(Boolean)));
  const invalid = values.filter((entry) => !PROJECT_RESOURCE_TYPES.includes(entry as ProjectResourceType));
  if (invalid.length > 0 || values.length === 0) {
    throw new Error(`\`--project-resources\` accepts ${PROJECT_RESOURCE_TYPES.join(", ")}, \`all\`, or \`none\`.`);
  }
  return (values as ProjectResourceType[]).sort();
}

function resolveParsedSelectedSkills(
  parsed: ParsedArgs,
  registry: SkillRegistry,
): void {
  if (parsed.selectedSkillsValue === undefined) {
    return;
  }

  parsed.selectedSkills = parseSelectedSkillsValue(
    parsed.selectedSkillsValue,
    registry,
  );

  if (
    parsed.selectedSkillsValue !== "none" &&
    parsed.selectedSkillsValue !== "all" &&
    parsed.selectedSkills.length === 0
  ) {
    throw new Error(
      "`--selected-skills` requires at least one skill id, `all`, or `none`.",
    );
  }
}

function parseSelectedSkillsValue(
  value: string,
  registry: SkillRegistry,
): string[] {
  if (value === "none") {
    return [];
  }

  if (value === "all") {
    return getSkillRegistryNames(registry);
  }

  return Array.from(
    new Set(
      value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0),
    ),
  ).sort();
}

function rejectRemovedUpdateReconfigure(args: string[]): void {
  if (args[0] !== "update" || !args.includes("--reconfigure")) {
    return;
  }

  throw new Error(
    "The `update --reconfigure` command was removed. Use `make-docs setup reconfigure` instead.",
  );
}

/**
 * The W18 R11 hard cutover has no back-compatibility aliases (R-MIG-1): the
 * old top-level spellings fail with the new spelling named rather than
 * silently mapping onto it.
 */
function rejectRemovedCommand(args: string[]): void {
  const command = args[0];
  if (command === "run") {
    // PRD 39 R-TOP-1, R-MIG-1: `run` is not a root. Its commands that shipped
    // run as aliases before this point; any other `run` spelling names the groups.
    // A former `run` group word names the new groups that took its commands.
    const groups = formerRunGroupTargets(args[1]);
    if (groups.length > 0) {
      const named = groups.map((group) => `\`${group}\``).join(" and ");
      const help = groups.map((group) => `\`make-docs ${group} --help\``).join(" or ");
      throw new Error(
        `\`make-docs run\` is no longer a command group. The \`run ${args[1]}\` commands moved to the ${named} ${groups.length === 1 ? "group" : "groups"}. Run ${help} to see them.`,
      );
    }
    throw new Error(
      "`make-docs run` is no longer a command group. Its commands moved to the `work`, `backlog`, `lifecycle`, and `check` groups. Run `make-docs --help` to see every group.",
    );
  }
  const replacements: Record<string, string> = {
    init: "make-docs setup",
    reconfigure: "make-docs setup reconfigure",
    skills: "make-docs setup skills",
    backup: "make-docs setup backup",
    operations: "make-docs <group> <command>",
  };
  const replacement = command ? replacements[command] : undefined;
  if (!replacement) {
    return;
  }

  throw new Error(`The \`${command}\` command was removed. Use \`${replacement}\` instead.`);
}

function rejectRemovedReconfigureFlag(args: string[]): void {
  if (!args.includes("--reconfigure")) {
    return;
  }

  throw new Error(
    "`--reconfigure` was removed. Use `make-docs setup reconfigure` instead.",
  );
}

function getInvalidSkillsCommandFlags(parsed: ParsedArgs): string[] {
  const flags: string[] = [];

  if (parsed.noDesigns) {
    flags.push("--no-designs");
  }
  if (parsed.noPlans) {
    flags.push("--no-plans");
  }
  if (parsed.noPrd) {
    flags.push("--no-prd");
  }
  if (parsed.noWork) {
    flags.push("--no-work");
  }
  if (parsed.noSkills) {
    flags.push("--no-skills");
  }

  return flags;
}

function describeParsedCommand(parsed: ParsedArgs): string {
  if (!parsed.command) {
    return "bare `make-docs`";
  }
  return parsed.setupSubcommand
    ? `\`make-docs ${parsed.command} ${parsed.setupSubcommand}\``
    : `\`make-docs ${parsed.command}\``;
}

function renderSystemSetupResult(result: import("./setup-system").SystemSetupResult): string {
  const lines = [
    `Machine setup: ${result.status}.`,
    `Codex method: ${result.selections.codex}.`,
    `Claude Code method: ${result.selections["claude-code"]}.`,
    `GitHub Copilot method: ${result.selections["github-copilot"] ?? "none"}.`,
  ];
  for (const notice of result.notices ?? []) lines.push(notice);
  for (const hook of result.hooks ?? []) {
    lines.push(`${hook.harness} ${hook.method}: ${hook.status}. ${hook.detail}`);
  }
  for (const blocked of result.blocked) {
    lines.push(`${blocked.harness}: ${blocked.reason}`);
    lines.push(`Next: ${blocked.nextAction}`);
  }
  if (result.recoveryAction && result.blocked.length === 0) lines.push(`Next: ${result.recoveryAction}`);
  return `${lines.join("\n")}\n`;
}

function storePrerequisiteFailureAction(error: unknown): string {
  if (error instanceof ProjectNameInvalidError || error instanceof ProjectNameTakenError) {
    return error.nextAction.replace("run the command again", "run `make-docs setup` again");
  }
  if (error instanceof Checkpoint9ReceiptProjectionError) {
    return "Restore write access for the Store receipt projection, then run `make-docs setup` to verify and resume the recorded bridge.";
  }
  if (error instanceof MigrationSafetyError) {
    if (error.code === "active-writer" || error.code === "lock-active") {
      return "Let the named Store writer finish or recover its recorded operation, then run `make-docs setup` again.";
    }
    if (error.code === "permission-denied" || error.code === "backup-incomplete") {
      return "Restore Store and backup-path access, then run `make-docs setup` again.";
    }
    if (error.code === "snapshot-drift" || error.code === "lock-lost") {
      return "Keep the changed Store state, then run `make-docs setup` again to review a new exact bridge plan.";
    }
  }
  return "Correct the reported Store prerequisite, then run `make-docs setup` again to review a new exact bridge plan.";
}

/**
 * What this setup run decided about the name of a new project (PRD 38 R-ID-8).
 * It is null when the config exists, so setup writes no name.
 */
let setupNewProjectName: NewProjectNameDecision | null = null;
/** True when the Store did not keep the name that this setup run wrote. */
let setupNewProjectNameRefused = false;

/** W35 R0 P5: what this setup run decided about the git hooks of the project, and what it wrote. Null before the decision. */
let setupStoreMigration:StoreMigrationReport|null=null;
let setupGitHooks: { decision: SetupGitHooksDecision; applied: GitHookApplyResult | null } | null = null;

interface SetupProjectNameWriteJson {
  /** `planned`: setup will write the name. `written`: the config has it. `skipped`: setup writes no name. */
  state: "planned" | "written" | "skipped";
  name: string | null;
  reason?: "no-usable-name" | "name-taken";
  nextAction?: string;
}

const SETUP_NAME_REFUSED_NEXT_ACTION = "Choose another projectName in .make-docs/config.yaml, then run `make-docs setup` again.";

/**
 * The project name fields of the setup JSON result (W29 R0 P5 T8).
 * `name` is the name in the config now. `nameProposal` is the name that setup
 * proposes for a config that exists, and does not write. `nameWrite` is set
 * only for a new project: it says what setup does about the name in the config
 * that it creates. `nameProposal` is then null.
 */
function setupProjectNameJson(targetRoot: string): {
  name: string | null;
  nameProposal: { name: string; source: string } | null;
  nameWrite: SetupProjectNameWriteJson | null;
} {
  const described = describeProjectNameForSetup(targetRoot);
  const decision = setupNewProjectName;
  let nameWrite: SetupProjectNameWriteJson | null = null;
  if (decision?.state === "write") {
    nameWrite = {
      state: described.name === decision.name ? "written" : "planned",
      name: decision.name,
      ...(setupNewProjectNameRefused ? { reason: "name-taken" as const, nextAction: SETUP_NAME_REFUSED_NEXT_ACTION } : {}),
    };
  } else if (decision) {
    nameWrite = { state: "skipped", name: decision.name, reason: decision.reason, nextAction: newProjectNameNextAction(decision)! };
  }
  return {
    name: described.name,
    // For a new project, `nameWrite` says what setup does. A proposal is only for a config that exists.
    nameProposal: !decision && described.proposal
      ? { name: described.proposal.name, source: described.proposal.source }
      : null,
    nameWrite,
  };
}

/** The `projectName` in the config now, or null when there is none or the config cannot be read. */
function readSetupWrittenProjectName(targetRoot: string): string | null {
  try {
    const declared = readDeclaredProjectName(targetRoot);
    return declared.state === "named" ? declared.name : null;
  } catch {
    return null;
  }
}

function writeCanonicalSetupResult(input: {
  status: "planned" | "complete" | "partial" | "blocked" | "machine-recovered";
  dryRun: boolean;
  targetRoot: string;
  prepared?: import("./setup-system").PreparedSystemSetup;
  system?: import("./setup-system").SystemSetupResult;
  genericMcp?: GenericMcpSetupPlan | null;
  storeBridge?: StoreCompatibilityBridgePreview;
  projectRecovery?: SetupProjectRecoveryReview | null;
  checkoutMove?: CheckoutMovePreview | null;
  storeMutationState?: "none" | "planned" | "partial" | "applied";
  projectChanged: boolean;
  projectMutationState?: "none" | "planned" | "partial" | "applied";
  resourcesSource?: string;
  resourceProposal?: InstallPlan["resourceProposal"];
  resourcesPending?: InstallPlan["resourcesPending"];
  installedAssets?: InstallPlan["installedAssets"];
  ownershipItems?: InstallPlan["ownershipItems"];
  retiredLayoutOperationIds?: string[];
  projectActions: readonly PlannedAction[];
  failedCondition: string | null;
  nextAction: string | null;
}): void {
  const selections = input.system?.selections ?? input.prepared?.selections ?? { codex: "none", "claude-code": "none", "github-copilot": "none" };
  const plans = input.prepared?.plans ?? [];
  output.write(`${JSON.stringify({
    schemaVersion: 2,
    operation: "setup",
    ownershipItems: input.ownershipItems ?? [],
    retiredLayoutOperationIds: input.retiredLayoutOperationIds ?? [],
    installedAssets: input.installedAssets,
    resourcesSource: input.resourcesSource,
    resourceProposal: input.resourceProposal,
    resourcesPending: input.resourcesPending,
    status: input.status,
    dryRun: input.dryRun,
    targetRoot: input.targetRoot,
    machine: {
      selections,
      projectMayProceed: input.system?.projectMayProceed ?? null,
      states: plans.map(plan => {
        const pending = input.status === "partial"
          && input.system?.projectMayProceed === true
          && !input.system.recoveryAction
          && input.system.blocked.some(item => item.harness === plan.harness);
        const state = input.system?.configured.includes(plan.harness) ? "current"
          : pending ? "pending"
          : plan.status;
        return {
          harness: plan.harness,
          method: plan.method,
          state,
          entryState: state === 'current' ? 'current' : plan.entryState ?? (state === 'update' ? 'update' : 'missing'),
          file: plan.entryFile ?? plan.machineFiles[0] ?? null, line: plan.entryLine ?? null,
          ...(plan.codexOwnership ? { ...plan.codexOwnership } : {}),
          keyDecision: plan.keyDecision ?? "none",
          keyReason: plan.keyReason ?? null,
          fieldChanges: plan.fieldChanges ?? [],
          ...(plan.harness === "github-copilot" ? { clients: [
            { client: "cli", state },
            { client: "app", state: "blocked", nextAction: "Open a real app session and verify the effective Make Docs entry. App-installed entries are user-owned." },
          ] } : {}),
          attemptedWork: [...plan.operations],
          mutationState: input.system
            ? input.system.configured.includes(plan.harness) && plan.changed
              ? "applied"
              : input.system.manualInstructions?.some(item => item.harness === plan.harness)
                ? "partial"
              : input.system.recoveryAction && plan.pendingOperation?.()
                ? "partial"
                : "none"
            : plan.changed
              ? (input.dryRun ? "planned" : "none")
              : "none",
          detail: plan.detail,
          ...(input.system?.blocked.find(item => item.harness === plan.harness) ? {
            nextAction: input.system.blocked.find(item => item.harness === plan.harness)!.nextAction,
          } : {}),
        };
      }),
      configured: input.system?.configured ?? [],
      ...(input.genericMcp ? { genericMcp: {
        ...input.genericMcp,
        configuration: input.genericMcp.configuration
          ? redactMcpNativeValue(input.genericMcp.configuration)
          : null,
      } } : {}),
    },
    store: input.storeBridge ? {
      state: input.storeBridge.storeState,
      sourceSchemaVersion: input.storeBridge.sourceSchemaVersion,
      targetSchemaVersion: input.storeBridge.targetSchemaVersion,
      disposition: input.storeBridge.disposition,
      mutationState: input.storeMutationState ?? (
        input.storeBridge.changes.store.length > 0
          ? (input.dryRun ? "planned" : "applied")
          : "none"
      ),
      changes: input.storeBridge.changes.store,
      blockers: input.storeBridge.blockers,
      nextAction: input.storeBridge.nextAction,
    } : null,
    storeMigration: setupStoreMigration ?? takePreparedStoreMigration(resolveStoreRoot()),
    projectRecovery: input.projectRecovery ?? null,
    checkoutMove: input.checkoutMove ?? null,
    project: {
      state: input.status === "complete" || input.status === "partial" ? "ready" : input.status,
      ...setupProjectNameJson(input.targetRoot),
      changed: input.projectChanged,
      mutationState: input.projectMutationState ?? (
        input.projectChanged ? (input.dryRun ? "planned" : "applied") : "none"
      ),
      actions: [...input.projectActions]
        .sort((left, right) => left.relativePath.localeCompare(right.relativePath))
        .map(action => ({ path: action.relativePath, action: action.type })),
    },
    // W35 R0 P5: the git hooks of this project. Null when setup stopped before the hook decision.
    gitHooks: setupGitHooks
      ? setupGitHooksJson(setupGitHooks.decision, setupGitHooks.applied, input.status === "planned" ? "planned" : input.status === "blocked" ? "stopped" : "done")
      : null,
    failedCondition: input.failedCondition,
    nextAction: input.nextAction,
  })}\n`);
}

function validateParsedArgs(parsed: ParsedArgs): void {
  if (parsed.adopt && (parsed.command !== "setup" || parsed.setupSubcommand !== undefined)) {
    throw new Error("`--adopt` is valid only with plain `make-docs setup`.");
  }
  if ((parsed.conflicts || parsed.conflictResolutions) && (parsed.command !== "setup" || parsed.setupSubcommand === "system" || parsed.setupSubcommand === "skills" || parsed.setupSubcommand === "backup" || parsed.setupSubcommand === "remove")) {
    throw new Error("`--conflicts` is valid only with project setup or reconfigure.");
  }
  // W35 R0 P5 (PRD 07 R-SETUP-CLI-18): conflicting hook input fails before any write.
  if (parsed.gitHooksFlags && new Set(parsed.gitHooksFlags).size > 1) {
    throw new Error("`--git-hooks` cannot be combined with `--no-git-hooks`.");
  }
  if (parsed.gitHooksFlags && (parsed.command !== "setup" || (parsed.setupSubcommand !== undefined && parsed.setupSubcommand !== "reconfigure"))) {
    throw new Error("`--git-hooks` and `--no-git-hooks` are valid only with `make-docs setup` or `make-docs setup reconfigure`.");
  }
  if (parsed.gitHooksPreference !== undefined && (parsed.command !== "setup" || parsed.setupSubcommand !== "system")) {
    throw new Error("`--git-hooks-for-new-projects` is valid only with `make-docs setup system`. It sets a preference of this computer, and it installs no hook.");
  }
  if ((parsed.codexHook !== undefined || parsed.claudeCodeHook !== undefined || parsed.githubCopilotHook !== undefined) && (parsed.command !== "setup" || parsed.setupSubcommand !== "system")) {
    throw new Error("`--codex-hook`, `--claude-code-hook`, and `--github-copilot-hook` are valid only with `make-docs setup system`. Each one installs or removes the hook of one agent tool on this computer.");
  }
  if (parsed.githubCopilotHook === "checkpoint" && parsed.noGithubCopilot) {
    throw new Error("`--github-copilot-hook checkpoint` cannot be combined with `--no-github-copilot`.");
  }
  if (parsed.codexHook === "checkpoint" && parsed.noCodex) {
    throw new Error("`--codex-hook checkpoint` cannot be combined with `--no-codex`.");
  }
  if (parsed.claudeCodeHook === "checkpoint" && parsed.noClaudeCode) {
    throw new Error("`--claude-code-hook checkpoint` cannot be combined with `--no-claude-code`.");
  }
  if (parsed.replaceMcpEntry?.length && (parsed.command !== 'setup' || (parsed.setupSubcommand !== undefined && parsed.setupSubcommand !== 'system'))) {
    throw new Error('`--replace-mcp-entry` is valid only with `make-docs setup` or `make-docs setup system`.');
  }
  if (parsed.rotateMcp && (parsed.command !== "setup" || (parsed.setupSubcommand !== undefined && parsed.setupSubcommand !== "system"))) {
    throw new Error("`--rotate-mcp` is valid only with `make-docs setup` or `make-docs setup system`.");
  }
  if (parsed.codexMethod !== undefined && parsed.noCodex) {
    throw new Error("`--codex-method` cannot be combined with `--no-codex`.");
  }
  if (parsed.claudeCodeMethod !== undefined && parsed.noClaudeCode) {
    throw new Error("`--claude-code-method` cannot be combined with `--no-claude-code`.");
  }
  if (parsed.githubCopilotMethod !== undefined && parsed.noGithubCopilot) {
    throw new Error("`--github-copilot-method` cannot be combined with `--no-github-copilot`.");
  }
  if ((parsed.codexMethod !== undefined || parsed.claudeCodeMethod !== undefined || parsed.githubCopilotMethod !== undefined || parsed.genericMcpClient !== undefined || parsed.genericMcpAction !== undefined) &&
      (parsed.command !== "setup" || ["skills", "backup", "remove"].includes(parsed.setupSubcommand ?? ""))) {
    throw new Error("Harness and generic MCP flags are valid only with setup, setup reconfigure, or setup system.");
  }
  if (parsed.json && (parsed.command !== "setup" || ["skills", "backup", "remove"].includes(parsed.setupSubcommand ?? ""))) {
    throw new Error("`--json` is valid only with setup, setup reconfigure, or setup system.");
  }
  if (
    parsed.projectRecovery &&
    (parsed.command !== "setup" || parsed.setupSubcommand !== undefined)
  ) {
    throw new Error("`--recover` is valid only with plain `make-docs setup`.");
  }
  // Bare invocation is context-aware status/guided-setup only (R-BARE-1);
  // install and sync options belong to `setup`.
  if (parsed.command === undefined) {
    const bareFlags = [
      ...(parsed.dryRun ? ["--dry-run"] : []),
      ...(parsed.yes ? ["--yes"] : []),
      ...(parsed.backup ? ["--backup"] : []),
      ...(parsed.remove ? ["--remove"] : []),
      ...getSelectionOverrideFlags(parsed),
    ];
    if (bareFlags.length > 0) {
      throw new Error(
        `Bare \`make-docs\` shows status or starts a guided setup and accepts only \`--target\` and \`--help\`. Use \`make-docs setup ${bareFlags.join(" ")}\` for install and sync options.`,
      );
    }
  }

  if (parsed.backup && parsed.setupSubcommand !== "remove") {
    throw new Error(
      `\`--backup\` is only valid with \`make-docs setup remove\`, not ${describeParsedCommand(parsed)}.`,
    );
  }

  if (parsed.remove && parsed.setupSubcommand !== "skills") {
    throw new Error(
      `\`--remove\` is only valid with \`make-docs setup skills\`, not ${describeParsedCommand(parsed)}.`,
    );
  }

  if (parsed.dryRun && isLifecycleCommand(parsed)) {
    throw new Error(
      `\`--dry-run\` is only valid with \`make-docs setup\`, \`make-docs setup reconfigure\`, or \`make-docs setup skills\`, not ${describeParsedCommand(parsed)}.`,
    );
  }

  if (parsed.setupSubcommand === "skills") {
    const invalidSkillsFlags = getInvalidSkillsCommandFlags(parsed);
    if (invalidSkillsFlags.length > 0) {
      const label = invalidSkillsFlags.length === 1 ? "flag" : "flags";
      const verb = invalidSkillsFlags.length === 1 ? "is" : "are";
      throw new Error(
        `Selection ${label} ${invalidSkillsFlags.join(", ")} ${verb} not valid with \`make-docs setup skills\`. Use skills command options such as \`--remove\`, \`--skill-scope\`, or \`--selected-skills\`.`,
      );
    }

    if (parsed.remove && parsed.selectedSkillsValue !== undefined) {
      throw new Error(
        "`--selected-skills` cannot be combined with `make-docs setup skills --remove`.",
      );
    }
  }

  if (parsed.setupSubcommand === "system") {
    const invalidSystemFlags = [
      ...(parsed.noDesigns ? ["--no-designs"] : []),
      ...(parsed.noPlans ? ["--no-plans"] : []),
      ...(parsed.noPrd ? ["--no-prd"] : []),
      ...(parsed.noWork ? ["--no-work"] : []),
      ...(parsed.noSkills ? ["--no-skills"] : []),
      ...(parsed.skillScope ? ["--skill-scope"] : []),
      ...(parsed.selectedSkillsValue !== undefined ? ["--selected-skills"] : []),
      ...(parsed.projectResources !== undefined ? ["--project-resources"] : []),
    ];
    if (invalidSystemFlags.length > 0) {
      throw new Error(
        `Project selection flags ${invalidSystemFlags.join(", ")} are not valid with \`make-docs setup system\`.`,
      );
    }
  }

  const selectionOverrideFlags = getSelectionOverrideFlags(parsed);
  if (
    isLifecycleCommand(parsed) &&
    selectionOverrideFlags.length > 0
  ) {
    const label = selectionOverrideFlags.length === 1 ? "flag" : "flags";
    const verb = selectionOverrideFlags.length === 1 ? "is" : "are";
    throw new Error(
      `Selection ${label} ${selectionOverrideFlags.join(", ")} ${verb} only valid with \`make-docs setup\` or \`make-docs setup reconfigure\`, not ${describeParsedCommand(parsed)}.`,
    );
  }

  if (parsed.noSkills && parsed.skillsManifest) {
    throw new Error(
      "`--no-skills` cannot be combined with `--skill-manifest`.",
    );
  }

  if (parsed.noSkills && (parsed.skillScope || parsed.selectedSkillsValue !== undefined)) {
    throw new Error(
      "`--no-skills` cannot be combined with `--skill-scope` or `--selected-skills`.",
    );
  }
}

function validateParsedSelectedSkills(parsed: ParsedArgs, registry: SkillRegistry): void {
  const registrySkills = new Set(getSkillRegistryNames(registry));
  for (const name of parsed.adoptExisting ?? []) {
    if (!registrySkills.has(name)) throw new Error(`Unknown adoption Skill \`${name}\`.`);
    if (parsed.selectedSkills && !parsed.selectedSkills.includes(name)) {
      throw new Error(`Adoption Skill \`${name}\` must be included in \`--selected-skills\`.`);
    }
  }
  if (parsed.selectedSkills === undefined) {
    return;
  }

  for (const skillName of parsed.selectedSkills) {
    if (!registrySkills.has(skillName)) {
      const validList = Array.from(registrySkills).sort().join(", ");
      throw new Error(
        `Unknown selected skill \`${skillName}\`. Valid skills: ${validList || "(none)"}.`,
      );
    }
  }
}

function printPlan(options: {
  actions: PlannedAction[];
  dryRun: boolean;
  existingManifest: InstallManifest | null;
  installIntent: InstallIntent;
  packageName: string;
  packageVersion: string;
  selectionSource: string;
  targetDir: string;
  compatibilityClassification: CompatibilityClassification | null;
  config: MakeDocsConfig;
  selectedResourceTypes?: ProjectResourceType[];
  selectedCapabilities: readonly string[];
  stops: string[];
}): void {
  const {
    actions,
    dryRun,
    existingManifest,
    installIntent,
    packageName,
    packageVersion,
    selectionSource,
    targetDir,
    compatibilityClassification,
    config,
    selectedResourceTypes,
    selectedCapabilities,
    stops,
  } = options;
  const nonNoop = actions.filter((action) => action.type !== "noop");
  const renderedActions = getRenderedActions(actions);
  const noopCount = actions.length - nonNoop.length;
  const counts = countActions(actions);
  const mode = describeApplyMode({ existingManifest, installIntent });
  const labels = getConfigRenderingLabels(config);

  note(
    [
      `Target: ${targetDir}`,
      `Mode: ${mode}`,
      existingManifest
        ? "Installation record: global Make Docs Store (found or verified for transfer)"
        : "Installation record: global Make Docs Store (will be created)",
      existingManifest
        ? `Installed version: ${existingManifest.packageVersion}`
        : "Installed version: none detected",
      `Package version: ${packageName} ${packageVersion}`,
      ...(compatibilityClassification
        ? [
            `Compatibility state: ${compatibilityClassification.state}`,
            ...(compatibilityClassification.installedAssets ? [`Installed assets: ${compatibilityClassification.installedAssets.state}`] : []),
            `Disposition: ${compatibilityClassification.disposition}`,
          ]
        : []),
      `Selection source: ${selectionSource}`,
      ...(config.resourceProjection !== undefined && existingManifest && JSON.stringify(config.resourceProjection) !== JSON.stringify(existingManifest.selections.resourceProjection) ? [`Your config selects ${config.resourceProjection.join(", ") || "none"}; last applied ${(existingManifest.selections.resourceProjection ?? []).join(", ") || "none"}.`] : []),
      `Project surface: ${selectedCapabilities.join(", ") || "none"}`,
      // PRD 38 R-ID-8: setup shows the name. For a new project it writes the proposed name
      // into the new config. For a config that exists it only proposes one.
      setupNewProjectName ? describeNewProjectNameForSetup(setupNewProjectName) : describeProjectNameForSetup(targetDir).text,
      `Local resource projection: ${selectedResourceTypes === undefined ? "legacy install (not yet selected)" : selectedResourceTypes.join(", ") || "none"}`,
      "Resource provider reads need no Store access.",
      "Local copies reduce CLI dependence. They do not grant harness or Store access.",
      `Safety stops: ${stops.join(", ") || "none"}`,
      `Document kind labels: ${labels.documentKinds}`,
      `Lifecycle labels: ${labels.lifecycle}`,
      `Coordinate labels: ${labels.coordinates}`,
      `Persona labels: ${labels.personas}`,
      `Managed files evaluated: ${actions.length}`,
      `Already current: ${noopCount}`,
      `Changes planned: ${nonNoop.length}`,
      `Generate: ${counts.create + counts.generate}`,
      `Update: ${counts.update + counts["update-conflict"] + counts["strip-managed-block"]}`,
      `Skip: ${counts.skip + counts["skip-conflict"]}`,
      `Remove: ${counts["remove-managed"]}`,
    ].join("\n"),
    "This project",
  );

  if (nonNoop.length === 0) {
    renderNoopExplanation({ dryRun, existingManifest });
    return;
  }

  note(renderedActions.map(formatActionLine).join("\n"), "Planned file operations");
}

function countActions(actions: PlannedAction[]): Record<PlannedAction["type"], number> {
  return {
    create: actions.filter((action) => action.type === "create").length,
    generate: actions.filter((action) => action.type === "generate").length,
    noop: actions.filter((action) => action.type === "noop").length,
    "remove-managed": actions.filter((action) => action.type === "remove-managed").length,
    skip: actions.filter((action) => action.type === "skip").length,
    "skip-conflict": actions.filter((action) => action.type === "skip-conflict").length,
    "strip-managed-block": actions.filter((action) => action.type === "strip-managed-block").length,
    update: actions.filter((action) => action.type === "update").length,
    "update-conflict": actions.filter((action) => action.type === "update-conflict").length,
  };
}

function describeApplyMode(options: {
  existingManifest: InstallManifest | null;
  installIntent: InstallIntent;
}): string {
  if (options.installIntent === "reconfigure") {
    return "existing install reconfigure";
  }

  return options.existingManifest ? "existing install sync" : "first install";
}

function isFreshInstallTarget(options: {
  targetDir: string;
  existingManifest: InstallManifest | null;
  installIntent: InstallIntent;
  classification: CompatibilityClassification;
}): boolean {
  if (options.installIntent !== "apply" || options.existingManifest) {
    return false;
  }

  if (!existsSync(options.targetDir)) {
    return true;
  }

  if (readdirSync(options.targetDir).length === 0) {
    return true;
  }

  const filesystemTrust = options.classification.evidence.filesystemTrust;
  return (
    options.classification.state === "unknown-shape" &&
    filesystemTrust.recognizableManagedPaths.length === 0 &&
    filesystemTrust.ambiguousFallbackPaths.length === 0 &&
    filesystemTrust.nonMakeDocsPathCollisions.length === 0
  );
}

function assertCompletedRemovalHandoffUsable(
  review: CompletedRemovalHandoffReview,
): void {
  if (review.status !== "blocked") {
    return;
  }

  throw new Error(
    [
      "The completed make-docs removal cannot be used for this reinstall.",
      `Operation: ${review.operationId}`,
      ...review.blockers.map((blocker) => `- ${blocker}`),
      `Next: ${review.nextAction}`,
    ].join("\n"),
  );
}

function guardCompatibilityDisposition(options: {
  classification: CompatibilityClassification;
  interactive: boolean;
  freshInstallTarget: boolean;
}): void {
  const { classification, interactive, freshInstallTarget } = options;
  if (freshInstallTarget) {
    return;
  }

  if (hasUnreviewedOwnershipAmbiguity(classification)) {
    throw new Error(
      buildCompatibilityError(
        "make-docs cannot sync this target until ownership ambiguity is reviewed.",
        classification,
        [
          "Run `make-docs setup` interactively if the files are reviewable, or back up the target and reinstall into a clean tree.",
        ],
      ),
    );
  }

  switch (classification.disposition) {
    case "sync":
      return;
    case "migrate":
      if (classification.state === "clean-v1") {
        return;
      }
      break;
    case "migrate-with-review":
      if (interactive) {
        note(
          buildCompatibilitySummaryLines(classification).join("\n"),
          "Compatibility review required",
        );
      }
      return;
    case "backup-and-reinstall":
      throw new Error(
        buildCompatibilityError(
          "This target requires an explicit backup-and-reinstall migration flow before make-docs can write changes.",
          classification,
          [
            "`make-docs setup` and `make-docs setup reconfigure` will not perform destructive backup-and-reinstall implicitly.",
          ],
        ),
      );
    case "manual-review-required":
      throw new Error(
        buildCompatibilityError(
          "make-docs cannot classify this target safely enough to write changes.",
          classification,
          [
            "Review the failed evidence below, create a manual backup if needed, or install into a clean tree.",
          ],
        ),
      );
    default: {
      const exhaustiveCheck: never = classification.disposition;
      throw new Error(`Unhandled compatibility disposition: ${exhaustiveCheck}`);
    }
  }

  throw new Error(
    buildCompatibilityError(
      "make-docs cannot migrate this target because the classified state is not a clean trusted v1 install.",
      classification,
      ["Review the classification evidence before changing the target."],
    ),
  );
}

function hasUnreviewedOwnershipAmbiguity(
  classification: CompatibilityClassification,
): boolean {
  return (
    classification.disposition === "sync" &&
    (classification.evidence.filesystemTrust.ambiguousFallbackPaths.length > 0 ||
      classification.evidence.filesystemTrust.nonMakeDocsPathCollisions.length > 0)
  );
}

function buildCompatibilityError(
  headline: string,
  classification: CompatibilityClassification,
  nextSteps: string[],
): string {
  return [
    headline,
    "",
    ...buildCompatibilitySummaryLines(classification),
    "",
    "Next steps:",
    ...nextSteps.map((step) => `- ${step}`),
  ].join("\n");
}

function buildCompatibilitySummaryLines(
  classification: CompatibilityClassification,
): string[] {
  const auditReport = classification.auditReport;
  return [
    `Compatibility state: ${classification.state}`,
    `Disposition: ${classification.disposition}`,
    ...(auditReport
      ? [
          `Audit removable files: ${auditReport.removableFiles.length}`,
          `Audit preserved paths: ${auditReport.preservedPaths.length}`,
          `Audit skipped paths: ${auditReport.skippedPaths.length}`,
        ]
      : ["Audit summary: unavailable"]),
    "Evidence:",
    ...formatCompatibilityClassification(classification).map((line) => `- ${line}`),
  ];
}

function renderNoopExplanation(options: {
  dryRun: boolean;
  existingManifest: InstallManifest | null;
}): void {
  const noChangeText = options.dryRun
    ? "No managed file changes would be made."
    : "No managed file changes are needed.";

  const lines = [noChangeText];

  if (options.existingManifest) {
    lines.push(
      "Every managed file already matched the desired content.",
      "",
    );
  } else {
    lines.push(
      "make-docs did not find an existing manifest, so this run used first-install mode.",
      "The selected files already matched make-docs content.",
      "Applying will create the manifest that tracks future syncs.",
      "",
    );
  }

  lines.push(
    "Useful next steps:",
    "- Run `make-docs setup reconfigure` to change which docs, harnesses, or project resources are managed.",
    "- Run `make-docs setup skills` to change managed skills.",
    "- Run `make-docs --dry-run` after upgrading make-docs to preview future changes.",
  );

  note(lines.join("\n"), "Results");
}

function getRenderedActions(actions: PlannedAction[]): PlannedAction[] {
  return actions
    .filter((action) => getRenderedActionKind(action) !== null)
    .sort(compareRenderedActions);
}

function formatActionLine(action: PlannedAction): string {
  const kind = getRenderedActionKind(action);
  if (!kind) {
    throw new Error(`Cannot render no-op action for ${action.relativePath}.`);
  }

  const agenticRole = formatAgenticSkillFileRole(action.agenticRole);
  return `- ${kind}: ${agenticRole ? `${agenticRole}: ` : ""}${action.relativePath}`;
}

function compareRenderedActions(left: PlannedAction, right: PlannedAction): number {
  const leftKind = getRenderedActionKind(left);
  const rightKind = getRenderedActionKind(right);

  if (leftKind && rightKind && leftKind !== rightKind) {
    return (
      RENDERED_ACTION_KIND_ORDER[leftKind] -
      RENDERED_ACTION_KIND_ORDER[rightKind]
    );
  }

  return comparePosixTreePath(left.relativePath, right.relativePath);
}

function getRenderedActionKind(action: PlannedAction): RenderedActionKind | null {
  switch (action.type) {
    case "create":
    case "generate":
      return "generate";
    case "update":
    case "update-conflict":
    case "strip-managed-block":
      return "update";
    case "skip":
    case "skip-conflict":
      return "skip";
    case "remove-managed":
      return "remove";
    case "noop":
      return null;
  }
}

function comparePosixTreePath(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

function getApplyConfirmationMessage(options: {
  existingManifest: InstallManifest | null;
  installIntent: InstallIntent;
}): string {
  if (options.installIntent === "reconfigure") {
    return "Apply this reconfiguration?";
  }

  return options.existingManifest
    ? "Apply this make-docs sync?"
    : "Install make-docs with this plan?";
}

function writeApplyCompletionSummary(options: {
  existingManifest: InstallManifest | null;
  installIntent: InstallIntent;
  manifest: InstallManifest;
  targetDir: string;
}): void {
  if (options.installIntent === "reconfigure") {
    output.write(
      `\nReconfigured make-docs ${options.manifest.packageVersion} in ${options.targetDir}.\n`,
    );
    return;
  }

  if (options.existingManifest) {
    output.write(
      `\nSynced make-docs ${options.manifest.packageVersion} in ${options.targetDir}.\n`,
    );
    return;
  }

  output.write(
    `\nInstalled make-docs ${options.manifest.packageVersion} into ${options.targetDir}.\n`,
  );
}


const SETUP_SHARED_OPTIONS = `General options:
  --target <dir>                 Operate on a different make-docs install directory.
  --dry-run                      Show planned changes without writing files.
  --yes                          Approve a fully specified non-interactive plan.
  --adopt                        Register a checkout with a saved projectId in this Store.
  --git-hooks                    Install the three Make Docs git hooks for this project.
  --no-git-hooks                 Install no git hook in this run.
  --conflicts <keep|overwrite>   Resolve changed managed files in this setup plan.
  --conflict-resolution <path=keep|overwrite>  Choose ownership for one path.
  --recover <resume|restore>     Choose recovery for unfinished project work.
  --json                         Emit only the canonical setup result JSON.
  --help, -h                     Show help for this command.

Harness options:
  --codex-method <none|mcp|command-rules>
  --claude-code-method <none|mcp|permission-rules>
  --github-copilot-method <none|mcp>
  --generic-mcp-client <label>  Add one bounded generic MCP client profile.
  --generic-mcp-action <configure|rotate|repair|remove>
                                Choose its repeat-safe lifecycle action.
  --no-codex                     Skip the Codex harness.
  --no-claude-code               Skip the Claude Code harness.
  --no-github-copilot           Skip the GitHub Copilot CLI harness.
  Deprecated aliases: --no-agents, --no-claude

Skill options:
  --no-skills                    Skip skill installation entirely.
  --skill-manifest <file>       Use an explicit local skills manifest for this run.
  --skill-scope project|global   Choose project or global agent locations.
  --selected-skills <csv|all|none>
                                  Replace the selected skill set.

Resource options:
  --project-resources <csv|all|none>
                                  Copy only the selected system resource types into this project.

Fresh projects always include Designs, Plans, PRD, and Work. Use setup
reconfigure to review a later project-surface change.`;

const RECONFIGURE_SHARED_OPTIONS = `General options:
  --target <dir>                 Operate on a different make-docs install directory.
  --dry-run                      Show planned changes without writing files.
  --yes                          Approve a fully specified non-interactive plan.
  --git-hooks                    Install the three Make Docs git hooks for this project.
  --no-git-hooks                 Install no git hook in this run.
  --json                         Emit only the canonical setup result JSON.
  --help, -h                     Show help for this command.

Content options:
  --no-designs                   Skip docs/designs scaffolding.
  --no-plans                     Skip docs/plans scaffolding.
  --no-prd                       Skip docs/prd scaffolding.
  --no-work                      Skip docs/work scaffolding.

Harness options:
  --codex-method <none|mcp|command-rules>
  --claude-code-method <none|mcp|permission-rules>
  --github-copilot-method <none|mcp>
  --generic-mcp-client <label>  Add one bounded generic MCP client profile.
  --generic-mcp-action <configure|rotate|repair|remove>
                                Choose its repeat-safe lifecycle action.
  --no-codex                     Skip the Codex harness.
  --no-claude-code               Skip the Claude Code harness.
  --no-github-copilot           Skip the GitHub Copilot CLI harness.
  Deprecated aliases: --no-agents, --no-claude

Skill selections:
  Existing installs keep their saved skill enabled state, scope, and names.
  Use \`make-docs setup skills\` to change skill selections.

Resource options:
  --project-resources <csv|all|none>
                                  Copy only the selected system resource types into this project.`;

/** Plain-words capability of each top-level group (PRD 39 R-TOP-1), in help order. */
const COMMAND_SUMMARIES: Readonly<Record<Command, string>> = {
  setup: "Install, sync, or remove Make Docs in this project. Set up this computer and check the Store.",
  project: "See and repair this project: state, checkouts, Personas, layout, paths, Markdown style, relations, and the doctor.",
  resource: "List, read, or copy Make Docs system resources.",
  ...OPERATION_GROUP_SUMMARIES,
  mcp: "Serve Make Docs tools to agents over MCP.",
  update: "Update Make Docs on this computer: the tool, the Store, and your projects.",
  uninstall: "Remove make-docs from this computer.",
};

/**
 * `make-docs setup --help`: one plain-words line per command (W33 R0 P5).
 * `setup` is also a command, so its own options follow this list.
 */
export function renderSetupHelp(): string {
  const store = listOperations().filter((operation) => operation.cli.root === "setup");
  return [
    "make-docs setup",
    "",
    "Install Make Docs in this project, or sync it with your saved choices.",
    "A new install in a terminal opens a guided wizard. A sync shows the planned changes first.",
    "",
    "Usage:",
    "  make-docs setup [options]",
    "  make-docs setup <command> [options]",
    "",
    "Commands:",
    "  make-docs setup [write]",
    "      Install Make Docs in this project, or sync it with your saved choices.",
    "  make-docs setup system [write]",
    "      Set up Codex, Claude Code, and GitHub Copilot CLI support on this computer, after your review.",
    "  make-docs setup reconfigure [write]",
    "      Change the saved project choices of an install.",
    "  make-docs setup skills [write]",
    "      Sync, adopt, or remove the managed Skills.",
    "  make-docs setup backup [write]",
    "      Back up this project's managed files.",
    "  make-docs setup remove [write]",
    "      Remove this project's managed files, with an optional backup first.",
    ...renderCommandLines(store),
    "",
    "setup store checks and cleans the Make Docs Store. People run it in a terminal.",
    "Agents use the MCP tools setup_store_check and setup_store_clean.",
    ...renderCommandListFooter(store),
  ].join("\n");
}

/** `make-docs --help`: the groups by capability, in plain words. */
export function renderTopLevelHelp(): string {
  const empty = (command: Command) =>
    isOperationGroup(command) && !listOperations().some((operation) => operation.cli.root === command);
  const groups = COMMANDS.map((command) =>
    `  ${command.padEnd(11)}  ${COMMAND_SUMMARIES[command]}${empty(command) ? " No commands yet." : ""}`,
  ).join("\n");
  return `make-docs

Set up Make Docs, work with your project's docs and backlog, and serve tools to agents.

Usage:
  make-docs
  make-docs <group> <command> [options]
  make-docs <group> --help

Bare command:
  Run make-docs with no command to see install status (when installed) or start
  a guided setup (when not installed). Bare invocation never syncs.

Global flags:
  --version, -v   Print the installed make-docs version and exit.
  --help, -h      Show help for a group or command.

Groups:
${groups}

Examples:
  make-docs
  make-docs setup --yes
  make-docs setup system --dry-run
  make-docs project state status
  make-docs resource list
  make-docs work item resolve 'W18 R11 P2'
  make-docs backlog snapshot --target-root .
  make-docs lifecycle list
  make-docs check prd
  make-docs update --dry-run
  make-docs mcp

Use --help or -h with a group to list its commands.
`;
}

function printHelp(command?: Command, setupSubcommand?: SetupSubcommand): void {
  if (command === "setup") {
    switch (setupSubcommand) {
      case "system":
        output.write(`make-docs setup system

Review and configure machine-level support for Codex, Claude Code, and GitHub Copilot CLI.
Harness detection is a hint. It does not prove support and does not limit choice.
Each planned method names the operations it enables and the machine files it changes.

Usage:
  make-docs setup system [options]

Options:
  --target <path>                Bind Store recovery state to this project path.
  --dry-run                      Show This computer changes without writing files.
  --yes                          Approve the reviewed machine changes.
  --json                         Emit only the canonical setup result JSON.
  --codex-method <none|mcp|command-rules>
  --claude-code-method <none|mcp|permission-rules>
  --github-copilot-method <none|mcp>
  --generic-mcp-client <label>  Print a bounded client-owned MCP configuration.
  --generic-mcp-action <configure|rotate|repair|remove>
  --no-codex                     Skip Codex support.
  --no-claude-code               Skip Claude Code support.
  --no-github-copilot           Skip GitHub Copilot CLI support.
  --git-hooks-for-new-projects <yes|no>
                                Set whether setup of a new project installs the Make Docs
                                git hooks automatically. The default is no. --yes alone
                                never changes it. It installs no hook by itself.
  --codex-hook <none|checkpoint>
  --claude-code-hook <none|checkpoint>
  --github-copilot-hook <none|checkpoint>
                                Install or remove the hook of one agent tool. With
                                checkpoint, the tool runs "make-docs project checkpoint"
                                when a session starts and when a turn ends. The default
                                is no hook: only this explicit input installs one, and
                                no preference does. With none, setup removes only the
                                hook entry that Make Docs installed.
  --replace-mcp-entry <harness>  Authorize replacement of one MCP entry; repeatable.
  --rotate-mcp                   Replace keys for selected first-party MCP methods.
  --help, -h                     Show help for this command.

Examples:
  make-docs setup system --codex-method mcp --claude-code-method none --dry-run
  make-docs setup system --codex-method none --codex-hook checkpoint --no-claude-code --dry-run
  make-docs setup system --codex-method command-rules --no-claude-code --yes
  make-docs setup system --github-copilot-method mcp --no-codex --no-claude-code --dry-run
`);
        return;
      case "reconfigure":
        output.write(`make-docs setup reconfigure

Change the configured make-docs footprint for an existing install.
Requires a verified installation record in the global Make Docs Store.

Interactive runs open the selection wizard using the saved manifest selections.
Non-interactive runs with --yes must include at least one selection flag.

Usage:
  make-docs setup reconfigure [options]

${RECONFIGURE_SHARED_OPTIONS}

Examples:
  make-docs setup reconfigure
  make-docs setup reconfigure --target ~/Projects/example --dry-run
  make-docs setup reconfigure --yes --no-work
  make-docs setup reconfigure --yes --no-codex --project-resources none
`);
        return;
      case "skills":
        output.write(`make-docs setup skills

Sync or remove managed make-docs skills without changing the docs scaffold.
Adopt existing first-party copies only after reviewing their files and ownership.

Usage:
  make-docs setup skills [options]

General options:
  --target <dir>                 Sync skills for a different make-docs install directory.
  --dry-run                      Show planned skill changes without writing files.
  --yes                          Skip interactive prompts.
  --help, -h                     Show help for this command.

Platform options:
  --no-codex                     Skip Codex skill files.
  --no-claude-code               Skip Claude Code skill files.
  Deprecated aliases: --no-agents, --no-claude

Skill options:
  --remove                       Remove managed skills owned by make-docs.
  --skill-manifest <file>       Use an explicit local skills manifest for this run.
  --skill-scope project|global   Use project paths or shared ~/.agents/skills with selected native tools.
  --selected-skills <csv|all|none>
                                  Replace the selected skill set.
  --adopt-existing <csv>          Review named, selected first-party copies for adoption.
  --review <digest>               Apply the exact reviewed adoption plan.

Adoption dry runs write no files or Store records. Review shows backups,
file changes, ownership changes, and blockers. Non-interactive adoption requires
the matching --review digest; --yes alone is insufficient. Interactive adoption
shows the same plan before confirmation. Adoption cannot be combined with --remove.

Project Codex-only uses .agents/skills; Claude-only uses .claude/skills.
Both use .agents/skills with Claude links or copies. Global payloads use
~/.agents/skills with the selected tools' native links or copies.
Global Codex uses CODEX_HOME/skills (default ~/.codex/skills).
Global Claude Code uses CLAUDE_CONFIG_DIR/skills (default ~/.claude/skills).
Old .make-docs/agentics payloads require this same reviewed adoption flow.
That layout cutover supports forward resume only. Recovery will not recreate
the retired directory. The review shows this limit before any change.

If adoption stops:
  Unknown extra files, unsafe links, conflicting copies, or another owner block adoption.
  Preserve existing content. Review and relocate unknown extras, correct unsafe links,
  or resolve the listed copy or owner conflict before running a new dry run.
  Known unowned file differences and missing declared files can be reviewed for replacement.
  Edited managed files stay protected and block adoption.
  The plan backs up changed existing bytes before replacement.
  A stale review cannot be applied. Repeat the same target, scope, tools, and Skills
  with --dry-run; inspect the new plan and use its new --review digest.
  A required Store failure stops managed writes. Resolve the reported Store error,
  then use make-docs project state status to check for pending recovery.
  Installation state has no project-local fallback.

Examples:
  make-docs setup skills
  make-docs setup skills --dry-run
  make-docs setup skills --remove
  make-docs setup skills --skill-scope global
  make-docs setup skills --selected-skills all
  make-docs setup skills --selected-skills preflight --adopt-existing preflight --dry-run
  make-docs setup skills --selected-skills preflight --adopt-existing preflight --review <digest> --yes
`);
        return;
      case "backup":
        output.write(`make-docs setup backup

Create a backup of the managed make-docs files in the target directory.
New backups are written under .make-docs/backup/<date>.
This command is non-destructive: source files remain in place.

Usage:
  make-docs setup backup [--target <dir>] [--yes] [--help]

Options:
  --target <dir>                   Back up a different make-docs install directory.
  --yes                            Skip confirmation prompts after showing the audit summary.
  --help, -h                       Show help for this command.

Examples:
  make-docs setup backup
  make-docs setup backup --target ~/Projects/example
  make-docs setup backup --yes
`);
        return;
      case "remove":
        output.write(`make-docs setup remove

Remove the managed make-docs files from the target directory.
This command is destructive: audited managed files are removed after review.
It removes this project's install only; \`make-docs uninstall\` is the
machine-level tool removal.

Usage:
  make-docs setup remove [--target <dir>] [--backup] [--yes] [--help]

Options:
  --target <dir>                   Remove from a different make-docs install directory.
  --backup                         Create a .make-docs/backup/<date> backup before removing files.
  --yes                            Skip confirmation prompts after showing warnings and the audit summary.
  --help, -h                       Show help for this command.

Examples:
  make-docs setup remove
  make-docs setup remove --backup
  make-docs setup remove --target ~/Projects/example --yes
`);
        return;
      default:
        output.write(`${renderSetupHelp()}
Options for make-docs setup itself:

${SETUP_SHARED_OPTIONS}

Examples:
  make-docs setup
  make-docs setup --yes
  make-docs setup --adopt --yes
  make-docs setup --adopt --yes --conflicts keep
  make-docs setup --target ~/Projects/example --dry-run
  make-docs setup reconfigure --yes --no-work
  make-docs setup remove --backup
`);
        return;
    }
  }

  if (isOperationGroup(command)) {
    output.write(renderOperationGroupHelp(command));
    return;
  }

  switch (command) {
    case "mcp":
      output.write(`make-docs mcp

Serve Make Docs tools to agents over MCP. The server talks over stdio.

Usage:
  make-docs mcp [--profile <name>] [--help]

Options:
  --profile <name>  Choose tools and native resources for one task. Default: all.
  --help, -h       Show help for this command.

Profiles:
  core      Install state, settings, system resources, and the list of tool areas.
  setup     Install plans, repair, compatibility, and layout.
  workflow  Lifecycle, project context, and work evidence.
  quality   Requirements, performance evidence, and user test checks.
  backlog   Backlog snapshots, the review cache, and the work queue.
  factory   Factory setup, workflows, proofs, assignments, status, and copy restore.
  all       All ready tools and native resources.

Behavior:
  The default profile, all, gives every ready tool in one server.
  Native resource lists and reads use the selected profile.
  Tools read and plan first. A tool that writes needs allowWrite=true.
  Each MCP tool name is its CLI path with underscores, such as work_item_resolve for \`make-docs work item resolve\`.
  MCP tools run the same operations as the CLI groups.

Examples:
  make-docs mcp
  make-docs mcp --profile backlog
`);
      return;
    case "update":
      output.write(`make-docs update

Update Make Docs on this whole computer: each copy of the tool, the Store, and
each project that is safe to update. It shows one plan and asks one question.
Nothing changes before your Yes. Only a person in a terminal can approve it.

The first time, from a version before 2.2.2, use this command:
  ${remoteUpdateCommand}

It lists each project that needs you, with one reason and one next step. It
never commits, and it never changes your own text or your Skill files. It can
repair Codex command rules only if the plan shows the repair and you approve
it. It changes no other agent settings.

You can run it again at any time. It does only what is left.

Without a terminal, or when an agent starts it, it shows the plan only.

Usage:
  make-docs update [--target <dir>] [--dry-run] [--json] [--yes] [--help]

Options:
  --target <dir>                   Also look at this folder. Default: the current folder.
  --dry-run                        Show the whole plan and every next step. Change nothing.
  --json                           Print the plan as one JSON object. Change nothing and ask nothing.
  --yes                            Accepted for older scripts. It does not approve the update.
  --help, -h                       Show help for this command.

Exit codes:
  0  Done, no work is left, or --dry-run. Some projects can still need you.
  1  A step failed, the Store cannot change now, or you answered No.
  2  Work is left, and a person must approve it in a terminal.

\`make-docs\` with no command looks for a newer version at most once in 24 hours.
To turn that off, set MAKE_DOCS_UPDATE_CHECK=off.

To change a project's install, use \`make-docs setup\` or \`make-docs setup reconfigure\`.
`);
      return;
    case "uninstall":
      output.write(`make-docs uninstall

Remove the make-docs tool from this computer. This is a machine-level change.
It never changes project files. It asks before it removes anything. With no
terminal, it stops and removes nothing unless you add --yes.
With npx, pnpm dlx, or bunx, nothing is installed, and it says so. When it
cannot tell how make-docs was installed, it prints the exact command and
removes nothing.

It keeps the Make Docs Store unless you add --remove-store. The Store is in
MAKE_DOCS_HOME when that is set, else in ~/.make-docs/. --remove-store deletes
the Store only after the tool is removed, or when nothing is installed (npx and
other runners). It keeps the Store when the tool removal fails or when it
cannot tell how make-docs was installed. It always keeps the Store clean
backups in <store>/backup/ and tells you how to delete them.

Usage:
  make-docs uninstall [--yes] [--remove-store] [--help]

Options:
  --yes                            Remove without a question.
  --remove-store                   Also delete the Make Docs Store records. Backups in <store>/backup/ stay.
  --help, -h                       Show help for this command.

To remove make-docs from a project, use \`make-docs setup remove\`.
`);
      return;
    default:
      output.write(renderTopLevelHelp());
  }
}
