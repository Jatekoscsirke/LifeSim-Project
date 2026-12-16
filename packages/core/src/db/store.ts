/**
 * The save store: one SQLite file holding every save. All writes for one action
 * happen in one transaction, so a crash never leaves half an action saved.
 */
import Database from 'better-sqlite3';
import {
  CharacterSchema,
  EventLogEntrySchema,
  ItemSchema,
  NpcSchema,
  OpenThreadSchema,
  PlaceSchema,
  SAVE_SCHEMA_VERSION,
  SaveMetaSchema,
  TraitSchema,
  type ActionOutcome,
  type ActionRequest,
  type EventLogEntry,
  type GameState,
  type KnowledgeFact,
  type SaveMeta,
} from '@hollow/shared';
import { LATEST_DB_VERSION, MIGRATIONS } from './migrations';

type Db = Database.Database;

const RECORD_SCHEMAS = {
  character: CharacterSchema,
  npc: NpcSchema,
  place: PlaceSchema,
  item: ItemSchema,
  trait: TraitSchema,
  thread: OpenThreadSchema,
} as const;
type RecordKind = keyof typeof RECORD_SCHEMAS;

export interface AiCallRow {
  saveId: string | null;
  actionId: string | null;
  job: string;
  attempt: number;
  provider: string;
  model: string;
  requestHash: string;
  response: string | null;
  ok: boolean;
  error: string | null;
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

export class ActionConflictError extends Error {}

export class SaveStore {
  readonly db: Db;

  constructor(path: string) {
    this.db = new Database(path);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    try {
      this.migrate();
    } catch (err) {
      // Never leave the file open (and locked on Windows) when it cannot be used.
      this.db.close();
      throw err;
    }
  }

  close(): void {
    this.db.close();
  }

  get dbVersion(): number {
    return this.db.pragma('user_version', { simple: true }) as number;
  }

  private migrate(): void {
    const current = this.dbVersion;
    if (current > LATEST_DB_VERSION) {
      throw new Error(
        `Save file is from a newer version of the game (db v${current}, this build knows v${LATEST_DB_VERSION}).`,
      );
    }
    for (const m of MIGRATIONS) {
      if (m.version <= current) continue;
      this.db.transaction(() => {
        this.db.exec(m.sql);
        this.db.pragma(`user_version = ${m.version}`);
      })();
    }
  }

  // --- Saves ------------------------------------------------------------------

  /** Creates a save, and its first log entries, in one transaction. */
  createSave(state: GameState, events: Omit<EventLogEntry, 'seq'>[] = []): void {
    this.db.transaction(() => {
      const now = new Date().toISOString();
      this.db
        .prepare(
          'INSERT INTO saves (save_id, meta, extra, initial, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          state.meta.saveId,
          JSON.stringify(SaveMetaSchema.parse(state.meta)),
          JSON.stringify({ activityCounts: state.activityCounts }),
          JSON.stringify(state),
          now,
          now,
        );
      this.writeRecords(state);
      for (const fact of state.playerFacts) {
        this.addKnowledge(state.meta.saveId, {
          factId: fact,
          holder: 'player',
          learnedYear: state.meta.currentYear,
          source: 'start',
        });
      }
      for (const e of events) this.appendEvent(state.meta.saveId, e);
    })();
  }

  listSaves(): SaveMeta[] {
    return (
      this.db.prepare('SELECT meta FROM saves ORDER BY updated_at DESC').all() as { meta: string }[]
    ).map((r) => SaveMetaSchema.parse(JSON.parse(r.meta)));
  }

  /** The state this life started from (used to replay its actions). */
  initialState(saveId: string): GameState {
    const row = this.db.prepare('SELECT initial FROM saves WHERE save_id = ?').get(saveId) as
      { initial: string } | undefined;
    if (!row) throw new Error(`No save with id ${saveId}`);
    const initial = JSON.parse(row.initial) as GameState;
    // Fill fields added after the save was made (their schema defaults), so replay matches.
    initial.character = CharacterSchema.parse(initial.character);
    initial.meta = SaveMetaSchema.parse(initial.meta);
    return initial;
  }

  deleteSave(saveId: string): void {
    this.db.prepare('DELETE FROM saves WHERE save_id = ?').run(saveId);
  }

  loadState(saveId: string): GameState {
    const row = this.db.prepare('SELECT meta, extra FROM saves WHERE save_id = ?').get(saveId) as
      { meta: string; extra: string } | undefined;
    if (!row) throw new Error(`No save with id ${saveId}`);
    const meta = SaveMetaSchema.parse(JSON.parse(row.meta));
    if (meta.schemaVersion !== SAVE_SCHEMA_VERSION) {
      throw new Error(
        `Save schema v${meta.schemaVersion} needs migrating to v${SAVE_SCHEMA_VERSION}`,
      );
    }
    const extra = JSON.parse(row.extra) as { activityCounts?: Record<string, number> };
    const rows = this.db
      .prepare('SELECT kind, id, data FROM records WHERE save_id = ? ORDER BY kind, id')
      .all(saveId) as {
      kind: RecordKind;
      id: string;
      data: string;
    }[];
    const state: Omit<GameState, 'character'> & { character?: GameState['character'] } = {
      meta,
      npcs: {},
      places: {},
      items: {},
      traits: {},
      threads: {},
      playerFacts: this.knownFacts(saveId, 'player'),
      activityCounts: extra.activityCounts ?? {},
    };
    for (const r of rows) {
      const data: unknown = JSON.parse(r.data);
      switch (r.kind) {
        case 'character':
          state.character = CharacterSchema.parse(data);
          break;
        case 'npc':
          state.npcs[r.id] = NpcSchema.parse(data);
          break;
        case 'place':
          state.places[r.id] = PlaceSchema.parse(data);
          break;
        case 'item':
          state.items[r.id] = ItemSchema.parse(data);
          break;
        case 'trait':
          state.traits[r.id] = TraitSchema.parse(data);
          break;
        case 'thread':
          state.threads[r.id] = OpenThreadSchema.parse(data);
          break;
      }
    }
    if (!state.character) throw new Error(`Save ${saveId} has no character record`);
    return state as GameState;
  }

  /** Replaces all records of a save with the given state (inside the caller's transaction). */
  private writeRecords(state: GameState): void {
    const saveId = state.meta.saveId;
    this.db.prepare('DELETE FROM records WHERE save_id = ?').run(saveId);
    const insert = this.db.prepare(
      'INSERT INTO records (save_id, kind, id, data) VALUES (?, ?, ?, ?)',
    );
    const put = (kind: RecordKind, id: string, value: unknown) =>
      insert.run(saveId, kind, id, JSON.stringify(RECORD_SCHEMAS[kind].parse(value)));
    put('character', state.character.id, state.character);
    for (const [id, v] of Object.entries(state.npcs)) put('npc', id, v);
    for (const [id, v] of Object.entries(state.places)) put('place', id, v);
    for (const [id, v] of Object.entries(state.items)) put('item', id, v);
    for (const [id, v] of Object.entries(state.traits)) put('trait', id, v);
    for (const [id, v] of Object.entries(state.threads)) put('thread', id, v);
  }

  // --- Actions ----------------------------------------------------------------

  getAction(actionId: string): { saveId: string; outcome: ActionOutcome } | null {
    const row = this.db
      .prepare('SELECT save_id, outcome FROM actions WHERE action_id = ?')
      .get(actionId) as { save_id: string; outcome: string } | undefined;
    return row ? { saveId: row.save_id, outcome: JSON.parse(row.outcome) as ActionOutcome } : null;
  }

  listActions(saveId: string): ActionRequest[] {
    return (
      this.db.prepare('SELECT request FROM actions WHERE save_id = ? ORDER BY seq').all(saveId) as {
        request: string;
      }[]
    ).map((r) => JSON.parse(r.request) as ActionRequest);
  }

  /**
   * Saves a resolved action atomically: new state, event log entries and the
   * action record. If the action id was already committed, nothing is written and
   * the stored outcome is returned instead.
   */
  commitAction(
    request: ActionRequest,
    state: GameState,
    outcome: ActionOutcome,
    events: Omit<EventLogEntry, 'seq'>[],
  ): { outcome: ActionOutcome; duplicate: boolean } {
    return this.db.transaction(() => {
      const existing = this.getAction(request.id);
      if (existing) {
        if (existing.saveId !== state.meta.saveId)
          throw new ActionConflictError(`Action ${request.id} belongs to another save`);
        return { outcome: existing.outcome, duplicate: true };
      }
      const saveId = state.meta.saveId;
      this.db
        .prepare('UPDATE saves SET meta = ?, extra = ?, updated_at = ? WHERE save_id = ?')
        .run(
          JSON.stringify(SaveMetaSchema.parse(state.meta)),
          JSON.stringify({ activityCounts: state.activityCounts }),
          new Date().toISOString(),
          saveId,
        );
      this.writeRecords(state);
      for (const e of events) this.appendEvent(saveId, e);
      const seq = (
        this.db
          .prepare('SELECT COALESCE(MAX(seq), -1) + 1 AS n FROM actions WHERE save_id = ?')
          .get(saveId) as { n: number }
      ).n;
      this.db
        .prepare(
          'INSERT INTO actions (action_id, save_id, seq, request, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          request.id,
          saveId,
          seq,
          JSON.stringify(request),
          JSON.stringify(outcome),
          new Date().toISOString(),
        );
      return { outcome, duplicate: false };
    })();
  }

  // --- Event log --------------------------------------------------------------

  appendEvent(saveId: string, entry: Omit<EventLogEntry, 'seq'>): EventLogEntry {
    const seq = (
      this.db
        .prepare('SELECT COALESCE(MAX(seq), -1) + 1 AS n FROM event_log WHERE save_id = ?')
        .get(saveId) as { n: number }
    ).n;
    const full = EventLogEntrySchema.parse({ ...entry, seq });
    this.db
      .prepare(
        'INSERT INTO event_log (save_id, seq, year, age, action_id, kind, summary, importance, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        saveId,
        seq,
        full.year,
        full.age,
        full.actionId,
        full.kind,
        full.summary,
        full.importance,
        JSON.stringify(full.data),
      );
    return full;
  }

  eventLog(saveId: string): EventLogEntry[] {
    return (
      this.db.prepare('SELECT * FROM event_log WHERE save_id = ? ORDER BY seq').all(saveId) as {
        seq: number;
        year: number;
        age: number;
        action_id: string | null;
        kind: EventLogEntry['kind'];
        summary: string;
        importance: number;
        data: string;
      }[]
    ).map((r) => ({
      seq: r.seq,
      year: r.year,
      age: r.age,
      actionId: r.action_id,
      kind: r.kind,
      summary: r.summary,
      importance: r.importance,
      data: JSON.parse(r.data) as Record<string, unknown>,
    }));
  }

  // --- Knowledge layers -------------------------------------------------------

  addKnowledge(saveId: string, fact: KnowledgeFact): void {
    this.db
      .prepare(
        'INSERT OR IGNORE INTO knowledge (save_id, holder, fact_id, learned_year, source) VALUES (?, ?, ?, ?, ?)',
      )
      .run(saveId, fact.holder, fact.factId, fact.learnedYear, fact.source);
  }

  knownFacts(saveId: string, holder: string): string[] {
    return (
      this.db
        .prepare('SELECT fact_id FROM knowledge WHERE save_id = ? AND holder = ? ORDER BY fact_id')
        .all(saveId, holder) as { fact_id: string }[]
    ).map((r) => r.fact_id);
  }

  // --- AI call log ------------------------------------------------------------

  logAiCall(row: AiCallRow): void {
    this.db
      .prepare(
        `INSERT INTO ai_calls (save_id, action_id, job, attempt, provider, model, request_hash, response, ok, error,
          input_tokens, cache_read_tokens, cache_write_tokens, output_tokens, cost_usd, latency_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.saveId,
        row.actionId,
        row.job,
        row.attempt,
        row.provider,
        row.model,
        row.requestHash,
        row.response,
        row.ok ? 1 : 0,
        row.error,
        row.inputTokens,
        row.cacheReadTokens,
        row.cacheWriteTokens,
        row.outputTokens,
        row.costUsd,
        row.latencyMs,
        new Date().toISOString(),
      );
  }

  /** The validated response recorded for an action and job, for deterministic replay. */
  recordedAiResponse(actionId: string, job: string): string | null {
    const row = this.db
      .prepare(
        'SELECT response FROM ai_calls WHERE action_id = ? AND job = ? AND ok = 1 ORDER BY id DESC LIMIT 1',
      )
      .get(actionId, job) as { response: string } | undefined;
    return row?.response ?? null;
  }

  costForSave(saveId: string): {
    usd: number;
    calls: number;
    inputTokens: number;
    outputTokens: number;
  } {
    const r = this.db
      .prepare(
        'SELECT COALESCE(SUM(cost_usd),0) AS usd, COUNT(*) AS calls, COALESCE(SUM(input_tokens),0) AS i, COALESCE(SUM(output_tokens),0) AS o FROM ai_calls WHERE save_id = ?',
      )
      .get(saveId) as { usd: number; calls: number; i: number; o: number };
    return { usd: r.usd, calls: r.calls, inputTokens: r.i, outputTokens: r.o };
  }
}
