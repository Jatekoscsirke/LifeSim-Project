/**
 * Bloodlines at birth. Each parent's bloodline is rolled from the tier odds; the
 * child inherits one of them, except for an "awakening" (a small chance) that
 * rolls a fresh bloodline. Deterministic per seed.
 */
import { Rng, type BackgroundFile, type BloodlineFile, type BloodlineTier } from '@hollow/shared';

/** Picks a tier by its odds, then an entry of that tier evenly. */
export function rollTiered(
  rng: Rng,
  tierOdds: readonly { key: BloodlineTier; odds: number }[],
  entries: readonly { id: string; tier: BloodlineTier }[],
): string {
  const tiers = tierOdds.filter((t) => t.odds > 0 && entries.some((b) => b.tier === t.key));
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
  return rng.pick(entries.filter((b) => b.tier === tier)).id;
}

export function rollBloodline(rng: Rng, file: BloodlineFile): string {
  return rollTiered(rng, file.tiers, file.bloodlines);
}

/** Background at birth: rolled from the tier odds (placeholder rule until Dave decides). */
export function birthBackground(seed: string, file: BackgroundFile): string {
  return rollTiered(Rng.stream(seed, 'creation', 'background'), file.tiers, file.backgrounds);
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
