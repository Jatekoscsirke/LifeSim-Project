/**
 * Bloodlines at birth. Each parent's bloodline is rolled from the tier odds; the
 * child inherits one of them, except for an "awakening" (a small chance) that
 * rolls a fresh bloodline. Deterministic per seed.
 */
import { Rng, type BloodlineFile } from '@hollow/shared';

export function rollBloodline(rng: Rng, file: BloodlineFile): string {
  const tiers = file.tiers.filter(
    (t) => t.odds > 0 && file.bloodlines.some((b) => b.tier === t.key),
  );
  const total = tiers.reduce((a, t) => a + t.odds, 0);
  let r = rng.next() * total;
  let tier = tiers[tiers.length - 1]!.key;
  for (const t of tiers) {
    r -= t.odds;
    if (r < 0) {
      tier = t.key;
      break;
    }
  }
  return rng.pick(file.bloodlines.filter((b) => b.tier === tier)).id;
}

export interface BirthBloodline {
  bloodlineId: string;
  fatherBloodlineId: string;
  motherBloodlineId: string;
  source: 'father' | 'mother' | 'awakening';
}

export function birthBloodline(seed: string, file: BloodlineFile): BirthBloodline {
  const rng = Rng.stream(seed, 'creation', 'bloodline');
  const fatherBloodlineId = rollBloodline(rng, file);
  const motherBloodlineId = rollBloodline(rng, file);
  if (rng.chance(file.inheritance.awakeningChance / 100)) {
    return {
      bloodlineId: rollBloodline(rng, file),
      fatherBloodlineId,
      motherBloodlineId,
      source: 'awakening',
    };
  }
  const fromFather = rng.chance(0.5);
  return {
    bloodlineId: fromFather ? fatherBloodlineId : motherBloodlineId,
    fatherBloodlineId,
    motherBloodlineId,
    source: fromFather ? 'father' : 'mother',
  };
}
