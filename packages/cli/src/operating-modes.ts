import type { InteractionConfig } from './config';
import { reworkTargets, decisionApplicability, listDecisionEntries, listDecisionScopes, effectiveDecisionScopeStatus, decisionScopeCovers, type DecisionWork } from './store/decisions';
import type { StoreDatabase } from './store/database';

export type OperatingMode = 'check-in' | 'decision-log';
/** Current instructions are supplied only by this session, never restored from old prose. */
export function selectOperatingMode(current: { mode?: OperatingMode; criticalOnlyAndLog?: boolean } | undefined, stored?: OperatingMode): OperatingMode {
  return current?.mode ?? (current?.criticalOnlyAndLog ? 'decision-log' : stored ?? 'check-in');
}
/** Pure Store read: applicability computes effective ends without recording them. */
export function operatingModeResumeLine(tx: StoreDatabase, projectId: string, work: DecisionWork, interaction?: InteractionConfig): string | null {
  const state = decisionApplicability(tx, projectId, work);
  if (!state.governing.length) {
    const ended = listDecisionScopes(tx, projectId).filter(s => decisionScopeCovers(tx,s,work) && effectiveDecisionScopeStatus(tx,s).status !== 'active');
    return ended.length ? `check-in; ${ended.map(s=>`${s.name}: ${effectiveDecisionScopeStatus(tx,s).status}`).join(', ')}; prior delegation is not used. Send the end report; record scope end with reason end-condition for a computed end.` : listDecisionScopes(tx, projectId).length ? "check-in; prior scope is not applicable: scope-target-mismatch; prior delegation is not used." : null;
  }
  const scopes = state.governing;
  const entries = scopes.flatMap(s => {
    const all: ReturnType<typeof listDecisionEntries> = []; let before = Number.MAX_SAFE_INTEGER;
    for (;;) { const page = listDecisionEntries(tx,s.scopeId,before); all.push(...page); if (page.length < 50) break; before = Number(page[0]!.number); }
    return all;
  });
  const picks = entries.filter((e: any) => ['agent-decision', 'owner-answer', 'overrule'].includes(e.kind));
  const stops = [...new Set([...state.stops, ...(interaction?.stop_categories ?? []).filter(s => s.enforcement === 'mandatory').map(s => s.id)])];
  const superseded = new Set(entries.map(e => e.supersedes).filter(Boolean));
  const future = entries.filter(e => e.overrule_effect === 'future-only' && !superseded.has(e.entry_id)).map(e => `DL-${e.number}: ${e.pick || e.subject}`);
  const rework = entries.filter(e => e.overrule_effect === 'rework-needed').map(e => reworkTargets(tx,e).join(', ') || e.subject);
  return `${state.mode} for ${scopes.map(s=>s.name).join(', ')}; ends: ${scopes.flatMap(s=>s.end.map(e=>`${e.kind}${e.value ? ` ${e.value}` : ''}`)).join(', ')}; ${picks.length} logged picks; stops: ${stops.join(', ') || 'applicable mandatory stops'}${future.length ? `; future choices: ${future.join(', ')}` : ''}${rework.length ? `; rework needed: ${rework.join(', ')}` : ''}.`;
}
