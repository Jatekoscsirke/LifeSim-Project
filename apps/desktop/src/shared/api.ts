/**
 * The bridge between the window (React) and the main process.
 * The window can only call these functions. It never sees the database,
 * the file system or any API key.
 */
import type { ActionOutcome, EventLogEntry, GameState, SaveMeta } from '@hollow/shared';

export interface AppStatus {
  appVersion: string;
  packaged: boolean;
  dataDir: string;
  dbVersion: number;
  lore: { title: string; version: string; canon: boolean; entries: number; dir: string };
  ai: { mode: 'mock' | 'anthropic'; anthropicKeySet: boolean; keyStorage: string };
}

export interface CostSummary {
  usd: number;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  limitUsd: number;
}

export type OmenResult =
  | { ok: true; omen: string; mood: string; source: string; attempts: number }
  | { ok: false; reason: string; detail: string };

export interface HollowApi {
  status(): Promise<AppStatus>;
  listSaves(): Promise<SaveMeta[]>;
  createLife(input: { name: string; characterName: string }): Promise<GameState>;
  load(saveId: string): Promise<GameState>;
  deleteSave(saveId: string): Promise<void>;
  perform(
    saveId: string,
    action: unknown,
  ): Promise<{ outcome: ActionOutcome; duplicate: boolean; state: GameState }>;
  eventLog(saveId: string): Promise<EventLogEntry[]>;
  omen(saveId: string): Promise<OmenResult>;
  cost(saveId: string): Promise<CostSummary>;
  verifyReplay(saveId: string): Promise<{ ok: boolean; actions: number }>;
  setAnthropicKey(key: string | null): Promise<AppStatus>;
  setAiMode(mode: 'mock' | 'anthropic'): Promise<AppStatus>;
}

export const CHANNELS = [
  'status',
  'listSaves',
  'createLife',
  'load',
  'deleteSave',
  'perform',
  'eventLog',
  'omen',
  'cost',
  'verifyReplay',
  'setAnthropicKey',
  'setAiMode',
] as const satisfies readonly (keyof HollowApi)[];
