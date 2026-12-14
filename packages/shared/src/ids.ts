import { z } from 'zod';

/**
 * Record ids are stable, lowercase snake_case with a type prefix:
 * `npc_queen_of_strings`, `place_ashford`, `gen_npc_3f2a91c0` (AI-generated, this save only).
 */
export const ID_PATTERN = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/;

export const IdSchema = z
  .string()
  .regex(ID_PATTERN, 'Ids are lowercase snake_case with a prefix, e.g. npc_mira');

/** Prefix used for records the AI generates in one save. */
export const GENERATED_PREFIX = 'gen_';

export function isGeneratedId(id: string): boolean {
  return id.startsWith(GENERATED_PREFIX);
}

/** Action ids are client-generated UUIDs, so a retried request carries the same id. */
export const ActionIdSchema = z.uuid();
