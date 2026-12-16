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
    if (scene.events.length >= content.rewards.eventsPerScene) break;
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
