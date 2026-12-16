/**
 * The bridge between the window (React) and the main process.
 * The window can only call these functions. It never sees the database,
 * the file system or any API key.
 */
import type { ActionOutcome, EventLogEntry, GameState, SaveMeta } from '@hollow/shared';

export type AiMode = 'mock' | 'anthropic' | 'openai' | 'deepseek';
export type KeyProvider = Exclude<AiMode, 'mock'>;
export const KEY_PROVIDERS: { id: KeyProvider; label: string }[] = [
  { id: 'anthropic', label: 'Claude (Anthropic)' },
  { id: 'openai', label: 'ChatGPT (OpenAI)' },
  { id: 'deepseek', label: 'DeepSeek' },
];

export interface AppStatus {
  appVersion: string;
  packaged: boolean;
  dataDir: string;
  dbVersion: number;
  lore: { title: string; version: string; canon: boolean; entries: number; dir: string };
  ai: {
    mode: AiMode;
    keys: Record<KeyProvider, boolean>;
    keyStorage: string;
    /** Each AI function, the model it uses now and the models it may use (D30). */
    models: AiFunctionView[];
  };
  /** Skip the odds card and roll at once (D44). */
  rollAtOnce: boolean;
  /** Problems found at start-up (a damaged settings file, a key that can't be read). */
  notices: string[];
}

export interface AiFunctionView {
  job: string;
  name: string;
  about: string;
  provider: string;
  model: string;
  /** False when it uses the service's cheapest model by default. */
  chosen: boolean;
  /** Prices in USD per million tokens. */
  choices: { provider: string; model: string; name: string; input: number; output: number }[];
}

export interface CreationInfo {
  realms: { id: string; name: string; type: string; god: string; specialization: string }[];
  stats: { key: string; name: string }[];
  creation: { min: number; max: number; points: number };
  settlementsPlaceholder: boolean;
  bloodlines: { id: string; name: string; tier: string; benefit: string }[];
  backgrounds: { id: string; name: string; tier: string; benefit: string }[];
}

export type StatChoice = { mode: 'points'; values: Record<string, number> } | { mode: 'roll' };

export interface YearOptionView {
  key: string;
  group: 'rest' | 'train' | 'work' | 'travel';
  label: string;
  months: number;
  risk: 'safe' | 'risky';
  action: Record<string, unknown> & { kind: string };
  blocked: string | null;
}

export interface YearStoryView {
  year: number;
  age: number;
  story: string;
  mood: string | null;
  source: 'provider' | 'recorded' | 'stored' | 'plain' | 'none';
  note: string | null;
}

export interface YearCardOptionView {
  id: string;
  name: string;
  description: string;
  paths: string[];
  gains: string;
  risk: string | null;
  risky: boolean;
  wildcard: boolean;
  bonusPct: number;
  reasons: string[];
  /** A follow-up of one of the character's leads (D46). */
  lead: boolean;
  /** How much the year will hold: instant, quiet, normal or big (D46). */
  size: string;
}

export interface SceneEntryView {
  kind: 'narration' | 'reply';
  text: string;
  outcome: string | null;
  roll: string | null;
  check: string | null;
  mods: { label: string; value: number }[];
}

/** The odds card shown before a reply is rolled (D44). */
export interface SceneOddsView {
  text: string;
  possible: boolean;
  note: string;
  attribute: string;
  boldness: 'cautious' | 'steady' | 'bold';
  mods: { label: string; value: number }[];
  bonus: number;
  target: number;
  targetWhy: string;
  /** Percent chance of disaster, failure, mixed, success, triumph. */
  odds: number[];
  estimate: boolean;
  /** A deliberate, certain act: it happens with no roll. */
  certain: boolean;
}

export interface SceneView {
  year: number;
  optionId: string;
  optionName: string;
  templateName: string;
  open: boolean;
  beat: number;
  beats: number;
  beatLabel: string | null;
  foe: string | null;
  entries: SceneEntryView[];
  suggestions: string[];
  note: string | null;
}

export interface YearCardView {
  year: number;
  age: number;
  hasCard: boolean;
  pickedId: string | null;
  options: YearCardOptionView[];
  profile: {
    paths: { id: string; name: string; rank: number; weight: number }[];
    socialRank: string;
    memberships: { name: string; rank: string }[];
    realmName: string | null;
    renown: number;
    name: 'honored' | 'infamous' | null;
    /** Scene package (D46): what the character carries, knows, found and can follow up. */
    items: { name: string; about: string; helps: string | null; rare: boolean }[];
    knowledge: { text: string; kind: string }[];
    discoveries: string[];
    leads: { name: string; next: string; yearsLeft: number }[];
  };
}

export interface CostSummary {
  usd: number;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  limitUsd: number;
}

export interface HollowApi {
  status(): Promise<AppStatus>;
  creationInfo(): Promise<CreationInfo>;
  listSaves(): Promise<SaveMeta[]>;
  createLife(input: {
    characterName: string;
    realmId: string;
    stats: StatChoice;
  }): Promise<GameState>;
  load(saveId: string): Promise<GameState>;
  deleteSave(saveId: string): Promise<void>;
  perform(
    saveId: string,
    action: unknown,
  ): Promise<{ outcome: ActionOutcome; duplicate: boolean; state: GameState }>;
  options(saveId: string): Promise<YearOptionView[]>;
  yearStory(saveId: string): Promise<YearStoryView>;
  yearCard(saveId: string): Promise<YearCardView>;
  scene(saveId: string): Promise<SceneView | null>;
  sceneOpen(saveId: string): Promise<SceneView | null>;
  sceneOdds(saveId: string, actionId: string, text: string): Promise<SceneOddsView | null>;
  suggestionOdds(saveId: string, texts: string[]): Promise<SceneOddsView[]>;
  sceneReply(saveId: string, actionId: string, text: string): Promise<SceneView | null>;
  sceneLeave(saveId: string, actionId: string): Promise<SceneView | null>;
  eventLog(saveId: string): Promise<EventLogEntry[]>;
  cost(saveId: string): Promise<CostSummary>;
  verifyReplay(saveId: string): Promise<{ ok: boolean; actions: number }>;
  setApiKey(provider: KeyProvider, key: string | null): Promise<AppStatus>;
  setAiMode(mode: AiMode): Promise<AppStatus>;
  setRollAtOnce(on: boolean): Promise<AppStatus>;
  setModel(
    job: string,
    choice: { provider: KeyProvider; model: string } | null,
  ): Promise<AppStatus>;
}

export const CHANNELS = [
  'status',
  'creationInfo',
  'listSaves',
  'createLife',
  'load',
  'deleteSave',
  'perform',
  'options',
  'yearStory',
  'yearCard',
  'scene',
  'sceneOpen',
  'sceneOdds',
  'suggestionOdds',
  'sceneReply',
  'sceneLeave',
  'eventLog',
  'cost',
  'verifyReplay',
  'setApiKey',
  'setAiMode',
  'setRollAtOnce',
  'setModel',
] as const satisfies readonly (keyof HollowApi)[];
