/**
 * World data from the lore folder: the realms (lore/realms.yaml) and the rule
 * tables the engine uses to generate settlements each run (lore/tables/settlements.yaml).
 * Realms are Dave's (provisional names). The settlement tables are placeholders
 * until Dave writes them (decision D20, open question O14).
 */
import { z } from 'zod';
import { IdSchema } from './ids';

export const RealmSchema = z.object({
  id: IdSchema.refine((id) => id.startsWith('realm_'), 'Realm ids start with realm_'),
  name: z.string().min(1).max(60),
  type: z.string().max(40),
  god: z.string().max(80),
  specialization: z.string().max(200),
  /** Hand-written by Dave. Until then a placeholder name. */
  capital: z.object({ id: IdSchema, name: z.string().min(1).max(80) }),
});
export type Realm = z.infer<typeof RealmSchema>;

const Weighted = z.object({ key: z.string().min(1).max(40), weight: z.number().positive() });
export type WeightedOption = z.infer<typeof Weighted>;

export const SettlementTablesSchema = z.object({
  /** true while Dave hasn't written the real tables; shown in the game. */
  placeholder: z.boolean(),
  /** Generated villages or towns per realm each run, besides the home village (D20). */
  perRealm: z.number().int().min(0).max(30),
  homeSize: z.string().min(1),
  sizes: z.array(Weighted).min(1),
  terrains: z.array(Weighted).min(1),
  trades: z.array(Weighted).min(1),
  danger: z.object({ min: z.number().int(), max: z.number().int() }),
  names: z.object({
    first: z.array(z.string().min(1)).min(1),
    last: z.array(z.string().min(1)).min(1),
  }),
});
export type SettlementTables = z.infer<typeof SettlementTablesSchema>;

export const RealmFileSchema = z.object({ realms: z.array(RealmSchema).min(1) });

// --- Bloodlines (lore/bloodlines.yaml) --------------------------------------

export const BloodlineTierSchema = z.enum(['common', 'rare', 'very_rare', 'legendary', 'mythical']);
export type BloodlineTier = z.infer<typeof BloodlineTierSchema>;

export const BloodlineSchema = z.object({
  id: IdSchema.refine((id) => id.startsWith('bloodline_'), 'Bloodline ids start with bloodline_'),
  tier: BloodlineTierSchema,
  name: z.string().min(1).max(60),
  playstyle: z.string().max(120),
  benefit: z.string().min(1).max(400),
  /** Wording awaiting Dave's approval. */
  pending: z.boolean().default(false),
});
export type Bloodline = z.infer<typeof BloodlineSchema>;

export const BloodlineFileSchema = z.object({
  tiers: z
    .array(z.object({ key: BloodlineTierSchema, name: z.string(), odds: z.number().min(0) }))
    .min(1),
  inheritance: z.object({ awakeningChance: z.number().min(0).max(100) }),
  bloodlines: z.array(BloodlineSchema).min(1),
});
export type BloodlineFile = z.infer<typeof BloodlineFileSchema>;

// --- Backgrounds (lore/backgrounds.yaml) ------------------------------------

export const BackgroundSchema = z.object({
  id: IdSchema.refine(
    (id) => id.startsWith('background_'),
    'Background ids start with background_',
  ),
  tier: BloodlineTierSchema,
  name: z.string().min(1).max(60),
  playstyle: z.string().max(120),
  benefit: z.string().min(1).max(400),
  pending: z.boolean().default(false),
});
export type Background = z.infer<typeof BackgroundSchema>;

export const BackgroundFileSchema = z.object({
  tiers: BloodlineFileSchema.shape.tiers,
  backgrounds: z.array(BackgroundSchema).min(1),
});
export type BackgroundFile = z.infer<typeof BackgroundFileSchema>;
