/**
 * The title-screen music's loudness over time (D76), kept free of browser code so it
 * can be tested. The player's volume is multiplied by the lowest of three fades:
 * a fade-in when the music starts, a short dip at the loop seam, and a fade-out
 * when a life starts.
 */
export const FADE_IN_S = 2;
export const FADE_OUT_S = 1.2;
/** The track's end fades out over this long, and its start fades back in. */
export const SEAM_OUT_S = 1.5;
export const SEAM_IN_S = 0.5;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export interface MusicMoment {
  /** The player's setting, 0 to 1. */
  volume: number;
  muted: boolean;
  /** Seconds into the track, and its length (0 or NaN while it loads). */
  position: number;
  duration: number;
  /** Seconds since the music started playing. */
  sinceStart: number;
  /** Seconds since the fade-out began, or null while it should keep playing. */
  sinceStop: number | null;
}

/** The element volume to use now, 0 to 1. */
export function musicGain(m: MusicMoment): number {
  if (m.muted) return 0;
  const fadeIn = clamp01(m.sinceStart / FADE_IN_S);
  const seam =
    Number.isFinite(m.duration) && m.duration > 0
      ? Math.min(clamp01((m.duration - m.position) / SEAM_OUT_S), clamp01(m.position / SEAM_IN_S))
      : 1;
  const fadeOut = m.sinceStop === null ? 1 : clamp01(1 - m.sinceStop / FADE_OUT_S);
  return clamp01(m.volume) * Math.min(fadeIn, seam, fadeOut);
}
