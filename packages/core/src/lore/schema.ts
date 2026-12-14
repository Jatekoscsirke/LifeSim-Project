import { z } from 'zod';
import { IdSchema, RulesetSchema } from '@hollow/shared';

export const LORE_ENTRY_TYPES = [
  'world',
  'region',
  'place',
  'npc',
  'faction',
  'event',
  'item',
  'boss',
  'school',
  'creature',
  'ambition',
  'clue',
] as const;
export type LoreEntryType = (typeof LORE_ENTRY_TYPES)[number];

/** Id prefix each entry type must use, so an id says what it points at. */
export const ID_PREFIX: Record<LoreEntryType, string> = {
  world: 'world_',
  region: 'region_',
  place: 'place_',
  npc: 'npc_',
  faction: 'faction_',
  event: 'event_',
  item: 'item_',
  boss: 'boss_',
  school: 'school_',
  creature: 'creature_',
  ambition: 'ambition_',
  clue: 'clue_',
};

/** Front matter of one lore file. */
export const LoreFrontMatterSchema = z
  .object({
    id: IdSchema,
    type: z.enum(LORE_ENTRY_TYPES),
    name: z.string().min(1),
    triggers: z.array(z.string().min(1)).default([]),
    regions: z.array(IdSchema).default([]),
    priority: z.enum(['low', 'normal', 'high']).default('normal'),
    /** Facts the player must know before this entry is ever sent to the AI. */
    requires: z.array(IdSchema).default([]),
    /** Facts that unlock the secret. With none listed, the secret is never sent. */
    secretRequires: z.array(IdSchema).default([]),
    short: z.string().min(1),
  })
  .strict();

export interface LoreEntry {
  id: string;
  type: LoreEntryType;
  name: string;
  triggers: string[];
  regions: string[];
  priority: 'low' | 'normal' | 'high';
  requires: string[];
  secretRequires: string[];
  short: string;
  full: string;
  secret: string | null;
  /** Repository-relative path, for error messages. */
  file: string;
}

export const LoreManifestSchema = z
  .object({
    version: z.string().min(1),
    title: z.string().min(1),
    canon: z.boolean(),
    facts: z.array(IdSchema).default([]),
  })
  .strict();
export type LoreManifest = z.infer<typeof LoreManifestSchema>;

export { RulesetSchema };
