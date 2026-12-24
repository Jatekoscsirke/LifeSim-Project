/**
 * The bridge between the window (React) and the main process.
 * The window can only call these functions. It never sees the database,
 * the file system or any API key.
 */
import type {
  ActionOutcome,
  AttributeGuideBook,
  CustomDoneView,
  UntoldView,
  CustomPreviewView,
  DeathView,
  DebugInfoView,
  EventLogEntry,
  GameState,
  JournalView,
  ReplayCheck,
  SaveMeta,
  SceneOddsView,
  SceneView,
  YearCardView,
  YearStoryView,
} from '@hollow/shared';

export type {
  CustomDoneView,
  UntoldView,
  CustomPreviewView,
  DeathView,
  DebugInfoView,
  JournalKnowledgeView,
  JournalLeadView,
  JournalThreadView,
  JournalView,
  RollResultView,
  SceneEntryView,
  SceneOddsView,
  SceneView,
  YearCardOptionView,
  YearCardView,
  YearStoryView,
} from '@hollow/shared';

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
  /** Playtest builds have the debug panel (F9, D63); release builds don't. */
  debug: boolean;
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
  /** Word caps for AI text in the dialogue box (D83): ordinary and big moments; 0 = no cap. */
  wordCaps: { normal: number; big: number };
  /** Title-screen music (D76): volume 0 to 1, and mute. */
  music: { volume: number; muted: boolean };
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
  /** What each attribute is good for, for its tooltip (built by the engine). */
  attributeGuide: AttributeGuideBook;
  creation: { min: number; max: number; points: number };
  /** Months in each year (rules.yaml). */
  monthsPerYear: number;
  settlementsPlaceholder: boolean;
  bloodlines: { id: string; name: string; tier: string; benefit: string }[];
  backgrounds: { id: string; name: string; tier: string; benefit: string }[];
  /** Seed traits (D73): how many to pick, and Dave's list. */
  seeds: {
    pick: number;
    list: { id: string; name: string; about: string; upside: string; downside: string }[];
  };
}

/** Seed traits at birth (D73): chosen (with the omen if described) or rolled. */
export type SeedChoice = { mode: 'pick'; ids: string[]; omen?: string | null } | { mode: 'roll' };

/** "Describe it": the seeds the AI picked and the omen it spoke. */
export interface SeedAnswerView {
  question: string;
  answer: string;
}

export interface SeedQuestionView {
  question: string;
  n: number;
  total: number;
  source: 'ai' | 'plain';
}

export interface SeedOmenView {
  seeds: string[];
  omen: string;
  source: 'ai' | 'plain';
  /** Debug builds only show these: the legend the omen aimed at, and all the seeds reach. */
  aim: string | null;
  reachable: string[];
}

export type StatChoice = { mode: 'points'; values: Record<string, number> } | { mode: 'roll' };

export interface YearOptionView {
  key: string;
  group: 'rest' | 'train' | 'work' | 'travel';
  /** The way inside its group ("labour", "teacher", "path"); travel has none. */
  way: string | null;
  label: string;
  months: number;
  /** Months it would run into next year (D84); 0 when it fits in this year. */
  carries: number;
  risk: 'safe' | 'risky';
  /** A short extra line, such as a price. */
  note: string | null;
  action: Record<string, unknown> & { kind: string };
  blocked: string | null;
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
    seeds: SeedChoice;
  }): Promise<GameState>;
  /** "Describe it" (D73): seeds and an omen for the life the player describes. */
  describeSeeds(wish: string): Promise<SeedOmenView>;
  /** "Answer questions" (D73): the seer's next question, broad first, specific at the end. */
  seedQuestion(answers: SeedAnswerView[]): Promise<SeedQuestionView>;
  /** "Answer questions" (D73): the omen and the pick after the last answer. */
  answerSeeds(answers: SeedAnswerView[]): Promise<SeedOmenView>;
  load(saveId: string): Promise<GameState>;
  deleteSave(saveId: string): Promise<void>;
  perform(
    saveId: string,
    action: unknown,
  ): Promise<{ outcome: ActionOutcome; duplicate: boolean; state: GameState }>;
  options(saveId: string): Promise<YearOptionView[]>;
  yearStory(saveId: string): Promise<YearStoryView>;
  yearCard(saveId: string): Promise<YearCardView>;
  /** The Journal (D91): open story threads and how the closed ones ended. */
  journal(saveId: string): Promise<JournalView>;
  scene(saveId: string): Promise<SceneView | null>;
  sceneOpen(saveId: string): Promise<SceneView | null>;
  sceneOdds(saveId: string, actionId: string, text: string): Promise<SceneOddsView | null>;
  suggestionOdds(saveId: string, texts: string[]): Promise<SceneOddsView[]>;
  /** `tell` false only rolls and saves (D99); the same call with true writes the story. */
  sceneReply(
    saveId: string,
    actionId: string,
    text: string,
    tell?: boolean,
  ): Promise<SceneView | null>;
  sceneLeave(saveId: string, actionId: string): Promise<SceneView | null>;
  /** A typed action outside a scene (D75): what it would do, before anything is spent. */
  customPreview(saveId: string, actionId: string, text: string): Promise<CustomPreviewView>;
  /** Does the typed action, by the same rules as the buttons, and narrates it. */
  customAction(
    saveId: string,
    actionId: string,
    text: string,
    tell?: boolean,
  ): Promise<CustomDoneView>;
  /** The latest moment when its story never arrived (D101), or null. */
  untold(saveId: string): Promise<UntoldView | null>;
  /** Asks for that story again; why it failed, or null once it is told. */
  retell(saveId: string): Promise<string | null>;
  eventLog(saveId: string): Promise<EventLogEntry[]>;
  cost(saveId: string): Promise<CostSummary>;
  verifyReplay(saveId: string): Promise<ReplayCheck>;
  debugInfo(saveId: string): Promise<DebugInfoView>;
  /** Debug panel only (D91): forgets every story thread of the life. */
  debugClearThreads(saveId: string): Promise<void>;
  /** The death screen of a finished life (D70). */
  deathView(saveId: string): Promise<DeathView>;
  setApiKey(provider: KeyProvider, key: string | null): Promise<AppStatus>;
  setAiMode(mode: AiMode): Promise<AppStatus>;
  setRollAtOnce(on: boolean): Promise<AppStatus>;
  /** Debug panel only (D83): the word caps, 0 for none. */
  setWordCaps(caps: { normal: number; big: number }): Promise<AppStatus>;
  setMusic(music: { volume: number; muted: boolean }): Promise<AppStatus>;
  /** Closes the game (the main menu's Quit, D79). */
  quit(): Promise<void>;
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
  'describeSeeds',
  'seedQuestion',
  'answerSeeds',
  'load',
  'deleteSave',
  'perform',
  'options',
  'yearStory',
  'yearCard',
  'journal',
  'scene',
  'sceneOpen',
  'sceneOdds',
  'suggestionOdds',
  'sceneReply',
  'sceneLeave',
  'customPreview',
  'customAction',
  'untold',
  'retell',
  'eventLog',
  'cost',
  'verifyReplay',
  'debugInfo',
  'debugClearThreads',
  'deathView',
  'setApiKey',
  'setAiMode',
  'setRollAtOnce',
  'setWordCaps',
  'setMusic',
  'setModel',
  'quit',
] as const satisfies readonly (keyof HollowApi)[];

/** Fails to compile when a bridge function is missing from CHANNELS (the window could not call it). */
type MissingChannel = Exclude<keyof HollowApi, (typeof CHANNELS)[number]>;
export const ALL_CHANNELS_LISTED: [MissingChannel] extends [never] ? true : MissingChannel = true;
