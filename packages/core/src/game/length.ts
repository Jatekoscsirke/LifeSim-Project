/**
 * How long the AI may write for one moment in the dialogue box (D83). The caps
 * are app settings, changed in the debug panel (F9); 0 turns a cap off. They are
 * dynamic (Dave, 2026-12-18): ordinary moments get the normal cap, big moments
 * (a big scene, a triumph, a disaster, a twist) the big one. They only go into
 * the prompt: the game never cuts what the AI wrote, so an overrun is paged in
 * the box and kept whole in the Chronicle.
 */

export interface WordCaps {
  /** Most words for an ordinary moment; 0 = no cap. */
  normal: number;
  /** Most words for a big moment; 0 = no cap. */
  big: number;
}

/** About two or three sentences for an ordinary moment, twice that for a big one (Dave, 2026-12-18). */
export const DEFAULT_WORD_CAPS: Readonly<WordCaps> = { normal: 60, big: 120 };
/** The lowest and highest cap the debug panel accepts; 0 means no cap. */
export const SCENE_WORDS_MIN = 20;
export const SCENE_WORDS_MAX = 400;
/** No cap at all: the lengths from before D83. */
export const NO_WORD_CAPS: Readonly<WordCaps> = { normal: 0, big: 0 };

/** One stored or typed cap made safe: 0 (off), or a whole number in range. Anything else is the fallback. */
export function cleanCap(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  if (v <= 0) return 0;
  return Math.min(SCENE_WORDS_MAX, Math.max(SCENE_WORDS_MIN, Math.round(v)));
}

/** Both caps made safe; a missing or broken one falls back to its default. */
export function cleanWordCaps(v: unknown): WordCaps {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Partial<
    Record<keyof WordCaps, unknown>
  >;
  return {
    normal: cleanCap(o.normal, DEFAULT_WORD_CAPS.normal),
    big: cleanCap(o.big, DEFAULT_WORD_CAPS.big),
  };
}

/**
 * The cap for a moment that answers a question or an examine (D97): a third more
 * than the normal cap (60 -> 80), so the answer fits before the story moves on.
 * Never above the big cap; 0 stays 0 (no cap).
 */
export function answerCap(caps: Readonly<WordCaps>): number {
  if (!caps.normal) return 0;
  const up = Math.round((caps.normal * 4) / 3);
  return caps.big ? Math.min(caps.big, up) : up;
}

/** A word range under the cap: the top comes down to the cap, the bottom to 60% of it. */
export function capWords(range: readonly [number, number], cap: number): [number, number] {
  const [lo, hi] = range;
  if (!cap || hi <= cap) return [lo, hi];
  return [Math.min(lo, Math.round(cap * 0.6)), cap];
}

/** The prompt line that holds the AI to the cap; empty when there is none. */
export function wordCapLine(cap: number): string {
  return cap
    ? `Hard limit: at most ${cap} words in all, narration and dialogue together, so it fits the dialogue box.`
    : '';
}
