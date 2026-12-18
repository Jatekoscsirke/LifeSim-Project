import { describe, expect, it } from 'vitest';
import type { ActionRequest, GameState } from '@hollow/shared';
import { canonicalJson, resolveAction } from '../src';
import { freshState, RULES, uid } from './helpers';

const opts = { allowDebug: true };

function runAll(state: GameState, actions: ActionRequest[]): GameState {
  return actions.reduce((s, a) => resolveAction(s, a, RULES, opts).state, state);
}

function script(): ActionRequest[] {
  const ids = Array.from(
    { length: 40 },
    (_, i) => `00000000-0000-4000-9000-${String(i).padStart(12, '0')}`,
  );
  const out: ActionRequest[] = [];
  let i = 0;
  for (let year = 0; year < 8; year++) {
    out.push({ id: ids[i++]!, kind: 'train_stat', stat: year % 2 ? 'mind' : 'body' });
    out.push({ id: ids[i++]!, kind: 'train_stat', stat: 'body' });
    out.push({ id: ids[i++]!, kind: 'rest' });
    out.push({ id: ids[i++]!, kind: 'age_up' });
  }
  return out;
}

describe('determinism', () => {
  it('same seed and actions give the same state', () => {
    const a = runAll(freshState('seed-A'), script());
    const b = runAll(freshState('seed-A'), script());
    expect(canonicalJson(a)).toBe(canonicalJson(b));
  });

  it('a different seed gives a different life', () => {
    const a = runAll(freshState('seed-A'), script());
    const b = runAll(freshState('seed-B'), script());
    expect(canonicalJson(a)).not.toBe(canonicalJson(b));
  });
});

describe('time budget', () => {
  it('spends months, and an action longer than the months left runs into next year (D84)', () => {
    let s = freshState();
    s.meta.monthsLeft = 2;
    s = resolveAction(s, { id: uid(), kind: 'rest' }, RULES, opts).state;
    expect(s.meta.monthsLeft).toBe(1);
    const r = resolveAction(s, { id: uid(), kind: 'train_stat', stat: 'body' }, RULES, opts);
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.outcome.monthsUsed).toBe(3);
    expect(r.outcome.plainSummary).toMatch(/runs 2 months into next year/);
    expect(r.outcome.newYear).toMatch(/2 months of it go to finishing what you started/);
    expect(r.state.character.age).toBe(1);
    expect(r.state.meta.monthsLeft).toBe(10);
    expect(r.state.character.carry).toMatchObject({ months: 2, fromYear: 1000 });
    expect(r.state.activityCounts).toEqual({});
  });

  it('the carry record goes at the next turn and the year after is whole again', () => {
    let s = freshState();
    s.meta.monthsLeft = 1;
    s = resolveAction(s, { id: uid(), kind: 'train_stat', stat: 'body' }, RULES, opts).state;
    expect(s.meta.monthsLeft).toBe(10);
    const r = resolveAction(s, { id: uid(), kind: 'age_up' }, RULES, opts);
    expect(r.outcome.newYear ?? r.outcome.plainSummary).not.toMatch(/finishing/);
    expect(r.state.meta.monthsLeft).toBe(12);
    expect(r.state.character.carry).toBeNull();
  });

  it('only one thing runs into next year at a time', () => {
    const s = freshState();
    s.meta.monthsLeft = 0;
    s.character.carry = { kind: 'rest', label: 'A quiet season', months: 2, fromYear: 1000 };
    const r = resolveAction(s, { id: uid(), kind: 'rest' }, RULES, opts);
    expect(r.outcome.result).toBe('rejected');
    expect(r.outcome.reason).toMatch(/A quiet season already runs into next year/);
    expect(r.state).toBe(s);
  });

  it('a carry from an older year does not take months from the new one', () => {
    let s = freshState();
    s.character.carry = { kind: 'rest', label: 'A quiet season', months: 2, fromYear: 999 };
    s = resolveAction(s, { id: uid(), kind: 'age_up' }, RULES, opts).state;
    expect(s.meta.monthsLeft).toBe(12);
    expect(s.character.carry).toBeNull();
  });

  it('spending the last month ends the year on its own', () => {
    let s = freshState();
    for (let k = 0; k < 3; k++) {
      const r = resolveAction(s, { id: uid(), kind: 'train_stat', stat: 'body' }, RULES, opts);
      expect(r.outcome.newYear).toBeUndefined();
      s = r.state;
    }
    expect(s.meta.monthsLeft).toBe(3);
    const r = resolveAction(s, { id: uid(), kind: 'train_stat', stat: 'body' }, RULES, opts);
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.outcome.newYear).toMatch(/A new year begins/);
    expect(r.outcome.monthsUsed).toBe(3);
    expect(r.state.character.age).toBe(1);
    expect(r.state.meta.currentYear).toBe(1001);
    expect(r.state.meta.monthsLeft).toBe(12);
    expect(r.state.activityCounts).toEqual({});
  });

  it('letting the year pass turns unused months into one quiet rest', () => {
    const s = freshState();
    s.character.health = 40;
    s.meta.monthsLeft = 12;
    const r = resolveAction(s, { id: uid(), kind: 'age_up' }, RULES, opts);
    // 1d6+2 plus 1 for every 3 unused months: 7 to 12.
    const healed = r.outcome.changes.find((c) => c.path === 'character.health');
    expect(healed).toBeDefined();
    const gain = Number(healed!.after) - Number(healed!.before);
    expect(gain).toBeGreaterThanOrEqual(7);
    expect(gain).toBeLessThanOrEqual(12);
    expect(r.outcome.plainSummary).toMatch(/passes quietly/);
    expect(r.outcome.rolls.some((x) => x.label === 'quiet rest')).toBe(true);
    // With no months left there is nothing to rest.
    const spent = structuredClone(s);
    spent.meta.monthsLeft = 0;
    const r2 = resolveAction(spent, { id: uid(), kind: 'age_up' }, RULES, opts);
    expect(r2.outcome.rolls.some((x) => x.label === 'quiet rest')).toBe(false);
    expect(r2.state.character.age).toBe(1);
  });

  it('debug month changes never end the year', () => {
    const s = freshState();
    const r = resolveAction(
      s,
      { id: uid(), kind: 'debug_set', set: { monthsLeft: 0 } },
      RULES,
      opts,
    );
    expect(r.state.meta.monthsLeft).toBe(0);
    expect(r.state.character.age).toBe(0);
    expect(r.outcome.newYear).toBeUndefined();
  });

  it('age up restores the 12 months and clears repeat counts', () => {
    let s = resolveAction(freshState(), { id: uid(), kind: 'rest' }, RULES, opts).state;
    expect(s.activityCounts.rest).toBe(1);
    s = resolveAction(s, { id: uid(), kind: 'age_up' }, RULES, opts).state;
    expect(s.meta.monthsLeft).toBe(12);
    expect(s.activityCounts).toEqual({});
    expect(s.character.age).toBe(1);
    expect(s.meta.currentYear).toBe(1001);
  });

  it('repeating training gives diminishing returns', () => {
    // Over many seeds, the 4th training session in a year gains less on average than the 1st.
    let first = 0;
    let fourth = 0;
    for (let seed = 0; seed < 200; seed++) {
      let s = freshState(`dim-${seed}`);
      // A trained attribute, so gains are big enough to shrink (a success never drops below +1).
      s.character.stats.body = 100;
      const gains: number[] = [];
      for (let k = 0; k < 4; k++) {
        const before = s.character.stats.body!;
        s = resolveAction(s, { id: uid(), kind: 'train_stat', stat: 'body' }, RULES, opts).state;
        gains.push(s.character.stats.body! - before);
      }
      first += gains[0]!;
      fourth += gains[3]!;
    }
    expect(fourth).toBeLessThan(first / 2);
  });
});

describe('training odds (D49)', () => {
  it('succeeds about 80% of the time, and a success always gains at least 1, even on repeats', () => {
    let tries = 0;
    let wins = 0;
    for (let seed = 0; seed < 300; seed++) {
      let s = freshState(`odds-${seed}`);
      for (let k = 0; k < 4; k++) {
        const before = s.character.stats.body!;
        const r = resolveAction(s, { id: uid(), kind: 'train_stat', stat: 'body' }, RULES, opts);
        s = r.state;
        const roll = r.outcome.rolls[0]!.total;
        const gain = s.character.stats.body! - before;
        tries++;
        if (gain > 0) wins++;
        expect(gain > 0).toBe(roll >= 5);
      }
    }
    expect(wins / tries).toBeGreaterThan(0.75);
    expect(wins / tries).toBeLessThan(0.85);
  });
});

describe('rules', () => {
  it('debug actions are refused in release builds', () => {
    const r = resolveAction(
      freshState(),
      { id: uid(), kind: 'debug_apply_effects', effects: [{ type: 'money_change', amount: 1000 }] },
      RULES,
      { allowDebug: false },
    );
    expect(r.outcome.result).toBe('rejected');
  });

  it('dead characters cannot act', () => {
    const dead = resolveAction(
      freshState(),
      {
        id: uid(),
        kind: 'debug_apply_effects',
        effects: [{ type: 'health_change', amount: -100 }],
      },
      RULES,
      opts,
    );
    expect(dead.outcome.plainSummary).toMatch(/Ilse dies\./);
    // The life ends for good, with its cause recorded (D67).
    expect(dead.state.meta.endedAt).toBe('1000');
    expect(dead.state.character.death).toMatchObject({ cause: 'debug', age: 0, year: 1000 });
    expect(resolveAction(dead.state, { id: uid(), kind: 'rest' }, RULES, opts).outcome.result).toBe(
      'rejected',
    );
  });

  it('unknown stats are rejected with a reason', () => {
    const r = resolveAction(
      freshState(),
      { id: uid(), kind: 'train_stat', stat: 'luck' },
      RULES,
      opts,
    );
    expect(r.outcome.result).toBe('rejected');
    expect(r.outcome.reason).toMatch(/luck/);
  });

  it('timed conditions expire on age up', () => {
    let s = resolveAction(
      freshState(),
      {
        id: uid(),
        kind: 'debug_apply_effects',
        effects: [
          {
            type: 'add_condition',
            condition: {
              id: 'cond_fever',
              name: 'Fever',
              kind: 'illness',
              severity: 1,
              remainingYears: 1,
              description: '',
            },
          },
        ],
      },
      RULES,
      opts,
    ).state;
    s = resolveAction(s, { id: uid(), kind: 'age_up' }, RULES, opts).state;
    expect(s.character.conditions).toEqual([]);
  });
});
