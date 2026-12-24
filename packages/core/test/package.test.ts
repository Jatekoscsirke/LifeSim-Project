/**
 * The scene package (D46): sizes, instant years, momentum, rewards shaped by
 * play, story events, finds that matter, leads and knowledge.
 */
import { describe, expect, it } from 'vitest';
import {
  beatModifiers,
  fadeLeads,
  ineligibleReason,
  leadOptionId,
  openLead,
  possibleRewards,
  realizeReward,
  resolveAction,
  sceneSize,
} from '@hollow/engine';
import { Rng, type ActionRequest, type GameState, type SceneIntent } from '@hollow/shared';
import { registerMockScene } from '../src';
import { setup, uid } from './helpers';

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

/** A fresh life at an age and place, with one option on its card. */
function at(age: number, optionId: string, where: 'home' | 'town' = 'town', seed = optionId) {
  const t = setup();
  const life = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed: `pkg-${seed}-${age}`,
  });
  const s = structuredClone(t.game.load(life.meta.saveId));
  s.character.age = age;
  s.character.locationId =
    where === 'home'
      ? s.character.birthplaceId
      : (Object.values(s.places).find((p) => p.kind === 'town' && p.regionId === 'realm_valdren')
          ?.id ?? s.character.birthplaceId);
  s.character.yearCard = {
    year: s.meta.currentYear,
    optionIds: [optionId],
    wildcardId: null,
    pickedId: null,
    leadOptionId: null,
  };
  const run = (st: GameState, a: ActionRequest) =>
    resolveAction(st, a, t.lore.rules, { allowDebug: false, content: t.lore.yearContent });
  return { ...t, s, run, saveId: life.meta.saveId };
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

/** Makes every roll a triumph, so tests can count on good outcomes. */
function mighty(s: GameState): GameState {
  for (const k of Object.keys(s.character.stats)) s.character.stats[k] = 1_000_000;
  return s;
}

describe('scene package: content', () => {
  it('has no junk finds: every find is gold, gear that helps a roll, or a pointer to a lead', () => {
    const { lore } = setup();
    const rw = lore.yearContent.rewards;
    for (const f of [...Object.values(rw.finds).flat(), ...rw.rareFinds])
      expect(Boolean(f.gold || f.helps || f.lead), f.id).toBe(true);
    for (const f of rw.rareFinds) expect(f.helps).toBeTruthy();
  });
  it('sizes options from their impact, with hand-set overrides', () => {
    const { lore } = setup();
    const c = lore.yearContent;
    expect(sceneSize(c, 'help_at_home')).toBe('instant');
    expect(sceneSize(c, 'make_a_friend')).toBe('quiet');
    expect(sceneSize(c, 'hunt_a_bounty')).toBe('big');
    expect(sceneSize(c, leadOptionId('ruined_shrine', 0))).toBe('big');
  });
});

describe('childhood options, batch 3 (approved by Dave 2026-12-16)', () => {
  it('gives every path exactly 6 childhood options (main path, ages 3 to 13)', () => {
    const { lore } = setup();
    const c: Record<string, number> = {};
    // The shared pool: realm options (batch 4) sit on top of it.
    for (const o of lore.yearContent.options)
      if (
        o.needs.realms.length === 0 &&
        o.ages.min <= 13 &&
        (o.ages.max === null || o.ages.max >= 3)
      )
        c[o.paths[0]!] = (c[o.paths[0]!] ?? 0) + 1;
    expect(Object.keys(c)).toHaveLength(13);
    for (const [path, n] of Object.entries(c)) expect(n, path).toBe(6);
  });
  it('locks tutors to gentry and begging to commoners and below', () => {
    const { lore } = setup();
    const find = (id: string) => lore.yearContent.options.find((o) => o.id === id)!;
    const t = at(8, 'private_tutor', 'home');
    const st = structuredClone(t.s);
    st.character.socialRank = 'commoner';
    expect(ineligibleReason(st, lore.yearContent, find('private_tutor'))).not.toBeNull();
    st.character.socialRank = 'gentry';
    expect(ineligibleReason(st, lore.yearContent, find('private_tutor'))).toBeNull();
    expect(ineligibleReason(st, lore.yearContent, find('scavenge_rubbish'))).not.toBeNull();
    st.character.socialRank = 'outcast';
    expect(ineligibleReason(st, lore.yearContent, find('scavenge_rubbish'))).toBeNull();
  });
});

describe('realm childhoods, batch 4 (approved by Dave 2026-12-16)', () => {
  it('gives every realm exactly 3 childhood options', () => {
    const { lore } = setup();
    const c: Record<string, number> = {};
    for (const o of lore.yearContent.options)
      for (const r of o.needs.realms) c[r] = (c[r] ?? 0) + 1;
    expect(Object.keys(c).sort()).toEqual(lore.realms.map((r) => r.id).sort());
    for (const [realm, n] of Object.entries(c)) expect(n, realm).toBe(3);
  });
  it('offers a realm option only while living in that realm', () => {
    const { lore } = setup();
    const find = (id: string) => lore.yearContent.options.find((o) => o.id === id)!;
    const t = at(9, 'squire_for_a_day');
    const st = structuredClone(t.s);
    // Lives in Valdren: Valdren's squire day yes, Aurelith's lecture no.
    expect(ineligibleReason(st, lore.yearContent, find('squire_for_a_day'))).toBeNull();
    expect(ineligibleReason(st, lore.yearContent, find('sneak_into_a_lecture'))).toBe(
      'not in this realm',
    );
    // Moves to Aurelith: it follows the current realm, not the birth realm.
    st.character.locationId = Object.values(st.places).find(
      (p) => p.regionId === 'realm_aurelith' && p.kind === 'town',
    )!.id;
    expect(ineligibleReason(st, lore.yearContent, find('sneak_into_a_lecture'))).toBeNull();
    expect(ineligibleReason(st, lore.yearContent, find('squire_for_a_day'))).toBe(
      'not in this realm',
    );
  });
  it('locks haggling in the depths to Veyrath children of commoner rank or lower', () => {
    const { lore } = setup();
    const o = lore.yearContent.options.find((x) => x.id === 'haggle_in_the_depths')!;
    const t = at(9, 'haggle_in_the_depths');
    const st = structuredClone(t.s);
    st.character.locationId = Object.values(st.places).find(
      (p) => p.regionId === 'realm_veyrath' && p.kind === 'town',
    )!.id;
    st.character.socialRank = 'gentry';
    expect(ineligibleReason(st, lore.yearContent, o)).not.toBeNull();
    st.character.socialRank = 'commoner';
    expect(ineligibleReason(st, lore.yearContent, o)).toBeNull();
  });
});

describe('reward icons on the year card (D56)', () => {
  it('shows nothing for an instant year', () => {
    const t = at(8, 'help_at_home', 'home');
    expect(sceneSize(t.lore.yearContent, 'help_at_home')).toBe('instant');
    expect(possibleRewards(t.s, t.lore.yearContent, 'help_at_home')).toEqual({
      knowledge: false,
      lead: false,
      item: false,
    });
  });
  it('shows knowledge only while something fitting is left to learn', () => {
    const t = at(20, 'drill_with_the_watch');
    const c = t.lore.yearContent;
    const st = structuredClone(t.s);
    expect(possibleRewards(st, c, 'drill_with_the_watch').knowledge).toBe(true);
    st.character.knowledge = c.rewards.knowledge.map((k) => k.id);
    expect(possibleRewards(st, c, 'drill_with_the_watch').knowledge).toBe(false);
  });
  it('shows a lead only while one can still open', () => {
    const t = at(20, 'drill_with_the_watch');
    const c = t.lore.yearContent;
    const st = structuredClone(t.s);
    // A fresh adult: some scene can still open a lead.
    expect(c.options.some((o) => possibleRewards(st, c, o.id).lead)).toBe(true);
    // Every lead done: none can.
    st.character.leadsDone = c.rewards.leads.map((l) => l.id);
    for (const o of c.options) expect(possibleRewards(st, c, o.id).lead, o.id).toBe(false);
  });
  it('shows an item only while a fitting find is left', () => {
    const t = at(20, 'drill_with_the_watch');
    const c = t.lore.yearContent;
    const st = structuredClone(t.s);
    const tpl = c.scenes.options['drill_with_the_watch']!.template;
    const finds = c.rewards.finds[tpl] ?? [];
    expect(possibleRewards(st, c, 'drill_with_the_watch').item).toBe(finds.length > 0);
    st.character.items = finds.map((f, i) => ({
      id: `x${i}`,
      name: f.name,
      about: '',
      year: 0,
      source: 'test',
      rare: false,
      helps: null,
    }));
    expect(possibleRewards(st, c, 'drill_with_the_watch').item).toBe(false);
  });
});

describe('scene package: sizes', () => {
  it('plays an instant year by itself on the pick: no replies, gains at once', () => {
    const { s, run } = at(8, 'help_at_home', 'home');
    const before = s.character.stats.endurance ?? 0;
    const r = run(s, { id: uid(), kind: 'year_pick', optionId: 'help_at_home' });
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.state.character.scene).toBeNull();
    expect(r.state.character.yearCard!.pickedId).toBe('help_at_home');
    expect(r.state.character.stats.endurance ?? 0).toBeGreaterThanOrEqual(before);
  });
  it('never turns a quick year into a twist: it plays itself, as its label says (Dave)', () => {
    for (let i = 0; i < 40; i++) {
      const { s, run } = at(8, 'help_at_home', 'home', `quick${i}`);
      const r = run(s, { id: uid(), kind: 'year_pick', optionId: 'help_at_home' });
      expect(r.state.character.scene).toBeNull();
    }
  });
  it('lets a quiet year still turn into a twist (D46)', () => {
    let seen = false;
    for (let i = 0; i < 60 && !seen; i++) {
      const q = at(8, 'make_a_friend', 'town', `tw${i}`);
      const sq = q.run(q.s, { id: uid(), kind: 'year_pick', optionId: 'make_a_friend' }).state
        .character.scene!;
      if (sq.twist) {
        seen = true;
        expect(sq.size).toBe('normal');
      }
    }
    expect(seen).toBe(true);
  });
  it('gives a quiet year one beat and a big year three to five', () => {
    for (let i = 0; i < 8; i++) {
      const q = at(8, 'make_a_friend', 'town', `q${i}`);
      const sq = q.run(q.s, { id: uid(), kind: 'year_pick', optionId: 'make_a_friend' }).state
        .character.scene!;
      if (!sq.twist) expect(sq.plan).toHaveLength(1);
      else expect(sq.plan.length).toBeGreaterThanOrEqual(2);
    }
    const b = at(20, leadOptionId('ruined_shrine', 0));
    b.s.character.leads = [{ id: 'ruined_shrine', step: 0, opened: 0, touched: 0 }];
    const sb = b.run(b.s, {
      id: uid(),
      kind: 'year_pick',
      optionId: leadOptionId('ruined_shrine', 0),
    }).state.character.scene!;
    expect(sb.size).toBe('big');
    expect(sb.plan.length).toBeGreaterThanOrEqual(3);
  });
});

describe('scene package: momentum and gear', () => {
  it('carries a triumph into the next roll, and a disaster against it', () => {
    const { s, run, lore } = at(20, leadOptionId('ruined_shrine', 0));
    s.character.leads = [{ id: 'ruined_shrine', step: 0, opened: 0, touched: 0 }];
    const st = run(s, {
      id: uid(),
      kind: 'year_pick',
      optionId: leadOptionId('ruined_shrine', 0),
    }).state;
    const scene = st.character.scene!;
    const intent = { ...STEADY, attribute: scene.plan[0]!.attributes[0]! };
    const base = scene.results.length === 0;
    expect(base).toBe(true);
    const fake = (step: number) => ({
      ...scene,
      results: [
        {
          reply: 'x',
          attribute: intent.attribute,
          boldness: 'steady' as const,
          roll: 10,
          bonus: 0,
          target: 10,
          shift: 0,
          step,
          note: '',
          possible: true,
          mods: [],
        },
      ],
    });
    const mods = (step: number) =>
      beatModifiers(st, lore.yearContent, lore.rules, fake(step) as typeof scene, intent).mods;
    expect(mods(4).find((m) => m.key === 'momentum')!.value).toBe(2);
    expect(mods(0).find((m) => m.key === 'momentum')!.value).toBe(-2);
    expect(mods(2).find((m) => m.key === 'momentum')).toBeUndefined();
  });
  it('gives gear +1 to rolls with the attribute it helps, rare gear +2', () => {
    const { s, run, lore } = at(16, 'drill_with_the_watch');
    const st = run(s, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const scene = st.character.scene!;
    const attribute = scene.plan[0]!.attributes[0]!;
    st.character.items = [
      {
        id: 'tool',
        name: 'a tool',
        about: '',
        year: 0,
        source: 'x',
        rare: false,
        helps: attribute,
      },
    ];
    const intent = { ...STEADY, attribute };
    const m1 = beatModifiers(st, lore.yearContent, lore.rules, scene, intent).mods;
    expect(m1.find((m) => m.key === 'item:tool')!.value).toBe(1);
    st.character.items[0]!.rare = true;
    const m2 = beatModifiers(st, lore.yearContent, lore.rules, scene, intent).mods;
    expect(m2.find((m) => m.key === 'item:tool')!.value).toBe(2);
  });
});

describe('scene package: rewards shaped by play', () => {
  it('turns what a reply aims at into something real, within the cap per scene', () => {
    const { s, run } = at(16, 'drill_with_the_watch');
    let st = run(mighty(s), {
      id: uid(),
      kind: 'year_pick',
      optionId: 'drill_with_the_watch',
    }).state;
    const before = st.character.items.length + st.character.money;
    st = reply(run, st, { aims: ['find'] }).state;
    const after = st.character.items.length + st.character.money;
    const events = st.character.scene?.events ?? [];
    // The scene may already have closed on its last beat; the summary then lists the find.
    expect(after).toBeGreaterThan(before);
    expect(events.length).toBeLessThanOrEqual(3);
  });
  it('gives a normal scene that goes well one real thing even when nothing was aimed at', () => {
    const { s, run } = at(16, 'drill_with_the_watch');
    let st = run(mighty(s), {
      id: uid(),
      kind: 'year_pick',
      optionId: 'drill_with_the_watch',
    }).state;
    const c0 = structuredClone(st.character);
    while (st.character.scene) st = reply(run, st).state;
    const c = st.character;
    const gotSomething =
      c.items.length > c0.items.length ||
      c.knowledge.length > c0.knowledge.length ||
      c.discoveries.length > c0.discoveries.length ||
      c.leads.length > c0.leads.length ||
      c.money > c0.money ||
      c.hooks.length > c0.hooks.length;
    expect(gotSomething).toBe(true);
  });
  it('sends most stat gains to the attribute you actually used', () => {
    const { s, run } = at(16, 'drill_with_the_watch');
    let st = run(mighty(s), {
      id: uid(),
      kind: 'year_pick',
      optionId: 'drill_with_the_watch',
    }).state;
    const used = 'charisma';
    const before = st.character.stats[used]!;
    while (st.character.scene) st = reply(run, st, { attribute: used }).state;
    expect(st.character.stats[used]!).toBeGreaterThan(before);
  });
});

describe('scene package: leads and knowledge', () => {
  it('opens a lead from a discovery and offers it on the next card', () => {
    const t = at(20, 'drill_with_the_watch');
    const st = structuredClone(t.s);
    const line = realizeReward(
      st,
      t.lore.yearContent,
      'discover',
      { template: 'journey', source: 'x', big: false },
      new Rng('lead-1'),
      [],
    );
    expect(line).toBeTruthy();
    expect(st.character.discoveries).toHaveLength(1);
    expect(st.character.leads.length).toBeGreaterThanOrEqual(1);
    const next = t.run(st, { id: uid(), kind: 'age_up' }).state;
    const card = next.character.yearCard!;
    expect(card.leadOptionId).toMatch(/^lead_/);
    expect(card.optionIds).toContain(card.leadOptionId);
  });
  it('advances a lead step by step and closes it with its payoff', () => {
    const t = at(20, leadOptionId('humming_stone', 0));
    let st = mighty(t.s);
    st.character.leads = [{ id: 'humming_stone', step: 0, opened: 0, touched: 0 }];
    st = t.run(st, {
      id: uid(),
      kind: 'year_pick',
      optionId: leadOptionId('humming_stone', 0),
    }).state;
    while (st.character.scene) st = reply(t.run, st).state;
    // One-step lead: done, and it paid off.
    expect(st.character.leads.find((l) => l.id === 'humming_stone')).toBeUndefined();
    expect(st.character.leadsDone).toContain('humming_stone');
    expect(st.character.knowledge.length).toBeGreaterThan(0);
  });
  it('never opens a lead a child is too young to follow, so every open lead shows next year (D59)', () => {
    const t = at(10, 'drill_with_the_watch');
    const c = t.lore.yearContent;
    const n = structuredClone(t.s.character);
    expect(c.rewards.leads.find((l) => l.id === 'sunken_tower')!.minAge).toBeGreaterThan(10);
    const year = t.s.meta.currentYear;
    expect(openLead(n, c, 'sunken_tower', year, [])).toBeNull();
    expect(openLead(n, c, 'humming_stone', year, [])).toBe('The humming stone');
    const st = structuredClone(t.s);
    st.character.leads = n.leads;
    const next = t.run(st, { id: uid(), kind: 'age_up' }).state;
    expect(next.character.yearCard!.leadOptionId).toBe(leadOptionId('humming_stone', 0));
  });
  it('lets an untouched lead fade after five years, and never reopens it', () => {
    const t = at(20, 'drill_with_the_watch');
    const n = structuredClone(t.s.character);
    expect(openLead(n, t.lore.yearContent, 'ruined_shrine', 100, [])).toBeTruthy();
    expect(fadeLeads(n, t.lore.yearContent, 104, [])).toEqual([]);
    expect(fadeLeads(n, t.lore.yearContent, 105, [])).toEqual(['The ruined shrine']);
    expect(openLead(n, t.lore.yearContent, 'ruined_shrine', 106, [])).toBeNull();
  });
  it('keeps only 2 leads open: a new one makes the oldest fade (Dave)', () => {
    const t = at(20, 'drill_with_the_watch');
    const n = structuredClone(t.s.character);
    openLead(n, t.lore.yearContent, 'ruined_shrine', 1, []);
    openLead(n, t.lore.yearContent, 'falls_path', 2, []);
    expect(openLead(n, t.lore.yearContent, 'humming_stone', 3, [])).toBe(
      'The humming stone (The ruined shrine faded)',
    );
    expect(n.leads.map((l) => l.id)).toEqual(['falls_path', 'humming_stone']);
    expect(n.leadsDone).toContain('ruined_shrine');
  });
});

describe('scene package: rewards fit the scene (Dave)', () => {
  it('gives knowledge and discoveries only from scenes they belong to', () => {
    const { lore } = setup();
    const rw = lore.yearContent.rewards;
    for (const x of [...rw.knowledge, ...rw.discoveries])
      expect(x.fits.length > 0 || Boolean(x.from), x.id).toBe(true);
  });
  it('teaches about the tower inside the tower, never a capital rumour', () => {
    // One life; each try has its own random stream (setting up lives is slow on Windows CI).
    const t = at(20, 'drill_with_the_watch');
    for (let i = 0; i < 20; i++) {
      const st = structuredClone(t.s);
      const line = realizeReward(
        st,
        t.lore.yearContent,
        'learn',
        { template: 'journey', source: leadOptionId('sunken_tower', 0), big: true },
        new Rng(`tower-${i}`),
        [],
      );
      expect(line).toMatch(/sunken tower/);
      expect(st.character.knowledge).toEqual(['tower_workshop']);
    }
  });
  it('gives nothing rather than something that does not fit', () => {
    const t = at(20, 'drill_with_the_watch');
    const st = structuredClone(t.s);
    st.character.knowledge = t.lore.yearContent.rewards.knowledge
      .filter((k) => k.fits.includes('work'))
      .map((k) => k.id);
    const line = realizeReward(
      st,
      t.lore.yearContent,
      'learn',
      { template: 'work', source: 'x', big: false },
      new Rng('none'),
      [],
    );
    expect(line).toBeNull();
  });
  it('never hands out the smith trial outside work scenes', () => {
    const t = at(20, 'drill_with_the_watch');
    for (const template of ['journey', 'study', 'shadow', 'contest', 'quiet']) {
      for (let i = 0; i < 15; i++) {
        const st = structuredClone(t.s);
        realizeReward(
          st,
          t.lore.yearContent,
          'learn',
          { template, source: 'x', big: false },
          new Rng(`${template}-${i}`),
          [],
        );
        expect(st.character.knowledge).not.toContain('smith_trial');
      }
    }
  });
});

describe('knowledge is earned: hints first (Dave)', () => {
  it('gives each scene one fitting hint topic, picked at the start', () => {
    const t = at(20, 'drill_with_the_watch');
    const st = t.run(structuredClone(t.s), {
      id: uid(),
      kind: 'year_pick',
      optionId: 'drill_with_the_watch',
    }).state;
    const sc = st.character.scene!;
    const k = t.lore.yearContent.rewards.knowledge.find((x) => x.id === sc.hint);
    expect(k, 'hint').toBeTruthy();
    expect(k!.fits).toContain(sc.templateId);
  });
  it('learns nothing when the replies never go after the hint', () => {
    const t = at(20, 'drill_with_the_watch');
    let st = mighty(structuredClone(t.s));
    st = t.run(st, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    while (st.character.scene) st = reply(t.run, st, { aims: ['learn'] }).state;
    expect(st.character.knowledge).toEqual([]);
  });
  it('learns exactly the hint when a reply goes after it', () => {
    const t = at(20, 'drill_with_the_watch');
    let st = mighty(structuredClone(t.s));
    st = t.run(st, { id: uid(), kind: 'year_pick', optionId: 'drill_with_the_watch' }).state;
    const hint = st.character.scene!.hint!;
    while (st.character.scene) st = reply(t.run, st, { pursuesHint: true }).state;
    expect(st.character.knowledge).toEqual([hint]);
  });
  it('a lead pays only its own knowledge, and nothing random once that is known', () => {
    const t = at(20, 'drill_with_the_watch');
    const st = structuredClone(t.s);
    st.character.knowledge = ['tower_workshop'];
    const line = realizeReward(
      st,
      t.lore.yearContent,
      'learn',
      { template: 'journey', source: leadOptionId('sunken_tower', 0), big: true },
      new Rng('tower-known'),
      [],
    );
    expect(line).toBeNull();
    expect(st.character.knowledge).toEqual(['tower_workshop']);
  });
  it('never gives knowledge as the default end-of-scene reward', () => {
    const d = setup().lore.yearContent.rewards.defaultReward;
    for (const kind of Object.values(d)) expect(kind).not.toBe('learn');
  });
});

describe('scene package: the service', () => {
  it('narrates an instant year in a few lines after the pick', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'pkg-svc',
    });
    const id = life.meta.saveId;
    let picked: string | undefined;
    for (let i = 0; i < 14 && !picked; i++) {
      t.game.perform(id, { id: uid(), kind: 'age_up' });
      const card = t.game.load(id).character.yearCard;
      picked = card?.optionIds.find((o) => sceneSize(t.lore.yearContent, o) === 'instant');
    }
    expect(picked).toBeTruthy();
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: picked! });
    const st = t.game.load(id);
    expect(st.character.scene).toBeNull(); // a quick year never twists (Dave)
    const v = await t.game.sceneOpen(id);
    expect(v!.open).toBe(false);
    expect(v!.entries).toHaveLength(1);
    expect(v!.entries[0]!.text).toMatch(/Mock narration/);
    // Asking again narrates nothing new.
    expect((await t.game.sceneOpen(id))!.entries).toHaveLength(1);
  });
  it('shows the lead on the card and what the character carries and knows', () => {
    const t = setup();
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'pkg-view',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 3; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const view = t.game.yearCard(id);
    expect(view.profile.items).toEqual([]);
    expect(view.profile.leads).toEqual([]);
    for (const o of view.options) {
      expect(o.lead).toBe(false);
      expect(['instant', 'quiet', 'normal', 'big']).toContain(o.size);
    }
  });
});
