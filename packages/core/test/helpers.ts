import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach } from 'vitest';
import {
  AiAdapter,
  GameService,
  importLore,
  MockProvider,
  mockConfig,
  SaveStore,
  type AiCallTrace,
  type WordCaps,
} from '../src';

export const LORE_DIR = resolve(import.meta.dirname, '../../../lore');

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'hollow-test-'));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function setup(
  opts: {
    costLimitUsd?: number;
    wordCaps?: () => WordCaps;
    onCall?: (t: AiCallTrace) => void;
  } = {},
) {
  const dir = tempDir();
  const dbPath = join(dir, 'saves.sqlite');
  const store = new SaveStore(dbPath);
  // Cleanups run last-in first-out: the database closes before its folder is deleted (Windows cannot delete open files).
  cleanups.push(() => store.close());
  const lore = importLore(LORE_DIR);
  const mock = new MockProvider();
  const config = mockConfig();
  const ai = new AiAdapter(config, new Map([['mock', mock]]), store, opts.onCall);
  const game = new GameService(store, lore, ai, {
    allowDebugActions: true,
    defaultCostLimitUsd: opts.costLimitUsd ?? 1,
    wordCaps: opts.wordCaps,
  });
  return { dir, dbPath, store, lore, mock, config, ai, game };
}

let n = 0;
export function uid(): string {
  n += 1;
  return `00000000-0000-4000-a000-${n.toString().padStart(12, '0')}`;
}
