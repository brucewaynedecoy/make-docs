import { OperationError } from "./types";
import { withCliRenamedTo } from "./migration-aliases";

/**
 * Shared argv-parsing helpers for the CLI operation surfaces: the registry
 * derived command groups (`src/run/cli.ts`) and the legacy pruned
 * cluster dispatcher (`src/operations/cli.ts`). Parsing only — no operation
 * logic lives here.
 */

export interface OperationOptions {
  positionals: string[];
  values: Record<string, string>;
  arrays: Record<string, string[]>;
  booleans: Set<string>;
}

const BOOLEAN_FLAGS = [
  "active",
  "history",
  "json",
  "run",
  "print-only",
  "write",
  "review-required",
  "no-review-required",
  "allow-unattended",
  "non-interactive",
  "symlink-available",
  "no-symlink-available",
  "reviewed-overwrite",
  "backup-snapshot-reviewed",
  "acknowledge",
  "present",
  "migrate",
  "unattended",
  "parallel-children-reviewed",
  "overwrite",
  "adopt-project",
  // `--last` selects the project's most recent run at every `--run-id`
  // acceptor (W18 R12 P3; PRD 39 R-RUNID-1).
  "last",
  // W29 R0 P4 work queue: `work sync` settle choices and dry run, `work report`, and `work next`.
  "dry-run",
  "keep-file",
  "keep-store",
  "restore",
  "accept-deletion",
  "reimport",
  "remove-file",
  "clear-blockers",
  "no-quick-items",
  // W29 R0 P4 second pass: `backlog snapshot --work-store` asks for the store-mode facts.
  "work-store",
  // W30 R0 P5: `backlog snapshot --factory` adds the project's ready factory workflows.
  "factory",
  // W30 R0 P3 factory: `workflow save --ready`, `assignment start --reset-rounds`, and `assignment list --all`.
  "ready",
  "reset-rounds",
  "all",
];

const ARRAY_FLAGS = [
  "reset-subject",
  "affects", "documents",
  "resolve", "supersede",
  "validation-command",
  "changed",
  "requires-capability",
  "prefers-capability",
  "output-surface",
  "resume-hint",
  "evidence-ref",
  "output-ref",
  "source",
  "support-evidence-ref",
  "precondition",
  // W29 R0 P4 work queue: `work report --met-gate` and `work export --path`.
  "met-gate",
  "path",
  // W30 R0 P3 factory: `proof save --manual-step`.
  "manual-step",
  // W30 R0 follow-up: `factory file-backup save --file`.
  "file",
];

/**
 * `valueFlags` names flags that take a value in one command even where the
 * shared list treats them as booleans: `factory status --run <run-id>`
 * (W30 R0 P3, register D-073).
 */
export function parseOperationOptions(argv: string[], valueFlags: readonly string[] = [], arrayFlags: readonly string[] = []): OperationOptions {
  const positionals: string[] = [];
  const values: Record<string, string> = {};
  const arrays: Record<string, string[]> = {};
  const booleans = new Set<string>();

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (BOOLEAN_FLAGS.includes(key) && !valueFlags.includes(key)) {
      booleans.add(key);
      continue;
    }
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      throw new OperationError(`\`${arg}\` requires a value.`);
    }
    index += 1;
    if (ARRAY_FLAGS.includes(key) || arrayFlags.includes(key)) {
      arrays[key] = [...(arrays[key] ?? []), next];
    } else {
      values[key] = next;
    }
  }

  return { positionals, values, arrays, booleans };
}

export function printJson(value: unknown): void {
  // An old CLI path adds `renamedTo` to its JSON result (PRD 39 R-MIG-1).
  process.stdout.write(`${JSON.stringify(withCliRenamedTo(value), null, 2)}\n`);
}

export function requiredPositionals(options: OperationOptions, operation: string): string[] {
  if (options.positionals.length === 0) {
    throw new OperationError(`\`${operation}\` requires a target argument.`);
  }
  return options.positionals;
}

export function requiredValue(options: OperationOptions, key: string, operation: string): string {
  const value = options.values[key];
  if (!value) {
    throw new OperationError(`\`${operation}\` requires --${key}.`);
  }
  return value;
}

export function booleanOption(options: OperationOptions, key: string): boolean | undefined {
  if (options.booleans.has(key)) {
    return true;
  }
  if (options.booleans.has(`no-${key}`)) {
    return false;
  }
  return undefined;
}
