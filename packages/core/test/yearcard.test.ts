import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findOption,
  buildYearCard,
  fadePaths,
  scoreOptions,
  ineligibleReason,
  pathRank,
  sceneSize,
  pathWeights,
  resolveAction,
  resolveBeat,
} from '@hollow/engine';
import { Rng, type GameState, type Ruleset, type YearContent } from '@hollow/shared';
import { importLore, LoreImportError } from '../src';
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

const STEADY = {
  boldness: 'steady' as const,
  possible: true,
  shift: 0,
  note: '',
  traits: [] as string[],
  certain: false,
  aims: [] as never[],
  pursuesHint: false,
  situations: [],
};
let idn = 0;
function fixedId(): string {
  idn += 1;
  return `00000000-0000-4000-b000-${idn.toString().padStart(12, '0')}`;
}

/** Picks an option and plays its scene to the end with steady replies on the first attribute. */
function pickAndPlay(s: GameState, optionId: string, rules: Ruleset, content: YearContent) {
  let st = resolveAction(s, { id: fixedId(), kind: 'year_pick', optionId }, rules, {
    allowDebug: false,
    content,
  }).state;
  while (st.character.scene) {
    const beat = st.character.scene.plan[st.character.scene.results.length]!;
    st = resolveAction(
      st,
      {
        id: fixedId(),
        kind: 'scene_reply',
        text: 'I do my best.',
        intent: { ...STEADY, attribute: beat.attributes[0]! },
      },
      rules,
      { allowDebug: false, content },
    ).state;
  }
  return st;
}

describe('year card: lore', () => {
  it('loads the 13 paths, 6 memberships and 164 options', () => {
    const lore = importLore(LORE_DIR);
    expect(lore.yearContent.file.paths).toHaveLength(13);
    expect(lore.yearContent.file.memberships).toHaveLength(6);
    expect(lore.yearContent.options).toHaveLength(164);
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

describe('year card: youth and adult options (D60)', () => {
  const lore = importLore(LORE_DIR);
  const content = lore.yearContent;
  const opt = (id: string) => findOption(content, id)!;
  it('makes every path the main path of exactly 6 adult options', () => {
    const adult = content.options.filter(
      (o) => (o.ages.max === null || o.ages.max >= 18) && o.needs.realms.length === 0,
    );
    for (const p of content.file.paths)
      expect(
        adult.filter((o) => o.paths[0] === p.id).map((o) => o.id),
        p.id,
      ).toHaveLength(6);
  });
  it('fills the gap at 14 and 15 in a village', () => {
    const { game, saveId } = life();
    const s = shaped(game.load(saveId), { age: 14, kind: 'village', socialRank: 'commoner' });
    const open = content.options.filter((o) => ineligibleReason(s, content, o) === null);
    expect(open.length).toBeGreaterThanOrEqual(15);
  });
  it('locks options to the right standing', () => {
    const { game, saveId } = life();
    const base = game.load(saveId);
    const at = (rank: string, age = 20) => {
      const s = shaped(base, { age, kind: 'town', socialRank: rank });
      // The estate is at home: the place the character was born.
      s.character.locationId = s.character.birthplaceId;
      return s;
    };
    expect(ineligibleReason(at('commoner'), content, opt('smuggle_past_the_toll'))).toBeNull();
    expect(ineligibleReason(at('citizen'), content, opt('smuggle_past_the_toll'))).not.toBeNull();
    expect(ineligibleReason(at('citizen'), content, opt('manage_the_estate'))).not.toBeNull();
    expect(ineligibleReason(at('gentry'), content, opt('manage_the_estate'))).toBeNull();
    expect(ineligibleReason(at('citizen', 15), content, opt('page_in_a_noble_house'))).toBeNull();
    expect(
      ineligibleReason(at('citizen', 19), content, opt('page_in_a_noble_house')),
    ).not.toBeNull();
    expect(
      ineligibleReason(at('commoner', 15), content, opt('page_in_a_noble_house')),
    ).not.toBeNull();
  });
  it('gives road options no "this place" bonus, since every settlement has a road', () => {
    const { game, saveId } = life();
    const s = shaped(game.load(saveId), { age: 20, kind: 'town' });
    const score = (where: string[]) => {
      const c = { ...content, options: content.options.map((o) => ({ ...o })) };
      c.options.find((o) => o.id === 'carry_the_post')!.where = where;
      const { scored } = scoreOptions(s, c, Rng.stream('t', 'card', 'road'));
      return scored.find((x) => x.option.id === 'carry_the_post')!.score;
    };
    const place = content.file.tuning.score.place;
    expect(score(['tavern'])).toBeCloseTo(score(['road']) + place, 5);
    expect(score(['anywhere'])).toBeCloseTo(score(['road']), 5);
  });
  it('asks for a path first where the proposal says so, and keeps the garden instant', () => {
    expect(opt('forge_your_masterpiece').needs.paths).toEqual({ craft: 5 });
    expect(opt('teach_village_letters').needs.paths).toEqual({ scholar: 2 });
    expect(sceneSize(content, 'keep_a_garden_and_goat')).toBe('instant');
    expect(opt('lend_money_at_interest').gains.gold).toEqual([-20, 40]);
    expect(opt('build_a_house').gains.gold).toEqual([-40, -15]);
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
    expect(w.arcane).toBeCloseTo(6 * 0.05 + 0.5, 5); // rank 6 x 0.05 + full attribute fit
    expect(w.craft).toBeGreaterThan(w.hearth!);
    // A hybrid fits several paths at once.
    expect(Object.values(w).filter((x) => x >= 0.35).length).toBeGreaterThan(1);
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
  it('is free, starts the scene, and can be made once a year', () => {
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
    expect(r.state.character.scene?.optionId).toBe(pick);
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
  it('a higher path rank gives better results in its scenes', () => {
    const { game, lore, saveId } = life();
    const base = game.load(saveId);
    const content = lore.yearContent;
    const mean = (rank: number) => {
      const s = shaped(base, { age: 20, kind: 'town', paths: { faith: rank } });
      s.character.yearCard = {
        year: s.meta.currentYear,
        optionIds: ['serve_at_the_temple'],
        wildcardId: null,
        pickedId: null,
        leadOptionId: null,
      };
      const started = resolveAction(
        s,
        {
          id: '00000000-0000-4000-b000-0000000000f0',
          kind: 'year_pick',
          optionId: 'serve_at_the_temple',
        },
        lore.rules,
        { allowDebug: false, content },
      ).state;
      const scene = started.character.scene!;
      let total = 0;
      for (let i = 0; i < 60; i++)
        total += resolveBeat(
          started,
          content,
          lore.rules,
          scene,
          'I stand my post.',
          { ...STEADY, attribute: 'willpower' },
          Rng.stream('beats', 'x', String(i)),
        ).step;
      return total / 60;
    };
    expect(mean(10)).toBeGreaterThan(mean(0) + 0.5);
  });
  it('replays exactly, picks and scenes included', () => {
    const { game, saveId } = life();
    for (let i = 0; i < 18; i++) {
      game.perform(saveId, { id: uid(), kind: 'age_up' });
      const card = game.load(saveId).character.yearCard;
      if (!card) continue;
      game.perform(saveId, { id: uid(), kind: 'year_pick', optionId: card.optionIds[0]! });
      // Play some scenes to the end, leave some halfway, leave the rest open for Age Up.
      let st = game.load(saveId);
      while (st.character.scene && i % 3 !== 2) {
        const beat = st.character.scene.plan[st.character.scene.results.length]!;
        game.perform(saveId, {
          id: uid(),
          kind: 'scene_reply',
          text: 'I watch, then strike.',
          intent: {
            ...STEADY,
            attribute: beat.attributes[0]!,
            boldness: i % 2 ? 'bold' : 'steady',
          },
        });
        st = game.load(saveId);
        if (i % 3 === 1 && st.character.scene) {
          game.perform(saveId, { id: uid(), kind: 'scene_leave' });
          st = game.load(saveId);
        }
      }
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
      leadOptionId: null,
    };
    s = pickAndPlay(s, 'temples_counsel', lore.rules, content);
    expect(s.character.paths.faith!.rank).toBeGreaterThan(0);
    const faithOptions = (card: string[]) =>
      card.filter((id) => findOption(content, id)!.paths.includes('faith'));
    let shown = 0;
    let years = 0;
    const orders = content.options.find((o) => o.id === 'take_holy_orders')!;
    while (ineligibleReason(s, content, orders) !== null && years < 10) {
      s = resolveAction(s, { id: fixedId(), kind: 'age_up' }, lore.rules, {
        allowDebug: false,
        content,
      }).state;
      const card = s.character.yearCard!.optionIds;
      const faith = faithOptions(card);
      shown += faith.length;
      expect(faith.length).toBeGreaterThan(0);
      s = pickAndPlay(s, faith[0]!, lore.rules, content);
      years += 1;
    }
    // Turning to faith takes years of choices, not one lucky pick (D34 path impact).
    expect(years).toBeGreaterThanOrEqual(3);
    expect(years).toBeLessThan(10);
    expect(shown).toBeGreaterThanOrEqual(years);
    expect(ineligibleReason(s, content, orders)).toBeNull();
    // The past stays: mercenary has faded a little, not vanished.
    expect(pathRank(s, 'mercenary')).toBeGreaterThanOrEqual(4);
  });
});

describe('year card: balance fix 1 and head starts (D40)', () => {
  it('keeps a big option off the card for its rest years after you pick it', () => {
    const { game, lore, saveId } = life();
    const s = shaped(game.load(saveId), { age: 20, kind: 'village' });
    const ids = (st: GameState) =>
      scoreOptions(st, lore.yearContent, Rng.stream('seed', 'rest', 'x')).scored.map(
        (x) => x.option.id,
      );
    expect(ids(s)).toContain('pilgrimage'); // serious impact: rests 3 years
    s.character.yearPicks = [{ age: 18, optionId: 'pilgrimage' }];
    expect(ids(s)).not.toContain('pilgrimage');
    s.character.yearPicks = [{ age: 17, optionId: 'pilgrimage' }];
    expect(ids(s)).toContain('pilgrimage');
  });

  it('gives every background its approved head start', () => {
    const { lore } = setup();
    const starts = lore.yearContent.file.backgroundStarts;
    for (const b of lore.backgrounds.backgrounds) expect(starts[b.id], b.id).toBeDefined();
    expect(starts.background_arena_raised!.arenaWins).toBe(3);
    expect(starts.background_fallen_noble!.socialRank).toBe('gentry');
    for (let i = 0; i < 6; i++) {
      const t = setup();
      const st = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: `head-${i}` });
      const start = starts[st.character.backgroundId!]!;
      expect(st.character.socialRank).toBe(start.socialRank ?? 'commoner');
      for (const [p, r] of Object.entries(start.paths)) expect(st.character.paths[p]!.rank).toBe(r);
      expect(st.character.arenaWins).toBe(start.arenaWins ?? 0);
    }
  });
});
