/**
 * Player actions. Every action carries a client-generated id so that a retry
 * never applies twice. Milestone 1 ships a few mechanical actions used to test
 * the pipeline; Milestone 2 adds generated options and custom text actions.
 */
import { z } from 'zod';
import { ConditionInstanceSchema, EffectSchema } from './effects';
import { ActionIdSchema, IdSchema } from './ids';
import { SceneIntentSchema } from './scenes';
import { FACINGS } from './epitaph';
import { DeedIntentSchema, DeedSizeSchema } from './deeds';

/**
 * What the debug panel can set (D63). Every field is optional; values are absolute.
 * A new age moves the calendar: later ages pass quietly year by year (no AI, no cards
 * in between), earlier ages just turn the clock back.
 */
export const DebugSetSchema = z.object({
  age: z.number().int().min(0).max(300).optional(),
  /** Ageing (D67): body age and strain, to test old age quickly. */
  bodyAge: z.number().min(0).max(400).optional(),
  strain: z.number().min(0).max(200).optional(),
  health: z.number().int().min(0).max(100).optional(),
  maxHealth: z.number().int().min(1).max(100).optional(),
  money: z.number().int().optional(),
  monthsLeft: z.number().min(0).max(12).optional(),
  stats: z.record(z.string(), z.number().int().min(0)).optional(),
  /** Path ranks by path id. */
  paths: z.record(z.string(), z.number().min(0)).optional(),
  socialRank: z.string().min(1).optional(),
  /** Membership rank by id; null leaves the membership. */
  memberships: z.record(z.string(), z.number().int().min(1).nullable()).optional(),
  /** Renown and name in the realm the character is in now. */
  renown: z.number().int().min(0).max(100).optional(),
  repute: z.number().int().min(-100).max(100).optional(),
  locationId: IdSchema.optional(),
  addFlags: z.array(z.string().min(1)).optional(),
  removeFlags: z.array(z.string().min(1)).optional(),
  addCondition: ConditionInstanceSchema.optional(),
  removeConditionIds: z.array(IdSchema).optional(),
  /** Seed traits (D73): the full new list of seed ids, and growth points by seed id. */
  seeds: z.array(z.string().min(1)).max(4).optional(),
  seedGrowth: z.record(z.string(), z.number().int().min(0)).optional(),
  /** D100: the full list of knowledge ids that came up in a scene (heard of, not learned). */
  heard: z.array(z.string().min(1)).max(40).optional(),
});
export type DebugSet = z.infer<typeof DebugSetSchema>;

/** Action kinds that only playtest builds accept (D63). */
export const DEBUG_KINDS: readonly string[] = [
  'debug_apply_effects',
  'debug_set',
  'debug_force_option',
];

/** Ways to do each Actions tab activity (Dave, 2026-12-18). */
export const RestWaySchema = z.enum(['rest', 'quiet_season']);
export const WorkWaySchema = z.enum(['odd_jobs', 'labour', 'trade']);
export const TrainWaySchema = z.enum(['practise', 'drill', 'teacher']);
export type RestWay = z.infer<typeof RestWaySchema>;
export type WorkWay = z.infer<typeof WorkWaySchema>;
export type TrainWay = z.infer<typeof TrainWaySchema>;

export const ActionRequestSchema = z.discriminatedUnion('kind', [
  z.object({ id: ActionIdSchema, kind: z.literal('age_up') }),
  /** Ways to rest, work and train (Actions tab rework). Without a way, the default one. */
  z.object({ id: ActionIdSchema, kind: z.literal('rest'), way: RestWaySchema.optional() }),
  z.object({
    id: ActionIdSchema,
    kind: z.literal('train_stat'),
    stat: z.string().min(1),
    way: TrainWaySchema.optional(),
  }),
  /** Study your path: trains the path's key attributes and grows it. */
  z.object({ id: ActionIdSchema, kind: z.literal('train_path'), path: z.string().min(1) }),
  z.object({
    id: ActionIdSchema,
    kind: z.literal('work'),
    way: WorkWaySchema.optional(),
    /** The path whose trade it is (way "trade" only). */
    path: z.string().min(1).optional(),
  }),
  z.object({ id: ActionIdSchema, kind: z.literal('travel'), placeId: IdSchema }),
  /** The free yearly pick from the year card (D31). Uses no months. */
  z.object({ id: ActionIdSchema, kind: z.literal('year_pick'), optionId: z.string().min(1) }),
  /** One reply in the year's scene, with the intent the AI read from it (D34). */
  z.object({
    id: ActionIdSchema,
    kind: z.literal('scene_reply'),
    text: z.string().max(600),
    intent: SceneIntentSchema,
  }),
  /**
   * An own deed typed in the "write your own" box (D75), with the AI's reading.
   * One roll by the scene rules; months and caps come from its size (rules.yaml).
   */
  z.object({
    id: ActionIdSchema,
    kind: z.literal('own_deed'),
    text: z.string().min(1).max(600),
    size: DeedSizeSchema,
    intent: DeedIntentSchema,
    /** Carries on the moment just told: no months, no gains (the service checks it may). */
    continues: z.boolean().default(false),
    /**
     * A lead the words set out to find (D100): its id, 'unknown' for some particular place or
     * person the character has no trail to, or null. The engine checks it may be found.
     */
    seek: z.string().max(80).nullable().default(null),
    /**
     * What the words ask about or look into (D100): 'k:<knowledge id>', 'd:<discovery id>' or
     * 'l:<lead id>'. Unknown knowledge is learned on a mixed result or better; known things
     * only give the narrator their true text. The engine checks every id.
     */
    topic: z.string().max(80).nullable().default(null),
    /** The same topic already went nowhere in this moment: nothing more comes of asking now. */
    again: z.boolean().default(false),
  }),
  /** Walk away from the year's scene; it ends with what was done so far. */
  z.object({ id: ActionIdSchema, kind: z.literal('scene_leave') }),
  /** The last moment before an old-age death (D70): how the character meets it, and last words. */
  z.object({
    id: ActionIdSchema,
    kind: z.literal('last_moment'),
    facing: z.enum(FACINGS),
    words: z.string().max(300).optional(),
  }),
  /** Development only: applies effects directly. Disabled in release builds. */
  z.object({
    id: ActionIdSchema,
    kind: z.literal('debug_apply_effects'),
    effects: z.array(EffectSchema).min(1),
  }),
  /** Playtest builds only (D63): sets values on the character directly, from the debug panel. */
  z.object({ id: ActionIdSchema, kind: z.literal('debug_set'), set: DebugSetSchema }),
  /** Playtest builds only (D63): starts this year's scene for any option, ignoring its needs. */
  z.object({
    id: ActionIdSchema,
    kind: z.literal('debug_force_option'),
    optionId: z.string().min(1),
  }),
]);
export type ActionRequest = z.infer<typeof ActionRequestSchema>;

/** Scene actions and own deeds carry the AI's reading, so only the game service may build them. */
const SERVICE_ONLY_KINDS: readonly string[] = ['scene_reply', 'scene_leave', 'own_deed'];

/**
 * What the game window may send straight to the engine: everything except the
 * scene actions (those go through the AI reading and the odds first).
 */
export const PlayerActionRequestSchema = ActionRequestSchema.refine(
  (a) => !SERVICE_ONLY_KINDS.includes(a.kind),
  { message: 'Scene replies go through the scene flow, not straight to the engine.' },
);

export const AppliedChangeSchema = z.object({
  path: z.string(),
  before: z.unknown(),
  after: z.unknown(),
});
export type AppliedChange = z.infer<typeof AppliedChangeSchema>;

export const ActionOutcomeSchema = z.object({
  actionId: ActionIdSchema,
  kind: z.string(),
  result: z.enum(['success', 'partial', 'failure', 'rejected']),
  /** Why an action was rejected (rules, costs, time), shown to the player. */
  reason: z.string().nullable(),
  monthsUsed: z.number().min(0),
  rolls: z.array(z.object({ label: z.string(), expression: z.string(), total: z.number() })),
  changes: z.array(AppliedChangeSchema),
  /** Plain-text summary used when narration is unavailable. */
  plainSummary: z.string(),
  /** A scene reply's or own deed's result, 0 (disaster) to 4 (triumph); absent for other actions. */
  beatStep: z.number().int().min(0).max(4).optional(),
  /** A rolled beat's or own deed's d20 face, bonus and target, for the roll window (D88). */
  beatRoll: z
    .object({ roll: z.number().int(), bonus: z.number().int(), target: z.number().int() })
    .optional(),
  /** Set when this action ended the year (its last month spent): the new year's summary. */
  newYear: z.string().optional(),
});
export type ActionOutcome = z.infer<typeof ActionOutcomeSchema>;
