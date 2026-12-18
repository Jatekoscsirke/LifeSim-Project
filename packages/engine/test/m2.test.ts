import { describe, expect, it } from 'vitest';
import type { Realm, Ruleset, SettlementTables } from '@hollow/shared';
import {
  checkStats,
  createInitialState,
  generateWorld,
  listOptions,
  resolveAction,
  rollStats,
} from '../src';
import { RULES, uid } from './helpers';

const TEN: Ruleset = {
  ...RULES,
  stats: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((k) => ({
    key: k,
    name: k.toUpperCase(),
    start: 5,
  })),
  creation: { min: 1, max: 10, points: 50 },
  ageGates: { train_stat: 3, work: 10, travel: 8, travel_realm: 14 },
};

const realm = (short: string): Realm => ({
  id: `realm_${short}`,
  name: short,
  type: 'Kingdom',
  god: 'g',
  specialization: 's',
  capital: { id: `place_capital_${short}`, name: `Capital ${short}` },
});
const REALMS = [realm('north'), realm('south')];
const TABLES: SettlementTables = {
  placeholder: true,
  perRealm: 5,
  homeSize: 'village',
  sizes: [
    { key: 'hamlet', weight: 1 },
    { key: 'town', weight: 1 },
  ],
  terrains: [{ key: 'forest', weight: 1 }],
  trades: [{ key: 'farming', weight: 1 }],
  danger: { min: 1, max: 5 },
  names: { first: ['Ash', 'Bram', 'Cold'], last: ['ford', 'wick', 'holm'] },
};

function life(seed = 's1', age = 0) {
  const world = generateWorld(seed, REALMS, TABLES, 'realm_north');
  const s = createInitialState(
    {
      saveId: '00000000-0000-4000-8000-000000000009',
      name: 'L',
      seed,
      loreVersion: 't',
      startYear: 1000,
      costLimitUsd: 1,
      createdAt: '2026-12-15T00:00:00.000Z',
      characterName: 'Ilse',
      stats: rollStats(seed, TEN),
      realmId: 'realm_north',
      world,
    },
    TEN,
  );
  s.character.age = age;
  return { s, world };
}

describe('starting attributes (D24)', () => {
  it('accepts exactly 50 points within 1-10', () => {
    const v = Object.fromEntries(TEN.stats.map((s) => [s.key, 5]));
    expect(checkStats(v, TEN)).toEqual([]);
  });
  it('rejects a wrong total, out-of-range values and missing attributes', () => {
    const v = Object.fromEntries(TEN.stats.map((s) => [s.key, 5]));
    expect(checkStats({ ...v, a: 6 }, TEN).join()).toContain('add up to 50');
    expect(checkStats({ ...v, a: 11, b: 4, c: 0, d: 10 }, TEN).length).toBeGreaterThan(0);
    const missing = Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'a'));
    expect(checkStats(missing, TEN).join()).toContain('missing');
  });
  it('rolls spend the same 50 points, within limits, the same way for the same seed', () => {
    for (const seed of ['x', 'y', 'z', 'w']) {
      const r = rollStats(seed, TEN);
      expect(checkStats(r, TEN)).toEqual([]);
      expect(rollStats(seed, TEN)).toEqual(r);
    }
    expect(rollStats('x', TEN)).not.toEqual(rollStats('y', TEN));
  });
});

describe('generated settlements (D20)', () => {
  it('makes a capital and 5 settlements per realm, plus a home village', () => {
    const { places, homeId } = generateWorld('seed', REALMS, TABLES, 'realm_north');
    expect(Object.keys(places)).toHaveLength(2 * (1 + 5) + 1);
    expect(places[homeId]).toMatchObject({ regionId: 'realm_north', kind: 'village' });
    expect(places.place_capital_south).toMatchObject({ kind: 'capital', origin: 'lore' });
    const names = Object.values(places).map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it('is the same for the same seed and differs between runs', () => {
    const a = generateWorld('one', REALMS, TABLES, 'realm_north');
    expect(generateWorld('one', REALMS, TABLES, 'realm_north')).toEqual(a);
    const b = generateWorld('two', REALMS, TABLES, 'realm_north');
    expect(JSON.stringify(b.places)).not.toEqual(JSON.stringify(a.places));
  });
  it('starts the character in the home village', () => {
    const { s, world } = life();
    expect(s.character.locationId).toBe(world.homeId);
    expect(s.character.birthplaceId).toBe(world.homeId);
    expect(s.character.realmId).toBe('realm_north');
  });
});

describe('age-gated actions (D21)', () => {
  it('a baby cannot train, work or travel', () => {
    const { s } = life('s1', 0);
    for (const a of [
      { kind: 'train_stat' as const, stat: 'a' },
      { kind: 'work' as const },
      { kind: 'travel' as const, placeId: 'gen_place_north_1' },
    ]) {
      const r = resolveAction(s, { ...a, id: uid() }, TEN, { allowDebug: false });
      expect(r.outcome.result).toBe('rejected');
      expect(r.outcome.reason).toMatch(/possible from age/);
    }
    expect(
      resolveAction(s, { kind: 'rest', id: uid() }, TEN, { allowDebug: false }).outcome.result,
    ).not.toBe('rejected');
  });
  it('travel inside the realm opens before travel to another realm', () => {
    const { s } = life('s1', 10);
    const home = resolveAction(
      s,
      { kind: 'travel', placeId: 'gen_place_north_2', id: uid() },
      TEN,
      { allowDebug: false },
    );
    expect(home.outcome.result).toBe('success');
    expect(home.state.character.locationId).toBe('gen_place_north_2');
    expect(home.outcome.monthsUsed).toBe(1);
    const abroad = resolveAction(
      s,
      { kind: 'travel', placeId: 'gen_place_south_1', id: uid() },
      TEN,
      { allowDebug: false },
    );
    expect(abroad.outcome.reason).toMatch(/another realm is possible from age 14/);
    s.character.age = 14;
    const later = resolveAction(
      s,
      { kind: 'travel', placeId: 'gen_place_south_1', id: uid() },
      TEN,
      { allowDebug: false },
    );
    expect(later.outcome.monthsUsed).toBe(3);
  });
});

describe('work and big-number training (D23)', () => {
  it('work pays coin', () => {
    const { s } = life('s1', 12);
    const r = resolveAction(s, { kind: 'work', id: uid() }, TEN, { allowDebug: false });
    expect(r.state.character.money).toBeGreaterThan(s.character.money);
  });
  it('training gains scale with the attribute', () => {
    const { s } = life('s1', 20);
    s.character.stats.a = 3000;
    let best = 0;
    for (let i = 0; i < 10; i++) {
      const r = resolveAction(s, { kind: 'train_stat', stat: 'a', id: uid() }, TEN, {
        allowDebug: false,
      });
      best = Math.max(best, (r.state.character.stats.a ?? 0) - 3000);
    }
    expect(best).toBeGreaterThanOrEqual(300);
  });
});

describe('year options', () => {
  it('lists every option, blocking the ones the character is too young for', () => {
    const { s } = life('s1', 0);
    const opts = listOptions(s, TEN);
    expect(opts.find((o) => o.key === 'rest')?.blocked).toBeNull();
    expect(opts.find((o) => o.key === 'work:labour')?.blocked).toMatch(/age 10/);
    expect(opts.find((o) => o.key === 'work:odd_jobs')?.blocked).toMatch(/age 10/);
    expect(opts.filter((o) => o.group === 'travel')).toHaveLength(12);
    // Practise, drill hard and a teacher for each of the ten attributes (no paths without content).
    expect(opts.filter((o) => o.group === 'train')).toHaveLength(30);
  });
  it('shows how far an option runs into next year (D84)', () => {
    const { s } = life('s1', 30);
    s.meta.monthsLeft = 2;
    const opts = listOptions(s, TEN);
    const labour = opts.find((o) => o.key === 'work:labour')!;
    expect(labour.blocked).toBeNull();
    expect(labour.carries).toBe(1);
    expect(opts.find((o) => o.key === 'work:odd_jobs')?.carries).toBe(0);
  });
  it('blocks a second carry while one is still owed', () => {
    const { s } = life('s1', 30);
    s.meta.monthsLeft = 0;
    s.character.carry = {
      kind: 'work:labour',
      label: 'Hard labour',
      months: 1,
      fromYear: s.meta.currentYear,
    };
    const opts = listOptions(s, TEN);
    expect(opts.find((o) => o.key === 'rest')?.blocked).toMatch(/Hard labour already runs/);
  });
});
