import { readOlderStoreInstall } from "../store/installation-state";
import path from "node:path";
import { Buffer } from "node:buffer";
import {
  createExecutionContext,
  resolveCliOperationLaunch,
  type CliOperationLaunch,
} from "../operations/context";
import { invokeOperation } from "../operations/registry";
import {
  isProjectResourceReadOutput,
  type ResourceListOperationOutput,
  type ResourceProjectReadOperationOutput,
  type ResourceReadOperationOutput,
} from "../operations/resource";
import { OperationError } from "../operations/types";
import { withCliRenamedTo } from "../operations/migration-aliases";
import type { ProjectSurfaceEnsureOutput } from "../operations/project/ops";
import type { DoctorCheckResult, DoctorFixResult } from "../operations/project/doctor";
import {
  markdownStyleExitCode,
  renderMarkdownStyleRepair,
  renderMarkdownStyleValidate,
  type MarkdownStyleRepairResult,
  type MarkdownStyleValidateResult,
} from "../operations/project/markdown-style";
import { renderProjectRelations, type ProjectRelationsResult } from "../operations/project/relations";
import type { WorkCheckpointResult } from "../operations/work/work-queue/checkpoint";
import type { ProjectListResult } from "../store/project-register";
import { readFileSync } from "node:fs";
import { listOperations, operationCliPath, type OperationDescriptor } from "../operations/registry";
import { renderCommandLines, renderCommandListFooter } from "./cli";

type ResourceOrigin = "effective" | "local" | "installed";
type ResourceFormat = "table" | "json" | "raw";

interface RootOperationOptions {
  targetRoot?: string;
  type?: "contract" | "prompt" | "reference" | "template";
  prefix?: string;
  origin?: ResourceOrigin;
  format?: ResourceFormat;
  allowWrite: boolean;
  dryRun: boolean;
  approvals: string[];
  positionals: string[];
  present: Set<string>;
}

function parseOptions(argv: string[]): RootOperationOptions {
  const options: RootOperationOptions = {
    allowWrite: false,
    dryRun: false,
    approvals: [],
    positionals: [],
    present: new Set(),
  };
  const args = [...argv];
  while (args.length > 0) {
    const arg = args.shift()!;
    if (arg === "--target" || arg === "--target-root") {
      markPresent(options, "target", arg);
      const value = args.shift();
      if (!value) throw new OperationError(`\`${arg}\` requires a path.`);
      options.targetRoot = path.resolve(value);
    } else if (arg === "--type") {
      markPresent(options, "type", arg);
      const value = args.shift();
      if (!value || !["contract", "prompt", "reference", "template"].includes(value)) {
        throw new OperationError(
          "`--type` requires contract, prompt, reference, or template.",
        );
      }
      options.type = value as RootOperationOptions["type"];
    } else if (arg === "--prefix") {
      markPresent(options, "prefix", arg);
      const value = args.shift();
      if (!value) throw new OperationError("`--prefix` requires a path.");
      options.prefix = value;
    } else if (arg === "--origin") {
      markPresent(options, "origin", arg);
      const value = args.shift();
      if (!value || !["effective", "local", "installed"].includes(value)) {
        throw new OperationError("`--origin` requires effective, local, or installed.");
      }
      options.origin = value as ResourceOrigin;
    } else if (arg === "--format") {
      markPresent(options, "format", arg);
      const value = args.shift();
      if (!value || !["table", "json", "raw"].includes(value)) {
        throw new OperationError("`--format` requires table, json, or raw.");
      }
      options.format = value as ResourceFormat;
    } else if (arg === "--allow-write") {
      markPresent(options, "allow-write", arg);
      options.allowWrite = true;
    } else if (arg === "--dry-run") {
      markPresent(options, "dry-run", arg);
      options.dryRun = true;
    } else if (arg === "--approve") {
      const value = args.shift();
      if (!value) throw new OperationError("`--approve` requires an approval name.");
      options.approvals.push(value);
      options.present.add("approve");
    } else if (arg.startsWith("--")) {
      throw new OperationError(`Unknown option: ${arg}`);
    } else {
      options.positionals.push(arg);
    }
  }
  return options;
}

function markPresent(options: RootOperationOptions, name: string, flag: string): void {
  if (options.present.has(name)) {
    throw new OperationError(`Option \`${flag}\` can be given only once.`);
  }
  options.present.add(name);
}

function printJson(value: unknown): void {
  // An old CLI path adds `renamedTo` to its JSON result (PRD 39 R-MIG-1).
  process.stdout.write(`${JSON.stringify(withCliRenamedTo(value), null, 2)}\n`);
}

function printResourceTable(value: ResourceListOperationOutput): void {
  const rows = ["TYPE\tURI\tORIGIN\tSTATE"];
  for (const entry of value.resources) {
    if (entry.result.ok) {
      rows.push(
        [
          entry.result.value.identity.type,
          entry.uri,
          entry.result.value.origin,
          entry.result.value.state,
        ].join("\t"),
      );
    } else {
      rows.push(["-", entry.uri, "-", entry.result.error.code].join("\t"));
    }
  }
  process.stdout.write(`${rows.join("\n")}\n`);
}

function assertOptions(
  verb: "list" | "read" | "ensure",
  options: RootOperationOptions,
): void {
  const allowed = new Set(
    verb === "list"
      ? ["target", "type", "prefix", "origin", "format"]
      : verb === "read"
        ? ["target", "origin", "format"]
        : ["target", "allow-write", "dry-run", "approve"],
  );
  for (const name of options.present) {
    if (!allowed.has(name)) {
      throw new OperationError(`Option \`--${name}\` is not valid for resource ${verb}.`);
    }
  }
  if (verb === "list" && options.format && !["table", "json"].includes(options.format)) {
    throw new OperationError("Resource list format must be table or json.");
  }
  if (verb === "read" && options.format && !["raw", "json"].includes(options.format)) {
    throw new OperationError("Resource read format must be raw or json.");
  }
}

export async function runResourceCommand(
  argv: string[],
  launch: CliOperationLaunch = resolveCliOperationLaunch(),
): Promise<void> {
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    process.stdout.write(renderResourceHelp());
    return;
  }
  const verb = argv[0];
  if (verb !== "list" && verb !== "read" && verb !== "ensure") {
    throw new OperationError(`Unknown make-docs resource command: \`${verb}\`.`);
  }
  const options = parseOptions(argv.slice(1));
  assertOptions(verb, options);
  const uri = options.positionals[0];
  if (verb === "list" && options.positionals.length !== 0) {
    throw new OperationError("`make-docs resource list` accepts no positional arguments.");
  }
  if (verb !== "list" && (options.positionals.length !== 1 || !uri)) {
    throw new OperationError(`\`make-docs resource ${verb}\` requires exactly one resource URI.`);
  }
  const operationId = `resource.${verb}`;
  const invocation = await invokeOperation(
    operationId,
    {
      ...(uri ? { uri } : {}),
      ...(options.targetRoot ? { targetRoot: options.targetRoot } : {}),
      ...(verb === "list" && options.type ? { type: options.type } : {}),
      ...(verb === "list" && options.prefix ? { prefix: options.prefix } : {}),
      ...(verb !== "ensure" && options.origin ? { origin: options.origin } : {}),
    },
    createExecutionContext({
      surface: "cli",
      route: launch.route,
      callerIdentityRaw: launch.callerIdentityRaw,
      callerReference: launch.callerReference,
      cwd: options.targetRoot,
      writesAllowed: options.allowWrite,
      dryRun: options.dryRun,
      approvals: options.approvals,
    }),
  );
  if (verb === "list") {
    if ((options.format ?? "table") === "json") {
      printJson(invocation.value);
    } else {
      printResourceTable(invocation.value as unknown as ResourceListOperationOutput);
    }
    return;
  }
  if (verb === "read") {
    if ((options.format ?? "raw") === "json") {
      printJson(invocation.value);
    } else {
      const value = invocation.value as unknown as ResourceReadOperationOutput | ResourceProjectReadOperationOutput;
      process.stdout.write(Buffer.from(isProjectResourceReadOutput(value) ? value.content.data : value.resource.content.data, "base64"));
    }
    return;
  }
  printJson(invocation.value);
}

/** Registry operations of one root, in the given path order, else registry order. */
function rootOperations(root: string, order?: readonly string[]): OperationDescriptor[] {
  const operations = listOperations().filter((operation) => operation.cli.root === root);
  if (!order) return operations;
  return [...operations].sort((left, right) => order.indexOf(operationCliPath(left.id)) - order.indexOf(operationCliPath(right.id)));
}

/** `make-docs resource --help`: one plain-words line per command (W33 R0 P5). */
export function renderResourceHelp(): string {
  const operations = rootOperations("resource");
  return [
    "make-docs resource",
    "",
    "List, read, or copy Make Docs system resources: contracts, prompts,",
    "references, and templates.",
    "",
    "Usage: make-docs resource <command> [options]",
    "",
    "Commands:",
    ...renderCommandLines(operations),
    ...renderCommandListFooter(operations),
  ].join("\n");
}

/** `make-docs project --help`: one plain-words line per command (W33 R0 P5). */
export function renderProjectHelp(): string {
  const operations = rootOperations("project", PROJECT_COMMANDS);
  return [
    "make-docs project",
    "",
    "See and repair this project: its state, checkouts, Personas, layout,",
    "support folders, paths and links, Markdown style, document relations,",
    "and docs. Run the project checkpoint, which does all that is due for",
    "the project's work.",
    "",
    "Usage: make-docs project <command> [options]",
    "",
    "Commands:",
    ...renderCommandLines(operations),
    "",
    "Install state is kept in the Make Docs Store.",
    ...renderCommandListFooter(operations),
  ].join("\n");
}

/** Every `make-docs project` command, for the unknown-command guidance. */
export const PROJECT_COMMANDS = [
  "checkpoint",
  "list",
  "state status",
  "state recover",
  "move preview",
  "move apply",
  "release preview",
  "release apply",
  "checkout preview",
  "checkout apply",
  "persona list",
  "layout preview",
  "layout prepare",
  "layout apply",
  "layout verify",
  "surface ensure",
  "paths validate",
  "paths repair",
  "markdown validate",
  "markdown repair",
  "relations list",
  "doctor check",
  "doctor fix",
] as const;

export async function runProjectCommand(
  argv: string[],
  launch: CliOperationLaunch = resolveCliOperationLaunch(),
): Promise<void> {
  if(argv[0] === "release") {await runProjectCheckoutReleaseCommand(argv.slice(1),launch);return;}
  if (argv[0] === "move") {
    await runProjectCheckoutMoveCommand(argv.slice(1), launch);
    return;
  }
  if (argv[0] === "checkout") {
    await runProjectCheckoutRegisterCommand(argv.slice(1), launch);
    return;
  }
  if (argv[0] === "layout" || argv[0] === "persona") {
    await runProjectLayoutCommand(argv, launch);
    return;
  }
  if (argv[0] === "state") {
    await runProjectStateCommand(argv.slice(1), launch);
    return;
  }
  if (argv[0] === "doctor") {
    await runProjectDoctorCommand(argv.slice(1), launch);
    return;
  }
  if (argv[0] === "list") {
    await runProjectListCommand(argv.slice(1), launch);
    return;
  }
  if (argv[0] === "checkpoint") {
    await runProjectCheckpointCommand(argv.slice(1), launch);
    return;
  }
  if (argv[0] === "markdown" || argv[0] === "relations") {
    await runProjectSkillCheckCommand(argv, launch);
    return;
  }
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    process.stdout.write(renderProjectHelp());
    return;
  }
  const [noun, verb, surface, ...rest] = argv;
  if (noun !== "surface") {
    throw new OperationError(
      `Unknown make-docs project command: \`${argv.filter((arg) => !arg.startsWith("-")).slice(0, 3).join(" ")}\`. Valid project commands:\n${PROJECT_COMMANDS.map((command) => `  make-docs project ${command}`).join("\n")}`,
    );
  }
  if (verb !== "ensure" || !surface || !["archive", "artifacts", "assets"].includes(surface)) {
    throw new OperationError(
      "Use `make-docs project surface ensure <archive|artifacts|assets>`.",
    );
  }
  let targetRoot: string | undefined;
  let json = false;
  let dryRun = false;
  const seen = new Set<string>();
  while (rest.length) {
    const flag = rest.shift()!;
    if (seen.has(flag)) throw new OperationError(`Option ${flag} can be given only once.`);
    seen.add(flag);
    if (flag === '--json') json = true;
    else if (flag === '--dry-run') dryRun = true;
    else if (flag === '--target-root') {const value = rest.shift(); if (!value || value.startsWith('--')) throw new OperationError('--target-root requires a path.'); targetRoot = path.resolve(value);}
    else throw new OperationError(`Unexpected surface option: ${flag}.`);
  }
  const invocation = await invokeOperation(
    "project.surface.ensure",
    { surface, ...(targetRoot ? {targetRoot} : {}) },
    createExecutionContext({
      surface: "cli",
      route: launch.route,
      callerIdentityRaw: launch.callerIdentityRaw,
      callerReference: launch.callerReference,
      cwd: targetRoot,
      writesAllowed: true,
      dryRun,
    }),
  );
  const value = invocation.value as unknown as ProjectSurfaceEnsureOutput;
  if (json) {printJson(value); return;}
  const planLines = value.plan.actions.map((action) =>
    `- ${action.disposition ?? action.type}: ${action.relativePath}`,
  );
  const state = value.dryRun
    ? "planned only"
    : value.receipt
      ? "applied"
      : "unchanged";
  const receipt = value.receipt?.receiptId ?? (value.dryRun ? "none (dry run)" : "none (no write)");
  process.stdout.write(
    [
      `Target: ${value.targetRoot}`,
      `Project surface: ${value.surface}`,
      `Ensured root: ${value.ensuredPath}`,
      `Content destination: ${value.contentDestination} (${value.contentDestinationExists ? 'exists' : 'not created; create it when content needs it'})`,
      `State: ${state}`,
      "Plan dispositions:",
      ...planLines,
      `Receipt: ${receipt}`,
      "Next: Run `make-docs setup --yes --dry-run` to confirm that managed project files remain current.",
      "",
    ].join("\n"),
  );
}

/**
 * W35 R0 P1: `make-docs project checkpoint` (PRD 39 R-CHECKPOINT-CMD). Plain
 * words first; `--json` prints the full result. A trigger run (`--event`) with
 * nothing due prints nothing in plain words. The exit code is 0 for every
 * result: only a refused input, such as an unknown event name, is an error.
 */
async function runProjectCheckpointCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  // `make-docs project checkpoint --help` is answered by the leaf help (W33 R0 P5).
  let json = false;
  let targetRoot: string | undefined;
  let event: string | undefined;
  const seen = new Set<string>();
  const args = [...argv];
  while (args.length) {
    const flag = args.shift()!;
    if (seen.has(flag)) throw new OperationError(`Option ${flag} can be given only once.`);
    seen.add(flag);
    const value = (what: string) => {
      const next = args.shift();
      if (next === undefined || next.startsWith("--")) throw new OperationError(`${flag} requires ${what}.`);
      return next;
    };
    if (flag === "--json") json = true;
    else if (flag === "--target-root") targetRoot = path.resolve(value("a path"));
    else if (flag === "--event") event = value("an event name");
    else throw new OperationError(`Unexpected project checkpoint option: ${flag}.`);
  }
  const invocation = await invokeOperation(
    "project.checkpoint.run",
    // The registry refuses an unknown event name with the list, in the same words as the MCP tool.
    { ...(targetRoot ? { targetRoot } : {}), ...(event === undefined ? {} : { event }) },
    createExecutionContext({
      surface: "cli",
      route: launch.route,
      callerIdentityRaw: launch.callerIdentityRaw,
      callerReference: launch.callerReference,
      cwd: targetRoot,
      writesAllowed: true,
    }),
  );
  const value = invocation.value as unknown as WorkCheckpointResult;
  if (json) { printJson(value); return; }
  if (!value.quiet) process.stdout.write(`${value.summary}\n`);
}

async function runProjectListCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  // `make-docs project list --help` is answered by the leaf help (W33 R0 P5).
  let json = false;
  let targetRoot: string | undefined;
  const seen = new Set<string>();
  const args = [...argv];
  while (args.length) {
    const flag = args.shift()!;
    if (seen.has(flag)) throw new OperationError(`Option ${flag} can be given only once.`);
    seen.add(flag);
    if (flag === "--json") json = true;
    else if (flag === "--target-root") {
      const value = args.shift();
      if (!value || value.startsWith("--")) throw new OperationError("--target-root requires a path.");
      targetRoot = path.resolve(value);
    } else throw new OperationError(`Unexpected project list option: ${flag}.`);
  }
  const invocation = await invokeOperation(
    "project.register.list",
    { ...(targetRoot ? { targetRoot } : {}) },
    createExecutionContext({
      surface: "cli",
      route: launch.route,
      callerIdentityRaw: launch.callerIdentityRaw,
      callerReference: launch.callerReference,
      cwd: targetRoot,
      writesAllowed: false,
    }),
  );
  const value = invocation.value as unknown as ProjectListResult;
  if (json) { printJson(value); return; }
  process.stdout.write(renderProjectList(value));
}

/** Plain words for `make-docs project list`: each project by name first (PRD 39 R-STORE-CMD-2). */
export function renderProjectList(value: ProjectListResult): string {
  const lines = [value.summary];
  for (const project of value.projects) {
    lines.push("");
    lines.push(project.name ?? "(no project name)");
    lines.push(`  Project ID: ${project.projectId}`);
    lines.push(project.lastSeenAt
      ? `  Last seen: ${project.lastSeenAt}`
      : "  Last seen: not recorded yet. The next Make Docs write for this project records it.");
    if (!project.checkouts.length) lines.push("  Checkouts: none bound.");
    else {
      lines.push(project.checkouts.length === 1 ? "  Checkout:" : "  Checkouts:");
      for (const checkout of project.checkouts) {
        lines.push(`    ${checkout.folder === "released" ? `Released checkout ${checkout.checkoutId}` : checkout.rootPath}`);
        if (checkout.folder !== "present") lines.push(`      ${checkout.folderNote}`);
      }
    }
  }
  lines.push("");
  return lines.join("\n");
}

async function runProjectCheckoutRegisterCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  const [verb, ...args] = argv;
  if (!verb || verb === "--help" || verb === "-h") {
    process.stdout.write("Usage: make-docs project checkout preview [--target-root <path>] [--json]\n       make-docs project checkout apply --review <digest> [--target-root <path>] [--json]\nThis makes a new checkout ID. It leaves other checkout IDs and pending work in place.\n");
    return;
  }
  if (verb !== "preview" && verb !== "apply") throw new OperationError(`Unknown project checkout action: ${verb}.`);
  let targetRoot: string | undefined, reviewDigest: string | undefined, json = false;
  const seen = new Set<string>();
  while (args.length) {
    const flag = args.shift()!;
    if (seen.has(flag)) throw new OperationError(`Option ${flag} can be given only once.`);
    seen.add(flag);
    if (flag === "--target-root" || flag === "--review") {
      const value = args.shift();
      if (!value || value.startsWith("--")) throw new OperationError(`${flag} requires a value.`);
      if (flag === "--target-root") targetRoot = path.resolve(value);
      else if (verb === "apply") reviewDigest = value;
      else throw new OperationError("--review is valid only with project checkout apply.");
    } else if (flag === "--json") json = true;
    else throw new OperationError(`Unexpected project checkout option: ${flag}.`);
  }
  if (verb === "apply" && !reviewDigest) throw new OperationError("Checkout registration requires --review from one preview.");
  const invocation = await invokeOperation(`project.checkout-register.${verb}`, {
    ...(targetRoot ? {targetRoot} : {}), ...(reviewDigest ? {reviewDigest} : {}),
  }, createExecutionContext({surface: "cli", route: launch.route, callerIdentityRaw: launch.callerIdentityRaw,
    callerReference: launch.callerReference, cwd: targetRoot, writesAllowed: verb === "apply"}));
  const result = invocation.value as Record<string, any>;
  if (json) { printJson(result); return; }
  process.stdout.write([
    `Checkout registration: ${result.status}`,
    `Target: ${result.targetRoot}`,
    ...(result.projectId ? [`Project ID: ${result.projectId}`] : []),
    ...(result.checkoutId ? [`New checkout ID: ${result.checkoutId}`] : []),
    ...(result.effect ? [`Effect: ${result.effect}`] : []),
    ...(result.projectFilesChanged === false ? ['Project files: unchanged'] : []),
    ...(result.separateReviewDigest ? [`Review: ${result.separateReviewDigest}`] : []),
    ...(result.nextAction ? [`Next: ${result.nextAction}`] : []), "",
  ].join("\n"));
}

async function runProjectCheckoutMoveCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  const [verb, ...args] = argv;
  if (!verb || verb === "--help" || verb === "-h") {
    process.stdout.write("Usage: make-docs project move preview [--source-checkout <id>] [--target-root <path>] [--json]\n       make-docs project move apply --source-checkout <id> (--source-root <path> | --source-release <id>) --review <digest> [--target-root <path>] [--json]\nPreview is read only. Apply changes one Store checkout path after exact review.\n");
    return;
  }
  if (verb !== "preview" && verb !== "apply") throw new OperationError(`Unknown project move action: ${verb}.`);
  let targetRoot: string | undefined, sourceCheckoutId: string | undefined, sourceRoot: string | undefined, sourceRelease: string | undefined, reviewDigest: string | undefined;
  let json = false, dryRun = false;
  const seen = new Set<string>();
  while (args.length) {
    const flag = args.shift()!;
    if (seen.has(flag)) throw new OperationError(`Option ${flag} can be given only once.`);
    seen.add(flag);
    const value = () => { const next = args.shift(); if (!next || next.startsWith("--")) throw new OperationError(`${flag} requires a value.`); return next; };
    if (flag === "--target-root") targetRoot = path.resolve(value());
    else if (flag === "--source-checkout") sourceCheckoutId = value();
    else if (flag === "--source-root" && verb === "apply") sourceRoot = path.resolve(value());
    else if (flag === "--source-release" && verb === "apply") sourceRelease = value();
    else if (flag === "--review" && verb === "apply") reviewDigest = value();
    else if (flag === "--json") json = true;
    else if (flag === "--dry-run" && verb === "apply") dryRun = true;
    else throw new OperationError(`Unexpected project move option: ${flag}.`);
  }
  if (verb === "apply" && (!sourceCheckoutId || Boolean(sourceRoot)===Boolean(sourceRelease) || !reviewDigest)) throw new OperationError("Apply requires --source-checkout, --review, and exactly one of --source-root or --source-release from one preview.");
  const invocation = await invokeOperation(`project.checkout-move.${verb}`, {
    ...(targetRoot ? {targetRoot} : {}),
    ...(sourceCheckoutId ? {sourceCheckoutId} : {}),
    ...(sourceRoot ? {sourceRoot} : {}),
    ...(sourceRelease ? {source:{kind:"released",releaseId:sourceRelease}} : {}),
    ...(reviewDigest ? {reviewDigest} : {}),
  }, createExecutionContext({
    surface: "cli", route: launch.route, callerIdentityRaw: launch.callerIdentityRaw,
    callerReference: launch.callerReference, cwd: targetRoot, writesAllowed: verb === "apply", dryRun,
  }));
  const result = invocation.value as Record<string, any>;
  if (json) { printJson(result); return; }
  process.stdout.write([
    `Checkout move: ${result.status}`,
    `Target: ${result.targetRoot}`,
    ...(result.projectId ? [`Project ID: ${result.projectId}`] : []),
    ...(result.checkoutId ? [`Checkout ID: ${result.checkoutId}`] : []),
    ...(result.sourceRoot ? [`Source: ${result.sourceRoot}`] : []),
    ...(result.effect ? [`Effect: ${result.effect}`] : []),
    ...(result.projectFilesChanged === false ? ['Project files: unchanged'] : []),
    ...(result.candidates ?? []).flatMap((candidate: any) => [
      candidate.source?.kind === 'released'
        ? `Released checkout: ${candidate.checkoutId}. Release ID: ${candidate.source.releaseId}.`
        : `Source: ${candidate.sourceRoot} (${candidate.checkoutId})`,
      `Available: ${candidate.available ? "yes" : "no"}`,
      ...(candidate.reviewDigest ? [`Review: ${candidate.reviewDigest}`] : []),
      ...candidate.blockers.map((blocker: string) => `Blocker: ${blocker}`),
    ]),
    ...(result.nextAction ? [`Next: ${result.nextAction}`] : []),
    "",
  ].join("\n"));
}

async function runProjectLayoutCommand(
  argv: string[],
  launch: CliOperationLaunch,
): Promise<void> {
  const [noun, verb, ...args] = argv;
  if (!verb || verb === '--help' || verb === '-h') {
    process.stdout.write((noun === 'persona' ? [
      'Usage: make-docs project persona list [--target-root <path>] [--json]',
      'Read effective project audiences. This command needs no Store and writes no files.',
    ] : [
      'Usage: make-docs project layout preview [--map <source>=<destination>]',
      '       make-docs project layout prepare --review <digest> --mode cli|manual [--map <source>=<destination>]',
      '       make-docs project layout apply <operation-id>',
      '       make-docs project layout verify <operation-id>',
      'All commands accept --target-root <path> and --json. Repeat --map for each reviewed choice.',
      'Preview reads only. Prepare saves required Store state before any file move.',
      'Apply moves a prepared CLI plan. Verify checks a prepared manual plan after you move files.',
      'A pending plan blocks conflicting managed writes. Use project state status or recover to inspect it.',
      'Manual-mode recovery resume checks completion; it does not perform the manual file moves.',
    ]).concat('').join('\n'));
    return;
  }
  if (noun === 'persona' ? verb !== 'list' : !['preview', 'prepare', 'apply', 'verify'].includes(verb)) throw new OperationError(`Unknown project ${noun} command: ${verb}.`);
  let targetRoot: string | undefined, review: string | undefined, mode: string | undefined, operationId: string | undefined;
  let json = false;
  const mappings: string[] = [], seen = new Set<string>();
  while (args.length) {
    const arg = args.shift()!;
    if (arg.startsWith('--') && arg !== '--map') {
      if (seen.has(arg)) throw new OperationError(`Option ${arg} can be given only once.`);
      seen.add(arg);
    }
    const value = () => {const next = args.shift(); if (!next || next.startsWith('--')) throw new OperationError(`${arg} requires a value.`); return next;};
    if (arg === '--json') json = true;
    else if (arg === '--target-root') targetRoot = path.resolve(value());
    else if (arg === '--map' && noun === 'layout' && ['preview', 'prepare'].includes(verb)) mappings.push(value());
    else if (arg === '--review' && noun === 'layout' && verb === 'prepare') review = value();
    else if (arg === '--mode' && noun === 'layout' && verb === 'prepare') mode = value();
    else if (!arg.startsWith('-') && noun === 'layout' && ['apply', 'verify'].includes(verb) && !operationId) operationId = arg;
    else throw new OperationError(`Unexpected argument for project ${noun} ${verb}: ${arg}.`);
  }
  if (verb === 'prepare' && (!review || !['cli', 'manual'].includes(mode ?? ''))) throw new OperationError('Preparation requires --review <digest> and --mode cli|manual.');
  if (['apply', 'verify'].includes(verb) && !operationId) throw new OperationError(`${verb} requires one prepared operation ID.`);
  const invocation = await invokeOperation(`project.${noun}.${verb}`, {
    ...(targetRoot ? {targetRoot} : {}),
    ...(noun === 'layout' && ['preview', 'prepare'].includes(verb) ? {mappings} : {}),
    ...(verb === 'prepare' ? {review, mode} : {}),
    ...(operationId ? {operationId} : {}),
  }, createExecutionContext({
    surface: 'cli',
    route: launch.route,
    callerIdentityRaw: launch.callerIdentityRaw,
    callerReference: launch.callerReference,
    cwd: targetRoot,
    writesAllowed: noun === 'layout' && verb !== 'preview',
  }));
  const result = invocation.value as Record<string, any>;
  if (result.status === 'blocked') process.exitCode = 1;
  if (json) {printJson(result); return;}
  if (noun === 'persona') {
    process.stdout.write([`Project: ${result.targetRoot}`, ...result.personas.map((persona: any) => `${persona.slug}: ${persona.label} (${persona.primitive}) — ${persona.description}`), 'Read only. No Store or project files changed.', ''].join('\n'));
    return;
  }
  process.stdout.write([
    `Layout: ${result.status}`,
    ...(result.targetRoot ? [`Project: ${result.targetRoot}`] : []),
    ...(result.reviewDigest ? [`Review digest: ${result.reviewDigest}`] : []),
    ...(result.operationId ? [`Operation: ${result.operationId}`] : []),
    ...(result.entries ?? []).filter((entry: any) => entry.disposition !== 'preserve').map((entry: any) => `- ${entry.disposition}: ${entry.path}${entry.destination ? ` -> ${entry.destination}` : ''}`),
    ...(result.linkEdits ? [`Link text edits: ${result.linkEdits.length}`] : []),
    ...(result.linkChecks ? [`Unchanged link target checks: ${result.linkChecks.length}`] : []),
    ...(result.linkEdits ?? []).map((edit: any) => `- Link text in ${edit.destination}: ${edit.before} -> ${edit.after}`),
    ...(result.metadataEdits ?? []).map((edit: any) => `- Persona metadata in ${edit.destination ?? edit.source}: ${JSON.stringify(edit.before)} -> ${JSON.stringify(edit.after)}`),
    ...(result.instructions ?? []).map((instruction: any) => `- ${instruction.action}: ${instruction.source ? `${instruction.source} -> ` : ''}${instruction.path}${instruction.after.digest ? ` (SHA-256 ${instruction.after.digest})` : ''}`),
    ...(result.blockers ?? result.conflicts ?? []).map((blocker: string) => `Review: ${blocker}`),
    ...(result.notice ? [result.notice, 'Use --json to obtain the exact saved file bytes for manual writes.'] : []),
    ...(result.nextAction ? [`Next: ${result.nextAction}`] : []), '',
  ].join('\n'));
}

async function runProjectStateCommand(
  argv: string[],
  launch: CliOperationLaunch,
): Promise<void> {
  const [verb, ...args] = argv;
  // `status --help` and `recover --help` are answered by the leaf help (W33 R0 P5).
  if (!verb || verb === "--help" || verb === "-h") {
    process.stdout.write([
      "Usage: make-docs project state status [--target-root <path>] [--json]",
      "       make-docs project state recover <operation-id> --resume|--rollback [--dry-run] [--target-root <path>] [--json]",
      "",
      "Installation state belongs to the global Make Docs Store.",
      "Status reads the Store and reports pending work without changing files.",
      "Recovery requires an operation ID and exactly one recovery mode.",
      "Use --resume to apply the remaining verified steps of a complete saved plan.",
      "Use --rollback to restore verified prior file state. Changed files block recovery.",
      "Add --dry-run to inspect recovery without applying changes.",
      "Use --help or -h on status or recover to read help without reading the Store or changing files.",
      "",
    ].join("\n"));
    return;
  }
  if (verb !== "status" && verb !== "recover") throw new OperationError(`Unknown project state command: ${verb}.`);
  let targetRoot: string | undefined;
  let mode: "resume" | "rollback" | undefined;
  let dryRun = false;
  let json = false;
  let operationId: string | undefined;
  const seen = new Set<string>();
  while (args.length) {
    const arg = args.shift()!;
    if (arg.startsWith("--")) {
      if (seen.has(arg)) throw new OperationError(`Option ${arg} can be given only once.`);
      seen.add(arg);
    }
    if (arg === "--target-root") {
      const value = args.shift();
      if (!value || value.startsWith("--")) throw new OperationError("--target-root requires a path.");
      targetRoot = path.resolve(value);
    } else if (arg === "--json") json = true;
    else if (arg === "--dry-run" && verb === "recover") dryRun = true;
    else if ((arg === "--resume" || arg === "--rollback") && verb === "recover") {
      if (mode) throw new OperationError("Recovery requires exactly one of --resume or --rollback.");
      mode = arg === "--resume" ? "resume" : "rollback";
    } else if (!arg.startsWith("--") && verb === "recover" && !operationId) operationId = arg;
    else throw new OperationError(`Unexpected argument for project state ${verb}: ${arg}.`);
  }
  if (verb === "recover" && (!operationId || !mode)) throw new OperationError("Recovery requires one operation ID and exactly one of --resume or --rollback.");
  const invocation = await invokeOperation(`project.state.${verb}`, {
    ...(targetRoot ? { targetRoot } : {}),
    ...(verb === "recover" ? { operationId, mode } : {}),
  }, createExecutionContext({
    surface: "cli",
    route: launch.route,
    callerIdentityRaw: launch.callerIdentityRaw,
    callerReference: launch.callerReference,
    cwd: targetRoot,
    writesAllowed: verb === "recover",
    dryRun,
  }));
  if (json) { printJson(invocation.value); return; }
  const value = invocation.value as Record<string, unknown>;
  const labels: Record<string, string> = {
    "ready": verb === "recover" ? "Recovery is ready for review." : "Make Docs installation state is ready.",
    // An older Store is not opened in full, so the state of its installs reads as unregistered.
    "unregistered": readOlderStoreInstall(targetRoot ?? process.cwd()) ? "Make Docs is installed here. Its record is in an older Store." : "This checkout has no registered installation.",
    "ownership-unverified": "Installation ownership needs review.",
    "recovery-required": "An unfinished operation needs recovery.",
    "writer-active": "Another Make Docs writer is active.",
    "store-unavailable": "The Make Docs Store is unavailable.",
    "completed": "Recovery completed.",
    "rolled-back": "Recovery restored the prior state.",
    "blocked": value.writerProblem ? "Recovery stopped to protect an existing writer." : "Recovery stopped to preserve changed files.",
  };
  const state = String(value.status ?? value.code ?? "unknown");
  process.stdout.write([
    labels[state] ?? `State: ${state}`,
    ...(value.projectId ? [`Project ID: ${String(value.projectId)}`] : []),
    ...(value.checkoutId ? [`Checkout: ${String(value.checkoutId)}`] : []),
    ...(value.installationVersion ? [`Installed version: ${String(value.installationVersion)}`] : []),
    ...(value.pendingOperation ? [`${(value.pendingOperation as {status?: unknown}).status === "failed" ? "Failed operation" : "Pending operation"}: ${JSON.stringify(value.pendingOperation)}`] : []),
    ...((value.storeSchema as {warning?: unknown} | undefined)?.warning ? [`Store schema: ${String((value.storeSchema as {warning: unknown}).warning)}`] : []),
    ...(["brokenReferencesWarning", "unguardableWarning"] as const).flatMap((key) => { const text = (value.storeIntegrity as Record<string, unknown> | undefined)?.[key]; return text ? [`Store check: ${String(text)}`] : []; }),
    ...(() => { const guard = (value.storeIntegrity as {writeGuard?: {state?: unknown; limit?: unknown}} | undefined)?.writeGuard; return guard?.limit ? [`Store write guard: ${guard.state === "intact" ? "on" : "not installed yet"}. ${String(guard.limit)}`] : []; })(),
    ...(value.operationId ? [`Operation: ${String(value.operationId)}`] : []),
    ...(value.dryRun ? ["Preview only. No files or Store records changed."] : []),
    ...(Array.isArray(value.changes) ? value.changes.map((change: {path: string; to: string}) => `- ${change.path}: ${change.to}`) : []),
    ...(Array.isArray(value.conflicts) ? value.conflicts.map((conflict: unknown) => `Review: ${String(conflict)}`) : []),
    ...(value.projectNameConflict ? [`Project name: ${String((value.projectNameConflict as {reason: unknown}).reason)} The register kept the name it had. ${String((value.projectNameConflict as {nextAction: unknown}).nextAction)}`] : []),
    ...(value.nextAction ? [`Next: ${String(value.nextAction)}`] : state === "blocked" ? ["Next: Review the listed conflicts. Preserve current files."] : value.dryRun && state === "ready" ? ["Next: Review this preview before running the same recovery command without --dry-run."] : []),
    "",
  ].join("\n"));
}

const DOCTOR_HELP = [
  "Usage: make-docs project doctor check [--exclude <path>] [--target-root <path>] [--json]",
  "       make-docs project doctor fix --review <digest> [--exclude <path>] [--check-json <file>] [--dry-run] [--target-root <path>] [--json]",
  "",
  "Check reads project files and changes nothing. It shows each problem and the exact change,",
  "and it gives a review digest.",
  "Fix changes only what that digest names. It keeps a backup and tells you how to undo the fix.",
  "Repeat --exclude for each project folder or file to leave out. Use the same --exclude options for check and fix.",
  "Pass the saved check result (check --json) with --check-json to have fix name each file that changed after the check.",
  "",
].join("\n");

async function runProjectDoctorCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  const [verb, ...args] = argv;
  // `check --help` and `fix --help` are answered by the leaf help (W33 R0 P5).
  if (!verb || verb === "--help" || verb === "-h") {
    process.stdout.write(DOCTOR_HELP);
    return;
  }
  if (verb !== "check" && verb !== "fix") throw new OperationError(`Unknown project doctor command: ${verb}. Use check or fix.`);
  let targetRoot: string | undefined, review: string | undefined, checkJson: string | undefined;
  let json = false, dryRun = false;
  const exclude: string[] = [];
  const seen = new Set<string>();
  while (args.length) {
    const arg = args.shift()!;
    if (arg !== "--exclude") {
      if (seen.has(arg)) throw new OperationError(`Option ${arg} can be given only once.`);
      seen.add(arg);
    }
    const value = () => { const next = args.shift(); if (next === undefined || next.startsWith("--")) throw new OperationError(`${arg} requires a value.`); return next; };
    if (arg === "--json") json = true;
    else if (arg === "--target-root") targetRoot = path.resolve(value());
    else if (arg === "--exclude") exclude.push(value());
    else if (arg === "--review" && verb === "fix") review = value();
    else if (arg === "--check-json" && verb === "fix") checkJson = value();
    else if (arg === "--dry-run" && verb === "fix") dryRun = true;
    else throw new OperationError(`Unexpected argument for project doctor ${verb}: ${arg}.`);
  }
  if (verb === "fix" && !review) throw new OperationError("The fix needs --review <digest> from make-docs project doctor check.");
  let reviewedFiles: Array<{ path: string; sha256: string }> | undefined;
  if (checkJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path.resolve(checkJson), "utf8"));
    } catch (error) {
      throw new OperationError(`--check-json must name a saved check result in JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const files = (parsed as { files?: unknown })?.files;
    if (!Array.isArray(files)) throw new OperationError("--check-json must name a saved check result with a files list.");
    reviewedFiles = files as Array<{ path: string; sha256: string }>;
  }
  const invocation = await invokeOperation(`project.doctor.${verb}`, {
    ...(targetRoot ? { targetRoot } : {}),
    exclude,
    ...(review ? { review } : {}),
    ...(reviewedFiles ? { reviewedFiles } : {}),
  }, createExecutionContext({
    surface: "cli",
    route: launch.route,
    callerIdentityRaw: launch.callerIdentityRaw,
    callerReference: launch.callerReference,
    cwd: targetRoot,
    writesAllowed: verb === "fix",
    dryRun,
  }));
  if (verb === "check") {
    const result = invocation.value as unknown as DoctorCheckResult;
    process.exitCode = result.status === "clean" ? 0 : 1;
    if (json) { printJson(result); return; }
    process.stdout.write(renderDoctorCheck(result));
    return;
  }
  const result = invocation.value as unknown as DoctorFixResult;
  if (json) { printJson(result); return; }
  process.stdout.write(renderDoctorFix(result));
}

const SKIP_REASONS: Record<DoctorCheckResult["skipped"][number]["reason"], string> = {
  "history-record": "history record",
  "managed-router": "managed router; fixed upstream by reseed",
  "symbolic-link": "symbolic link, not followed",
  "hard-link": "hard link, shares its bytes with another path",
  "not-utf8-text": "not UTF-8 text",
  "sync-hold": "on the sync hold list, work.syncHold",
};

export function renderDoctorCheck(result: DoctorCheckResult): string {
  const lines = [`Project doctor: ${result.summary}`, `Project: ${result.targetRoot}`];
  const counts = result.totals.byCheck["task-id-case"];
  lines.push(`Read ${result.totals.filesRead} files. Skipped ${result.totals.filesSkipped}. Excluded ${result.totals.filesExcluded}.`);
  if (result.exclusions.length) lines.push(`Excluded paths: ${result.exclusions.join(", ")}`);
  for (const file of result.skipped) lines.push(`Skipped${file.check ? ` by ${file.check}` : ""}: ${file.path} (${SKIP_REASONS[file.reason]})`);
  for (const text of result.skippedText) lines.push(`Left unchanged: ${text.file}:${text.line}:${text.column} ${text.current} (inside an HTML tag)`);
  if (result.status === "findings" && counts) {
    lines.push("", `task-id-case: ${counts.taskLines} task lines and ${counts.proseReferences} prose references.`);
    lines.push(`phase-status-line: ${result.totals.byCheck["phase-status-line"]?.phaseFiles ?? 0} phase files with no status line whose tasks are all checked.`);
    const open = result.totals.byCheck["phase-open-under-completed-index"];
    lines.push(`phase-open-under-completed-index: ${open?.phaseFiles ?? 0} phase files to set to completed, and ${open?.reportOnly ?? 0} report only.`);
    for (const check of result.checks) lines.push(`${check.id}: ${check.description}${check.fix ? ` Fix: ${check.fix}` : ""}`);
    for (const note of result.notes) lines.push(`Note: ${note}`);
    let file = "";
    const byLine = new Map<string, DoctorCheckResult["findings"]>();
    for (const finding of result.findings) {
      const key = `${finding.file}\u0000${finding.line}`;
      byLine.set(key, [...(byLine.get(key) ?? []), finding]);
    }
    for (const group of byLine.values()) {
      const first = group[0]!;
      if (first.file !== file) { file = first.file; lines.push("", file); }
      const kinds = group.map((finding) => finding.check === "phase-status-line"
        ? `add ${finding.replacement} (status line)`
        : finding.kind === "open-under-completed-index"
          ? `${finding.current} -> ${finding.replacement} (open phase under a completed index)`
          : finding.kind === "open-under-completed-index-report-only"
            ? `${finding.current} (open phase under a completed index, report only: not every task is checked)`
            : `${finding.current} -> ${finding.replacement} (${finding.kind === "task-line" ? "task line" : "prose"})`).join(", ");
      lines.push(`  line ${first.line}: ${kinds}`, `    now:   ${first.lineText}`, `    fixed: ${first.fixedLineText}`);
    }
    lines.push("");
  }
  lines.push(`Review digest: ${result.reviewDigest}`, `Next: ${result.nextAction}`, "");
  return lines.join("\n");
}

export function renderDoctorFix(result: DoctorFixResult): string {
  const lines = [`Project doctor fix: ${result.summary}`, `Project: ${result.targetRoot}`];
  if (result.exclusions.length) lines.push(`Excluded paths: ${result.exclusions.join(", ")}`);
  if (result.operationId) lines.push(`Operation: ${result.operationId}`);
  for (const file of result.changedFiles) lines.push(`${result.status === "fixed" ? "Changed" : "Would change"}: ${file.path} (${file.changes})${file.backup ? ` backup: ${file.backup}` : ""}`);
  lines.push(`Undo: ${result.undo.instructions}`);
  if (result.undo.command) lines.push(`Undo command: ${result.undo.command}`);
  for (const file of result.undo.notTrackedByGit) lines.push(`Not tracked by git, undo from backup: ${file}`);
  lines.push(`Next: ${result.nextAction}`, "");
  return lines.join("\n");
}

/**
 * W34 R0 P1: `project markdown validate|repair` and `project relations list`
 * (PRD 39 R-SKILL-CHECK). Plain words first; `--json` prints the full result.
 * `markdown repair` shows the changes unless `--apply` is given, as
 * `project paths repair` does.
 */
async function runProjectSkillCheckCommand(argv: string[], launch: CliOperationLaunch): Promise<void> {
  if (argv[0] !== "markdown") {
    await runProjectSkillCheck(argv, launch);
    return;
  }
  // The exit codes of `project paths validate|repair`: 0 when no finding is
  // left, 1 when a finding is left, 2 on an error.
  try {
    await runProjectSkillCheck(argv, launch);
  } catch (error) {
    process.stderr.write(`Markdown style error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 2;
  }
}

async function runProjectSkillCheck(argv: string[], launch: CliOperationLaunch): Promise<void> {
  const [noun, verb, ...args] = argv;
  const operationId = noun === "relations" && verb === "list"
    ? "project.relations.list"
    : noun === "markdown" && verb === "validate"
      ? "project.markdown-style.validate"
      : noun === "markdown" && verb === "repair"
        ? "project.markdown-style.repair"
        : null;
  if (operationId === null) {
    throw new OperationError(
      `Unknown make-docs project command: \`${[noun, verb].filter(Boolean).join(" ")}\`. Use \`make-docs project markdown validate\`, \`make-docs project markdown repair\`, or \`make-docs project relations list\`.`,
    );
  }
  const repair = operationId === "project.markdown-style.repair";
  let targetRoot: string | undefined;
  let json = false;
  let apply = false;
  let preview = false;
  const paths: string[] = [];
  const seen = new Set<string>();
  while (args.length) {
    const flag = args.shift()!;
    if (flag !== "--path") {
      if (seen.has(flag)) throw new OperationError(`Option ${flag} can be given only once.`);
      seen.add(flag);
    }
    const value = () => {
      const next = args.shift();
      if (next === undefined || next.startsWith("--")) throw new OperationError(`${flag} requires a path.`);
      return next;
    };
    if (flag === "--json") json = true;
    else if (flag === "--target-root") targetRoot = path.resolve(value());
    else if (flag === "--path") {
      if (operationId === "project.relations.list" && paths.length > 0) throw new OperationError("Option --path can be given only once.");
      paths.push(value());
    } else if (repair && flag === "--apply") apply = true;
    else if (repair && flag === "--dry-run") preview = true;
    else throw new OperationError(`Unexpected argument for make-docs project ${noun} ${verb}: ${flag}.`);
  }
  if (apply && preview) throw new OperationError("--apply and --dry-run cannot be combined.");
  const input = operationId === "project.relations.list"
    ? { ...(targetRoot ? { targetRoot } : {}), ...(paths.length ? { path: paths[0] } : {}) }
    : { ...(targetRoot ? { targetRoot } : {}), ...(paths.length ? { paths } : {}), ...(repair ? { apply } : {}) };
  const invocation = await invokeOperation(
    operationId,
    input,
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
  if (json) {
    printJson(invocation.value);
  } else if (operationId === "project.relations.list") {
    process.stdout.write(renderProjectRelations(invocation.value as unknown as ProjectRelationsResult));
  } else if (operationId === "project.markdown-style.validate") {
    process.stdout.write(renderMarkdownStyleValidate(invocation.value as unknown as MarkdownStyleValidateResult));
  } else {
    process.stdout.write(renderMarkdownStyleRepair(invocation.value as unknown as MarkdownStyleRepairResult));
  }
  if (operationId !== "project.relations.list") {
    process.exitCode = markdownStyleExitCode(invocation.value as unknown as MarkdownStyleValidateResult | MarkdownStyleRepairResult);
  }
}

async function runProjectCheckoutReleaseCommand(argv:string[],launch:CliOperationLaunch):Promise<void> {
  const [verb,...args]=argv;
  if(!verb||verb==='--help'||verb==='-h') {process.stdout.write('Usage: make-docs project release preview [--target-root <path>] [--json]\n       make-docs project release apply --checkout <id> --review <digest> [--target-root <path>] [--dry-run] [--json]\n');return;}
  if(!['preview','apply'].includes(verb)) throw new OperationError('Expected project release preview or apply.');
  const input:Record<string,string>={},seen=new Set<string>();let json=false,dryRun=false;
  while(args.length) {
    const flag=args.shift()!;if(seen.has(flag))throw new OperationError(`Duplicate ${flag}.`);seen.add(flag);
    if(flag==='--json')json=true;else if(flag==='--dry-run'&&verb==='apply')dryRun=true;
    else if(flag==='--target-root'||verb==='apply'&&['--checkout','--review'].includes(flag)) {
      const value=args.shift();if(!value||value.startsWith('--'))throw new OperationError(`${flag} requires a value.`);
      input[flag==='--target-root'?'targetRoot':flag==='--checkout'?'checkoutId':'reviewDigest']=value;
    } else throw new OperationError(`Unexpected project release option: ${flag}.`);
  }
  const invocation=await invokeOperation(`project.checkout-release.${verb}`,input,createExecutionContext({surface:'cli',...launch,cwd:input.targetRoot,writesAllowed:verb==='apply',dryRun}));
  const result=invocation.value as Record<string,any>;
  if(json){printJson(result);return;}
  process.stdout.write([`Path claim release: ${result.release?.status??result.status??(result.dryRun?'dry run':'unknown')}`,...(result.release?.releaseId ? [`Release ID: ${result.release.releaseId}`] : []),...(result.followUp?.status==='ok' ? [`Follow-up: ${result.followUp.preview.status}.`] : []),...(result.followUp?.status==='failed'?[`Follow-up failed: ${result.followUp.error}`]:[]),...(result.projectFilesChanged===false?['Project files: unchanged.']:[]),...(result.current?[`Current checkout: ${result.current.claimState}.`]:[]),result.nextAction??result.preview?.nextAction??'',''].join('\n'));
}
