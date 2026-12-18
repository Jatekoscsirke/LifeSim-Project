/**
 * Seed traits, step 1 (D73): the 2 small traits a character is born with.
 * All content lives in lore/seeds.yaml, Dave's to edit.
 */
import { z } from 'zod';

export const SeedDefSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(40),
  /** One line about the seed, shown when choosing. */
  about: z.string().min(1).max(200),
  /** The day-one upside and downside in words. */
  upside: z.string().min(1).max(200),
  downside: z.string().min(1).max(200),
  /** Situations where the seed helps or hurts a roll. */
  up: z.array(z.string()).default([]),
  down: z.array(z.string()).default([]),
  /** The missing system the downside waits for; until it exists the downside does nothing. */
  downOff: z.string().max(40).optional(),
  /** Numbers that act outside scenes, on systems that exist now. */
  fixed: z
    .object({
      /** Poverty strain on the body is multiplied by this. */
      povertyStrain: z.number().min(0).optional(),
      /** Gold added to each work's pay. */
      workPay: z.number().int().optional(),
      /** Gold added to each work's pay after this many years in a row in the same work. */
      workPayAfter: z
        .object({ years: z.number().int().min(1), amount: z.number().int() })
        .optional(),
      /** Health added to a rest away from home or in a dangerous place. */
      restAway: z.number().int().optional(),
      /** A place with at least this danger counts as dangerous for restAway. */
      dangerAtLeast: z.number().int().optional(),
      /** Months lost when the downside situation "backing_away" fits. */
      backingAwayMonths: z.number().min(0).optional(),
    })
    .default({}),
  /** Year card paths that suit the seed. */
  paths: z.array(z.string()).default([]),
});
export type SeedDef = z.infer<typeof SeedDefSchema>;

export const SeedFileSchema = z.object({
  tuning: z.object({
    pick: z.number().int().min(1).max(4),
    bonus: z.number().int(),
    penalty: z.number().int(),
    cardFit: z.number().min(0),
    streak: z.number().int().min(1),
    /** "Answer questions": how many questions the seer asks before reading fate. */
    questions: z.number().int().min(1).max(10).default(5),
  }),
  situations: z.array(z.object({ id: z.string().min(1).max(40), means: z.string().min(1) })),
  seeds: z.array(SeedDefSchema).min(1),
  /** Dave's legends, only as hints for the omen: never named to the AI or the player. */
  legends: z
    .array(
      z.object({
        id: z.string().min(1),
        seeds: z.array(z.string()).min(1),
        hint: z.string().min(1).max(200),
      }),
    )
    .default([]),
});
export type SeedFile = z.infer<typeof SeedFileSchema>;

/** One seed's growth toward awakening (step 2 uses it). */
export const SeedGrowthSchema = z.object({
  points: z.number().int().min(0),
  /** The situation that counted last, and how many times in a row it has. */
  last: z.string().nullable(),
  streak: z.number().int().min(0),
});
export type SeedGrowth = z.infer<typeof SeedGrowthSchema>;
