/**
 * Year scenes (D34, D44, D46) on the service side: narrating the opening, reading
 * replies into intents, the odds card, rolling through the engine, walking away,
 * and finishing the story after a crash. The engine decides; this only orchestrates.
 */
import { randomUUID } from 'node:crypto';
import {
  possibleRewards,
  resolveAction,
  beatModifiers,
  fitIntent,
  beatFaces,
  beatOdds,
  beatTarget,
  findOption,
  sceneSetup,
  sceneSize,
} from '@hollow/engine';
import {
  OUTCOME_STEPS,
  StoryClosingSchema,
  SceneIntentSchema,
  type StoryClosing,
  type SceneIntent,
  type SceneState,
  type ActionOutcome,
  type ActionRequest,
  type GameState,
  type EventLogEntry,
  type RollResultView,
  type SceneOddsView,
  type SceneView,
} from '@hollow/shared';
import type { AiAdapter } from '../ai/adapter';
import type { WordCaps } from './length';
import { buildFixedPrefix } from '../ai/prefix';
import type { SaveStore } from '../db/store';
import type { LoreBible } from '../lore/importer';
import {
  buildBeatPrompt,
  buildIntentPrompt,
  guessIntent,
  hintSources,
  hintText,
  modifierLabel,
  SCENE_BEAT_SCHEMA_NAME,
  SCENE_INTENT_SCHEMA_NAME,
  SceneEndSchema,
  SceneNarrationSchema,
  seedLine,
} from './scene';
import {
  buildClosingPrompt,
  plainClosing,
  rememberedBlock,
  rememberedMemories,
  SCENE_CLOSING_SCHEMA_NAME,
  SCENE_END_SCHEMA_NAME,
} from './memory';
import { applyThreads, openThreads, threadsBlock } from './threads';
import { once } from './once';
import type { ActionResponse } from './service';

/** A rolled outcome's d20 face, bonus, target and step (D88); null when nothing was rolled. */
export function rollResult(outcome: ActionOutcome): RollResultView | null {
  const r = outcome.beatRoll;
  return r && outcome.beatStep !== undefined ? { ...r, step: outcome.beatStep } : null;
}

/** Reads a stored roll result back from the event log; anything malformed reads as none. */
function dieOf(v: unknown): RollResultView | null {
  if (!v || typeof v !== 'object') return null;
  const d = v as Record<string, unknown>;
  const ok = ['roll', 'bonus', 'target', 'step'].every((k) => Number.isInteger(d[k]));
  return ok
    ? {
        roll: d.roll as number,
        bonus: d.bonus as number,
        target: d.target as number,
        step: d.step as number,
      }
    : null;
}

/** The odds card for one beat's reply (D44): every modifier, the target and the chances. */
export function oddsView(
  lore: LoreBible,
  state: GameState,
  scene: SceneState,
  words: string,
  intent: SceneIntent,
  estimate: boolean,
): SceneOddsView {
  const content = lore.yearContent;
  const t = content.scenes.tuning;
  const beat = scene.plan[scene.results.length]!;
  const target = beatTarget(state, content, scene);
  const { attribute, mods, bonus } = beatModifiers(state, content, lore.rules, scene, intent);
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
    attribute: lore.rules.stats.find((s) => s.key === attribute)?.name ?? attribute,
    boldness: intent.boldness,
    mods: mods.map((m) => ({ label: modifierLabel(m, state, lore), value: m.value })),
    bonus,
    target,
    targetWhy: `age ${age}${age < t.childAgeBelow ? ", a child's ease" : ''} and ${hard}`,
    odds: !intent.possible
      ? [0, 0, 0, 0, 0]
      : intent.certain
        ? [0, 0, 100, 0, 0]
        : beatOdds(bonus, target, intent.boldness, t.margins),
    faces:
      !intent.possible || intent.certain
        ? []
        : beatFaces(bonus, target, intent.boldness, t.margins),
    certain: intent.certain,
    estimate,
  };
}

/** What the scene flow needs from the game service. */
export interface SceneFlowDeps {
  /** The dialogue-box word caps for AI text (D83). */
  wordCaps: () => WordCaps;
  store: SaveStore;
  lore: LoreBible;
  ai: AiAdapter;
  /** Validates, resolves and saves one action (GameService.perform). */
  perform: (
    saveId: string,
    rawAction: unknown,
    extraEvents?: (outcome: ActionOutcome) => Omit<EventLogEntry, 'seq'>[],
  ) => ActionResponse;
}

export class SceneFlow {
  private readonly store: SaveStore;
  private readonly lore: LoreBible;
  private readonly ai: AiAdapter;
  /** The last reply read per save, so the odds card and its roll share one reading (D44). */
  private readonly intents = new Map<
    string,
    { key: string; read: { intent: SceneIntent; ok: boolean; detail: string | null } }
  >();
  /** Scene openings already running, so two at once share one AI call. */
  private readonly running = new Map<string, Promise<unknown>>();

  constructor(private readonly deps: SceneFlowDeps) {
    this.store = deps.store;
    this.lore = deps.lore;
    this.ai = deps.ai;
  }

  /** This year's scene, open or finished, ready to show. Null when there is none. */
  scene(saveId: string, note: string | null = null): SceneView | null {
    const state = this.store.loadState(saveId);
    const c = state.character;
    const year = state.meta.currentYear;
    const from = this.opener(saveId, year)?.seq ?? -1;
    const log = this.store
      .eventLog(saveId)
      .filter(
        (e) =>
          e.year === year &&
          e.seq > from &&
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
      twist: !!scene?.twist,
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
              die: dieOf(e.data.die),
            }
          : {
              kind: 'narration' as const,
              text: typeof e.data.text === 'string' ? e.data.text : e.summary,
              outcome: null,
              roll: null,
              check: null,
              mods: [],
              die: null,
            },
      ),
      suggestions: scene
        ? // Suggestions of an earlier moment don't fit one whose story never arrived (D101).
          ((last?.data.beat === scene.results.length
            ? (last.data.suggestions as string[] | undefined)
            : undefined) ??
          tpl?.suggestions ??
          [])
        : [],
      note,
    };
  }

  /**
   * The latest action this year that opened a scene: a year-card pick or an option
   * forced from the debug panel (F9), with its log line. Each opening has its own id,
   * so its narration is its own and a retry of it reuses the recorded answer.
   */
  private opener(
    saveId: string,
    year: number,
  ): { action: ActionRequest; seq: number; summary: string } | null {
    const action = [...this.store.listActions(saveId)]
      .reverse()
      .find((a) => a.kind === 'year_pick' || a.kind === 'debug_force_option');
    if (!action) return null;
    const line = this.store
      .eventLog(saveId)
      .find((e) => e.actionId === action.id && e.kind === 'action');
    if (!line || line.year !== year) return null;
    return { action, seq: line.seq, summary: line.summary };
  }

  /** Narrates the opening of this year's scene, once. Call after the pick. */
  sceneOpen(saveId: string): Promise<SceneView | null> {
    return once(this.running, `open:${saveId}`, () => this.openScene(saveId));
  }

  private async openScene(saveId: string): Promise<SceneView | null> {
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    const year = state.meta.currentYear;
    // The action that opened this scene: a card pick or a forced option (F9). Only
    // narration after it belongs to this scene, so a second scene in one year starts fresh.
    const opened = this.opener(saveId, year);
    const from = opened?.seq ?? -1;
    const mine = this.store
      .eventLog(saveId)
      .filter((e) => e.year === year && e.seq > from && e.kind === 'scene');
    if (mine.some((e) => e.data.job === 'scene')) {
      // A crash between an instant year's story and its memory: write the memory now (D85).
      const end = mine.find((e) => e.data.beat === 'end');
      if (end && typeof end.data.forAction === 'string')
        await this.closeScene(saveId, state, end.data.forAction, undefined);
      return this.scene(saveId);
    }
    const pick = opened?.action;
    const facts = opened?.summary ?? '';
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
    return oddsView(this.lore, state, scene, words, intent, estimate);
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

  /**
   * One reply in the scene. Two calls with the same id at once share one run.
   * With `tell` false (D99) it only rolls and saves, so the roll window can land at
   * once; the same call again with `tell` true then writes the story.
   */
  sceneReply(
    saveId: string,
    actionId: string,
    text: string,
    tell = true,
  ): Promise<SceneView | null> {
    return once(this.running, `act:${actionId}`, () => this.reply(saveId, actionId, text, tell));
  }

  private async reply(
    saveId: string,
    actionId: string,
    text: string,
    tell: boolean,
  ): Promise<SceneView | null> {
    const words = text.trim().slice(0, 600);
    if (!words) throw new Error('Write what you do.');
    // A retry of a reply that was already applied: finish the story if a crash cut it off.
    if (this.store.getAction(actionId))
      return tell ? this.finishNarration(saveId, actionId) : this.scene(saveId);
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    if (!scene) return this.scene(saveId);
    const read = await this.readIntent(saveId, actionId, state, scene, words);
    // The engine's limits on the reading (B1): no certain acts against resistance.
    const intent: SceneIntent = fitIntent(scene, read.intent);
    const r = read.ok ? { ok: true as const } : { ok: false as const, detail: read.detail ?? '' };
    // Already refused in the log, with only its story missing: a retry never rolls it (D101).
    const refused = this.store
      .eventLog(saveId)
      .some((e) => e.data.replyId === actionId && e.data.outcome === 'not possible');
    // Impossible here (a phone, a rocket launcher, flying to the moon): refused in-story,
    // with no roll and no beat used up. The player answers the same moment again.
    if (!intent.possible || refused) {
      // Nothing is rolled or saved for the impossible: the telling call refuses it.
      if (!tell) return this.scene(saveId);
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
    const done = this.deps.perform(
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
              // The d20 face for the roll window's result (D88).
              die: rollResult(outcome),
            },
          },
        ];
      },
    );
    if (done.outcome.result === 'rejected') throw new Error(done.outcome.reason ?? 'Rejected');
    // Rolled and saved: the story is written by the next call (D99).
    if (!tell) return this.scene(saveId);
    const note = await this.narrateBeat(
      saveId,
      done.state,
      actionId,
      this.replyFacts(done.outcome, intent),
      scene,
      false,
      null,
      replyToAnswer(words, done.outcome.beatStep, intent),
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
    const told = this.store.eventLog(saveId).find((e) => e.data.forAction === actionId);
    if (told) {
      // The story of the scene's end is there; its memory may not be (D85).
      if (told.data.beat === 'end')
        await this.closeScene(saveId, this.store.loadState(saveId), actionId, undefined);
      return this.scene(saveId);
    }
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
      null,
      action.kind === 'scene_reply'
        ? replyToAnswer(action.text, stored.beatStep, action.intent)
        : null,
    );
    return this.scene(saveId, note);
  }

  /**
   * The save's state just before its i-th stored action, rebuilt from the
   * latest checkpoint at or before it by replaying the actions in between.
   */
  private stateBefore(saveId: string, i: number): GameState {
    const cp = this.store.latestCheckpoint(saveId, i);
    let state = cp.state;
    for (const a of this.store.listActions(saveId, cp.actions).slice(0, i - cp.actions))
      state = resolveAction(state, a, this.lore.rules, {
        allowDebug: true,
        content: this.lore.yearContent,
      }).state;
    return state;
  }

  /** Walk away from the scene: it ends with what was done so far. */
  sceneLeave(saveId: string, actionId: string): Promise<SceneView | null> {
    return once(this.running, `act:${actionId}`, () => this.leave(saveId, actionId));
  }

  private async leave(saveId: string, actionId: string): Promise<SceneView | null> {
    if (this.store.getAction(actionId)) return this.finishNarration(saveId, actionId);
    const state = this.store.loadState(saveId);
    const scene = state.character.scene;
    if (!scene) return this.scene(saveId);
    const done = this.deps.perform(saveId, { id: actionId, kind: 'scene_leave' });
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

  /**
   * Narrates the current beat (or the end) and stores it. When no story arrives nothing is
   * stored as story, so the engine's line is never read or remembered as narration and the
   * same action can be told again (D101); returns why.
   */
  private async narrateBeat(
    saveId: string,
    state: GameState,
    actionId: string,
    facts: string,
    ended?: SceneState,
    left = false,
    impossible: string | null = null,
    lastReply: { words: string; step: number; asks: boolean } | null = null,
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
          // The scene's own year: its last reply can turn the year (D77).
          e.year === view.year &&
          e.data.job === 'scene' &&
          e.data.optionId === optionId,
      )
      .map((e) => (typeof e.data.text === 'string' ? e.data.text : e.summary));
    const input = {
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
          hintSources: view ? hintSources(state, view, this.lore) : [],
          rewards: view ? possibleRewards(state, content, view.optionId) : null,
          goal: o
            ? `${o.name}${o.description ? ` (${o.description.replace(/\.$/, '')})` : ''}`
            : null,
          nature: seedLine(state, this.lore),
          wordCaps: this.deps.wordCaps(),
          lastReply,
          remembered: rememberedBlock(
            rememberedMemories(this.store.memories(saveId), view.year, this.lore.rules.memory),
          ),
          threads: this.threadsFor(saveId, view.year),
        },
      ),
    };
    const ctx = { saveId, actionId, costLimitUsd: state.meta.costLimitUsd };
    // The end of a scene also returns what later years remember of it (D85).
    const closed = done
      ? await this.ai.run(
          'scene_narration',
          { ...input, schemaName: SCENE_END_SCHEMA_NAME, schema: SceneEndSchema },
          ctx,
        )
      : null;
    const r =
      closed ??
      (await this.ai.run(
        'scene_narration',
        { ...input, schemaName: SCENE_BEAT_SCHEMA_NAME, schema: SceneNarrationSchema },
        ctx,
      ));
    if (!r.ok) {
      // The scene is over either way: later years remember the engine's facts until it is told.
      if (done)
        this.rememberScene(
          saveId,
          actionId,
          optionId,
          plainClosing(facts, o?.name ?? optionId),
          'plain',
        );
      return r.detail;
    }
    const narration = r.value.narration;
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
        suggestions: done ? [] : r.value.suggestions.length ? r.value.suggestions : tpl.suggestions,
      },
    });
    if (done)
      await this.closeScene(saveId, state, actionId, closed?.ok ? closed.value.closing : null);
    return null;
  }

  /**
   * Saves what a finished scene leaves behind (scene closer, D85), once per scene. The
   * closing comes from the end narration; when it is missing a cheap fallback call
   * writes it from the scene's text, and when that fails too the engine's own line is
   * the memory. `closing` undefined means "look for a recorded one" (after a crash).
   */
  private async closeScene(
    saveId: string,
    state: GameState,
    actionId: string,
    closing: StoryClosing | null | undefined,
  ): Promise<void> {
    // Only a story told at last replaces the engine's own line (D101).
    const kept = this.store.memory(saveId, actionId);
    if (kept && !(kept.source === 'plain' && closing !== undefined)) return;
    const log = this.store.eventLog(saveId);
    const endAt = log.findIndex((e) => e.data.forAction === actionId && e.data.beat === 'end');
    if (endAt < 0) return;
    const end = log[endAt]!;
    const optionId = String(end.data.optionId ?? '');
    const line = log.find((e) => e.actionId === actionId && e.kind === 'action');
    const facts = line?.summary ?? '';
    const optionName = findOption(this.lore.yearContent, optionId)?.name ?? optionId;
    const year = line?.year ?? end.year;
    if (closing === undefined) {
      const recorded = this.store.recordedAiResponse(actionId, 'scene_narration');
      let parsed: unknown;
      try {
        parsed = recorded ? JSON.parse(recorded) : null;
      } catch {
        parsed = null;
      }
      const r = SceneEndSchema.safeParse(parsed);
      closing = r.success ? r.data.closing : null;
    }
    let source: 'closer' | 'fallback' | 'plain' = 'closer';
    if (!closing) {
      // The scene as told: its narration back to the opening beat.
      const story: string[] = [];
      for (let i = endAt; i >= 0; i--) {
        const e = log[i]!;
        if (e.kind !== 'scene' || e.data.job !== 'scene' || e.data.optionId !== optionId) continue;
        story.unshift(typeof e.data.text === 'string' ? e.data.text : e.summary);
        if (e.data.beat === 0) break;
      }
      const r = await this.ai.run(
        'scene_closer_fallback',
        {
          cachedPrefix: buildFixedPrefix(this.lore),
          prompt: buildClosingPrompt(
            state.character.name,
            optionName,
            facts,
            story,
            this.threadsFor(saveId, year),
          ),
          schemaName: SCENE_CLOSING_SCHEMA_NAME,
          schema: StoryClosingSchema,
        },
        { saveId, actionId, costLimitUsd: state.meta.costLimitUsd },
      );
      closing = r.ok ? r.value : plainClosing(facts, optionName);
      source = r.ok ? 'fallback' : 'plain';
    }
    this.rememberScene(saveId, actionId, optionId, closing, source);
  }

  /** Saves a finished scene's memory and loose ends under the action that ended it. */
  private rememberScene(
    saveId: string,
    actionId: string,
    optionId: string,
    closing: StoryClosing,
    source: 'closer' | 'fallback' | 'plain',
  ): void {
    const line = this.store
      .eventLog(saveId)
      .find((e) => e.actionId === actionId && e.kind === 'action');
    const state = line ? null : this.store.loadState(saveId);
    const year = line?.year ?? state!.meta.currentYear;
    const age = line?.age ?? state!.character.age;
    // The engine's score for the action that ended the scene (D66), never the AI's.
    const importance = line?.importance ?? this.lore.rules.importance.default;
    // Loose ends first (D91): safe to repeat, so a crash before the memory loses nothing.
    applyThreads(
      this.store,
      saveId,
      closing,
      { openedBy: actionId, closedBy: actionId, from: 'scene', optionId, year, age, importance },
      this.lore.rules.threads,
    );
    this.store.putMemory(saveId, {
      ...closing,
      actionId,
      year,
      age,
      optionId,
      importance,
      source,
      known: 'player',
    });
  }

  /** The "Open threads" block for this life's prompts in a year (D91). */
  private threadsFor(saveId: string, year: number): string {
    return threadsBlock(openThreads(this.store.threads(saveId), year, this.lore.rules.threads));
  }
}

/** The reply a narrated moment must answer first (D97); null without a rolled step. */
function replyToAnswer(
  words: string,
  step: number | undefined,
  intent: Pick<SceneIntent, 'aims' | 'pursuesHint'>,
): { words: string; step: number; asks: boolean } | null {
  if (step === undefined) return null;
  const asks =
    intent.pursuesHint ||
    (intent.aims ?? []).some((a) => a === 'learn' || a === 'discover' || a === 'find');
  return { words, step, asks };
}
