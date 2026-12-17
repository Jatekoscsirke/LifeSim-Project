/**
 * The save library (D72): sample saves made by earlier builds, kept in
 * test/fixtures/saves. Every build must open each one, upgrade it, pass the
 * integrity check and play on. Make a new sample with `pnpm saves:sample <name>`
 * whenever the save format or the database changes.
 */
import Database from 'better-sqlite3';
import { copyFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAVE_SCHEMA_VERSION } from '@hollow/shared';
import {
  AiAdapter,
  GameService,
  importLore,
  LATEST_DB_VERSION,
  MockProvider,
  mockConfig,
  SaveStore,
} from '../src';
import { LORE_DIR, tempDir, uid } from './helpers';

const LIBRARY = resolve(import.meta.dirname, 'fixtures/saves');
const samples = readdirSync(LIBRARY)
  .filter((f) => f.endsWith('.sqlite'))
  .sort();
const lore = importLore(LORE_DIR);

/** Opens a copy of a sample, so the sample itself never changes. */
function open(sample: string) {
  const path = join(tempDir(), sample);
  copyFileSync(join(LIBRARY, sample), path);
  const store = new SaveStore(path);
  const game = new GameService(
    store,
    lore,
    new AiAdapter(mockConfig(), new Map([['mock', new MockProvider()]]), store),
    { allowDebugActions: true, defaultCostLimitUsd: 0 },
  );
  return { store, game };
}

describe('save library', () => {
  it('has samples, including one made in the current save format', () => {
    expect(samples.length).toBeGreaterThan(0);
    const current = samples.filter((s) => {
      const db = new Database(join(LIBRARY, s), { readonly: true });
      const v = db.pragma('user_version', { simple: true }) as number;
      const metas = (db.prepare('SELECT meta FROM saves').all() as { meta: string }[]).map(
        (r) => JSON.parse(r.meta) as { schemaVersion: number },
      );
      db.close();
      return v === LATEST_DB_VERSION && metas.every((m) => m.schemaVersion === SAVE_SCHEMA_VERSION);
    });
    // The save format or the database changed: run `pnpm saves:sample <name>` and commit the file.
    expect(current, 'no sample in the current save format').not.toHaveLength(0);
  });

  for (const sample of samples) {
    describe(sample, () => {
      it('opens every life, passes the integrity check and plays on', () => {
        const { store, game } = open(sample);
        try {
          const lives = game.listSaves();
          expect(lives.length).toBeGreaterThan(0);
          for (const meta of lives) {
            const id = meta.saveId;
            const sameRules = store.latestCheckpointRules(id) === game.rules;
            const state = game.load(id);
            expect(state.meta.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
            const check = game.verifyReplay(id);
            expect(check.ok).toBe(true);
            // A sample made under today's rules replays in full. If this fails, the
            // engine's results changed: raise ENGINE_RULES_VERSION (packages/engine/src/version.ts).
            if (sameRules) expect(check.skipped).toBe(0);
            else expect(check.actions).toBe(0);
            if (state.character.alive && !state.character.deathbed && !state.character.scene) {
              const r = game.perform(id, { id: uid(), kind: 'age_up' });
              expect(r.outcome.result).not.toBe('rejected');
              expect(game.verifyReplay(id).ok).toBe(true);
            }
          }
        } finally {
          store.close();
        }
      });
    });
  }
});
