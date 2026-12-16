import { mkdtempSync, realpathSync } from "node:fs";
import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { sweepTrackedTempDirs, trackTempDir } from "./run-state-boundary";

// Child processes inherit the sandbox even if they drop MAKE_DOCS_HOME.
// Keep the fallback separate so tests can exercise Store precedence.
const home = mkdtempSync(path.join(os.tmpdir(), "make-docs-home-test-"));
process.env.HOME = process.env.USERPROFILE = home;
process.env.LOCALAPPDATA = path.join(home, "AppData", "Local");
process.env.APPDATA = path.join(home, "AppData", "Roaming");
// Drop inherited overrides so agent defaults follow the sandbox or a test's own home.
delete process.env.CODEX_HOME;
delete process.env.CLAUDE_CONFIG_DIR;
delete process.env.COPILOT_HOME;
process.env.XDG_CONFIG_HOME = path.join(home, ".config");
process.env.MAKE_DOCS_HOME = mkdtempSync(path.join(os.tmpdir(), "make-docs-store-test-"));
trackTempDir(home);

// The redirected global store may hold run state in `store.db` (that is its
// job), but never a repository-shaped `.make-docs/runs/` tree — include it in
// the R-TEST-5 sweep alongside every fixture root helpers.createTempDir mints.
trackTempDir(process.env.MAKE_DOCS_HOME);

// Suite-enforced R-TEST-5 boundary (W18 R7 P5 t10): after every test, any
// tracked fixture root that still exists is checked for `.make-docs/runs/`.
// Roots cleaned through helpers.cleanupTempDir are checked at cleanup time
// instead; vitest's default "stack" hook order runs this sweep after each
// test file's own afterEach cleanup, so leaked roots are still caught here.
afterEach(async () => {
  sweepTrackedTempDirs();
  // Synchronous Store/fsync test chains can starve Vitest worker RPC replies.
  // Let queued I/O run between cases; preserve all test and RPC time limits.
  await yieldToEventLoop();
});

// W35 R0 P5: setup can install git hooks, and it reads the git work tree that holds its target. A test target is a
// temporary folder. Git must never find a real repository above the temporary folder of the machine, so its search
// stops there. A repository that a test makes inside a temporary folder is still found.
process.env.GIT_CEILING_DIRECTORIES = [
  ...new Set([os.tmpdir(), realpathSync.native(os.tmpdir())]),
  ...(process.env.GIT_CEILING_DIRECTORIES ? [process.env.GIT_CEILING_DIRECTORIES] : []),
].join(path.delimiter);
