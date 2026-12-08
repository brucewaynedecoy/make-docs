import {
  HARNESS_HOOK_METHOD,
  type HarnessAdapter,
  type HarnessConnectionMethod,
  type HarnessHookMethodDefinition,
  type HarnessMethodSelection,
  type HarnessMethodDefinition,
  type HarnessScope,
} from "./contract";
import { createHarnessAdapter } from "./native";

function method(
  id: HarnessConnectionMethod,
  nativeFormat: HarnessMethodDefinition["nativeFormat"],
  nativeFile: (scope: HarnessScope) => string,
  options: {
    ownedEntry: string;
    requiresCommandRules?: boolean;
    availability?: HarnessMethodDefinition["availability"];
    blocker?: string | null;
    nextAction?: string;
  },
): HarnessMethodDefinition {
  return Object.freeze({
    id,
    scopes: Object.freeze(["machine", "project"] as const),
    nativeFormat,
    requiresExecutable: true,
    requiresCommandRules: options.requiresCommandRules ?? false,
    nativeFile,
    ownedEntries: Object.freeze([options.ownedEntry]),
    allowedStoreOperations: options.requiresCommandRules
      ? "bounded-command-rule-registry"
      : "active-operation-registry",
    implementationState: "implemented",
    availability: options.availability ?? "available",
    blocker: options.blocker ?? null,
    nextAction: options.nextAction ?? "Review this method, then apply the grouped setup plan",
  });
}

/** The time limit of each hook entry, in seconds. The agent tool stops a hook that runs longer. */
export const HARNESS_HOOK_TIMEOUT_SECONDS = 30;

/**
 * W35 R0 P6 (PRD 28 R-HARNESS-23): the hook method of one adapter. Each fact comes from the real run of the agent
 * tool that `provenWith` names. Both proven tools read the same entry shape and the same two native events.
 */
function checkpointHookMethod(
  nativeFormat: HarnessHookMethodDefinition["nativeFormat"],
  nativeFile: string | ((scope: HarnessScope) => string),
  options: Pick<HarnessHookMethodDefinition, "supportStatus" | "provenWith" | "afterSetup"> & Partial<Pick<HarnessHookMethodDefinition, "events" | "ownsFile" | "unproven" | "outputNote">>,
): HarnessHookMethodDefinition {
  return Object.freeze({
    id: HARNESS_HOOK_METHOD,
    scopes: Object.freeze(["machine", "project"] as const),
    nativeFormat,
    requiresExecutable: true,
    requiresCommandRules: false,
    nativeFile: typeof nativeFile === "string" ? () => nativeFile : nativeFile,
    ownedEntries: Object.freeze(["hooks.make-docs-checkpoint"]),
    timeoutSeconds: HARNESS_HOOK_TIMEOUT_SECONDS,
    ...options,
    events: options.events ?? Object.freeze([
      Object.freeze({ event: "session-start" as const, nativeEvent: "SessionStart", matcher: "startup|resume", when: "when a session starts or resumes" }),
      Object.freeze({ event: "turn-end" as const, nativeEvent: "Stop", when: "when a turn ends" }),
    ]),
    implementationState: "implemented",
    availability: "available",
    blocker: null,
    nextAction: "Review this hook method, then apply the grouped setup plan",
  });
}

export const CODEX_HARNESS_ADAPTER = createHarnessAdapter({
  id: "make-docs.codex",
  version: 1,
  harnessId: "codex",
  displayName: "Codex",
  executableNames: Object.freeze(["codex"]),
  projectRouterFiles: Object.freeze(["AGENTS.md"]),
  skillRoots: Object.freeze([".agents/skills", ".codex/skills"]),
  methods: Object.freeze([
    method("mcp", "codex-mcp-toml", () => ".codex/config.toml", {
      ownedEntry: "mcp_servers.make_docs",
    }),
    method(
      "command-rules",
      "codex-command-rules",
      () => ".codex/rules/make-docs.rules",
      { ownedEntry: "make-docs.command-rules", requiresCommandRules: true },
    ),
  ]),
  hookMethods: Object.freeze([
    checkpointHookMethod("codex-hooks-json", ".codex/hooks.json", {
      supportStatus: "stable",
      provenWith: "codex-cli 0.172.0 on macOS",
      afterSetup: "Codex runs a new or changed hook only after you review and trust it. Open `/hooks` in Codex and trust the Make Docs hooks.",
    }),
  ]),
});

export const CLAUDE_CODE_HARNESS_ADAPTER = createHarnessAdapter({
  id: "make-docs.claude-code",
  version: 1,
  harnessId: "claude-code",
  displayName: "Claude Code",
  executableNames: Object.freeze(["claude"]),
  projectRouterFiles: Object.freeze(["CLAUDE.md"]),
  skillRoots: Object.freeze([".claude/skills"]),
  methods: Object.freeze([
    method(
      "mcp",
      "claude-mcp-json",
      scope => (scope === "machine" ? ".claude.json" : ".mcp.json"),
      { ownedEntry: "mcpServers.make-docs" },
    ),
    method(
      "permission-rules",
      "claude-permission-json",
      () => ".claude/settings.json",
      {
        ownedEntry: "permissions.allow.make-docs",
        requiresCommandRules: true,
        availability: "blocked",
        blocker:
          "Claude Code does not select or preserve the exact receipt-bound Make Docs command for permission-rule matching.",
        nextAction:
          "Use Claude Code MCP setup while Make Docs evaluates a shorter safe command carrier",
      },
    ),
  ]),
  hookMethods: Object.freeze([
    checkpointHookMethod("claude-hooks-json", ".claude/settings.json", {
      supportStatus: "stable",
      provenWith: "Claude Code 2.1.332 on macOS",
      afterSetup: null,
    }),
  ]),
});

/**
 * The app may consume this CLI entry. Its own installed entries remain user-owned.
 *
 * W35 R0 P7: the hook method of this adapter. The real run of 2026-11-30 (GitHub Copilot CLI 1.0.117 on macOS)
 * proved the file form, the two events, and the input of each event, with a hook file of a project. A second real
 * run of the same day proved the place of the machine file, `.copilot/hooks/`, also in a folder that is not
 * trusted. Both runs showed that the output of the hook at a session start does not reach the model.
 */
/** The file name of the hook file that Make Docs owns alone. */
export const GITHUB_COPILOT_HOOK_FILE = "make-docs-checkpoint.json";

export const GITHUB_COPILOT_HARNESS_ADAPTER = createHarnessAdapter({
  id: "make-docs.github-copilot",
  version: 1,
  harnessId: "github-copilot",
  displayName: "GitHub Copilot CLI",
  executableNames: Object.freeze(["copilot"]),
  projectRouterFiles: Object.freeze(["AGENTS.md"]),
  skillRoots: Object.freeze([".agents/skills"]),
  methods: Object.freeze([
    method("mcp", "copilot-mcp-json", () => ".copilot/mcp-config.json", {
      ownedEntry: "mcpServers.make-docs",
    }),
  ]),
  hookMethods: Object.freeze([
    checkpointHookMethod(
      "copilot-hooks-file-json",
      scope => (scope === "machine" ? `.copilot/hooks/${GITHUB_COPILOT_HOOK_FILE}` : `.github/hooks/${GITHUB_COPILOT_HOOK_FILE}`),
      {
        supportStatus: "preview",
        provenWith: "GitHub Copilot CLI 1.0.117 on macOS",
        afterSetup: null,
        ownsFile: true,
        events: Object.freeze([
          Object.freeze({ event: "session-start" as const, nativeEvent: "sessionStart", when: "when a session starts" }),
          Object.freeze({ event: "turn-end" as const, nativeEvent: "agentStop", when: "when a turn ends" }),
          Object.freeze({ event: "post-tool-use" as const, nativeEvent: "postToolUse", when: "after a file-changing or shell tool call" }),
        ]),
        unproven: "Real runs on macOS proved the project and machine hook file places, and a probe proved that postToolUse additionalContext reaches the model. One real session on macOS ran the built hook: the reminder reached the model after a shell tool call, and the importing hooks used the Store. No run proved these parts yet: an interactive session, an exit code other than 0, the time limit, what the tool does with output at the end of a turn, whether a background process survives, Windows, a custom home folder of the tool, and a file-editing tool call.",
        outputNote: "The session-start and turn-end hooks import work files and print nothing. After a covered tool call, a lease-free check gives the model one reminder when work files wait for sync. It uses direct CLI authority without a separate project harness Store grant and has a two-second internal deadline. A real probe proved that postToolUse additionalContext reaches the model.",
      },
    ),
  ]),
});

export const FIRST_PARTY_HARNESS_ADAPTERS: readonly HarnessAdapter[] = Object.freeze([
  CODEX_HARNESS_ADAPTER,
  CLAUDE_CODE_HARNESS_ADAPTER,
  GITHUB_COPILOT_HARNESS_ADAPTER,
]);

export const PI_HARNESS_SUPPORT = Object.freeze({
  harnessId: "pi" as const,
  state: "unsupported" as const,
  publicSupportClaim: false as const,
  reason:
    "Make Docs does not ship a first-party Pi adapter.",
});

export function getFirstPartyHarnessAdapter(harnessId: string): HarnessAdapter | undefined {
  return FIRST_PARTY_HARNESS_ADAPTERS.find(adapter => adapter.harnessId === harnessId);
}

export function requireFirstPartyHarnessAdapter(harnessId: string): HarnessAdapter {
  const adapter = getFirstPartyHarnessAdapter(harnessId);
  if (!adapter) throw new Error(`No admitted first-party harness adapter exists for ${harnessId}.`);
  return adapter;
}

export function validateHarnessMethodSelection(input: {
  harnessId: string;
  method: HarnessMethodSelection;
  scope?: HarnessScope;
}): HarnessMethodDefinition | null {
  const adapter = requireFirstPartyHarnessAdapter(input.harnessId);
  if (input.method === "none") return null;
  const method = adapter.methods.find(candidate => candidate.id === input.method);
  if (!method || (input.scope && !method.scopes.includes(input.scope))) {
    const scope = input.scope ? ` for ${input.scope} scope` : "";
    throw new Error(`${adapter.displayName} does not admit ${input.method}${scope}.`);
  }
  return method;
}
