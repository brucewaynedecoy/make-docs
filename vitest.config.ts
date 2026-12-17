// Running Vitest from the repository root must load the CLI's Store isolation too.
import { fileURLToPath } from "node:url";
import cli from "./packages/cli/vitest.config";

export default { ...cli, root: fileURLToPath(new URL("./packages/cli/", import.meta.url)) };
