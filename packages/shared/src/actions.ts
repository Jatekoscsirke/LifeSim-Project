/**
 * Player actions. Every action carries a client-generated id so that a retry
 * never applies twice. Milestone 1 ships a few mechanical actions used to test
 * the pipeline; Milestone 2 adds generated options and custom text actions.
 */
import { z } from 'zod';
import { EffectSchema } from './effects';
import { ActionIdSchema, IdSchema } from './ids';
import { SceneIntentSchema } from './scenes';

export const ActionRequestSchema = z.discriminatedUnion('kind', [
  z.object({ id: ActionIdSchema, kind: z.literal('age_up') }),
  z.object({ id: ActionIdSchema, kind: z.literal('rest') }),
  z.object({ id: ActionIdSchema, kind: z.literal('train_stat'), stat: z.string().min(1) }),
  z.object({ id: ActionIdSchema, kind: z.literal('work') }),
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
  /** Walk away from the year's scene; it ends with what was done so far. */
  z.object({ id: ActionIdSchema, kind: z.literal('scene_leave') }),
  /** Development only: applies effects directly. Disabled in release builds. */
  z.object({
    id: ActionIdSchema,
    kind: z.literal('debug_apply_effects'),
    effects: z.array(EffectSchema).min(1),
  }),
]);
export type ActionRequest = z.infer<typeof ActionRequestSchema>;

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
});
export type ActionOutcome = z.infer<typeof ActionOutcomeSchema>;
