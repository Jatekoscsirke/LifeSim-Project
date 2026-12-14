/**
 * The game service: the one entry point the desktop app calls. It wires the
 * deterministic engine, the save store and the AI adapter together, and
 * enforces the action order: validate, resolve, save atomically, then narrate.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { canonicalJson, createInitialState, resolveAction } from '@hollow/engine';
import {
  ActionRequestSchema,
  type ActionOutcome,
  type GameState,
  type SaveMeta,
} from '@hollow/shared';
import type { AiAdapter, AiResult } from '../ai/adapter';
import { buildFixedPrefix } from '../ai/prefix';
import type { SaveStore } from '../db/store';
import type { LoreBible } from '../lore/importer';

export interface GameServiceOptions {
  allowDebugActions: boolean;
  defaultCostLimitUsd: number;
}

export interface ActionResponse {
  outcome: ActionOutcome;
  /** True when this action id had already been applied; nothing changed. */
  duplicate: boolean;
  state: GameState;
}

/** M1 diagnostic AI call: proves the adapter, schema validation and cost log end to end. */
export const OmenSchema = z.object({
  omen: z.string().min(1).max(200),
  mood: z.enum(['grim', 'uneasy', 'quiet', 'hopeful']),
});
export type Omen = z.infer<typeof OmenSchema>;

export class GameService {
  constructor(
    private readonly store: SaveStore,
    private readonly lore: LoreBible,
    private readonly ai: AiAdapter,
    private readonly opts: GameServiceOptions,
  ) {}

  createLife(input: {
    name: string;
    characterName: string;
    seed?: string;
    startYear?: number;
  }): GameState {
    const state = createInitialState(
      {
        saveId: randomUUID(),
        name: input.name,
        seed: input.seed ?? randomUUID(),
        loreVersion: this.lore.manifest.version,
        startYear: input.startYear ?? 1000,
        costLimitUsd: this.opts.defaultCostLimitUsd,
        createdAt: new Date().toISOString(),
        characterName: input.characterName,
      },
      this.lore.rules,
    );
    this.store.createSave(state);
    this.store.appendEvent(state.meta.saveId, {
      year: state.meta.currentYear,
      age: 0,
      actionId: null,
      kind: 'system',
      summary: `${state.character.name} is born.`,
      importance: 5,
      data: {},
    });
    return state;
  }

  listSaves(): SaveMeta[] {
    return this.store.listSaves();
  }

  load(saveId: string): GameState {
    return this.store.loadState(saveId);
  }

  /** Validates, resolves and saves one action. A repeated action id returns the first outcome. */
  perform(saveId: string, rawAction: unknown): ActionResponse {
    const action = ActionRequestSchema.parse(rawAction);
    const existing = this.store.getAction(action.id);
    if (existing) {
      if (existing.saveId !== saveId)
        throw new Error(`Action ${action.id} belongs to another save`);
      return { outcome: existing.outcome, duplicate: true, state: this.store.loadState(saveId) };
    }
    const before = this.store.loadState(saveId);
    const { state, outcome } = resolveAction(before, action, this.lore.rules, {
      allowDebug: this.opts.allowDebugActions,
    });
    if (outcome.result === 'rejected') {
      // Rejected actions change nothing and are not stored, so the player can try again.
      return { outcome, duplicate: false, state: before };
    }
    const committed = this.store.commitAction(action, state, outcome, [
      {
        // A new year is logged under the year it starts; other actions under the current year.
        year: action.kind === 'age_up' ? state.meta.currentYear : before.meta.currentYear,
        age: action.kind === 'age_up' ? state.character.age : before.character.age,
        actionId: action.id,
        kind: action.kind === 'age_up' ? 'year' : 'action',
        summary: outcome.plainSummary,
        importance: state.character.alive ? 2 : 10,
        data: { kind: action.kind, result: outcome.result },
      },
    ]);
    return {
      outcome: committed.outcome,
      duplicate: committed.duplicate,
      state: this.store.loadState(saveId),
    };
  }

  /**
   * Rebuilds a save from its starting state and its stored actions, and checks
   * that the result matches what is saved. Proves determinism on real saves.
   */
  verifyReplay(saveId: string): { ok: boolean; actions: number } {
    let state = this.store.initialState(saveId);
    const actions = this.store.listActions(saveId);
    for (const a of actions) {
      state = resolveAction(state, a, this.lore.rules, { allowDebug: true }).state;
    }
    const saved = this.store.loadState(saveId);
    return { ok: canonicalJson(state) === canonicalJson(saved), actions: actions.length };
  }

  /** One small AI call through the full adapter path, logged against the save. */
  async omen(saveId: string, actionId: string = randomUUID()): Promise<AiResult<Omen>> {
    const state = this.store.loadState(saveId);
    return this.ai.run(
      'diagnostic',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: `Write one short omen for ${state.character.name}, age ${state.character.age}, in the year ${state.meta.currentYear}.`,
        schemaName: 'omen',
        schema: OmenSchema,
      },
      { saveId, actionId, costLimitUsd: state.meta.costLimitUsd },
    );
  }

  cost(saveId: string) {
    return this.store.costForSave(saveId);
  }

  eventLog(saveId: string) {
    return this.store.eventLog(saveId);
  }
}
