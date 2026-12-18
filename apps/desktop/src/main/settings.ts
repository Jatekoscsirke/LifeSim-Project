/**
 * App settings, stored as JSON in the user's data folder. API keys are encrypted
 * with Electron safeStorage (Windows DPAPI: only this Windows user can decrypt
 * them) and are only ever decrypted in the main process.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AI_JOBS,
  AI_PROVIDERS,
  isListedModel,
  REAL_PROVIDERS,
  type AiJob,
  type AiProviderName,
  cleanWordCaps,
  DEFAULT_WORD_CAPS,
  type WordCaps,
  type ModelChoice,
  type RealProviderName,
} from '@hollow/core';

interface SettingsFile {
  aiMode: AiProviderName;
  /** base64 of each encrypted key */
  keys: Partial<Record<RealProviderName, string>>;
  /** The player's model per AI function (D30). Missing = the service's cheapest model. */
  models: Partial<Record<AiJob, ModelChoice>>;
  /** Skip the odds card and roll at once (D44). The odds still show on the reply. */
  rollAtOnce: boolean;
  /** Title-screen music (D76): volume 0 to 1, and mute. */
  music: MusicSettings;
  /** Word caps for AI text in the dialogue box (D83, debug panel); 0 = no cap. */
  wordCaps: WordCaps;
}

export interface MusicSettings {
  volume: number;
  muted: boolean;
}

/** The menu theme is loud and dynamic, so it starts a bit under half volume (D76). */
export const DEFAULT_MUSIC_VOLUME = 0.45;

/** A volume from an edited or old file: a number clamped to 0..1, else the default. */
export function cleanVolume(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return DEFAULT_MUSIC_VOLUME;
  return Math.min(1, Math.max(0, v));
}

/** The part of Electron's safeStorage that settings use (injected so tests can fake it). */
export interface KeyCrypto {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

const DEFAULTS = (): SettingsFile => ({
  aiMode: 'mock',
  keys: {},
  models: {},
  rollAtOnce: false,
  music: { volume: DEFAULT_MUSIC_VOLUME, muted: false },
  wordCaps: { ...DEFAULT_WORD_CAPS },
});

/** Development-only keys from a git-ignored .env; they win over stored keys. */
const ENV_KEYS: Record<RealProviderName, string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
};

function readFile(path: string, notices: string[]): SettingsFile {
  if (!existsSync(path)) return DEFAULTS();
  let raw: Partial<SettingsFile> & { anthropicKey?: string };
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw new Error('not an object');
    raw = parsed as typeof raw;
  } catch {
    // A damaged settings file must never stop the game from starting: keep a copy and start fresh.
    try {
      renameSync(path, `${path}.damaged`);
    } catch {
      // Can't keep a copy (permissions): carry on with defaults; the next save overwrites it.
    }
    notices.push(
      'Your settings file was damaged, so settings were reset. Add your API keys again in Settings.',
    );
    return DEFAULTS();
  }
  const keys: Partial<Record<RealProviderName, string>> = {};
  for (const [p, k] of Object.entries(raw.keys ?? {}))
    if (REAL_PROVIDERS.includes(p as RealProviderName) && typeof k === 'string')
      keys[p as RealProviderName] = k;
  // Settings from version 0.1 kept a single Anthropic key.
  if (typeof raw.anthropicKey === 'string' && !keys.anthropic) keys.anthropic = raw.anthropicKey;
  const aiMode = AI_PROVIDERS.includes(raw.aiMode as AiProviderName)
    ? (raw.aiMode as AiProviderName)
    : 'mock';
  const models: Partial<Record<AiJob, ModelChoice>> = {};
  // The scene narration job was called 'followup' before 2026-12-16 (audit B6).
  const savedModels: Record<string, ModelChoice | undefined> = { ...(raw.models ?? {}) };
  if (savedModels.followup && !savedModels.scene_narration)
    savedModels.scene_narration = savedModels.followup;
  for (const [job, c] of Object.entries(savedModels))
    if (AI_JOBS.includes(job as AiJob) && c && isListedModel(c.provider, c.model))
      models[job as AiJob] = c;
  const music = {
    volume: cleanVolume(raw.music?.volume),
    muted: raw.music?.muted === true,
  };
  return {
    aiMode,
    keys,
    models,
    rollAtOnce: raw.rollAtOnce === true,
    music,
    wordCaps: cleanWordCaps(raw.wordCaps),
  };
}

export class Settings {
  private data: SettingsFile;
  private readonly path: string;
  /** Problems found while loading settings, shown once to the player. */
  private readonly notices: string[] = [];

  /** The notices not shown yet; each is handed out once. */
  takeNotices(): string[] {
    return this.notices.splice(0);
  }

  constructor(
    dataDir: string,
    private readonly crypto: KeyCrypto,
  ) {
    this.path = join(dataDir, 'settings.json');
    this.data = readFile(this.path, this.notices);
  }

  /** Writes to a temporary file first, so a crash mid-write never leaves a half-written file. */
  private save(): void {
    const tmp = `${this.path}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    renameSync(tmp, this.path);
  }

  get aiMode(): AiProviderName {
    return this.data.aiMode;
  }

  set aiMode(mode: AiProviderName) {
    this.data.aiMode = mode;
    this.save();
  }

  get rollAtOnce(): boolean {
    return this.data.rollAtOnce;
  }

  set rollAtOnce(on: boolean) {
    this.data.rollAtOnce = on;
    this.save();
  }

  get wordCaps(): WordCaps {
    return { ...this.data.wordCaps };
  }

  set wordCaps(c: WordCaps) {
    this.data.wordCaps = cleanWordCaps(c);
    this.save();
  }

  get music(): MusicSettings {
    return { ...this.data.music };
  }

  set music(m: MusicSettings) {
    this.data.music = { volume: cleanVolume(m.volume), muted: m.muted === true };
    this.save();
  }

  get models(): Partial<Record<AiJob, ModelChoice>> {
    return { ...this.data.models };
  }

  /** Sets or clears (null) the model for one AI function. */
  setModel(job: AiJob, choice: ModelChoice | null): void {
    if (choice) this.data.models[job] = choice;
    else delete this.data.models[job];
    this.save();
  }

  get keyStorage(): string {
    return this.crypto.isEncryptionAvailable()
      ? 'encrypted (OS key store)'
      : 'unavailable on this system';
  }

  hasKey(provider: RealProviderName): boolean {
    return Boolean(this.data.keys[provider]) || Boolean(process.env[ENV_KEYS[provider]]);
  }

  /** Decrypted key, main process only. A development .env key wins if set. */
  key(provider: RealProviderName): string | null {
    const env = process.env[ENV_KEYS[provider]];
    if (env) return env;
    const stored = this.data.keys[provider];
    if (!stored || !this.crypto.isEncryptionAvailable()) return null;
    try {
      return this.crypto.decryptString(Buffer.from(stored, 'base64'));
    } catch {
      // Keys can't be decrypted after a Windows profile change or a copied data folder.
      // Drop the key and fall back to the mock AI instead of refusing to start.
      delete this.data.keys[provider];
      if (this.data.aiMode === provider) this.data.aiMode = 'mock';
      this.save();
      this.notices.push(
        `Your ${provider} API key could not be read on this computer and was removed. Add it again in Settings.`,
      );
      return null;
    }
  }

  setKey(provider: RealProviderName, key: string | null): void {
    if (key === null || key.trim() === '') {
      delete this.data.keys[provider];
      if (this.data.aiMode === provider) this.data.aiMode = 'mock';
    } else {
      if (!this.crypto.isEncryptionAvailable())
        throw new Error('Secure key storage is not available on this system.');
      this.data.keys[provider] = this.crypto.encryptString(key.trim()).toString('base64');
    }
    this.save();
  }
}
