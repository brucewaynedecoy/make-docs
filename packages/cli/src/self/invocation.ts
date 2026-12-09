import { detectInstallSource, SELF_PACKAGE_NAME, type DetectInstallSourceOptions } from "./install-manager";
import { readPackageMeta } from "../utils";

/** Copy-ready invocation for this running build, never a source checkout path. */
export function makeDocsInvocation(options: DetectInstallSourceOptions = {}, version = readPackageMeta().version): string {
  const source = detectInstallSource(options);
  if (source.kind !== "remote") return "make-docs";
  const binary = source.binaryPath ?? "";
  const runner = /(?:pnpm|dlx-)/.test(binary) ? "pnpm dlx" : /(?:bunx-|\.bun\/)/.test(binary) ? "bunx" : "npx";
  return `${runner} ${SELF_PACKAGE_NAME}@${version}`;
}
