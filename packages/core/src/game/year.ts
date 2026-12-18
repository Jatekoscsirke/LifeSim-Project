/**
 * The yearly story: one AI call per year that narrates what the engine already
 * decided. The engine's facts go in; prose comes out. The result is stored in the
 * event log as a scene, so a year is narrated (and paid for) only once.
 */
import { z } from 'zod';
import type { EventLogEntry, GameState, Realm } from '@hollow/shared';
import type { MockProvider } from '../ai/mock';
import { wordCapLine } from './length';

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

export function buildYearPrompt(
  state: GameState,
  plain: string,
  realms: Realm[],
  nature = '',
  wordCap = 0,
): string {
  const c = state.character;
  const realm = realms.find((r) => r.id === c.realmId);
  const stats = Object.entries(c.stats)
    .map(([k, v]) => `${k} ${v}`)
    .join(', ');
  return [
    "Job: narrate the start of this year of the character's life in 2-4 sentences, first person, past tense, as the character.",
    wordCapLine(wordCap),
    'Only describe what the facts say. Do not invent outcomes, items, money or people with ids.',
    "The player already sees the year, age, health, gold, attributes, place and last year's results on screen. Never restate them; write only what is new: what happens now and how it feels.",
    `Character: ${c.name}, age ${c.age}, health ${c.health}, gold ${c.money}.`,
    `Attributes: ${stats}.`,
    nature ? `${nature} Let it colour how they feel, never name it.` : '',
    c.age === 0 && c.omen ? `The omen spoken over their cradle: "${c.omen}"` : '',
    realm ? `Realm: ${realm.name} (${realm.type}), patron god ${realm.god}.` : '',
    `Plain summary (context only, do not repeat it): ${plain}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Readable mock narration, so the offline game shows something sensible. */
export function registerMockStory(mock: MockProvider): void {
  mock.register(YEAR_STORY_SCHEMA_NAME, (_rng, req) => {
    const plain = /Plain summary[^:]*: (.*)/.exec(req.prompt)?.[1] ?? 'Another year passes.';
    return { story: `[Mock narration] ${plain}`.slice(0, 600), mood: 'quiet' };
  });
}
