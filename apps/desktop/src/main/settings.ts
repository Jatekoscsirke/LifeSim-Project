/**
 * App settings, stored as JSON in the user's data folder. API keys are encrypted
 * with Electron safeStorage (Windows DPAPI: only this Windows user can decrypt
 * them) and are only ever decrypted in the main process.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { safeStorage } from 'electron';

interface SettingsFile {
  aiMode: 'mock' | 'anthropic';
  anthropicKey?: string; // base64 of the encrypted key
}

export class Settings {
  private data: SettingsFile;
  private readonly path: string;

  constructor(dataDir: string) {
    this.path = join(dataDir, 'settings.json');
    this.data = existsSync(this.path)
      ? (JSON.parse(readFileSync(this.path, 'utf8')) as SettingsFile)
      : { aiMode: 'mock' };
  }

  private save(): void {
    writeFileSync(this.path, JSON.stringify(this.data, null, 2));
  }

  get aiMode(): 'mock' | 'anthropic' {
    return this.data.aiMode;
  }

  set aiMode(mode: 'mock' | 'anthropic') {
    this.data.aiMode = mode;
    this.save();
  }

  get keyStorage(): string {
    return safeStorage.isEncryptionAvailable()
      ? 'encrypted (OS key store)'
      : 'unavailable on this system';
  }

  hasAnthropicKey(): boolean {
    return Boolean(this.data.anthropicKey) || Boolean(process.env.ANTHROPIC_API_KEY);
  }

  /** Decrypted key, main process only. A development .env key wins if set. */
  anthropicKey(): string | null {
    if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
    if (!this.data.anthropicKey || !safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.decryptString(Buffer.from(this.data.anthropicKey, 'base64'));
  }

  setAnthropicKey(key: string | null): void {
    if (key === null || key.trim() === '') {
      delete this.data.anthropicKey;
      if (this.data.aiMode === 'anthropic') this.data.aiMode = 'mock';
    } else {
      if (!safeStorage.isEncryptionAvailable())
        throw new Error('Secure key storage is not available on this system.');
      this.data.anthropicKey = safeStorage.encryptString(key.trim()).toString('base64');
    }
    this.save();
  }
}
