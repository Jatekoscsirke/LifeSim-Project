/**
 * Ageing and death (D65, D67). The archetype checks play many lives of the
 * ageing rules alone (no scenes) and hold the medians to the targets Dave set:
 * careful commoner 65-80, arena brawler 40-60, a slow-ageing bloodline 120+,
 * and child deaths rare. Tuning a weight off target fails here.
 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AGEING,
  Rng,
  type GameState,
  type Ruleset,
  type YearContent,
} from '@hollow/shared';
import { ageOneYear, bodyWarning, conditionOf, frailty, heavyHit, resolveAction } from '../src';
import { freshState, RULES, uid } from './helpers';

const AGEING = {
  ...DEFAULT_AGEING,
  comfortRanks: ['gentry'],
  povertyRanks: ['outcast'],
  bloodlines: { slow_blood: 0.6 },
};
const R: Ruleset = {
  ...RULES,
  stats: [{ key: 'vitality', name: 'Vitality', start: 5 }],
  ageing: AGEING,
};
const CONTENT = {
  options: [{ id: 'arena_bout', name: 'Fight in the pits' }],
  scenes: { arena: { optionIds: ['arena_bout'] } },
} as unknown as YearContent;

interface Life {
  rank?: (age: number) => string;
  worked?: (age: number) => boolean;
  arena?: (age: number) => boolean;
  bloodline?: string;
}

/** Plays one life of ageing only; returns the age at death. */
function lifespan(seed: string, life: Life): number {
  const s: GameState = freshState(seed);
  s.character.stats = { vitality: 5.5 };
  s.character.bloodlineId = life.bloodline ?? null;
  for (let i = 0; i < 400; i++) {
    const lived = {
      worked: life.worked?.(s.character.age) ?? false,
      pickedId: life.arena?.(s.character.age) ? 'arena_bout' : null,
    };
    s.character.age += 1;
    s.meta.currentYear += 1;
    s.character.socialRank = life.rank?.(s.character.age) ?? 'commoner';
    const rng = Rng.stream(seed, 'ageing', String(i));
    if (ageOneYear(s, lived, R, CONTENT, rng, [])) return s.character.age;
  }
  return 999;
}

function ages(life: Life, n = 500): number[] {
  return Array.from({ length: n }, (_, i) => lifespan(`life-${i}`, life)).sort((a, b) => a - b);
}
const pct = (xs: number[], p: number) => xs[Math.floor(p * (xs.length - 1))]!;

// Played once and shared: these runs are the slow part of the suite.
let carefulRun: number[] | null = null;
const careful = () => (carefulRun ??= ages({}));

describe('lifespans hit the targets (D65)', () => {
  it('a careful commoner usually dies between 65 and 80', () => {
    const xs = careful();
    expect(pct(xs, 0.5)).toBeGreaterThanOrEqual(65);
    expect(pct(xs, 0.5)).toBeLessThanOrEqual(80);
    expect(pct(xs, 0.25)).toBeGreaterThanOrEqual(58);
    expect(pct(xs, 0.75)).toBeLessThanOrEqual(88);
  });

  it('children almost never die of age or bad luck', () => {
    const xs = careful();
    expect(xs.filter((x) => x < 15).length / xs.length).toBeLessThan(0.01);
  });

  it('an arena brawler from 16 to 40 usually dies between 40 and 60', () => {
    const xs = ages({ arena: (a) => a >= 16 && a <= 40, worked: (a) => a >= 16 && a <= 40 });
    expect(pct(xs, 0.5)).toBeGreaterThanOrEqual(40);
    expect(pct(xs, 0.5)).toBeLessThanOrEqual(60);
  });

  it('a slow-ageing bloodline in comfort lives past 120', () => {
    const xs = ages({ bloodline: 'slow_blood', rank: (a) => (a >= 20 ? 'gentry' : 'commoner') });
    expect(pct(xs, 0.5)).toBeGreaterThanOrEqual(120);
  });

  it('a poor childhood barely matters once life turns comfortable', () => {
    const poorThenRich = ages({ rank: (a) => (a <= 20 ? 'outcast' : 'gentry') });
    const richFrom20 = ages({ rank: (a) => (a > 20 ? 'gentry' : 'commoner') });
    expect(Math.abs(pct(poorThenRich, 0.5) - pct(richFrom20, 0.5))).toBeLessThanOrEqual(3);
    // A whole life of poverty and labour costs years, but not a lifetime.
    const poorAllLife = ages({ rank: () => 'outcast', worked: (a) => a >= 14 });
    const lost = pct(careful(), 0.5) - pct(poorAllLife, 0.5);
    expect(lost).toBeGreaterThanOrEqual(3);
    expect(lost).toBeLessThanOrEqual(14);
  });
});

describe('the body (D67)', () => {
  it('strain heals once hardship stops; wounds age the body for good', () => {
    const s = freshState('strain');
    s.character.stats = { vitality: 5.5 };
    s.character.socialRank = 'outcast';
    const tick = () => {
      s.character.age += 1;
      s.meta.currentYear += 1;
      ageOneYear(s, { worked: true, pickedId: null }, R, CONTENT, Rng.stream('x', 'y', 'z'), []);
    };
    for (let i = 0; i < 10; i++) tick();
    const strained = s.character.body!.strain;
    expect(strained).toBeGreaterThan(1);
    s.character.socialRank = 'commoner';
    s.character.age += 1;
    s.meta.currentYear += 1;
    ageOneYear(s, { worked: false, pickedId: null }, R, CONTENT, Rng.stream('x', 'y', 'w'), []);
    expect(s.character.body!.strain).toBeCloseTo(strained * 0.85, 2);
    const before = s.character.body!.age;
    const f = frailty(s.character.body!, AGEING);
    s.character.wounds += 1;
    s.character.age += 1;
    s.meta.currentYear += 1;
    ageOneYear(s, { worked: false, pickedId: null }, R, CONTENT, Rng.stream('x', 'y', 'v'), []);
    // A young body takes a wound lightly: the wound's years are scaled by frailty.
    expect(s.character.body!.age - before).toBeCloseTo(1 + AGEING.woundYears * f, 2);
  });

  it('names the condition and warns as decline sets in', () => {
    const s = freshState('warn');
    s.character.age = 50;
    const body = {
      age: 50,
      strain: 0,
      woundsCounted: 0,
      condition: 'sound' as const,
      conditionSince: 0,
    };
    expect(conditionOf(50, body, AGEING)).toBe('sound');
    expect(conditionOf(50, { ...body, age: 40 }, AGEING)).toBe('hale');
    expect(conditionOf(50, { ...body, age: 57 }, AGEING)).toBe('worn');
    expect(conditionOf(50, { ...body, age: 70 }, AGEING)).toBe('failing');
    expect(conditionOf(50, { ...body, age: 85 }, AGEING)).toBe('dying');
    const rules: Ruleset = {
      ...R,
      ageing: {
        ...AGEING,
        conditions: {
          ...AGEING.conditions,
          worn: { ...AGEING.conditions.worn, warning: 'Worn now.', warnEveryYear: false },
          failing: { ...AGEING.conditions.failing, warning: 'Failing.', warnEveryYear: true },
        },
      },
    };
    s.character.body = { ...body, age: 57, condition: 'worn', conditionSince: s.meta.currentYear };
    expect(bodyWarning(s, rules)).toBe('Worn now.');
    s.meta.currentYear += 1;
    expect(bodyWarning(s, rules)).toBeNull();
    s.character.body = { ...body, age: 70, condition: 'failing', conditionSince: 0 };
    expect(bodyWarning(s, rules)).toBe('Failing.');
  });
});

describe('injuries and frailty (Dave, D67)', () => {
  const body = (age: number) => ({
    age,
    strain: 0,
    woundsCounted: 0,
    condition: 'sound' as const,
    conditionSince: 0,
  });

  it('costs more the older the body is, and little for a young one', () => {
    expect(frailty(body(50), AGEING)).toBeCloseTo(1);
    expect(frailty(body(60), AGEING)).toBeCloseTo(2);
    expect(frailty(body(70), AGEING)).toBeCloseTo(4);
    expect(frailty(body(90), AGEING)).toBe(AGEING.frailty.max);
    expect(frailty(body(20), AGEING)).toBe(AGEING.frailty.min);
  });

  it('a heavy hit marks an old body far more than a young one', () => {
    const hit = (bodyAge: number) => {
      const s = freshState('hit');
      s.character.body = body(bodyAge);
      heavyHit(s, 40, R, []);
      const b = s.character.body!;
      return b.age + b.strain - bodyAge;
    };
    expect(hit(25)).toBeCloseTo(0.25 * AGEING.heavyHit.hardship, 2);
    expect(hit(65)).toBeGreaterThan(2.5);
    // A light hit does nothing.
    const s = freshState('light');
    s.character.body = body(65);
    heavyHit(s, 10, R, []);
    expect(s.character.body!.strain).toBe(0);
  });

  it('a 65-year-old with an ordinary body reads Worn or worse, so death never comes unwarned', () => {
    expect(['worn', 'failing']).toContain(conditionOf(60, body(60), AGEING));
    expect(conditionOf(65, body(65), AGEING)).toBe('failing');
  });
});

describe('dying of old age in play (D67)', () => {
  const opts = { allowDebug: true };

  it('rolls death at Age Up, plays the last moment, then ends the life for good', () => {
    let s = freshState('old');
    s = resolveAction(s, { id: uid(), kind: 'debug_set', set: { age: 90 } }, RULES, opts).state;
    s = resolveAction(
      s,
      { id: uid(), kind: 'debug_set', set: { bodyAge: 160 } },
      RULES,
      opts,
    ).state;
    expect(s.character.body?.condition).toBe('dying');
    const bed = resolveAction(s, { id: uid(), kind: 'age_up' }, RULES, opts);
    // The death is rolled, but the last moment comes first (D70).
    expect(bed.state.character.deathbed).toBe(true);
    expect(bed.state.character.alive).toBe(true);
    expect(bed.state.character.yearCard).toBeNull();
    expect(resolveAction(bed.state, { id: uid(), kind: 'rest' }, RULES, opts).outcome.reason).toBe(
      'Your last moment has come.',
    );
    const r = resolveAction(
      bed.state,
      { id: uid(), kind: 'last_moment', facing: 'defiant', words: 'Not yet.' },
      RULES,
      opts,
    );
    expect(r.state.character.alive).toBe(false);
    expect(r.state.character.deathbed).toBe(false);
    expect(r.state.character.death).toMatchObject({ facing: 'defiant', lastWords: 'Not yet.' });
    expect(r.state.character.death).toMatchObject({
      cause: 'old_age',
      causeText: 'Died of old age',
      age: 91,
    });
    expect(r.state.meta.endedAt).toBe(String(r.state.meta.currentYear));
    expect(r.outcome.plainSummary).toBe('"Not yet." Ilse dies.');
    expect(resolveAction(r.state, { id: uid(), kind: 'age_up' }, RULES, opts).outcome.result).toBe(
      'rejected',
    );
  });

  it('is decided by the seed: the same life dies the same year', () => {
    const play = () => {
      let s = freshState('same-seed');
      s = resolveAction(
        s,
        { id: 'a0000000-0000-4000-8000-000000000001', kind: 'debug_set', set: { age: 60 } },
        RULES,
        opts,
      ).state;
      for (let i = 2; !s.character.deathbed && i < 200; i++)
        s = resolveAction(
          s,
          { id: `a0000000-0000-4000-8000-${String(i).padStart(12, '0')}`, kind: 'age_up' },
          RULES,
          opts,
        ).state;
      return s.character.deathbed ? s.character.age : undefined;
    };
    expect(play()).toBeDefined();
    expect(play()).toBe(play());
  });

  it('quiet years from the debug panel age the body with the calendar, without rolls', () => {
    let s = freshState('quiet');
    s = resolveAction(s, { id: uid(), kind: 'debug_set', set: { age: 70 } }, RULES, opts).state;
    expect(s.character.alive).toBe(true);
    expect(s.character.body?.age).toBe(70);
    s = resolveAction(s, { id: uid(), kind: 'debug_set', set: { age: 30 } }, RULES, opts).state;
    expect(s.character.body?.age).toBe(30);
  });
});
