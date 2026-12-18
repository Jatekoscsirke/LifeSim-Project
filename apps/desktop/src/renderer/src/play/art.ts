/**
 * Picking art for the play screen (game-style play screen). Place pictures are named
 * `<kind>-<name>` (kind: capital, town, village, hamlet, or any); a place gets one of
 * its kind, else one of kind `any`, else any picture, always the same one for the same
 * place. A scene's speaker gets one of Dave's villager portraits, the same one for the
 * whole scene. Pure functions, so they can be tested without the bundler.
 */

/** A small stable hash of a string (FNV-1a), for picking the same art every time. */
export function hashOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The file name without folders and extension, e.g. `village-ash-hollow`. */
export function baseName(path: string): string {
  return (path.split('/').pop() ?? path).replace(/\.[^.]+$/, '');
}

/** Picks a place picture by the place's kind, stable for the same place. */
export function pickPlaceArt(
  files: Record<string, string>,
  place: { id: string; kind: string } | undefined,
): string | null {
  const paths = Object.keys(files).sort();
  if (paths.length === 0) return null;
  const kind = place?.kind ?? 'any';
  const ofKind = paths.filter((p) => baseName(p).startsWith(`${kind}-`));
  const general = paths.filter((p) => baseName(p).startsWith('any-'));
  const pool = ofKind.length ? ofKind : general.length ? general : paths;
  return files[pool[hashOf(place?.id ?? '') % pool.length]!] ?? null;
}

/** Picks a portrait from a pool, stable for the same key. */
export function pickPortrait(files: Record<string, string>, key: string): string | null {
  const paths = Object.keys(files).sort();
  if (paths.length === 0) return null;
  return files[paths[hashOf(key) % paths.length]!] ?? null;
}
