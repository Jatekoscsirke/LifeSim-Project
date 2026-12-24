/**
 * The ruleset comes from the lore (lore/rules.yaml): which stats and magical
 * affinities exist, starting values and the cost scale for traits. The owner
 * decides these; the M1 values are placeholders.
 */
import { z } from 'zod';
import { DEFAULT_DEED_RULES, DeedRulesSchema } from './deeds';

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

const LinesSchema = z.object({
  name: z.string().min(1),
  about: z.string().min(1),
  /** Shown on the year card; null for none. */
  warning: z.string().nullable(),
  /** Warn every year in this condition, or only the year it is reached. */
  warnEveryYear: z.boolean(),
});

/**
 * Ageing (D65). Each Age Up: body age grows by the rate (bloodline, Vitality,
 * comfort), hardship adds strain (mostly recoverable), then death is rolled
 * from body age plus strain on a Gompertz-Makeham curve.
 */
export const AgeingRulesSchema = z.object({
  baseRate: z.number().min(0),
  minRate: z.number().min(0),
  vitality: z.object({
    stat: z.string(),
    average: z.number(),
    perPoint: z.number().min(0),
    maxBonus: z.number().min(0),
    maxPenalty: z.number().min(0),
  }),
  risk: z.object({
    /** Flat yearly risk from this age on (none for children). */
    background: z.number().min(0).max(1),
    backgroundFromAge: z.number().int().min(0),
    /** Ageing risk: scale * e^(growth * (body age + strain)). */
    scale: z.number().min(0),
    growth: z.number().min(0),
  }),
  strain: z.object({
    /** Share of hardship that ages the body for good; the rest is strain. */
    permanentShare: z.number().min(0).max(1),
    /** Share of strain that heals each year without hardship. */
    recoverPerYear: z.number().min(0).max(1),
  }),
  /** Social ranks that live in comfort (slower ageing) or poverty (strain). */
  comfortRanks: z.array(z.string()),
  comfort: z.number(),
  povertyRanks: z.array(z.string()),
  poverty: z.number().min(0),
  /** Strain in a year with hard labour (Actions tab rework: other work adds none). */
  labour: z.number().min(0),
  /** Permanent wear in a year with an arena scene. */
  arenaWear: z.number().min(0),
  /** Body years added by each new lasting wound (times frailty). */
  woundYears: z.number().min(0),
  /** A heavy hit: losing at least this share of max health in one action adds hardship (times frailty). */
  heavyHit: z.object({ share: z.number().min(0).max(1), hardship: z.number().min(0) }),
  /**
   * Frailty: the older the body, the more each injury costs (Dave, D67). The cost is
   * doubled for every `doublesEvery` body years past `pivot`, between `min` and `max`.
   */
  frailty: z.object({
    pivot: z.number(),
    doublesEvery: z.number().min(1),
    min: z.number().min(0),
    max: z.number().min(0),
  }),
  /** Strain from a year's picked option, by option id (drink, hard trades...). */
  optionStrain: z.record(z.string(), z.number().min(0)).default({}),
  /** Ageing speed by bloodline id (1 = normal, 0.6 = slow); unlisted bloodlines age normally. */
  bloodlines: z.record(z.string(), z.number().min(0.05).max(3)).default({}),
  /** Bands: hale when the body is this many years younger, worn when this many older. */
  haleBelow: z.number(),
  wornAbove: z.number(),
  /** Worn also from this yearly risk of death, so old age shows even on a body that kept pace. */
  wornRisk: z.number().min(0).max(1),
  /** Failing and dying by this year's risk of death. */
  failingRisk: z.number().min(0).max(1),
  dyingRisk: z.number().min(0).max(1),
  conditions: z.object({
    hale: LinesSchema,
    sound: LinesSchema,
    worn: LinesSchema,
    failing: LinesSchema,
    dying: LinesSchema,
  }),
  /** Causes of death as recorded; {scene} is the scene's name. */
  causes: z.object({
    old_age: z.string(),
    wounds: z.string(),
    arena: z.string(),
    scene: z.string(),
    debug: z.string(),
  }),
  /** The line added to the story when the character dies; {name} is their name. */
  deathLine: z.string(),
});
export type AgeingRules = z.infer<typeof AgeingRulesSchema>;

const line = (name: string, about: string) => ({
  name,
  about,
  warning: null,
  warnEveryYear: false,
});
/** Fallback for rulesets without an ageing section (tests); the game's values are in rules.yaml. */
export const DEFAULT_AGEING: AgeingRules = {
  baseRate: 1,
  minRate: 0.3,
  vitality: { stat: 'vitality', average: 5.5, perPoint: 0.01, maxBonus: 0.1, maxPenalty: 0.06 },
  risk: { background: 0.0005, backgroundFromAge: 16, scale: 0.00002, growth: 0.115 },
  strain: { permanentShare: 0.2, recoverPerYear: 0.15 },
  comfortRanks: [],
  comfort: -0.1,
  povertyRanks: [],
  poverty: 0.1,
  labour: 0.08,
  arenaWear: 0.4,
  woundYears: 2,
  heavyHit: { share: 0.25, hardship: 1 },
  frailty: { pivot: 50, doublesEvery: 10, min: 0.25, max: 4 },
  optionStrain: {},
  bloodlines: {},
  haleBelow: 5,
  wornAbove: 5,
  wornRisk: 0.015,
  failingRisk: 0.03,
  dyingRisk: 0.2,
  conditions: {
    hale: line('Hale', 'Younger than your years'),
    sound: line('Sound', 'About your age'),
    worn: line('Worn', 'Older than your years'),
    failing: line('Failing', 'Decline has begun'),
    dying: line('Dying', 'This year may be your last'),
  },
  causes: {
    old_age: 'Died of old age',
    wounds: 'Died of wounds',
    arena: 'Killed in the arena',
    scene: 'Died in {scene}',
    debug: 'Killed by the debug panel',
  },
  deathLine: '{name} dies.',
};

const Dice = z.string().regex(/^\d+d\d+([+-]\d+)?$/);
const Bands = z
  .array(z.object({ from: z.number().int(), gain: z.number().int().min(0) }))
  .min(1)
  .refine(
    (b) => b.every((x, i) => i === 0 || x.from < b[i - 1]!.from),
    'bands must be listed from the highest roll down',
  );

/**
 * The ways to do each Actions tab activity (Actions tab rework, Dave 2026-12-18).
 * Months and youngest ages live in timeCosts and ageGates under "kind:way" keys.
 */
export const WaysSchema = z.object({
  /** Odd jobs: this roll in gold. */
  oddJobs: z.object({ pay: Dice }),
  /** Hard labour: the roll plus these attributes added up and divided. The only labour strain. */
  labour: z.object({
    pay: Dice,
    attributes: z.array(z.string()).min(1),
    divisor: z.number().min(1),
  }),
  /** Your trade: the roll, the path's key attributes added up and divided, plus gold per rank. */
  trade: z.object({
    pay: Dice,
    divisor: z.number().min(1),
    perRank: z.number().min(0),
    pathGrowth: z.number().min(0),
    minRank: z.number().min(0),
  }),
  /** Practise: a d20 against these bands (gains scaled as training, D23). */
  practise: z.object({ bands: Bands }),
  /** Study your path: one d20 per key attribute against these bands; the path grows. */
  study: z.object({ bands: Bands, pathGrowth: z.number().min(0), minRank: z.number().min(0) }),
  /** Pay a teacher: the price in gold and the bonus on the d20; never hurts. */
  teacher: z.object({ price: z.number().int().min(0), bonus: z.number().int().min(0) }),
  /** A quiet season: this heal, and this share of current strain cleared. */
  quietSeason: z.object({ heal: Dice, strainShare: z.number().min(0).max(1) }),
});
export type Ways = z.infer<typeof WaysSchema>;

export const RulesetSchema = z.object({
  stats: z
    .array(
      z.object({
        key: KeySchema,
        name: z.string(),
        start: z.number().int(),
        /** One line on what it is, shown in its tooltip (Dave, 2026-12-17). */
        about: z.string().max(120).optional(),
      }),
    )
    .min(1),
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
  /**
   * Scene memories (D85): which ones later scene prompts get. Every memory from the
   * last `recentYears` years, plus older ones scoring at least `keepFrom` (they never
   * fade), at most `keepMax` of those, newest first.
   */
  memory: z
    .object({
      recentYears: z.number().int().min(0).max(20),
      keepFrom: z.number().int().min(1).max(10),
      keepMax: z.number().int().min(0).max(20),
    })
    .default({ recentYears: 3, keepFrom: 6, keepMax: 5 }),
  /**
   * Open story threads (D91): at most `maxOpen` open (a new one pushes the oldest that
   * can fade out); a thread fades after `fadeYears` years without coming up, unless the
   * moment that opened it scored at least `keepFrom` (D66).
   */
  threads: z
    .object({
      maxOpen: z.number().int().min(1).max(20),
      fadeYears: z.number().int().min(1).max(50),
      keepFrom: z.number().int().min(1).max(11),
    })
    .default({ maxOpen: 5, fadeYears: 5, keepFrom: 6 }),
  /** Ageing and death (D65, D67). Every number and line is Dave's to tune. */
  ageing: AgeingRulesSchema.default(DEFAULT_AGEING),
  /** Own deeds typed in the "write your own" box (D75): months and caps by size. */
  deeds: DeedRulesSchema.default(DEFAULT_DEED_RULES),
  /** Numbers for the Actions tab activities. */
  activities: z.object({
    /** Each repeat of an activity in the same year gives this share of the last: 1, 0.6, 0.36... */
    repeatFactor: z.number().min(0).max(1),
    restRoll: z.string().regex(/^\d+d\d+([+-]\d+)?$/),
    /**
     * Letting the year pass turns unused months into one quiet rest: this roll,
     * plus 1 health for every `quietRestPer` unused months. No repeats stack (Dave, 2026-12-17).
     */
    quietRestRoll: z.string().regex(/^\d+d\d+([+-]\d+)?$/),
    quietRestPer: z.number().int().min(1),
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
    /** Ways to work, train and rest (Actions tab rework, Dave 2026-12-18). */
    ways: WaysSchema,
  }),
});
export type Ruleset = z.infer<typeof RulesetSchema>;
