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
  beatModifiers,
  fitIntent,
  beatOdds,
  beatTarget,
  scoreOptions,
  resolveStats,
  findOption,
  sceneSetup,
  sceneSize,
  parseLeadOption,
  type StatChoice,
  type YearOption,
} from '@hollow/engine';
import {
  ActionRequestSchema,
  PlayerActionRequestSchema,
  OUTCOME_STEPS,
  Rng,
  SceneIntentSchema,
  type SceneIntent,
  type SceneState,
  type ActionOutcome,
  type YearOptionDef,
  type GameState,
  type SaveMeta,
  type EventLogEntry,
} from '@hollow/shared';
import type { AiAdapter, AiResult } from '../ai/adapter';
import { buildFixedPrefix } from '../ai/prefix';
import type { SaveStore } from '../db/store';
import type { LoreBible } from '../lore/importer';
import {
  buildBeatPrompt,
  buildIntentPrompt,
  guessIntent,
  hintText,
  modifierLabel,
  SCENE_BEAT_SCHEMA_NAME,
  SCENE_INTENT_SCHEMA_NAME,
  SceneNarrationSchema,
} from './scene';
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
}

export interface YearStoryView {
  year: number;
  age: number;
  story: string;
  mood: YearStory['mood'] | null;
  /**
   * provider, recorded, stored (already in the log), plain (AI unavailable), or
   * none: after birth there is no recap of last year (playtest, Dave, D41).
   */
  source: 'provider' | 'recorded' | 'stored' | 'plain' | 'none';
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
  /** A follow-up of one of the character's leads (D46). */
  lead: boolean;
  /** How much the year will hold: instant, quiet, normal or big (D46). */
  size: string;
}

export interface SceneEntryView {
  kind: 'narration' | 'reply';
  text: string;
  /** For replies: the beat's result word and the roll, e.g. "success" and "1d20+7 vs 12: 19". */
  outcome: string | null;
  roll: string | null;
  /** For replies: what the reply was read as, e.g. "Strength, bold". */
  check: string | null;
  /** For replies: every modifier on the roll (D44). */
  mods: { label: string; value: number }[];
}

export interface SceneView {
  year: number;
  optionId: string;
  optionName: string;
  templateName: string;
  open: boolean;
  /** Beat being played (1-based) and the number of beats. */
  beat: number;
  beats: number;
  beatLabel: string | null;
  foe: string | null;
  entries: SceneEntryView[];
  suggestions: string[];
  /** Set when the AI was unavailable and plain text was used. */
  note: string | null;
}

/** The odds card shown before a reply is rolled (D44). */
export interface SceneOddsView {
  text: string;
  possible: boolean;
  /** The narrator's one-line reading of the reply. */
  note: string;
  attribute: string;
  boldness: 'cautious' | 'steady' | 'bold';
  mods: { label: string; value: number }[];
  bonus: number;
  target: number;
  /** Why the target is what it is, in words. */
  targetWhy: string;
  /** Percent chance of disaster, failure, mixed, success, triumph. */
  odds: number[];
  /** True for suggestion odds read offline, without the AI. */
  estimate: boolean;
  /** A deliberate, certain act: it happens with no roll. */
  certain: boolean;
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
    /** Scene package (D46): what the character carries, knows, found and can follow up. */
    items: { name: string; about: string; helps: string | null; rare: boolean }[];
    knowledge: { text: string; kind: string }[];
    discoveries: string[];
    leads: { name: string; next: string; yearsLeft: number }[];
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
  /** The last reply read per save, so the odds card and its roll share one reading (D44). */
  private readonly intents = new Map<
    string,
    { key: string; read: { intent: SceneIntent; ok: boolean; detail: string | null } }
  >();

  /** Narration calls already running, so two at once (React's dev double-run) share one AI call. */
  private readonly running = new Map<string, Promise<unknown>>();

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
    const home = state.places[world.homeId]!;
    const realm = this.lore.realms.find((r) => r.id === realmId)!;
    const bloodName = (id: string) =>
      this.lore.bloodlines.bloodlines.find((b) => b.id === id)!.name;
    const inherited =
      blood.source === 'awakening'
        ? `an awakened ${bloodName(blood.bloodlineId)} bloodline`
        : `the ${bloodName(blood.bloodlineId)} bloodline of their ${blood.source}`;
    // The save and its birth line are written together, so a crash leaves neither half.
    this.store.createSave(state, [
      {
        year: state.meta.currentYear,
        age: 0,
        actionId: null,
        kind: 'system',
        summary: `${state.character.name} is born in ${home.name}, ${realm.name}, with ${inherited}.`,
        importance: 5,
        data: { realmId, homeId: world.homeId, backgroundId, ...blood },
      },
    ]);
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
  yearStory(saveId: string): Promise<YearStoryView> {
    return this.once(`year:${saveId}`, () => this.tellYear(saveId));
  }

  /** Runs fn once per key at a time: a second call while it runs gets the same promise. */
  private once<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const live = this.running.get(key);
    if (live) return live as Promise<T>;
    const p = fn().finally(() => this.running.delete(key));
    this.running.set(key, p);
    return p;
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

  // --- Year scenes (D34) ----------------------------------------------------

  /** This year's scene, open or finished, ready to show. Null when there is none. */
  scene(saveId: string, note: string | null = null): SceneView | null {
    const state = this.store.loadState(saveId);
    const c = state.character;
    const year = state.meta.currentYear;
    const log = this.store
      .eventLog(saveId)
      .filter(
        (e) =>
          e.year === year &&
          e.kind === 'scene' &&
          (e.data.job === 'scene' || e.data.job === 'scene_reply'),
      );
    const optionId = c.scene?.optionId ?? (log[0]?.data.optionId as string | undefined);
    if (!optionId) return null;
    const content = this.lore.yearContent;
    const o = findOption(content, optionId);
    const tpl = sceneSetup(content, optionId)?.template;
    const scene = c.scene;
    const beat = scene ? scene.plan[scene.results.length] : undefined;
    const last = [...log].reverse().find((e) => e.data.job === 'scene');
    return {
      year,
      optionId,
      optionName: o?.name ?? optionId,
      templateName: tpl?.name ?? '',
      open: !!scene,
      beat: scene ? scene.results.length + 1 : 0,
      beats: scene ? scene.plan.length : 0,
      beatLabel: beat?.label ?? null,
      foe: beat?.foe ?? null,
      entries: log.map((e) =>
        e.data.job === 'scene_reply'
          ? {
              kind: 'reply' as const,
              text: String(e.data.text ?? ''),
              outcome: (e.data.outcome as string) ?? null,
              roll: (e.data.roll as string) ?? null,
              check: (e.data.check as string) ?? null,
              mods: Array.isArray(e.data.mods)
                ? (e.data.mods as { label: string; value: number }[])
                : [],
            }
          : {
              kind: 'narration' as const,
              text: typeof e.data.text === 'string' ? e.data.text : e.summary,
              outcome: null,
              roll: null,
              check: null,
              mods: [],
            },
      ),
      suggestions: scene
        ? ((last?.data.suggestions as string[] | undefined) ?? tpl?.suggestions ?? [])
        : [],
      note,
    };
  }

  /** Narrates the opening of this year's scene, once. Call after the pick. */
  sceneOpen(saveId: string): Promise<SceneView | null> {
    return this.once(`open:${saveId}`, () => this.openScene(saveId));
  }

  private async openScene(saveId: string): Promise<SceneView | null> {
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    const year = state.meta.currentYear;
    const has = this.store
      .eventLog(saveId)
      .some((e) => e.year === year && e.kind === 'scene' && e.data.job === 'scene');
    if (has) return this.scene(saveId);
    const pick = [...this.store.listActions(saveId)].reverse().find((a) => a.kind === 'year_pick');
    const facts =
      this.store.eventLog(saveId).find((e) => e.actionId === pick?.id && e.kind === 'action')
        ?.summary ?? '';
    if (!scene) {
      // An instant year played itself on the pick (D46): narrate it in a few lines, once.
      const card = state.character.yearCard;
      const picked = card && card.year === year ? card.pickedId : null;
      if (!picked || sceneSize(this.lore.yearContent, picked) !== 'instant') return null;
      const setup = sceneSetup(this.lore.yearContent, picked);
      if (!setup) return null;
      const closed: SceneState = {
        optionId: picked,
        templateId: setup.template.id,
        year,
        plan: [],
        results: [],
        setting: null,
        size: 'instant',
        twist: false,
        hint: null,
        events: [],
      };
      const note = await this.narrateBeat(saveId, state, pick?.id ?? randomUUID(), facts, closed);
      return this.scene(saveId, note);
    }
    const note = await this.narrateBeat(saveId, state, pick?.id ?? randomUUID(), facts);
    return this.scene(saveId, note);
  }

  /**
   * Reads a reply against the whole character (D44). The reading is kept, so the
   * odds card and the roll that follows use the same one and cost one AI call.
   */
  private async readIntent(
    saveId: string,
    actionId: string,
    state: GameState,
    scene: SceneState,
    words: string,
  ): Promise<{ intent: SceneIntent; ok: boolean; detail: string | null }> {
    const key = `${scene.year}|${scene.optionId}|${scene.results.length}|${words}`;
    const kept = this.intents.get(saveId);
    if (kept && kept.key === key) return kept.read;
    const content = this.lore.yearContent;
    const o = findOption(content, scene.optionId);
    const beat = scene.plan[scene.results.length]!;
    const r = await this.ai.run(
      'intent',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildIntentPrompt(state, scene, o?.name ?? scene.optionId, this.lore, words),
        schemaName: SCENE_INTENT_SCHEMA_NAME,
        schema: SceneIntentSchema,
      },
      { saveId, actionId, costLimitUsd: state.meta.costLimitUsd },
    );
    const read = r.ok
      ? { intent: r.value, ok: true, detail: null }
      : {
          intent: guessIntent(words, beat.attributes, beat.attributes[0]!),
          ok: false,
          detail: r.detail,
        };
    this.intents.set(saveId, { key, read });
    return read;
  }

  private oddsView(
    state: GameState,
    scene: SceneState,
    words: string,
    intent: SceneIntent,
    estimate: boolean,
  ): SceneOddsView {
    const content = this.lore.yearContent;
    const t = content.scenes.tuning;
    const beat = scene.plan[scene.results.length]!;
    const target = beatTarget(state, content, scene);
    const { attribute, mods, bonus } = beatModifiers(
      state,
      content,
      this.lore.rules,
      scene,
      intent,
    );
    const age = state.character.age;
    const hard =
      beat.difficulty <= -2
        ? 'an easy moment'
        : beat.difficulty <= 1
          ? 'a fair moment'
          : beat.difficulty <= 4
            ? 'a hard moment'
            : 'a very hard moment';
    return {
      text: words,
      possible: intent.possible,
      note: intent.note,
      attribute: this.lore.rules.stats.find((s) => s.key === attribute)?.name ?? attribute,
      boldness: intent.boldness,
      mods: mods.map((m) => ({ label: modifierLabel(m, state, this.lore), value: m.value })),
      bonus,
      target,
      targetWhy: `age ${age}${age < t.childAgeBelow ? ", a child's ease" : ''} and ${hard}`,
      odds: !intent.possible
        ? [0, 0, 0, 0, 0]
        : intent.certain
          ? [0, 0, 100, 0, 0]
          : beatOdds(bonus, target, intent.boldness, t.margins),
      certain: intent.certain,
      estimate,
    };
  }

  /** The odds card for a reply, before anything is rolled or spent (D44). */
  async sceneOdds(saveId: string, actionId: string, text: string): Promise<SceneOddsView | null> {
    const words = text.trim().slice(0, 600);
    if (!words) throw new Error('Write what you do.');
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    if (!scene) return null;
    const { intent } = await this.readIntent(saveId, actionId, state, scene, words);
    return this.oddsView(state, scene, words, fitIntent(scene, intent), false);
  }

  /** Offline odds for the suggested replies, shown on hover. Free: no AI call. */
  suggestionOdds(saveId: string, texts: string[]): SceneOddsView[] {
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    if (!scene) return [];
    const beat = scene.plan[scene.results.length];
    if (!beat) return [];
    return texts.slice(0, 3).map((t) => {
      const words = t.trim().slice(0, 600);
      return this.oddsView(
        state,
        scene,
        words,
        fitIntent(scene, guessIntent(words, beat.attributes, beat.attributes[0]!)),
        true,
      );
    });
  }

  async sceneReply(saveId: string, actionId: string, text: string): Promise<SceneView | null> {
    const words = text.trim().slice(0, 600);
    if (!words) throw new Error('Write what you do.');
    // A retry of a reply that was already applied: finish the story if a crash cut it off.
    if (this.store.getAction(actionId)) return this.finishNarration(saveId, actionId);
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    if (!scene) return this.scene(saveId);
    const read = await this.readIntent(saveId, actionId, state, scene, words);
    // The engine's limits on the reading (B1): no certain acts against resistance.
    const intent: SceneIntent = fitIntent(scene, read.intent);
    const r = read.ok ? { ok: true as const } : { ok: false as const, detail: read.detail ?? '' };
    // Impossible here (a phone, a rocket launcher, flying to the moon): refused in-story,
    // with no roll and no beat used up. The player answers the same moment again.
    if (!intent.possible) {
      const log = this.store.eventLog(saveId);
      // Retried with the same id: the refusal is already in the story, so it isn't told twice.
      if (!log.some((e) => e.data.replyId === actionId))
        this.store.appendEvent(saveId, {
          year: state.meta.currentYear,
          age: state.character.age,
          actionId: null,
          kind: 'scene',
          summary: words.slice(0, 600),
          importance: 1,
          data: {
            job: 'scene_reply',
            replyId: actionId,
            optionId: scene.optionId,
            text: words,
            outcome: 'not possible',
            roll: null,
            check: 'no roll',
          },
        });
      const note = log.some((e) => e.data.forAction === actionId)
        ? null
        : await this.narrateBeat(saveId, state, actionId, '', undefined, false, words);
      return this.scene(saveId, r.ok ? note : (note ?? r.detail));
    }
    const odds = this.oddsView(state, scene, words, intent, false);
    const done = this.perform(
      saveId,
      { id: actionId, kind: 'scene_reply', text: words, intent },
      // The reply line is saved with the action itself, never one without the other.
      (outcome) => {
        const roll = outcome.rolls[0];
        return [
          {
            year: state.meta.currentYear,
            age: state.character.age,
            actionId: null,
            kind: 'scene',
            summary: words.slice(0, 600),
            importance: 1,
            data: {
              job: 'scene_reply',
              replyId: actionId,
              optionId: scene.optionId,
              text: words,
              outcome: outcome.beatStep === undefined ? null : OUTCOME_STEPS[outcome.beatStep],
              roll: roll ? `${roll.expression}: ${roll.total}` : null,
              // What the reply was read as, so the player sees their words matter.
              check: intent.certain
                ? 'certain, no roll'
                : `${this.lore.rules.stats.find((x) => x.key === intent.attribute)?.name ?? intent.attribute}, ${intent.boldness}`,
              // Every modifier on the roll, as the odds card showed it (D44).
              mods: odds.mods,
            },
          },
        ];
      },
    );
    if (done.outcome.result === 'rejected') throw new Error(done.outcome.reason ?? 'Rejected');
    const note = await this.narrateBeat(
      saveId,
      done.state,
      actionId,
      this.replyFacts(done.outcome, intent),
      scene,
    );
    return this.scene(saveId, r.ok ? note : (note ?? r.detail));
  }

  /** The facts the narrator gets for a reply's beat. */
  private replyFacts(outcome: ActionOutcome, intent: { certain: boolean }): string {
    return intent.certain
      ? `${outcome.plainSummary} The player's act was deliberate and certain: it happens exactly as they wrote it, with no roll, and you show its natural consequences.`
      : outcome.plainSummary;
  }

  /**
   * After a crash between saving a scene action and narrating it, a retry with the
   * same id narrates what is missing instead of leaving the story with a gap.
   */
  private async finishNarration(saveId: string, actionId: string): Promise<SceneView | null> {
    if (this.store.eventLog(saveId).some((e) => e.data.forAction === actionId))
      return this.scene(saveId);
    const actions = this.store.listActions(saveId);
    const i = actions.findIndex((a) => a.id === actionId);
    const action = actions[i];
    if (!action || (action.kind !== 'scene_reply' && action.kind !== 'scene_leave'))
      return this.scene(saveId);
    const before = this.stateBefore(saveId, i);
    const scene = before.character.scene;
    if (!scene) return this.scene(saveId);
    const stored = this.store.getAction(actionId)!.outcome;
    const facts =
      action.kind === 'scene_reply' ? this.replyFacts(stored, action.intent) : stored.plainSummary;
    const note = await this.narrateBeat(
      saveId,
      this.store.loadState(saveId),
      actionId,
      facts,
      scene,
      action.kind === 'scene_leave',
    );
    return this.scene(saveId, note);
  }

  /** The save's state just before its i-th stored action, rebuilt by replaying the ones before. */
  private stateBefore(saveId: string, i: number): GameState {
    let state = this.store.initialState(saveId);
    for (const a of this.store.listActions(saveId).slice(0, i))
      state = resolveAction(state, a, this.lore.rules, {
        allowDebug: true,
        content: this.lore.yearContent,
      }).state;
    return state;
  }

  /** Walk away from the scene: it ends with what was done so far. */
  async sceneLeave(saveId: string, actionId: string): Promise<SceneView | null> {
    if (this.store.getAction(actionId)) return this.finishNarration(saveId, actionId);
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    if (!scene) return this.scene(saveId);
    const done = this.perform(saveId, { id: actionId, kind: 'scene_leave' });
    if (done.outcome.result === 'rejected') throw new Error(done.outcome.reason ?? 'Rejected');
    const note = await this.narrateBeat(
      saveId,
      done.state,
      actionId,
      done.outcome.plainSummary,
      scene,
      true,
    );
    return this.scene(saveId, note);
  }

  /** Narrates the current beat (or the end) and stores it. Returns a note when plain text was used. */
  private async narrateBeat(
    saveId: string,
    state: GameState,
    actionId: string,
    facts: string,
    ended?: SceneState,
    left = false,
    impossible: string | null = null,
  ): Promise<string | null> {
    const content = this.lore.yearContent;
    const scene = state.character.scene;
    const optionId = scene?.optionId ?? ended!.optionId;
    const o = findOption(content, optionId);
    const tpl = sceneSetup(content, optionId)!.template;
    const done = !scene;
    // For the end, narrate against the scene as it stood before the last action.
    const view = scene ?? ended!;
    // This scene's narration so far, so the story continues instead of starting over.
    const earlier = this.store
      .eventLog(saveId)
      .filter(
        (e) =>
          e.kind === 'scene' &&
          e.year === state.meta.currentYear &&
          e.data.job === 'scene' &&
          e.data.optionId === optionId,
      )
      .map((e) => (typeof e.data.text === 'string' ? e.data.text : e.summary));
    const r = await this.ai.run(
      'scene_narration',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildBeatPrompt(
          state,
          view,
          o?.name ?? optionId,
          tpl,
          this.lore.realms,
          left && !/walk away/.test(facts) ? `I walk away. ${facts}` : facts,
          done,
          earlier,
          impossible,
          {
            sizes: content.rewards.sizes,
            knowledge: state.character.knowledge.flatMap((id) => {
              const k = content.rewards.knowledge.find((x) => x.id === id);
              return k ? [k.text] : [];
            }),
            hint: view ? hintText(state, view, this.lore) : null,
          },
        ),
        schemaName: SCENE_BEAT_SCHEMA_NAME,
        schema: SceneNarrationSchema,
      },
      { saveId, actionId, costLimitUsd: state.meta.costLimitUsd },
    );
    const beat = scene?.plan[scene.results.length];
    const plain = done
      ? facts
      : `${facts ? `${facts} ` : ''}${beat?.label ?? ''}${beat?.foe ? `: ${beat.foe}` : ''}.`;
    const narration = r.ok ? r.value.narration : plain;
    this.store.appendEvent(saveId, {
      year: state.meta.currentYear,
      age: state.character.age,
      actionId: null,
      kind: 'scene',
      summary: narration.slice(0, 600),
      importance: done ? 3 : 1,
      data: {
        job: 'scene',
        // The action this narration tells, so a retry can see the story is complete.
        forAction: actionId,
        text: narration,
        optionId,
        beat: scene ? scene.results.length : 'end',
        suggestions: done
          ? []
          : r.ok && r.value.suggestions.length
            ? r.value.suggestions
            : tpl.suggestions,
      },
    });
    return r.ok ? null : r.detail;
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
      const o = findOption(content, id);
      if (!o) return [];
      const lead = parseLeadOption(content, id);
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
          reasons: lead
            ? [`Follow-up: ${lead.lead.name}`]
            : (scored.find((x) => x.option.id === o.id)?.reasons ?? []),
          lead: Boolean(lead),
          size: sceneSize(content, o.id),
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
            rank: Math.round((c.paths[p.id]?.rank ?? 0) * 10) / 10,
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
        items: c.items.map((i) => ({
          name: i.name,
          about: i.about,
          helps: i.helps
            ? (this.lore.rules.stats.find((x) => x.key === i.helps)?.name ?? i.helps)
            : null,
          rare: i.rare,
        })),
        knowledge: c.knowledge.flatMap((id) => {
          const k = content.rewards.knowledge.find((x) => x.id === id);
          return k ? [{ text: k.text, kind: k.kind }] : [];
        }),
        discoveries: c.discoveries.flatMap((id) => {
          const d = content.rewards.discoveries.find((x) => x.id === id);
          return d ? [d.name] : [];
        }),
        leads: c.leads.flatMap((l) => {
          const d = content.rewards.leads.find((x) => x.id === l.id);
          if (!d) return [];
          const yearsLeft = Math.max(
            0,
            content.rewards.leadRules.fadeYears - (state.meta.currentYear - l.touched),
          );
          return [{ name: d.name, next: d.steps[l.step] ?? d.steps.at(-1)!, yearsLeft }];
        }),
      },
    };
  }

  listSaves(): SaveMeta[] {
    return this.store.listSaves();
  }

  load(saveId: string): GameState {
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
      ...(extraEvents?.(outcome) ?? []),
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
