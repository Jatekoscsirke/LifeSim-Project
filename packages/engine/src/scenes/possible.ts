/**
 * Reward icons on the year card (D56): which kinds of reward a pick's scene can
 * still give this character if it is played well. Read-only, no rolls: the same
 * pools the scene draws from, checked for anything left.
 */
import type { GameState, YearContent } from '@hollow/shared';
import { fittingRewards, placeKind, sceneSize } from '../rewards';
import { sceneSetup } from './start';

export interface PossibleRewards {
  /** Knowledge: the scene's hint topic, learned by going after it (D51). */
  knowledge: boolean;
  /** A lead: a discovery, a find or knowledge that opens one. */
  lead: boolean;
  /** An item: gear or a pointer from the scene's finds. */
  item: boolean;
}

const NONE: PossibleRewards = { knowledge: false, lead: false, item: false };

export function possibleRewards(
  state: GameState,
  content: YearContent,
  optionId: string,
): PossibleRewards {
  // Instant years have no scene to play, so nothing beyond their gains.
  if (sceneSize(content, optionId) === 'instant') return NONE;
  const setup = sceneSetup(content, optionId);
  if (!setup) return NONE;
  const n = state.character;
  const rw = content.rewards;
  const ctx = { template: setup.template.id, source: optionId };
  const canOpen = (id: string | null | undefined) =>
    Boolean(id) &&
    rw.leads.some((l) => l.id === id && l.minAge <= n.age + 4) &&
    !n.leadsDone.includes(id!) &&
    !n.leads.some((l) => l.id === id);

  const knowledge = fittingRewards(
    content,
    ctx,
    rw.knowledge.filter((k) => k.minAge <= n.age && !n.knowledge.includes(k.id)),
    rw.knowledge,
  );
  const finds = (rw.finds[ctx.template] ?? []).filter(
    (x) =>
      x.minAge <= n.age && !n.items.some((i) => i.name === x.name) && (!x.lead || canOpen(x.lead)),
  );
  const here = placeKind(state);
  const discoveries = fittingRewards(
    content,
    ctx,
    rw.discoveries.filter(
      (d) =>
        d.minAge <= n.age &&
        !n.discoveries.includes(d.id) &&
        (d.from !== undefined || d.where.length === 0 || d.where.includes(here)),
    ),
  );
  return {
    knowledge: knowledge.length > 0,
    lead:
      discoveries.some((d) => canOpen(d.lead)) ||
      finds.some((f) => canOpen(f.lead)) ||
      knowledge.some((k) => canOpen(k.lead)),
    item: finds.length > 0,
  };
}
