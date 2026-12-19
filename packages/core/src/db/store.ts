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
  SceneMemorySchema,
  StoryThreadSchema,
  TraitSchema,
  type ActionOutcome,
  type ActionRequest,
  type EventLogEntry,
  type GameState,
  type KnowledgeFact,
  type SaveMeta,
  type SceneMemory,
  type SceneMemoryInput,
  type StoryThread,
} from '@hollow/shared';
import { LATEST_DB_VERSION, MIGRATIONS } from './migrations';
import { SAVE_UPGRADES, upgradeState, type RawState, type SaveUpgrade } from './save-upgrades';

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

/** A snapshot of a life that the integrity check replays from (D72). */
export interface Checkpoint {
  /** How many of the life's stored actions came before this state. */
  actions: number;
  /** The rules fingerprint it was taken under ('unknown' for lives from before D72). */
  rules: string;
  state: GameState;
  createdAt: string;
}

export interface SaveStoreOptions {
  /** For tests: the save format version this build writes, and its upgrades. */
  saveSchemaVersion?: number;
  upgrades?: SaveUpgrade[];
}

/** Checks a whole stored state against today's schemas, filling in defaults. */
function parseState(raw: RawState): GameState {
  const map = <T>(v: unknown, parse: (x: unknown) => T): Record<string, T> =>
    Object.fromEntries(
      Object.entries((v ?? {}) as Record<string, unknown>).map(([k, x]) => [k, parse(x)]),
    );
  return {
    meta: SaveMetaSchema.parse(raw.meta),
    character: CharacterSchema.parse(raw.character),
    npcs: map(raw.npcs, (x) => NpcSchema.parse(x)),
    places: map(raw.places, (x) => PlaceSchema.parse(x)),
    items: map(raw.items, (x) => ItemSchema.parse(x)),
    traits: map(raw.traits, (x) => TraitSchema.parse(x)),
    threads: map(raw.threads, (x) => OpenThreadSchema.parse(x)),
    playerFacts: (raw.playerFacts ?? []) as string[],
    activityCounts: (raw.activityCounts ?? {}) as Record<string, number>,
  };
}

export class SaveStore {
  readonly db: Db;
  private readonly saveSchemaVersion: number;
  private readonly upgrades: SaveUpgrade[];

  constructor(path: string, opts: SaveStoreOptions = {}) {
    this.saveSchemaVersion = opts.saveSchemaVersion ?? SAVE_SCHEMA_VERSION;
    this.upgrades = opts.upgrades ?? SAVE_UPGRADES;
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

  /**
   * Creates a save, its first log entries and its first checkpoint, in one transaction.
   * `rules` is the rules fingerprint the life starts under.
   */
  createSave(state: GameState, events: Omit<EventLogEntry, 'seq'>[] = [], rules = 'unknown'): void {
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
      this.addCheckpoint(state.meta.saveId, 0, rules, state);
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

  /** The state this life started from. */
  initialState(saveId: string): GameState {
    const row = this.db.prepare('SELECT initial FROM saves WHERE save_id = ?').get(saveId) as
      { initial: string } | undefined;
    if (!row) throw new Error(`No save with id ${saveId}`);
    return this.readStoredState(JSON.parse(row.initial) as RawState);
  }

  /** A stored snapshot, upgraded to today's format in memory and checked. */
  private readStoredState(raw: RawState): GameState {
    return parseState(upgradeState(raw, this.saveSchemaVersion, this.upgrades));
  }

  deleteSave(saveId: string): void {
    this.db.prepare('DELETE FROM saves WHERE save_id = ?').run(saveId);
  }

  /**
   * The life as saved. A life saved in an older format is upgraded first and
   * written back, so the upgrade runs only once (D72).
   */
  loadState(saveId: string): GameState {
    let raw = this.rawState(saveId);
    if (Number(raw.meta.schemaVersion) !== this.saveSchemaVersion) {
      this.upgradeSave(saveId, raw);
      raw = this.rawState(saveId);
    }
    return parseState(raw);
  }

  /** The stored rows of a save put together as one state, unchecked. */
  private rawState(saveId: string): RawState {
    const row = this.db.prepare('SELECT meta, extra FROM saves WHERE save_id = ?').get(saveId) as
      { meta: string; extra: string } | undefined;
    if (!row) throw new Error(`No save with id ${saveId}`);
    const extra = JSON.parse(row.extra) as { activityCounts?: Record<string, number> };
    const rows = this.db
      .prepare('SELECT kind, id, data FROM records WHERE save_id = ? ORDER BY kind, id')
      .all(saveId) as { kind: RecordKind; id: string; data: string }[];
    const maps: Record<Exclude<RecordKind, 'character'>, Record<string, unknown>> = {
      npc: {},
      place: {},
      item: {},
      trait: {},
      thread: {},
    };
    let character: unknown;
    for (const r of rows) {
      const data: unknown = JSON.parse(r.data);
      if (r.kind === 'character') character = data;
      else maps[r.kind][r.id] = data;
    }
    if (character === undefined) throw new Error(`Save ${saveId} has no character record`);
    return {
      meta: JSON.parse(row.meta) as Record<string, unknown>,
      character,
      npcs: maps.npc,
      places: maps.place,
      items: maps.item,
      traits: maps.trait,
      threads: maps.thread,
      playerFacts: this.knownFacts(saveId, 'player'),
      activityCounts: extra.activityCounts ?? {},
    };
  }

  /**
   * Brings a save in an older format up to today's, in one transaction: the
   * current state, its starting state and every checkpoint.
   */
  private upgradeSave(saveId: string, raw: RawState): void {
    const target = this.saveSchemaVersion;
    const state = parseState(upgradeState(raw, target, this.upgrades));
    this.db.transaction(() => {
      this.db
        .prepare('UPDATE saves SET meta = ?, extra = ? WHERE save_id = ?')
        .run(
          JSON.stringify(SaveMetaSchema.parse(state.meta)),
          JSON.stringify({ activityCounts: state.activityCounts }),
          saveId,
        );
      this.writeRecords(state);
      const init = this.db.prepare('SELECT initial FROM saves WHERE save_id = ?').get(saveId) as {
        initial: string;
      };
      this.db
        .prepare('UPDATE saves SET initial = ? WHERE save_id = ?')
        .run(JSON.stringify(this.readStoredState(JSON.parse(init.initial) as RawState)), saveId);
      const cps = this.db
        .prepare('SELECT actions, state FROM checkpoints WHERE save_id = ?')
        .all(saveId) as { actions: number; state: string }[];
      const put = this.db.prepare(
        'UPDATE checkpoints SET state = ? WHERE save_id = ? AND actions = ?',
      );
      for (const cp of cps)
        put.run(
          JSON.stringify(this.readStoredState(JSON.parse(cp.state) as RawState)),
          saveId,
          cp.actions,
        );
    })();
  }

  // --- Checkpoints (D72) ------------------------------------------------------

  /** Stores a snapshot of a life after its first `actions` stored actions. */
  addCheckpoint(saveId: string, actions: number, rules: string, state: GameState): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO checkpoints (save_id, actions, rules, state, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(saveId, actions, rules, JSON.stringify(state), new Date().toISOString());
  }

  /** The latest checkpoint, or the latest one taken at or before `atMost` actions. */
  latestCheckpoint(saveId: string, atMost = Number.MAX_SAFE_INTEGER): Checkpoint {
    const row = this.db
      .prepare(
        'SELECT actions, rules, state, created_at FROM checkpoints WHERE save_id = ? AND actions <= ? ORDER BY actions DESC LIMIT 1',
      )
      .get(saveId, atMost) as
      { actions: number; rules: string; state: string; created_at: string } | undefined;
    if (!row) throw new Error(`Save ${saveId} has no checkpoint`);
    return {
      actions: row.actions,
      rules: row.rules,
      state: this.readStoredState(JSON.parse(row.state) as RawState),
      createdAt: row.created_at,
    };
  }

  /** The rules fingerprint of the latest checkpoint, without reading its state. */
  latestCheckpointRules(saveId: string): string | null {
    const row = this.db
      .prepare('SELECT rules FROM checkpoints WHERE save_id = ? ORDER BY actions DESC LIMIT 1')
      .get(saveId) as { rules: string } | undefined;
    return row?.rules ?? null;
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

  /** The life's stored actions in order, from the `from`-th on. */
  listActions(saveId: string, from = 0): ActionRequest[] {
    return (
      this.db
        .prepare('SELECT request FROM actions WHERE save_id = ? AND seq >= ? ORDER BY seq')
        .all(saveId, from) as { request: string }[]
    ).map((r) => JSON.parse(r.request) as ActionRequest);
  }

  actionCount(saveId: string): number {
    return (
      this.db.prepare('SELECT COUNT(*) AS n FROM actions WHERE save_id = ?').get(saveId) as {
        n: number;
      }
    ).n;
  }

  /**
   * Saves a resolved action atomically: new state, event log entries and the
   * action record. If the action id was already committed, nothing is written and
   * the stored outcome is returned instead. `rules` is the rules fingerprint it was played under.
   */
  commitAction(
    request: ActionRequest,
    state: GameState,
    outcome: ActionOutcome,
    events: Omit<EventLogEntry, 'seq'>[],
    rules: string | null = null,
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
          'INSERT INTO actions (action_id, save_id, seq, request, outcome, created_at, rules) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .run(
          request.id,
          saveId,
          seq,
          JSON.stringify(request),
          JSON.stringify(outcome),
          new Date().toISOString(),
          rules,
        );
      return { outcome, duplicate: false };
    })();
  }

  // --- Scene memories (D85) ---------------------------------------------------

  /** Saves what a finished scene left behind. A second write for the same action is ignored. */
  addMemory(saveId: string, memory: SceneMemoryInput): boolean {
    const m = SceneMemorySchema.parse(memory);
    const seq = (
      this.db
        .prepare('SELECT COALESCE(MAX(seq), -1) + 1 AS n FROM scene_memories WHERE save_id = ?')
        .get(saveId) as { n: number }
    ).n;
    const r = this.db
      .prepare(
        'INSERT OR IGNORE INTO scene_memories (save_id, action_id, seq, year, age, option_id, importance, source, memory) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        saveId,
        m.actionId,
        seq,
        m.year,
        m.age,
        m.optionId,
        m.importance,
        m.source,
        memoryJson(m),
      );
    return r.changes > 0;
  }

  /**
   * Saves a typed deed's moment (D87): the first deed writes it, each follow-up rewrites
   * the same row (keyed by the deed that opened the moment), keeping its place and year.
   */
  putMemory(saveId: string, memory: SceneMemoryInput): void {
    const m = SceneMemorySchema.parse(memory);
    if (!this.addMemory(saveId, m))
      this.db
        .prepare(
          'UPDATE scene_memories SET importance = ?, source = ?, memory = ? WHERE save_id = ? AND action_id = ?',
        )
        .run(m.importance, m.source, memoryJson(m), saveId, m.actionId);
  }

  /** The memory saved under an action, if any. */
  memory(saveId: string, actionId: string): SceneMemory | null {
    return this.memories(saveId).find((m) => m.actionId === actionId) ?? null;
  }

  hasMemory(saveId: string, actionId: string): boolean {
    return !!this.db
      .prepare('SELECT 1 FROM scene_memories WHERE save_id = ? AND action_id = ?')
      .get(saveId, actionId);
  }

  /** Every scene memory of a life, oldest first. */
  memories(saveId: string): SceneMemory[] {
    return (
      this.db
        .prepare('SELECT * FROM scene_memories WHERE save_id = ? ORDER BY seq')
        .all(saveId) as {
        action_id: string;
        year: number;
        age: number;
        option_id: string;
        importance: number;
        source: string;
        memory: string;
      }[]
    ).map((r) =>
      SceneMemorySchema.parse({
        ...(JSON.parse(r.memory) as object),
        actionId: r.action_id,
        year: r.year,
        age: r.age,
        optionId: r.option_id,
        importance: r.importance,
        source: r.source,
      }),
    );
  }

  // --- Open story threads (D91) -------------------------------------------------

  /**
   * Saves a new thread under the next short id ("t1", "t2"...). A second thread for the
   * same opening action is ignored; returns the saved thread, or null when ignored.
   */
  addThread(saveId: string, thread: Omit<StoryThread, 'id'>): StoryThread | null {
    const seq = (
      this.db
        .prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM story_threads WHERE save_id = ?')
        .get(saveId) as { n: number }
    ).n;
    const t = StoryThreadSchema.parse({ ...thread, id: `t${seq}` });
    const r = this.db
      .prepare(
        'INSERT OR IGNORE INTO story_threads (save_id, id, seq, opened_by, status, thread) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(saveId, t.id, seq, t.openedBy, t.status, JSON.stringify(t));
    return r.changes > 0 ? t : null;
  }

  /** Rewrites a thread (an ending, a touch, fading, or a deed moment's new wording). */
  putThread(saveId: string, thread: StoryThread): void {
    const t = StoryThreadSchema.parse(thread);
    this.db
      .prepare('UPDATE story_threads SET status = ?, thread = ? WHERE save_id = ? AND id = ?')
      .run(t.status, JSON.stringify(t), saveId, t.id);
  }

  /** Every thread of a life, oldest first. */
  threads(saveId: string): StoryThread[] {
    return (
      this.db
        .prepare('SELECT thread FROM story_threads WHERE save_id = ? ORDER BY seq')
        .all(saveId) as { thread: string }[]
    ).map((r) => StoryThreadSchema.parse(JSON.parse(r.thread)));
  }

  /** Debug panel (F9): forgets every thread of a life. */
  clearThreads(saveId: string): void {
    this.db.prepare('DELETE FROM story_threads WHERE save_id = ?').run(saveId);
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

/** The JSON part of a memory row: its text, knowledge layer and kind. */
function memoryJson(m: SceneMemory): string {
  return JSON.stringify({
    summary: m.summary,
    facts: m.facts,
    people: m.people,
    known: m.known,
    kind: m.kind,
    through: m.through,
  });
}
