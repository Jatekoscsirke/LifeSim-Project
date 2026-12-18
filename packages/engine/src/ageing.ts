/**
 * Ageing and death (D65, D67). Pure and deterministic: every roll comes from a
 * seeded stream. Body age is how worn the body is; strain is wear from hardship
 * that mostly heals. Death risk comes from body age plus strain on a
 * Gompertz-Makeham curve (a flat background risk plus an ageing risk that
 * doubles every few years), so there is no hard cap on a lifespan.
 * Design: docs/design/lifespan-and-ageing.md.
 */
import type {
  AgeingRules,
  AppliedChange,
  BodyCondition,
  BodyState,
  DeathCause,
  Facing,
  GameState,
  Rng,
  Ruleset,
  YearContent,
} from '@hollow/shared';
import { seedPovertyStrain } from './seeds';

const round = (n: number) => Math.round(n * 1000) / 1000;

/** The body as tracked, or as it would start: as old as the character, no strain. */
export function bodyOf(state: GameState): BodyState {
  const c = state.character;
  return (
    c.body ?? {
      age: c.age,
      strain: 0,
      woundsCounted: c.wounds,
      condition: 'sound',
      conditionSince: state.meta.currentYear,
    }
  );
}

/** Body years per year: bloodline speed, Vitality and comfort. */
export function ageingRate(state: GameState, a: AgeingRules): number {
  const c = state.character;
  let rate = a.baseRate * (c.bloodlineId ? (a.bloodlines[c.bloodlineId] ?? 1) : 1);
  const v = c.stats[a.vitality.stat];
  if (v !== undefined) {
    const eff = Math.max(
      -a.vitality.maxPenalty,
      Math.min(a.vitality.maxBonus, (v - a.vitality.average) * a.vitality.perPoint),
    );
    rate *= 1 - eff;
  }
  if (a.comfortRanks.includes(c.socialRank)) rate += a.comfort;
  return Math.max(a.minRate, rate);
}

/** This year's chance of dying of age (0-1) for a calendar age and a worn age. */
export function deathRisk(age: number, worn: number, a: AgeingRules): number {
  const bg = age >= a.risk.backgroundFromAge ? a.risk.background : 0;
  return Math.min(1, bg + a.risk.scale * Math.exp(a.risk.growth * worn));
}

export function conditionOf(age: number, body: BodyState, a: AgeingRules): BodyCondition {
  const worn = body.age + body.strain;
  const risk = deathRisk(age, worn, a);
  if (risk >= a.dyingRisk) return 'dying';
  if (risk >= a.failingRisk) return 'failing';
  if (risk >= a.wornRisk || worn - age >= a.wornAbove) return 'worn';
  if (age - worn >= a.haleBelow) return 'hale';
  return 'sound';
}

/** How much an injury costs a body this worn (D67): 1 at the pivot, doubling every few years. */
export function frailty(body: BodyState, a: AgeingRules): number {
  const f = Math.pow(2, (body.age + body.strain - a.frailty.pivot) / a.frailty.doublesEvery);
  return Math.max(a.frailty.min, Math.min(a.frailty.max, f));
}

/**
 * A heavy hit (D67): losing a big share of max health at once adds hardship,
 * scaled by frailty. Part of it ages the body for good, the rest is strain.
 * Mutates `state`. Does nothing for a lighter hit or a dead character.
 */
export function heavyHit(
  state: GameState,
  healthLost: number,
  rules: Ruleset,
  changes: AppliedChange[],
): void {
  const a = rules.ageing;
  const c = state.character;
  if (!c.alive || healthLost < a.heavyHit.share * c.maxHealth) return;
  const before = bodyOf(state);
  const hardship = a.heavyHit.hardship * frailty(before, a);
  const share = a.strain.permanentShare;
  const body: BodyState = {
    ...before,
    age: round(before.age + hardship * share),
    strain: round(before.strain + hardship * (1 - share)),
  };
  const condition = conditionOf(c.age, body, a);
  if (condition !== body.condition) {
    body.condition = condition;
    body.conditionSince = state.meta.currentYear;
  }
  setBody(state, body, changes, before);
}

/** What happened in the year that just ended, for its wear. */
export interface YearLived {
  /** Did hard labour this year (the only work that adds labour strain). */
  worked: boolean;
  pickedId: string | null;
}

/** The wear a year adds: permanent body years and recoverable strain. */
export function yearWear(
  state: GameState,
  lived: YearLived,
  a: AgeingRules,
  content: YearContent | undefined,
): { permanent: number; hardship: number } {
  const c = state.character;
  let hardship = 0;
  if (a.povertyRanks.includes(c.socialRank))
    hardship += a.poverty * seedPovertyStrain(state, content);
  if (lived.worked) hardship += a.labour;
  if (lived.pickedId) hardship += a.optionStrain[lived.pickedId] ?? 0;
  let permanent = 0;
  if (lived.pickedId && content?.scenes.arena.optionIds.includes(lived.pickedId))
    permanent += a.arenaWear;
  return { permanent, hardship };
}

function setBody(
  state: GameState,
  body: BodyState,
  changes: AppliedChange[],
  before: BodyState,
): void {
  state.character.body = body;
  for (const k of ['age', 'strain', 'condition'] as const)
    if (before[k] !== body[k])
      changes.push({ path: `character.body.${k}`, before: before[k], after: body[k] });
}

/**
 * One year of ageing at Age Up, after the calendar moved on: the body ages,
 * strain grows or heals, new wounds count, then death is rolled. Mutates `state`.
 * Returns true when the character died of age.
 */
export function ageOneYear(
  state: GameState,
  lived: YearLived,
  rules: Ruleset,
  content: YearContent | undefined,
  rng: Rng,
  changes: AppliedChange[],
): boolean {
  const a = rules.ageing;
  const c = state.character;
  const before = bodyOf(state);
  const wear = yearWear(state, lived, a, content);
  const share = a.strain.permanentShare;
  const newWounds = Math.max(0, c.wounds - before.woundsCounted);
  const age =
    before.age +
    ageingRate(state, a) +
    wear.permanent +
    wear.hardship * share +
    newWounds * a.woundYears * frailty(before, a);
  const strain =
    wear.hardship > 0
      ? before.strain + wear.hardship * (1 - share)
      : before.strain * (1 - a.strain.recoverPerYear);
  const body: BodyState = {
    age: round(age),
    strain: round(strain),
    woundsCounted: c.wounds,
    condition: before.condition,
    conditionSince: before.conditionSince,
  };
  const condition = conditionOf(c.age, body, a);
  if (condition !== body.condition || c.body === null) {
    body.condition = condition;
    body.conditionSince = state.meta.currentYear;
  }
  setBody(state, body, changes, before);
  const risk = deathRisk(c.age, body.age + body.strain, a);
  return rng.next() < risk;
}

/** Quiet years from the debug panel: the body keeps pace with the calendar, no rolls. */
export function shiftBodyYears(state: GameState, years: number, rules: Ruleset): void {
  // An untracked body already counts as old as the (moved) calendar.
  const shift = state.character.body ? years : 0;
  const before = bodyOf(state);
  const body = { ...before, age: round(Math.max(0, before.age + shift)) };
  body.condition = conditionOf(state.character.age, body, rules.ageing);
  body.conditionSince = state.meta.currentYear;
  state.character.body = body;
}

/** The warning line for this year's card, or null. */
export function bodyWarning(state: GameState, rules: Ruleset): string | null {
  const body = state.character.body;
  if (!body || !state.character.alive) return null;
  const lines = rules.ageing.conditions[body.condition];
  if (!lines.warning) return null;
  return lines.warnEveryYear || body.conditionSince === state.meta.currentYear
    ? lines.warning
    : null;
}

/**
 * Ends the life for good (D65): the character is dead, the save is marked ended
 * (with the in-game year, so replay stays exact) and the death is recorded.
 * Mutates `state`. Does nothing if the life already ended.
 */
export function endLife(
  state: GameState,
  cause: DeathCause,
  rules: Ruleset,
  content: YearContent | undefined,
  optionId: string | null,
  changes: AppliedChange[],
  last: { facing: Facing; words: string | null } | null = null,
): void {
  const c = state.character;
  if (c.death) return;
  if (c.deathbed) {
    c.deathbed = false;
    changes.push({ path: 'character.deathbed', before: true, after: false });
  }
  if (c.alive) {
    c.alive = false;
    changes.push({ path: 'character.alive', before: true, after: false });
  }
  const sceneName =
    (optionId && content?.options.find((o) => o.id === optionId)?.name) || 'a dark hour';
  const causeText = rules.ageing.causes[cause].replace('{scene}', sceneName);
  c.death = {
    year: state.meta.currentYear,
    age: c.age,
    cause,
    causeText,
    placeId: c.locationId,
    optionId,
    bodyAge: round(bodyOf(state).age),
    facing: last?.facing ?? null,
    lastWords: last?.words ?? null,
  };
  changes.push({ path: 'character.death', before: null, after: causeText });
  // An unplayed year card goes: there is nothing left to choose.
  if (c.yearCard && !c.yearCard.pickedId) {
    changes.push({ path: 'character.yearCard', before: c.yearCard.optionIds, after: null });
    c.yearCard = null;
  }
  const ended = String(state.meta.currentYear);
  state.meta.endedAt = ended;
  changes.push({ path: 'meta.endedAt', before: null, after: ended });
}

/**
 * An old-age death was rolled (D70): the character takes to their bed and the
 * last moment waits to be played. Nothing else can be done until it is.
 */
export function takeToDeathbed(state: GameState, changes: AppliedChange[]): void {
  const c = state.character;
  c.deathbed = true;
  changes.push({ path: 'character.deathbed', before: false, after: true });
  if (c.yearCard && !c.yearCard.pickedId) {
    changes.push({ path: 'character.yearCard', before: c.yearCard.optionIds, after: null });
    c.yearCard = null;
  }
}
