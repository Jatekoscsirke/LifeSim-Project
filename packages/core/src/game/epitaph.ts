/**
 * Death and epitaph, step 3 (D70): the death screen and the epitaph. The engine
 * builds the fact sheet (epithet, cause, key moments, facts); the AI only writes
 * the chronicle paragraph from it, once, and it is stored in the event log.
 * Without the AI the fallback template from lore/epitaph.yaml is used.
 */
import { z } from 'zod';
import { bodyOf, pathWeights, pickEpithet, seedsOf, topPath } from '@hollow/engine';
import type { DeathView, EventLogEntry, GameState } from '@hollow/shared';
import type { MockProvider } from '../ai/mock';
import type { LoreBible } from '../lore/importer';

export const EpitaphSchema = z.object({ epitaph: z.string().min(1).max(1200) });
export const EPITAPH_SCHEMA_NAME = 'epitaph';

/** How many key moments the death screen and the epitaph use. */
const MOMENTS = 5;

/**
 * The life's key moments from the scored event log (D66): the highest-scoring
 * lines (debug changes and the death itself left out), shown oldest first.
 */
export function keyMoments(log: EventLogEntry[]): { year: number; age: number; text: string }[] {
  const picked = log
    .filter(
      (e) =>
        (e.kind === 'action' || e.kind === 'system') &&
        e.importance >= 4 &&
        !String(e.data.kind ?? '').startsWith('debug') &&
        e.data.kind !== 'last_moment' &&
        !(Array.isArray(e.data.why) && e.data.why.includes('Died')),
    )
    .sort((a, b) => b.importance - a.importance || a.seq - b.seq)
    .slice(0, MOMENTS)
    .sort((a, b) => a.seq - b.seq);
  return picked.map((e) => ({
    year: e.year,
    age: e.age,
    text: e.summary.replace(/^This year: /, '').replace(/^Age \d+\. A new year begins\. ?/, ''),
  }));
}

const placeName = (state: GameState, id: string | null) => (id && state.places[id]?.name) || null;

/** Everything the death screen shows except the chronicle paragraph. */
export function buildDeathFacts(
  state: GameState,
  log: EventLogEntry[],
  lore: LoreBible,
): Omit<DeathView, 'chronicle' | 'source'> {
  const c = state.character;
  const d = c.death!;
  const file = lore.yearContent.file;
  const pathName = (id: string) => file.paths.find((p) => p.id === id)?.name ?? id;
  const paths = Object.entries(c.paths)
    .sort((a, b) => b[1].rank - a[1].rank)
    .slice(0, 3)
    .filter(([, p]) => p.rank > 0)
    .map(([id, p]) => `${pathName(id)} ${Math.round(p.rank * 10) / 10}`);
  const rank = file.socialRanks.find((r) => r.id === c.socialRank)?.name ?? c.socialRank;
  const members = Object.entries(c.memberships).map(([id, r]) => {
    const m = file.memberships.find((x) => x.id === id);
    return m ? `${m.ranks[r - 1] ?? 'member'} of the ${m.name}` : id;
  });
  const facing = d.facing ? lore.epitaph.lastMoment.facings[d.facing] : null;
  const body = bodyOf(state);
  const gap = Math.round(d.bodyAge + body.strain - d.age);
  const weights = pathWeights(state, lore.yearContent);
  const steer = Object.entries(weights).sort((a, b) => b[1] - a[1])[0];
  const top = topPath(state);
  const neverKnew: string[] = [
    gap === 0
      ? 'Their body was exactly as old as they were.'
      : `Their body was ${Math.abs(gap)} years ${gap > 0 ? 'older' : 'younger'} than they were.`,
  ];
  if (steer && steer[1] > 0 && steer[0] !== top?.id)
    neverKnew.push(`Fate was leaning them toward the ${pathName(steer[0])} path.`);
  // Seed traits (D73): which part of their nature had grown the most.
  const grown = seedsOf(state, lore.yearContent)
    .map((s) => ({ s, points: c.seedGrowth[s.id]?.points ?? 0 }))
    .sort((a, b) => b.points - a.points)[0];
  if (grown && grown.points > 0)
    neverKnew.push(
      `Their ${grown.s.name.toLowerCase()} nature had been stirring (${grown.points} times it truly mattered).`,
    );
  return {
    name: c.name,
    epithet: pickEpithet(state, lore.epitaph),
    born: c.birthYear,
    died: d.year,
    age: d.age,
    causeText: d.causeText,
    place: placeName(state, d.placeId),
    birthplace: placeName(state, c.birthplaceId),
    facing: facing ? { label: facing.label, line: facing.line } : null,
    lastWords: d.lastWords,
    keyMoments: keyMoments(log),
    facts: [
      { label: 'Age', value: String(d.age) },
      { label: 'Body age', value: String(Math.round(d.bodyAge)) },
      { label: 'Paths', value: paths.join(', ') || 'none' },
      { label: 'Standing', value: [rank, ...members].join(', ') },
      { label: 'Gold', value: String(c.money) },
      {
        label: 'Nature',
        value:
          seedsOf(state, lore.yearContent)
            .map((s) => s.name)
            .join(', ') || 'none',
      },
      { label: 'Lasting wounds', value: String(c.wounds) },
      { label: 'Arena wins', value: String(c.arenaWins) },
    ],
    neverKnew,
  };
}

/** The epitaph without the AI, from the fallback template in lore/epitaph.yaml. */
export function plainEpitaph(f: Omit<DeathView, 'chronicle' | 'source'>, lore: LoreBible): string {
  const e = lore.epitaph;
  const d = f.facing
    ? Object.values(e.lastMoment.facings).find((x) => x.label === f.facing!.label)
    : undefined;
  const moments = f.keyMoments
    .slice(0, 3)
    .map((m) => `At ${m.age}: ${m.text.replace(/\.$/, '')}.`)
    .join(' ');
  return e.fallback
    .replace('{name}', f.name)
    .replace('{epithet}', f.epithet ? ` ${f.epithet}` : '')
    .replace('{born}', String(f.born))
    .replace('{birthplace}', f.birthplace ?? 'an unknown place')
    .replace('{cause}', f.causeText.charAt(0).toLowerCase() + f.causeText.slice(1))
    .replace('{age}', String(f.age))
    .replace('{place}', f.place ?? 'an unknown place')
    .replace('{moments}', moments)
    .replace('{closing}', d?.closing ?? e.lastMoment.suddenClosing)
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildEpitaphPrompt(
  f: Omit<DeathView, 'chronicle' | 'source'>,
  plain: string,
  lore: LoreBible,
): string {
  return [
    `Job: the epitaph. ${lore.epitaph.tone}`,
    'Use only these facts. Do not add people, places, deeds, items or numbers.',
    `Name: ${f.name}${f.epithet ? `, called ${f.epithet}` : ''}.`,
    `Born ${f.born}${f.birthplace ? ` in ${f.birthplace}` : ''}; ${f.causeText.toLowerCase()} in ${f.died}, aged ${f.age}${f.place ? `, in ${f.place}` : ''}.`,
    ...f.facts.map((x) => `${x.label}: ${x.value}.`),
    f.keyMoments.length
      ? `Key moments, oldest first: ${f.keyMoments.map((m) => `age ${m.age}: ${m.text}`).join(' | ')}`
      : 'Key moments: none of note.',
    f.facing
      ? `They met death ${f.facing.label.toLowerCase()}${f.lastWords ? `. Last words: "${f.lastWords}"` : ''}.`
      : 'Death came suddenly.',
    `Plain version (context only, write your own): ${plain}`,
  ].join('\n');
}

/** Readable mock epitaph, so the offline game shows something sensible. */
export function registerMockEpitaph(mock: MockProvider): void {
  mock.register(EPITAPH_SCHEMA_NAME, (_rng, req) => {
    const plain = /Plain version[^:]*: (.*)/.exec(req.prompt)?.[1] ?? 'A life ended.';
    return { epitaph: `[Mock epitaph] ${plain}`.slice(0, 1200) };
  });
}
