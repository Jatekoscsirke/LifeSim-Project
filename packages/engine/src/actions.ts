/**
 * Deterministic action resolution: validate, roll, apply. No I/O, no AI.
 * The same state, action and seed always produce the same outcome.
 */
import {
  DEBUG_KINDS,
  OUTCOME_STEPS,
  Rng,
  type ActionOutcome,
  type ActionRequest,
  type AppliedChange,
  type DeathCause,
  type GameState,
  type Ruleset,
  type YearContent,
  type YearOptionDef,
} from '@hollow/shared';
import { ageOneYear, endLife, heavyHit, takeToDeathbed } from './ageing';
import { applyDebugSet } from './debug';
import { applyEffects, passiveModifier } from './effects';
import { beatEvents, finishScene, fitIntent, hintNote, resolveBeat, startScene } from './scenes';
import { fadeLeads, findOption, leadForCard, parseLeadOption } from './rewards';
import { hearHint, pursuitProblem, pursuitRolls, pursuits, realizePursuit } from './pursuits';
import { buildYearCard, fadePaths, growPath, ineligibleReason, pathRank } from './yearcard';
import { growSeeds, seedMonths, seedRest, seedWorkPay } from './seeds';
import { deedGains, deedGrowthBeat, deedScene, deedSceneIntent } from './deeds';
import {
  bandGain,
  findPath,
  physicalAttributes,
  trainWayOf,
  wayBlockReason,
  workWayOf,
  yearWork,
} from './ways';

export interface Resolution {
  state: GameState;
  outcome: ActionOutcome;
}

export interface ResolveOptions {
  /** Development builds allow debug actions; release builds do not. */
  allowDebug: boolean;
  /** Year-card content from the lore (D31). Without it no card is built. */
  content?: YearContent;
}

function reject(state: GameState, action: ActionRequest, reason: string): Resolution {
  return {
    state,
    outcome: {
      actionId: action.id,
      kind: action.kind,
      result: 'rejected',
      reason,
      monthsUsed: 0,
      rolls: [],
      changes: [],
      plainSummary: reason,
    },
  };
}

/** Words for the age-gate message. */
const ACTIVITY_WORDS: Record<string, string> = {
  train_stat: 'Training',
  'train_stat:practise': 'Practice',
  'train_stat:drill': 'Drilling hard',
  'train_stat:teacher': 'Training with a teacher',
  train_path: 'Studying a path',
  work: 'Working',
  'work:odd_jobs': 'Odd jobs',
  'work:labour': 'Hard labour',
  'work:trade': 'Working a trade',
  travel: 'Travelling to another settlement',
  travel_realm: 'Travelling to another realm',
  own_deed: 'A deed of your own',
};

/**
 * The rule key for an action: its kind, plus its way for the ways to rest, work and
 * train ("work:labour"), and travel to another realm, which has its own age gate and
 * time cost.
 */
export function ruleKey(state: GameState, action: ActionRequest, rules: Ruleset): string {
  if (action.kind === 'rest' && action.way === 'quiet_season') return 'rest:quiet_season';
  if (action.kind === 'train_stat') return `train_stat:${trainWayOf(state, action, rules)}`;
  if (action.kind === 'work') return `work:${workWayOf(state, action, rules)}`;
  if (action.kind === 'travel') {
    const to = state.places[action.placeId];
    const here = state.character.locationId ? state.places[state.character.locationId] : undefined;
    if (to && here && to.regionId !== here.regionId) return 'travel_realm';
  }
  return action.kind;
}

/** Why the character is too young for an action, or null. */
export function ageGateReason(
  state: GameState,
  action: ActionRequest,
  rules: Ruleset,
): string | null {
  const key = ruleKey(state, action, rules);
  const minAge = rules.ageGates[key] ?? rules.ageGates[action.kind];
  if (minAge === undefined || state.character.age >= minAge) return null;
  return `${ACTIVITY_WORDS[key] ?? 'This'} is possible from age ${minAge} (you are ${state.character.age}).`;
}

/** "1 month", "3 months". */
export function monthWords(n: number): string {
  return n === 1 ? '1 month' : `${n} months`;
}

/** How many months an action of this cost would run past the end of this year (D84). */
export function carryMonths(state: GameState, cost: number): number {
  return Math.max(0, cost - state.meta.monthsLeft);
}

/**
 * Why an action that runs into next year can't start, or null (D84): only one thing
 * can run on at a time, and it must leave the next year at least one month of its own.
 */
export function carryBlockReason(state: GameState, cost: number, rules: Ruleset): string | null {
  const carry = state.character.carry;
  if (carry && carry.fromYear === state.meta.currentYear)
    return `${carry.label} already runs into next year.`;
  if (carryMonths(state, cost) >= rules.monthsPerYear)
    return `Too long: needs ${cost} months, ${state.meta.monthsLeft} left this year.`;
  return null;
}

/** The player's words for an action that runs into next year, as the Actions tab names it. */
export function carryLabel(
  state: GameState,
  action: ActionRequest,
  rules: Ruleset,
  content: YearContent | undefined,
): string {
  switch (action.kind) {
    case 'rest':
      return action.way === 'quiet_season' ? 'A quiet season' : 'Rest';
    case 'train_stat': {
      const way = trainWayOf(state, action, rules);
      const name = rules.stats.find((s) => s.key === action.stat)?.name ?? action.stat;
      const words =
        way === 'practise' ? 'Practise' : way === 'teacher' ? 'Pay a teacher' : 'Drill hard';
      return `${words}: ${name}`;
    }
    case 'train_path':
      return `Study ${findPath(content, action.path)?.name ?? action.path}`;
    case 'work': {
      const way = workWayOf(state, action, rules);
      if (way === 'odd_jobs') return 'Odd jobs';
      if (way === 'labour') return 'Hard labour';
      return findPath(content, action.path!)?.work ?? 'Your trade';
    }
    case 'travel':
      return `The journey to ${state.places[action.placeId]?.name ?? 'another place'}`;
    case 'own_deed':
      return `Your own deed (${rules.deeds.sizes[action.size].name})`;
    default:
      return 'What you started';
  }
}

/** Each repeat of an activity in the same year gives less: 1, 0.6, 0.36, ... (rules.yaml) */
export function diminishingFactor(repeats: number, rules: Ruleset): number {
  return Math.pow(rules.activities.repeatFactor, repeats);
}

/**
 * Turns the calendar one year: age and year up, months refilled, timed conditions
 * count down, paths and leads fade, and the new year card is built. Used by Age Up
 * and by the debug panel's quiet years (D63). Returns the summary.
 */
export function startNewYear(
  next: GameState,
  content: YearContent | undefined,
  rules: Ruleset,
  rngId: string,
  changes: AppliedChange[],
): string {
  let summary: string;
  const n = next.character;
  const beforeAge = n.age;
  const beforeYear = next.meta.currentYear;
  // What ran on from the year that is ending takes its months from the new one (D84);
  // a record from an older year has been paid and goes.
  const owed = n.carry && n.carry.fromYear === beforeYear ? n.carry : null;
  if (n.carry && !owed) {
    changes.push({ path: 'character.carry', before: n.carry, after: null });
    n.carry = null;
  }
  n.age += 1;
  next.meta.currentYear += 1;
  next.meta.monthsLeft = Math.max(1, rules.monthsPerYear - (owed?.months ?? 0));
  next.activityCounts = {};
  changes.push({ path: 'character.age', before: beforeAge, after: n.age });
  changes.push({ path: 'meta.currentYear', before: beforeYear, after: next.meta.currentYear });
  // Timed conditions count down.
  const expired = n.conditions.filter((x) => x.remainingYears === 1).map((x) => x.id);
  n.conditions = n.conditions
    .filter((x) => x.remainingYears !== 1)
    .map((x) => (x.remainingYears === null ? x : { ...x, remainingYears: x.remainingYears - 1 }));
  for (const id of expired)
    changes.push({ path: `character.conditions.${id}`, before: 'active', after: null });
  summary = `Age ${n.age}. A new year begins.`;
  if (owed)
    summary += ` ${monthWords(owed.months)} of it ${owed.months === 1 ? 'goes' : 'go'} to finishing what you started: ${owed.label}.`;
  if (content) {
    for (const f of fadePaths(n.paths, n.age, content))
      changes.push({ path: `character.paths.${f.id}.rank`, before: f.before, after: f.after });
    const faded = fadeLeads(n, content, next.meta.currentYear, changes);
    if (faded.length) summary += ` Faded: ${faded.join(', ')}.`;
    const cardRng = Rng.stream(next.meta.seed, 'yearcard', rngId);
    n.yearCard = buildYearCard(next, content, cardRng);
    // An open lead always gets its own slot (D46).
    const leadId = n.yearCard ? leadForCard(next, content) : null;
    if (n.yearCard && leadId)
      n.yearCard = {
        ...n.yearCard,
        optionIds: [...n.yearCard.optionIds, leadId],
        leadOptionId: leadId,
      };
    changes.push({
      path: 'character.yearCard',
      before: null,
      after: n.yearCard?.optionIds ?? null,
    });
  }
  return summary;
}

/** Actions whose spent months can end the year on their own (when the last month goes). */
const ROLLOVER_KINDS: readonly string[] = [
  'rest',
  'train_stat',
  'train_path',
  'work',
  'travel',
  'own_deed',
  'scene_reply',
  'scene_leave',
];

/**
 * Ends the year and starts the next: an unfinished scene ends as a walk-away, the year's
 * wear and work streak are counted, the new year begins, and the body ages (D67).
 * Used by "Let the year pass" and when an action spends the last month. Debug quiet
 * years use startNewYear alone and skip all of this on purpose (D63).
 */
function endYear(
  start: GameState,
  rules: Ruleset,
  opts: ResolveOptions,
  rngId: string,
  changes: AppliedChange[],
): { state: GameState; summary: string } {
  let next = structuredClone(start);
  let closed = '';
  if (opts.content && next.character.scene) {
    // An unfinished scene ends as if the player walked away.
    const sceneRng = Rng.stream(start.meta.seed, 'scene_close', rngId);
    const end = finishScene(next, opts.content, rules, sceneRng, changes, true);
    if (end.healthLoss > 0) {
      const r = applyEffects(next, [{ type: 'health_change', amount: -end.healthLoss }], rules);
      next = r.state;
      changes.push(...r.changes);
    }
    closed = `${end.summary} `;
    if (!next.character.alive) return { state: next, summary: closed.trim() };
  }
  // What the year that is ending held, for its wear (D67): read before the new year resets it.
  const lived = {
    worked: (next.activityCounts['work:labour'] ?? 0) > 0,
    pickedId: next.character.yearCard?.pickedId ?? null,
  };
  const work = yearWork(next.activityCounts);
  const summary = closed + startNewYear(next, opts.content, rules, rngId, changes);
  // Years in a row in the same work, for seeds that tire of routine (D73); switching resets it.
  const workBefore = next.character.workYears;
  const wayBefore = next.character.workWay;
  next.character.workYears = work === null ? 0 : work === wayBefore ? workBefore + 1 : 1;
  if (work !== null) next.character.workWay = work;
  if (workBefore !== next.character.workYears)
    changes.push({
      path: 'character.workYears',
      before: workBefore,
      after: next.character.workYears,
    });
  if (wayBefore !== next.character.workWay)
    changes.push({ path: 'character.workWay', before: wayBefore, after: next.character.workWay });
  const ageRng = Rng.stream(start.meta.seed, 'ageing', rngId);
  // An old-age death waits for the last moment (D70).
  if (ageOneYear(next, lived, rules, opts.content, ageRng, changes)) takeToDeathbed(next, changes);
  return { state: next, summary };
}

/**
 * Starts the scene for a picked option and marks the pick on the card. An instant
 * year plays itself. Null when the option has no scene. Shared by the year pick
 * and the debug panel's forced option.
 */
function beginPick(
  state: GameState,
  content: YearContent,
  rules: Ruleset,
  o: YearOptionDef,
  rng: Rng,
  changes: AppliedChange[],
  rolls: ActionOutcome['rolls'],
): { state: GameState; summary: string; result: ActionOutcome['result'] } | null {
  const card = state.character.yearCard!;
  let next: GameState;
  let summary: string;
  let result: ActionOutcome['result'] = 'success';
  const apply = (effects: Parameters<typeof applyEffects>[1]) => {
    const r = applyEffects(next, effects, rules);
    next = r.state;
    changes.push(...r.changes);
  };
  const scene = startScene(state, content, o, rng);
  if (!scene) return null;
  next = structuredClone(state);
  const n = next.character;
  n.yearCard = { ...card, pickedId: o.id };
  n.yearPicks.push({ age: n.age, optionId: o.id });
  n.scene = scene;
  changes.push({ path: 'character.yearCard.pickedId', before: null, after: o.id });
  changes.push({ path: 'character.scene', before: null, after: o.id });
  const foe = scene.plan.find((p) => p.foe)?.foe;
  summary = `This year: ${o.name}. ${scene.plan[0]!.label}${foe ? ` (${foe})` : ''}.`;
  // An instant year plays itself (D46): one steady try with the best-suited attribute.
  if (scene.size === 'instant') {
    const beat = scene.plan[0]!;
    const best = [...beat.attributes].sort(
      (a, b) => (n.stats[b] ?? 0) - (n.stats[a] ?? 0) || a.localeCompare(b),
    )[0]!;
    const r = resolveBeat(
      next,
      content,
      rules,
      scene,
      '',
      {
        attribute: best,
        boldness: 'steady',
        possible: true,
        shift: 0,
        note: '',
        traits: [],
        certain: false,
        aims: [],
        pursuesHint: false,
        situations: [],
      },
      rng,
    );
    rolls.push({
      label: `${beat.label} (${r.attribute})`,
      expression: `1d20+${r.bonus} vs ${r.target}`,
      total: (r.roll ?? 0) + r.bonus,
    });
    n.scene!.results.push(r);
    const end = finishScene(next, content, rules, rng, changes, false);
    if (end.healthLoss > 0) apply([{ type: 'health_change', amount: -end.healthLoss }]);
    summary = end.summary;
    result = end.step >= 3 ? 'success' : end.step === 2 ? 'partial' : 'failure';
  }
  return { state: next, summary, result };
}

export function resolveAction(
  state: GameState,
  action: ActionRequest,
  rules: Ruleset,
  opts: ResolveOptions,
): Resolution {
  const c = state.character;
  if (!c.alive) return reject(state, action, 'The character is dead.');
  if (state.meta.endedAt) return reject(state, action, 'This life has ended.');

  // On the deathbed only the last moment remains (debug changes still work).
  if (c.deathbed && action.kind !== 'last_moment' && !DEBUG_KINDS.includes(action.kind))
    return reject(state, action, 'Your last moment has come.');
  if (!c.deathbed && action.kind === 'last_moment')
    return reject(state, action, 'This is not your last moment.');

  const tooYoung = ageGateReason(state, action, rules);
  if (tooYoung) return reject(state, action, tooYoung);
  const cannot = wayBlockReason(state, action, rules, opts.content);
  if (cannot) return reject(state, action, cannot);

  const rng = Rng.stream(state.meta.seed, `action:${action.kind}`, action.id);
  const key = ruleKey(state, action, rules);
  // An own deed's months come from its size (D75); every other action's from timeCosts.
  const cost =
    action.kind === 'own_deed'
      ? action.continues
        ? 0
        : rules.deeds.sizes[action.size].months
      : (rules.timeCosts[key] ?? rules.timeCosts[action.kind] ?? 0);
  const free = ['age_up', 'year_pick', 'scene_reply', 'scene_leave', 'last_moment'].includes(
    action.kind,
  );
  // Longer than the months left: it runs on into next year (D84), unless that can't be.
  const carries = free ? 0 : carryMonths(state, cost);
  if (carries > 0) {
    const cannot = carryBlockReason(state, cost, rules);
    if (cannot) return reject(state, action, cannot);
  }

  const rolls: ActionOutcome['rolls'] = [];
  let next = state;
  const changes: AppliedChange[] = [];
  let result: ActionOutcome['result'] = 'success';
  let summary = '';
  /** A scene reply's beat result, kept on the outcome so nothing has to parse the summary. */
  let beatStep: number | undefined;
  let beatRoll: { roll: number; bonus: number; target: number } | undefined;
  /** Set when the cause of a death is known where it happens (old age). */
  let deathCause: DeathCause | null = null;

  const apply = (effects: Parameters<typeof applyEffects>[1]) => {
    const r = applyEffects(next, effects, rules);
    next = r.state;
    changes.push(...r.changes);
  };
  const spendTime = (months: number) => {
    if (months <= 0) return;
    const before = next.meta.monthsLeft;
    next = structuredClone(next);
    next.meta.monthsLeft = Math.max(0, before - months);
    changes.push({ path: 'meta.monthsLeft', before, after: next.meta.monthsLeft });
  };
  const countActivity = (key: string): number => {
    const repeats = next.activityCounts[key] ?? 0;
    next = structuredClone(next);
    next.activityCounts[key] = repeats + 1;
    return repeats;
  };

  switch (action.kind) {
    case 'age_up': {
      // "Let the year pass": unused months become one quiet rest, then the year ends.
      next = structuredClone(state);
      const unused = next.meta.monthsLeft;
      let rested = '';
      if (unused > 0) {
        const roll = rng.roll(rules.activities.quietRestRoll);
        rolls.push({ label: 'quiet rest', expression: roll.expression, total: roll.total });
        const heal = Math.max(
          0,
          Math.round(passiveModifier(next, 'healing_rate', roll.total)) +
            Math.floor(unused / rules.activities.quietRestPer),
        );
        if (heal > 0) apply([{ type: 'health_change', amount: heal }]);
        rested =
          heal > 0
            ? `The rest of the year passes quietly; you recover ${heal} health. `
            : 'The rest of the year passes quietly. ';
      }
      const ended = endYear(next, rules, opts, action.id, changes);
      next = ended.state;
      summary = rested + ended.summary;
      break;
    }
    case 'last_moment': {
      next = structuredClone(state);
      const words = action.words?.trim() || null;
      endLife(next, 'old_age', rules, opts.content, null, changes, {
        facing: action.facing,
        words,
      });
      summary = words ? `"${words}"` : '';
      deathCause = 'old_age';
      break;
    }
    case 'year_pick': {
      const content = opts.content;
      const card = state.character.yearCard;
      if (!content || !card || card.year !== state.meta.currentYear)
        return reject(state, action, 'There is no year card this year.');
      if (card.pickedId) {
        const lead = parseLeadOption(content, action.optionId)?.lead;
        return reject(
          state,
          action,
          lead
            ? `You have already chosen this year's path. Follow ${lead.name} from next year's card.`
            : 'You have already chosen this year.',
        );
      }
      // Any open lead's next step can be picked, on the card or not (D100: typed in words).
      const leadStep = pursuits(state, content).leads.some((l) => l.optionId === action.optionId);
      if (!card.optionIds.includes(action.optionId) && !leadStep)
        return reject(state, action, "That option is not on this year's card.");
      const o = findOption(content, action.optionId);
      if (!o) return reject(state, action, 'That option no longer exists.');
      const why = ineligibleReason(state, content, o);
      if (why) return reject(state, action, `You can't do that now (${why}).`);
      const begun = beginPick(state, content, rules, o, rng, changes, rolls);
      if (!begun) return reject(state, action, 'That option has no scene yet.');
      ({ state: next, summary, result } = begun);
      hearHint(next, changes);
      break;
    }
    case 'scene_reply': {
      const content = opts.content;
      const scene = state.character.scene;
      if (!content || !scene) return reject(state, action, 'There is no scene to answer.');
      next = structuredClone(state);
      const n = next.character;
      const intent = fitIntent(scene, action.intent);
      const r = resolveBeat(state, content, rules, scene, action.text, intent, rng);
      rolls.push({
        label: `${scene.plan[scene.results.length]!.label} (${r.attribute})`,
        expression:
          r.roll !== null
            ? `1d20+${r.bonus} vs ${r.target}`
            : r.possible
              ? 'certain'
              : 'impossible',
        total: r.roll === null ? 0 : r.roll + r.bonus,
      });
      n.scene!.results.push(r);
      beatStep = r.step;
      if (r.roll !== null) beatRoll = { roll: r.roll, bonus: r.bonus, target: r.target };
      // Seed traits (D73): growth on a risky rolled beat, and months a downside costs.
      const beat = scene.plan[scene.results.length]!;
      growSeeds(next, content, beat, r.roll !== null, r.mods, intent.situations ?? [], changes);
      const lost = Math.min(next.meta.monthsLeft, seedMonths(r.mods, content));
      if (lost > 0) {
        changes.push({
          path: 'meta.monthsLeft',
          before: next.meta.monthsLeft,
          after: next.meta.monthsLeft - lost,
        });
        next.meta.monthsLeft -= lost;
      }
      // What the reply aimed at becomes real as the beat happens (D46).
      const found = r.possible
        ? beatEvents(next, content, intent.aims, intent.pursuesHint, r.step, rng, changes)
        : [];
      changes.push({
        path: 'character.scene.results',
        before: scene.results.length,
        after: n.scene!.results.length,
      });
      result = r.step >= 3 ? 'success' : r.step === 2 ? 'partial' : 'failure';
      const beatWord = OUTCOME_STEPS[r.step]!;
      summary = `${scene.plan[scene.results.length]!.label}: ${beatWord}.`;
      const ending = n.scene!.results.length >= n.scene!.plan.length;
      // The scene's closing summary lists everything gained, so mid-scene finds are told here.
      if (!ending && found.length) summary += ` ${found.join(' ')}`;
      // Going after the hint always gets an answer in the story, even a refusal (D97).
      const asked = r.possible ? hintNote(state, next, intent.pursuesHint, r.step) : null;
      if (asked) summary += ` ${asked}`;
      if (ending) {
        const end = finishScene(next, content, rules, rng, changes, false);
        if (end.healthLoss > 0) apply([{ type: 'health_change', amount: -end.healthLoss }]);
        summary += ` ${end.summary}`;
        result = end.step >= 3 ? 'success' : end.step === 2 ? 'partial' : 'failure';
      }
      break;
    }
    case 'scene_leave': {
      const content = opts.content;
      if (!content || !state.character.scene)
        return reject(state, action, 'There is no scene to leave.');
      next = structuredClone(state);
      const end = finishScene(next, content, rules, rng, changes, true);
      if (end.healthLoss > 0) apply([{ type: 'health_change', amount: -end.healthLoss }]);
      result = 'partial';
      summary = end.summary;
      break;
    }
    case 'own_deed': {
      const content = opts.content;
      if (!content) return reject(state, action, 'There is no year content.');
      if (state.character.scene)
        return reject(state, action, "Finish this year's scene first, or walk away from it.");
      // Leads and topics (D100): only what the engine lists, and finding or learning always rolls.
      const problem = pursuitProblem(state, content, action);
      if (problem) return reject(state, action, problem);
      next = structuredClone(state);
      const scene = deedScene(state, rules);
      const beat = scene.plan[0]!;
      const must = pursuitRolls(state, content, action);
      const deedIntent = must === null ? action.intent : { ...action.intent, roll: must };
      const intent = deedSceneIntent(deedIntent);
      const r = resolveBeat(state, content, rules, scene, action.text, intent, rng);
      // A deed that needs no roll just happens (Dave: roll only for what needs it).
      if (r.roll !== null)
        rolls.push({
          label: `Own deed (${r.attribute})`,
          expression: `1d20+${r.bonus} vs ${r.target}`,
          total: r.roll + r.bonus,
        });
      // Seed traits (D73): a risky deed is real risk, so a fitting seed can grow.
      growSeeds(
        next,
        content,
        deedGrowthBeat(beat, action.intent),
        r.roll !== null,
        r.mods,
        intent.situations ?? [],
        changes,
      );
      // A follow-up in the same moment gives nothing new; a risky one can still hurt.
      const full = deedGains(state, content, rules, action.size, deedIntent, r.step);
      const g = action.continues ? { ...full, stats: 0, gold: 0 } : full;
      const parts: string[] = [];
      if (g.stats > 0) {
        apply([{ type: 'stat_change', stat: r.attribute, amount: g.stats }]);
        parts.push(
          `${rules.stats.find((s) => s.key === r.attribute)?.name ?? r.attribute} +${g.stats}`,
        );
      }
      if (g.gold > 0) {
        apply([{ type: 'money_change', amount: g.gold }]);
        parts.push(`${g.gold} gold`);
      }
      if (g.healthLoss > 0) {
        apply([{ type: 'health_change', amount: -g.healthLoss }]);
        parts.push(`lost ${g.healthLoss} health`);
      }
      spendTime(cost);
      // Months a seed's downside costs (Curious backing away), as in a scene.
      const lost = Math.min(next.meta.monthsLeft, seedMonths(r.mods, content));
      if (lost > 0) {
        changes.push({
          path: 'meta.monthsLeft',
          before: next.meta.monthsLeft,
          after: next.meta.monthsLeft - lost,
        });
        next = structuredClone(next);
        next.meta.monthsLeft -= lost;
      }
      result = r.step >= 3 ? 'success' : r.step === 2 ? 'partial' : 'failure';
      beatStep = r.step;
      if (r.roll !== null) beatRoll = { roll: r.roll, bonus: r.bonus, target: r.target };
      const word = OUTCOME_STEPS[r.step]!;
      const what = action.continues
        ? 'In the same moment'
        : `Own deed (${rules.deeds.sizes[action.size].name})`;
      const head =
        r.roll === null
          ? `${what}, no roll needed: it happens as they wrote it.`
          : `${what}: ${word}.`;
      const found = realizePursuit(state, next, content, action, r.step, rng, changes);
      summary = `${head}${parts.length ? ` ${parts.join(', ')}.` : ''}${found.length ? ` ${found.join(' ')}` : ''}`;
      break;
    }
    case 'rest': {
      const quiet = action.way === 'quiet_season';
      const repeats = countActivity(quiet ? 'rest:quiet_season' : 'rest');
      const dim = diminishingFactor(repeats, rules);
      const qs = rules.activities.ways.quietSeason;
      const roll = rng.roll(quiet ? qs.heal : rules.activities.restRoll);
      rolls.push({ label: 'recovery', expression: roll.expression, total: roll.total });
      const heal = Math.max(
        0,
        Math.round(passiveModifier(next, 'healing_rate', roll.total) * dim) +
          seedRest(next, opts.content),
      );
      apply([{ type: 'health_change', amount: heal }]);
      spendTime(cost);
      if (!quiet) {
        summary =
          heal > 0 ? `You rest and recover ${heal} health.` : 'You rest, but it does little good.';
        break;
      }
      // A quiet season also lets some of the strain of hard years heal.
      next = structuredClone(next);
      const body = next.character.body;
      const eased = body ? Math.round(body.strain * qs.strainShare * dim * 1000) / 1000 : 0;
      if (body && eased > 0) {
        const after = Math.max(0, Math.round((body.strain - eased) * 1000) / 1000);
        changes.push({ path: 'character.body.strain', before: body.strain, after });
        body.strain = after;
      }
      summary =
        `You spend a quiet season and recover ${heal} health` +
        (eased > 0 ? '; the strain of hard years eases.' : '.');
      break;
    }
    case 'train_stat': {
      if (!rules.stats.some((s) => s.key === action.stat)) {
        return reject(state, action, `There is no stat called "${action.stat}".`);
      }
      const way = trainWayOf(state, action, rules);
      const name = rules.stats.find((s) => s.key === action.stat)!.name;
      const repeats = countActivity(`train:${action.stat}`);
      const tr = rules.activities.training;
      const ways = rules.activities.ways;
      if (way === 'teacher') apply([{ type: 'money_change', amount: -ways.teacher.price }]);
      const bonus = way === 'teacher' ? ways.teacher.bonus : 0;
      const roll = rng.roll(bonus > 0 ? `1d20+${bonus}` : '1d20');
      rolls.push({ label: `train ${action.stat}`, expression: roll.expression, total: roll.total });
      const learning =
        passiveModifier(next, 'learning_rate', 1) * diminishingFactor(repeats, rules);
      // D49 (Dave): drilling works 80% of the time. The bands live in rules.yaml.
      const gain = bandGain(
        roll.total,
        way === 'practise' ? ways.practise.bands : tr.bands,
        next.character.stats[action.stat] ?? 0,
        tr.scalePer,
        learning,
      );
      const verb =
        way === 'practise'
          ? `You practise ${name}`
          : way === 'teacher'
            ? `You train ${name} with a teacher (${ways.teacher.price} gold)`
            : `You drill ${name} hard`;
      // A bad roll hurts only on a physical attribute, and never with a teacher.
      const natural = roll.total - bonus;
      if (way !== 'teacher' && natural <= tr.hurtAtOrBelow) {
        result = 'failure';
        if (physicalAttributes(opts.content).includes(action.stat)) {
          apply([{ type: 'health_change', amount: -rng.int(tr.injury[0], tr.injury[1]) }]);
          summary = `Training ${name} goes badly and you hurt yourself.`;
        } else {
          summary = `${verb}, but the months are wasted.`;
        }
      } else if (gain <= 0) {
        result = 'partial';
        summary = `${verb}, but make no real progress.`;
      } else {
        apply([{ type: 'stat_change', stat: action.stat, amount: gain }]);
        summary = `${verb} and improve by ${gain}.`;
      }
      spendTime(cost);
      break;
    }
    case 'train_path': {
      const p = findPath(opts.content, action.path)!;
      const study = rules.activities.ways.study;
      const tr = rules.activities.training;
      const parts: string[] = [];
      for (const stat of p.keyAttributes) {
        const name = rules.stats.find((s) => s.key === stat)?.name ?? stat;
        const repeats = countActivity(`train:${stat}`);
        const roll = rng.roll('1d20');
        rolls.push({ label: `study ${stat}`, expression: roll.expression, total: roll.total });
        const learning =
          passiveModifier(next, 'learning_rate', 1) * diminishingFactor(repeats, rules);
        const gain = bandGain(
          roll.total,
          study.bands,
          next.character.stats[stat] ?? 0,
          tr.scalePer,
          learning,
        );
        if (gain > 0) {
          apply([{ type: 'stat_change', stat, amount: gain }]);
          parts.push(`${name} +${gain}`);
        }
      }
      const repeats = countActivity(`study:${p.id}`);
      const growth = Math.round(study.pathGrowth * diminishingFactor(repeats, rules) * 100) / 100;
      next = structuredClone(next);
      const g = growPath(next.character.paths, p.id, growth, next.character.age, opts.content!);
      changes.push({ path: `character.paths.${p.id}.rank`, before: g.before, after: g.after });
      spendTime(cost);
      result = parts.length ? 'success' : 'partial';
      summary =
        `You study the ways of ${p.name}` +
        (parts.length ? ` (${parts.join(', ')}).` : ', but nothing sticks this time.');
      break;
    }
    case 'work': {
      const way = workWayOf(state, action, rules);
      const ways = rules.activities.ways;
      const p = way === 'trade' ? findPath(opts.content, action.path!)! : undefined;
      const job = p ? `trade:${p.id}` : way;
      const repeats = countActivity(`work:${way}`);
      countActivity(`job:${job}`);
      const dim = diminishingFactor(repeats, rules);
      const stat = (k: string) => next.character.stats[k] ?? 0;
      const sum = (ks: string[]) => ks.reduce((t, k) => t + stat(k), 0);
      let base: number;
      if (way === 'odd_jobs') {
        const roll = rng.roll(ways.oddJobs.pay);
        rolls.push({ label: 'odd jobs', expression: roll.expression, total: roll.total });
        base = roll.total;
      } else if (way === 'labour') {
        const roll = rng.roll(ways.labour.pay);
        rolls.push({ label: 'hard labour', expression: roll.expression, total: roll.total });
        base = roll.total + Math.floor(sum(ways.labour.attributes) / ways.labour.divisor);
      } else {
        const roll = rng.roll(ways.trade.pay);
        rolls.push({ label: p!.work ?? 'trade', expression: roll.expression, total: roll.total });
        base =
          roll.total +
          Math.floor(sum(p!.keyAttributes) / ways.trade.divisor) +
          ways.trade.perRank * pathRank(state, p!.id);
      }
      const pay = Math.max(0, Math.round(base * dim) + seedWorkPay(next, opts.content));
      if (pay > 0) apply([{ type: 'money_change', amount: pay }]);
      const what =
        way === 'odd_jobs'
          ? 'You take odd jobs'
          : way === 'labour'
            ? 'You do hard labour'
            : `${p!.work}:`;
      if (p) {
        next = structuredClone(next);
        const growth = Math.round(ways.trade.pathGrowth * dim * 100) / 100;
        const g = growPath(next.character.paths, p.id, growth, next.character.age, opts.content!);
        changes.push({ path: `character.paths.${p.id}.rank`, before: g.before, after: g.after });
      }
      spendTime(cost);
      result = pay > 0 ? 'success' : 'partial';
      summary = p
        ? `${what} you earn ${pay} gold and grow in ${p.name}.`
        : pay > 0
          ? `${what} and earn ${pay} gold.`
          : `${what}, but earn nothing.`;
      break;
    }
    case 'travel': {
      const to = state.places[action.placeId];
      if (!to) return reject(state, action, 'That place does not exist.');
      if (to.id === state.character.locationId)
        return reject(state, action, 'You are already there.');
      next = structuredClone(next);
      const before = next.character.locationId;
      next.character.locationId = to.id;
      changes.push({ path: 'character.locationId', before, after: to.id });
      spendTime(cost);
      summary = `You travel to ${to.name}.`;
      break;
    }
    case 'debug_apply_effects': {
      if (!opts.allowDebug)
        return reject(state, action, 'Debug actions are disabled in this build.');
      apply(action.effects);
      summary = `Applied ${action.effects.length} debug effect(s).`;
      break;
    }
    case 'debug_set': {
      if (!opts.allowDebug)
        return reject(state, action, 'Debug actions are disabled in this build.');
      const r = applyDebugSet(next, action.set, rules, opts.content, action.id, changes);
      if (typeof r === 'string') return reject(state, action, r);
      next = r.state;
      summary = r.summary;
      break;
    }
    case 'debug_force_option': {
      if (!opts.allowDebug)
        return reject(state, action, 'Debug actions are disabled in this build.');
      const content = opts.content;
      if (!content) return reject(state, action, 'There is no year content.');
      const o = findOption(content, action.optionId);
      if (!o) return reject(state, action, `There is no option "${action.optionId}".`);
      // Any open scene is dropped unplayed, and the option goes on this year's card.
      const base = structuredClone(state);
      const old = base.character.yearCard;
      base.character.scene = null;
      base.character.yearCard = {
        year: base.meta.currentYear,
        optionIds: [
          ...(old && old.year === base.meta.currentYear ? old.optionIds : []).filter(
            (x) => x !== o.id,
          ),
          o.id,
        ],
        wildcardId: old && old.year === base.meta.currentYear ? old.wildcardId : null,
        pickedId: null,
        leadOptionId: old && old.year === base.meta.currentYear ? old.leadOptionId : null,
      };
      const begun = beginPick(base, content, rules, o, rng, changes, rolls);
      if (!begun) return reject(state, action, 'That option has no scene yet.');
      ({ state: next, summary, result } = begun);
      summary = `Debug: ${summary}`;
      break;
    }
  }

  // What runs on into next year is written down; the year's turn takes its months (D84).
  if (carries > 0 && next.character.alive && !next.meta.endedAt) {
    if (next === state) next = structuredClone(next);
    const carry = {
      kind: key,
      label: carryLabel(state, action, rules, opts.content),
      months: carries,
      fromYear: state.meta.currentYear,
    };
    changes.push({ path: 'character.carry', before: state.character.carry, after: carry });
    next.character.carry = carry;
    summary += ` It runs ${monthWords(carries)} into next year.`;
  }

  // Every debug change marks the life (D63).
  if (DEBUG_KINDS.includes(action.kind) && !next.meta.debugUsed) {
    if (next === state) next = structuredClone(next);
    next.meta.debugUsed = true;
    changes.push({ path: 'meta.debugUsed', before: false, after: true });
  }

  // A heavy hit marks the body, more so the older it is (D67). Debug changes don't count.
  const lost = state.character.health - next.character.health;
  if (lost > 0 && next.character.alive && !DEBUG_KINDS.includes(action.kind)) {
    if (next === state) next = structuredClone(next);
    heavyHit(next, lost, rules, changes);
  }

  // The year ends on its own once its last month is spent, but never mid-scene:
  // a scene that is running finishes first, and the year turns when it closes.
  let newYear: string | undefined;
  if (
    ROLLOVER_KINDS.includes(action.kind) &&
    next.meta.monthsLeft === 0 &&
    !next.character.scene &&
    next.character.alive &&
    !next.character.deathbed &&
    !next.meta.endedAt
  ) {
    const ended = endYear(next, rules, opts, action.id, changes);
    next = ended.state;
    newYear = ended.summary;
  }

  if (action.kind === 'last_moment')
    summary = `${summary} ${rules.ageing.deathLine.replace('{name}', next.character.name)}`.trim();
  // Every death ends the life for good and is recorded with its cause (D65).
  if (!next.character.alive || deathCause) {
    if (next === state) next = structuredClone(next);
    if (!next.character.death) {
      const optionId =
        state.character.scene?.optionId ??
        next.character.scene?.optionId ??
        (action.kind === 'year_pick' || action.kind === 'debug_force_option'
          ? action.optionId
          : null);
      const cause: DeathCause =
        deathCause ??
        (DEBUG_KINDS.includes(action.kind)
          ? 'debug'
          : optionId
            ? opts.content?.scenes.arena.optionIds.includes(optionId)
              ? 'arena'
              : 'scene'
            : 'wounds');
      endLife(next, cause, rules, opts.content, optionId, changes);
      summary += ` ${rules.ageing.deathLine.replace('{name}', next.character.name)}`;
    }
  }

  return {
    state: next,
    outcome: {
      actionId: action.id,
      kind: action.kind,
      result,
      reason: null,
      monthsUsed: free ? 0 : cost,
      rolls,
      changes,
      plainSummary: summary,
      ...(beatStep === undefined ? {} : { beatStep }),
      ...(beatRoll === undefined ? {} : { beatRoll }),
      ...(newYear === undefined ? {} : { newYear }),
    },
  };
}
