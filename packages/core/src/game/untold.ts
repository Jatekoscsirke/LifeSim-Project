/**
 * A moment whose story never arrived (D101): the action is rolled and saved, but every AI
 * attempt failed. It is read from the event log, so it survives a restart and needs no
 * record of its own. Only the latest moment counts: once the player acts again, the story
 * has moved on.
 */
import type { EventLogEntry, UntoldView } from '@hollow/shared';

export interface Untold extends UntoldView {
  /** Which part of the game tells it: a scene's opening, a scene action or a typed action. */
  from: 'opening' | 'reply' | 'leave' | 'custom';
  actionId: string;
  /** The player's own words, when the action had any. */
  words: string;
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The latest moment, when its story is missing; null when it was told or tells none. */
export function untoldMoment(
  log: EventLogEntry[],
  /** Whether the option an action picked plays as a scene (the only pick with a story). */
  hasScene: (actionId: string) => boolean,
): Untold | null {
  const line = (id: string) => log.find((e) => e.kind === 'action' && e.actionId === id);
  const facts = (id: string) => line(id)?.summary ?? '';
  const told = (job: string, id: string) =>
    log.some((e) => e.data.job === job && e.data.forAction === id);
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i]!;
    if (e.kind === 'scene' && e.data.job === 'scene_reply') {
      const id = text(e.data.replyId);
      if (told('scene', id)) return null;
      return { from: 'reply', actionId: id, words: text(e.data.text), facts: facts(id) };
    }
    if (e.kind === 'scene' && e.data.job === 'custom') {
      const id = text(e.data.forAction);
      // A path picked in words opens its scene, which tells its own story.
      if (line(id)?.data.kind === 'year_pick') continue;
      if (told('custom_story', id)) return null;
      return { from: 'custom', actionId: id, words: text(e.data.text), facts: facts(id) };
    }
    // The year turning is part of the moment that spent it; letting a year pass is a new one.
    if (e.kind === 'year' && e.data.kind !== 'year_end') return null;
    if (e.kind !== 'action' || !e.actionId) continue;
    const id = e.actionId;
    switch (e.data.kind) {
      case 'scene_reply':
      case 'own_deed':
        // Its own words line is in the log too, and answers for it.
        continue;
      case 'scene_leave':
        if (told('scene', id)) return null;
        return { from: 'leave', actionId: id, words: '', facts: e.summary };
      case 'year_pick':
      case 'debug_force_option': {
        // An opening is told once anything of its scene is.
        if (log.slice(i).some((x) => x.data.job === 'scene')) return null;
        if (!hasScene(id)) return null;
        return { from: 'opening', actionId: id, words: '', facts: e.summary };
      }
      default:
        // A typed line that matched a button logs its words right after the action itself.
        return null;
    }
  }
  return null;
}
