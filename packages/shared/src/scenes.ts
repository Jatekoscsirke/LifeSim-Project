/**
 * Year scenes (D34, D36): a year-card pick starts a short roleplayed scene.
 * Content lives in lore/year-scenes.yaml (templates, rule sheets, arena tiers,
 * hunt quarry, option -> template and path impact). Every name and number in
 * it is Dave's to decide (D18).
 *
 * The engine owns every number: the AI only reads the player's intent
 * (attribute, boldness, possible) and may shift a beat's result by one step.
 */
import { z } from 'zod';
import { SceneSizeSchema, StoryAimSchema } from './rewards';

const Key = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z][a-z0-9_]*$/, 'use lowercase letters, digits and _');

/** Outcome steps, worst first. Index = step number (0-4). */
export const OUTCOME_STEPS = ['disaster', 'failure', 'mixed', 'success', 'triumph'] as const;
export type OutcomeStep = (typeof OUTCOME_STEPS)[number];

export const SceneBeatDefSchema = z.object({
  label: z.string().min(1).max(60),
  /** Attribute keys this beat checks; the first is the default. */
  attributes: z.array(z.string().min(1)).min(1).max(4),
  /** A fight: a single check until Milestone 4 combat replaces it (D35). */
  fight: z.boolean().default(false),
  /** Extra difficulty for this beat. */
  difficulty: z.number().int().default(0),
});
export type SceneBeatDef = z.infer<typeof SceneBeatDefSchema>;

/** The rule sheet: the most a scene can give or take, before growth (D34). */
export const SceneCapsSchema = z.object({
  stats: z.number().int().min(0),
  gold: z.number().int().min(0),
  renown: z.number().int().min(0),
  name: z.number().int().min(0),
  /** Most health lost, as a share of max health (0-100). */
  healthPct: z.number().int().min(0).max(100),
  goldLoss: z.number().int().min(0),
  nameLoss: z.number().int().min(0),
});
export type SceneCaps = z.infer<typeof SceneCapsSchema>;

export const SceneTemplateSchema = z.object({
  id: Key,
  name: z.string().min(1).max(40),
  beats: z.array(SceneBeatDefSchema).min(1).max(5),
  caps: SceneCapsSchema,
  /** Roles a person met in this scene can have (story hooks for Milestone 2.5). */
  roles: z.array(z.string().min(1).max(40)).min(1),
  /** Plain suggested replies, used when the AI is unavailable. Placeholders. */
  suggestions: z.array(z.string().min(1).max(80)).min(2).max(3),
});
export type SceneTemplate = z.infer<typeof SceneTemplateSchema>;

export const ArenaTierSchema = z.object({
  id: Key,
  name: z.string().min(1).max(40),
  minWins: z.number().int().min(0),
  minRenown: z.number().int().min(0),
  bouts: z.number().int().min(1).max(5),
  purse: z.number().int().min(0),
  difficulty: z.number().int(),
  opponents: z.array(z.string().min(1).max(60)).min(1),
});
export type ArenaTier = z.infer<typeof ArenaTierSchema>;

export const QuarrySchema = z.object({
  id: Key,
  name: z.string().min(1).max(60),
  /** Settlement kinds where it can be found (from year-card.yaml facilities). */
  where: z.array(z.string().min(1)).min(1),
  danger: z.number().int().min(0).max(10),
  minAge: z.number().int().min(0).default(0),
  gold: z.number().int().min(0),
  renown: z.number().int().min(0).default(0),
});
export type Quarry = z.infer<typeof QuarrySchema>;

export const SceneTuningSchema = z.object({
  /** Base target number for a check, before beat and opponent difficulty. */
  baseDifficulty: z.number().int(),
  /** Share of the main path's rank added to every roll. */
  rankRollShare: z.number().min(0).default(0.5),
  /** Targets rise by 1 every this many years of age, up to ageMaxBonus. */
  ageEveryYears: z.number().int().min(1).default(5),
  ageMaxBonus: z.number().int().min(0).default(10),
  /** Children's scenes are easier by this much. */
  childEase: z.number().int().min(0),
  childAgeBelow: z.number().int().min(0),
  /** Under childAgeBelow every penalty cap is multiplied by this. */
  childPenaltyShare: z.number().min(0).max(1),
  /** Attribute caps grow by this share of the attribute's current value. */
  capShareOfAttribute: z.number().min(0),
  /** Gold caps grow per social step and per main-path rank. */
  goldPerSocialStep: z.number().min(0),
  goldPerRank: z.number().min(0),
  /** Renown and name caps grow by this per main-path rank. */
  repPerRank: z.number().min(0),
  /** Margin thresholds: below disaster -> disaster, below 0 -> failure, ... */
  margins: z.object({
    disaster: z.number().int(),
    success: z.number().int(),
    triumph: z.number().int(),
  }),
  /** Multiplies stat and gold gains, by outcome step (5 values). */
  gainShare: z.array(z.number().min(0)).length(5),
  /** Multiplies path impact, by outcome step (5 values). */
  impactShare: z.array(z.number().min(0)).length(5),
  /** Path impact is multiplied by freshStartGrowth while the path is below this rank. */
  freshStartBelow: z.number().min(0),
  freshStartGrowth: z.number().min(0),
  /** An option's second path grows by this share of the main path's growth. */
  secondPathShare: z.number().min(0),
  /** The last beat counts this many times in the scene's overall result. */
  lastBeatWeight: z.number().min(1),
  /** Walking away caps the scene's result at this step (2 = mixed). */
  leaveCapStep: z.number().int().min(0).max(4),
  /** A certain act (D45) scores this step, with no roll. */
  certainStep: z.number().int().min(0).max(4),
  /** A legendary result raises the attribute caps by this factor. */
  legendaryCapBoost: z.number().min(1),
  /** Renown from the option, by outcome step (5 values). */
  renownShare: z.array(z.number().min(0)).length(5),
  /** Health lost in a fight beat, in % of max health, on a disaster and on a failure. */
  fightHealthLossPct: z.object({ disaster: z.number().min(0), failure: z.number().min(0) }),
  woundFromAge: z.number().int().min(0),
  woundMaxHealthPct: z.number().int().min(0).max(50),
  /** Max health never drops below this. */
  minMaxHealth: z.number().int().min(1).max(100),
  legendaryChance: z.number().min(0).max(1),
  personChance: z.number().min(0).max(1),
  /** Roll modifiers shown on the odds card before you roll (D44). Numbers are Dave's to tune. */
  modifiers: z
    .object({
      /** A background, bloodline, membership or social standing that honestly fits the reply. */
      background: z.number().int().default(2),
      bloodline: z.number().int().default(2),
      standing: z.number().int().default(2),
      /** The narrator's judgement of the plan: -1, 0 or +1 times this. */
      judgement: z.number().int().default(3),
      /** Per lasting wound, on physical attributes. */
      woundPhysical: z.number().int().default(-1),
      /** Health below lowHealthBelow (a share of max health), on physical attributes. */
      lowHealthPhysical: z.number().int().default(-2),
      lowHealthBelow: z.number().min(0).max(1).default(0.5),
      physicalAttributes: z
        .array(z.string())
        .default(['strength', 'agility', 'dexterity', 'endurance']),
    })
    .default({
      background: 2,
      bloodline: 2,
      standing: 2,
      judgement: 3,
      woundPhysical: -1,
      lowHealthPhysical: -2,
      lowHealthBelow: 0.5,
      physicalAttributes: ['strength', 'agility', 'dexterity', 'endurance'],
    }),
});
export type SceneTuning = z.infer<typeof SceneTuningSchema>;

export const PATH_IMPACT = {
  trivial: 0.1,
  light: 0.25,
  normal: 0.5,
  serious: 1,
  defining: 2,
} as const;
export const PathImpactSchema = z.enum(['trivial', 'light', 'normal', 'serious', 'defining']);

export const SceneFileSchema = z.object({
  templates: z.array(SceneTemplateSchema).min(1),
  /** Option id -> its template and path impact (D34, D36). */
  options: z.record(
    z.string(),
    z.object({ template: Key, impact: PathImpactSchema, size: SceneSizeSchema.optional() }),
  ),
  arena: z.object({
    optionIds: z.array(z.string()).default([]),
    tiers: z.array(ArenaTierSchema).min(1),
  }),
  hunt: z.object({
    optionIds: z.array(z.string()).default([]),
    quarry: z.array(QuarrySchema).min(1),
  }),
  tuning: SceneTuningSchema,
});
export type SceneFile = z.infer<typeof SceneFileSchema>;

// --- Save state ----------------------------------------------------------------

export const SceneBeatPlanSchema = z.object({
  label: z.string(),
  attributes: z.array(z.string()),
  fight: z.boolean(),
  difficulty: z.number().int(),
  /** Arena opponent or hunt quarry, when there is one. */
  foe: z.string().nullable(),
});
export type SceneBeatPlan = z.infer<typeof SceneBeatPlanSchema>;

export const SceneBeatResultSchema = z.object({
  reply: z.string().max(600),
  attribute: z.string(),
  boldness: z.enum(['cautious', 'steady', 'bold']),
  possible: z.boolean(),
  roll: z.number().int().nullable(),
  bonus: z.number().int(),
  target: z.number().int(),
  shift: z.number().int().min(-1).max(1),
  step: z.number().int().min(0).max(4),
  note: z.string().max(200),
  /** Every modifier added to the roll, by key (D44). Older saves have none. */
  mods: z.array(z.object({ key: z.string(), value: z.number().int() })).default([]),
});
export type SceneBeatResult = z.infer<typeof SceneBeatResultSchema>;

export const SceneStateSchema = z.object({
  optionId: z.string(),
  templateId: z.string(),
  year: z.number().int(),
  plan: z.array(SceneBeatPlanSchema).min(1),
  results: z.array(SceneBeatResultSchema),
  /** Arena tier id or hunt quarry id, for the story. */
  setting: z.string().nullable(),
  /** How big the scene is (D46). Older saves are normal. */
  size: SceneSizeSchema.default('normal'),
  /** A quiet year that turned into something more. */
  twist: z.boolean().default(false),
  /** Story events already turned into rewards this scene, for the narrator and the cap. */
  events: z.array(z.string()).default([]),
  /** A knowledge id the narrator may let come up; learned only if a reply goes after it (Dave). */
  hint: z.string().nullable().default(null),
});
export type SceneState = z.infer<typeof SceneStateSchema>;

export const StoryHookSchema = z.object({
  year: z.number().int(),
  age: z.number().int(),
  optionId: z.string(),
  role: z.string(),
  legendary: z.boolean().default(false),
});
export type StoryHook = z.infer<typeof StoryHookSchema>;

/** What the AI reads from a free-text reply (D34). The engine rolls with it. */
export const SceneIntentSchema = z.object({
  attribute: z.string().min(1).max(40),
  boldness: z.enum(['cautious', 'steady', 'bold']),
  /** False when the reply is impossible in the scene (it fails without a roll). */
  possible: z.boolean(),
  /** The AI's judgement of the roleplay: one step worse, none, or one better. */
  shift: z.number().int().min(-1).max(1),
  note: z.string().max(200),
  /** Trait keys from the list the engine offered that honestly fit the reply (D44). */
  traits: z.array(z.string().max(80)).max(8).default([]),
  /**
   * A deliberate act fully in the character's control (letting go, jumping down, giving up):
   * it happens as written, with no roll. Outcomes the player states are read as attempts.
   */
  certain: z.boolean().default(false),
  /** What the reply aims at, from a fixed list (D46). The engine decides what it becomes. */
  aims: z.array(StoryAimSchema).max(2).default([]),
  /** The reply goes after the scene's hint topic (asks, digs, follows it up): only then is it learned. */
  pursuesHint: z.boolean().default(false),
  /** What kind of moment this is, from the fixed situation list (lore/seeds.yaml, D73). */
  situations: z.array(z.string().max(40)).max(4).default([]),
});
export type SceneIntent = z.infer<typeof SceneIntentSchema>;
