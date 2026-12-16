import type { CliOperationLaunch } from "../../operations/context";
import { HARNESS_CALLER_IDENTITY_ENV } from "../../harness-access/contract";

/**
 * Values that agent tools set for each command that an agent starts. A terminal alone cannot
 * prove that a person types the answer, so a known agent never gets the question (W38 R0 P2;
 * PRD 39 R-UPDATE-12). An agent tool that sets no value is not found here.
 */
const AGENT_VALUES = ["CLAUDECODE", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "CODEX_THREAD_ID", "CODEX_CI", "CURSOR_AGENT", "GEMINI_CLI", "COPILOT_CLI", "OPENCODE", "AI_AGENT"] as const;

export function isAgentContext(env: NodeJS.ProcessEnv = process.env, launch?: CliOperationLaunch): boolean {
  if (launch?.route === "native-rule" || env[HARNESS_CALLER_IDENTITY_ENV]) return true;
  return AGENT_VALUES.some((name) => {
    const value = env[name]?.trim();
    return value !== undefined && value !== "" && value !== "0" && value.toLowerCase() !== "false";
  });
}
