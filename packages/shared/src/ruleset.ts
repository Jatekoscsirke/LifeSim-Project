/**
 * The ruleset comes from the lore (lore/rules.yaml): which stats and magical
 * affinities exist, starting values and the cost scale for traits. The owner
 * decides these; the M1 values are placeholders.
 */
import { z } from 'zod';

const KeySchema = z.string().regex(/^[a-z][a-z0-9_]*$/);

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
});
export type Ruleset = z.infer<typeof RulesetSchema>;
