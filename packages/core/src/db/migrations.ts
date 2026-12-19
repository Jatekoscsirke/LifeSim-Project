/**
 * Database migrations. Each entry runs once, in order, inside a transaction.
 * The applied version is stored in SQLite's user_version. Never edit a shipped
 * migration: add a new one.
 */
export interface Migration {
  version: number;
  description: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: 'Initial save store: saves, records, knowledge, event log, actions, AI call log',
    sql: `
      CREATE TABLE saves (
        save_id     TEXT PRIMARY KEY,
        meta        TEXT NOT NULL,          -- SaveMeta JSON
        extra       TEXT NOT NULL,          -- engine bookkeeping JSON (activity counts)
        initial     TEXT NOT NULL,          -- the state the life started from, for replay
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
      );

      -- Character, NPCs, places, items, traits, open threads. One row per record.
      CREATE TABLE records (
        save_id  TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        kind     TEXT NOT NULL CHECK (kind IN ('character','npc','place','item','trait','thread')),
        id       TEXT NOT NULL,
        data     TEXT NOT NULL,
        PRIMARY KEY (save_id, kind, id)
      );

      -- Knowledge layers kept in the save: what the player and each NPC know.
      -- Canon stays in the read-only lore store.
      CREATE TABLE knowledge (
        save_id      TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        holder       TEXT NOT NULL,          -- 'player' or an NPC id
        fact_id      TEXT NOT NULL,
        learned_year INTEGER NOT NULL,
        source       TEXT NOT NULL,
        PRIMARY KEY (save_id, holder, fact_id)
      );

      -- Append-only event log.
      CREATE TABLE event_log (
        save_id    TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        seq        INTEGER NOT NULL,
        year       INTEGER NOT NULL,
        age        INTEGER NOT NULL,
        action_id  TEXT,
        kind       TEXT NOT NULL,
        summary    TEXT NOT NULL,
        importance INTEGER NOT NULL,
        data       TEXT NOT NULL,
        PRIMARY KEY (save_id, seq)
      );
      CREATE TRIGGER event_log_no_update BEFORE UPDATE ON event_log
        BEGIN SELECT RAISE(ABORT, 'event_log is append-only'); END;
      CREATE TRIGGER event_log_no_delete BEFORE DELETE ON event_log
        WHEN (SELECT COUNT(*) FROM saves WHERE save_id = OLD.save_id) > 0
        BEGIN SELECT RAISE(ABORT, 'event_log is append-only'); END;

      -- Every resolved action, keyed by its client id: a retry returns the stored outcome.
      CREATE TABLE actions (
        action_id  TEXT PRIMARY KEY,
        save_id    TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        seq        INTEGER NOT NULL,
        request    TEXT NOT NULL,
        outcome    TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX actions_save_seq ON actions(save_id, seq);

      -- Every AI call: for cost tracking, debugging and deterministic replay.
      CREATE TABLE ai_calls (
        id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        save_id             TEXT,
        action_id           TEXT,
        job                 TEXT NOT NULL,
        attempt             INTEGER NOT NULL,
        provider            TEXT NOT NULL,
        model               TEXT NOT NULL,
        request_hash        TEXT NOT NULL,
        response            TEXT,
        ok                  INTEGER NOT NULL,
        error               TEXT,
        input_tokens        INTEGER NOT NULL,
        cache_read_tokens   INTEGER NOT NULL,
        cache_write_tokens  INTEGER NOT NULL,
        output_tokens       INTEGER NOT NULL,
        cost_usd            REAL NOT NULL,
        latency_ms          INTEGER NOT NULL,
        created_at          TEXT NOT NULL
      );
      CREATE INDEX ai_calls_save ON ai_calls(save_id);
      CREATE INDEX ai_calls_replay ON ai_calls(action_id, job, ok);
    `,
  },
  {
    version: 2,
    description: "Rename the AI job 'followup' to 'scene_narration' (audit B6)",
    sql: `
      UPDATE ai_calls SET job = 'scene_narration' WHERE job = 'followup';
    `,
  },
  {
    version: 3,
    description: 'Save fix (D72): rules fingerprint on each action, checkpoints',
    sql: `
      -- The rules an action was played under. NULL for actions from before this column.
      ALTER TABLE actions ADD COLUMN rules TEXT;

      -- A snapshot of a life, taken when it starts and whenever it is opened under
      -- changed rules. The integrity check replays only from the latest one.
      CREATE TABLE checkpoints (
        save_id    TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        actions    INTEGER NOT NULL,      -- how many stored actions come before this state
        rules      TEXT NOT NULL,         -- the rules fingerprint it was taken under
        state      TEXT NOT NULL,         -- GameState JSON
        created_at TEXT NOT NULL,
        PRIMARY KEY (save_id, actions)
      );

      -- Lives from before: their starting state becomes the first checkpoint, under
      -- unknown rules, so the game takes a fresh one the next time they are opened.
      INSERT INTO checkpoints (save_id, actions, rules, state, created_at)
        SELECT save_id, 0, 'unknown', initial, created_at FROM saves;
    `,
  },
  {
    version: 4,
    description: 'Scene closer (D85): what the game remembers of each finished scene',
    sql: `
      -- One row per finished scene, keyed by the action that ended it, so a retry never
      -- writes it twice. Text for later prompts only; no rule reads it.
      CREATE TABLE scene_memories (
        save_id    TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        action_id  TEXT NOT NULL,
        seq        INTEGER NOT NULL,
        year       INTEGER NOT NULL,
        age        INTEGER NOT NULL,
        option_id  TEXT NOT NULL,
        importance INTEGER NOT NULL,
        source     TEXT NOT NULL,
        memory     TEXT NOT NULL,         -- summary, facts, people, known (JSON)
        PRIMARY KEY (save_id, action_id)
      );
    `,
  },
  {
    version: 5,
    description: 'Open story threads (D91): promises, debts, mysteries and grudges',
    sql: `
      -- One row per thread, keyed by its short id; a scene or deed moment opens at most
      -- one (opened_by is unique), so a retry never adds it twice. Text only; no rule reads it.
      CREATE TABLE story_threads (
        save_id   TEXT NOT NULL REFERENCES saves(save_id) ON DELETE CASCADE,
        id        TEXT NOT NULL,
        seq       INTEGER NOT NULL,
        opened_by TEXT NOT NULL,
        status    TEXT NOT NULL,
        thread    TEXT NOT NULL,          -- the whole StoryThread (JSON)
        PRIMARY KEY (save_id, id),
        UNIQUE (save_id, opened_by)
      );
    `,
  },
];

export const LATEST_DB_VERSION = MIGRATIONS[MIGRATIONS.length - 1]!.version;
