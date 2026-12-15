/**
 * Starting attributes (D24): each attribute between creation.min and creation.max,
 * spending exactly creation.points. Rolling spreads the same points at random,
 * so a rolled character is exactly as strong as a hand-built one.
 */
import { Rng, type Ruleset } from '@hollow/shared';

export type StatChoice = { mode: 'points'; values: Record<string, number> } | { mode: 'roll' };

/** Problems with hand-entered attributes; empty when they are valid. */
export function checkStats(values: Record<string, number>, rules: Ruleset): string[] {
  const { min, max, points } = rules.creation;
  const problems: string[] = [];
  const keys = new Set(rules.stats.map((s) => s.key));
  for (const k of Object.keys(values)) if (!keys.has(k)) problems.push(`Unknown attribute "${k}".`);
  let total = 0;
  for (const s of rules.stats) {
    const v = values[s.key];
    if (v === undefined) {
      problems.push(`${s.name} is missing.`);
      continue;
    }
    if (!Number.isInteger(v) || v < min || v > max)
      problems.push(`${s.name} must be a whole number from ${min} to ${max}.`);
    total += v;
  }
  if (total !== points)
    problems.push(`Attributes must add up to ${points} (they add up to ${total}).`);
  return problems;
}

/** Spreads the point budget at random, one point at a time, respecting the limits. */
export function rollStats(seed: string, rules: Ruleset): Record<string, number> {
  const { min, max, points } = rules.creation;
  const rng = Rng.stream(seed, 'creation', 'stats');
  const values = Object.fromEntries(rules.stats.map((s) => [s.key, min]));
  let left = points - min * rules.stats.length;
  while (left > 0) {
    const open = rules.stats.filter((s) => values[s.key]! < max);
    if (open.length === 0) break;
    const pick = open[rng.int(0, open.length - 1)]!;
    values[pick.key]! += 1;
    left -= 1;
  }
  return values;
}

export function resolveStats(
  choice: StatChoice,
  seed: string,
  rules: Ruleset,
): Record<string, number> {
  if (choice.mode === 'roll') return rollStats(seed, rules);
  const problems = checkStats(choice.values, rules);
  if (problems.length) throw new Error(problems.join(' '));
  return Object.fromEntries(rules.stats.map((s) => [s.key, choice.values[s.key]!]));
}
