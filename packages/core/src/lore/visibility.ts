/**
 * The only way lore text leaves the lore store for an AI prompt.
 * Canon is filtered through what the player (or an NPC) knows: locked entries
 * are never returned, and secrets only once their facts are known.
 */
import type { LoreEntry } from './schema';

export type LoreDetail = 'line' | 'short' | 'full';

export interface VisibleLore {
  id: string;
  name: string;
  text: string;
  secret: string | null;
}

export function isEntryVisible(entry: LoreEntry, knownFacts: ReadonlySet<string>): boolean {
  return entry.requires.every((f) => knownFacts.has(f));
}

export function isSecretUnlocked(entry: LoreEntry, knownFacts: ReadonlySet<string>): boolean {
  return (
    entry.secret !== null &&
    entry.secretRequires.length > 0 &&
    entry.secretRequires.every((f) => knownFacts.has(f))
  );
}

/** Returns the entry at the requested detail, or null if the holder may not know it. */
export function visibleEntry(
  entry: LoreEntry,
  knownFacts: ReadonlySet<string>,
  detail: LoreDetail,
): VisibleLore | null {
  if (!isEntryVisible(entry, knownFacts)) return null;
  const text =
    detail === 'line'
      ? `${entry.name}: ${entry.short.split(/(?<=\.)\s/)[0] ?? entry.short}`
      : detail === 'short'
        ? entry.short
        : `${entry.short}\n\n${entry.full}`.trim();
  return {
    id: entry.id,
    name: entry.name,
    text,
    secret: detail === 'full' && isSecretUnlocked(entry, knownFacts) ? entry.secret : null,
  };
}
