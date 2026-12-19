/**
 * Plays a track while `on`, looping, with the fades from musicGain (D76). The menu theme
 * plays on the menus and Dave's "Harbor and Meadow" while a life is played (D92); a new
 * track fades the old one out and itself in. Electron is set to allow sound before the
 * first click; if playback is still refused, it starts on the player's first click or key press.
 */
import { useEffect, useRef } from 'react';
import gameTheme from './assets/game-theme.ogg';
import menuTheme from './assets/menu-theme.ogg';
import { FADE_OUT_S, musicGain } from './musicGain';

/** The tracks: the menu theme (D76) and the music while playing a life (D92). */
export const TRACKS = { menu: menuTheme, game: gameTheme } as const;

const TICK_MS = 50;

export function useMusic(
  track: keyof typeof TRACKS,
  on: boolean,
  volume: number,
  muted: boolean,
): void {
  const setting = useRef({ volume, muted });
  setting.current = { volume, muted };

  useEffect(() => {
    if (!on) return;
    const audio = new Audio(TRACKS[track]);
    audio.loop = true;
    audio.volume = 0;
    const started = performance.now();
    let stopped: number | null = null;
    let disposed = false;

    const retry = () => {
      removeRetry();
      if (!disposed) void audio.play().catch(() => undefined);
    };
    const removeRetry = () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
    audio.play().catch(() => {
      window.addEventListener('pointerdown', retry);
      window.addEventListener('keydown', retry);
    });

    const timer = window.setInterval(() => {
      const now = performance.now();
      audio.volume = musicGain({
        ...setting.current,
        position: audio.currentTime,
        duration: audio.duration,
        sinceStart: (now - started) / 1000,
        sinceStop: stopped === null ? null : (now - stopped) / 1000,
      });
      if (stopped !== null && now - stopped >= FADE_OUT_S * 1000) {
        window.clearInterval(timer);
        audio.pause();
        audio.removeAttribute('src');
      }
    }, TICK_MS);

    return () => {
      disposed = true;
      removeRetry();
      stopped = performance.now();
    };
  }, [on, track]);
}
