/** Year scenes (D46): what a reply's story aims turn into as a beat happens. */
import {
  type AppliedChange,
  type GameState,
  Rng,
  type SceneIntent,
  type YearContent,
} from '@hollow/shared';
import { realizeReward, type RewardKind } from '../rewards';
import { sceneSetup } from './start';

/**
 * Turns what a reply aimed at into rewards as the beat happens (D46). Mixed or
 * better realizes the aim; a disaster while trying to befriend makes an enemy.
 * At most eventsPerScene per scene. Lines go on the scene for the narrator.
 * The scene's own hint is exempt from that cap (D97): it is what the scene set up,
 * so going after it and succeeding always teaches it.
 */
export function beatEvents(
  next: GameState,
  content: YearContent,
  aims: SceneIntent['aims'],
  pursuesHint: boolean,
  step: number,
  rng: Rng,
  changes: AppliedChange[],
): string[] {
  const n = next.character;
  const scene = n.scene;
  if (!scene) return [];
  const setup = sceneSetup(content, scene.optionId);
  if (!setup) return [];
  const ctx = { template: setup.template.id, source: scene.optionId, big: scene.size === 'big' };
  const out: string[] = [];
  // Knowledge is only learned by going after the scene's hint (Dave): asking about some
  // other topic gives nothing, and the hint is never handed over unasked.
  const wants: SceneIntent['aims'] = [...new Set(aims ?? [])]
    .filter((a) => a !== 'learn')
    .slice(0, 2);
  if (pursuesHint && scene.hint && !n.knowledge.includes(scene.hint)) wants.unshift('learn');
  for (const aim of wants) {
    if (aim !== 'learn' && scene.events.length >= content.rewards.eventsPerScene) break;
    const kind: RewardKind | null =
      step >= 2 ? aim : aim === 'befriend' && step === 0 ? 'rival' : null;
    if (!kind) continue;
    const line = realizeReward(
      next,
      content,
      kind,
      aim === 'learn' ? { ...ctx, knowledgeId: scene.hint! } : ctx,
      rng,
      changes,
    );
    if (line) {
      scene.events.push(line);
      out.push(line);
    }
  }
  return out;
}

/** Plain facts for the outcome summary; the narrator's prompt says how to play them. */
export const HINT_MISSED = 'Asked about the topic that came up, but learned nothing more.';
export const HINT_GRUDGING = 'The answer about the topic came grudgingly.';

/**
 * A line for the narrator when the reply went after the scene's hint (D97): a miss
 * must be shown in the story (why they learned nothing), and a mixed result gives
 * it grudgingly. Null when the reply didn't go after the hint, or got a plain answer.
 * Story words only: it changes nothing in the game.
 */
export function hintNote(
  before: GameState,
  after: GameState,
  pursuesHint: boolean,
  step: number,
): string | null {
  const id = before.character.scene?.hint;
  if (!pursuesHint || !id || before.character.knowledge.includes(id)) return null;
  if (!after.character.knowledge.includes(id)) return HINT_MISSED;
  return step === 2 ? HINT_GRUDGING : null;
}
