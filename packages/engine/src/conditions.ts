import type { Condition, GameState } from '@hollow/shared';

/** Evaluates a condition against the current state. Pure and deterministic. */
export function evaluateCondition(cond: Condition, state: GameState): boolean {
  const c = state.character;
  switch (cond.type) {
    case 'all':
      return cond.of.every((x) => evaluateCondition(x, state));
    case 'any':
      return cond.of.some((x) => evaluateCondition(x, state));
    case 'not':
      return !evaluateCondition(cond.condition, state);
    case 'age_between':
      return (
        (cond.min === undefined || c.age >= cond.min) &&
        (cond.max === undefined || c.age <= cond.max)
      );
    case 'at_place':
      return c.locationId === cond.placeId;
    case 'in_region': {
      const place = c.locationId ? state.places[c.locationId] : undefined;
      return place?.regionId === cond.regionId;
    }
    case 'npc_alive':
      return state.npcs[cond.npcId]?.alive === true;
    case 'npc_nearby': {
      const npc = state.npcs[cond.npcId];
      return (
        npc !== undefined && npc.alive && npc.locationId !== null && npc.locationId === c.locationId
      );
    }
    case 'has_item':
      return state.items[cond.itemId]?.ownerId === c.id;
    case 'money_at_least':
      return c.money >= cond.amount;
    case 'health_at_least':
      return c.health >= cond.amount;
    case 'months_left_at_least':
      return state.meta.monthsLeft >= cond.months;
    case 'has_trait':
      return c.traits.some((t) => t.traitId === cond.traitId);
    case 'has_condition':
      return c.conditions.some((x) => x.id === cond.conditionId);
    case 'stat_at_least':
      return (c.stats[cond.stat] ?? 0) >= cond.value;
    case 'affinity_at_least':
      return (c.affinities[cond.affinity] ?? 0) >= cond.value;
    case 'knows_fact':
      return state.playerFacts.includes(cond.factId);
    case 'flag_set':
      return c.flags.includes(cond.flag);
  }
}
