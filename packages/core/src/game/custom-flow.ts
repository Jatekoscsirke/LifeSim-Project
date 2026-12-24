/**
 * Custom free-text actions (D75) on the service side: the action pipeline for
 * typed words outside a scene. Read (one AI call, or keywords offline), check
 * (the engine tries the action on a copy), resolve and save (the same path as a
 * button press), narrate. The AI never changes the game.
 */
import {
  deedScene,
  deedSceneIntent,
  pursuitRolls,
  resolveAction,
  SEEK_UNKNOWN,
} from '@hollow/engine';
import {
  CustomReadSchema,
  OUTCOME_STEPS,
  StoryClosingSchema,
  type StoryClosing,
  type ActionOutcome,
  type ActionRequest,
  type CustomDoneView,
  type CustomPreviewView,
  type CustomRead,
  type EventLogEntry,
  type GameState,
} from '@hollow/shared';
import type { AiAdapter } from '../ai/adapter';
import type { WordCaps } from './length';
import { buildFixedPrefix } from '../ai/prefix';
import type { SaveStore } from '../db/store';
import type { LoreBible } from '../lore/importer';
import {
  buildCustomReadPrompt,
  buildCustomStoryPrompt,
  CUSTOM_DEED_STORY_SCHEMA_NAME,
  CUSTOM_READ_SCHEMA_NAME,
  CUSTOM_STORY_SCHEMA_NAME,
  CustomDeedStorySchema,
  CustomStorySchema,
  customTargets,
  guessCustom,
  matchTopic,
  type MomentLine,
} from './custom';
import {
  buildClosingPrompt,
  DEED_CLOSING_RULES,
  plainClosing,
  rememberedBlock,
  rememberedMemories,
  SCENE_CLOSING_SCHEMA_NAME,
} from './memory';
import { applyThreads, openThreads, THREAD_RULES, threadsBlock } from './threads';
import { seedLine } from './scene';
import { oddsView, rollResult } from './scene-flow';
import { once } from './once';
import type { ActionResponse } from './service';

export interface CustomFlowDeps {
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

/** What typed words become: one engine action with its label, or a refusal. */
type Plan =
  | { kind: 'match' | 'deed'; action: ActionRequest; label: string }
  | { kind: 'refused'; reason: string };

const DEFAULT_REFUSAL = "That isn't something you can do.";

export class CustomFlow {
  /** The last reading per save, so the preview and the action share one AI call. */
  private readonly reads = new Map<string, { key: string; read: CustomRead; ok: boolean }>();
  private readonly running = new Map<string, Promise<unknown>>();

  constructor(private readonly deps: CustomFlowDeps) {}

  private get lore(): LoreBible {
    return this.deps.lore;
  }

  /**
   * The moment being played out (Dave): this year's typed own deeds at the end of the
   * story, with nothing else since. Returns their words and stories, oldest first, and
   * how many follow-ups in a row it already has.
   */
  private moment(
    saveId: string,
    year: number,
    exclude: string | null = null,
  ): { lines: MomentLine[]; followUps: number; ids: string[]; topics: string[] } {
    const log = this.deps.store.eventLog(saveId);
    const tail: EventLogEntry[] = [];
    for (let i = log.length - 1; i >= 0; i--) {
      const e = log[i]!;
      if (e.year !== year) break;
      if (exclude && (e.actionId === exclude || e.data.forAction === exclude)) continue;
      const part =
        (e.kind === 'scene' && (e.data.job === 'custom' || e.data.job === 'custom_story')) ||
        (e.kind === 'action' && e.data.kind === 'own_deed');
      if (!part) {
        // The words and story of a typed button action belong to it, not to a moment.
        if (e.kind === 'action' && e.actionId)
          tail.splice(0, tail.length, ...tail.filter((x) => x.data.forAction !== e.actionId));
        break;
      }
      tail.unshift(e);
    }
    const said = tail.filter((e) => e.data.job === 'custom');
    const lines = said.map((e) => ({
      words: String(e.data.text ?? ''),
      narration: String(
        tail.find((x) => x.data.job === 'custom_story' && x.data.forAction === e.data.forAction)
          ?.data.text ?? '',
      ),
    }));
    let followUps = 0;
    for (let i = said.length - 1; i >= 0 && said[i]!.data.continues === true; i--) followUps++;
    return {
      lines,
      followUps,
      ids: said.map((e) => String(e.data.forAction)),
      // Topics already asked about in this moment (D100): asking again gives nothing more.
      topics: said.flatMap((e) => (typeof e.data.topic === 'string' ? [e.data.topic] : [])),
    };
  }

  /**
   * The typed deeds whose memory an action belongs to (D87): the deed that opened its
   * moment and every follow-up up to and including it, oldest first. One memory per
   * moment (Dave): a follow-up rewrites the memory of the deed it carries on.
   */
  private deedRun(log: EventLogEntry[], actionId: string): EventLogEntry[] {
    const said = log.filter((e) => e.kind === 'scene' && e.data.job === 'custom');
    let i = said.findIndex((e) => e.data.forAction === actionId);
    if (i < 0) return [];
    const run = [said[i]!];
    while (run[0]!.data.continues === true && i > 0) run.unshift(said[--i]!);
    return run;
  }

  /**
   * The "Remembered" block for a typed action's prompts (D87), the same as scenes get
   * (D85), leaving out the memory of the moment being played out (it is in the prompt).
   */
  private remembered(saveId: string, year: number, skip: string[]): string {
    const all = this.deps.store.memories(saveId).filter((m) => !skip.includes(m.actionId));
    return rememberedBlock(rememberedMemories(all, year, this.lore.rules.memory));
  }

  /** Reads the words once per save, year, month and action count. Keywords when the AI fails. */
  private async read(
    saveId: string,
    actionId: string,
    state: GameState,
    words: string,
  ): Promise<{ read: CustomRead; ok: boolean }> {
    const key = [
      state.meta.currentYear,
      state.meta.monthsLeft,
      this.deps.store.actionCount(saveId),
      words,
    ].join('|');
    const kept = this.reads.get(saveId);
    if (kept && kept.key === key) return kept;
    const targets = customTargets(state, this.lore);
    const now = this.moment(saveId, state.meta.currentYear);
    const r = await this.deps.ai.run(
      'intent',
      {
        cachedPrefix: buildFixedPrefix(this.lore),
        prompt: buildCustomReadPrompt(
          state,
          this.lore,
          targets,
          words,
          now.lines,
          this.remembered(saveId, state.meta.currentYear, now.ids),
        ),
        schemaName: CUSTOM_READ_SCHEMA_NAME,
        schema: CustomReadSchema,
      },
      { saveId, actionId, costLimitUsd: state.meta.costLimitUsd },
    );
    const got = r.ok
      ? { key, read: r.value, ok: true }
      : {
          key,
          read: guessCustom(
            words,
            targets,
            this.moment(saveId, state.meta.currentYear).lines.length > 0,
          ),
          ok: false,
        };
    this.reads.set(saveId, got);
    return got;
  }

  /**
   * Turns a reading into one engine action. A match whose target doesn't exist
   * (a stat, place or card path the reader made up) is done as an own deed instead.
   */
  private plan(
    saveId: string,
    state: GameState,
    read: CustomRead,
    words: string,
    id: string,
  ): Plan {
    if (read.kind === 'refuse') return { kind: 'refused', reason: read.note || DEFAULT_REFUSAL };
    const rules = this.lore.rules;
    const targets = customTargets(state, this.lore);
    const target = read.target.trim().toLowerCase();
    const byKeyOrName = <T extends { name: string }>(xs: T[], k: (x: T) => string) =>
      xs.find((x) => k(x).toLowerCase() === target || x.name.toLowerCase() === target);
    if (read.kind === 'match') {
      switch (read.match) {
        case 'rest':
          return { kind: 'match', action: { id, kind: 'rest' }, label: 'Rest' };
        case 'work':
          return { kind: 'match', action: { id, kind: 'work' }, label: 'Work' };
        case 'train_stat': {
          const s = byKeyOrName(targets.stats, (x) => x.key);
          if (s)
            return {
              kind: 'match',
              action: { id, kind: 'train_stat', stat: s.key },
              label: `Train ${s.name}`,
            };
          break;
        }
        case 'travel': {
          const p = byKeyOrName(targets.places, (x) => x.id);
          if (p)
            return {
              kind: 'match',
              action: { id, kind: 'travel', placeId: p.id },
              label: `Travel to ${p.name}`,
            };
          break;
        }
        case 'lead': {
          const l = targets.pursuits.leads.find(
            (x) => x.id === target || x.name.toLowerCase() === target,
          );
          if (l)
            return {
              kind: 'match',
              action: { id, kind: 'year_pick', optionId: l.optionId },
              label: `Lead: ${l.name}, ${l.next}`,
            };
          break;
        }
        case 'year_option': {
          const o = byKeyOrName(targets.options, (x) => x.id);
          if (o)
            return {
              kind: 'match',
              action: { id, kind: 'year_pick', optionId: o.id },
              label: `This year's path: ${o.name}`,
            };
          break;
        }
      }
    }
    const known = rules.stats.some((s) => s.key === read.attribute);
    // A follow-up only counts while a moment is going on, and only so many in a row.
    const m = this.moment(saveId, state.meta.currentYear);
    // Leads and topics (D100): only ids the engine listed; anything else is dropped.
    const ps = targets.pursuits;
    const seekId = read.seek.trim().toLowerCase();
    const seek =
      seekId === SEEK_UNKNOWN ? SEEK_UNKNOWN : (ps.seek.find((s) => s.id === seekId) ?? null);
    // The engine's keyword match backs up a reading that missed a listed topic (Dave's playtest).
    const topicId = read.topic.trim().toLowerCase() || (matchTopic(words, ps)?.id ?? '');
    const learn = ps.topics.find((t) => t.id === topicId) ?? null;
    const topic = learn?.id ?? ps.known.find((k) => k.id === topicId)?.id ?? null;
    // Looking for a lead is a deed of its own, never part of a moment.
    const continues =
      read.continues &&
      !(seek && seek !== SEEK_UNKNOWN) &&
      m.lines.length > 0 &&
      m.followUps < rules.deeds.followUps;
    const again = Boolean(learn && continues && m.topics.includes(learn.id));
    const action = {
      id,
      kind: 'own_deed' as const,
      text: words,
      size: read.size,
      continues,
      seek: seek === SEEK_UNKNOWN ? SEEK_UNKNOWN : (seek?.id ?? null),
      topic,
      again,
      intent: {
        attribute: known ? read.attribute : rules.stats[0]!.key,
        boldness: read.boldness,
        shift: read.shift,
        note: read.note,
        traits: read.traits,
        situations: read.situations,
        earns: read.earns,
        risky: read.risky,
        roll: read.roll,
      },
    };
    // Finding a lead or learning something new always rolls: the odds card shows it too.
    const must = pursuitRolls(state, this.lore.yearContent, action);
    if (must !== null) action.intent.roll = must;
    const what =
      seek && seek !== SEEK_UNKNOWN
        ? `, looking for ${seek.name}`
        : learn
          ? `, asking about ${learn.about ?? 'what they know'}`
          : '';
    return {
      kind: 'deed',
      action,
      label: `${continues ? 'In the same moment' : `Own deed, ${rules.deeds.sizes[read.size].name}`}${what}`,
    };
  }

  /** Why the engine would refuse the action now, trying it on a copy. Nothing is saved. */
  private blocked(state: GameState, action: ActionRequest): string | null {
    const r = resolveAction(state, action, this.lore.rules, {
      allowDebug: false,
      content: this.lore.yearContent,
    });
    return r.outcome.result === 'rejected' ? r.outcome.reason : null;
  }

  private months(state: GameState, action: ActionRequest): number {
    if (action.kind === 'own_deed')
      return action.continues ? 0 : this.lore.rules.deeds.sizes[action.size].months;
    if (action.kind === 'year_pick') return 0;
    const r = resolveAction(state, action, this.lore.rules, {
      allowDebug: false,
      content: this.lore.yearContent,
    });
    return r.outcome.result === 'rejected'
      ? (this.lore.rules.timeCosts[action.kind] ?? 0)
      : r.outcome.monthsUsed;
  }

  /** An own deed's odds card: exactly a scene beat's (D44). Null for other actions. */
  private deedOdds(
    state: GameState,
    action: ActionRequest,
    words: string,
  ): CustomPreviewView['odds'] {
    if (action.kind !== 'own_deed') return null;
    const scene = deedScene(state, this.lore.rules);
    return oddsView(this.lore, state, scene, words, deedSceneIntent(action.intent), false);
  }

  /** What typed words would do, before anything is spent: the card with Do it and Change. */
  async preview(saveId: string, actionId: string, text: string): Promise<CustomPreviewView> {
    const words = text.trim().slice(0, 600);
    if (!words) throw new Error('Write what you do.');
    const state = this.deps.store.loadState(saveId);
    if (state.character.scene) throw new Error("This year's scene is open: answer it there.");
    const { read, ok } = await this.read(saveId, actionId, state, words);
    const p = this.plan(saveId, state, read, words, actionId);
    const source = ok ? 'ai' : 'plain';
    if (p.kind === 'refused')
      return {
        text: words,
        kind: 'refused',
        label: 'Not possible',
        months: 0,
        note: p.reason,
        blocked: null,
        odds: null,
        caps: null,
        source,
      };
    const a = p.action;
    const deed = a.kind === 'own_deed' ? a : null;
    const size = deed ? this.lore.rules.deeds.sizes[deed.size] : null;
    return {
      text: words,
      kind: p.kind,
      label: p.label,
      months: this.months(state, a),
      note: read.note,
      blocked: this.blocked(state, a),
      odds: this.deedOdds(state, a, words),
      caps:
        deed && size
          ? {
              stats: size.stats,
              gold: deed.intent.earns ? size.gold : 0,
              healthPct: deed.intent.risky ? size.healthPct : 0,
              earns: deed.intent.earns,
              risky: deed.intent.risky,
            }
          : null,
      source,
    };
  }

  /** Does what the typed words were read as. Two calls with the same id share one run. */
  act(saveId: string, actionId: string, text: string, tell = true): Promise<CustomDoneView> {
    return once(this.running, `custom:${actionId}`, () => this.run(saveId, actionId, text, tell));
  }

  /**
   * With `tell` false (D99) the action is only done and saved, so the roll window can
   * land at once; the same call again with `tell` true then writes the story.
   */
  private async run(
    saveId: string,
    actionId: string,
    text: string,
    tell: boolean,
  ): Promise<CustomDoneView> {
    const words = text.trim().slice(0, 600);
    if (!words) throw new Error('Write what you do.');
    const store = this.deps.store;
    // A retry of an action already saved: only tell the story if a crash cut it off.
    if (store.getAction(actionId)) {
      if (tell) return this.finish(saveId, actionId);
      const stored = store.getAction(actionId)!.outcome;
      return { refused: null, opensScene: false, note: null, rolled: rollResult(stored) };
    }
    const state = store.loadState(saveId);
    if (state.character.scene) throw new Error("This year's scene is open: answer it there.");
    const { read } = await this.read(saveId, actionId, state, words);
    const p = this.plan(saveId, state, read, words, actionId);
    if (p.kind === 'refused')
      return { refused: p.reason, opensScene: false, note: null, rolled: null };
    const odds = this.deedOdds(state, p.action, words);
    const done = this.deps.perform(saveId, p.action, (outcome) => [
      // The player's own words are saved with the action, never one without the other.
      {
        year: state.meta.currentYear,
        age: state.character.age,
        actionId: null,
        kind: 'scene',
        summary: words.slice(0, 600),
        importance: 1,
        data: {
          job: 'custom',
          forAction: actionId,
          text: words,
          read: p.label,
          continues: p.action.kind === 'own_deed' && p.action.continues,
          topic: p.action.kind === 'own_deed' ? p.action.topic : null,
          ...this.rollData(outcome, p.action, odds),
        },
      },
    ]);
    if (done.outcome.result === 'rejected') throw new Error(done.outcome.reason ?? 'Rejected');
    // A card path picked in words opens its scene, which tells its own story.
    if (p.action.kind === 'year_pick')
      return { refused: null, opensScene: true, note: null, rolled: null };
    if (!tell)
      return { refused: null, opensScene: false, note: null, rolled: rollResult(done.outcome) };
    const note = await this.narrate(saveId, done.state, actionId, words, p.label, done.outcome);
    return { refused: null, opensScene: false, note, rolled: rollResult(done.outcome) };
  }

  /** The roll line under the player's words, for an own deed: outcome, check and modifiers. */
  private rollData(
    outcome: ActionOutcome,
    action: ActionRequest,
    odds: CustomPreviewView['odds'],
  ): Record<string, unknown> {
    if (action.kind !== 'own_deed' || outcome.beatStep === undefined) return {};
    const roll = outcome.rolls[0];
    if (!roll) return { outcome: 'done', roll: null, check: 'no roll needed', mods: [] };
    return {
      outcome: OUTCOME_STEPS[outcome.beatStep],
      roll: roll ? `${roll.expression}: ${roll.total}` : null,
      check: odds ? `${odds.attribute}, ${odds.boldness}` : null,
      mods: odds?.mods ?? [],
    };
  }

  /**
   * Narrates a typed action and stores it. Returns a note when the narrator was
   * unavailable. An own deed's story also returns the memory of its moment (D87).
   */
  private async narrate(
    saveId: string,
    state: GameState,
    actionId: string,
    words: string,
    label: string,
    outcome: ActionOutcome,
  ): Promise<string | null> {
    const deed = outcome.kind === 'own_deed';
    const year = state.meta.currentYear;
    const run = this.deedRun(this.deps.store.eventLog(saveId), actionId);
    const input = {
      cachedPrefix: buildFixedPrefix(this.lore),
      prompt: buildCustomStoryPrompt(
        state,
        this.lore.realms,
        seedLine(state, this.lore),
        label,
        words,
        outcome.plainSummary,
        this.moment(saveId, year, actionId).lines,
        this.deps.wordCaps().normal,
        {
          remembered: this.remembered(
            saveId,
            year,
            run.map((e) => String(e.data.forAction)),
          ),
          threads: this.threadsFor(saveId, year, run[0] ? String(run[0].data.forAction) : actionId),
          closing: deed ? `${DEED_CLOSING_RULES}\n${THREAD_RULES}` : undefined,
          knowledge: this.lore.yearContent.rewards.knowledge,
        },
      ),
    };
    const ctx = { saveId, actionId, costLimitUsd: state.meta.costLimitUsd };
    let closing: StoryClosing | null = null;
    const r = deed
      ? await this.deps.ai.run(
          'scene_narration',
          { ...input, schemaName: CUSTOM_DEED_STORY_SCHEMA_NAME, schema: CustomDeedStorySchema },
          ctx,
        )
      : await this.deps.ai.run(
          'scene_narration',
          { ...input, schemaName: CUSTOM_STORY_SCHEMA_NAME, schema: CustomStorySchema },
          ctx,
        );
    if (r.ok && 'closing' in r.value)
      closing = (r.value as { closing: StoryClosing | null }).closing;
    if (r.ok)
      this.deps.store.appendEvent(saveId, {
        year,
        age: state.character.age,
        actionId: null,
        kind: 'scene',
        summary: r.value.narration.slice(0, 600),
        importance: 1,
        data: { job: 'custom_story', forAction: actionId, text: r.value.narration },
      });
    if (deed) await this.closeDeed(saveId, state, actionId, closing, r.ok);
    return r.ok ? null : r.detail;
  }

  /**
   * Saves the memory of a typed deed's moment (D87), the way the scene closer does for
   * scenes (D85): from the story's closing, else a cheap fallback call over the moment's
   * text, else the engine's own lines. One memory per moment, keyed by the deed that
   * opened it; each follow-up rewrites it. Importance is the engine's highest score in
   * the moment (D66), never the AI's. `closing` undefined means "look for a recorded one".
   */
  private async closeDeed(
    saveId: string,
    state: GameState,
    actionId: string,
    closing: StoryClosing | null | undefined,
    /** False when the story itself never arrived: no second call, the engine's lines do (D101). */
    told = true,
  ): Promise<void> {
    const store = this.deps.store;
    const log = store.eventLog(saveId);
    const run = this.deedRun(log, actionId);
    if (!run.length) return;
    const ids = run.map((e) => String(e.data.forAction));
    const opening = ids[0]!;
    const kept = store.memory(saveId, opening);
    // Already written for this action, or a later follow-up already covers it.
    // Only a story told at last replaces the engine's own lines (D101).
    const late = kept?.through === actionId && kept.source === 'plain' && closing !== undefined;
    if (kept?.through && !late && ids.indexOf(kept.through) >= ids.indexOf(actionId)) return;
    if (closing === undefined) {
      const recorded = store.recordedAiResponse(actionId, 'scene_narration');
      let parsed: unknown;
      try {
        parsed = recorded ? JSON.parse(recorded) : null;
      } catch {
        parsed = null;
      }
      const got = CustomDeedStorySchema.safeParse(parsed);
      closing = got.success ? got.data.closing : null;
    }
    const lines = ids.flatMap((id) => {
      const e = log.find((x) => x.kind === 'action' && x.actionId === id);
      return e ? [e] : [];
    });
    const facts = lines.map((e) => e.summary).join(' ');
    let source: 'closer' | 'fallback' | 'plain' = 'closer';
    if (!closing && !told) {
      closing = plainClosing(facts, String(run[0]!.data.text ?? 'an own deed'));
      source = 'plain';
    }
    if (!closing) {
      const story = run.map((e) => {
        const told = log.find(
          (x) => x.data.job === 'custom_story' && x.data.forAction === e.data.forAction,
        );
        return `Player: "${String(e.data.text ?? '').slice(0, 300)}"${told ? `\n${String(told.data.text ?? told.summary)}` : ''}`;
      });
      const r = await this.deps.ai.run(
        'scene_closer_fallback',
        {
          cachedPrefix: buildFixedPrefix(this.lore),
          prompt: buildClosingPrompt(
            state.character.name,
            'an own deed',
            facts,
            story,
            this.threadsFor(saveId, run[0]!.year, opening),
          ),
          schemaName: SCENE_CLOSING_SCHEMA_NAME,
          schema: StoryClosingSchema,
        },
        { saveId, actionId, costLimitUsd: state.meta.costLimitUsd },
      );
      closing = r.ok ? r.value : plainClosing(facts, String(run[0]!.data.text ?? 'an own deed'));
      source = r.ok ? 'fallback' : 'plain';
    }
    const importance = Math.max(
      this.lore.rules.importance.default,
      ...lines.map((e) => e.importance),
    );
    // Loose ends (D91): a deed can open one and settle the ones it was sent.
    applyThreads(
      store,
      saveId,
      closing,
      {
        openedBy: opening,
        closedBy: actionId,
        from: 'deed',
        optionId: 'own_deed',
        year: run[0]!.year,
        age: run[0]!.age,
        importance,
      },
      this.lore.rules.threads,
    );
    store.putMemory(saveId, {
      ...closing,
      actionId: opening,
      kind: 'deed',
      through: actionId,
      year: run[0]!.year,
      age: run[0]!.age,
      optionId: 'own_deed',
      importance,
      source,
      known: 'player',
    });
  }

  /**
   * The "Open threads" block for a typed action's prompts (D91), leaving out the thread
   * its own moment opened (the moment is already in the prompt).
   */
  private threadsFor(saveId: string, year: number, opening: string): string {
    const open = openThreads(this.deps.store.threads(saveId), year, this.lore.rules.threads);
    return threadsBlock(open.filter((t) => t.openedBy !== opening));
  }

  /** After a crash between saving and narrating, a retry tells the missing story. */
  private async finish(saveId: string, actionId: string): Promise<CustomDoneView> {
    const store = this.deps.store;
    const log = store.eventLog(saveId);
    const line = log.find((e) => e.data.job === 'custom' && e.data.forAction === actionId);
    const told = log.some((e) => e.data.job === 'custom_story' && e.data.forAction === actionId);
    const stored = store.getAction(actionId)!;
    // The story is there; a deed's memory may not be (D87).
    if (line && told && stored.outcome.kind === 'own_deed')
      await this.closeDeed(saveId, store.loadState(saveId), actionId, undefined);
    if (!line || told || stored.outcome.kind === 'year_pick')
      return { refused: null, opensScene: false, note: null, rolled: null };
    const note = await this.narrate(
      saveId,
      store.loadState(saveId),
      actionId,
      String(line.data.text ?? ''),
      String(line.data.read ?? ''),
      stored.outcome,
    );
    return { refused: null, opensScene: false, note, rolled: rollResult(stored.outcome) };
  }
}
