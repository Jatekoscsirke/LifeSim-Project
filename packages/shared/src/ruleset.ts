/**
 * The ruleset comes from the lore (lore/rules.yaml): which stats and magical
 * affinities exist, starting values and the cost scale for traits. The owner
 * decides these; the M1 values are placeholders.
 */
import { z } from 'zod';

const KeySchema = z.string().regex(/^[a-z][a-z0-9_]*$/);

/**
 * One importance rule for the event log: a change to a state path that makes
 * a log line matter. `*` matches one path segment. `when` narrows the change:
 * added (from nothing), up or down (numbers), any. `atLeast` is the smallest
 * size of a number change that counts.
 */
export const ImportanceRuleSchema = z.object({
  path: z.string().regex(/^[a-zA-Z*]+(\.[a-zA-Z0-9_*]+)*$/),
  score: z.number().int().min(1).max(10),
  why: z.string().min(1).max(60),
  when: z.enum(['any', 'added', 'up', 'down']).default('any'),
  atLeast: z.number().min(0).default(0),
});
export type ImportanceRule = z.infer<typeof ImportanceRuleSchema>;

export const RulesetSchema = z.object({
  stats: z.array(z.object({ key: KeySchema, name: z.string(), start: z.number().int() })).min(1),
  affinities: z.array(z.object({ key: KeySchema, name: z.string() })),
  startingMoney: z.number().int().min(0),
  startingHealth: z.number().int().min(1).max(100),
  /** Traits must cost between these totals (upsides minus downsides). */
  traitBudget: z.object({ min: z.number(), max: z.number() }),
  /** Months each action uses. Tuned in playtests. */
  timeCosts: z.record(z.string(), z.number().min(0).max(12)),
  /** Starting attributes (D24): each between min and max, spending exactly `points`. */
  creation: z
    .object({ min: z.number().int().min(0), max: z.number().int(), points: z.number().int() })
    .refine((c) => c.min <= c.max, 'creation.min must not exceed creation.max'),
  /** Youngest age for each action (D21). An action that isn't listed has no age limit. */
  ageGates: z.record(z.string(), z.number().int().min(0)).default({}),
  /** The calendar year every life starts in. */
  startYear: z.number().int(),
  /** The month budget each year (D31); the Actions tab spends it. */
  monthsPerYear: z.number().int().min(1).max(12),
  /**
   * How much each event log line matters (1-10), so the epitaph can pick a
   * life's key moments. A line scores the highest of its action's base and
   * every rule its changes match.
   */
  importance: z
    .object({
      /** Base score per action kind; kinds not listed use `default`. */
      base: z.record(z.string(), z.number().int().min(1).max(10)).default({}),
      default: z.number().int().min(1).max(10).default(1),
      /** Extra score for how a scene step turned out (disaster ... triumph). */
      sceneOutcomes: z.record(z.string(), z.number().int().min(1).max(10)).default({}),
      rules: z.array(ImportanceRuleSchema).default([]),
    })
    .default({ base: {}, default: 1, sceneOutcomes: {}, rules: [] }),
  /** Numbers for the Actions tab activities. */
  activities: z.object({
    /** Each repeat of an activity in the same year gives this share of the last: 1, 0.6, 0.36... */
    repeatFactor: z.number().min(0).max(1),
    restRoll: z.string().regex(/^\d+d\d+([+-]\d+)?$/),
    workRoll: z.string().regex(/^\d+d\d+([+-]\d+)?$/),
    /** Work pays the roll plus the average attribute divided by this. */
    workAverageDivisor: z.number().min(1),
    /** Training on a d20 (D49). */
    training: z.object({
      /** A roll at or below this hurts, for this much health. */
      hurtAtOrBelow: z.number().int().min(0),
      injury: z
        .tuple([z.number().int().min(0), z.number().int().min(0)])
        .refine(([lo, hi]) => lo <= hi, 'injury is [least, most]'),
      /** The gain for each roll band, highest first: from this roll up, gain this. */
      bands: z
        .array(z.object({ from: z.number().int(), gain: z.number().int().min(0) }))
        .min(1)
        .refine(
          (b) => b.every((x, i) => i === 0 || x.from < b[i - 1]!.from),
          'training bands must be listed from the highest roll down',
        ),
      /** Gains scale up by 1 for every this many points the attribute already has (D23). */
      scalePer: z.number().int().min(1),
    }),
  }),
});
export type Ruleset = z.infer<typeof RulesetSchema>;
