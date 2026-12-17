/**
 * Death and epitaph, step 3 (D68): the epithet table, the ways to face death,
 * and the epitaph's wording. All text lives in lore/epitaph.yaml, Dave's to edit.
 */
import { z } from 'zod';

/** How a character meets an old-age death (the last moment). */
export const FACINGS = ['peace', 'defiant', 'afraid', 'bitter'] as const;
export type Facing = (typeof FACINGS)[number];

/** One epithet rule. Every condition given must hold; the first rule that fits wins. */
export const EpithetRuleSchema = z.object({
  title: z.string().min(1).max(40),
  diedBefore: z.number().int().optional(),
  livedPast: z.number().int().optional(),
  socialRanks: z.array(z.string()).optional(),
  arenaWinsAtLeast: z.number().int().optional(),
  woundsAtLeast: z.number().int().optional(),
  /** The character's highest path is this one, at this rank or more. */
  topPath: z.object({ id: z.string(), rankAtLeast: z.number() }).optional(),
  goldAtLeast: z.number().int().optional(),
});
export type EpithetRule = z.infer<typeof EpithetRuleSchema>;

export const EpitaphContentSchema = z.object({
  epithets: z.array(EpithetRuleSchema),
  lastMoment: z.object({
    /** Shown above the choices. */
    prompt: z.string().min(1),
    facings: z.object(
      Object.fromEntries(
        FACINGS.map((f) => [
          f,
          z.object({
            label: z.string().min(1),
            line: z.string().min(1),
            /** The fallback epitaph's last sentence for this facing. */
            closing: z.string().min(1),
          }),
        ]),
      ) as Record<
        Facing,
        z.ZodObject<{ label: z.ZodString; line: z.ZodString; closing: z.ZodString }>
      >,
    ),
    /** The closing line when a death came without a last moment (sudden deaths). */
    suddenClosing: z.string().min(1),
  }),
  /** The instructions the AI gets for the chronicle paragraph. */
  tone: z.string().min(1),
  /**
   * The no-AI epitaph. Placeholders: {name} {epithet} {born} {birthplace} {cause}
   * {age} {place} {moments} {closing}.
   */
  fallback: z.string().min(1),
});
export type EpitaphContent = z.infer<typeof EpitaphContentSchema>;
