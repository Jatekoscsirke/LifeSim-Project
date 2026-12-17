/**
 * Death and epitaph, step 3 (D69): the engine's side. The epithet comes from
 * Dave's table (lore/epitaph.yaml): the first rule whose conditions all hold.
 * Pure: the AI never picks it.
 */
import type { EpithetRule, EpitaphContent, GameState } from '@hollow/shared';

/** The character's highest path and its rank, or null with none. */
export function topPath(state: GameState): { id: string; rank: number } | null {
  let best: { id: string; rank: number } | null = null;
  for (const [id, p] of Object.entries(state.character.paths))
    if (!best || p.rank > best.rank) best = { id, rank: p.rank };
  return best;
}

function fits(rule: EpithetRule, state: GameState): boolean {
  const c = state.character;
  const age = c.death?.age ?? c.age;
  if (rule.diedBefore !== undefined && !(age < rule.diedBefore)) return false;
  if (rule.livedPast !== undefined && !(age > rule.livedPast)) return false;
  if (rule.socialRanks && !rule.socialRanks.includes(c.socialRank)) return false;
  if (rule.arenaWinsAtLeast !== undefined && c.arenaWins < rule.arenaWinsAtLeast) return false;
  if (rule.woundsAtLeast !== undefined && c.wounds < rule.woundsAtLeast) return false;
  if (rule.goldAtLeast !== undefined && c.money < rule.goldAtLeast) return false;
  if (rule.topPath) {
    const top = topPath(state);
    if (!top || top.id !== rule.topPath.id || top.rank < rule.topPath.rankAtLeast) return false;
  }
  return true;
}

/** The epithet the life earned ("the Devout"), or null when no rule fits. */
export function pickEpithet(state: GameState, content: EpitaphContent): string | null {
  return content.epithets.find((r) => fits(r, state))?.title ?? null;
}
