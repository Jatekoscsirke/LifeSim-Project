import { findOption } from './rewards';
import { seedSuits } from './seeds';
/**
 * The year card (D31, D32). Pure and deterministic: the same state, content
 * and seed always build the same card and resolve the same pick.
 *
 * - Path weights read the whole character (path ranks, attributes, recent
 *   picks, memberships) and give a weight per path, e.g. Craft 1.6, Arcane 1.3.
 *   No class is ever assigned; weights only steer which options are shown.
 * - Options are scored from those weights plus standing, background,
 *   attributes and place, with a seeded random part. The best go on the card,
 *   plus one wildcard from a path the character barely has.
 */
import type {
  GameState,
  PathProgress,
  Rng,
  YearCardState,
  YearContent,
  YearOptionDef,
} from '@hollow/shared';

export interface ScoredOption {
  option: YearOptionDef;
  score: number;
  /** Short reasons for the score, strongest first (shown on the card). */
  reasons: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function here(state: GameState) {
  const id = state.character.locationId;
  return id ? state.places[id] : undefined;
}

/** The realm the character is in now (reputation is kept per realm). */
export function realmHere(state: GameState): string | null {
  return here(state)?.regionId ?? state.character.realmId ?? null;
}

/** The kinds of spot available where the character is. */
export function spotsHere(state: GameState, content: YearContent): Set<string> {
  const place = here(state);
  const spots = new Set<string>(['anywhere']);
  for (const s of content.file.facilities[place?.kind ?? 'other'] ?? []) spots.add(s);
  if (place && place.id === state.character.birthplaceId) spots.add('home');
  return spots;
}

export function socialIndex(content: YearContent, id: string): number {
  return content.file.socialRanks.findIndex((r) => r.id === id);
}

/** honored / infamous / null from the character's standing in the current realm. */
export function nameHere(state: GameState, content: YearContent): 'honored' | 'infamous' | null {
  const realm = realmHere(state);
  const v = realm ? (state.character.repute[realm] ?? 0) : 0;
  const t = content.file.tuning.reputation;
  if (v >= t.honoredFrom) return 'honored';
  if (v < t.infamousBelow) return 'infamous';
  return null;
}

export function renownHere(state: GameState): number {
  const realm = realmHere(state);
  return realm ? (state.character.renown[realm] ?? 0) : 0;
}

export function pathRank(state: GameState, pathId: string): number {
  return Math.floor(state.character.paths[pathId]?.rank ?? 0);
}

/** Why the option can't be offered now, or null if it can. */
export function ineligibleReason(
  state: GameState,
  content: YearContent,
  o: YearOptionDef,
): string | null {
  const c = state.character;
  if (c.age < o.ages.min) return `from age ${o.ages.min}`;
  if (o.ages.max !== null && c.age > o.ages.max) return `up to age ${o.ages.max}`;
  const spots = spotsHere(state, content);
  if (!o.where.some((w) => spots.has(w))) return `not available here`;
  const n = o.needs;
  for (const [p, r] of Object.entries(n.paths))
    if (pathRank(state, p) < r) return `needs ${p} ${r}`;
  const any = Object.entries(n.anyPaths);
  if (any.length > 0 && !any.some(([p, r]) => pathRank(state, p) >= r))
    return `needs ${any.map(([p, r]) => `${p} ${r}`).join(' or ')}`;
  if (n.realms.length > 0 && !n.realms.includes(realmHere(state) ?? '')) return 'not in this realm';
  const mine = socialIndex(content, c.socialRank);
  if (n.socialMin && mine < socialIndex(content, n.socialMin)) return `needs ${n.socialMin}`;
  if (n.socialMax && mine > socialIndex(content, n.socialMax)) return `not for ${c.socialRank}`;
  const isMember = n.memberships.some((m) => c.memberships[m] !== undefined);
  const renownOk = n.renown === undefined || renownHere(state) >= n.renown;
  if (n.either && n.memberships.length > 0 && n.renown !== undefined) {
    if (!isMember && !renownOk) return `needs ${n.memberships.join(' or ')} or renown ${n.renown}`;
  } else {
    if (n.memberships.length > 0 && !isMember) return `needs ${n.memberships.join(' or ')}`;
    if (!renownOk) return `needs renown ${n.renown}`;
  }
  for (const [m, r] of Object.entries(n.membershipRank))
    if ((c.memberships[m] ?? 0) < r) return `needs ${m} rank ${r}`;
  if (n.name && nameHere(state, content) !== n.name) return `needs an ${n.name} name`;
  return null;
}

/**
 * The character's weight for every path (D32). Read from rank, how well the
 * attributes suit the path, recent picks and memberships. 0 = no fit at all.
 */
export function pathWeights(state: GameState, content: YearContent): Record<string, number> {
  const c = state.character;
  const t = content.file.tuning;
  const top = Math.max(1, ...Object.values(c.stats));
  const recentFrom = c.age - t.weight.recentYears;
  const recentPaths = new Set<string>();
  for (const p of c.yearPicks) {
    if (p.age <= recentFrom) continue;
    const def = findOption(content, p.optionId);
    def?.paths.forEach((x) => recentPaths.add(x));
  }
  const memberPaths = new Set<string>();
  for (const m of content.file.memberships)
    if (c.memberships[m.id] !== undefined) m.paths.forEach((p) => memberPaths.add(p));

  const out: Record<string, number> = {};
  for (const path of content.file.paths) {
    const rank = Math.min(t.maxRank, c.paths[path.id]?.rank ?? 0);
    const attrs = path.keyAttributes.map((a) => c.stats[a] ?? 0);
    const fit = attrs.reduce((a, b) => a + b, 0) / attrs.length / top;
    out[path.id] = round2(
      rank * t.weight.perRank +
        fit * t.weight.attributeFit +
        (recentPaths.has(path.id) ? t.weight.recent : 0) +
        (memberPaths.has(path.id) ? t.weight.membership : 0),
    );
  }
  return out;
}

/** The three highest attributes (ties broken by key, so it is stable). */
function topAttributes(state: GameState): Set<string> {
  return new Set(
    Object.entries(state.character.stats)
      .sort(([ak, av], [bk, bv]) => bv - av || ak.localeCompare(bk))
      .slice(0, 3)
      .map(([k]) => k),
  );
}

export function scoreOptions(
  state: GameState,
  content: YearContent,
  rng: Rng,
): { scored: ScoredOption[]; weights: Record<string, number> } {
  const c = state.character;
  const t = content.file.tuning.score;
  const weights = pathWeights(state, content);
  const tops = topAttributes(state);
  const name = nameHere(state, content);
  const pathName = (id: string) => content.file.paths.find((p) => p.id === id)?.name ?? id;
  const lastPick = c.yearPicks.at(-1);
  const recentMain = c.yearPicks
    .slice(c.yearPicks.length - Math.min(t.recentPicks, c.yearPicks.length))
    .map((p) => findOption(content, p.optionId)?.paths[0]);
  const repeats = (path: string) => recentMain.filter((x) => x === path).length;
  const scored: ScoredOption[] = [];
  // Stable order so the random draws line up the same way every time.
  const options = [...content.options].sort((a, b) => a.id.localeCompare(b.id));
  for (const o of options) {
    const random = rng.next() * t.randomMax; // drawn for every option, eligible or not
    if (ineligibleReason(state, content, o)) continue;
    // Big options need time between them: a pilgrimage isn't made every year.
    const rest = t.restYears[content.scenes.options[o.id]?.impact ?? ''] ?? 0;
    if (rest && c.yearPicks.some((p) => p.optionId === o.id && c.age - p.age < rest)) continue;
    const parts: [string, number][] = [];
    o.paths.forEach((p, i) => {
      const w = weights[p] ?? 0;
      const pts = w * t.perWeight * (i === 0 ? 1 : t.secondPathShare);
      // Only a real fit is worth naming as a reason; small weights still count in the score.
      if (pts > 0) parts.push([w >= 0.5 ? `${pathName(p)} ${w.toFixed(1)}` : '', pts]);
    });
    if (o.suits.social.includes(c.socialRank)) parts.push(['your rank', t.socialSuits]);
    const member = [...o.needs.memberships, o.gains.membershipRankUp ?? ''].some(
      (m) => m && c.memberships[m] !== undefined,
    );
    if (member) parts.push(['your membership', t.membership]);
    if (o.suits.name && o.suits.name === name) parts.push([`your ${name} name`, t.reputationSuits]);
    if (c.backgroundId && o.suits.backgrounds.includes(c.backgroundId))
      parts.push(['your background', t.background]);
    const attrHits = o.gains.stats.filter((s) => tops.has(s)).length;
    if (attrHits) parts.push(['your strengths', attrHits * t.topAttribute]);
    // Anywhere and the road are open in every settlement, so they are no reason to pick this place.
    if (!o.where.some((w) => w === 'anywhere' || w === 'road')) parts.push(['this place', t.place]);
    let score = random + parts.reduce((a, [, v]) => a + v, 0);
    if (lastPick?.optionId === o.id) score += t.freshness;
    score += repeats(o.paths[0]!) * t.pathRepeat;
    // Seed traits (D73): options on a path that suits a seed show up a bit more often.
    if (content.seeds && seedSuits(state, content, o.paths[0]!)) {
      score *= content.seeds.tuning.cardFit;
      parts.push(['your nature', 0]);
    }
    parts.sort((a, b) => b[1] - a[1]);
    scored.push({
      option: o,
      score: round2(score),
      reasons: parts
        .map(([r]) => r)
        .filter(Boolean)
        .slice(0, 3),
    });
  }
  scored.sort((a, b) => b.score - a.score || a.option.id.localeCompare(b.option.id));
  return { scored, weights };
}

/** Builds this year's card: the best matches plus one wildcard. Null if nothing fits. */
export function buildYearCard(
  state: GameState,
  content: YearContent,
  rng: Rng,
): YearCardState | null {
  const { scored } = scoreOptions(state, content, rng);
  if (scored.length === 0) return null;
  const size = content.file.tuning.cardSize;
  const maxRank = content.file.tuning.wildcard.maxRank;
  // Wildcard: the best-scoring option whose main path the character barely has.
  const wild = scored.find((s) => pathRank(state, s.option.paths[0]!) <= maxRank);
  const best = scored
    .filter((s) => s !== wild)
    .slice(0, wild ? size - 1 : size)
    .map((s) => s.option.id);
  return {
    year: state.meta.currentYear,
    optionIds: wild ? [...best, wild.option.id] : best,
    wildcardId: wild?.option.id ?? null,
    pickedId: null,
    leadOptionId: null,
  };
}

/** Grows a path by `amount`, up to the highest rank. Scenes decide the amount (D34). */
export function growPath(
  paths: Record<string, PathProgress>,
  pathId: string,
  amount: number,
  age: number,
  content: YearContent,
): { before: number; after: number } {
  const cur = paths[pathId] ?? { rank: 0, peak: 0, lastGrownAge: null };
  const rank = Math.min(content.file.tuning.maxRank, Math.round((cur.rank + amount) * 100) / 100);
  paths[pathId] = { rank, peak: Math.max(cur.peak, rank), lastGrownAge: age };
  return { before: cur.rank, after: rank };
}

/**
 * Fading at each new year: a path not grown for `everyYears` loses `amount`,
 * never below a share of its peak. Returns the paths that changed.
 */
export function fadePaths(
  paths: Record<string, PathProgress>,
  age: number,
  content: YearContent,
): { id: string; before: number; after: number }[] {
  const f = content.file.tuning.fading;
  if (age < f.fromAge) return [];
  const changed: { id: string; before: number; after: number }[] = [];
  for (const id of Object.keys(paths).sort()) {
    const p = paths[id]!;
    const since = age - (p.lastGrownAge ?? Math.max(f.fromAge - f.everyYears, 0));
    if (since <= 0 || since % f.everyYears !== 0) continue;
    const floor = Math.floor(p.peak * f.floorShareOfPeak);
    const after = Math.max(floor, p.rank - f.amount);
    if (after < p.rank) {
      changed.push({ id, before: p.rank, after });
      paths[id] = { ...p, rank: after };
    }
  }
  return changed;
}
