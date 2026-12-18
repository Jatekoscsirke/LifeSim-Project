/**
 * The year card (D31, D32): paths, standing and the yearly options.
 * Data lives in lore/year-card.yaml (paths, ranks, memberships, scoring) and
 * lore/year-options/*.yaml (the options, sized for hundreds of entries).
 * Every name and number in those files is Dave's to decide (D18).
 */
import { z } from 'zod';
import type { SceneFile } from './scenes';
import type { RewardFile } from './rewards';
import type { SeedFile } from './seeds';

const Key = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z][a-z0-9_]*$/, 'use lowercase letters, digits and _');

export const PathDefSchema = z.object({
  id: Key,
  name: z.string().min(1).max(40),
  about: z.string().max(300),
  /** Attribute keys from rules.yaml; they decide how well the path suits a character. */
  keyAttributes: z.array(z.string().min(1)).min(1).max(3),
  /** The path's trade on the Actions tab ("Copy texts"). Without it the path has no trade. */
  work: z.string().min(1).max(40).optional(),
});
export type PathDef = z.infer<typeof PathDefSchema>;

export const SocialRankDefSchema = z.object({ id: Key, name: z.string().min(1).max(40) });

export const MembershipDefSchema = z.object({
  id: Key,
  name: z.string().min(1).max(40),
  /** Paths this membership leans toward (adds to their weight). */
  paths: z.array(Key).default([]),
  /** Names for membership ranks, lowest first (rank 1 is the first name). */
  ranks: z.array(z.string().min(1).max(40)).min(1),
});
export type MembershipDef = z.infer<typeof MembershipDefSchema>;

/** Every tuning number of the year card in one place, so it can be changed without code. */
export const YearCardTuningSchema = z.object({
  cardSize: z.number().int().min(1).max(12),
  maxRank: z.number().int().min(1),
  fading: z.object({
    everyYears: z.number().int().min(1),
    amount: z.number().min(0),
    floorShareOfPeak: z.number().min(0).max(1),
    /** No fading before this age, so a childhood head start isn't lost at 3. */
    fromAge: z.number().int().min(0),
  }),
  bonus: z.object({
    gainPerRank: z.number().min(0),
    riskCutPerRank: z.number().min(0),
    riskCutMax: z.number().min(0).max(1),
  }),
  weight: z.object({
    perRank: z.number().min(0),
    attributeFit: z.number().min(0),
    recent: z.number().min(0),
    recentYears: z.number().int().min(1),
    membership: z.number().min(0),
  }),
  score: z.object({
    perWeight: z.number().min(0),
    secondPathShare: z.number().min(0).max(1),
    socialSuits: z.number(),
    membership: z.number(),
    reputationSuits: z.number(),
    background: z.number(),
    topAttribute: z.number(),
    place: z.number(),
    randomMax: z.number().min(0),
    freshness: z.number(),
    /** Per recent pick (last 2) with the same main path: keeps one path from taking over. */
    pathRepeat: z.number().default(0),
    /** How many recent picks pathRepeat looks back over. */
    recentPicks: z.number().int().min(0).default(2),
    /** Years an option stays off the card after you pick it, by its path impact (balance fix 1). */
    restYears: z.record(z.string(), z.number().int().min(0)).default({}),
  }),
  wildcard: z.object({ maxRank: z.number().min(0) }),
  reputation: z.object({ honoredFrom: z.number(), infamousBelow: z.number() }),
});
export type YearCardTuning = z.infer<typeof YearCardTuningSchema>;

export const YearCardFileSchema = z.object({
  paths: z.array(PathDefSchema).min(1),
  socialRanks: z.array(SocialRankDefSchema).min(2),
  startingSocialRank: Key,
  memberships: z.array(MembershipDefSchema),
  /** Which kinds of spot each settlement kind has (placeholder until places, 2b step 4). */
  facilities: z.record(z.string(), z.array(Key)),
  /** Head starts from backgrounds: path ranks and a social rank (D31). */
  backgroundStarts: z
    .record(
      z.string(),
      z.object({
        paths: z.record(Key, z.number().min(0)).default({}),
        socialRank: Key.optional(),
        /** Arena wins at birth (Arena Raised starts on the Sand). */
        arenaWins: z.number().int().min(0).optional(),
      }),
    )
    .default({}),
  tuning: YearCardTuningSchema,
});
export type YearCardFile = z.infer<typeof YearCardFileSchema>;

const Range = z.tuple([z.number().int(), z.number().int()]).refine(([a, b]) => a <= b, {
  message: 'range must be [low, high]',
});

export const YearOptionDefSchema = z.object({
  id: Key,
  name: z.string().min(1).max(60),
  description: z.string().max(300).default(''),
  ages: z.object({ min: z.number().int().min(0), max: z.number().int().min(0).nullable() }),
  /** Spots where the option is available; `anywhere` and `home` are special. */
  where: z.array(Key).min(1),
  /** One or two paths: the first is the main path. */
  paths: z.array(Key).min(1).max(2),
  needs: z
    .object({
      paths: z.record(Key, z.number().min(0)).default({}),
      /** At least one of these path ranks (e.g. Arcane 4 or Scholar 4). */
      anyPaths: z.record(Key, z.number().min(0)).default({}),
      /** Only while the character lives in one of these realms (current realm, not birth realm). */
      realms: z.array(Key).default([]),
      socialMin: Key.optional(),
      socialMax: Key.optional(),
      /** Any one of these memberships. */
      memberships: z.array(Key).default([]),
      membershipRank: z.record(Key, z.number().int().min(1)).default({}),
      renown: z.number().int().min(0).optional(),
      name: z.enum(['honored', 'infamous']).optional(),
      /** true: the membership OR the renown is enough (instead of both). */
      either: z.boolean().default(false),
    })
    .default({
      paths: {},
      anyPaths: {},
      realms: [],
      memberships: [],
      membershipRank: {},
      either: false,
    }),
  suits: z
    .object({
      social: z.array(Key).default([]),
      name: z.enum(['honored', 'infamous']).optional(),
      backgrounds: z.array(z.string()).default([]),
    })
    .default({ social: [], backgrounds: [] }),
  gains: z.object({
    stats: z.array(z.string().min(1)).default([]),
    gold: Range.optional(),
    joins: Key.optional(),
    membershipRankUp: Key.optional(),
    socialStep: z.number().int().min(-2).max(2).optional(),
    renown: z.number().int().optional(),
    name: z.number().int().optional(),
  }),
  /**
   * What can go wrong. When the risk roll hits, any of these happen: health
   * loss, gold loss, damage to name or renown in this realm, or `fail` (the
   * year's goal is not reached: half the attribute gains, no gold, no joining
   * or rank or social step).
   */
  risk: z
    .object({
      label: z.string().min(1).max(80),
      chance: z.number().min(0).max(100),
      health: Range.optional(),
      gold: Range.optional(),
      name: z.number().int().optional(),
      renown: z.number().int().optional(),
      fail: z.boolean().default(false),
    })
    .nullable()
    .default(null),
  /** Shown in the docs table only; the engine reads the fields above. */
  riskText: z.string().max(80).optional(),
});
export type YearOptionDef = z.infer<typeof YearOptionDefSchema>;

export const YearOptionFileSchema = z.object({ options: z.array(YearOptionDefSchema) });

/** Everything the engine needs for the year card, assembled by the lore importer. */
export interface YearContent {
  file: YearCardFile;
  options: YearOptionDef[];
  /** Year scenes (D34): templates, rule sheets, arena, quarry. */
  scenes: SceneFile;
  /** Scene sizes, finds, discoveries, knowledge and leads (D46). */
  rewards: RewardFile;
  /** Seed traits (D73), lore/seeds.yaml. */
  seeds: SeedFile;
}

// --- Character-side records (stored on the character, D31) -----------------

export const PathProgressSchema = z.object({
  rank: z.number().min(0),
  peak: z.number().min(0),
  /** Age at which the path last grew; null for a head start never grown. */
  lastGrownAge: z.number().int().nullable(),
});
export type PathProgress = z.infer<typeof PathProgressSchema>;

export const YearCardStateSchema = z.object({
  year: z.number().int(),
  optionIds: z.array(z.string()),
  wildcardId: z.string().nullable(),
  pickedId: z.string().nullable(),
  /** The follow-up option for an open lead, when there is one (D46). */
  leadOptionId: z.string().nullable().default(null),
});
export type YearCardState = z.infer<typeof YearCardStateSchema>;

export const YearPickSchema = z.object({ age: z.number().int(), optionId: z.string() });
