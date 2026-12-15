import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildYearCard,
  fadePaths,
  ineligibleReason,
  pathRank,
  pathWeights,
  resolveAction,
} from '@hollow/engine';
import { Rng, type GameState } from '@hollow/shared';
import { importLore, LoreImportError, registerMockPickStory } from '../src';
import { LORE_DIR, setup, tempDir, uid } from './helpers';

function life(seed = 'card-1') {
  const t = setup();
  const s = t.game.createLife({ name: 'x', characterName: 'Ilse', realmId: 'realm_valdren', seed });
  return { ...t, saveId: s.meta.saveId };
}

/** A state at a given age, in a settlement of the given kind, with chosen paths. */
function shaped(
  base: GameState,
  opts: {
    age: number;
    kind?: 'capital' | 'town' | 'village';
    paths?: Record<string, number>;
    stats?: Record<string, number>;
    memberships?: Record<string, number>;
    socialRank?: string;
  },
): GameState {
  const s = structuredClone(base);
  s.character.age = opts.age;
  const place = Object.values(s.places).find(
    (p) => p.kind === (opts.kind ?? 'capital') && p.regionId === 'realm_valdren',
  )!;
  s.character.locationId = place.id;
  s.character.paths = Object.fromEntries(
    Object.entries(opts.paths ?? {}).map(([k, r]) => [
      k,
      { rank: r, peak: r, lastGrownAge: opts.age },
    ]),
  );
  if (opts.stats) Object.assign(s.character.stats, opts.stats);
  s.character.memberships = opts.memberships ?? {};
  if (opts.socialRank) s.character.socialRank = opts.socialRank;
  return s;
}

describe('year card: lore', () => {
  it('loads the 13 paths, 6 memberships and 60 options', () => {
    const lore = importLore(LORE_DIR);
    expect(lore.yearContent.file.paths).toHaveLength(13);
    expect(lore.yearContent.file.memberships).toHaveLength(6);
    expect(lore.yearContent.options).toHaveLength(60);
  });
  it('rejects an option that points at a path that does not exist', () => {
    const dir = tempDir();
    cpSync(LORE_DIR, dir, { recursive: true });
    const f = join(dir, 'year-options/batch-01.yaml');
    writeFileSync(f, readFileSync(f, 'utf8').replace('paths: [wilds, hearth]', 'paths: [nope]'));
    expect(() => importLore(dir)).toThrow(LoreImportError);
    expect(() => importLore(dir)).toThrow(/unknown path "nope"/);
  });
});

describe('year card: path weights (no classes, D32)', () => {
  it('reads attributes and ranks into a weight per path', () => {
    const { game, lore, saveId } = life();
    const base = game.load(saveId);
    const flat = Object.fromEntries(lore.rules.stats.map((s) => [s.key, 5]));
    const mage = shaped(base, {
      age: 20,
      stats: { ...flat, intellect: 10, willpower: 10 },
      paths: { arcane: 6, craft: 2 },
    });
    const w = pathWeights(mage, lore.yearContent);
    const order = Object.entries(w).sort((a, b) => b[1] - a[1]);
    expect(order[0]![0]).toBe('arcane');
    expect(w.arcane).toBeCloseTo(0.6 + 0.5, 5); // rank 6 x 0.1 + full attribute fit
    expect(w.craft).toBeGreaterThan(w.hearth!);
    // A hybrid fits several paths at once.
    expect(Object.values(w).filter((x) => x >= 0.4).length).toBeGreaterThan(1);
  });
});

describe('year card: building the card', () => {
  it('gives 6 different options after Age Up, all possible here, with one wildcard', () => {
    const { game, saveId } = life();
    for (let i = 0; i < 16; i++) game.perform(saveId, { id: uid(), kind: 'age_up' });
    const view = game.yearCard(saveId);
    expect(view.hasCard).toBe(true);
    expect(view.options).toHaveLength(6);
    expect(new Set(view.options.map((o) => o.id)).size).toBe(6);
    expect(view.options.filter((o) => o.wildcard)).toHaveLength(1);
    const state = game.load(saveId);
    expect(game.load(saveId).meta.monthsLeft).toBe(12);
    const { lore } = setup();
    for (const id of state.character.yearCard!.optionIds) {
      const o = lore.yearContent.options.find((x) => x.id === id)!;
      expect(ineligibleReason(state, lore.yearContent, o)).toBeNull();
    }
  });
  it('gives a child at home a full card from age 3 (childhood batch)', () => {
    const { game, saveId } = life();
    for (let i = 0; i < 3; i++) game.perform(saveId, { id: uid(), kind: 'age_up' });
    const view = game.yearCard(saveId);
    expect(view.options).toHaveLength(6);
  });
  it('builds no card for a baby, since no option fits age 1', () => {
    const { game, saveId } = life();
    game.perform(saveId, { id: uid(), kind: 'age_up' });
    expect(game.yearCard(saveId).hasCard).toBe(false);
  });
  it('is the same card for the same seed and action', () => {
    const { game, lore, saveId } = life();
    const s = shaped(game.load(saveId), { age: 18, paths: { mercenary: 4 } });
    const a = buildYearCard(s, lore.yearContent, Rng.stream('seed', 'yearcard', 'a1'));
    const b = buildYearCard(s, lore.yearContent, Rng.stream('seed', 'yearcard', 'a1'));
    expect(a).toEqual(b);
  });
  it('only offers options whose needs are met (battle mage needs the army and Arcane 4)', () => {
    const { game, lore, saveId } = life();
    const base = game.load(saveId);
    const battleMage = lore.yearContent.options.find((o) => o.id === 'battle_mage')!;
    const civilian = shaped(base, { age: 20, paths: { arcane: 6 } });
    expect(ineligibleReason(civilian, lore.yearContent, battleMage)).toMatch(/army/);
    const soldier = shaped(base, { age: 20, paths: { arcane: 6 }, memberships: { army: 1 } });
    expect(ineligibleReason(soldier, lore.yearContent, battleMage)).toBeNull();
    const noble = shaped(base, { age: 24, paths: { arcane: 6 }, socialRank: 'minor_noble' });
    const lab = lore.yearContent.options.find((o) => o.id === 'fund_a_laboratory')!;
    expect(ineligibleReason(noble, lore.yearContent, lab)).toBeNull();
    const olderSoldier = shaped(base, { age: 24, paths: { arcane: 6 }, memberships: { army: 1 } });
    expect(ineligibleReason(olderSoldier, lore.yearContent, lab)).toMatch(/minor_noble/);
  });
});

describe('year card: the pick', () => {
  it('is free, grows paths (fresh start +2), and can be made once a year', () => {
    const { game, saveId } = life();
    for (let i = 0; i < 14; i++) game.perform(saveId, { id: uid(), kind: 'age_up' });
    const card = game.load(saveId).character.yearCard!;
    const pick = card.optionIds[0]!;
    const r = game.perform(saveId, { id: uid(), kind: 'year_pick', optionId: pick });
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.outcome.monthsUsed).toBe(0);
    expect(r.state.meta.monthsLeft).toBe(12);
    expect(r.state.character.yearCard!.pickedId).toBe(pick);
    expect(r.state.character.yearPicks.at(-1)).toEqual({ age: 14, optionId: pick });
    const { lore } = setup();
    const o = lore.yearContent.options.find((x) => x.id === pick)!;
    expect(r.state.character.paths[o.paths[0]!]!.rank).toBeGreaterThanOrEqual(2);
    const again = game.perform(saveId, {
      id: uid(),
      kind: 'year_pick',
      optionId: card.optionIds[1]!,
    });
    expect(again.outcome.result).toBe('rejected');
    expect(again.outcome.reason).toMatch(/already chosen/);
  });
  it('refuses an option that is not on the card', () => {
    const { game, saveId } = life();
    for (let i = 0; i < 14; i++) game.perform(saveId, { id: uid(), kind: 'age_up' });
    const card = game.load(saveId).character.yearCard!;
    const { lore } = setup();
    const off = lore.yearContent.options.find((o) => !card.optionIds.includes(o.id))!;
    const r = game.perform(saveId, { id: uid(), kind: 'year_pick', optionId: off.id });
    expect(r.outcome.result).toBe('rejected');
  });
  it('a higher path rank gives bigger gains', () => {
    const { game, lore, saveId } = life();
    const base = game.load(saveId);
    const content = lore.yearContent;
    const run = (rank: number) => {
      const s = shaped(base, { age: 20, kind: 'town', paths: { faith: rank } });
      s.character.yearCard = {
        year: s.meta.currentYear,
        optionIds: ['serve_at_the_temple'],
        wildcardId: null,
        pickedId: null,
      };
      const r = resolveAction(
        s,
        {
          id: '00000000-0000-4000-a000-00000000beef',
          kind: 'year_pick',
          optionId: 'serve_at_the_temple',
        },
        lore.rules,
        { allowDebug: false, content },
      );
      return r.state.character.stats.willpower! - s.character.stats.willpower!;
    };
    expect(run(10)).toBeGreaterThan(run(0));
  });
  it('replays exactly, picks included', () => {
    const { game, saveId } = life();
    for (let i = 0; i < 18; i++) {
      game.perform(saveId, { id: uid(), kind: 'age_up' });
      const card = game.load(saveId).character.yearCard;
      if (card)
        game.perform(saveId, { id: uid(), kind: 'year_pick', optionId: card.optionIds[0]! });
    }
    expect(game.verifyReplay(saveId).ok).toBe(true);
  });
});

describe('year card: changing direction (mercenary to priest)', () => {
  it('fades an unused path slowly, never below half its peak', () => {
    const { lore } = setup();
    const paths = { mercenary: { rank: 8, peak: 8, lastGrownAge: 25 } };
    const ranks: number[] = [];
    for (let age = 26; age <= 45; age++) {
      fadePaths(paths, age, lore.yearContent);
      ranks.push(paths.mercenary.rank);
    }
    expect(ranks[2]).toBe(7); // age 28: three years without growth
    expect(ranks.at(-1)).toBe(4); // half of the peak, then it stops
  });
  it('lets a veteran mercenary turn to faith within a few years', () => {
    const { game, lore, saveId } = life();
    const content = lore.yearContent;
    let s = shaped(game.load(saveId), {
      age: 26,
      kind: 'town',
      paths: { mercenary: 8, warrior: 3 },
      stats: { strength: 10, agility: 9 },
    });
    // The year the wildcard opened the door: she seeks the temple's counsel.
    s.character.yearCard = {
      year: s.meta.currentYear,
      optionIds: ['temples_counsel'],
      wildcardId: 'temples_counsel',
      pickedId: null,
    };
    s = resolveAction(
      s,
      {
        id: '00000000-0000-4000-a000-0000000000a1',
        kind: 'year_pick',
        optionId: 'temples_counsel',
      },
      lore.rules,
      { allowDebug: false, content },
    ).state;
    expect(pathRank(s, 'faith')).toBe(2);
    const faithOptions = (card: string[]) =>
      card.filter((id) => content.options.find((o) => o.id === id)!.paths.includes('faith'));
    let shown = 0;
    for (let year = 0; year < 3; year++) {
      s = resolveAction(
        s,
        { id: `00000000-0000-4000-a000-0000000001${year}0`, kind: 'age_up' },
        lore.rules,
        { allowDebug: false, content },
      ).state;
      const card = s.character.yearCard!.optionIds;
      const faith = faithOptions(card);
      shown += faith.length;
      expect(faith.length).toBeGreaterThan(0);
      s = resolveAction(
        s,
        {
          id: `00000000-0000-4000-a000-0000000002${year}0`,
          kind: 'year_pick',
          optionId: faith[0]!,
        },
        lore.rules,
        { allowDebug: false, content },
      ).state;
    }
    expect(shown).toBeGreaterThanOrEqual(3);
    expect(pathRank(s, 'faith')).toBeGreaterThanOrEqual(5);
    const orders = content.options.find((o) => o.id === 'take_holy_orders')!;
    expect(ineligibleReason(s, content, orders)).toBeNull();
    // The past stays: mercenary has faded a little, not vanished.
    expect(pathRank(s, 'mercenary')).toBeGreaterThanOrEqual(4);
  });
});

describe('year card: the narrated outcome', () => {
  it('narrates the pick once from its facts, then returns the stored text', async () => {
    const t = setup();
    registerMockPickStory(t.mock);
    const s = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'n1',
    });
    const id = s.meta.saveId;
    for (let i = 0; i < 12; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    expect(await t.game.pickStory(id)).toBeNull(); // nothing picked yet
    const card = t.game.load(id).character.yearCard!;
    const pickId = uid();
    t.game.perform(id, { id: pickId, kind: 'year_pick', optionId: card.optionIds[0]! });
    const first = await t.game.pickStory(id);
    expect(first!.actionId).toBe(pickId);
    expect(first!.source).not.toBe('plain');
    expect(first!.story).toMatch(/Mock narration/);
    const again = await t.game.pickStory(id);
    expect(again!.source).toBe('stored');
    expect(again!.story).toBe(first!.story.slice(0, 600));
    const scene = t.game.eventLog(id).find((e) => e.data.pickActionId === pickId);
    expect(scene?.kind).toBe('scene');
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });
  it('falls back to the plain facts when the AI fails', async () => {
    const t = setup();
    const s = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'n2',
    });
    const id = s.meta.saveId;
    for (let i = 0; i < 12; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: card.optionIds[0]! });
    t.mock.failNext = 10;
    const r = await t.game.pickStory(id);
    expect(r!.source).toBe('plain');
    expect(r!.story).toMatch(/^This year: /);
  });
});
