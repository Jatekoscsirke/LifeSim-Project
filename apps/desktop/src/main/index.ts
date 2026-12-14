/**
 * Electron main process: owns the save database, the lore, the AI adapter and
 * the API keys. The window talks to it only through the IPC functions below.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { z } from 'zod';
import {
  AiAdapter,
  AnthropicProvider,
  anthropicBudgetConfig,
  GameService,
  importLore,
  MockProvider,
  mockConfig,
  SaveStore,
  type AiProvider,
  type LoreBible,
} from '@hollow/core';
import type { AppStatus, HollowApi } from '../shared/api';
import { Settings } from './settings';

const DEFAULT_COST_LIMIT_USD = 5;

function loreDir(): string {
  if (process.env.HOLLOW_LORE_DIR) return resolve(process.env.HOLLOW_LORE_DIR);
  if (app.isPackaged) return join(process.resourcesPath, 'lore');
  return resolve(app.getAppPath(), '../../lore');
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
  const providers = new Map<string, AiProvider>([['mock', new MockProvider()]]);
  let config = mockConfig();
  const key = settings.aiMode === 'anthropic' ? settings.anthropicKey() : null;
  if (key) {
    providers.set('anthropic', new AnthropicProvider(key));
    config = anthropicBudgetConfig();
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
      mode: rt.settings.aiMode === 'anthropic' && rt.settings.anthropicKey() ? 'anthropic' : 'mock',
      anthropicKeySet: rt.settings.hasAnthropicKey(),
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
    createLife: (input: unknown) => {
      const i = z
        .object({ name: z.string().min(1).max(80), characterName: z.string().min(1).max(80) })
        .parse(input);
      return rt.game.createLife(i);
    },
    load: (saveId: unknown) => rt.game.load(SaveId.parse(saveId)),
    deleteSave: (saveId: unknown) => rt.store.deleteSave(SaveId.parse(saveId)),
    perform: (saveId: unknown, action: unknown) => rt.game.perform(SaveId.parse(saveId), action),
    eventLog: (saveId: unknown) => rt.game.eventLog(SaveId.parse(saveId)),
    omen: async (saveId: unknown) => {
      const r = await rt.game.omen(SaveId.parse(saveId));
      return r.ok
        ? {
            ok: true as const,
            omen: r.value.omen,
            mood: r.value.mood,
            source: r.source,
            attempts: r.attempts,
          }
        : { ok: false as const, reason: r.reason, detail: r.detail };
    },
    cost: (saveId: unknown) => {
      const id = SaveId.parse(saveId);
      return { ...rt.game.cost(id), limitUsd: rt.game.load(id).meta.costLimitUsd };
    },
    verifyReplay: (saveId: unknown) => rt.game.verifyReplay(SaveId.parse(saveId)),
    setAnthropicKey: (key: unknown) => {
      rt.settings.setAnthropicKey(z.string().max(500).nullable().parse(key));
      rt.game = buildGame(rt.store, rt.lore, rt.settings);
      return status(rt);
    },
    setAiMode: (mode: unknown) => {
      rt.settings.aiMode = z.enum(['mock', 'anthropic']).parse(mode);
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
    width: 1100,
    height: 760,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0e0d10',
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
