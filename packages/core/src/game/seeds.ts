/**
 * Seed traits at birth (D73): "Describe it". The player writes what they want
 * from this life; the AI picks seeds from Dave's fixed list and speaks an omen.
 * The engine checks the pick; the omen hints at a legend the seeds can reach
 * without naming it or its god (legend names and gods never reach the AI).
 */
import { z } from 'zod';
import { checkSeeds } from '@hollow/engine';
import type { SeedFile, YearContent } from '@hollow/shared';
import type { MockProvider } from '../ai/mock';

export const SEED_PICK_SCHEMA_NAME = 'seed_pick';

export const SeedPickSchema = z.object({
  seeds: z.array(z.string().min(1).max(40)).min(1).max(4),
  omen: z.string().min(1).max(300),
  /** The number of the possibility the omen hints at (debug only, D73). */
  aim: z.number().int(),
});
export type SeedPick = z.infer<typeof SeedPickSchema>;

/** What the player sees after describing their life. */
export interface SeedOmen {
  seeds: string[];
  omen: string;
  source: 'ai' | 'plain';
  /** Debug only: the legend the omen aimed at, and every legend these seeds can reach. */
  aim: string | null;
  reachable: string[];
}

/** Legends both seeds lead to; the hint numbers count from 1 in lore order. */
export function reachableLegends(ids: string[], file: SeedFile): string[] {
  return file.legends.filter((l) => l.seeds.every((s) => ids.includes(s))).map((l) => l.id);
}

/** The legend behind the AI's aim number, or null when it isn't one these seeds reach. */
export function aimedLegend(aim: number, ids: string[], file: SeedFile): string | null {
  const l = file.legends[aim - 1];
  return l && l.seeds.every((s) => ids.includes(s)) ? l.id : null;
}

export function buildSeedPrompt(file: SeedFile, wish: string): string {
  return [
    'Job: a newborn is given its nature. Read what the player wants from this life and how they want to play it, and pick the seed traits that suit it best.',
    `Pick exactly ${file.tuning.pick} different seeds from this list, by id: ${file.seeds.map((s) => `${s.id} = ${s.name}: ${s.about}`).join('; ')}.`,
    'Then write the omen: 1-2 sentences, like a seer bent over the cradle. Dark and mystical. Hint at the kind of power the chosen seeds could one day grow into, using one of the possibilities below whose seeds are both chosen. Never name a power, a legend or a god, never mention gods at all, and promise nothing.',
    'Set aim to the number of the possibility the omen hints at.',
    `Possibilities (number, the seeds that lead there, the hint): ${file.legends.map((l, i) => `#${i + 1} ${l.seeds.join('+')}: ${l.hint}`).join(' | ')}`,
    `What the player wrote: """${wish.slice(0, 600)}"""`,
  ].join('\n');
}

/** The engine's check of the AI's pick: null when it can't be used. */
export function fitSeedPick(pick: SeedPick, content: YearContent): string[] | null {
  const ids = pick.seeds.map((s) => s.trim().toLowerCase());
  return checkSeeds(ids, content).length ? null : ids;
}

const WORDS: [RegExp, string][] = [
  [/\b(rich|power|ambition|rule|more|everything)\b/, 'hungry'],
  [/\b(learn|know|secret|study|discover|magic)\b/, 'curious'],
  [/\b(mine|protect|keep|treasure|own)\b/, 'possessive'],
  [/\b(best|win|rival|beat|strongest|fight)\b/, 'competitive'],
  [/\b(create|build|invent|craft|art|new)\b/, 'imaginative'],
  [/\b(family|friend|love|together|loyal)\b/, 'attached'],
  [/\b(never give up|endure|stubborn|will|refuse)\b/, 'stubborn'],
  [/\b(heal|help|people|care|kind)\b/, 'sensitive'],
  [/\b(watch|spy|hunt|careful|notice)\b/, 'watchful'],
  [/\b(travel|roam|wander|explore|free|adventure)\b/, 'restless'],
];

/** Offline pick by keywords, and the plain omen used without the AI. */
export function guessSeeds(wish: string, file: SeedFile): string[] {
  const t = wish.toLowerCase();
  const ids = file.seeds.map((s) => s.id);
  const out: string[] = [];
  for (const [re, id] of WORDS)
    if (re.test(t) && ids.includes(id) && !out.includes(id)) out.push(id);
  for (const id of ids) if (out.length < file.tuning.pick && !out.includes(id)) out.push(id);
  return out.slice(0, file.tuning.pick);
}

/** The omen without the AI: the first legend hint the seeds reach, as a plain line. */
export function plainOmen(ids: string[], file: SeedFile): string {
  const legend =
    file.legends.find((l) => l.seeds.every((s) => ids.includes(s))) ??
    file.legends.find((l) => l.seeds.some((s) => ids.includes(s)));
  return legend
    ? `The seer falls quiet, then whispers: one day, perhaps, ${legend.hint}.`
    : 'The seer falls quiet, and says nothing more.';
}

export function registerMockSeeds(mock: MockProvider, file: () => SeedFile): void {
  mock.register(SEED_PICK_SCHEMA_NAME, (_rng, req) => {
    const wish = /What the player wrote: """([\s\S]*?)"""/.exec(req.prompt)?.[1] ?? '';
    const seeds = guessSeeds(wish, file());
    const aim = file().legends.findIndex((l) => l.seeds.every((s) => seeds.includes(s))) + 1;
    return { seeds, omen: `[Mock omen] ${plainOmen(seeds, file())}`.slice(0, 300), aim };
  });
}
