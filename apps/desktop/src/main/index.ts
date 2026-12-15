/**
 * Electron main process: owns the save database, the lore, the AI adapter and
 * the API keys. The window talks to it only through the IPC functions below.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { z } from 'zod';
import {
  AI_PROVIDERS,
  AiAdapter,
  AnthropicProvider,
  budgetConfig,
  deepSeekOptions,
  GameService,
  importLore,
  MockProvider,
  mockConfig,
  OpenAiCompatibleProvider,
  openAiOptions,
  REAL_PROVIDERS,
  registerMockScene,
  registerMockStory,
  SaveStore,
  type AiProvider,
  type LoreBible,
  type RealProviderName,
} from '@hollow/core';
import type { AppStatus, HollowApi } from '../shared/api';
import { Settings } from './settings';

const DEFAULT_COST_LIMIT_USD = 5;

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
  const providers = new Map<string, AiProvider>([['mock', mock]]);
  let config = mockConfig();
  const mode = settings.aiMode;
  const key = mode === 'mock' ? null : settings.key(mode);
  if (mode !== 'mock' && key) {
    providers.set(mode, makeProvider(mode, key));
    config = budgetConfig(mode);
  }
  const ai = new AiAdapter(config, providers, store);
  return new GameService(store, lore, ai, {
    allowDebugActions: !app.isPackaged,
    defaultCostLimitUsd: DEFAULT_COST_LIMIT_USD,
  });
}

function start(): Runtime {
  const dataDir = join(app.getPath('userData'), 'data');
  mkdirSync(dataDir, { recursive: true });
  const dir = loreDir();
  if (!existsSync(dir)) throw new Error(`Lore folder not found: ${dir}`);
  const lore = importLore(dir);
  const store = new SaveStore(join(dataDir, 'saves.sqlite'));
  const settings = new Settings(dataDir);
  return { dataDir, lore, loreDir: dir, store, settings, game: buildGame(store, lore, settings) };
}

function status(rt: Runtime): AppStatus {
  return {
    appVersion: app.getVersion(),
    packaged: app.isPackaged,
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
    },
  };
}

const SaveId = z.uuid();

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
      creation: rt.lore.rules.creation,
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
        })
        .parse(input);
      return rt.game.createLife({ ...i, name: `Life of ${i.characterName}` });
    },
    load: (saveId: unknown) => rt.game.load(SaveId.parse(saveId)),
    deleteSave: (saveId: unknown) => rt.store.deleteSave(SaveId.parse(saveId)),
    perform: (saveId: unknown, action: unknown) => rt.game.perform(SaveId.parse(saveId), action),
    eventLog: (saveId: unknown) => rt.game.eventLog(SaveId.parse(saveId)),
    options: (saveId: unknown) => rt.game.options(SaveId.parse(saveId)),
    yearStory: (saveId: unknown) => rt.game.yearStory(SaveId.parse(saveId)),
    yearCard: (saveId: unknown) => rt.game.yearCard(SaveId.parse(saveId)),
    scene: (saveId: unknown) => rt.game.scene(SaveId.parse(saveId)),
    sceneOpen: (saveId: unknown) => rt.game.sceneOpen(SaveId.parse(saveId)),
    sceneReply: (saveId: unknown, actionId: unknown, text: unknown) =>
      rt.game.sceneReply(
        SaveId.parse(saveId),
        z.uuid().parse(actionId),
        z.string().min(1).max(600).parse(text),
      ),
    sceneLeave: (saveId: unknown, actionId: unknown) =>
      rt.game.sceneLeave(SaveId.parse(saveId), z.uuid().parse(actionId)),
    cost: (saveId: unknown) => {
      const id = SaveId.parse(saveId);
      return { ...rt.game.cost(id), limitUsd: rt.game.load(id).meta.costLimitUsd };
    },
    verifyReplay: (saveId: unknown) => rt.game.verifyReplay(SaveId.parse(saveId)),
    setApiKey: (provider: unknown, key: unknown) => {
      rt.settings.setKey(
        z.enum(REAL_PROVIDERS).parse(provider),
        z.string().max(500).nullable().parse(key),
      );
      rt.game = buildGame(rt.store, rt.lore, rt.settings);
      return status(rt);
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
