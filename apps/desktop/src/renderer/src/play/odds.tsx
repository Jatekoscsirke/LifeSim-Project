/**
 * Shared odds words: the outcome names and the short odds line shown when hovering a
 * suggested reply. The odds themselves are shown in the roll window (D86).
 */
import type { SceneOddsView } from '../../../shared/api';

export const OUTCOME_NAMES = ['Disaster', 'Failure', 'Mixed', 'Success', 'Triumph'];

export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0';
}

/** One line for a hover: the chances in short form. */
export function oddsLine(v: SceneOddsView): string {
  const head = `${v.attribute}, ${v.boldness} \u00b7 d20 ${signed(v.bonus)} vs ${v.target}`;
  const chances = v.odds.map((p, i) => `${OUTCOME_NAMES[i]} ${p}%`).join(' \u00b7 ');
  return `${head}\n${chances}${v.estimate ? '\n(estimate; your exact odds show when you choose it)' : ''}`;
}
