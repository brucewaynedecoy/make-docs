import type { JsonValue, OperationRenderMode } from "../operations/types";
import { renderDecompositionValidation, type DecompositionValidationResult } from "../operations/decomposition/output";

/** CLI-only text rendering. Unknown result shapes retain full JSON output. */
type JsonRecord = { [key: string]: JsonValue };

export function resolveRunRenderMode(input: {
  jsonFlag: boolean;
  isTty: boolean;
}): OperationRenderMode {
  if (input.jsonFlag || !input.isTty) {
    return "json";
  }
  return "text";
}

/**
 * Renders the human text for one operation result, keyed by the CLI spelling
 * identifier. Returns
 * null when no bespoke or generic rendering applies; the dispatcher then
 * falls back to the full JSON.
 */
export function renderRunOperationText(id: string, value: JsonValue): string[] | null {
  if (id.startsWith("decision.")) return renderDecisionText(id,value);
  const renderer = TEXT_RENDERERS[id] ?? genericRenderer;
  try {
    return renderer(value);
  } catch {
    return null;
  }
}

function asRecord(value: JsonValue | undefined): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function asArray(value: JsonValue | undefined): JsonValue[] {
  return Array.isArray(value) ? value : [];
}

function recordEntries(value: JsonValue | undefined): JsonRecord[] {
  return asArray(value).flatMap((entry) => {
    const record = asRecord(entry);
    return record ? [record] : [];
  });
}

function text(record: JsonRecord | null, key: string): string | null {
  const value = record?.[key];
  return typeof value === "string" ? value : null;
}

function stringList(record: JsonRecord | null, key: string): string[] {
  return asArray(record?.[key]).filter((item): item is string => typeof item === "string");
}

function renderPrdAuthorityValidation(value: JsonValue): string[] | null {
  const report = asRecord(value);
  if (!report) {
    return null;
  }
  const diagnostics = recordEntries(report.diagnostics);
  const lines = [
    `PRD authority validation: ${text(report, "status") ?? "unknown"} (${String(report.prdFilesScanned ?? "?")} PRD files, ${diagnostics.length} errors).`,
  ];
  const coverage = asRecord(report.markdownSourceCoverage);
  if (coverage) {
    lines.push(
      `Markdown checked: ${String(report.markdownFilesScanned ?? "?")} (PRD ${String(coverage.prd ?? 0)}, design ${String(coverage.design ?? 0)}, plan ${String(coverage.plan ?? 0)}, work ${String(coverage.work ?? 0)}, custom ${String(coverage.custom ?? 0)}).`,
    );
    const customPaths = stringList(coverage, "customPaths");
    if (customPaths.length > 0) lines.push(`Custom sources: ${customPaths.join(", ")}`);
  }
  for (const diagnostic of diagnostics) {
    lines.push(
      `${text(diagnostic, "code") ?? "PRD-AUTH-?"} ${text(diagnostic, "path") ?? "?"}:${String(diagnostic.line ?? "?")} ${text(diagnostic, "message") ?? "Validation error."}`,
      `  Fix: ${text(diagnostic, "remediation") ?? "Repair the active PRD authority."}`,
    );
  }
  return lines;
}

function renderPerformanceEvidenceValidation(value: JsonValue): string[] | null {
  const report = asRecord(value);
  if (!report) return null;
  const diagnostics = recordEntries(report.diagnostics);
  const catalog = asRecord(report.catalog);
  const lines = [
    `Performance Evidence validation: ${text(report, "status") ?? "unknown"} (${String(report.profileCount ?? "?")} profiles, ${String(report.candidateCount ?? "?")} candidates, ${diagnostics.length} diagnostics).`,
    `Rule catalog: ${text(catalog, "id") ?? "unknown"} (${String(catalog?.ruleCount ?? "?")} rules).`,
  ];
  const proofState = text(report, "proofState");
  if (proofState) lines.push(`Proof state: ${proofState}.`);
  for (const entry of diagnostics) {
    lines.push(
      `${text(entry, "code") ?? "PERF-VAL-?"} ${text(entry, "path") ?? "?"}:${String(entry.line ?? "?")} ${text(entry, "message") ?? "Validation issue."}`,
      `  Reason: ${text(entry, "reason") ?? "No reason was recorded."}`,
      `  Next: ${text(entry, "remediation") ?? "Review the Performance Evidence authority."}`,
    );
  }
  lines.push("No benchmark ran. No project file changed. This result does not authorize a run or retry.");
  return lines;
}

function renderBacklogSnapshot(value: JsonValue): string[] | null {
  const snapshot = asRecord(value);
  const counts = asRecord(snapshot?.recordCounts);
  const capabilities = asRecord(snapshot?.capabilities);
  if (!snapshot || !counts || !capabilities) return null;
  const records = recordEntries(snapshot.records);
  const diagnostics = recordEntries(snapshot.diagnostics);
  const partial = records.filter((record) => text(asRecord(record.sourceShape), "state") === "partial").length;
  const unsupported = records.filter((record) => text(asRecord(record.sourceShape), "state") === "unsupported").length;
  const git = asRecord(capabilities.git);
  const lines = [
    `Backlog snapshot: ${String(counts.found ?? "?")} records found (${String(counts.live ?? "?")} live, ${String(counts.archived ?? "?")} archived).`,
    `Detail: ${records.length - partial - unsupported} supported, ${partial} partial, ${unsupported} inventory only.`,
  ];
  const gitState = text(git, "state") ?? "unknown";
  if (gitState !== "available") {
    lines.push(`Limit: Git evidence is ${gitState}. Record facts remain available. Last-updated values use the stated fallback.`);
  }
  if (diagnostics.length > 0) {
    lines.push(`${diagnostics.length} diagnostic${diagnostics.length === 1 ? "" : "s"} need review. Use --json for exact evidence and safe next actions.`);
  } else {
    lines.push("No snapshot diagnostics need review. Use --json for exact evidence.");
  }
  return lines;
}

const TEXT_RENDERERS: Record<string, (value: JsonValue) => string[] | null> = {
  "backlog.review.open": renderBacklogReview,
  "backlog.review.refresh": renderBacklogReview,
  "prd.authority.validate": renderPrdAuthorityValidation,
  "performance.evidence.validate": renderPerformanceEvidenceValidation,
  "decomposition.output.validate": (value) => renderDecompositionValidation(value as unknown as DecompositionValidationResult),
  "work.backlog.snapshot": renderBacklogSnapshot,
};

function renderBacklogReview(value: JsonValue): string[] | null {
  const content = recordEntries(asRecord(value)?.content);
  return content.length === 1 && text(content[0], "type") === "text" ? [text(content[0], "text") ?? ""] : null;
}

/**
 * Generic fallback for operations without a bespoke renderer: results that
 * carry human-oriented `lines` render those; anything else returns null and
 * the dispatcher prints the full JSON (safe default — never lose data).
 */
function genericRenderer(value: JsonValue): string[] | null {
  const record = asRecord(value);
  const lines = stringList(record, "lines");
  return record && lines.length > 0 ? lines : null;
}

function renderDecisionText(id:string,value:JsonValue):string[]|null {
 const record=asRecord(value);if(!record)return null;
 const result=asRecord(record.result)??record;
 const lines:string[]=[];
 if(typeof record.line==='string')lines.push(record.line);
 if(typeof result.line==='string')return [...lines,result.line];
 if(Array.isArray(result.scopes))return asArray(result.scopes).map(item=>{const s=asRecord(item)!;const state=asRecord(s.effective);return `${s.name}: ${state?.status??s.status}${state?.reason?` (${state.reason})`:''}. Version ${s.version}. Mode: ${s.mode}. Delegated: ${asArray(s.delegation).join(', ') || 'none'}. Stops: ${[...asArray(s.alsoStop),'mandatory stops'].join(', ')}.`;});
 const entries=asArray(result.entries);
 if(id==='decision.log.list')return entries.map(item=>{const e=asRecord(item)!;return `DL-${e.number}: ${e.subject}${e.pick?` — ${e.pick}`:''}`;});
 if(id==='decision.scope.end'||id==='decision.scope.revoke'){
  if (Array.isArray(result.report)) return [...lines, ...stringList(result, 'report')];
  lines.push(id.endsWith('.revoke')?'Delegation revoked.':'Scope ended.');
  lines.push('Done, reversible');
  for(const item of entries){const e=asRecord(item)!;if(!['owner-answer','agent-decision','overrule'].includes(String(e.kind)))continue;lines.push(`DL-${e.number}: ${e.subject}. Pick: ${e.pick??''}. Background: ${e.background??''}. Option not picked: ${e.option_not_picked??''}. Reason: ${e.reason??''}. Reverse with an overrule of DL-${e.number}.`);if(e.convenience)lines.push(`Convenience pick; redo cost: ${e.redo_cost??''}.`);}
  return lines;
 }
 if(result.number!==undefined){lines.push(`DL-${result.number} saved.`);for(const document of asArray(result.documents))lines.push(`Rework needed: ${document}.`);return lines;}
 return [...lines,'Scope updated.'];
}
