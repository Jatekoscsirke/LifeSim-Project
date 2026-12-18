/**
 * The year's choices: every action the character could take now, each with its
 * time cost and, if it isn't possible, the reason why (too young, no time left).
 * The engine decides what is possible; the AI only narrates.
 *
 * Rest, work and train each offer a few ways (Actions tab rework, Dave 2026-12-18).
 */
import type {
  ActionRequest,
  GameState,
  RestWay,
  Ruleset,
  TrainWay,
  WorkWay,
  YearContent,
} from '@hollow/shared';
import { ageGateReason, carryBlockReason, carryMonths, ruleKey } from './actions';
import { physicalAttributes, wayBlockReason } from './ways';
import { pathRank } from './yearcard';

export type OptionAction =
  | { kind: 'rest'; way: RestWay }
  | { kind: 'work'; way: WorkWay; path?: string }
  | { kind: 'train_stat'; stat: string; way: TrainWay }
  | { kind: 'train_path'; path: string }
  | { kind: 'travel'; placeId: string };

export interface YearOption {
  /**
   * Stable key, e.g. "work:labour", "work:trade:scholar", "train_stat:drill:strength",
   * "train_path:faith" or "travel:gen_place_valdren_2".
   */
  key: string;
  group: 'rest' | 'train' | 'work' | 'travel';
  /** The way inside its group ("labour", "teacher", "path"); travel has none. */
  way: string | null;
  label: string;
  months: number;
  /** Months it would run into next year (D84); 0 when it fits in this year. */
  carries: number;
  /** risky = the roll can hurt you (shown as a RISKY tag). */
  risk: 'safe' | 'risky';
  /** A short extra line, such as a price. */
  note: string | null;
  action: OptionAction;
  /** Why it can't be chosen now, or null. */
  blocked: string | null;
}

type Candidate = Pick<YearOption, 'group' | 'way' | 'label' | 'action'> & {
  key: string;
  risky?: boolean;
  note?: string;
  /** Set for a placeholder that stands in when no path is ranked high enough yet. */
  blocked?: string;
};

export function listOptions(state: GameState, rules: Ruleset, content?: YearContent): YearOption[] {
  const c = state.character;
  const ways = rules.activities.ways;
  const physical = physicalAttributes(content);
  const paths = content?.file.paths ?? [];
  const candidates: Candidate[] = [
    {
      key: 'rest',
      group: 'rest',
      way: 'rest',
      label: 'Rest',
      action: { kind: 'rest', way: 'rest' },
    },
    {
      key: 'rest:quiet_season',
      group: 'rest',
      way: 'quiet_season',
      label: 'A quiet season',
      note: 'Also eases strain',
      action: { kind: 'rest', way: 'quiet_season' },
    },
    {
      key: 'work:odd_jobs',
      group: 'work',
      way: 'odd_jobs',
      label: 'Odd jobs',
      action: { kind: 'work', way: 'odd_jobs' },
    },
    {
      key: 'work:labour',
      group: 'work',
      way: 'labour',
      label: 'Hard labour',
      note: 'Wears the body',
      action: { kind: 'work', way: 'labour' },
    },
  ];

  // Your trade and Study your path: one choice per path ranked high enough.
  const ranked = (minRank: number, needsWork: boolean) =>
    paths.filter((p) => (!needsWork || p.work) && pathRank(state, p.id) >= minRank);
  const trades = ranked(ways.trade.minRank, true);
  for (const p of trades)
    candidates.push({
      key: `work:trade:${p.id}`,
      group: 'work',
      way: 'trade',
      label: p.work!,
      note: `${p.name} trade`,
      action: { kind: 'work', way: 'trade', path: p.id },
    });
  if (!trades.length && paths.length)
    candidates.push({
      key: 'work:trade',
      group: 'work',
      way: 'trade',
      label: 'Your trade',
      action: { kind: 'work', way: 'trade', path: paths[0]!.id },
      blocked: `Needs rank ${ways.trade.minRank} in a path.`,
    });

  const trainWays: { way: TrainWay; label: string; note?: string }[] = [
    { way: 'practise', label: 'Practise' },
    { way: 'drill', label: 'Drill hard' },
    { way: 'teacher', label: 'Pay a teacher', note: `${ways.teacher.price} gold` },
  ];
  for (const t of trainWays)
    for (const s of rules.stats)
      candidates.push({
        key: `train_stat:${t.way}:${s.key}`,
        group: 'train',
        way: t.way,
        label: `${t.label}: ${s.name}`,
        risky: t.way !== 'teacher' && physical.includes(s.key),
        ...(t.note ? { note: t.note } : {}),
        action: { kind: 'train_stat', stat: s.key, way: t.way },
      });
  const studies = ranked(ways.study.minRank, false);
  for (const p of studies)
    candidates.push({
      key: `train_path:${p.id}`,
      group: 'train',
      way: 'path',
      label: `Study ${p.name}`,
      action: { kind: 'train_path', path: p.id },
    });
  if (!studies.length && paths.length)
    candidates.push({
      key: 'train_path',
      group: 'train',
      way: 'path',
      label: 'Study your path',
      action: { kind: 'train_path', path: paths[0]!.id },
      blocked: `Needs rank ${ways.study.minRank} in a path.`,
    });

  const here = c.locationId ? state.places[c.locationId] : undefined;
  const places = Object.values(state.places)
    .filter((p) => p.id !== c.locationId)
    // Home realm first, then by name.
    .sort(
      (a, b) =>
        Number(b.regionId === here?.regionId) - Number(a.regionId === here?.regionId) ||
        (a.regionId ?? '').localeCompare(b.regionId ?? '') ||
        a.name.localeCompare(b.name),
    );
  for (const p of places) {
    candidates.push({
      key: `travel:${p.id}`,
      group: 'travel',
      way: null,
      label: `Travel to ${p.name}`,
      action: { kind: 'travel', placeId: p.id },
    });
  }

  return candidates.map((x) => {
    const probe = { ...x.action, id: '00000000-0000-4000-8000-000000000000' } as ActionRequest;
    const months =
      rules.timeCosts[ruleKey(state, probe, rules)] ?? rules.timeCosts[x.action.kind] ?? 0;
    let blocked =
      !c.alive || state.meta.endedAt
        ? 'This life has ended.'
        : (ageGateReason(state, probe, rules) ?? x.blocked ?? null);
    if (!blocked) blocked = wayBlockReason(state, probe, rules, content);
    // Longer than the months left: it runs on into next year (D84), unless that can't be.
    const carries = carryMonths(state, months);
    if (!blocked && carries > 0) blocked = carryBlockReason(state, months, rules);
    return {
      key: x.key,
      group: x.group,
      way: x.way,
      label: x.label,
      months,
      carries,
      risk: x.risky ? 'risky' : 'safe',
      note: x.note ?? null,
      action: x.action,
      blocked,
    };
  });
}
