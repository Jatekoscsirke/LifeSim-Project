import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { LATEST_DB_VERSION, SaveStore } from '../src';
import { setup, uid } from './helpers';

describe('save store', () => {
  it('migrates a new database to the latest version', () => {
    const { store } = setup();
    expect(store.dbVersion).toBe(LATEST_DB_VERSION);
  });

  it('keeps recorded scene narration when the AI job is renamed (migration 2)', () => {
    const { dbPath, store } = setup();
    const a = uid();
    store.logAiCall({
      saveId: null,
      actionId: a,
      job: 'followup',
      attempt: 1,
      provider: 'mock',
      model: 'mock',
      requestHash: 'h',
      response: '{"narration":"old"}',
      ok: true,
      error: null,
      inputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      latencyMs: 0,
    });
    store.close();
    const raw = new Database(dbPath);
    // Undo migrations 3 to 5 too, so the file looks like a version 1 save file.
    raw.exec(
      'DROP TABLE story_threads; DROP TABLE scene_memories; DROP TABLE checkpoints; ALTER TABLE actions DROP COLUMN rules;',
    );
    raw.pragma('user_version = 1');
    raw.close();
    const again = new SaveStore(dbPath);
    expect(again.recordedAiResponse(a, 'scene_narration')).toBe('{"narration":"old"}');
    again.close();
  });

  it('refuses a database from a newer version of the game', () => {
    const { dbPath, store } = setup();
    store.close();
    const raw = new Database(dbPath);
    raw.pragma(`user_version = ${LATEST_DB_VERSION + 1}`);
    raw.close();
    expect(() => new SaveStore(dbPath)).toThrow(/newer version/);
  });

  it('save and reload keeps everything', () => {
    const { game, dbPath, store } = setup();
    const life = game.createLife({ name: 'Life one', characterName: 'Ilse', seed: 'keep' });
    const saveId = life.meta.saveId;
    // Training opens at age 3 (age gate, D21).
    for (let i = 0; i < 3; i++) game.perform(saveId, { id: uid(), kind: 'age_up' });
    game.perform(saveId, { id: uid(), kind: 'train_stat', stat: 'strength' });
    game.perform(saveId, {
      id: uid(),
      kind: 'debug_apply_effects',
      effects: [
        { type: 'money_change', amount: 7 },
        { type: 'set_flag', flag: 'orphan' },
        {
          type: 'add_condition',
          condition: {
            id: 'cond_scar',
            name: 'Scar',
            kind: 'mark',
            severity: 1,
            remainingYears: null,
          },
        },
      ],
    });
    const before = game.load(saveId);
    store.close();

    const reopened = new SaveStore(dbPath);
    const after = reopened.loadState(saveId);
    expect(after).toEqual(before);
    expect(reopened.eventLog(saveId)).toHaveLength(6);
    reopened.close();
  });

  it('keeps the event log append-only', () => {
    const { game, store } = setup();
    const life = game.createLife({ name: 'x', characterName: 'Ilse' });
    expect(() =>
      store.db
        .prepare('UPDATE event_log SET summary = ? WHERE save_id = ?')
        .run('rewritten', life.meta.saveId),
    ).toThrow(/append-only/);
    expect(() =>
      store.db.prepare('DELETE FROM event_log WHERE save_id = ?').run(life.meta.saveId),
    ).toThrow(/append-only/);
  });

  it('deleting a save removes its records and log', () => {
    const { game, store } = setup();
    const life = game.createLife({ name: 'x', characterName: 'Ilse' });
    store.deleteSave(life.meta.saveId);
    expect(store.listSaves()).toEqual([]);
    expect((store.db.prepare('SELECT COUNT(*) AS n FROM event_log').get() as { n: number }).n).toBe(
      0,
    );
  });

  it('keeps knowledge layers per holder', () => {
    const { game, store } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    store.addKnowledge(id, {
      factId: 'heard_of_pale_warden',
      holder: 'player',
      learnedYear: 1000,
      source: 'rumour',
    });
    store.addKnowledge(id, {
      factId: 'pale_warden_origin',
      holder: 'npc_old_mira',
      learnedYear: 900,
      source: 'lore',
    });
    expect(store.knownFacts(id, 'player')).toEqual(['heard_of_pale_warden']);
    expect(store.knownFacts(id, 'npc_old_mira')).toEqual(['pale_warden_origin']);
    expect(game.load(id).playerFacts).toEqual(['heard_of_pale_warden']);
  });
});

describe('actions', () => {
  it('a retried action never applies twice', () => {
    const { game } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const action = {
      id: uid(),
      kind: 'debug_apply_effects',
      effects: [{ type: 'money_change', amount: 50 }],
    };
    const first = game.perform(id, action);
    const second = game.perform(id, action);
    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.outcome).toEqual(first.outcome);
    expect(game.load(id).character.money).toBe(60);
    expect(game.eventLog(id)).toHaveLength(2);
  });

  it('an action id cannot be reused in another save', () => {
    const { game } = setup();
    const a = game.createLife({ name: 'a', characterName: 'A' }).meta.saveId;
    const b = game.createLife({ name: 'b', characterName: 'B' }).meta.saveId;
    const action = { id: uid(), kind: 'rest' };
    game.perform(a, action);
    expect(() => game.perform(b, action)).toThrow(/another save/);
  });

  it('rejected actions change nothing and are not stored', () => {
    const { game, store } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const r = game.perform(id, { id: uid(), kind: 'train_stat', stat: 'luck' });
    expect(r.outcome.result).toBe('rejected');
    expect(store.listActions(id)).toEqual([]);
  });

  it('malformed requests are refused before anything happens', () => {
    const { game } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    expect(() => game.perform(id, { id: 'not-a-uuid', kind: 'rest' })).toThrow();
    expect(() => game.perform(id, { id: uid(), kind: 'fly_to_the_moon' })).toThrow();
  });

  it('logs a new year under the year it starts', () => {
    const { game } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse', startYear: 1000 }).meta.saveId;
    game.perform(id, { id: uid(), kind: 'age_up' });
    const last = game.eventLog(id).at(-1)!;
    expect(last).toMatchObject({ kind: 'year', year: 1001, age: 1 });
  });

  it('replaying a saved life from its actions reproduces it exactly', () => {
    const { game } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse', seed: 'replay' }).meta.saveId;
    for (let i = 0; i < 3; i++) game.perform(id, { id: uid(), kind: 'age_up' });
    for (let year = 0; year < 5; year++) {
      game.perform(id, { id: uid(), kind: 'train_stat', stat: 'intellect' });
      game.perform(id, { id: uid(), kind: 'rest' });
      game.perform(id, { id: uid(), kind: 'age_up' });
    }
    expect(game.verifyReplay(id)).toEqual({ ok: true, actions: 18, skipped: 0, since: null });
  });
});
