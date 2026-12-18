/**
 * Ways to rest, work and train on the Actions tab (Actions tab rework, Dave 2026-12-18).
 * Each way is an action kind plus a way; its months and youngest age live in
 * rules.yaml under "kind:way" keys, its numbers under `activities.ways`.
 */
import type {
  ActionRequest,
  GameState,
  PathDef,
  Ruleset,
  TrainWay,
  WorkWay,
  YearContent,
} from '@hollow/shared';
import { pathRank } from './yearcard';

/** The default physical attributes, when no year content is loaded. */
const PHYSICAL = ['strength', 'agility', 'dexterity', 'endurance'];

/** Attributes where a bad training roll hurts; on the others it only wastes the months. */
export function physicalAttributes(content: YearContent | undefined): string[] {
  return content?.scenes.tuning.modifiers.physicalAttributes ?? PHYSICAL;
}

/**
 * The way a work action is done. A plain "work" (a typed deed that matched work,
 * or an old request) is hard labour once old enough, odd jobs before.
 */
export function workWayOf(
  state: GameState,
  action: Extract<ActionRequest, { kind: 'work' }>,
  rules: Ruleset,
): WorkWay {
  if (action.way) return action.way;
  const labourAge = rules.ageGates['work:labour'] ?? 0;
  return state.character.age >= labourAge ? 'labour' : 'odd_jobs';
}

/**
 * The way a training action is done. A plain "train" (a typed deed that matched
 * training, or an old request) is drilling once old enough, practice before.
 */
export function trainWayOf(
  state: GameState,
  action: Extract<ActionRequest, { kind: 'train_stat' }>,
  rules: Ruleset,
): TrainWay {
  if (action.way) return action.way;
  const drillAge = rules.ageGates['train_stat:drill'] ?? 0;
  return state.character.age >= drillAge ? 'drill' : 'practise';
}

/** The path a trade or a study is about, if it exists. */
export function findPath(content: YearContent | undefined, id: string): PathDef | undefined {
  return content?.file.paths.find((p) => p.id === id);
}

/**
 * Why a way can't be done now for a reason other than age or months, or null:
 * a trade or study needs rank in a real path, a teacher needs the gold.
 */
export function wayBlockReason(
  state: GameState,
  action: ActionRequest,
  rules: Ruleset,
  content: YearContent | undefined,
): string | null {
  const w = rules.activities.ways;
  const needsRank = (pathId: string, minRank: number, what: string): string | null => {
    const p = findPath(content, pathId);
    if (!p || (what === 'trade' && !p.work)) return 'There is no such path.';
    if (pathRank(state, pathId) < minRank)
      return `Needs rank ${minRank} in ${p.name} (you have ${pathRank(state, pathId)}).`;
    return null;
  };
  if (action.kind === 'work' && workWayOf(state, action, rules) === 'trade') {
    if (!action.path) return 'Choose which trade to work.';
    return needsRank(action.path, w.trade.minRank, 'trade');
  }
  if (action.kind === 'train_path') return needsRank(action.path, w.study.minRank, 'study');
  if (action.kind === 'train_stat' && action.way === 'teacher') {
    if (state.character.money < w.teacher.price)
      return `A teacher costs ${w.teacher.price} gold (you have ${state.character.money}).`;
  }
  return null;
}

/**
 * The work a year was spent in, for seeds that tire of routine: the way (or trade)
 * done most often this year, or null for a year without work.
 */
export function yearWork(counts: Record<string, number>): string | null {
  const jobs = Object.entries(counts)
    .filter(([k]) => k.startsWith('job:'))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return jobs.length ? jobs[0]![0].slice('job:'.length) : null;
}

/** A training gain from a d20 and its bands, scaled with the attribute (D23). */
export function bandGain(
  total: number,
  bands: { from: number; gain: number }[],
  current: number,
  scalePer: number,
  learning: number,
): number {
  const base = bands.find((b) => total >= b.from)?.gain ?? 0;
  const scale = Math.max(1, Math.floor(current / scalePer));
  // Repeats in a year slow growth but never round a success down to nothing.
  return base > 0 ? Math.max(1, Math.round(base * scale * learning)) : 0;
}
