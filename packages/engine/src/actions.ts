/**
 * Deterministic action resolution: validate, roll, apply. No I/O, no AI.
 * The same state, action and seed always produce the same outcome.
 */
import {
  Rng,
  type ActionOutcome,
  type ActionRequest,
  type AppliedChange,
  type GameState,
  type Ruleset,
} from '@hollow/shared';
import { applyEffects, passiveModifier } from './effects';

export interface Resolution {
  state: GameState;
  outcome: ActionOutcome;
}

export interface ResolveOptions {
  /** Development builds allow debug actions; release builds do not. */
  allowDebug: boolean;
}

function reject(state: GameState, action: ActionRequest, reason: string): Resolution {
  return {
    state,
    outcome: {
      actionId: action.id,
      kind: action.kind,
      result: 'rejected',
      reason,
      monthsUsed: 0,
      rolls: [],
      changes: [],
      plainSummary: reason,
    },
  };
}

/** Words for the age-gate message. */
const ACTIVITY_WORDS: Record<string, string> = {
  train_stat: 'Training',
  work: 'Working',
  travel: 'Travelling to another settlement',
  travel_realm: 'Travelling to another realm',
};

/**
 * The rule key for an action: its kind, except travel to another realm,
 * which has its own age gate and time cost.
 */
export function ruleKey(state: GameState, action: ActionRequest): string {
  if (action.kind === 'travel') {
    const to = state.places[action.placeId];
    const here = state.character.locationId ? state.places[state.character.locationId] : undefined;
    if (to && here && to.regionId !== here.regionId) return 'travel_realm';
  }
  return action.kind;
}

/** Why the character is too young for an action, or null. */
export function ageGateReason(
  state: GameState,
  action: ActionRequest,
  rules: Ruleset,
): string | null {
  const key = ruleKey(state, action);
  const minAge = rules.ageGates[key];
  if (minAge === undefined || state.character.age >= minAge) return null;
  return `${ACTIVITY_WORDS[key] ?? 'This'} is possible from age ${minAge} (you are ${state.character.age}).`;
}

/** Each repeat of an activity in the same year gives less: 1, 0.6, 0.36, ... */
export function diminishingFactor(repeats: number): number {
  return Math.pow(0.6, repeats);
}

export function resolveAction(
  state: GameState,
  action: ActionRequest,
  rules: Ruleset,
  opts: ResolveOptions,
): Resolution {
  const c = state.character;
  if (!c.alive) return reject(state, action, 'The character is dead.');
  if (state.meta.endedAt) return reject(state, action, 'This life has ended.');

  const tooYoung = ageGateReason(state, action, rules);
  if (tooYoung) return reject(state, action, tooYoung);

  const rng = Rng.stream(state.meta.seed, `action:${action.kind}`, action.id);
  const key = ruleKey(state, action);
  const cost = rules.timeCosts[key] ?? rules.timeCosts[action.kind] ?? 0;
  if (action.kind !== 'age_up' && cost > state.meta.monthsLeft) {
    return reject(
      state,
      action,
      `Not enough time left this year (needs ${cost} months, ${state.meta.monthsLeft} left).`,
    );
  }

  const rolls: ActionOutcome['rolls'] = [];
  let next = state;
  const changes: AppliedChange[] = [];
  let result: ActionOutcome['result'] = 'success';
  let summary = '';

  const apply = (effects: Parameters<typeof applyEffects>[1]) => {
    const r = applyEffects(next, effects, rules);
    next = r.state;
    changes.push(...r.changes);
  };
  const spendTime = (months: number) => {
    if (months <= 0) return;
    const before = next.meta.monthsLeft;
    next = structuredClone(next);
    next.meta.monthsLeft = Math.max(0, before - months);
    changes.push({ path: 'meta.monthsLeft', before, after: next.meta.monthsLeft });
  };
  const countActivity = (key: string): number => {
    const repeats = next.activityCounts[key] ?? 0;
    next = structuredClone(next);
    next.activityCounts[key] = repeats + 1;
    return repeats;
  };

  switch (action.kind) {
    case 'age_up': {
      next = structuredClone(state);
      const n = next.character;
      const beforeAge = n.age;
      const beforeYear = next.meta.currentYear;
      n.age += 1;
      next.meta.currentYear += 1;
      next.meta.monthsLeft = 12;
      next.activityCounts = {};
      changes.push({ path: 'character.age', before: beforeAge, after: n.age });
      changes.push({ path: 'meta.currentYear', before: beforeYear, after: next.meta.currentYear });
      // Timed conditions count down.
      const expired = n.conditions.filter((x) => x.remainingYears === 1).map((x) => x.id);
      n.conditions = n.conditions
        .filter((x) => x.remainingYears !== 1)
        .map((x) =>
          x.remainingYears === null ? x : { ...x, remainingYears: x.remainingYears - 1 },
        );
      for (const id of expired)
        changes.push({ path: `character.conditions.${id}`, before: 'active', after: null });
      summary = `Age ${n.age}. A new year begins.`;
      break;
    }
    case 'rest': {
      const repeats = countActivity('rest');
      const roll = rng.roll('1d6+2');
      rolls.push({ label: 'recovery', expression: roll.expression, total: roll.total });
      const heal = Math.round(
        passiveModifier(next, 'healing_rate', roll.total) * diminishingFactor(repeats),
      );
      apply([{ type: 'health_change', amount: heal }]);
      spendTime(cost);
      summary =
        heal > 0 ? `You rest and recover ${heal} health.` : 'You rest, but it does little good.';
      break;
    }
    case 'train_stat': {
      if (!rules.stats.some((s) => s.key === action.stat)) {
        return reject(state, action, `There is no stat called "${action.stat}".`);
      }
      const repeats = countActivity(`train:${action.stat}`);
      const roll = rng.roll('1d20');
      rolls.push({ label: `train ${action.stat}`, expression: roll.expression, total: roll.total });
      const learning = passiveModifier(next, 'learning_rate', 1) * diminishingFactor(repeats);
      const gainBase = roll.total >= 18 ? 2 : roll.total >= 8 ? 1 : 0;
      // Attributes grow into the thousands (D23): gains scale with the current value.
      const scale = Math.max(1, Math.floor((next.character.stats[action.stat] ?? 0) / 10));
      const gain = Math.floor(gainBase * scale * learning + (roll.total === 20 ? scale : 0));
      if (roll.total <= 2) {
        result = 'failure';
        apply([{ type: 'health_change', amount: -rng.int(2, 6) }]);
        summary = `Training ${action.stat} goes badly and you hurt yourself.`;
      } else if (gain <= 0) {
        result = 'partial';
        summary = `You train ${action.stat}, but make no real progress.`;
      } else {
        apply([{ type: 'stat_change', stat: action.stat, amount: gain }]);
        summary = `You train ${action.stat} and improve by ${gain}.`;
      }
      spendTime(cost);
      break;
    }
    case 'work': {
      const repeats = countActivity('work');
      const roll = rng.roll('1d6');
      rolls.push({ label: 'work', expression: roll.expression, total: roll.total });
      const stats = Object.values(next.character.stats);
      const average = stats.length ? stats.reduce((a, b) => a + b, 0) / stats.length : 0;
      const pay = Math.round((roll.total + Math.floor(average / 2)) * diminishingFactor(repeats));
      if (pay > 0) apply([{ type: 'money_change', amount: pay }]);
      spendTime(cost);
      result = pay > 0 ? 'success' : 'partial';
      summary = pay > 0 ? `You work and earn ${pay} gold.` : 'You work, but earn nothing.';
      break;
    }
    case 'travel': {
      const to = state.places[action.placeId];
      if (!to) return reject(state, action, 'That place does not exist.');
      if (to.id === state.character.locationId)
        return reject(state, action, 'You are already there.');
      next = structuredClone(next);
      const before = next.character.locationId;
      next.character.locationId = to.id;
      changes.push({ path: 'character.locationId', before, after: to.id });
      spendTime(cost);
      summary = `You travel to ${to.name}.`;
      break;
    }
    case 'debug_apply_effects': {
      if (!opts.allowDebug)
        return reject(state, action, 'Debug actions are disabled in this build.');
      apply(action.effects);
      summary = `Applied ${action.effects.length} debug effect(s).`;
      break;
    }
  }

  if (state.character.alive && !next.character.alive) summary += ' You die.';

  return {
    state: next,
    outcome: {
      actionId: action.id,
      kind: action.kind,
      result,
      reason: null,
      monthsUsed: action.kind === 'age_up' ? 0 : cost,
      rolls,
      changes,
      plainSummary: summary,
    },
  };
}
