import { describe, expect, it } from 'vitest';
import { Rng, type BloodlineFile } from '@hollow/shared';
import { birthBackground, birthBloodline, rollBloodline } from '../src';

const FILE: BloodlineFile = {
  tiers: [
    { key: 'common', name: 'Common', odds: 60 },
    { key: 'rare', name: 'Rare', odds: 25 },
    { key: 'very_rare', name: 'Very Rare', odds: 10 },
    { key: 'legendary', name: 'Legendary', odds: 4 },
    { key: 'mythical', name: 'Mythical', odds: 1 },
  ],
  inheritance: { awakeningChance: 10 },
  bloodlines: (['common', 'rare', 'very_rare', 'legendary', 'mythical'] as const).map((tier) => ({
    id: `bloodline_${tier}`,
    tier,
    name: tier,
    playstyle: '',
    benefit: 'x',
    pending: false,
  })),
};

describe('bloodlines', () => {
  it('rolls tiers close to the odds', () => {
    const rng = new Rng('odds');
    const counts: Record<string, number> = {};
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const id = rollBloodline(rng, FILE);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(counts.bloodline_common! / n).toBeCloseTo(0.6, 1);
    expect(counts.bloodline_rare! / n).toBeCloseTo(0.25, 1);
    expect(counts.bloodline_mythical! / n).toBeGreaterThan(0.005);
    expect(counts.bloodline_mythical! / n).toBeLessThan(0.02);
  });

  it("a child mostly inherits a parent's bloodline, with about 1 in 10 awakenings", () => {
    let awakened = 0;
    for (let i = 0; i < 2000; i++) {
      const b = birthBloodline(`seed-${i}`, FILE);
      if (b.source === 'awakening') awakened++;
      else
        expect(b.bloodlineId).toBe(
          b.source === 'father' ? b.fatherBloodlineId : b.motherBloodlineId,
        );
    }
    expect(awakened / 2000).toBeGreaterThan(0.07);
    expect(awakened / 2000).toBeLessThan(0.13);
  });

  it('rolls a background from the odds, the same for the same seed', () => {
    const bg = {
      tiers: FILE.tiers,
      backgrounds: FILE.bloodlines.map((b) => ({
        ...b,
        id: b.id.replace('bloodline', 'background'),
      })),
    };
    expect(birthBackground('a', bg)).toBe(birthBackground('a', bg));
    expect(birthBackground('a', bg)).toMatch(/^background_/);
  });

  it('is the same for the same seed', () => {
    expect(birthBloodline('same', FILE)).toEqual(birthBloodline('same', FILE));
  });
});
