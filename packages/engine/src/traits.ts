import type { Effect, Ruleset, Trait } from '@hollow/shared';
import { validateEffect } from './effects';

/**
 * Point value of one effect. Positive = helps the character, negative = hurts.
 * The scale is a first guess, to be tuned in playtests; it only has to rank
 * effects consistently so that a strong upside needs a real downside.
 */
export function effectPoints(effect: Effect): number {
  switch (effect.type) {
    case 'stat_change':
      return effect.amount * 2;
    case 'affinity_change':
      return effect.amount * 3;
    case 'health_change':
      return effect.amount * 0.2;
    case 'money_change':
      return effect.amount / 50;
    case 'add_condition':
      return (
        (effect.condition.kind === 'blessing' ? 3 : effect.condition.kind === 'other' ? 0 : -3) *
        effect.condition.severity
      );
    case 'remove_condition':
      return 1;
    case 'relationship_change':
      return effect.amount / 10;
    case 'npc_reaction':
      return effect.attitude * 2;
    case 'passive_modifier': {
      const scale = effect.target.startsWith('affinity:')
        ? 3
        : effect.target.startsWith('stat:')
          ? 2
          : 10;
      const v =
        effect.op === 'add'
          ? effect.value * scale
          : (effect.value - 1) * 10 * (scale === 10 ? 2 : scale);
      // Conditional modifiers count half: they only act some of the time.
      return effect.when ? v / 2 : v;
    }
    case 'event_trigger':
    case 'set_flag':
    case 'clear_flag':
      return 0;
  }
}

export interface TraitCheck {
  ok: boolean;
  upside: number;
  downside: number;
  net: number;
  problems: string[];
}

/** Checks a trait (owner-written or AI-generated) against the ruleset and point budget. */
export function checkTrait(trait: Trait, rules: Ruleset): TraitCheck {
  const problems: string[] = [];
  for (const e of [...trait.positive, ...trait.negative]) {
    try {
      validateEffect(e, rules);
    } catch (err) {
      problems.push((err as Error).message);
    }
  }
  const upside = trait.positive.reduce((s, e) => s + effectPoints(e), 0);
  const downside = trait.negative.reduce((s, e) => s + effectPoints(e), 0);
  const net = upside + downside;
  if (upside <= 0) problems.push('The upside must help the character.');
  if (downside >= 0) problems.push('Every trait needs a real downside.');
  if (net < rules.traitBudget.min || net > rules.traitBudget.max) {
    problems.push(
      `Net value ${net.toFixed(1)} is outside the budget ${rules.traitBudget.min}..${rules.traitBudget.max}.`,
    );
  }
  return { ok: problems.length === 0, upside, downside, net, problems };
}
