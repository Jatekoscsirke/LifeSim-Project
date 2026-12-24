/**
 * The Journal (D91): the life's open story threads and how the closed ones ended, as the
 * player's character knows them. Built from the thread records and the memories that
 * opened them; nothing here changes the game.
 */
import { findOption } from '@hollow/engine';
import type {
  GameState,
  JournalThreadView,
  JournalView,
  SceneMemory,
  StoryThread,
} from '@hollow/shared';
import type { LoreBible } from '../lore/importer';
import { threadAt, yearsLeft } from './threads';

export function buildJournalView(
  threads: StoryThread[],
  memories: SceneMemory[],
  state: GameState,
  lore: LoreBible,
): JournalView {
  const year = state.meta.currentYear;
  const rewards = lore.yearContent.rewards;
  const rules = lore.rules.threads;
  const all = threads.map((t) => threadAt(t, year, rules)).filter((t) => t.known === 'player');
  const view = (t: StoryThread): JournalThreadView => ({
    id: t.id,
    kind: t.kind,
    text: t.text,
    person: t.person,
    status: t.status,
    year: t.year,
    age: t.age,
    closedYear: t.closedYear,
    yearsLeft: t.status === 'open' ? yearsLeft(t, year, rules) : null,
    from:
      t.from === 'deed'
        ? 'A deed of your own'
        : (findOption(lore.yearContent, t.optionId)?.name ?? t.optionId),
    portraitKey: t.from === 'scene' ? `${t.year}:${t.optionId}` : null,
    remembered: memories.find((m) => m.actionId === t.openedBy)?.summary ?? null,
  });
  return {
    open: all.filter((t) => t.status === 'open').map(view),
    closed: all
      .filter((t) => t.status !== 'open')
      .sort((a, b) => (b.closedYear ?? 0) - (a.closedYear ?? 0))
      .map(view),
    maxOpen: rules.maxOpen,
    fadeYears: rules.fadeYears,
    // Leads and knowledge (D98): the same records the inventory showed before (D46).
    leads: state.character.leads.flatMap((l) => {
      const d = rewards.leads.find((x) => x.id === l.id);
      if (!d) return [];
      const step = Math.min(l.step, d.steps.length - 1);
      return [
        {
          id: l.id,
          name: d.name,
          next: d.steps[step]!,
          step: step + 1,
          steps: d.steps.length,
          opened: l.opened,
          yearsLeft: Math.max(0, rewards.leadRules.fadeYears - (year - l.touched)),
        },
      ];
    }),
    maxLeads: rewards.leadRules.maxOpen,
    leadFadeYears: rewards.leadRules.fadeYears,
    knowledge: state.character.knowledge.flatMap((id) => {
      const k = rewards.knowledge.find((x) => x.id === id);
      if (!k) return [];
      const lead = k.lead ? (rewards.leads.find((x) => x.id === k.lead)?.name ?? null) : null;
      return [{ id: k.id, text: k.text, kind: k.kind, lead }];
    }),
  };
}
