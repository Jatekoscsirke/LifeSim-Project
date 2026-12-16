import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { importLore, LoreImportError, registerMockStory } from '../src';
import { LORE_DIR, setup, tempDir, uid } from './helpers';

describe('lore: realms and settlement tables', () => {
  it('loads the five realms and the placeholder tables', () => {
    const lore = importLore(LORE_DIR);
    expect(lore.realms.map((r) => r.name)).toEqual([
      'Aurelith',
      'Valdren',
      'Veyrath',
      'Elaris',
      'Vaelora',
    ]);
    expect(lore.settlements.perRealm).toBe(5);
    expect(lore.rules.stats).toHaveLength(10);
    expect(lore.rules.creation).toEqual({ min: 1, max: 10, points: 50 });
    expect(lore.bloodlines.bloodlines).toHaveLength(29);
    expect(lore.backgrounds.backgrounds).toHaveLength(33);
    expect(lore.bloodlines.tiers.reduce((a, t) => a + t.odds, 0)).toBe(100);
  });
  it('rejects a missing settlement table and an impossible point budget', () => {
    const dir = tempDir();
    cpSync(LORE_DIR, dir, { recursive: true });
    rmSync(join(dir, 'tables/settlements.yaml'));
    expect(() => importLore(dir)).toThrow(LoreImportError);
    cpSync(LORE_DIR, dir, { recursive: true });
    const rules = join(dir, 'rules.yaml');
    writeFileSync(rules, readFileSync(rules, 'utf8').replace('points: 50', 'points: 500'));
    expect(() => importLore(dir)).toThrow(/can't be spent/);
  });
});

describe('a new life', () => {
  it('starts at age 0 in a generated home village of the chosen realm', () => {
    const { game } = setup();
    const s = game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'v1',
    });
    expect(s.character.age).toBe(0);
    expect(s.character.realmId).toBe('realm_valdren');
    const home = s.places[s.character.locationId!]!;
    expect(home.regionId).toBe('realm_valdren');
    // 5 realms x (capital + 5) + home
    expect(Object.keys(s.places)).toHaveLength(31);
    expect(game.eventLog(s.meta.saveId)[0]!.summary).toContain(`born in ${home.name}, Valdren`);
    expect(s.character.bloodlineId).toMatch(/^bloodline_/);
    expect(s.character.backgroundId).toMatch(/^background_/);
    expect(game.eventLog(s.meta.saveId)[0]!.summary).toMatch(/bloodline/);
  });
  it('takes 50 hand-placed points and refuses anything else', () => {
    const { game, lore } = setup();
    const values = Object.fromEntries(lore.rules.stats.map((s) => [s.key, 5]));
    const s = game.createLife({ name: 'x', characterName: 'I', stats: { mode: 'points', values } });
    expect(s.character.stats).toEqual(values);
    expect(() =>
      game.createLife({
        name: 'x',
        characterName: 'I',
        stats: { mode: 'points', values: { ...values, strength: 10 } },
      }),
    ).toThrow(/add up to 50/);
    expect(() =>
      game.createLife({ name: 'x', characterName: 'I', realmId: 'realm_nowhere' }),
    ).toThrow(/Unknown realm/);
  });
  it('a rolled life also has exactly 50 points', () => {
    const { game } = setup();
    const s = game.createLife({ name: 'x', characterName: 'I', stats: { mode: 'roll' } });
    expect(Object.values(s.character.stats).reduce((a, b) => a + b, 0)).toBe(50);
  });
  it('a replay of a life with travel matches the save', () => {
    const { game } = setup();
    const s = game.createLife({ name: 'x', characterName: 'I', seed: 'trip' });
    for (let i = 0; i < 8; i++) game.perform(s.meta.saveId, { id: uid(), kind: 'age_up' });
    const dest = game.options(s.meta.saveId).find((o) => o.group === 'travel' && !o.blocked)!;
    expect(dest).toBeDefined();
    const r = game.perform(s.meta.saveId, { id: uid(), ...dest.action });
    expect(r.outcome.result).toBe('success');
    expect(game.verifyReplay(s.meta.saveId).ok).toBe(true);
  });
});

describe('the yearly story', () => {
  it('is narrated once, stored, and returned from the log afterwards', async () => {
    const { game, mock } = setup();
    registerMockStory(mock);
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const first = await game.yearStory(id);
    expect(first.source).toBe('provider');
    expect(first.story).toContain('Ilse is born in');
    const again = await game.yearStory(id);
    expect(again).toMatchObject({ source: 'stored', story: first.story });
    expect(mock.requests).toHaveLength(1);
  });
  it('gives no recap of last year after an age up (playtest, D41)', async () => {
    const { game, mock } = setup();
    registerMockStory(mock);
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    game.perform(id, { id: uid(), kind: 'rest' });
    game.perform(id, { id: uid(), kind: 'age_up' });
    const s = await game.yearStory(id);
    expect(s).toMatchObject({ year: 1001, age: 1, source: 'none', story: '' });
    expect(mock.requests).toHaveLength(0);
  });
  it('falls back to the plain summary when the AI fails', async () => {
    const { game, mock } = setup();
    mock.failNext = 10;
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const s = await game.yearStory(id);
    expect(s.source).toBe('plain');
    expect(s.story).toContain('Ilse is born in');
    expect(s.note).toBeTruthy();
  });
});
