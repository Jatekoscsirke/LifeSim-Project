/**
 * App settings, stored as JSON in the user's data folder. API keys are encrypted
 * with Electron safeStorage (Windows DPAPI: only this Windows user can decrypt
 * them) and are only ever decrypted in the main process.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { safeStorage } from 'electron';
import {
  AI_JOBS,
  AI_PROVIDERS,
  isListedModel,
  type AiJob,
  type AiProviderName,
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
}

/** Development-only keys from a git-ignored .env; they win over stored keys. */
const ENV_KEYS: Record<RealProviderName, string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
};

function readFile(path: string): SettingsFile {
  if (!existsSync(path)) return { aiMode: 'mock', keys: {}, models: {}, rollAtOnce: false };
  const raw = JSON.parse(readFileSync(path, 'utf8')) as Partial<SettingsFile> & {
    anthropicKey?: string;
  };
  const keys = { ...(raw.keys ?? {}) };
  // Settings from version 0.1 kept a single Anthropic key.
  if (raw.anthropicKey && !keys.anthropic) keys.anthropic = raw.anthropicKey;
  const aiMode = AI_PROVIDERS.includes(raw.aiMode as AiProviderName)
    ? (raw.aiMode as AiProviderName)
    : 'mock';
  const models: Partial<Record<AiJob, ModelChoice>> = {};
  for (const [job, c] of Object.entries(raw.models ?? {}))
    if (AI_JOBS.includes(job as AiJob) && c && isListedModel(c.provider, c.model))
      models[job as AiJob] = c;
  return { aiMode, keys, models, rollAtOnce: raw.rollAtOnce === true };
}

export class Settings {
  private data: SettingsFile;
  private readonly path: string;

  constructor(dataDir: string) {
    this.path = join(dataDir, 'settings.json');
    this.data = readFile(this.path);
  }

  private save(): void {
    writeFileSync(this.path, JSON.stringify(this.data, null, 2));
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
    return safeStorage.isEncryptionAvailable()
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
    if (!stored || !safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.decryptString(Buffer.from(stored, 'base64'));
  }

  setKey(provider: RealProviderName, key: string | null): void {
    if (key === null || key.trim() === '') {
      delete this.data.keys[provider];
      if (this.data.aiMode === provider) this.data.aiMode = 'mock';
    } else {
      if (!safeStorage.isEncryptionAvailable())
        throw new Error('Secure key storage is not available on this system.');
      this.data.keys[provider] = safeStorage.encryptString(key.trim()).toString('base64');
    }
    this.save();
  }
}
