/**
 * The rules fingerprint (D72): a short code for everything that decides what an
 * action does. Stored on every action, so the game can tell when a life was
 * played under rules that have since changed.
 */
import { createHash } from 'node:crypto';
import { canonicalJson, ENGINE_RULES_VERSION } from '@hollow/engine';
import { SAVE_SCHEMA_VERSION } from '@hollow/shared';
import type { LoreBible } from '../lore/importer';

export function rulesFingerprint(lore: Pick<LoreBible, 'rules' | 'yearContent'>): string {
  const all = canonicalJson({
    engine: ENGINE_RULES_VERSION,
    save: SAVE_SCHEMA_VERSION,
    rules: lore.rules,
    content: lore.yearContent,
  });
  return createHash('sha256').update(all).digest('hex').slice(0, 16);
}
