import { randomUUID } from "node:crypto";
import { factoryCanonicalDigest } from "../src/operations/factory/plan";
import { withStoreReadOnlyDatabase } from "../src/store/installation-state";

/** Observe the fixture's plan before the reservation. Only named selections need a listing. */
export function reservation(store: string, projectId: string, role: string, catalogEntry: Record<string, unknown> = {}) {
  return withStoreReadOnlyDatabase(store, db => {
    const row = db.prepare("SELECT revision,plan_digest,plan_json FROM factory_workflow_plans WHERE project_id=? AND workflow_name='ship' ORDER BY revision DESC LIMIT 1").get(projectId) as { revision: number; plan_digest: string; plan_json: string };
    const plan = JSON.parse(row.plan_json);
    return {
      requestId: randomUUID(),
      snapshot: {
        planRevision: row.revision, planDigest: row.plan_digest, bindingDigest: factoryCanonicalDigest(plan.binding),
        selection: plan.definition.roles[role].selection ?? {}, available: true, catalogEntry,
      },
    };
  });
}
