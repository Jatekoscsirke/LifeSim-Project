/**
 * The game service: the one entry point the desktop app calls. It wires the
 * deterministic engine, the save store and the AI adapter together, and
 * enforces the action order: validate, resolve, save atomically, then narrate.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  birthBackground,
  birthBloodline,
  canonicalJson,
  createInitialState,
  generateWorld,
  listOptions,
  nameHere,
  pathRank,
  pathWeights,
  renownHere,
  resolveAction,
  scoreOptions,
  resolveStats,
  type StatChoice,
  type YearOption,
} from '@hollow/engine';
import {
  ActionRequestSchema,
  Rng,
  type ActionOutcome,
  type YearOptionDef,
  type GameState,
  type SaveMeta,
} from '@hollow/shared';
import type { AiAdapter, AiResult } from '../ai/adapter';
import { buildFixedPrefix } from '../ai/prefix';
import type { SaveStore } from '../db/store';
import type { LoreBible } from '../lore/importer';
import {
  buildPickPrompt,
  PICK_STORY_SCHEMA_NAME,
  PickStorySchema,
  buildYearPrompt,
  plainYearSummary,
  YEAR_STORY_SCHEMA_NAME,
  YearStorySchema,
  type YearStory,
} from './year';

export interface NewLifeRequest {
  name: string;
  characterName: string;
  /** The starting realm (D19). Defaults to the first realm. */
  realmId?: string;
  /** Hand-entered attributes or a roll (D24). Defaults to a roll. */
  stats?: StatChoice;
  seed?: string;
  startYear?: number;
}

export interface YearStoryView {
  year: number;
  age: number;
  story: string;
  mood: YearStory['mood'] | null;
  /** provider, recorded, stored (already in the log) or plain (AI unavailable). */
  source: 'provider' | 'recorded' | 'stored' | 'plain';
  note: string | null;
}

export interface YearCardOptionView {
  id: string;
  name: string;
  description: string;
  paths: string[];
  gains: string;
  risk: string | null;
  risky: boolean;
  wildcard: boolean;
  /** Extra gain from the main path's rank, in percent. */
  bonusPct: number;
  reasons: string[];
}

export interface PickStoryView {
  actionId: string;
  story: string;
  source: 'provider' | 'recorded' | 'stored' | 'plain';
  note: string | null;
}

export interface YearCardView {
  year: number;
  age: number;
  hasCard: boolean;
  pickedId: string | null;
  options: YearCardOptionView[];
  profile: {
    paths: { id: string; name: string; rank: number; weight: number }[];
    socialRank: string;
    memberships: { name: string; rank: string }[];
    realmName: string | null;
    renown: number;
    name: 'honored' | 'infamous' | null;
  };
}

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

  createLife(input: NewLifeRequest): GameState {
    const rules = this.lore.rules;
    const realmId = input.realmId ?? this.lore.realms[0]!.id;
    if (!this.lore.realms.some((r) => r.id === realmId))
      throw new Error(`Unknown realm "${realmId}"`);
    const seed = input.seed ?? randomUUID();
    const stats = resolveStats(input.stats ?? { mode: 'roll' }, seed, rules);
    const world = generateWorld(seed, this.lore.realms, this.lore.settlements, realmId);
    const blood = birthBloodline(seed, this.lore.bloodlines);
    const backgroundId = birthBackground(seed, this.lore.backgrounds);
    const state = createInitialState(
      {
        saveId: randomUUID(),
        name: input.name,
        seed,
        loreVersion: this.lore.manifest.version,
        startYear: input.startYear ?? 1000,
        costLimitUsd: this.opts.defaultCostLimitUsd,
        createdAt: new Date().toISOString(),
        characterName: input.characterName,
        stats,
        realmId,
        world,
        bloodlineId: blood.bloodlineId,
        backgroundId,
        start: {
          socialRank: this.lore.yearContent.file.startingSocialRank,
          ...this.lore.yearContent.file.backgroundStarts[backgroundId],
        },
      },
      rules,
    );
    this.store.createSave(state);
    const home = state.places[world.homeId]!;
    const realm = this.lore.realms.find((r) => r.id === realmId)!;
    const bloodName = (id: string) =>
      this.lore.bloodlines.bloodlines.find((b) => b.id === id)!.name;
    const inherited =
      blood.source === 'awakening'
        ? `an awakened ${bloodName(blood.bloodlineId)} bloodline`
        : `the ${bloodName(blood.bloodlineId)} bloodline of their ${blood.source}`;
    this.store.appendEvent(state.meta.saveId, {
      year: state.meta.currentYear,
      age: 0,
      actionId: null,
      kind: 'system',
      summary: `${state.character.name} is born in ${home.name}, ${realm.name}, with ${inherited}.`,
      importance: 5,
      data: { realmId, homeId: world.homeId, backgroundId, ...blood },
    });
    return state;
  }

  /** The choices for this year, with the reason any of them is unavailable. */
  options(saveId: string): YearOption[] {
    return listOptions(this.store.loadState(saveId), this.lore.rules);
  }

  /**
   * The story for the current year. Narrated once by the AI and stored in the
   * event log; later calls return the stored text. Never fails: without the AI
   * it returns the plain summary.
   */
  async yearStory(saveId: string): Promise<YearStoryView> {
    const state = this.store.loadState(saveId);
    const { currentYear: year } = state.meta;
    const age = state.character.age;
    const log = this.store.eventLog(saveId);
    const stored = log.find((e) => e.kind === 'scene' && e.year === year && e.data.job === 'year');
    if (stored) {
      return {
        year,
        age,
        story: stored.summary,
        mood: (stored.data.mood as YearStory['mood']) ?? null,
        source: 'stored',
        note: null,
      };
    }
    const plain = plainYearSummary(state, log, this.lore.realms);
    // Reuse a recorded response on retry: key the call to the action that started this year.
    const ageUp = [...this.store.listActions(saveId)].reverse().find((a) => a.kind === 'age_up');
    const r = await this.ai.run(
      'year',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildYearPrompt(state, plain, this.lore.realms),
        schemaName: YEAR_STORY_SCHEMA_NAME,
        schema: YearStorySchema,
      },
      { saveId, actionId: ageUp?.id ?? null, costLimitUsd: state.meta.costLimitUsd },
    );
    if (!r.ok) return { year, age, story: plain, mood: null, source: 'plain', note: r.detail };
    this.store.appendEvent(saveId, {
      year,
      age,
      actionId: null,
      kind: 'scene',
      summary: r.value.story.slice(0, 600),
      importance: 3,
      data: { job: 'year', mood: r.value.mood },
    });
    return { year, age, story: r.value.story, mood: r.value.mood, source: r.source, note: null };
  }

  /**
   * Narration of this year's pick (year card). Narrated once and stored as a
   * scene linked to the pick; never fails, falling back to the plain facts.
   */
  async pickStory(saveId: string): Promise<PickStoryView | null> {
    const state = this.store.loadState(saveId);
    const year = state.meta.currentYear;
    const pickedId =
      state.character.yearCard?.year === year ? state.character.yearCard.pickedId : null;
    if (!pickedId) return null;
    const pickAction = [...this.store.listActions(saveId)]
      .reverse()
      .find((a) => a.kind === 'year_pick');
    if (!pickAction) return null;
    const log = this.store.eventLog(saveId);
    const stored = log.find((e) => e.kind === 'scene' && e.data.pickActionId === pickAction.id);
    if (stored)
      return { actionId: pickAction.id, story: stored.summary, source: 'stored', note: null };
    const factsEntry = log.find((e) => e.actionId === pickAction.id && e.kind === 'action');
    const facts = factsEntry?.summary ?? '';
    const o = this.lore.yearContent.options.find((x) => x.id === pickedId);
    const pathName = (id: string) =>
      this.lore.yearContent.file.paths.find((p) => p.id === id)?.name ?? id;
    const r = await this.ai.run(
      'followup',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildPickPrompt(
          state,
          {
            name: o?.name ?? pickedId,
            description: o?.description ?? '',
            paths: (o?.paths ?? []).map(pathName),
          },
          facts,
          this.lore.realms,
        ),
        schemaName: PICK_STORY_SCHEMA_NAME,
        schema: PickStorySchema,
      },
      { saveId, actionId: pickAction.id, costLimitUsd: state.meta.costLimitUsd },
    );
    if (!r.ok) return { actionId: pickAction.id, story: facts, source: 'plain', note: r.detail };
    this.store.appendEvent(saveId, {
      year,
      age: state.character.age,
      actionId: null,
      kind: 'scene',
      summary: r.value.story.slice(0, 600),
      importance: 3,
      data: { job: 'pick', pickActionId: pickAction.id },
    });
    return { actionId: pickAction.id, story: r.value.story, source: r.source, note: null };
  }

  /** This year's card and the character's paths and standing, ready to show. */
  yearCard(saveId: string): YearCardView {
    const state = this.store.loadState(saveId);
    const content = this.lore.yearContent;
    const c = state.character;
    const file = content.file;
    const pathName = (id: string) => file.paths.find((p) => p.id === id)?.name ?? id;
    // Reasons don't depend on the random part, so any fixed stream will do.
    const { scored } = scoreOptions(state, content, new Rng(`view:${state.meta.seed}`));
    const card = c.yearCard && c.yearCard.year === state.meta.currentYear ? c.yearCard : null;
    const describe = (o: YearOptionDef) => {
      const g = o.gains;
      const bits = [
        ...g.stats.map((x) => this.lore.rules.stats.find((s) => s.key === x)?.name ?? x),
      ];
      if (g.gold) bits.push(g.gold[1] < 0 ? 'costs gold' : 'gold');
      const memberName = (id: string) => file.memberships.find((m) => m.id === id)?.name ?? id;
      if (g.joins && c.memberships[g.joins] === undefined)
        bits.push(`join the ${memberName(g.joins)}`);
      if (g.socialStep) bits.push('social rank');
      if (g.renown) bits.push('renown');
      return bits.join(', ');
    };
    const options: YearCardOptionView[] = (card?.optionIds ?? []).flatMap((id) => {
      const o = content.options.find((x) => x.id === id);
      if (!o) return [];
      const rank = pathRank(state, o.paths[0]!);
      return [
        {
          id: o.id,
          name: o.name,
          description: o.description,
          paths: o.paths.map(pathName),
          gains: describe(o),
          risk: o.risk?.label ?? o.riskText ?? null,
          risky: Boolean(o.risk),
          wildcard: card?.wildcardId === o.id,
          bonusPct: Math.round(rank * file.tuning.bonus.gainPerRank * 100),
          reasons: scored.find((x) => x.option.id === o.id)?.reasons ?? [],
        },
      ];
    });
    const weights = pathWeights(state, content);
    const realm = state.character.locationId
      ? (state.places[state.character.locationId]?.regionId ?? c.realmId)
      : c.realmId;
    return {
      year: state.meta.currentYear,
      age: c.age,
      hasCard: Boolean(card),
      pickedId: card?.pickedId ?? null,
      options,
      profile: {
        paths: file.paths
          .map((p) => ({
            id: p.id,
            name: p.name,
            rank: Math.floor(c.paths[p.id]?.rank ?? 0),
            weight: weights[p.id] ?? 0,
          }))
          .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name)),
        socialRank: file.socialRanks.find((r) => r.id === c.socialRank)?.name ?? c.socialRank,
        memberships: Object.entries(c.memberships).map(([id, r]) => {
          const m = file.memberships.find((x) => x.id === id);
          return { name: m?.name ?? id, rank: m?.ranks[r - 1] ?? `rank ${r}` };
        }),
        realmName: this.lore.realms.find((r) => r.id === realm)?.name ?? null,
        renown: renownHere(state),
        name: nameHere(state, content),
      },
    };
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
      content: this.lore.yearContent,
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
      state = resolveAction(state, a, this.lore.rules, {
        allowDebug: true,
        content: this.lore.yearContent,
      }).state;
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
