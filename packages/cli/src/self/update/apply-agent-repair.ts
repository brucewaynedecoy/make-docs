import { verifyMakeDocsExecutable } from "../../harness-access/contract";
import { reviewAgentRepair } from "./agent-repair";
import type { UpdateOutcome } from "./apply-types";
import { programOf } from "./copies";
import type { UpdatePlan } from "./plan";
import { askVersion } from "./programs";
import { SearchScope } from "./search-scope";

export async function applyAgentRepair(plan: UpdatePlan, store: string, signal: AbortSignal): Promise<NonNullable<UpdateOutcome["agentRepair"]>> {
  const repair = plan.agentRepair!;
  if (signal.aborted) return "not-run";
  let writing = false;
  try {
    const scope = new SearchScope({ home: plan.homes[0]!, limit: repair.limit, folders: [], pathFolders: [] });
    const copy = plan.copies.find(candidate => candidate.owner === "npm" && candidate.action === "current"
      && programOf(scope, candidate.packageRoot) === repair.replacement);
    if (!copy) return "failed";
    verifyMakeDocsExecutable({ executablePath: repair.replacement, expectedSha256: repair.sha256 });
    const version = await askVersion(scope, copy);
    if (signal.aborted) return "not-run";
    if (version !== plan.version) return "failed";
    const checked = reviewAgentRepair(scope, store, repair, plan.version);
    if (checked?.fingerprint !== repair.fingerprint || checked.sha256 !== repair.sha256) return "failed";
    writing = true;
    await checked.setup.apply();
    return await checked.setup.verify() ? "verified" : "unconfirmed";
  } catch {
    return writing ? "unconfirmed" : "failed";
  }
}
