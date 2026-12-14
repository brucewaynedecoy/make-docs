import { defineConfig } from "tsup";
import { embeddedSkillsEsbuildPlugin } from "./scripts/embedded-skills";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(packageDir, "../..");

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node24",
  platform: "node",
  sourcemap: true,
  clean: true,
  bundle: true,
  // Startup dependencies stay bundled so copied dist commands (including update)
  // work without installed node_modules. The MCP SDK loads only in the lazy
  // MCP server branch, whose installed package supplies its dependencies.
  noExternal: ["@clack/core", "@clack/prompts", "yaml", "zod", "smol-toml"],
  esbuildPlugins: [
    embeddedSkillsEsbuildPlugin(packageDir),
    {
      name: "yaml-browser-entry",
      setup(build) {
        build.onResolve({ filter: /^yaml$/ }, () => ({
          path: path.join(repoRoot, "node_modules/yaml/browser/index.js"),
        }));
      },
    },
  ],
  banner: {
    js: "#!/usr/bin/env node",
  },
});
