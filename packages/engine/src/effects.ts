import type { AppliedChange, Effect, GameState, Ruleset } from '@hollow/shared';
import { evaluateCondition } from './conditions';

export class EffectError extends Error {}

function assertKnownStat(rules: Ruleset, stat: string): void {
  if (!rules.stats.some((s) => s.key === stat)) throw new EffectError(`Unknown stat "${stat}"`);
}
function assertKnownAffinity(rules: Ruleset, affinity: string): void {
  if (!rules.affinities.some((a) => a.key === affinity)) {
    throw new EffectError(`Unknown affinity "${affinity}"`);
  }
}

/** Checks an effect only refers to stats, affinities and targets that exist in the ruleset. */
export function validateEffect(effect: Effect, rules: Ruleset): void {
  switch (effect.type) {
    case 'stat_change':
      assertKnownStat(rules, effect.stat);
      break;
    case 'affinity_change':
      assertKnownAffinity(rules, effect.affinity);
      break;
    case 'passive_modifier':
      if (effect.target.startsWith('stat:')) assertKnownStat(rules, effect.target.slice(5));
      if (effect.target.startsWith('affinity:')) assertKnownAffinity(rules, effect.target.slice(9));
      break;
    default:
      break;
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Applies effects to a copy of the state and returns the new state plus the
 * list of changes. The input state is never mutated. Passive modifiers and
 * event triggers are not applied here: they act while their source (a trait,
 * an item) is held. See `passiveModifier`.
 */
export function applyEffects(
  state: GameState,
  effects: readonly Effect[],
  rules: Ruleset,
): { state: GameState; changes: AppliedChange[] } {
  const next = structuredClone(state);
  const c = next.character;
  const changes: AppliedChange[] = [];
  const record = (path: string, before: unknown, after: unknown) => {
    if (JSON.stringify(before) !== JSON.stringify(after)) changes.push({ path, before, after });
  };

  for (const effect of effects) {
    validateEffect(effect, rules);
    switch (effect.type) {
      case 'stat_change': {
        const before = c.stats[effect.stat] ?? 0;
        c.stats[effect.stat] = before + effect.amount;
        record(`character.stats.${effect.stat}`, before, c.stats[effect.stat]);
        break;
      }
      case 'affinity_change': {
        const before = c.affinities[effect.affinity] ?? 0;
        c.affinities[effect.affinity] = Math.max(0, before + effect.amount);
        record(`character.affinities.${effect.affinity}`, before, c.affinities[effect.affinity]);
        break;
      }
      case 'health_change': {
        const before = c.health;
        c.health = clamp(c.health + effect.amount, 0, c.maxHealth ?? 100);
        record('character.health', before, c.health);
        if (c.health === 0 && c.alive) {
          c.alive = false;
          record('character.alive', true, false);
        }
        break;
      }
      case 'money_change': {
        const before = c.money;
        c.money = c.money + effect.amount;
        record('character.money', before, c.money);
        break;
      }
      case 'add_condition': {
        if (!c.conditions.some((x) => x.id === effect.condition.id)) {
          c.conditions.push(effect.condition);
          record(`character.conditions.${effect.condition.id}`, null, effect.condition);
        }
        break;
      }
      case 'remove_condition': {
        const existing = c.conditions.find((x) => x.id === effect.conditionId);
        if (existing) {
          c.conditions = c.conditions.filter((x) => x.id !== effect.conditionId);
          record(`character.conditions.${effect.conditionId}`, existing, null);
        }
        break;
      }
      case 'relationship_change': {
        const npc = next.npcs[effect.npcId];
        if (!npc) throw new EffectError(`Unknown NPC "${effect.npcId}"`);
        const before = structuredClone(npc.relationship);
        npc.relationship.score = clamp(npc.relationship.score + effect.amount, -100, 100);
        npc.relationship.labels = [
          ...npc.relationship.labels.filter((l) => !effect.removeLabels.includes(l)),
          ...effect.addLabels.filter((l) => !npc.relationship.labels.includes(l)),
        ];
        record(`npcs.${effect.npcId}.relationship`, before, npc.relationship);
        break;
      }
      case 'set_flag':
        if (!c.flags.includes(effect.flag)) {
          c.flags.push(effect.flag);
          record(`character.flags.${effect.flag}`, false, true);
        }
        break;
      case 'clear_flag':
        if (c.flags.includes(effect.flag)) {
          c.flags = c.flags.filter((f) => f !== effect.flag);
          record(`character.flags.${effect.flag}`, true, false);
        }
        break;
      case 'npc_reaction':
      case 'event_trigger':
      case 'passive_modifier':
        // Standing effects: they act while their source is held, not when applied.
        break;
    }
  }
  return { state: next, changes };
}

/** All standing effects currently acting on the character (from traits, conditions later, items later). */
export function standingEffects(state: GameState): Effect[] {
  const out: Effect[] = [];
  for (const held of state.character.traits) {
    const trait = state.traits[held.traitId];
    if (!trait) continue;
    out.push(...trait.positive, ...trait.negative);
  }
  return out;
}

/**
 * Applies passive modifiers for `target` to a base value.
 * Adds are summed first, then multipliers are applied.
 */
export function passiveModifier(state: GameState, target: string, base: number): number {
  let add = 0;
  let mul = 1;
  for (const e of standingEffects(state)) {
    if (e.type !== 'passive_modifier' || e.target !== target) continue;
    if (e.when && !evaluateCondition(e.when, state)) continue;
    if (e.op === 'add') add += e.value;
    else mul *= e.value;
  }
  return (base + add) * mul;
}
