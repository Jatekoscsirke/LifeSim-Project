import { describe, expect, it } from 'vitest';
import { Rng } from '../src/rng';

describe('Rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = new Rng('seed-1');
    const b = new Rng('seed-1');
    expect(Array.from({ length: 50 }, () => a.next())).toEqual(
      Array.from({ length: 50 }, () => b.next()),
    );
  });

  it('gives different sequences for different seeds', () => {
    expect(new Rng('seed-1').next()).not.toEqual(new Rng('seed-2').next());
  });

  it('keeps streams independent', () => {
    const fight = Rng.stream('save', 'fight', 'a1').int(1, 1000);
    // Drawing from another stream must not change the fight stream.
    const other = Rng.stream('save', 'weather', 'a1');
    other.next();
    other.next();
    expect(Rng.stream('save', 'fight', 'a1').int(1, 1000)).toBe(fight);
  });

  it('rolls dice within range and parses modifiers', () => {
    const rng = new Rng('dice');
    for (let i = 0; i < 500; i++) {
      const r = rng.roll('2d6+1');
      expect(r.total).toBeGreaterThanOrEqual(3);
      expect(r.total).toBeLessThanOrEqual(13);
      expect(r.rolls).toHaveLength(2);
    }
    expect(rng.roll('d20').rolls).toHaveLength(1);
    expect(rng.roll('3d8-2').modifier).toBe(-2);
  });

  it('rejects bad dice expressions', () => {
    expect(() => new Rng('x').roll('banana')).toThrow();
    expect(() => new Rng('x').roll('0d6')).toThrow();
  });

  it('int covers the whole range', () => {
    const rng = new Rng('range');
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(rng.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
