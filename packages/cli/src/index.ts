import { AGENT_HOOK_RUN_ENV, beginAgentHookRun } from "./store/agent-hook-runs";
import { beginGitHookRun } from "./store/git-hook-runs";

// W35 R0 P5: a git hook starts the checkpoint here, before the CLI loads the
// rest of its code. In the background mode this process starts the checkpoint
// as a process of its own and ends at once, so git does not wait.
const postToolUse = process.env[AGENT_HOOK_RUN_ENV] === "github-copilot" &&
  process.argv.slice(2).join(" ") === "project checkpoint --post-tool-use";
const postToolUseWorker = process.env[AGENT_HOOK_RUN_ENV] === "github-copilot" &&
  process.argv.slice(2).join(" ") === "project checkpoint --post-tool-use-read";
const hook = postToolUse || postToolUseWorker ? { kind: "none" as const } : beginGitHookRun(process.argv.slice(2));
// W35 R0 P6: the hook of an agent tool starts the checkpoint here too. Its run
// stays in the foreground, prints the short form, and never fails the tool.
const agentHook = hook.kind === "none" ? beginAgentHookRun(process.argv.slice(2)) : { kind: "none" as const };
// A call that is no hook call runs as without the variable: a call with `--json`, another command, another event.
if (agentHook.kind === "none" && !postToolUse && !postToolUseWorker) delete process.env[AGENT_HOOK_RUN_ENV];

if (postToolUse) {
  try {
    const { runCopilotPostToolUse } = await import("./store/copilot-post-tool-use.js");
    await runCopilotPostToolUse();
  } catch { /* The check is advisory. */ }
  process.exitCode = 0;
} else if (postToolUseWorker) {
  try {
    const { runCopilotPostToolUseWorker } = await import("./store/copilot-post-tool-use.js");
    await runCopilotPostToolUseWorker();
  } catch { /* The check is advisory. */ }
  process.exitCode = 0;
} else if (hook.kind === "started" || (hook.kind === "background" && hook.skip) || agentHook.kind === "skip") {
  process.exitCode = 0;
} else if (agentHook.kind === "run") {
  // The agent tool reads what this process prints, and it takes an exit code other than 0 as a problem. So the
  // run keeps its output, prints it in the form of the tool only after a good end, and always ends with code 0.
  let output = "";
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: unknown) => { output += typeof chunk === "string" ? chunk : Buffer.isBuffer(chunk) ? chunk.toString("utf8") : ""; return true; }) as typeof process.stdout.write;
  process.stderr.write = (() => true) as typeof process.stderr.write;
  let exitCode = 1;
  try {
    const [{ runCli }, { runCliEntry }, { installSqliteExperimentalWarningFilter }] = await Promise.all([
      import("./cli"),
      import("./run/entry"),
      import("./run/warnings"),
    ]);
    installSqliteExperimentalWarningFilter();
    exitCode = await runCliEntry(runCli, agentHook.argv, { writeError: () => {} });
    if (process.exitCode !== undefined && process.exitCode !== null && Number(process.exitCode) !== 0) exitCode = 1;
  } catch {
    exitCode = 1;
  }
  let text = "";
  try { text = agentHook.finish(exitCode, output); } catch { text = ""; }
  process.stdout.write = write as typeof process.stdout.write;
  if (text !== "") process.stdout.write(text);
  process.exitCode = 0;
} else {
  const [{ runCli }, { runCliEntry }, { installSqliteExperimentalWarningFilter }] = await Promise.all([
    import("./cli"),
    import("./run/entry"),
    import("./run/warnings"),
  ]);
  // R-NOISE-1 (W18 R12 P3): suppress ONLY the node:sqlite ExperimentalWarning
  // at CLI entry; every other process warning still surfaces.
  installSqliteExperimentalWarningFilter();
  const exitCode = await runCliEntry(runCli);
  process.exitCode = process.exitCode ?? exitCode;
  if (hook.kind === "foreground") hook.after();
}
