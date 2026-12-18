/**
 * Ways to rest, work and train on the Actions tab (Actions tab rework, Dave 2026-12-18),
 * with the real rules and lore.
 */
import { describe, expect, it } from 'vitest';
import { listOptions, resolveAction } from '@hollow/engine';
import type { ActionRequest, GameState } from '@hollow/shared';
import { importLore } from '../src';
import { LORE_DIR, setup, uid } from './helpers';

const lore = importLore(LORE_DIR);
const rules = lore.rules;
const content = lore.yearContent;
const ways = rules.activities.ways;
const opts = { allowDebug: false, content };

function life(age: number, seed = 'ways-1'): GameState {
  const t = setup();
  const s = t.game.createLife({ name: 'x', characterName: 'Ilse', seed });
  s.character.age = age;
  s.character.paths = {};
  s.character.yearCard = null;
  return s;
}

type Req = ActionRequest extends infer A
  ? A extends { id: string }
    ? Omit<A, 'id'>
    : never
  : never;
const act = (s: GameState, a: Req) =>
  resolveAction(s, { ...a, id: uid() } as ActionRequest, rules, opts);
const ageUp = (s: GameState) => act(s, { kind: 'age_up' }).state;

describe('ways: the Actions tab list', () => {
  it('offers every way with its months, ages and blocks', () => {
    const o = listOptions(life(9), rules, content);
    const get = (k: string) => o.find((x) => x.key === k)!;
    expect(get('rest').months).toBe(1);
    expect(get('rest:quiet_season').months).toBe(3);
    expect(get('work:odd_jobs')).toMatchObject({ months: 1, blocked: null });
    expect(get('work:labour').blocked).toMatch(/age 12/);
    expect(get('work:trade').blocked).toMatch(/age 12/);
    expect(get('train_stat:practise:strength')).toMatchObject({ months: 1, risk: 'risky' });
    expect(get('train_stat:drill:intellect')).toMatchObject({ months: 3, risk: 'safe' });
    expect(get('train_stat:teacher:strength')).toMatchObject({ risk: 'safe', note: '10 gold' });
    expect(get('train_path').blocked).toMatch(/rank 1 in a path/);
  });
  it('lists one trade and one study for each path at rank 1', () => {
    const s = life(20);
    s.character.paths = { scholar: { rank: 1, peak: 1, lastGrownAge: 20 } };
    const o = listOptions(s, rules, content);
    expect(o.filter((x) => x.way === 'trade').map((x) => x.label)).toEqual(['Copy texts']);
    expect(o.find((x) => x.key === 'train_path:scholar')?.blocked).toBeNull();
  });
});

describe('ways: work', () => {
  it('odd jobs pay the odd-jobs roll in one month', () => {
    const r = act(life(9), { kind: 'work', way: 'odd_jobs' });
    expect(r.outcome.monthsUsed).toBe(1);
    expect(r.state.character.money - r.outcome.rolls[0]!.total).toBe(life(9).character.money);
  });
  it('your trade pays from its path and grows it; it needs the rank', () => {
    const s = life(20);
    expect(act(s, { kind: 'work', way: 'trade', path: 'scholar' }).outcome.result).toBe('rejected');
    s.character.paths = { scholar: { rank: 3, peak: 3, lastGrownAge: 20 } };
    const r = act(s, { kind: 'work', way: 'trade', path: 'scholar' });
    const st = s.character.stats;
    const expected =
      r.outcome.rolls[0]!.total +
      Math.floor(((st.intellect ?? 0) + (st.perception ?? 0)) / ways.trade.divisor) +
      3 * ways.trade.perRank;
    expect(r.state.character.money - s.character.money).toBe(expected);
    expect(r.state.character.paths.scholar!.rank).toBeCloseTo(3 + ways.trade.pathGrowth);
  });
  it('only hard labour wears the body', () => {
    const strain = (way: 'labour' | 'odd_jobs') => {
      let s = life(30, 'ways-strain');
      s = act(s, { kind: 'work', way }).state;
      return ageUp(s).character.body!.strain;
    };
    expect(strain('labour')).toBeGreaterThan(strain('odd_jobs'));
  });
  it('a plain work is hard labour once old enough, odd jobs before', () => {
    expect(act(life(10), { kind: 'work' }).outcome.monthsUsed).toBe(1);
    expect(act(life(20), { kind: 'work' }).outcome.monthsUsed).toBe(3);
  });
  it('counts years in the same work; switching starts again', () => {
    let s = life(20);
    for (let y = 0; y < 3; y++) s = ageUp(act(s, { kind: 'work', way: 'labour' }).state);
    expect(s.character).toMatchObject({ workYears: 3, workWay: 'labour' });
    s = ageUp(act(s, { kind: 'work', way: 'odd_jobs' }).state);
    expect(s.character).toMatchObject({ workYears: 1, workWay: 'odd_jobs' });
    s = ageUp(s);
    expect(s.character.workYears).toBe(0);
  });
});

describe('ways: train', () => {
  it('a bad roll hurts only on a physical attribute', () => {
    let hurtStrength = 0;
    const s = life(20);
    for (let i = 0; i < 300; i++) {
      const mind = act(s, { kind: 'train_stat', stat: 'intellect', way: 'drill' });
      expect(mind.state.character.health).toBe(s.character.health);
      const body = act(s, { kind: 'train_stat', stat: 'strength', way: 'drill' });
      if (body.state.character.health < s.character.health) hurtStrength++;
    }
    expect(hurtStrength).toBeGreaterThan(0);
  });
  it('a teacher costs gold, adds to the roll and never hurts', () => {
    const s = life(20);
    s.character.money = 5;
    expect(act(s, { kind: 'train_stat', stat: 'strength', way: 'teacher' }).outcome.reason).toMatch(
      /costs 10 gold/,
    );
    s.character.money = 100;
    for (let i = 0; i < 100; i++) {
      const r = act(s, { kind: 'train_stat', stat: 'strength', way: 'teacher' });
      expect(r.state.character.money).toBe(100 - ways.teacher.price);
      expect(r.state.character.health).toBe(s.character.health);
      expect(r.outcome.rolls[0]!.expression).toContain(`+${ways.teacher.bonus}`);
    }
  });
  it('practise takes one month', () => {
    expect(
      act(life(3), { kind: 'train_stat', stat: 'agility', way: 'practise' }).outcome.monthsUsed,
    ).toBe(1);
    expect(
      act(life(3), { kind: 'train_stat', stat: 'agility', way: 'drill' }).outcome.reason,
    ).toMatch(/age 8/);
  });
  it('studying a path trains its key attributes and grows it', () => {
    const s = life(20);
    s.character.paths = { warrior: { rank: 1, peak: 1, lastGrownAge: 20 } };
    const r = act(s, { kind: 'train_path', path: 'warrior' });
    expect(r.outcome.monthsUsed).toBe(3);
    expect(r.state.character.paths.warrior!.rank).toBeCloseTo(1 + ways.study.pathGrowth);
    for (const k of Object.keys(s.character.stats))
      if (!['strength', 'endurance'].includes(k))
        expect(r.state.character.stats[k]).toBe(s.character.stats[k]);
  });
});

describe('ways: rest', () => {
  it('a quiet season heals and eases a share of the strain', () => {
    const s = life(40);
    s.character.health = 20;
    s.character.body = { ...s.character.body!, strain: 2 };
    const r = act(s, { kind: 'rest', way: 'quiet_season' });
    expect(r.outcome.monthsUsed).toBe(3);
    expect(r.state.character.health).toBeGreaterThan(20 + 8);
    expect(r.state.character.body!.strain).toBeCloseTo(2 * (1 - ways.quietSeason.strainShare));
  });
});
