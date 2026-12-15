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
  type YearContent,
} from '@hollow/shared';
import { applyEffects, passiveModifier } from './effects';
import {
  buildYearCard,
  fadePaths,
  growPath,
  ineligibleReason,
  pathRank,
  realmHere,
  socialIndex,
} from './yearcard';

export interface Resolution {
  state: GameState;
  outcome: ActionOutcome;
}

export interface ResolveOptions {
  /** Development builds allow debug actions; release builds do not. */
  allowDebug: boolean;
  /** Year-card content from the lore (D31). Without it no card is built. */
  content?: YearContent;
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
  if (action.kind !== 'age_up' && action.kind !== 'year_pick' && cost > state.meta.monthsLeft) {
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
      if (opts.content) {
        for (const f of fadePaths(n.paths, n.age, opts.content))
          changes.push({ path: `character.paths.${f.id}.rank`, before: f.before, after: f.after });
        const cardRng = Rng.stream(state.meta.seed, 'yearcard', action.id);
        n.yearCard = buildYearCard(next, opts.content, cardRng);
        changes.push({
          path: 'character.yearCard',
          before: null,
          after: n.yearCard?.optionIds ?? null,
        });
      }
      break;
    }
    case 'year_pick': {
      const content = opts.content;
      const card = state.character.yearCard;
      if (!content || !card || card.year !== state.meta.currentYear)
        return reject(state, action, 'There is no year card this year.');
      if (card.pickedId) return reject(state, action, 'You have already chosen this year.');
      if (!card.optionIds.includes(action.optionId))
        return reject(state, action, "That option is not on this year's card.");
      const o = content.options.find((x) => x.id === action.optionId);
      if (!o) return reject(state, action, 'That option no longer exists.');
      const why = ineligibleReason(state, content, o);
      if (why) return reject(state, action, `You can't do that now (${why}).`);
      next = structuredClone(state);
      const n = next.character;
      const t = content.file.tuning;
      const rank = pathRank(state, o.paths[0]!);
      const boost = 1 + rank * t.bonus.gainPerRank;
      const parts: string[] = [];
      // Risk first: a bad turn still teaches something, but hurts.
      let hurt = 0;
      let failed = false;
      let riskHit = false;
      const riskBits: string[] = [];
      const realm = realmHere(state);
      if (o.risk) {
        const cut = Math.min(t.bonus.riskCutMax, rank * t.bonus.riskCutPerRank);
        const chance = (o.risk.chance / 100) * (1 - cut);
        const r = rng.next();
        rolls.push({
          label: `risk: ${o.risk.label}`,
          expression: `${Math.round(chance * 100)}%`,
          total: Math.round(r * 100),
        });
        if (r < chance) {
          riskHit = true;
          result = 'partial';
          if (o.risk.health) hurt = rng.int(o.risk.health[0], o.risk.health[1]);
          if (o.risk.fail) failed = true;
          if (o.risk.gold) {
            const loss = rng.int(o.risk.gold[0], o.risk.gold[1]);
            const before = n.money;
            n.money = Math.max(0, before + loss);
            changes.push({ path: 'character.money', before, after: n.money });
            if (n.money !== before) riskBits.push(`you lose ${before - n.money} gold`);
          }
          if (realm && o.risk.name) {
            const before = n.repute[realm] ?? 0;
            n.repute[realm] = Math.max(-100, Math.min(100, before + o.risk.name));
            changes.push({ path: `character.repute.${realm}`, before, after: n.repute[realm] });
            riskBits.push('your name suffers');
          }
          if (realm && o.risk.renown) {
            const before = n.renown[realm] ?? 0;
            n.renown[realm] = Math.max(0, Math.min(100, before + o.risk.renown));
            changes.push({ path: `character.renown.${realm}`, before, after: n.renown[realm] });
          }
        }
      }
      for (const stat of o.gains.stats) {
        if (n.stats[stat] === undefined) continue;
        const roll = rng.roll('1d3');
        rolls.push({ label: stat, expression: roll.expression, total: roll.total });
        const scale = Math.max(1, Math.floor(n.stats[stat] / 10));
        const full = Math.floor(roll.total * scale * boost);
        const gain = failed ? Math.floor(full / 2) : Math.max(1, full);
        if (gain <= 0) continue;
        const before = n.stats[stat];
        n.stats[stat] = before + gain;
        changes.push({ path: `character.stats.${stat}`, before, after: n.stats[stat] });
        parts.push(`${rules.stats.find((x) => x.key === stat)?.name ?? stat} +${gain}`);
      }
      if (o.gains.gold && !(failed && o.gains.gold[0] >= 0)) {
        const gold = Math.floor(rng.int(o.gains.gold[0], o.gains.gold[1]) * boost);
        if (gold !== 0) {
          const before = n.money;
          n.money = Math.max(0, before + gold);
          changes.push({ path: 'character.money', before, after: n.money });
          parts.push(gold > 0 ? `${gold} gold` : `${-gold} gold spent`);
        }
      }
      const g = t.growth;
      o.paths.forEach((p, i) => {
        const r = growPath(n.paths, p, i === 0 ? g.main : g.second, n.age, content);
        changes.push({ path: `character.paths.${p}.rank`, before: r.before, after: r.after });
      });
      const memberName = (id: string) =>
        content.file.memberships.find((m) => m.id === id)?.name ?? id;
      if (!failed && o.gains.joins && n.memberships[o.gains.joins] === undefined) {
        n.memberships[o.gains.joins] = 1;
        changes.push({ path: `character.memberships.${o.gains.joins}`, before: null, after: 1 });
        parts.push(`joined the ${memberName(o.gains.joins)}`);
      }
      const up = o.gains.membershipRankUp;
      if (!failed && up && n.memberships[up] !== undefined) {
        const def = content.file.memberships.find((m) => m.id === up);
        const before = n.memberships[up];
        n.memberships[up] = Math.min(def?.ranks.length ?? before + 1, before + 1);
        if (n.memberships[up] !== before) {
          changes.push({ path: `character.memberships.${up}`, before, after: n.memberships[up] });
          parts.push(`${memberName(up)} rank up`);
        }
      }
      if (!failed && o.gains.socialStep) {
        const ranks = content.file.socialRanks;
        const i = socialIndex(content, n.socialRank);
        // Options never raise you to the top rank; that takes a story event.
        const j = Math.max(0, Math.min(ranks.length - 2, i + o.gains.socialStep));
        if (j !== i && i >= 0) {
          changes.push({ path: 'character.socialRank', before: n.socialRank, after: ranks[j]!.id });
          n.socialRank = ranks[j]!.id;
          parts.push(`now ${ranks[j]!.name}`);
        }
      }
      if (!failed && realm && o.gains.renown) {
        const before = n.renown[realm] ?? 0;
        n.renown[realm] = Math.max(0, Math.min(100, before + o.gains.renown));
        changes.push({ path: `character.renown.${realm}`, before, after: n.renown[realm] });
      }
      if (realm && o.gains.name) {
        const before = n.repute[realm] ?? 0;
        n.repute[realm] = Math.max(-100, Math.min(100, before + o.gains.name));
        changes.push({ path: `character.repute.${realm}`, before, after: n.repute[realm] });
      }
      n.yearCard = { ...card, pickedId: o.id };
      n.yearPicks.push({ age: n.age, optionId: o.id });
      changes.push({ path: 'character.yearCard.pickedId', before: null, after: o.id });
      if (hurt > 0) apply([{ type: 'health_change', amount: -hurt }]);
      summary =
        `This year: ${o.name}.` +
        (parts.length ? ` ${parts.join(', ')}.` : '') +
        (riskHit
          ? ` ${o.risk!.label}${failed ? ': it does not work out' : ''}${
              hurt > 0 ? `${failed ? ',' : ':'} you lose ${hurt} health` : ''
            }${riskBits.length ? `${failed || hurt > 0 ? ',' : ':'} ${riskBits.join(', ')}` : ''}.`
          : '');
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
      monthsUsed: action.kind === 'age_up' || action.kind === 'year_pick' ? 0 : cost,
      rolls,
      changes,
      plainSummary: summary,
    },
  };
}
