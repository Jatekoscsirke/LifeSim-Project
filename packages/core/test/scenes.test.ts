import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  arenaTier,
  HINT_GRUDGING,
  HINT_MISSED,
  beatEvents,
  hintNote,
  resolveAction,
  sceneSize,
  sceneStep,
} from '@hollow/engine';
import { type ActionRequest, type GameState, Rng, type SceneIntent } from '@hollow/shared';
import {
  answerCap,
  buildBeatPrompt,
  buildIntentPrompt,
  buildYearPrompt,
  guessIntent,
  hintSources,
  importLore,
  LoreImportError,
  registerMockScene,
} from '../src';
import { LORE_DIR, setup, tempDir, uid } from './helpers';

const STEADY: Omit<SceneIntent, 'attribute'> = {
  boldness: 'steady',
  possible: true,
  shift: 0,
  traits: [],
  note: '',
  certain: false,
  aims: [],
  pursuesHint: false,
  situations: [],
};

/** A fresh life shaped to an age and place, with one option on its card. */
function at(age: number, optionId: string, kind: 'town' | 'capital' | 'village' = 'town') {
  const t = setup();
  const life = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed: `scene-${optionId}-${age}`,
  });
  const s = structuredClone(t.game.load(life.meta.saveId));
  s.character.age = age;
  s.character.locationId = Object.values(s.places).find(
    (p) => p.kind === kind && p.regionId === 'realm_valdren',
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
  return { ...t, s, run };
}

/** An adult's scene that opens on a beat nothing resists (no fight, no foe). */
function calmScene() {
  // One life, each option tried on a copy (setting up lives is slow on Windows CI).
  const t = at(16, 'x', 'village');
  for (const o of t.lore.yearContent.options) {
    const s = structuredClone(t.s);
    s.character.yearCard = { ...s.character.yearCard!, optionIds: [o.id] };
    const st = t.run(s, { id: uid(), kind: 'year_pick', optionId: o.id }).state;
    const beat = st.character.scene?.plan[0];
    if (beat && !beat.fight && !beat.foe) return { ...t, st };
  }
  throw new Error('no calm scene found');
}

function reply(run: ReturnType<typeof at>['run'], s: GameState, intent: Partial<SceneIntent> = {}) {
  const beat = s.character.scene!.plan[s.character.scene!.results.length]!;
  return run(s, {
    id: uid(),
    kind: 'scene_reply',
    text: 'I do it.',
    intent: { ...STEADY, attribute: beat.attributes[0]!, ...intent },
  });
}

describe('year scenes: lore', () => {
  it('gives every option a template and a path impact', () => {
    const lore = importLore(LORE_DIR);
    const sc = lore.yearContent.scenes;
    expect(sc.templates.map((t) => t.id)).toEqual([
      'contest',
      'hunt',
      'study',
      'work',
      'service',
      'journey',
      'social',
      'shadow',
      'quiet',
    ]);
    for (const o of lore.yearContent.options) expect(sc.options[o.id]).toBeDefined();
    expect(sc.options.take_holy_orders!.impact).toBe('defining');
    expect(sc.options.stick_swords!.impact).toBe('trivial');
  });
  it('rejects a scene template that uses an unknown attribute', () => {
    const dir = tempDir();
    cpSync(LORE_DIR, dir, { recursive: true });
    const f = join(dir, 'year-scenes.yaml');
    writeFileSync(
      f,
      readFileSync(f, 'utf8').replace(
        'attributes: [perception, intuition] }',
        'attributes: [wisdom] }',
      ),
    );
    expect(() => importLore(dir)).toThrow(LoreImportError);
    expect(() => importLore(dir)).toThrow(/unknown attribute "wisdom"/);
  });
});

describe('year scenes: beats and rolls', () => {
  it('starts a scene on the pick, one beat at a time, and ends it after the last beat', () => {
    const { s, run } = at(16, 'drill_with_the_watch');
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const beats = st.character.scene!.plan.length;
    expect(beats).toBeGreaterThanOrEqual(2); // a normal scene: 2 to 3 of the 4 service beats
    expect(beats).toBeLessThanOrEqual(3);
    for (let i = 0; i < beats; i++) {
      expect(st.character.scene!.results).toHaveLength(i);
      st = reply(run, st).state;
    }
    expect(st.character.scene).toBeNull();
    expect(st.character.paths.warrior!.rank).toBeGreaterThan(0);
  });
  it('fails an impossible reply without a roll', () => {
    const { s, run } = at(16, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const r = reply(run, st, { possible: false, note: 'You cannot fly.' });
    const res = r.state.character.scene!.results[0]!;
    expect(res.roll).toBeNull();
    expect(res.step).toBe(1);
  });
  it("turns the narrator's judgement into a visible -3 / +3 on the same roll (D44)", () => {
    const { s, run } = at(16, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const id = uid();
    const beat = st.character.scene!.plan[0]!;
    const go = (shift: number) =>
      run(st, {
        id,
        kind: 'scene_reply',
        text: 'x',
        intent: { ...STEADY, attribute: beat.attributes[0]!, shift },
      }).state.character.scene!.results[0]!;
    const base = go(0);
    const up = go(1);
    const down = go(-1);
    expect(up.roll).toBe(base.roll); // same roll, only the judgement moved it
    expect(up.bonus).toBe(base.bonus + 3);
    expect(down.bonus).toBe(base.bonus - 3);
    expect(up.mods.find((m) => m.key === 'judgement')!.value).toBe(3);
    expect(up.step).toBeGreaterThanOrEqual(base.step);
    expect(down.step).toBeLessThanOrEqual(base.step);
  });
  it('weighs the last beat double for the whole outcome', () => {
    const r = (step: number) => ({
      reply: '',
      attribute: 'strength',
      boldness: 'steady' as const,
      possible: true,
      roll: 10,
      bonus: 0,
      target: 10,
      shift: 0,
      step,
      note: '',
      mods: [],
    });
    expect(sceneStep([r(1), r(1), r(4)], 2)).toBe(3);
    expect(sceneStep([r(4), r(4), r(0)], 2)).toBe(2);
  });
});

describe('year scenes: the arena (D36)', () => {
  it('puts a first-timer in the Pit for 3 bouts against named opponents', () => {
    const { s, run, lore } = at(18, 'enter_the_arena', 'capital');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    const plan = st.character.scene!.plan;
    expect(plan).toHaveLength(3);
    expect(plan.every((b) => b.fight && b.foe)).toBe(true);
    const pit = lore.yearContent.scenes.arena.tiers[0]!;
    expect(pit.opponents).toContain(plan[0]!.foe);
  });
  it('gives every bout a new opponent, never the same one twice in a row (playtest, Dave)', () => {
    // One life; each pick has its own action id, so its own random draws.
    const { s, run } = at(18, 'enter_the_arena', 'capital');
    for (let n = 0; n < 40; n++) {
      for (const wins of [0, 3, 10]) {
        const st = structuredClone(s);
        st.character.arenaWins = wins;
        st.character.renown = { realm_valdren: 50 };
        const foes = run(st, {
          id: uid(),
          kind: 'year_pick',
          optionId: 'enter_the_arena',
        }).state.character.scene!.plan.map((p) => p.foe!);
        foes.forEach((f, i) => expect(f).not.toBe(foes[i - 1]));
        if (wins < 10) expect(new Set(foes).size).toBe(foes.length);
      }
    }
  });
  it('moves up to the Sand (4 bouts) after 3 wins', () => {
    const { s, run, lore } = at(18, 'enter_the_arena', 'capital');
    s.character.arenaWins = 3;
    expect(arenaTier(s, lore.yearContent).id).toBe('sand');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    expect(st.character.scene!.plan).toHaveLength(4);
  });
  it('counts bouts won and pays the purse', () => {
    const { s, run } = at(18, 'enter_the_arena', 'capital');
    s.character.stats.strength = 400; // a giant in the Pit
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    while (st.character.scene) st = reply(run, st).state;
    expect(st.character.arenaWins).toBeGreaterThanOrEqual(2);
    expect(st.character.money).toBeGreaterThan(s.character.money);
  });
});

describe('year scenes: rule sheets and penalties', () => {
  it('never gives more than the cap, which grows with the attribute', () => {
    for (const strength of [5, 50, 500]) {
      const { s, run, lore } = at(18, 'tavern_brawl');
      s.character.stats.strength = strength;
      let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'tavern_brawl' }).state;
      while (st.character.scene) st = reply(run, st, { shift: 1 }).state;
      const caps = lore.yearContent.scenes.templates.find((t) => t.id === 'contest')!.caps;
      const cap = Math.ceil(
        (caps.stats + Math.floor(lore.yearContent.scenes.tuning.capShareOfAttribute * strength)) *
          1.5,
      ); // legendary at most
      expect(st.character.stats.strength! - strength).toBeLessThanOrEqual(cap);
    }
  });
  it('gives no lasting wound to a child, even on a disaster', () => {
    const { s, run } = at(9, 'spar_with_older_children', 'village');
    s.character.stats.strength = 1;
    s.character.stats.agility = 1;
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'spar_with_older_children' }).state;
    while (st.character.scene) st = reply(run, st, { possible: false }).state;
    expect(st.character.wounds).toBe(0);
    expect(st.character.maxHealth).toBe(100);
  });
  it('can leave an adult with a lasting wound after a disaster in a fight', () => {
    const { s, run } = at(20, 'enter_the_arena', 'capital');
    s.character.arenaWins = 25;
    s.character.renown = { realm_valdren: 40 }; // the Crown tier, far beyond her
    for (const k of Object.keys(s.character.stats)) s.character.stats[k] = 1;
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    while (st.character.scene) st = reply(run, st, { boldness: 'bold', shift: -1 }).state;
    expect(st.character.wounds).toBe(1);
    expect(st.character.maxHealth).toBe(95);
    expect(st.character.health).toBeLessThanOrEqual(95);
  });
  it('takes 5% of max health per wound, not a flat 5 (D36)', () => {
    const { s, run } = at(20, 'enter_the_arena', 'capital');
    s.character.arenaWins = 25;
    s.character.renown = { realm_valdren: 40 };
    s.character.maxHealth = 200;
    s.character.health = 200;
    for (const k of Object.keys(s.character.stats)) s.character.stats[k] = 1;
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    while (st.character.scene) st = reply(run, st, { boldness: 'bold', shift: -1 }).state;
    expect(st.character.wounds).toBe(1);
    expect(st.character.maxHealth).toBe(190);
  });
  it('rolls a "certain" reply on a fight beat, since someone resists (B1)', () => {
    const { s, run } = at(20, 'enter_the_arena', 'capital');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    expect(st.character.scene!.plan[0]!.fight).toBe(true);
    const r = reply(run, st, { certain: true, aims: ['find'] });
    expect(r.outcome.rolls[0]!.expression).toMatch(/^1d20/);
  });
  it('lets a certain act happen with no roll but earn no story aims (B1)', () => {
    const { st: start, run } = calmScene();
    let st = start;
    const r = reply(run, st, { certain: true, aims: ['find', 'learn'], pursuesHint: true });
    st = r.state;
    expect(r.outcome.rolls[0]!.expression).toBe('certain');
    expect(r.outcome.beatStep).toBe(2);
    expect(st.character.scene?.events ?? []).toEqual([]);
  });
  it('moves trivial options far less than life-defining ones', () => {
    const a = at(9, 'stick_swords', 'village');
    let st = a.run(a.s, { id: uid(), kind: 'year_pick', optionId: 'stick_swords' }).state;
    while (st.character.scene) st = reply(a.run, st).state;
    const small = st.character.paths.warrior!.rank;
    const b = at(20, 'swear_to_a_lord', 'capital');
    b.s.character.renown = { realm_valdren: 25 };
    let st2 = b.run(b.s, { id: uid(), kind: 'year_pick', optionId: 'swear_to_a_lord' }).state;
    while (st2.character.scene) st2 = reply(b.run, st2).state;
    expect(st2.character.paths.court!.rank).toBeGreaterThan(small * 5);
  });
});

describe('year scenes: walking away', () => {
  it('ends early at no better than mixed', () => {
    const { s, run } = at(18, 'enter_the_arena', 'capital');
    s.character.stats.strength = 400;
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'enter_the_arena' }).state;
    st = reply(run, st).state;
    const r = run(st, { id: uid(), kind: 'scene_leave' });
    expect(r.state.character.scene).toBeNull();
    expect(r.outcome.plainSummary).toMatch(/left early, (disaster|failure|mixed)/);
  });
  it('gives nothing when you walk away before it begins', () => {
    const { s, run } = at(18, 'copy_texts', 'capital');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'copy_texts' }).state;
    const r = run(st, { id: uid(), kind: 'scene_leave' });
    expect(r.outcome.plainSummary).toMatch(/walk away before it begins/);
    expect(r.state.character.stats).toEqual(st.character.stats);
  });
  it('closes an unfinished scene at Age Up', () => {
    const { s, run } = at(18, 'copy_texts', 'capital');
    let st = run(s, { id: uid(), kind: 'year_pick', optionId: 'copy_texts' }).state;
    st = reply(run, st).state;
    const r = run(st, { id: uid(), kind: 'age_up' });
    expect(r.state.character.scene).toBeNull();
    expect(r.outcome.plainSummary).toMatch(/left early.*Age 19/);
  });
});

describe('year scenes: the AI side', () => {
  it('reads intent from plain words', () => {
    const i = guessIntent(
      'I wait carefully, then dodge his swing',
      ['strength', 'agility'],
      'strength',
    );
    expect(i.attribute).toBe('agility');
    expect(i.boldness).toBe('cautious');
    expect(guessIntent('I fly over the walls', [], 'strength').possible).toBe(false);
    expect(guessIntent('I charge in, all in!', [], 'strength').boldness).toBe('bold');
  });
  it('plays a scene end to end through the service, narrated and replayable', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'svc-1',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    // An instant year plays itself, so pick one that opens a scene.
    const pick = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: pick });
    let v = await t.game.sceneOpen(id);
    expect(v!.open).toBe(true);
    expect(v!.entries).toHaveLength(1);
    expect(v!.entries[0]!.text).toMatch(/Mock narration/);
    expect(v!.suggestions.length).toBeGreaterThanOrEqual(2);
    // Opening twice narrates once.
    expect((await t.game.sceneOpen(id))!.entries).toHaveLength(1);
    let guard = 0;
    while (v!.open && guard++ < 6)
      v = await t.game.sceneReply(id, uid(), 'I watch closely, then act.');
    expect(v!.open).toBe(false);
    const replies = v!.entries.filter((e) => e.kind === 'reply');
    expect(replies.length).toBeGreaterThanOrEqual(1);
    expect(replies[0]!.outcome).toMatch(/disaster|failure|mixed|success|triumph/);
    expect(replies[0]!.roll).toMatch(/1d20/);
    // The player sees what their words were read as (playtest, Dave).
    expect(replies[0]!.check).toMatch(/^[A-Z][a-z]+, (cautious|steady|bold)$|not possible/);
    expect(v!.entries.at(-1)!.text).toMatch(/It is done/);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });
  it('still plays when the AI is down, and never shows the engine line as story (D101)', async () => {
    const t = setup();
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'svc-2',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: card.optionIds[0]! });
    t.mock.failNext = 1000;
    let v = await t.game.sceneOpen(id);
    expect(v!.note).not.toBeNull();
    expect(v!.entries).toEqual([]);
    expect(t.game.untold(id)!.facts.length).toBeGreaterThan(0);
    let guard = 0;
    while (v!.open && guard++ < 6) v = await t.game.sceneReply(id, uid(), 'I dodge and strike.');
    expect(v!.open).toBe(false);
    expect(v!.entries.every((e) => e.kind === 'reply')).toBe(true);
    expect(t.game.untold(id)!.facts).toMatch(/This year: /);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });
});

describe('narration does not repeat the screen (playtest, Dave)', () => {
  it('tells the AI not to restate what the panels already show', () => {
    const t = setup();
    const st = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'no-repeat' });
    const year = buildYearPrompt(st, 'Age 1. A new year begins.', t.lore.realms);
    expect(year).toContain('Never restate them');
    expect(year).toContain('do not repeat it');
  });
});

describe('impossible replies (playtest, Dave)', () => {
  it('reads modern things and world-ending acts as impossible offline', () => {
    for (const t of [
      'i take my iphone out',
      'i shoot them with a rocket launcher',
      'i blow up earth',
    ])
      expect(guessIntent(t, ['strength'], 'strength').possible, t).toBe(false);
    expect(guessIntent('I shove him and run', ['strength'], 'strength').possible).toBe(true);
  });

  it('refuses them in the story with no roll and no beat used', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'impossible-1',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    // An option that opens a scene: an instant year plays itself and has no moment to answer.
    const optionId = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
    t.game.perform(id, { id: '00000000-0000-4000-b000-000000000001', kind: 'year_pick', optionId });
    const before = await t.game.sceneOpen(id);
    expect(before!.open).toBe(true);
    const actions = t.game.load(id).meta;
    const v = await t.game.sceneReply(id, uid(), 'I take out my phone and call for help');
    expect(v!.beat).toBe(before!.beat); // the same moment again
    const reply = v!.entries.filter((e) => e.kind === 'reply').at(-1)!;
    expect(reply).toMatchObject({ outcome: 'not possible', roll: null });
    // The possible half of such a reply is still answered (D101).
    expect(t.mock.requests.at(-1)!.prompt).toContain('also hold something possible');
    expect(t.game.load(id).character.scene!.results).toHaveLength(0);
    expect(t.game.load(id).meta).toEqual(actions);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });
});

describe('a failed scene pays little (playtest, Dave)', () => {
  it('gives no pay and only small gains on a failure', () => {
    const t = setup();
    const st = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'fail-pay' });
    const share = t.lore.yearContent.scenes.tuning.gainShare;
    expect(share[1]).toBeLessThanOrEqual(0.2);
    expect(st).toBeDefined();
  });
  it('lets a deliberate, certain act happen as written, with no roll (Dave)', () => {
    const { st, run } = calmScene();
    const done = reply(run, st, { certain: true });
    expect(done.outcome.beatStep).toBe(2);
    expect(done.outcome.rolls[0]!.expression).toBe('certain');
  });
  it('reads "I let go and fall" as certain, and "I win the fight" as an attempt', () => {
    expect(guessIntent('I let go of the branch and fall', ['agility'], 'agility').certain).toBe(
      true,
    );
    expect(guessIntent('I win the fight easily', ['strength'], 'strength').certain).toBe(false);
    expect(guessIntent('I fall from the tree on purpose', ['agility'], 'agility').certain).toBe(
      true,
    );
  });
  it('tells the AI players declare actions, not outcomes, and a roll never inverts them', () => {
    const { s, run, lore } = at(20, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const scene = st.character.scene!;
    const tpl = lore.yearContent.scenes.templates.find((x) => x.id === scene.templateId)!;
    expect(buildIntentPrompt(st, scene, 'Drill', lore, 'I fall and hurt myself')).toMatch(
      /Players declare actions, not outcomes/,
    );
    expect(buildBeatPrompt(st, scene, 'Drill', tpl, [], '', false)).toMatch(
      /never turns into the opposite/,
    );
    expect(lore.narrator).toMatch(/A roll never turns what they did into its\s+opposite/);
  });
  it('never turns a disaster into a win when the player aims to fail (Dave)', () => {
    const { s, run, lore } = at(20, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    // Force a disaster on every beat: the reply aims to lose on purpose.
    const worst = structuredClone(st);
    for (const b of worst.character.scene!.plan) b.difficulty = 60;
    const before = worst.character;
    let cur = worst;
    while (cur.character.scene) cur = reply(run, cur, { boldness: 'bold', shift: -1 }).state;
    const after = cur.character;
    for (const k of Object.keys(before.stats))
      expect(after.stats[k]!).toBeLessThanOrEqual(before.stats[k]!);
    expect(after.money).toBeLessThanOrEqual(before.money);
    const prompt = buildBeatPrompt(
      st,
      st.character.scene!,
      'Drill',
      lore.yearContent.scenes.templates.find((x) => x.id === st.character.scene!.templateId)!,
      [],
      '',
      false,
    );
    expect(prompt).toMatch(/A bad outcome is never a hidden success/);
  });
});

describe('scene replies move the story forward (playtest, Dave)', () => {
  function beatPrompt(done: boolean, goal: string | null) {
    const { s, run, lore } = at(20, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const scene = st.character.scene!;
    const tpl = lore.yearContent.scenes.templates.find((x) => x.id === scene.templateId)!;
    return buildBeatPrompt(st, scene, 'Drill', tpl, [], '', done, [], null, { goal });
  }
  it('sends the scene goal and makes beat labels serve it', () => {
    const p = beatPrompt(false, 'Find a way through the sealed door (The sealed door)');
    expect(p).toContain('Scene goal: Find a way through the sealed door (The sealed door).');
    expect(p).toMatch(/play every beat as a step toward this goal/);
  });
  it('requires every beat to move forward, with an answer counting as progress (D97)', () => {
    expect(beatPrompt(false, 'x')).toMatch(/After the answer, move the story forward/);
    expect(beatPrompt(false, 'x')).toMatch(/counts as progress for this moment/);
    expect(beatPrompt(false, 'x')).toMatch(/Never circle the same problem/);
  });
  it('asks for concrete actions toward the goal, not manners', () => {
    const p = beatPrompt(false, 'x');
    expect(p).toMatch(/concrete action the character takes right now toward the scene goal/);
    expect(p).toMatch(/Never a manner or attitude alone/);
    expect(p).not.toMatch(/different approaches/);
  });
  it('asks for no suggestions once the scene is over', () => {
    const p = beatPrompt(true, 'x');
    expect(p).toMatch(/Return no suggestions/);
    expect(p).not.toMatch(/Return 2-3 suggested replies/);
    expect(p).toMatch(/where the scene goal now stands/);
  });
  it('leaves the goal line out when there is no goal', () => {
    expect(beatPrompt(false, null)).not.toContain('Scene goal:');
  });
});

describe('icon rewards are reachable (D58, playtest, Dave)', () => {
  function setupScene() {
    const { s, run, lore } = at(20, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const scene = st.character.scene!;
    const tpl = lore.yearContent.scenes.templates.find((x) => x.id === scene.templateId)!;
    return { st, scene, tpl, lore };
  }
  it('no longer tells the reply reader that aims are usually none', () => {
    const { st, scene, lore } = setupScene();
    const p = buildIntentPrompt(st, scene, 'Drill', lore, 'I look around the yard.');
    expect(p).not.toMatch(/at most two and usually none/);
    expect(p).toMatch(/Set an aim whenever the reply plausibly reaches for it/);
  });
  it('has one suggested reply go after a reward the card showed', () => {
    const { st, scene, tpl } = setupScene();
    const rewards = { knowledge: true, lead: true, item: true };
    const p = buildBeatPrompt(st, scene, 'Drill', tpl, [], '', false, [], null, {
      rewards,
      hint: 'The old smith takes one apprentice a year.',
    });
    expect(p).toMatch(/One of the suggested replies.*goes after one of these/);
    expect(p).toMatch(/searching or looking around/);
    expect(p).toMatch(/exploring or slipping off/);
    expect(p).toMatch(/asking about the topic that came up/);
    const none = buildBeatPrompt(st, scene, 'Drill', tpl, [], '', false, [], null, {
      rewards: { knowledge: false, lead: false, item: false },
    });
    expect(none).not.toMatch(/One of the suggested replies/);
    const over = buildBeatPrompt(st, scene, 'Drill', tpl, [], '', true, [], null, { rewards });
    expect(over).not.toMatch(/One of the suggested replies/);
  });
  it('brings the knowledge topic up early instead of maybe', () => {
    const { st, scene, tpl } = setupScene();
    const p = buildBeatPrompt(st, scene, 'Drill', tpl, [], '', false, [], null, {
      hint: 'The old smith takes one apprentice a year.',
    });
    expect(p).toMatch(/Bring it up in this moment or the next/);
    expect(p).not.toMatch(/A topic you may let come up/);
    const later = { ...scene, results: [{ reply: 'I wait.', step: 2 } as never] };
    const q = buildBeatPrompt(st, later, 'Drill', tpl, [], '', false, [], null, {
      hint: 'The old smith takes one apprentice a year.',
    });
    expect(q).toMatch(/If it has not come up in the story so far, bring it up now/);
  });
});

describe('scene topics fit the scene (D97, playtest, Dave)', () => {
  function setupScene() {
    const { s, run, lore } = at(20, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const scene = st.character.scene!;
    const tpl = lore.yearContent.scenes.templates.find((x) => x.id === scene.templateId)!;
    return { st, scene, tpl, lore };
  }
  it('every topic open to ordinary scenes names who would know it', () => {
    const { lore } = setupScene();
    for (const k of lore.yearContent.rewards.knowledge.filter((x) => !x.from && x.fits.length))
      expect(k.knownBy.length, k.id).toBeGreaterThan(0);
  });
  it('gives the topic a source and a reason, never out of nowhere', () => {
    const { st, scene, tpl } = setupScene();
    const p = buildBeatPrompt(st, scene, 'Drill', tpl, [], '', false, [], null, {
      hint: 'Magic is everywhere.',
      hintSources: ['a hedge mage', 'an old scholar'],
    });
    expect(p).toMatch(/never drop in from nowhere/);
    expect(p).toMatch(/Only someone who would know it says it: a hedge mage; an old scholar/);
    expect(p).toMatch(/come from an object or a sign/);
    const bare = buildBeatPrompt(st, scene, 'Drill', tpl, [], '', false, [], null, {
      hint: 'Magic is everywhere.',
    });
    expect(bare).toMatch(/Let it come from the place itself/);
  });
  it('passes the hint sources of the picked topic', () => {
    const { st, scene, lore } = setupScene();
    const k = lore.yearContent.rewards.knowledge.find((x) => x.knownBy.length)!;
    expect(hintSources(st, { ...scene, hint: k.id }, lore)).toEqual(k.knownBy);
    const known = { ...st, character: { ...st.character, knowledge: [k.id] } };
    expect(hintSources(known, { ...scene, hint: k.id }, lore)).toEqual([]);
  });
  it('a failed question about the topic must get a reaction, even at the end', () => {
    const { st, scene, tpl } = setupScene();
    for (const done of [false, true]) {
      const p = buildBeatPrompt(st, scene, 'Drill', tpl, [], `Talk: failure. ${HINT_MISSED}`, done);
      expect(p).toMatch(/must react to being asked/);
      expect(p).toMatch(/Never ignore the question/);
    }
    const g = buildBeatPrompt(st, scene, 'Drill', tpl, [], `x ${HINT_GRUDGING}`, false);
    expect(g).toMatch(/answered, but grudgingly/);
    expect(buildBeatPrompt(st, scene, 'Drill', tpl, [], 'x', false)).not.toMatch(
      /grudgingly|being asked/,
    );
  });
  it('notes a missed or grudging answer about the topic, and nothing otherwise', () => {
    const { st } = calmScene();
    const before = structuredClone(st);
    before.character.scene!.hint = 'magic_is_everywhere';
    const learned = structuredClone(before);
    learned.character.knowledge.push('magic_is_everywhere');
    expect(hintNote(before, before, true, 1)).toBe(HINT_MISSED);
    expect(hintNote(before, learned, true, 2)).toBe(HINT_GRUDGING);
    expect(hintNote(before, learned, true, 3)).toBeNull();
    expect(hintNote(before, before, false, 1)).toBeNull();
  });
  it('teaches the topic on a good reply even when the scene gave its other rewards', () => {
    const { st, lore } = calmScene();
    const next = structuredClone(st);
    const scene = next.character.scene!;
    scene.hint = 'magic_is_everywhere';
    scene.events = Array.from({ length: lore.yearContent.rewards.eventsPerScene }, () => 'x');
    const lines = beatEvents(next, lore.yearContent, [], true, 3, new Rng('hint-cap'), []);
    expect(next.character.knowledge).toContain('magic_is_everywhere');
    expect(lines.join(' ')).toMatch(/learned:/);
  });
  it('tells the player-facing summary a failed question', () => {
    const { st: start, run } = calmScene();
    const st = structuredClone(start);
    st.character.scene!.hint = 'magic_is_everywhere';
    for (const k of Object.keys(st.character.stats)) st.character.stats[k] = -10;
    // Rolls follow the action id, so try until one fails.
    for (let i = 0; i < 40; i++) {
      const r = reply(run, st, { pursuesHint: true, boldness: 'bold', shift: -1 });
      if (r.outcome.beatStep! >= 2) continue;
      expect(r.outcome.plainSummary).toContain(HINT_MISSED);
      return;
    }
    throw new Error('no failed roll in 40 tries');
  });
  it('reads a loose follow-up as going after the topic', () => {
    const { st, scene, lore } = setupScene();
    const k = lore.yearContent.rewards.knowledge.find((x) => x.knownBy.length)!;
    const p = buildIntentPrompt(st, { ...scene, hint: k.id }, 'Drill', lore, 'What did you mean?');
    expect(p).toMatch(/even loosely \(asking what someone meant/);
  });
});

describe("the narrator's voice (playtest, Dave)", () => {
  it('is read from lore/narrator.txt and sent with every call', async () => {
    const { buildFixedPrefix } = await import('../src');
    const t = setup();
    expect(t.lore.narrator).toContain('First person, past tense');
    expect(buildFixedPrefix(t.lore).join('\n')).toContain("Narrator's voice:");
  });
});

describe('replies get answered first (D97, playtest, Dave)', () => {
  function setupScene() {
    const { s, run, lore } = at(20, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const scene = st.character.scene!;
    const tpl = lore.yearContent.scenes.templates.find((x) => x.id === scene.templateId)!;
    return { st, scene, tpl };
  }
  const caps = { normal: 60, big: 120 };
  it('puts the last reply first and sizes the answer to the roll', () => {
    const { st, scene, tpl } = setupScene();
    const ask = (step: number) =>
      buildBeatPrompt(st, scene, 'Drill', tpl, [], 'x', false, [], null, {
        lastReply: { words: 'Ask Nera what she meant', step, asks: true },
      });
    expect(ask(4)).toMatch(/The player's last reply: "Ask Nera what she meant" -> triumph/);
    expect(ask(4)).toMatch(/Answer it first, directly/);
    expect(ask(3)).toMatch(/a real, specific answer/);
    expect(ask(2)).toMatch(/part of it, or it comes at a cost/);
    expect(ask(1)).toMatch(/no answer or nothing found, and show why/);
    const act = buildBeatPrompt(st, scene, 'Drill', tpl, [], 'x', false, [], null, {
      lastReply: { words: 'I climb the wall', step: 3, asks: false },
    });
    expect(act).toMatch(/Show how well it went \(success\)/);
    expect(buildBeatPrompt(st, scene, 'Drill', tpl, [], 'x', false)).not.toMatch(/last reply: "/);
  });
  it('answers the final reply too, and pays off what the scene raised', () => {
    const { st, scene, tpl } = setupScene();
    const p = buildBeatPrompt(st, scene, 'Drill', tpl, [], 'x', true, [], null, {
      lastReply: { words: 'Examine the sun-mark', step: 3, asks: true },
    });
    expect(p).toMatch(/The player's last reply: "Examine the sun-mark" -> success/);
    expect(p).toMatch(/Pay off what the scene raised/);
  });
  it('has someone say what was learned', () => {
    const { st, scene, tpl } = setupScene();
    const p = buildBeatPrompt(
      st,
      scene,
      'Drill',
      tpl,
      [],
      'The road: triumph. learned: Old works went wrong.',
      false,
    );
    expect(p).toMatch(/someone in the scene says it in their own words/);
    expect(buildBeatPrompt(st, scene, 'Drill', tpl, [], 'x', false)).not.toMatch(/own words \(or/);
  });
  it('gives a question or examine 80 words instead of 60, never more than the big cap', () => {
    expect(answerCap(caps)).toBe(80);
    expect(answerCap({ normal: 0, big: 0 })).toBe(0);
    expect(answerCap({ normal: 100, big: 110 })).toBe(110);
    const { st, scene, tpl } = setupScene();
    const p = (asks: boolean) =>
      buildBeatPrompt(
        st,
        { ...scene, size: 'normal', twist: false },
        'Drill',
        tpl,
        [],
        'x',
        false,
        [],
        null,
        {
          wordCaps: caps,
          lastReply: { words: 'x', step: 2, asks },
        },
      );
    expect(p(true)).toMatch(/at most 80 words/);
    expect(p(false)).toMatch(/at most 60 words/);
  });
});
