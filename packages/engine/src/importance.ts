/**
 * Event log importance (1-10): how much a log line matters to the story of a
 * life, so the epitaph can pick the key moments. Scored by rules from the lore
 * (rules.yaml `importance`), never by the AI. Pure and deterministic.
 */
import { OUTCOME_STEPS } from '@hollow/shared';
import type { ActionOutcome, ImportanceRule, Ruleset } from '@hollow/shared';

export interface Importance {
  score: number;
  /** Why it scored that high, highest first; empty for an ordinary line. */
  why: string[];
}

function pathMatches(pattern: string, path: string): boolean {
  const p = pattern.split('.');
  const s = path.split('.');
  return p.length === s.length && p.every((part, i) => part === '*' || part === s[i]);
}

const absent = (v: unknown) => v === null || v === undefined;

function changeMatches(rule: ImportanceRule, before: unknown, after: unknown): boolean {
  const nums = typeof before === 'number' && typeof after === 'number';
  const size = nums ? Math.abs(after - before) : Infinity;
  if (size < rule.atLeast) return false;
  switch (rule.when) {
    case 'any':
      return true;
    case 'added':
      return absent(before) && !absent(after);
    case 'up':
      return nums ? after > before : absent(before) && !absent(after);
    case 'down':
      return nums && after < before;
  }
}

/** Scores one action's log line from what it changed. */
export function scoreImportance(outcome: ActionOutcome, rules: Ruleset): Importance {
  const cfg = rules.importance;
  const hits: { score: number; why: string }[] = [];
  for (const ch of outcome.changes) {
    for (const rule of cfg.rules) {
      if (pathMatches(rule.path, ch.path) && changeMatches(rule, ch.before, ch.after))
        hits.push({ score: rule.score, why: rule.why });
    }
  }
  if (outcome.beatStep !== undefined) {
    const step = OUTCOME_STEPS[outcome.beatStep];
    const s = step ? cfg.sceneOutcomes[step] : undefined;
    if (s !== undefined)
      hits.push({ score: s, why: `${outcome.kind === 'own_deed' ? 'Deed' : 'Scene'} ${step}` });
  }
  const base = cfg.base[outcome.kind] ?? cfg.default;
  hits.sort((a, b) => b.score - a.score);
  const why = [...new Set(hits.map((h) => h.why))];
  return { score: Math.max(base, ...hits.map((h) => h.score)), why };
}
