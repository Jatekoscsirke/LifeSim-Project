/**
 * The year's choices: every action the character could take now, each with its
 * time cost and, if it isn't possible, the reason why (too young, no time left).
 * The engine decides what is possible; the AI only narrates.
 */
import type { ActionRequest, GameState, Ruleset } from '@hollow/shared';
import { ageGateReason, ruleKey } from './actions';

export type OptionAction =
  | { kind: 'rest' }
  | { kind: 'work' }
  | { kind: 'train_stat'; stat: string }
  | { kind: 'travel'; placeId: string };

export interface YearOption {
  /** Stable key, e.g. "train_stat:strength" or "travel:gen_place_valdren_2". */
  key: string;
  group: 'rest' | 'train' | 'work' | 'travel';
  label: string;
  months: number;
  /** risky = the roll can hurt you (shown as a RISKY tag). */
  risk: 'safe' | 'risky';
  action: OptionAction;
  /** Why it can't be chosen now, or null. */
  blocked: string | null;
}

export function listOptions(state: GameState, rules: Ruleset): YearOption[] {
  const c = state.character;
  const candidates: { group: YearOption['group']; label: string; action: OptionAction }[] = [
    { group: 'rest', label: 'Rest', action: { kind: 'rest' } },
    ...rules.stats.map((s) => ({
      group: 'train' as const,
      label: `Train ${s.name}`,
      action: { kind: 'train_stat' as const, stat: s.key },
    })),
    { group: 'work', label: 'Work', action: { kind: 'work' } },
  ];
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const places = Object.values(state.places)
    .filter((p) => p.id !== c.locationId)
    // Home realm first, then by name.
    .sort(
      (a, b) =>
        Number(b.regionId === here?.regionId) - Number(a.regionId === here?.regionId) ||
        (a.regionId ?? '').localeCompare(b.regionId ?? '') ||
        a.name.localeCompare(b.name),
    );
  for (const p of places) {
    candidates.push({
      group: 'travel',
      label: `Travel to ${p.name}`,
      action: { kind: 'travel', placeId: p.id },
    });
  }

  return candidates.map(({ group, label, action }) => {
    const probe = { ...action, id: '00000000-0000-4000-8000-000000000000' } as ActionRequest;
    const months = rules.timeCosts[ruleKey(state, probe)] ?? rules.timeCosts[action.kind] ?? 0;
    let blocked =
      !c.alive || state.meta.endedAt ? 'This life has ended.' : ageGateReason(state, probe, rules);
    if (!blocked && months > state.meta.monthsLeft)
      blocked = `Needs ${months} months; ${state.meta.monthsLeft} left this year.`;
    const key =
      action.kind === 'train_stat'
        ? `train_stat:${action.stat}`
        : action.kind === 'travel'
          ? `travel:${action.placeId}`
          : action.kind;
    const risk: YearOption['risk'] = action.kind === 'train_stat' ? 'risky' : 'safe';
    return { key, group, label, months, risk, action, blocked };
  });
}
