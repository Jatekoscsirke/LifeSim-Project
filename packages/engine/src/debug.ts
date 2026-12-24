/**
 * The debug panel's changes (D63). Playtest builds only: the resolver refuses
 * these actions unless debug is allowed. Every change is listed like any other
 * action's, so the life log and replay stay consistent.
 */
import type { AppliedChange, DebugSet, GameState, Ruleset, YearContent } from '@hollow/shared';
import { applyEffects } from './effects';
import { startNewYear } from './actions';
import { bodyOf, shiftBodyYears } from './ageing';
import { realmHere, socialIndex } from './yearcard';

/** Later ages are reached by quiet years; more than this many at once is refused. */
export const MAX_QUIET_YEARS = 120;

/**
 * Applies a debug set to a copy of the state. Returns the new state and a summary,
 * or a reason when a value can't be used (unknown stat, place, path...).
 */
export function applyDebugSet(
  state: GameState,
  set: DebugSet,
  rules: Ruleset,
  content: YearContent | undefined,
  actionId: string,
  changes: AppliedChange[],
): { state: GameState; summary: string } | string {
  let next = structuredClone(state);
  const c = () => next.character;
  const done: string[] = [];
  const record = (path: string, before: unknown, after: unknown) => {
    if (before !== after) changes.push({ path, before, after });
  };

  // Check everything first, so a bad value changes nothing.
  for (const key of Object.keys(set.stats ?? {}))
    if (!rules.stats.some((s) => s.key === key)) return `There is no attribute "${key}".`;
  if (set.paths && content)
    for (const id of Object.keys(set.paths))
      if (!content.file.paths.some((p) => p.id === id)) return `There is no path "${id}".`;
  if (set.socialRank && content && socialIndex(content, set.socialRank) < 0)
    return `There is no social rank "${set.socialRank}".`;
  if (set.memberships && content)
    for (const id of Object.keys(set.memberships))
      if (!content.file.memberships.some((m) => m.id === id))
        return `There is no membership "${id}".`;
  if (set.locationId && !next.places[set.locationId])
    return `There is no place "${set.locationId}" in this world.`;
  if (set.seeds && content)
    for (const id of set.seeds)
      if (!content.seeds.seeds.some((s) => s.id === id)) return `There is no seed "${id}".`;
  if (set.heard && content)
    for (const id of set.heard)
      if (!content.rewards.knowledge.some((k) => k.id === id))
        return `There is no knowledge "${id}".`;
  if (set.age !== undefined && set.age - c().age > MAX_QUIET_YEARS)
    return `Skip at most ${MAX_QUIET_YEARS} years at once.`;

  // The calendar first: quiet years see the old values, everything else lands after.
  if (set.age !== undefined && set.age !== c().age) {
    const from = c().age;
    // A scene in progress is dropped unplayed.
    if (c().scene) {
      record('character.scene', c().scene!.optionId, null);
      c().scene = null;
    }
    if (set.age > from) {
      for (let i = 0; c().age < set.age; i++)
        startNewYear(next, content, rules, `${actionId}:${i}`, changes);
      // The body keeps pace with the calendar in quiet years; no death rolls (D67).
      shiftBodyYears(next, set.age - from, rules);
      done.push(`skipped ${set.age - from} quiet year(s) to age ${set.age}`);
    } else {
      const back = from - set.age;
      c().age = set.age;
      next.meta.currentYear -= back;
      next.meta.monthsLeft = rules.monthsPerYear;
      next.activityCounts = {};
      record('character.age', from, set.age);
      record('meta.currentYear', next.meta.currentYear + back, next.meta.currentYear);
      // The card is rebuilt for the earlier age: one more quiet year from a year before.
      c().age -= 1;
      next.meta.currentYear -= 1;
      startNewYear(next, content, rules, `${actionId}:back`, changes);
      shiftBodyYears(next, -back, rules);
      done.push(`turned back to age ${set.age}`);
    }
  }

  if (set.bodyAge !== undefined || set.strain !== undefined) {
    const before = bodyOf(next);
    const body = {
      ...before,
      age: set.bodyAge ?? before.age,
      strain: set.strain ?? before.strain,
    };
    record('character.body.age', before.age, body.age);
    record('character.body.strain', before.strain, body.strain);
    c().body = body;
    shiftBodyYears(next, 0, rules);
    done.push('body set');
  }
  if (set.stats) {
    for (const [key, value] of Object.entries(set.stats)) {
      record(`character.stats.${key}`, c().stats[key], value);
      c().stats[key] = value;
    }
    done.push('attributes set');
  }
  if (set.maxHealth !== undefined) {
    record('character.maxHealth', c().maxHealth, set.maxHealth);
    c().maxHealth = set.maxHealth;
    if (c().health > set.maxHealth) {
      record('character.health', c().health, set.maxHealth);
      c().health = set.maxHealth;
    }
  }
  if (set.health !== undefined) {
    // Through the normal effect, so health 0 kills exactly as it does in play.
    const target = Math.min(set.health, c().maxHealth);
    const r = applyEffects(next, [{ type: 'health_change', amount: target - c().health }], rules);
    next = r.state;
    changes.push(...r.changes);
    done.push(next.character.alive ? `health ${target}` : 'killed');
  }
  if (set.money !== undefined) {
    record('character.money', c().money, set.money);
    c().money = set.money;
    done.push(`money ${set.money}`);
  }
  if (set.monthsLeft !== undefined) {
    record('meta.monthsLeft', next.meta.monthsLeft, set.monthsLeft);
    next.meta.monthsLeft = set.monthsLeft;
  }
  if (set.paths) {
    for (const [id, rank] of Object.entries(set.paths)) {
      const before = c().paths[id];
      const peak = Math.max(before?.peak ?? 0, rank);
      c().paths[id] = { rank, peak, lastGrownAge: before?.lastGrownAge ?? c().age };
      record(`character.paths.${id}.rank`, before?.rank ?? 0, rank);
    }
    done.push('path ranks set');
  }
  if (set.socialRank) {
    record('character.socialRank', c().socialRank, set.socialRank);
    c().socialRank = set.socialRank;
  }
  if (set.memberships) {
    for (const [id, rank] of Object.entries(set.memberships)) {
      record(`character.memberships.${id}`, c().memberships[id] ?? null, rank);
      if (rank === null) delete c().memberships[id];
      else c().memberships[id] = rank;
    }
  }
  if (set.locationId && set.locationId !== c().locationId) {
    record('character.locationId', c().locationId, set.locationId);
    c().locationId = set.locationId;
    done.push(`moved to ${next.places[set.locationId]!.name}`);
  }
  // Renown and name belong to the realm the character is in now (after any move).
  const realm = realmHere(next);
  if (realm && set.renown !== undefined) {
    record(`character.renown.${realm}`, c().renown[realm] ?? 0, set.renown);
    c().renown[realm] = set.renown;
  }
  if (realm && set.repute !== undefined) {
    record(`character.repute.${realm}`, c().repute[realm] ?? 0, set.repute);
    c().repute[realm] = set.repute;
  }
  if (set.seeds) {
    record('character.seeds', c().seeds.join(', '), set.seeds.join(', '));
    c().seeds = [...set.seeds];
    done.push('seeds set');
  }
  if (set.heard) {
    record('character.heard', (c().heard ?? []).join(', '), set.heard.join(', '));
    c().heard = set.heard.filter((id) => !c().knowledge.includes(id));
    done.push('heard topics set');
  }
  if (set.seedGrowth) {
    for (const [id, points] of Object.entries(set.seedGrowth)) {
      const before = c().seedGrowth[id];
      record(`character.seedGrowth.${id}.points`, before?.points ?? 0, points);
      c().seedGrowth[id] = { points, last: before?.last ?? null, streak: 0 };
    }
    done.push('seed growth set');
  }
  const effects = [
    ...(set.addFlags ?? []).map((flag) => ({ type: 'set_flag' as const, flag })),
    ...(set.removeFlags ?? []).map((flag) => ({ type: 'clear_flag' as const, flag })),
    ...(set.removeConditionIds ?? []).map((conditionId) => ({
      type: 'remove_condition' as const,
      conditionId,
    })),
    ...(set.addCondition ? [{ type: 'add_condition' as const, condition: set.addCondition }] : []),
  ];
  if (effects.length) {
    const r = applyEffects(next, effects, rules);
    next = r.state;
    changes.push(...r.changes);
  }
  if (done.length === 0) done.push('values set');
  return { state: next, summary: `Debug: ${done.join(', ')}.` };
}
