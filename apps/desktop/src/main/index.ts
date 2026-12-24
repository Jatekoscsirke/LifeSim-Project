/**
 * Electron main process: owns the save database, the lore, the AI adapter and
 * the API keys. The window talks to it only through the IPC functions below.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } from 'electron';
import { z } from 'zod';
import {
  PromptLog,
  AI_JOBS,
  AI_PROVIDERS,
  isListedModel,
  AiAdapter,
  AnthropicProvider,
  applyModelChoices,
  budgetConfig,
  AI_FUNCTIONS,
  MODEL_CATALOG,
  DEFAULT_PRICES,
  deepSeekOptions,
  GameService,
  importLore,
  MockProvider,
  mockConfig,
  OpenAiCompatibleProvider,
  openAiOptions,
  REAL_PROVIDERS,
  registerMockEpitaph,
  registerMockSeeds,
  registerMockScene,
  registerMockCustom,
  registerMockStory,
  SaveStore,
  SCENE_WORDS_MAX,
  type AiProvider,
  type LoreBible,
  type RealProviderName,
} from '@hollow/core';
import { attributeGuide } from '@hollow/engine';
import type { AppStatus, HollowApi } from '../shared/api';
import { Settings } from './settings';

const DEFAULT_COST_LIMIT_USD = 5;

/** Set at build time (electron.vite.config.ts): true only for a release build (D63). */
declare const __HOLLOW_RELEASE__: boolean;
const RELEASE = typeof __HOLLOW_RELEASE__ !== 'undefined' && __HOLLOW_RELEASE__;

function loreDir(): string {
  if (process.env.HOLLOW_LORE_DIR) return resolve(process.env.HOLLOW_LORE_DIR);
  if (app.isPackaged) return join(process.resourcesPath, 'lore');
  return resolve(app.getAppPath(), '../../lore');
}

function makeProvider(provider: RealProviderName, key: string): AiProvider {
  switch (provider) {
    case 'anthropic':
      return new AnthropicProvider(key);
    case 'openai':
      return new OpenAiCompatibleProvider(openAiOptions(key));
    case 'deepseek':
      return new OpenAiCompatibleProvider(deepSeekOptions(key));
  }
}

interface Runtime {
  dataDir: string;
  lore: LoreBible;
  loreDir: string;
  store: SaveStore;
  settings: Settings;
  game: GameService;
}

function buildGame(store: SaveStore, lore: LoreBible, settings: Settings): GameService {
  const mock = new MockProvider();
  registerMockStory(mock);
  registerMockScene(mock);
  registerMockCustom(mock);
  registerMockEpitaph(mock);
  registerMockSeeds(mock, () => lore.yearContent.seeds);
  const providers = new Map<string, AiProvider>([['mock', mock]]);
  let config = mockConfig();
  const mode = settings.aiMode;
  const key = mode === 'mock' ? null : settings.key(mode);
  if (mode !== 'mock' && key) {
    // Every service with a key is available, so each function can use its own (D30).
    for (const p of REAL_PROVIDERS) {
      const k = p === mode ? key : settings.key(p);
      if (k) providers.set(p, makeProvider(p, k));
    }
    config = applyModelChoices(budgetConfig(mode), settings.models, new Set(providers.keys()));
  }
  // Playtest builds write every AI call to a text file, one per life (D96).
  const promptLog = RELEASE
    ? null
    : new PromptLog(
        join(app.getPath('documents'), 'The Hollow Age', 'AI prompts'),
        (id) => store.listSaves().find((m) => m.saveId === id) ?? null,
      );
  const ai = new AiAdapter(
    config,
    providers,
    store,
    promptLog ? (t) => promptLog.write(t) : undefined,
  );
  return new GameService(store, lore, ai, {
    allowDebugActions: !RELEASE,
    defaultCostLimitUsd: DEFAULT_COST_LIMIT_USD,
    wordCaps: () => settings.wordCaps,
  });
}

function start(): Runtime {
  const dataDir = join(app.getPath('userData'), 'data');
  mkdirSync(dataDir, { recursive: true });
  const dir = loreDir();
  if (!existsSync(dir)) throw new Error(`Lore folder not found: ${dir}`);
  const lore = importLore(dir);
  const store = new SaveStore(join(dataDir, 'saves.sqlite'));
  const settings = new Settings(dataDir, safeStorage);
  return { dataDir, lore, loreDir: dir, store, settings, game: buildGame(store, lore, settings) };
}

/** Each AI function with the model it uses now, and the models it may use. */
function modelStatus(rt: Runtime): AppStatus['ai']['models'] {
  const mode = rt.settings.aiMode;
  const live = mode !== 'mock' && Boolean(rt.settings.key(mode));
  const available = new Set<string>(
    live ? REAL_PROVIDERS.filter((p) => rt.settings.hasKey(p)) : [],
  );
  const cfg = live
    ? applyModelChoices(budgetConfig(mode as RealProviderName), rt.settings.models, available)
    : null;
  const choices = [...available].flatMap((p) =>
    MODEL_CATALOG[p as RealProviderName].map((m) => {
      const price = DEFAULT_PRICES[m.id]!;
      return { provider: p, model: m.id, name: m.name, input: price.input, output: price.output };
    }),
  );
  return AI_FUNCTIONS.map((f) => ({
    job: f.job,
    name: f.name,
    about: f.about,
    provider: cfg?.jobs[f.job].provider ?? 'mock',
    model: cfg?.jobs[f.job].model ?? 'mock',
    chosen: Boolean(rt.settings.models[f.job]),
    choices,
  }));
}

function status(rt: Runtime): AppStatus {
  return {
    appVersion: app.getVersion(),
    packaged: app.isPackaged,
    debug: !RELEASE,
    dataDir: rt.dataDir,
    dbVersion: rt.store.dbVersion,
    lore: {
      title: rt.lore.manifest.title,
      version: rt.lore.manifest.version,
      canon: rt.lore.manifest.canon,
      entries: rt.lore.entries.size,
      dir: rt.loreDir,
    },
    ai: {
      mode:
        rt.settings.aiMode !== 'mock' && rt.settings.key(rt.settings.aiMode)
          ? rt.settings.aiMode
          : 'mock',
      keys: Object.fromEntries(REAL_PROVIDERS.map((p) => [p, rt.settings.hasKey(p)])) as Record<
        RealProviderName,
        boolean
      >,
      keyStorage: rt.settings.keyStorage,
      models: modelStatus(rt),
    },
    rollAtOnce: rt.settings.rollAtOnce,
    wordCaps: rt.settings.wordCaps,
    music: rt.settings.music,
    notices: rt.settings.takeNotices(),
  };
}

const SaveId = z.uuid();
/** "Answer questions" (D73): the seer's questions and the player's answers so far. */
const SeedAnswers = z.array(
  z.object({ question: z.string().min(1).max(300), answer: z.string().trim().min(1).max(400) }),
);

function registerIpc(rt: Runtime): void {
  const handlers: {
    [K in keyof HollowApi]: (
      ...args: never[]
    ) => ReturnType<HollowApi[K]> | Awaited<ReturnType<HollowApi[K]>>;
  } = {
    status: () => status(rt),
    listSaves: () => rt.game.listSaves(),
    creationInfo: () => ({
      realms: rt.lore.realms.map(({ id, name, type, god, specialization }) => ({
        id,
        name,
        type,
        god,
        specialization,
      })),
      stats: rt.lore.rules.stats.map(({ key, name }) => ({ key, name })),
      attributeGuide: attributeGuide(rt.lore.rules, rt.lore.yearContent),
      creation: rt.lore.rules.creation,
      monthsPerYear: rt.lore.rules.monthsPerYear,
      settlementsPlaceholder: rt.lore.settlements.placeholder,
      bloodlines: rt.lore.bloodlines.bloodlines.map(({ id, name, tier, benefit }) => ({
        id,
        name,
        tier: rt.lore.bloodlines.tiers.find((t) => t.key === tier)?.name ?? tier,
        benefit,
      })),
      backgrounds: rt.lore.backgrounds.backgrounds.map(({ id, name, tier, benefit }) => ({
        id,
        name,
        tier: rt.lore.backgrounds.tiers.find((t) => t.key === tier)?.name ?? tier,
        benefit,
      })),
      seeds: {
        pick: rt.lore.yearContent.seeds.tuning.pick,
        list: rt.lore.yearContent.seeds.seeds.map(({ id, name, about, upside, downside }) => ({
          id,
          name,
          about,
          upside,
          downside,
        })),
      },
    }),
    createLife: (input: unknown) => {
      const i = z
        .object({
          characterName: z.string().trim().min(1).max(80),
          realmId: z.string().min(1).max(80),
          stats: z.discriminatedUnion('mode', [
            z.object({ mode: z.literal('roll') }),
            z.object({
              mode: z.literal('points'),
              values: z.record(z.string(), z.number().int()),
            }),
          ]),
          seeds: z
            .discriminatedUnion('mode', [
              z.object({ mode: z.literal('roll') }),
              z.object({
                mode: z.literal('pick'),
                ids: z.array(z.string().min(1).max(40)).max(4),
                omen: z.string().max(400).nullable().optional(),
              }),
            ])
            .default({ mode: 'roll' }),
        })
        .parse(input);
      return rt.game.createLife({ ...i, name: `Life of ${i.characterName}` });
    },
    describeSeeds: (wish: unknown) =>
      rt.game.describeSeeds(z.string().trim().min(1).max(600).parse(wish)),
    seedQuestion: (answers: unknown) => rt.game.seedQuestion(SeedAnswers.max(9).parse(answers)),
    answerSeeds: (answers: unknown) => rt.game.answerSeeds(SeedAnswers.min(1).parse(answers)),
    load: (saveId: unknown) => rt.game.load(SaveId.parse(saveId)),
    deleteSave: (saveId: unknown) => rt.store.deleteSave(SaveId.parse(saveId)),
    perform: (saveId: unknown, action: unknown) =>
      rt.game.performPlayerAction(SaveId.parse(saveId), action),
    eventLog: (saveId: unknown) => rt.game.eventLog(SaveId.parse(saveId)),
    options: (saveId: unknown) => rt.game.options(SaveId.parse(saveId)),
    yearStory: (saveId: unknown) => rt.game.yearStory(SaveId.parse(saveId)),
    yearCard: (saveId: unknown) => rt.game.yearCard(SaveId.parse(saveId)),
    journal: (saveId: unknown) => rt.game.journal(SaveId.parse(saveId)),
    scene: (saveId: unknown) => rt.game.scene(SaveId.parse(saveId)),
    sceneOpen: (saveId: unknown) => rt.game.sceneOpen(SaveId.parse(saveId)),
    sceneOdds: (saveId: unknown, actionId: unknown, text: unknown) =>
      rt.game.sceneOdds(
        SaveId.parse(saveId),
        z.uuid().parse(actionId),
        z.string().min(1).max(600).parse(text),
      ),
    suggestionOdds: (saveId: unknown, texts: unknown) =>
      rt.game.suggestionOdds(
        SaveId.parse(saveId),
        z.array(z.string().min(1).max(600)).max(3).parse(texts),
      ),
    sceneReply: (saveId: unknown, actionId: unknown, text: unknown, tell?: unknown) =>
      rt.game.sceneReply(
        SaveId.parse(saveId),
        z.uuid().parse(actionId),
        z.string().min(1).max(600).parse(text),
        z.boolean().default(true).parse(tell),
      ),
    sceneLeave: (saveId: unknown, actionId: unknown) =>
      rt.game.sceneLeave(SaveId.parse(saveId), z.uuid().parse(actionId)),
    customPreview: (saveId: unknown, actionId: unknown, text: unknown) =>
      rt.game.customPreview(
        SaveId.parse(saveId),
        z.uuid().parse(actionId),
        z.string().min(1).max(600).parse(text),
      ),
    customAction: (saveId: unknown, actionId: unknown, text: unknown, tell?: unknown) =>
      rt.game.customAction(
        SaveId.parse(saveId),
        z.uuid().parse(actionId),
        z.string().min(1).max(600).parse(text),
        z.boolean().default(true).parse(tell),
      ),
    untold: (saveId: unknown) => rt.game.untold(SaveId.parse(saveId)),
    retell: (saveId: unknown) => rt.game.retell(SaveId.parse(saveId)),
    cost: (saveId: unknown) => {
      const id = SaveId.parse(saveId);
      return { ...rt.game.cost(id), limitUsd: rt.game.load(id).meta.costLimitUsd };
    },
    verifyReplay: (saveId: unknown) => rt.game.verifyReplay(SaveId.parse(saveId)),
    debugInfo: (saveId: unknown) => rt.game.debugInfo(SaveId.parse(saveId)),
    debugClearThreads: (saveId: unknown) => rt.game.debugClearThreads(SaveId.parse(saveId)),
    deathView: (saveId: unknown) => rt.game.deathView(SaveId.parse(saveId)),
    setApiKey: (provider: unknown, key: unknown) => {
      rt.settings.setKey(
        z.enum(REAL_PROVIDERS).parse(provider),
        z.string().max(500).nullable().parse(key),
      );
      rt.game = buildGame(rt.store, rt.lore, rt.settings);
      return status(rt);
    },
    setRollAtOnce: (on: unknown) => {
      rt.settings.rollAtOnce = z.boolean().parse(on);
      return status(rt);
    },
    setWordCaps: (caps: unknown) => {
      if (RELEASE) throw new Error('Debug is disabled in this build.');
      const n = z.number().int().min(0).max(SCENE_WORDS_MAX);
      rt.settings.wordCaps = z.object({ normal: n, big: n }).parse(caps);
      return status(rt);
    },
    setMusic: (music: unknown) => {
      rt.settings.music = z
        .object({ volume: z.number().min(0).max(1), muted: z.boolean() })
        .parse(music);
      return status(rt);
    },
    setModel: (job: unknown, choice: unknown) => {
      const j = z.enum(AI_JOBS).parse(job);
      const c = z
        .object({ provider: z.enum(REAL_PROVIDERS), model: z.string().max(80) })
        .nullable()
        .parse(choice);
      if (c && !isListedModel(c.provider, c.model)) throw new Error('That model is not listed.');
      rt.settings.setModel(j, c);
      rt.game = buildGame(rt.store, rt.lore, rt.settings);
      return status(rt);
    },
    quit: () => {
      app.quit();
    },
    setAiMode: (mode: unknown) => {
      const m = z.enum(AI_PROVIDERS).parse(mode);
      if (m !== 'mock' && !rt.settings.hasKey(m)) throw new Error(`Add a ${m} API key first.`);
      rt.settings.aiMode = m;
      rt.game = buildGame(rt.store, rt.lore, rt.settings);
      return status(rt);
    },
  };
  for (const [name, fn] of Object.entries(handlers)) {
    ipcMain.handle(`hollow:${name}`, (_event, ...args: unknown[]) =>
      (fn as (...a: unknown[]) => unknown)(...args),
    );
  }
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#0a090b',
    title: 'The Hollow Age',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // The title-screen music starts at launch, before any click (D76).
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.once('ready-to-show', () => win.show());
  // Links open in the system browser, never inside the game window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void win.loadFile(join(import.meta.dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(() => {
  try {
    registerIpc(start());
  } catch (err) {
    console.error(err);
    dialog.showErrorBox('The Hollow Age could not start', (err as Error).message);
    app.quit();
    return;
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
