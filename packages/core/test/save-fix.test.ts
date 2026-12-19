/** Saves that survive updates (D72): format upgrades, rules fingerprints, checkpoints. */
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import {
  AiAdapter,
  GameService,
  MockProvider,
  mockConfig,
  rulesFingerprint,
  SaveStore,
  SaveTooNewError,
  upgradeState,
  type SaveUpgrade,
} from '../src';
import { setup, uid } from './helpers';

/** A test upgrade from v1 to v2: renames every character to upper case. */
function shout(calls: { n: number }): SaveUpgrade {
  return {
    from: 1,
    description: 'test: names in capitals',
    state(raw) {
      calls.n += 1;
      const c = raw.character as { name: string };
      return { ...raw, character: { ...c, name: c.name.toUpperCase() } };
    },
  };
}

/** A game on the same file and lore, with a store of another format version. */
function reopen(t: ReturnType<typeof setup>, opts: ConstructorParameters<typeof SaveStore>[1]) {
  t.store.close();
  const store = new SaveStore(t.dbPath, opts);
  const game = new GameService(
    store,
    t.lore,
    new AiAdapter(mockConfig(), new Map([['mock', new MockProvider()]]), store),
    { allowDebugActions: true, defaultCostLimitUsd: 1 },
  );
  return { store, game };
}

function playYears(game: GameService, id: string, years: number) {
  for (let i = 0; i < years; i++) {
    game.perform(id, { id: uid(), kind: 'age_up' });
    game.perform(id, { id: uid(), kind: 'rest' });
  }
}

describe('save format upgrades', () => {
  it('runs the upgrades in order and stamps the new version', () => {
    const calls = { n: 0 };
    const raw = { meta: { schemaVersion: 1 }, character: { name: 'Ilse' } };
    const out = upgradeState(raw, 2, [shout(calls)]);
    expect(out.meta.schemaVersion).toBe(2);
    expect((out.character as { name: string }).name).toBe('ILSE');
    expect(() => upgradeState(raw, 3, [shout(calls)])).toThrow(/No save upgrade from format v2/);
  });

  it('upgrades an old life once when it is opened, checkpoints included', () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'up' }).meta.saveId;
    playYears(t.game, id, 4);
    const calls = { n: 0 };
    const { store, game } = reopen(t, { saveSchemaVersion: 2, upgrades: [shout(calls)] });
    try {
      const s = game.load(id);
      expect(s.meta.schemaVersion).toBe(2);
      expect(s.character.name).toBe('ILSE');
      expect(store.latestCheckpoint(id, 0).state.character.name).toBe('ILSE');
      expect(store.initialState(id).character.name).toBe('ILSE');
      const after = calls.n;
      game.load(id);
      store.loadState(id);
      // The saved state was written back: no second upgrade of it.
      expect(store.loadState(id).meta.schemaVersion).toBe(2);
      expect(calls.n).toBe(after);
    } finally {
      store.close();
    }
  });

  it('refuses a life saved by a newer version of the game', () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const { store } = reopen(t, { saveSchemaVersion: 0, upgrades: [] });
    try {
      expect(() => store.loadState(id)).toThrow(SaveTooNewError);
    } finally {
      store.close();
    }
  });
});

describe('rules fingerprint and checkpoints', () => {
  it('stores the rules fingerprint on every action', () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    playYears(t.game, id, 2);
    const rules = t.store.db
      .prepare('SELECT DISTINCT rules FROM actions WHERE save_id = ?')
      .all(id) as { rules: string }[];
    expect(rules).toEqual([{ rules: t.game.rules }]);
    expect(t.game.rules).toBe(rulesFingerprint(t.lore));
    expect(t.game.rules).toMatch(/^[0-9a-f]{16}$/);
  });

  it('a rule change gives a new fingerprint', () => {
    const t = setup();
    const changed = structuredClone(t.lore);
    changed.rules.ageing.baseRate += 0.5;
    expect(rulesFingerprint(changed)).not.toBe(rulesFingerprint(t.lore));
  });

  it('a life older than a rule change checks OK from the checkpoint taken when it opens', () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'cp' }).meta.saveId;
    playYears(t.game, id, 30);
    expect(t.game.verifyReplay(id)).toEqual({ ok: true, actions: 60, skipped: 0, since: null });

    // An update changes the rules: lives now age much faster.
    const lore = structuredClone(t.lore);
    lore.rules.ageing.baseRate += 2;
    const store = t.store;
    const game = new GameService(store, lore, t.ai, {
      allowDebugActions: true,
      defaultCostLimitUsd: 1,
    });
    // Without a checkpoint, replaying the old actions under the new rules would not match.
    expect(game.ensureCheckpoint(id)).toBe(true);
    expect(game.ensureCheckpoint(id)).toBe(false);
    const first = game.verifyReplay(id);
    expect(first).toMatchObject({ ok: true, actions: 0, skipped: 60 });
    expect(first.since).toEqual(expect.any(String));

    playYears(game, id, 3);
    expect(game.verifyReplay(id)).toMatchObject({ ok: true, actions: 6, skipped: 60 });
  });

  it('lives from before the save fix get a checkpoint the first time they are opened', () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'old' }).meta.saveId;
    playYears(t.game, id, 5);
    t.store.close();
    // Turn the file back into a database from before migration 3.
    const raw = new Database(t.dbPath);
    raw.exec(
      'DROP TABLE story_threads; DROP TABLE scene_memories; DROP TABLE checkpoints; ALTER TABLE actions DROP COLUMN rules;',
    );
    raw.pragma('user_version = 2');
    raw.close();
    const { store, game } = reopen(t, {});
    try {
      expect(store.latestCheckpointRules(id)).toBe('unknown');
      game.load(id);
      expect(store.latestCheckpointRules(id)).toBe(game.rules);
      expect(game.verifyReplay(id)).toMatchObject({ ok: true, actions: 0, skipped: 10 });
      playYears(game, id, 1);
      expect(game.verifyReplay(id)).toMatchObject({ ok: true, actions: 2, skipped: 10 });
    } finally {
      store.close();
    }
  });
});
