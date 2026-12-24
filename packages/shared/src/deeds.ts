/**
 * Custom free-text actions (D75). Outside a year scene the player can type
 * anything into the "write your own" box. The AI only reads it: either it is
 * something a button already does (the same action runs, by the same rules),
 * an own deed (one roll by the scene rules, with capped rewards), or refused.
 * Every number lives in rules.yaml (`deeds`) and is Dave's to decide.
 */
import { z } from 'zod';

/** How long an own deed takes. The engine turns the size into months and caps. */
export const DEED_SIZES = ['brief', 'season', 'half_year'] as const;
export const DeedSizeSchema = z.enum(DEED_SIZES);
export type DeedSize = (typeof DEED_SIZES)[number];

export const DeedSizeRulesSchema = z.object({
  /** Words for the size, shown on the card ("a season"). */
  name: z.string().min(1).max(40),
  months: z.number().int().min(1).max(12),
  /** Most attribute points the deed can give. */
  stats: z.number().int().min(0),
  /** Most gold the deed can earn (only when it is done for money). */
  gold: z.number().int().min(0),
  /** Most health lost, as a share of max health (only when the deed is risky). */
  healthPct: z.number().int().min(0).max(100),
});
export type DeedSizeRules = z.infer<typeof DeedSizeRulesSchema>;

export const DeedRulesSchema = z.object({
  sizes: z.object({
    brief: DeedSizeRulesSchema,
    season: DeedSizeRulesSchema,
    half_year: DeedSizeRulesSchema,
  }),
  /** Extra difficulty on a deed's roll, on top of the scene base and age. */
  difficulty: z.number().int().default(0),
  /**
   * Follow-ups in one moment (Dave): lines that carry on the moment just told (answering
   * someone, the next line of a talk) cost no months and give no gains. After this many
   * in a row, the next line is a new deed again.
   */
  followUps: z.number().int().min(0).default(8),
});
export type DeedRules = z.infer<typeof DeedRulesSchema>;

export const DEFAULT_DEED_RULES: DeedRules = {
  sizes: {
    brief: { name: 'brief', months: 1, stats: 1, gold: 5, healthPct: 10 },
    season: { name: 'a season', months: 3, stats: 1, gold: 15, healthPct: 20 },
    half_year: { name: 'half a year', months: 6, stats: 2, gold: 30, healthPct: 30 },
  },
  difficulty: 0,
  followUps: 8,
};

/** What the engine needs from the AI's reading of a deed. It rolls with it. */
export const DeedIntentSchema = z.object({
  attribute: z.string().min(1).max(40),
  boldness: z.enum(['cautious', 'steady', 'bold']),
  /** The AI's judgement of the plan: one step worse, none, or one better. */
  shift: z.number().int().min(-1).max(1),
  note: z.string().max(200),
  /** Trait keys from the list the engine offered that honestly fit (D44). */
  traits: z.array(z.string().max(80)).max(8).default([]),
  /** Situations from the fixed list (D73). */
  situations: z.array(z.string().max(40)).max(4).default([]),
  /** Done for money: only then can it earn gold. */
  earns: z.boolean(),
  /** Can hurt the character: only then can it cost health. A risky deed always rolls. */
  risky: z.boolean(),
  /**
   * The outcome is truly uncertain and failing matters (Dave: roll only for what needs it,
   * like D&D). False for ordinary things a person simply does: it happens, with no roll.
   */
  roll: z.boolean().default(true),
});
export type DeedIntent = z.infer<typeof DeedIntentSchema>;

/** Button actions a typed action can match. */
export const CUSTOM_MATCHES = [
  'rest',
  'work',
  'train_stat',
  'travel',
  'year_option',
  'lead',
] as const;

/**
 * The AI's whole reading of a typed action. It never changes the game: the
 * engine turns it into one action and checks it like any other.
 */
export const CustomReadSchema = z.object({
  /** match = a button already does this; deed = something of their own; refuse = not possible. */
  kind: z.enum(['match', 'deed', 'refuse']),
  /** For a match: which button, and its target (attribute key, place id or year option id). */
  match: z.enum(CUSTOM_MATCHES),
  target: z.string().max(80),
  size: DeedSizeSchema,
  attribute: z.string().min(1).max(40),
  boldness: z.enum(['cautious', 'steady', 'bold']),
  shift: z.number().int().min(-1).max(1),
  /** One short line for the player: the judgement, or why it is refused. */
  note: z.string().max(200),
  traits: z.array(z.string().max(80)).max(8).default([]),
  situations: z.array(z.string().max(40)).max(4).default([]),
  earns: z.boolean(),
  risky: z.boolean(),
  /** A deed needs a roll: someone or something resists, danger, skill under pressure, or chance. */
  roll: z.boolean(),
  /** The words carry on the moment just told (answer someone, the next line of a talk). */
  continues: z.boolean(),
  /** D100: a lead id from the list the engine offered, 'unknown', or '' (see the own_deed action). */
  seek: z.string().max(80).default(''),
  /** D100: an id from the topics the engine offered ('k:', 'd:' or 'l:'), or ''. */
  topic: z.string().max(80).default(''),
});
export type CustomRead = z.infer<typeof CustomReadSchema>;
