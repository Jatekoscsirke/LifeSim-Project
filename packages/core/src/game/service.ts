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
  resolveAction,
  resolveStats,
  sceneSetup,
  checkSeeds,
  rollSeeds,
  scoreImportance,
  type StatChoice,
  type YearOption,
} from '@hollow/engine';
import {
  ActionRequestSchema,
  PlayerActionRequestSchema,
  type ActionOutcome,
  type CustomDoneView,
  type CustomPreviewView,
  type GameState,
  type DebugInfoView,
  type DeathView,
  type ReplayCheck,
  type SaveMeta,
  type EventLogEntry,
  type SceneOddsView,
  type SceneView,
  type YearCardView,
  type JournalView,
  type YearStoryView,
  type UntoldView,
} from '@hollow/shared';
import type { AiAdapter, AiResult } from '../ai/adapter';
import { buildFixedPrefix } from '../ai/prefix';
import { once } from './once';
import { SceneFlow } from './scene-flow';
import { CustomFlow } from './custom-flow';
import { untoldMoment, type Untold } from './untold';
import { buildYearCardView } from './year-card-view';
import { buildJournalView } from './journal-view';
import { buildDebugInfo } from './debug-view';
import {
  buildDeathFacts,
  buildEpitaphPrompt,
  EPITAPH_SCHEMA_NAME,
  EpitaphSchema,
  plainEpitaph,
} from './epitaph';
import type { SaveStore } from '../db/store';
import { rulesFingerprint } from '../db/fingerprint';
import type { LoreBible } from '../lore/importer';
import {
  buildSeedPrompt,
  fitSeedPick,
  guessSeeds,
  plainOmen,
  aimedLegend,
  reachableLegends,
  answersText,
  buildSeedQuestionPrompt,
  plainSeedQuestion,
  SEED_QUESTION_SCHEMA_NAME,
  SeedQuestionSchema,
  type SeedAnswer,
  type SeedQuestion,
  SEED_PICK_SCHEMA_NAME,
  SeedPickSchema,
  type SeedOmen,
} from './seeds';
import { seedLine } from './scene';
import { cleanWordCaps, DEFAULT_WORD_CAPS, type WordCaps } from './length';
import {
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
  /** Seed traits (D73): chosen ids, or a roll. Defaults to a roll. */
  seeds?: { mode: 'pick'; ids: string[]; omen?: string | null } | { mode: 'roll' };
}

export interface GameServiceOptions {
  allowDebugActions: boolean;
  defaultCostLimitUsd: number;
  /**
   * Most words the AI may write for one moment in the dialogue box (D83), normal
   * and big, read at each call so a change in the debug panel applies at once.
   * Missing = the default caps.
   */
  wordCaps?: () => WordCaps;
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
  /** Narration calls already running, so two at once (React's dev double-run) share one AI call. */
  private readonly running = new Map<string, Promise<unknown>>();

  constructor(
    private readonly store: SaveStore,
    private readonly lore: LoreBible,
    private readonly ai: AiAdapter,
    private readonly opts: GameServiceOptions,
  ) {
    this.rules = rulesFingerprint(lore);
    this.scenes = new SceneFlow({
      store,
      lore,
      ai,
      perform: (saveId, action, extra) => this.perform(saveId, action, extra),
      wordCaps: () => this.wordCaps(),
    });
    this.custom = new CustomFlow({
      store,
      lore,
      ai,
      perform: (saveId, action, extra) => this.perform(saveId, action, extra),
      wordCaps: () => this.wordCaps(),
    });
  }

  /** The dialogue-box word caps for AI text (D83). */
  private wordCaps(): WordCaps {
    return cleanWordCaps(this.opts.wordCaps?.() ?? DEFAULT_WORD_CAPS);
  }

  /** Typed actions outside a scene (D75): custom-flow.ts. */
  private readonly custom: CustomFlow;

  /** Year scenes: opening, replies, odds and walking away (scene-flow.ts). */
  private readonly scenes: SceneFlow;

  /** The fingerprint of this build's rules, stored on every action (D72). */
  readonly rules: string;

  /**
   * Takes a checkpoint when a life was last played under other rules, so its
   * later actions can be checked under today's (D72). Returns true if it took one.
   */
  ensureCheckpoint(saveId: string): boolean {
    if (this.store.latestCheckpointRules(saveId) === this.rules) return false;
    this.store.addCheckpoint(
      saveId,
      this.store.actionCount(saveId),
      this.rules,
      this.store.loadState(saveId),
    );
    return true;
  }

  createLife(input: NewLifeRequest): GameState {
    const rules = this.lore.rules;
    const realmId = input.realmId ?? this.lore.realms[0]!.id;
    if (!this.lore.realms.some((r) => r.id === realmId))
      throw new Error(`Unknown realm "${realmId}"`);
    const seed = input.seed ?? randomUUID();
    const stats = resolveStats(input.stats ?? { mode: 'roll' }, seed, rules);
    const content = this.lore.yearContent;
    const seedChoice = input.seeds ?? { mode: 'roll' };
    const seeds = seedChoice.mode === 'roll' ? rollSeeds(seed, content) : seedChoice.ids;
    const seedProblems = checkSeeds(seeds, content);
    if (seedProblems.length) throw new Error(seedProblems.join(' '));
    const omen = seedChoice.mode === 'pick' ? seedChoice.omen?.trim() || null : null;
    const world = generateWorld(seed, this.lore.realms, this.lore.settlements, realmId);
    const blood = birthBloodline(seed, this.lore.bloodlines);
    const backgroundId = birthBackground(seed, this.lore.backgrounds);
    const state = createInitialState(
      {
        saveId: randomUUID(),
        name: input.name,
        seed,
        loreVersion: this.lore.manifest.version,
        startYear: input.startYear ?? rules.startYear,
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
        seeds,
        omen: omen?.slice(0, 400) ?? null,
      },
      rules,
    );
    const home = state.places[world.homeId]!;
    const realm = this.lore.realms.find((r) => r.id === realmId)!;
    const bloodName = (id: string) =>
      this.lore.bloodlines.bloodlines.find((b) => b.id === id)!.name;
    const inherited =
      blood.source === 'awakening'
        ? `an awakened ${bloodName(blood.bloodlineId)} bloodline`
        : `the ${bloodName(blood.bloodlineId)} bloodline of their ${blood.source}`;
    // The save and its birth line are written together, so a crash leaves neither half.
    this.store.createSave(
      state,
      [
        {
          year: state.meta.currentYear,
          age: 0,
          actionId: null,
          kind: 'system',
          summary: `${state.character.name} is born in ${home.name}, ${realm.name}, with ${inherited}.`,
          importance: 5,
          data: { realmId, homeId: world.homeId, backgroundId, ...blood, seeds, omen },
        },
      ],
      this.rules,
    );
    return state;
  }

  /**
   * "Describe it" (D73): the AI picks seeds for the life the player described and
   * speaks an omen. The engine checks the pick; without the AI a keyword pick and
   * a plain omen are used. Nothing is saved: the player accepts, asks again or changes it.
   */
  async describeSeeds(wish: string): Promise<SeedOmen> {
    return this.readSeeds(wish, 600);
  }

  /** "Answer questions" (D73): the seer's next question, tailored to the answers so far. */
  async seedQuestion(answers: SeedAnswer[]): Promise<SeedQuestion> {
    const file = this.lore.yearContent.seeds;
    const n = answers.length + 1;
    const total = file.tuning.questions;
    const r = await this.ai.run(
      'character_creation',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildSeedQuestionPrompt(file, answers),
        schemaName: SEED_QUESTION_SCHEMA_NAME,
        schema: SeedQuestionSchema,
      },
      { saveId: null, actionId: null, costLimitUsd: this.opts.defaultCostLimitUsd },
    );
    return r.ok
      ? { question: r.value.question, n, total, source: 'ai' }
      : { question: plainSeedQuestion(n), n, total, source: 'plain' };
  }

  /** "Answer questions" (D73): after the last answer, the omen and the pick. */
  async answerSeeds(answers: SeedAnswer[]): Promise<SeedOmen> {
    return this.readSeeds(answersText(answers), 4000);
  }

  private async readSeeds(wish: string, maxLength: number): Promise<SeedOmen> {
    const file = this.lore.yearContent.seeds;
    const r = await this.ai.run(
      'character_creation',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildSeedPrompt(file, wish, maxLength),
        schemaName: SEED_PICK_SCHEMA_NAME,
        schema: SeedPickSchema,
      },
      { saveId: null, actionId: null, costLimitUsd: this.opts.defaultCostLimitUsd },
    );
    const ids = r.ok ? fitSeedPick(r.value, this.lore.yearContent) : null;
    if (r.ok && ids)
      return {
        seeds: ids,
        omen: r.value.omen,
        source: 'ai',
        aim: aimedLegend(r.value.aim, ids, file),
        reachable: reachableLegends(ids, file),
      };
    const seeds = guessSeeds(wish, file);
    const reachable = reachableLegends(seeds, file);
    return {
      seeds,
      omen: plainOmen(seeds, file),
      source: 'plain',
      aim: reachable[0] ?? null,
      reachable,
    };
  }

  /** The choices for this year, with the reason any of them is unavailable. */
  options(saveId: string): YearOption[] {
    return listOptions(this.store.loadState(saveId), this.lore.rules, this.lore.yearContent);
  }

  /**
   * The story for the current year. Narrated once by the AI and stored in the
   * event log; later calls return the stored text. Never fails: without the AI
   * it returns the plain summary.
   */
  yearStory(saveId: string): Promise<YearStoryView> {
    return once(this.running, `year:${saveId}`, () => this.tellYear(saveId));
  }

  private async tellYear(saveId: string): Promise<YearStoryView> {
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
    // Only the birth gets an opening. Later years start straight with the year card:
    // the screen already shows what happened last year (playtest, Dave, D41).
    if (age > 0) return { year, age, story: '', mood: null, source: 'none', note: null };
    const plain = plainYearSummary(state, log, this.lore.realms);
    // Reuse a recorded response on retry: key the call to the action that started this year.
    const ageUp = [...this.store.listActions(saveId)].reverse().find((a) => a.kind === 'age_up');
    const r = await this.ai.run(
      'year',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildYearPrompt(
          state,
          plain,
          this.lore.realms,
          seedLine(state, this.lore),
          this.wordCaps().normal,
        ),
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

  // --- Death screen and epitaph (D70) ----------------------------------------

  /**
   * The death screen for a finished life. The epitaph is written once (by the
   * AI, or from the fallback template) and stored; later calls return it.
   */
  deathView(saveId: string): Promise<DeathView> {
    return once(this.running, `epitaph:${saveId}`, () => this.tellDeath(saveId));
  }

  private async tellDeath(saveId: string): Promise<DeathView> {
    const state = this.store.loadState(saveId);
    if (!state.character.death) throw new Error('This life has not ended.');
    const log = this.store.eventLog(saveId);
    const facts = buildDeathFacts(state, log, this.lore);
    const stored = log.find((e) => e.data.job === 'epitaph');
    if (stored) return { ...facts, chronicle: String(stored.data.text), source: 'stored' };
    const plain = plainEpitaph(facts, this.lore);
    // Keyed to the action that ended the life, so a retry reuses a recorded answer.
    const last = this.store.listActions(saveId).at(-1);
    const r = await this.ai.run(
      'epitaph',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildEpitaphPrompt(facts, plain, this.lore),
        schemaName: EPITAPH_SCHEMA_NAME,
        schema: EpitaphSchema,
      },
      { saveId, actionId: last?.id ?? null, costLimitUsd: state.meta.costLimitUsd },
    );
    const chronicle = r.ok ? r.value.epitaph : plain;
    // Only a real epitaph is kept: a failed call tries again next time.
    if (r.ok)
      this.store.appendEvent(saveId, {
        year: state.character.death.year,
        age: state.character.death.age,
        actionId: null,
        kind: 'scene',
        summary: chronicle.slice(0, 600),
        importance: 10,
        data: { job: 'epitaph', text: chronicle, epithet: facts.epithet },
      });
    return { ...facts, chronicle, source: r.ok ? 'ai' : 'plain' };
  }

  // --- Year scenes (D34): see scene-flow.ts ----------------------------------

  /** This year's scene, open or finished, ready to show. Null when there is none. */
  scene(saveId: string): SceneView | null {
    return this.scenes.scene(saveId);
  }

  /** Narrates the opening of this year's scene, once. Call after the pick. */
  sceneOpen(saveId: string): Promise<SceneView | null> {
    return this.scenes.sceneOpen(saveId);
  }

  /** The odds card for a reply, before anything is rolled or spent (D44). */
  sceneOdds(saveId: string, actionId: string, text: string): Promise<SceneOddsView | null> {
    return this.scenes.sceneOdds(saveId, actionId, text);
  }

  /** Offline odds for the suggested replies, shown on hover. Free: no AI call. */
  suggestionOdds(saveId: string, texts: string[]): SceneOddsView[] {
    return this.scenes.suggestionOdds(saveId, texts);
  }

  /**
   * One reply in the scene: the AI reads the intent, the engine rolls, the AI narrates.
   * `tell` false rolls only; call again with true for the story (D99).
   */
  sceneReply(
    saveId: string,
    actionId: string,
    text: string,
    tell = true,
  ): Promise<SceneView | null> {
    return this.scenes.sceneReply(saveId, actionId, text, tell);
  }

  /** Walk away from the scene: it ends with what was done so far. */
  sceneLeave(saveId: string, actionId: string): Promise<SceneView | null> {
    return this.scenes.sceneLeave(saveId, actionId);
  }

  // --- Custom free-text actions (D75): see custom-flow.ts --------------------

  /** What typed words would do, read but not done: nothing is spent. */
  customPreview(saveId: string, actionId: string, text: string): Promise<CustomPreviewView> {
    return this.custom.preview(saveId, actionId, text);
  }

  /** Does what the typed words were read as, by the same rules as the buttons, and narrates it. */
  customAction(
    saveId: string,
    actionId: string,
    text: string,
    tell = true,
  ): Promise<CustomDoneView> {
    return this.custom.act(saveId, actionId, text, tell);
  }

  // --- A story that never arrived (D101): see untold.ts ----------------------

  private findUntold(saveId: string): Untold | null {
    return untoldMoment(this.store.eventLog(saveId), (actionId) => {
      const a = this.store.listActions(saveId).find((x) => x.id === actionId);
      return (
        (a?.kind === 'year_pick' || a?.kind === 'debug_force_option') &&
        Boolean(sceneSetup(this.lore.yearContent, a.optionId))
      );
    });
  }

  /** The latest moment, when its story never arrived; null when nothing is missing. */
  untold(saveId: string): UntoldView | null {
    const u = this.findUntold(saveId);
    return u ? { facts: u.facts } : null;
  }

  /**
   * Asks for the missing story again. The action keeps its id, so nothing is rolled or
   * spent twice. Returns why when it fails again, and null once it is told.
   */
  async retell(saveId: string): Promise<string | null> {
    const u = this.findUntold(saveId);
    if (!u) return null;
    const view = await (u.from === 'opening'
      ? this.sceneOpen(saveId)
      : u.from === 'leave'
        ? this.sceneLeave(saveId, u.actionId)
        : u.from === 'reply'
          ? this.sceneReply(saveId, u.actionId, u.words)
          : this.customAction(saveId, u.actionId, u.words));
    return this.findUntold(saveId) ? (view?.note ?? 'The story is still missing.') : null;
  }

  /** This year's card and the character's paths and standing, ready to show. */
  yearCard(saveId: string): YearCardView {
    return buildYearCardView(this.store.loadState(saveId), this.lore);
  }

  /** The Journal (D91): open story threads and how the closed ones ended. */
  journal(saveId: string): JournalView {
    const state = this.store.loadState(saveId);
    return buildJournalView(
      this.store.threads(saveId),
      this.store.memories(saveId),
      state,
      this.lore,
    );
  }

  /** Whether this build accepts debug actions (playtest builds, D63). */
  get debugAllowed(): boolean {
    return this.opts.allowDebugActions;
  }

  /** Debug panel (F9): forgets every story thread of a life (D91). Refused when debug is off. */
  debugClearThreads(saveId: string): void {
    if (!this.opts.allowDebugActions) throw new Error('Debug is disabled in this build.');
    this.store.clearThreads(saveId);
  }

  /** The debug panel's values and lists (D63). Refused when debug is off. */
  debugInfo(saveId: string): DebugInfoView {
    if (!this.opts.allowDebugActions) throw new Error('Debug is disabled in this build.');
    return buildDebugInfo(
      this.store.loadState(saveId),
      this.lore,
      this.store.eventLog(saveId),
      this.store.memories(saveId),
      this.store.threads(saveId),
    );
  }

  listSaves(): SaveMeta[] {
    return this.store.listSaves();
  }

  /** Opens a life: upgrades its format if needed, and checkpoints it if the rules changed. */
  load(saveId: string): GameState {
    this.ensureCheckpoint(saveId);
    return this.store.loadState(saveId);
  }

  /**
   * An action sent by the game window. Scene replies and walking away are refused
   * here: they must go through sceneReply/sceneLeave, which build the intent themselves.
   */
  performPlayerAction(saveId: string, rawAction: unknown): ActionResponse {
    return this.perform(saveId, PlayerActionRequestSchema.parse(rawAction));
  }

  /**
   * Validates, resolves and saves one action. A repeated action id returns the first outcome.
   * `extraEvents` adds log entries that are saved in the same transaction as the action,
   * so a crash can never keep the action and lose them (or the other way round).
   */
  perform(
    saveId: string,
    rawAction: unknown,
    extraEvents?: (outcome: ActionOutcome) => Omit<EventLogEntry, 'seq'>[],
  ): ActionResponse {
    const action = ActionRequestSchema.parse(rawAction);
    const existing = this.store.getAction(action.id);
    if (existing) {
      if (existing.saveId !== saveId)
        throw new Error(`Action ${action.id} belongs to another save`);
      return { outcome: existing.outcome, duplicate: true, state: this.store.loadState(saveId) };
    }
    this.ensureCheckpoint(saveId);
    const before = this.store.loadState(saveId);
    const { state, outcome } = resolveAction(before, action, this.lore.rules, {
      allowDebug: this.opts.allowDebugActions,
      content: this.lore.yearContent,
    });
    if (outcome.result === 'rejected') {
      // Rejected actions change nothing and are not stored, so the player can try again.
      return { outcome, duplicate: false, state: before };
    }
    // How much this line matters to the life's story, from the lore's rules (never the AI).
    const importance = scoreImportance(outcome, this.lore.rules);
    const committed = this.store.commitAction(
      action,
      state,
      outcome,
      [
        {
          // A new year is logged under the year it starts; other actions under the current year.
          year: action.kind === 'age_up' ? state.meta.currentYear : before.meta.currentYear,
          age: action.kind === 'age_up' ? state.character.age : before.character.age,
          actionId: action.id,
          kind: action.kind === 'age_up' ? 'year' : 'action',
          summary: outcome.plainSummary,
          importance: importance.score,
          data: {
            kind: action.kind,
            result: outcome.result,
            ...(importance.why.length ? { why: importance.why } : {}),
          },
        },
        ...(extraEvents?.(outcome) ?? []),
        // An action that spent the last month also starts the new year (its own entry).
        ...(outcome.newYear !== undefined
          ? [
              {
                year: state.meta.currentYear,
                age: state.character.age,
                actionId: action.id,
                kind: 'year' as const,
                summary: `The year is spent. ${outcome.newYear}`,
                importance: this.lore.rules.importance.default,
                data: { kind: 'year_end', result: outcome.result },
              },
            ]
          : []),
      ],
      this.rules,
    );
    return {
      outcome: committed.outcome,
      duplicate: committed.duplicate,
      state: this.store.loadState(saveId),
    };
  }

  /**
   * Rebuilds a save from its latest checkpoint and the actions after it, and
   * checks that the result matches what is saved. Proves determinism on real
   * saves. Actions played under older rules are not replayed (D72).
   */
  verifyReplay(saveId: string): ReplayCheck {
    this.ensureCheckpoint(saveId);
    const cp = this.store.latestCheckpoint(saveId);
    let state = cp.state;
    const actions = this.store.listActions(saveId, cp.actions);
    for (const a of actions) {
      state = resolveAction(state, a, this.lore.rules, {
        allowDebug: true,
        content: this.lore.yearContent,
      }).state;
    }
    const saved = this.store.loadState(saveId);
    return {
      ok: canonicalJson(state) === canonicalJson(saved),
      actions: actions.length,
      skipped: cp.actions,
      since: cp.actions > 0 ? cp.createdAt : null,
    };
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
