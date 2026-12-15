/**
 * The yearly story: one AI call per year that narrates what the engine already
 * decided. The engine's facts go in; prose comes out. The result is stored in the
 * event log as a scene, so a year is narrated (and paid for) only once.
 */
import { z } from 'zod';
import type { EventLogEntry, GameState, Realm } from '@hollow/shared';
import type { MockProvider } from '../ai/mock';

export const YearStorySchema = z.object({
  story: z.string().min(1).max(600),
  mood: z.enum(['grim', 'uneasy', 'quiet', 'hopeful']),
});
export type YearStory = z.infer<typeof YearStorySchema>;

export const YEAR_STORY_SCHEMA_NAME = 'year_story';

/** Plain text used when narration is unavailable, and given to the model as the facts. */
export function plainYearSummary(
  state: GameState,
  events: EventLogEntry[],
  realms: Realm[],
): string {
  const c = state.character;
  const place = c.locationId ? state.places[c.locationId] : undefined;
  const realm = realms.find((r) => r.id === (place?.regionId ?? c.realmId));
  const where = place ? `${place.name}${realm ? `, ${realm.name}` : ''}` : 'an unknown place';
  const head =
    c.age === 0
      ? `${c.name} is born in ${where}, in the year ${state.meta.currentYear}.`
      : `Year ${state.meta.currentYear}. ${c.name} is ${c.age} and lives in ${where}.`;
  const lastYear = events
    .filter((e) => e.year === state.meta.currentYear - 1 && e.kind === 'action')
    .map((e) => e.summary);
  return lastYear.length ? `${head} Last year: ${lastYear.join(' ')}` : head;
}

export function buildYearPrompt(state: GameState, plain: string, realms: Realm[]): string {
  const c = state.character;
  const realm = realms.find((r) => r.id === c.realmId);
  const stats = Object.entries(c.stats)
    .map(([k, v]) => `${k} ${v}`)
    .join(', ');
  return [
    "Job: narrate the start of this year of the character's life in 2-4 sentences, second person.",
    'Only describe what the facts say. Do not invent outcomes, items, money or people with ids.',
    `Character: ${c.name}, age ${c.age}, health ${c.health}, gold ${c.money}.`,
    `Attributes: ${stats}.`,
    realm ? `Realm: ${realm.name} (${realm.type}), patron god ${realm.god}.` : '',
    `Plain summary: ${plain}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Readable mock narration, so the offline game shows something sensible. */
export function registerMockStory(mock: MockProvider): void {
  mock.register(YEAR_STORY_SCHEMA_NAME, (_rng, req) => {
    const plain = /Plain summary: (.*)/.exec(req.prompt)?.[1] ?? 'Another year passes.';
    return { story: `[Mock narration] ${plain}`.slice(0, 600), mood: 'quiet' };
  });
}

// --- The year's pick (year card, D31) ----------------------------------------

/** Narration of what came of the year's pick. Stored once, like the year story. */
export const PickStorySchema = z.object({
  story: z.string().min(1).max(600),
});
export type PickStory = z.infer<typeof PickStorySchema>;
export const PICK_STORY_SCHEMA_NAME = 'pick_story';

export function buildPickPrompt(
  state: GameState,
  pick: { name: string; description: string; paths: string[] },
  facts: string,
  realms: Realm[],
): string {
  const c = state.character;
  const place = c.locationId ? state.places[c.locationId] : undefined;
  const realm = realms.find((r) => r.id === (place?.regionId ?? c.realmId));
  return [
    'Job: narrate how this year went for the character, in 3-5 sentences, second person, past tense.',
    'The year was spent on the choice below. Describe only what the outcome facts say: the gains, the money and any harm.',
    'Do not invent new people with names, items, places, money amounts or lasting consequences.',
    `Character: ${c.name}, age ${c.age}, health ${c.health}, gold ${c.money}.`,
    place
      ? `Place: ${place.name} (${place.kind})${realm ? `, ${realm.name}, patron god ${realm.god}` : ''}.`
      : '',
    `Choice: ${pick.name}.${pick.description ? ` ${pick.description}` : ''} Paths: ${pick.paths.join(', ')}.`,
    `Outcome facts: ${facts}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Readable offline narration for the pick, built only from the facts. */
export function registerMockPickStory(mock: MockProvider): void {
  mock.register(PICK_STORY_SCHEMA_NAME, (_rng, req) => {
    const choice = /Choice: ([^.]*)\./.exec(req.prompt)?.[1] ?? 'the year';
    const facts = /Outcome facts: (.*)/.exec(req.prompt)?.[1] ?? '';
    const hurt = /: you lose (\d+) health/.exec(facts);
    const story =
      `[Mock narration] The year belongs to one thing: ${choice.toLowerCase()}. ` +
      (hurt
        ? `It does not come cheap, and you carry the marks of it into winter. `
        : `Day after day it shapes you, quietly. `) +
      `By the year's end: ${facts.replace(/^This year: [^.]*\.\s*/, '') || 'little has changed.'}`;
    return { story: story.slice(0, 600) };
  });
}
