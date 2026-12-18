import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  beatModifiers,
  checkSeeds,
  growSeeds,
  resolveAction,
  rollSeeds,
  scoreOptions,
  seedModifiers,
  seedPovertyStrain,
  seedRest,
  seedWorkPay,
  yearWear,
} from '@hollow/engine';
import { Rng, type GameState, type SceneState } from '@hollow/shared';
import {
  buildSeedPrompt,
  aimedLegend,
  buildSeedQuestionPrompt,
  fitSeedPick,
  plainSeedQuestion,
  reachableLegends,
  guessSeeds,
  importLore,
  LoreImportError,
  plainOmen,
} from '../src';
import { LORE_DIR, setup, tempDir, uid } from './helpers';

const lore = importLore(LORE_DIR);
const content = lore.yearContent;
const file = content.seeds;

function life(seeds: { mode: 'pick'; ids: string[]; omen?: string } | { mode: 'roll' }) {
  const t = setup();
  const s = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed: 'seeds-1',
    seeds,
  });
  return { ...t, state: s, saveId: s.meta.saveId };
}

const STEADY = {
  attribute: 'willpower',
  boldness: 'steady' as const,
  possible: true,
  shift: 0,
  note: '',
  traits: [] as string[],
  certain: false,
  aims: [] as never[],
  pursuesHint: false,
  situations: [] as string[],
};

/** A scene in progress with one risky beat and one quiet beat, nothing played yet. */
function scene(): SceneState {
  return {
    optionId: content.options[0]!.id,
    templateId: 'x',
    year: 1000,
    plan: [
      {
        label: 'A risky moment',
        attributes: ['willpower'],
        fight: false,
        difficulty: 2,
        foe: null,
      },
      {
        label: 'A quiet moment',
        attributes: ['willpower'],
        fight: false,
        difficulty: 0,
        foe: null,
      },
    ],
    results: [],
    setting: null,
    size: 'normal',
    twist: false,
    events: [],
    hint: null,
  };
}

function withSeeds(base: GameState, ids: string[]): GameState {
  const s = structuredClone(base);
  s.character.seeds = ids;
  return s;
}

describe('seed traits: lore (D73)', () => {
  it("loads Dave's 10 seeds, the situations and the legend hints", () => {
    expect(file.seeds.map((s) => s.name)).toEqual([
      'Hungry',
      'Curious',
      'Possessive',
      'Competitive',
      'Imaginative',
      'Attached',
      'Stubborn',
      'Sensitive',
      'Watchful',
      'Restless',
    ]);
    expect(file.tuning.pick).toBe(2);
    expect(file.legends).toHaveLength(36);
  });
  it('every legend can be reached from two seeds, and every seed reaches a legend', () => {
    for (const l of file.legends) expect(l.seeds, l.id).toHaveLength(2);
    for (const s of file.seeds)
      expect(
        file.legends.some((l) => l.seeds.includes(s.id)),
        s.id,
      ).toBe(true);
  });
  it('never names a legend or a god in what reaches the AI', () => {
    const prompt = buildSeedPrompt(file, 'I want to see the world');
    for (const l of file.legends) expect(prompt).not.toMatch(new RegExp(`\\b${l.id}\\b`, 'i'));
    for (const god of ['Astra', 'Cathedral', 'Queen', 'Choir', 'Leviathan', 'Unfinished'])
      expect(prompt).not.toContain(god);
  });
  it('rejects a seed that names a situation that does not exist', () => {
    const dir = tempDir();
    cpSync(LORE_DIR, dir, { recursive: true });
    const f = join(dir, 'seeds.yaml');
    writeFileSync(f, readFileSync(f, 'utf8').replace('up: [personal_goal]', 'up: [nope]'));
    expect(() => importLore(dir)).toThrow(LoreImportError);
    expect(() => importLore(dir)).toThrow(/unknown situation "nope"/);
  });
});

describe('seed traits: birth (D73)', () => {
  it('keeps chosen seeds and the omen, and writes them into the birth line', () => {
    const t = life({ mode: 'pick', ids: ['curious', 'restless'], omen: 'A road with no end.' });
    expect(t.state.character.seeds).toEqual(['curious', 'restless']);
    expect(t.state.character.omen).toBe('A road with no end.');
    expect(t.store.eventLog(t.saveId)[0]!.data.seeds).toEqual(['curious', 'restless']);
  });
  it('rolls 2 different seeds, the same for the same life', () => {
    const a = rollSeeds('life-a', content);
    expect(a).toHaveLength(2);
    expect(new Set(a).size).toBe(2);
    expect(rollSeeds('life-a', content)).toEqual(a);
    const t = life({ mode: 'roll' });
    expect(t.state.character.seeds).toEqual(rollSeeds('seeds-1', content));
  });
  it('refuses the wrong number of seeds, the same seed twice and unknown seeds', () => {
    expect(checkSeeds(['curious'], content)).not.toHaveLength(0);
    expect(checkSeeds(['curious', 'curious'], content)).not.toHaveLength(0);
    expect(checkSeeds(['curious', 'nope'], content)).not.toHaveLength(0);
    expect(() => life({ mode: 'pick', ids: ['curious'] })).toThrow(/Choose exactly 2/);
  });
  it('"Describe it" picks seeds from the list and speaks an omen; the engine checks the pick', async () => {
    const t = setup();
    const r = await t.game.describeSeeds('I want to roam the world and explore, free as the wind.');
    expect(r.seeds).toHaveLength(2);
    expect(r.seeds).toContain('restless');
    expect(r.omen.length).toBeGreaterThan(0);
    // Debug: the legend aimed at is one these seeds reach.
    expect(r.reachable.length).toBeGreaterThan(0);
    expect(r.reachable).toContain(r.aim);
    // The AI names the best-fitting legend; the engine gives that legend's seeds.
    const fenrir = file.legends.findIndex((l) => l.id === 'fenrir') + 1;
    expect(fitSeedPick({ aim: fenrir, omen: 'x' }, content)?.sort()).toEqual([
      'restless',
      'stubborn',
    ]);
    expect(fitSeedPick({ aim: 0, omen: 'x' }, content)).toBeNull();
    expect(fitSeedPick({ aim: 999, omen: 'x' }, content)).toBeNull();
  });
  it('"Answer questions" asks broad to specific, tailored to the answers, then reads fate', async () => {
    const t = setup();
    const q1 = await t.game.seedQuestion([]);
    expect(q1).toMatchObject({ n: 1, total: 5 });
    expect(buildSeedQuestionPrompt(file, [])).toMatch(/question 1 of 5/);
    const answers = [{ question: q1.question, answer: 'I want to wander and explore, free.' }];
    const q2 = await t.game.seedQuestion(answers);
    expect(q2.n).toBe(2);
    // The next question is built on the player's own words, and never names a legend or god.
    const prompt = buildSeedQuestionPrompt(file, answers);
    expect(prompt).toMatch(/wander and explore/);
    expect(prompt).not.toMatch(/fenrir|icarus|astra/i);
    expect(plainSeedQuestion(5)).not.toBe(plainSeedQuestion(1));
    const r = await t.game.answerSeeds(answers);
    expect(r.seeds).toContain('restless');
    expect(r.omen.length).toBeGreaterThan(0);
  });
  it('maps the aim number to a legend only when the chosen seeds reach it', () => {
    const i = file.legends.findIndex((l) => l.id === 'fenrir') + 1;
    expect(aimedLegend(i, ['stubborn', 'restless'], file)).toBe('fenrir');
    expect(aimedLegend(i, ['curious', 'hungry'], file)).toBeNull();
    expect(aimedLegend(999, ['stubborn', 'restless'], file)).toBeNull();
    expect(reachableLegends(['stubborn', 'restless'], file)).toContain('fenrir');
  });
  it('has an offline pick and a plain omen that never names the legend', () => {
    const ids = guessSeeds('I will never give up, and I will endure', file);
    expect(ids).toContain('stubborn');
    const omen = plainOmen(['stubborn', 'restless'], file);
    expect(omen).toMatch(/binding/);
    expect(omen).not.toMatch(/fenrir/i);
  });
});

describe('seed traits: rolls (D73)', () => {
  const base = life({ mode: 'pick', ids: ['curious', 'stubborn'] }).state;
  it('gives the bonus when a seed situation fits, and nothing for other situations', () => {
    expect(seedModifiers(base, content, scene(), ['hidden_thing'])).toEqual([
      { key: 'seed:curious', value: 2 },
    ]);
    expect(seedModifiers(base, content, scene(), ['personal_goal'])).toEqual([]);
    expect(seedModifiers(base, content, scene(), ['made_up'])).toEqual([]);
  });
  it('gives at most one seed bonus per scene', () => {
    const sc = scene();
    sc.results.push({
      reply: 'x',
      attribute: 'willpower',
      boldness: 'steady',
      possible: true,
      roll: 10,
      bonus: 2,
      target: 10,
      shift: 0,
      step: 2,
      note: '',
      mods: [{ key: 'seed:curious', value: 2 }],
    });
    expect(seedModifiers(base, content, sc, ['intimidation'])).toEqual([]);
  });
  it('gives the penalty for a live downside, and nothing for one waiting on a system', () => {
    expect(seedModifiers(base, content, scene(), ['changing_course'])).toEqual([
      { key: 'seed:stubborn:down', value: -2 },
    ]);
    const hungry = withSeeds(base, ['hungry', 'possessive']);
    expect(seedModifiers(hungry, content, scene(), ['backing_away', 'changing_course'])).toEqual(
      [],
    );
  });
  it('adds the seed to the roll, so the odds card and the roll agree', () => {
    const { mods } = beatModifiers(base, content, lore.rules, scene(), {
      ...STEADY,
      situations: ['intimidation'],
    });
    expect(mods).toContainEqual({ key: 'seed:stubborn', value: 2 });
  });
  it('costs Curious a month when it backs away from a dangerous lead', () => {
    const curious = structuredClone(base);
    curious.character.scene = scene();
    const before = curious.meta.monthsLeft;
    const r = resolveAction(
      curious,
      {
        id: uid(),
        kind: 'scene_reply',
        text: 'I back away.',
        intent: { ...STEADY, situations: ['backing_away'] },
      },
      lore.rules,
      { allowDebug: false, content },
    );
    expect(r.state.meta.monthsLeft).toBe(before - 1);
    expect(r.state.character.scene!.results[0]!.mods).toContainEqual({
      key: 'seed:curious:down',
      value: -2,
    });
  });
});

describe('seed traits: growth (D73)', () => {
  const base = life({ mode: 'pick', ids: ['curious', 'stubborn'] }).state;
  const risky = scene().plan[0]!;
  const quiet = scene().plan[1]!;
  const bonus = [{ key: 'seed:curious', value: 2 }];
  it('grows only on a rolled beat with real risk', () => {
    const s = structuredClone(base);
    growSeeds(s, content, quiet, true, bonus, ['hidden_thing'], []);
    growSeeds(s, content, risky, false, bonus, ['hidden_thing'], []);
    expect(s.character.seedGrowth.curious).toBeUndefined();
    growSeeds(s, content, risky, true, bonus, ['hidden_thing'], []);
    expect(s.character.seedGrowth.curious!.points).toBe(1);
  });
  it('stops counting the same situation after 3 times in a row; variety counts again', () => {
    const s = structuredClone(base);
    for (let i = 0; i < 5; i++) growSeeds(s, content, risky, true, bonus, ['hidden_thing'], []);
    expect(s.character.seedGrowth.curious!.points).toBe(3);
    growSeeds(s, content, risky, true, bonus, ['learning'], []);
    expect(s.character.seedGrowth.curious!.points).toBe(4);
  });
  it('a downside never grows a seed', () => {
    const s = structuredClone(base);
    growSeeds(
      s,
      content,
      risky,
      true,
      [{ key: 'seed:stubborn:down', value: -2 }],
      ['changing_course'],
      [],
    );
    expect(s.character.seedGrowth.stubborn).toBeUndefined();
  });
});

describe('seed traits: outside scenes (D73)', () => {
  const base = life({ mode: 'pick', ids: ['curious', 'stubborn'] }).state;
  it('Imaginative earns 1 gold less for work; Restless after 3 years in a row of the same work', () => {
    expect(seedWorkPay(withSeeds(base, ['imaginative', 'curious']), content)).toBe(-1);
    const restless = withSeeds(base, ['restless', 'curious']);
    expect(seedWorkPay(restless, content)).toBe(0);
    restless.character.workYears = 3;
    expect(seedWorkPay(restless, content)).toBe(-1);
  });
  it('counts years in a row with the same work at each new year', () => {
    let s = structuredClone(base);
    const opts = { allowDebug: false, content };
    s = resolveAction(s, { id: uid(), kind: 'age_up' }, lore.rules, opts).state;
    expect(s.character.workYears).toBe(0);
    s.character.age = 16;
    s = resolveAction(s, { id: uid(), kind: 'work' }, lore.rules, opts).state;
    s = resolveAction(s, { id: uid(), kind: 'age_up' }, lore.rules, opts).state;
    expect(s.character.workYears).toBe(1);
  });
  it('Watchful rests 2 worse away from home, not at home', () => {
    const w = withSeeds(base, ['watchful', 'curious']);
    expect(seedRest(w, content)).toBe(0);
    w.character.locationId = Object.keys(w.places).find((id) => id !== w.character.birthplaceId)!;
    expect(seedRest(w, content)).toBe(-2);
  });
  it('Hungry makes poverty wear the body 50% harder', () => {
    const h = withSeeds(base, ['hungry', 'curious']);
    h.character.socialRank = lore.rules.ageing.povertyRanks[0]!;
    expect(seedPovertyStrain(h, content)).toBe(1.5);
    const plain = withSeeds(h, ['curious', 'stubborn']);
    const lived = { worked: false, pickedId: null };
    expect(yearWear(h, lived, lore.rules.ageing, content).hardship).toBeCloseTo(
      yearWear(plain, lived, lore.rules.ageing, content).hardship * 1.5,
    );
  });
  it('options on a seed path score higher on the year card', () => {
    const a = structuredClone(base);
    a.character.age = 20;
    const b = withSeeds(a, ['hungry', 'possessive']);
    const sa = scoreOptions(a, content, Rng.stream('x', 'y', 'z')).scored;
    const sb = scoreOptions(b, content, Rng.stream('x', 'y', 'z')).scored;
    const scholar = sa.find((x) => x.option.paths[0] === 'scholar')!;
    const same = sb.find((x) => x.option.id === scholar.option.id)!;
    expect(scholar.score).toBeCloseTo(same.score * file.tuning.cardFit, 1);
  });
});

describe('seed traits: debug panel (D73)', () => {
  it('sets seeds and growth through a logged action', () => {
    const t = life({ mode: 'pick', ids: ['curious', 'stubborn'] });
    const r = t.game.performPlayerAction(t.saveId, {
      id: uid(),
      kind: 'debug_set',
      set: { seeds: ['hungry', 'watchful'], seedGrowth: { hungry: 7 } },
    });
    expect(r.state.character.seeds).toEqual(['hungry', 'watchful']);
    expect(r.state.character.seedGrowth.hungry!.points).toBe(7);
    const bad = t.game.performPlayerAction(t.saveId, {
      id: uid(),
      kind: 'debug_set',
      set: { seeds: ['nope'] },
    });
    expect(bad.outcome.result).toBe('rejected');
  });
});
