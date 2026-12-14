import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import {
  prepareSystemSetupCommand,
  runSystemSetupCommand,
} from "../src/setup-system";
import { verifyMakeDocsExecutable } from "../src/harness-access";
const prompts = vi.hoisted(() => ({ confirm: vi.fn(), select: vi.fn() }));
vi.mock("@clack/prompts", async () => ({
  ...(await vi.importActual<typeof import("@clack/prompts")>("@clack/prompts")),
  ...prompts,
}));
const roots: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  prompts.confirm.mockReset();
  prompts.select.mockReset();
  roots
    .splice(0)
    .forEach((root) => rmSync(root, { recursive: true, force: true }));
});
for (const approved of [true, false])
 for (const invalidKey of [true, false])
  it(`replace asks once for the protected entry; answer ${approved}, invalid key ${invalidKey}`, async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "w36-interactive-"));
    roots.push(root);
    const home = path.join(root, "home"),
      project = path.join(root, "project");
    mkdirSync(home);
    mkdirSync(project);
    for (const [key, value] of Object.entries({
      HOME: home,
      MAKE_DOCS_HOME: path.join(root, "store"),
      CODEX_HOME: path.join(home, ".codex"),
      CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
      COPILOT_HOME: path.join(home, ".copilot"),
      npm_config_prefix: path.join(root, "prefix"),
    }))
      vi.stubEnv(key, value);
    const options = {
      yes: true,
      dryRun: false,
      machineRoot: home,
      targetRoot: project,
      storeRoot: path.join(root, "store"),
      executable: verifyMakeDocsExecutable({
        executablePath: path.resolve("dist/index.js"),
      }),
      harnesses: { codex: true, "claude-code": true, "github-copilot": false },
      methods: { codex: "mcp" as const, "claude-code": "mcp" as const },
    };
    await runSystemSetupCommand(options);
    const file = path.join(home, ".codex/config.toml");
    writeFileSync(
      file,
      readFileSync(file, "utf8").replace(
        /^command = .*$/m,
        'command = "/wrapper"',
      ),
    );
    if (invalidKey) writeFileSync(file, readFileSync(file,"utf8").replace(/^MAKE_DOCS_MCP_CONNECTION_KEY.*\n?/m,""));
    const before = readFileSync(file, "utf8");
    prompts.confirm.mockResolvedValue(approved);
    const prepared = await prepareSystemSetupCommand({
      ...options,
      yes: false,
      promptForMethods: !invalidKey,
      promptForMcpReplacement: invalidKey,
    });
    expect(prompts.confirm).toHaveBeenCalledTimes(1);
    expect(prompts.confirm.mock.calls[0]![0].message).toContain(
      "Replace this codex entry",
    );
    expect(prompts.confirm.mock.calls[0]![0].initialValue).toBe(false);
    expect(prepared.plans.find(plan=>plan.harness === "codex")?.status).toBe(approved ? invalidKey ? "pending" : "update" : "blocked");
    expect(prepared.plans.find(plan=>plan.harness === "claude-code")).toMatchObject({status:"current",keyDecision:"keep"});
    expect(readFileSync(file, "utf8")).toBe(before);
  });
