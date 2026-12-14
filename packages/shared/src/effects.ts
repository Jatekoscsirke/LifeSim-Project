/**
 * The effect and condition language.
 *
 * Everything the AI invents that has mechanical weight (traits now; skills,
 * items, titles and artifacts later) is expressed with these closed building
 * blocks. The engine interprets them; the AI can only pick from them.
 * Anything that cannot be expressed here becomes a research goal or a failure,
 * never a free power.
 *
 * Stat and affinity keys are strings validated against the lore ruleset
 * (lore/rules.yaml), because the owner decides which stats and schools exist.
 */
import { z } from 'zod';
import { IdSchema } from './ids';

// ---------------------------------------------------------------------------
// Conditions
// ---------------------------------------------------------------------------

export type Condition =
  | { type: 'all'; of: Condition[] }
  | { type: 'any'; of: Condition[] }
  | { type: 'not'; condition: Condition }
  | { type: 'age_between'; min?: number | undefined; max?: number | undefined }
  | { type: 'at_place'; placeId: string }
  | { type: 'in_region'; regionId: string }
  | { type: 'npc_alive'; npcId: string }
  | { type: 'npc_nearby'; npcId: string }
  | { type: 'has_item'; itemId: string }
  | { type: 'money_at_least'; amount: number }
  | { type: 'health_at_least'; amount: number }
  | { type: 'months_left_at_least'; months: number }
  | { type: 'has_trait'; traitId: string }
  | { type: 'has_condition'; conditionId: string }
  | { type: 'stat_at_least'; stat: string; value: number }
  | { type: 'affinity_at_least'; affinity: string; value: number }
  | { type: 'knows_fact'; factId: string }
  | { type: 'flag_set'; flag: string };

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('all'), of: z.array(ConditionSchema).min(1) }),
    z.object({ type: z.literal('any'), of: z.array(ConditionSchema).min(1) }),
    z.object({ type: z.literal('not'), condition: ConditionSchema }),
    z.object({
      type: z.literal('age_between'),
      min: z.number().int().min(0).optional(),
      max: z.number().int().min(0).optional(),
    }),
    z.object({ type: z.literal('at_place'), placeId: IdSchema }),
    z.object({ type: z.literal('in_region'), regionId: IdSchema }),
    z.object({ type: z.literal('npc_alive'), npcId: IdSchema }),
    z.object({ type: z.literal('npc_nearby'), npcId: IdSchema }),
    z.object({ type: z.literal('has_item'), itemId: IdSchema }),
    z.object({ type: z.literal('money_at_least'), amount: z.number().int() }),
    z.object({ type: z.literal('health_at_least'), amount: z.number().int() }),
    z.object({ type: z.literal('months_left_at_least'), months: z.number().min(0).max(12) }),
    z.object({ type: z.literal('has_trait'), traitId: IdSchema }),
    z.object({ type: z.literal('has_condition'), conditionId: IdSchema }),
    z.object({ type: z.literal('stat_at_least'), stat: z.string().min(1), value: z.number() }),
    z.object({
      type: z.literal('affinity_at_least'),
      affinity: z.string().min(1),
      value: z.number(),
    }),
    z.object({ type: z.literal('knows_fact'), factId: IdSchema }),
    z.object({ type: z.literal('flag_set'), flag: z.string().min(1) }),
  ]),
) as z.ZodType<Condition>;

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

export const CONDITION_KINDS = ['wound', 'illness', 'curse', 'blessing', 'mark', 'other'] as const;

export const ConditionInstanceSchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
  kind: z.enum(CONDITION_KINDS),
  severity: z.number().int().min(1).max(5),
  /** null = permanent until removed by an effect. */
  remainingYears: z.number().int().min(1).nullable(),
  description: z.string().default(''),
});
export type ConditionInstance = z.infer<typeof ConditionInstanceSchema>;

/**
 * Quantities that passive modifiers may change. `stat:` and `affinity:` keys are
 * checked against the ruleset; the rest is a closed list the engine knows.
 */
export const FIXED_MODIFIER_TARGETS = [
  'healing_rate',
  'essence_regen',
  'stamina_regen',
  'learning_rate',
  'lifespan_years',
  'reputation_gain',
  'income',
  'illness_resistance',
] as const;

export const ModifierTargetSchema = z
  .string()
  .regex(
    new RegExp(`^(stat:[a-z0-9_]+|affinity:[a-z0-9_]+|${FIXED_MODIFIER_TARGETS.join('|')})$`),
    'Unknown modifier target',
  );

/** Reserved for Milestone 3. Listed now so names never collide. */
export const SKILL_BUILDING_BLOCKS = [
  'damage',
  'heal',
  'move_pull',
  'shield',
  'sense',
  'create_construct',
  'transform',
  'bind',
  'curse',
] as const;

export const EffectSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('stat_change'), stat: z.string().min(1), amount: z.number().int() }),
  z.object({ type: z.literal('health_change'), amount: z.number().int() }),
  z.object({ type: z.literal('money_change'), amount: z.number().int() }),
  z.object({
    type: z.literal('affinity_change'),
    affinity: z.string().min(1),
    amount: z.number().int(),
  }),
  z.object({ type: z.literal('add_condition'), condition: ConditionInstanceSchema }),
  z.object({ type: z.literal('remove_condition'), conditionId: IdSchema }),
  z.object({
    type: z.literal('relationship_change'),
    npcId: IdSchema,
    amount: z.number().int().min(-100).max(100),
    addLabels: z.array(z.string()).default([]),
    removeLabels: z.array(z.string()).default([]),
  }),
  z.object({
    /** How a group of NPCs tends to react to the character (from a trait, title, scar...). */
    type: z.literal('npc_reaction'),
    group: z.string().min(1),
    attitude: z.number().int().min(-3).max(3),
    note: z.string().default(''),
  }),
  z.object({
    /** Makes an event type possible, with a yearly chance, while the condition holds. */
    type: z.literal('event_trigger'),
    eventId: IdSchema,
    yearlyChance: z.number().min(0).max(1),
    when: ConditionSchema.optional(),
  }),
  z.object({
    type: z.literal('passive_modifier'),
    target: ModifierTargetSchema,
    op: z.enum(['add', 'multiply']),
    value: z.number(),
    when: ConditionSchema.optional(),
  }),
  z.object({ type: z.literal('set_flag'), flag: z.string().min(1) }),
  z.object({ type: z.literal('clear_flag'), flag: z.string().min(1) }),
]);
export type Effect = z.infer<typeof EffectSchema>;
export type EffectType = Effect['type'];
