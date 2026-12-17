import { describe, expect, it } from 'vitest';
import {
  beatModifiers,
  beatOdds,
  beatTarget,
  resolveBeat,
  resolveAction,
  sceneSize,
  stepForRoll,
  traitCandidates,
} from '@hollow/engine';
import { Rng, type ActionRequest, type GameState, type SceneIntent } from '@hollow/shared';
import { buildIntentPrompt, registerMockScene } from '../src';
import { setup, uid } from './helpers';

const MARGINS = { disaster: -8, success: 4, triumph: 10 };
const BASE: SceneIntent = {
  attribute: 'strength',
  boldness: 'steady',
  possible: true,
  shift: 0,
  note: '',
  traits: [],
  certain: false,
  aims: [],
  pursuesHint: false,
  situations: [],
};

/** A 17-year-old in a town, mid-scene, with a background and a bloodline. */
function inScene(optionId = 'drill_with_the_watch') {
  const t = setup();
  const life = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed: `odds-${optionId}`,
  });
  const s = structuredClone(t.game.load(life.meta.saveId));
  s.character.age = 17;
  s.character.backgroundId = t.lore.backgrounds.backgrounds[0]!.id;
  s.character.bloodlineId = t.lore.bloodlines.bloodlines[0]!.id;
  s.character.locationId = Object.values(s.places).find(
    (p) => p.kind === 'town' && p.regionId === 'realm_valdren',
  )!.id;
  s.character.yearCard = {
    year: s.meta.currentYear,
    optionIds: [optionId],
    wildcardId: null,
    pickedId: null,
    leadOptionId: null,
  };
  const run = (st: GameState, a: ActionRequest) =>
    resolveAction(st, a, t.lore.rules, { allowDebug: false, content: t.lore.yearContent });
  const st = run(s, { id: uid(), kind: 'year_pick', optionId }).state;
  return { ...t, st, run, saveId: life.meta.saveId };
}

describe('odds before you roll (D44): the math', () => {
  it('adds up to 100% and matches the roll rule face by face', () => {
    for (const boldness of ['cautious', 'steady', 'bold'] as const)
      for (let bonus = -5; bonus <= 25; bonus += 3) {
        const odds = beatOdds(bonus, 15, boldness, MARGINS);
        expect(odds.reduce((a, b) => a + b, 0)).toBe(100);
        const count = [0, 0, 0, 0, 0];
        for (let r = 1; r <= 20; r++) count[stepForRoll(r, bonus, 15, boldness, MARGINS)]! += 5;
        expect(odds).toEqual(count);
      }
  });
  it('never gets worse with a bigger bonus', () => {
    let last = -1;
    for (let bonus = -10; bonus <= 30; bonus++) {
      const o = beatOdds(bonus, 15, 'steady', MARGINS);
      const good = o[3]! + o[4]!;
      expect(good).toBeGreaterThanOrEqual(last);
      last = good;
    }
  });
  it('rolls exactly what the card showed: bonus is the sum of the listed modifiers', () => {
    const { st, lore } = inScene();
    const scene = st.character.scene!;
    const intent: SceneIntent = {
      ...BASE,
      shift: 1,
      traits: [`background:${st.character.backgroundId}`],
    };
    const card = beatModifiers(st, lore.yearContent, lore.rules, scene, intent);
    const r = resolveBeat(
      st,
      lore.yearContent,
      lore.rules,
      scene,
      'x',
      intent,
      Rng.stream('t', 'odds', 'a'),
    );
    expect(r.bonus).toBe(card.bonus);
    expect(r.mods).toEqual(card.mods);
    expect(card.bonus).toBe(card.mods.reduce((a, m) => a + m.value, 0));
    expect(r.target).toBe(beatTarget(st, lore.yearContent, scene));
    expect(r.step).toBe(
      stepForRoll(r.roll!, r.bonus, r.target, 'steady', lore.yearContent.scenes.tuning.margins),
    );
  });
});

describe('odds before you roll (D44): the AI cannot add numbers', () => {
  it("only counts traits the engine offered, at the engine's values", () => {
    const { st, lore } = inScene();
    const scene = st.character.scene!;
    const offered = traitCandidates(st, lore.yearContent).map((t) => t.key);
    expect(offered).toContain(`background:${st.character.backgroundId}`);
    expect(offered).toContain(`bloodline:${st.character.bloodlineId}`);
    const plain = beatModifiers(st, lore.yearContent, lore.rules, scene, BASE).bonus;
    const forged = beatModifiers(st, lore.yearContent, lore.rules, scene, {
      ...BASE,
      traits: [
        'background:background_made_up',
        'judgement',
        '+10',
        'attribute:strength',
        'membership:nope',
      ],
    }).bonus;
    expect(forged).toBe(plain);
    const fair = beatModifiers(st, lore.yearContent, lore.rules, scene, {
      ...BASE,
      traits: [`background:${st.character.backgroundId}`, `bloodline:${st.character.bloodlineId}`],
    }).bonus;
    expect(fair).toBe(plain + 2 + 2);
  });
  it('clamps the judgement to -3 / 0 / +3', () => {
    const { st, lore } = inScene();
    const scene = st.character.scene!;
    const plain = beatModifiers(st, lore.yearContent, lore.rules, scene, BASE).bonus;
    expect(
      beatModifiers(st, lore.yearContent, lore.rules, scene, { ...BASE, shift: 9 }).bonus,
    ).toBe(plain + 3);
    expect(
      beatModifiers(st, lore.yearContent, lore.rules, scene, { ...BASE, shift: -9 }).bonus,
    ).toBe(plain - 3);
  });
  it('takes wounds and low health off physical attributes only', () => {
    const { st, lore } = inScene();
    const scene = st.character.scene!;
    const hurt = structuredClone(st);
    hurt.character.wounds = 2;
    hurt.character.health = 20;
    const body = (s: GameState, attribute: string) =>
      beatModifiers(s, lore.yearContent, lore.rules, scene, { ...BASE, attribute });
    expect(body(hurt, 'strength').bonus).toBe(body(st, 'strength').bonus - 2 - 2);
    expect(body(hurt, 'intellect').bonus).toBe(body(st, 'intellect').bonus);
    expect(body(hurt, 'strength').mods.map((m) => m.key)).toEqual(
      expect.arrayContaining(['wounds', 'low_health']),
    );
  });
  it('replays the same with traits in the intent', () => {
    const { st, run, lore } = inScene();
    const a: ActionRequest = {
      id: uid(),
      kind: 'scene_reply',
      text: 'I use what my father taught me.',
      intent: { ...BASE, shift: 1, traits: [`background:${st.character.backgroundId}`] },
    };
    const one = run(st, a).state.character.scene!.results[0]!;
    const two = run(st, a).state.character.scene!.results[0]!;
    expect(two).toEqual(one);
    void lore;
  });
});

describe('odds before you roll (D44): the service', () => {
  it('gives the AI the full character sheet and the list of traits to pick from', () => {
    const { st, lore } = inScene();
    const p = buildIntentPrompt(st, st.character.scene!, 'Drill', lore, 'I charge.');
    expect(p).toMatch(/Attributes: Strength \d+/);
    expect(p).toContain(`background:${st.character.backgroundId} = `);
    expect(p).toMatch(/Background: .+: /);
    expect(p).toMatch(/Bloodline: .+: /);
  });
  it('shows odds, then rolls with the same reading and stores every modifier on the reply', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'odds-svc',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    // An instant year plays itself, so pick one that opens a scene.
    const pick = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: pick });
    await t.game.sceneOpen(id);
    const actionId = uid();
    const odds = (await t.game.sceneOdds(id, actionId, 'I watch closely, then act.'))!;
    expect(odds.possible).toBe(true);
    expect(odds.odds.reduce((a, b) => a + b, 0)).toBe(100);
    expect(odds.bonus).toBe(odds.mods.reduce((a, m) => a + m.value, 0));
    expect(odds.mods[0]!.label).toMatch(/^[A-Z][a-z]+ \d/);
    const calls = t.game.cost(id).calls;
    const v = await t.game.sceneReply(id, actionId, 'I watch closely, then act.');
    // Rolling after the odds card reads the reply no second time: only the narration is new.
    expect(t.game.cost(id).calls).toBe(calls + 1);
    const r = v!.entries.filter((e) => e.kind === 'reply').at(-1)!;
    expect(r.mods).toEqual(odds.mods);
    expect(r.roll).toContain(`+${odds.bonus} vs ${odds.target}`);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });
  it('gives free offline odds for suggestions', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'odds-sug',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: card.optionIds[0]! });
    const v = await t.game.sceneOpen(id);
    const calls = t.game.cost(id).calls;
    const list = t.game.suggestionOdds(id, v!.suggestions);
    expect(list).toHaveLength(v!.suggestions.length);
    expect(list.every((o) => o.estimate && o.odds.reduce((a, b) => a + b, 0) === 100)).toBe(true);
    expect(t.game.cost(id).calls).toBe(calls);
  });
});
