import { describe, expect, it } from 'vitest';
import { FADE_IN_S, FADE_OUT_S, musicGain, SEAM_OUT_S } from '../src/renderer/src/musicGain';

const base = {
  volume: 0.45,
  muted: false,
  position: 60,
  duration: 170,
  sinceStart: 30,
  sinceStop: null,
};

describe('menu music loudness (D76)', () => {
  it('plays at the chosen volume once faded in', () => {
    expect(musicGain(base)).toBeCloseTo(0.45);
  });

  it('is silent when muted', () => {
    expect(musicGain({ ...base, muted: true })).toBe(0);
  });

  it('fades in from silence when it starts', () => {
    expect(musicGain({ ...base, position: 0, sinceStart: 0 })).toBe(0);
    expect(musicGain({ ...base, sinceStart: FADE_IN_S / 2 })).toBeCloseTo(0.225);
    expect(musicGain({ ...base, sinceStart: FADE_IN_S })).toBeCloseTo(0.45);
  });

  it('dips at the loop seam instead of cutting', () => {
    expect(musicGain({ ...base, position: 170 })).toBe(0);
    expect(musicGain({ ...base, position: 170 - SEAM_OUT_S / 2 })).toBeCloseTo(0.225);
    expect(musicGain({ ...base, position: 0 })).toBe(0);
    expect(musicGain({ ...base, position: 1 })).toBeCloseTo(0.45);
  });

  it('fades out when a life starts', () => {
    expect(musicGain({ ...base, sinceStop: 0 })).toBeCloseTo(0.45);
    expect(musicGain({ ...base, sinceStop: FADE_OUT_S / 2 })).toBeCloseTo(0.225);
    expect(musicGain({ ...base, sinceStop: FADE_OUT_S })).toBe(0);
  });

  it('ignores the seam while the track length is unknown', () => {
    expect(musicGain({ ...base, duration: Number.NaN })).toBeCloseTo(0.45);
  });
});
