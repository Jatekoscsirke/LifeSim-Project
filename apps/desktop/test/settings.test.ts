import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanVolume, DEFAULT_MUSIC_VOLUME, Settings, type KeyCrypto } from '../src/main/settings';

/** A stand-in for Electron safeStorage: "encrypts" by prefixing, and can be told to fail. */
function fakeCrypto(opts: { failDecrypt?: boolean } = {}): KeyCrypto {
  return {
    isEncryptionAvailable: () => true,
    encryptString: (plain) => Buffer.from(`enc:${plain}`),
    decryptString: (buf) => {
      if (opts.failDecrypt) throw new Error('Error while decrypting the ciphertext provided');
      return buf.toString().replace(/^enc:/, '');
    },
  };
}

const dir = () => mkdtempSync(join(tmpdir(), 'hollow-settings-'));

describe('settings', () => {
  it('stores keys encrypted and reads them back', () => {
    const d = dir();
    const s = new Settings(d, fakeCrypto());
    s.setKey('anthropic', ' sk-test ');
    s.aiMode = 'anthropic';
    const again = new Settings(d, fakeCrypto());
    expect(again.key('anthropic')).toBe('sk-test');
    expect(again.aiMode).toBe('anthropic');
    expect(readFileSync(join(d, 'settings.json'), 'utf8')).not.toContain('sk-test');
    expect(existsSync(join(d, 'settings.json.tmp'))).toBe(false);
  });

  it('drops a key it cannot decrypt and falls back to the mock AI instead of crashing', () => {
    const d = dir();
    const s = new Settings(d, fakeCrypto());
    s.setKey('openai', 'sk-x');
    s.aiMode = 'openai';
    const broken = new Settings(d, fakeCrypto({ failDecrypt: true }));
    expect(broken.key('openai')).toBeNull();
    expect(broken.aiMode).toBe('mock');
    expect(broken.hasKey('openai')).toBe(false);
    expect(broken.takeNotices().join(' ')).toMatch(/could not be read/);
    expect(broken.takeNotices()).toEqual([]);
    // The removal is saved, so the next start is clean.
    expect(new Settings(d, fakeCrypto()).hasKey('openai')).toBe(false);
  });

  it('starts with defaults when the settings file is damaged, keeping a copy', () => {
    const d = dir();
    writeFileSync(join(d, 'settings.json'), '{ not json');
    const s = new Settings(d, fakeCrypto());
    expect(s.aiMode).toBe('mock');
    expect(s.takeNotices().join(' ')).toMatch(/damaged/);
    expect(existsSync(join(d, 'settings.json.damaged'))).toBe(true);
  });

  it('ignores unknown providers and unlisted models from an edited file', () => {
    const d = dir();
    writeFileSync(
      join(d, 'settings.json'),
      JSON.stringify({
        aiMode: 'skynet',
        keys: { skynet: 'x', anthropic: 5 },
        models: { year: { provider: 'openai', model: 'made-up' } },
      }),
    );
    const s = new Settings(d, fakeCrypto());
    expect(s.aiMode).toBe('mock');
    expect(s.hasKey('anthropic')).toBe(false);
    expect(s.models).toEqual({});
  });

  it("keeps the scene narration model chosen under its old name 'followup'", () => {
    const d = dir();
    writeFileSync(
      join(d, 'settings.json'),
      JSON.stringify({ models: { followup: { provider: 'deepseek', model: 'deepseek-flash' } } }),
    );
    expect(new Settings(d, fakeCrypto()).models.scene_narration).toEqual({
      provider: 'deepseek',
      model: 'deepseek-flash',
    });
  });

  it('migrates the single Anthropic key from version 0.1', () => {
    const d = dir();
    writeFileSync(
      join(d, 'settings.json'),
      JSON.stringify({
        aiMode: 'anthropic',
        anthropicKey: Buffer.from('enc:old').toString('base64'),
      }),
    );
    expect(new Settings(d, fakeCrypto()).key('anthropic')).toBe('old');
  });

  it('keeps the menu music volume and mute, with a safe default and clamping (D76)', () => {
    const d = dir();
    const s = new Settings(d, fakeCrypto());
    expect(s.music).toEqual({ volume: DEFAULT_MUSIC_VOLUME, muted: false });
    s.music = { volume: 0.7, muted: true };
    expect(new Settings(d, fakeCrypto()).music).toEqual({ volume: 0.7, muted: true });
    // An edited or old file: out-of-range or missing values fall back safely.
    writeFileSync(join(d, 'settings.json'), JSON.stringify({ music: { volume: 9, muted: 'yes' } }));
    expect(new Settings(d, fakeCrypto()).music).toEqual({ volume: 1, muted: false });
    writeFileSync(join(d, 'settings.json'), JSON.stringify({ aiMode: 'mock' }));
    expect(new Settings(d, fakeCrypto()).music.volume).toBe(DEFAULT_MUSIC_VOLUME);
    expect(cleanVolume(-1)).toBe(0);
    expect(cleanVolume(Number.NaN)).toBe(DEFAULT_MUSIC_VOLUME);
  });

  it('keeps the dialogue-box word caps, with defaults and clamping (D83)', () => {
    const d = dir();
    const s = new Settings(d, fakeCrypto());
    expect(s.wordCaps).toEqual({ normal: 60, big: 120 });
    s.wordCaps = { normal: 50, big: 0 };
    expect(new Settings(d, fakeCrypto()).wordCaps).toEqual({ normal: 50, big: 0 });
    writeFileSync(join(d, 'settings.json'), JSON.stringify({ wordCaps: { normal: 3, big: 'x' } }));
    expect(new Settings(d, fakeCrypto()).wordCaps).toEqual({ normal: 20, big: 120 });
  });
});
