/** Year scenes (D44, D45): the modifiers, odds and roll for one beat. */
import {
  type GameState,
  Rng,
  type Ruleset,
  type SceneBeatResult,
  type SceneIntent,
  type SceneState,
  type YearContent,
} from '@hollow/shared';
import { findOption } from '../rewards';
import { pathRank } from '../yearcard';
import { seedModifiers } from '../seeds';

/** Bonus from an attribute. Grows slowly, so attributes in the thousands still matter (D23). */
export function attributeBonus(value: number): number {
  return Math.floor(2 * Math.log2(1 + Math.max(0, value)));
}

/** The number a beat's roll (d20 + bonus) must reach. */
export function beatTarget(state: GameState, content: YearContent, scene: SceneState): number {
  const t = content.scenes.tuning;
  const beat = scene.plan[scene.results.length]!;
  const age = state.character.age;
  const ageStage = Math.min(t.ageMaxBonus, Math.floor(age / t.ageEveryYears));
  const childEase = age < t.childAgeBelow ? t.childEase : 0;
  return t.baseDifficulty + beat.difficulty + ageStage - childEase;
}

/** A trait the AI may say fits a reply. The engine sets its value (D44). */
export interface TraitCandidate {
  key: string;
  kind: 'background' | 'bloodline' | 'membership' | 'standing';
  id: string;
  value: number;
}

/** The traits on this character that a reply could honestly draw on. */
export function traitCandidates(state: GameState, content: YearContent): TraitCandidate[] {
  const m = content.scenes.tuning.modifiers;
  const c = state.character;
  const out: TraitCandidate[] = [];
  if (c.backgroundId)
    out.push({
      key: `background:${c.backgroundId}`,
      kind: 'background',
      id: c.backgroundId,
      value: m.background,
    });
  if (c.bloodlineId)
    out.push({
      key: `bloodline:${c.bloodlineId}`,
      kind: 'bloodline',
      id: c.bloodlineId,
      value: m.bloodline,
    });
  for (const id of Object.keys(c.memberships).sort())
    out.push({ key: `membership:${id}`, kind: 'membership', id, value: m.standing });
  if (c.socialRank !== content.file.startingSocialRank)
    out.push({
      key: `standing:${c.socialRank}`,
      kind: 'standing',
      id: c.socialRank,
      value: m.standing,
    });
  return out;
}

/** One modifier on a roll. Keys: attribute:<id>, path:<id>, judgement, wounds, low_health, seed:<id>[:down], or a trait key. */
export interface RollModifier {
  key: string;
  value: number;
}

/**
 * Everything added to d20 for this reply: the attribute, the main path's rank,
 * traits the AI said fit (only from the offered list), the narrator's judgement,
 * and wounds and low health on physical attributes. Pure and deterministic.
 */
export function beatModifiers(
  state: GameState,
  content: YearContent,
  rules: Ruleset,
  scene: SceneState,
  intent: SceneIntent,
): { attribute: string; mods: RollModifier[]; bonus: number } {
  const t = content.scenes.tuning;
  const m = t.modifiers;
  const c = state.character;
  const beat = scene.plan[scene.results.length]!;
  const known = rules.stats.some((s) => s.key === intent.attribute);
  const attribute = known ? intent.attribute : beat.attributes[0]!;
  const mods: RollModifier[] = [
    { key: `attribute:${attribute}`, value: attributeBonus(c.stats[attribute] ?? 0) },
  ];
  const option = findOption(content, scene.optionId);
  if (option) {
    const rank = Math.floor(pathRank(state, option.paths[0]!) * t.rankRollShare);
    if (rank) mods.push({ key: `path:${option.paths[0]!}`, value: rank });
  }
  const offered = traitCandidates(state, content);
  const picked = new Set(intent.traits ?? []);
  for (const tr of offered)
    if (picked.has(tr.key) && tr.value) mods.push({ key: tr.key, value: tr.value });
  // Gear that fits (the odds table's item line): the best item that helps this attribute.
  const gear = c.items
    .filter((i) => i.helps === attribute)
    .sort((a, b) => Number(b.rare) - Number(a.rare) || a.id.localeCompare(b.id))[0];
  if (gear) mods.push({ key: `item:${gear.id}`, value: gearBonus(content, gear) });
  // Momentum (D46): the last beat's result carries into this roll.
  const last = scene.results.at(-1);
  if (last && last.possible && last.roll !== null) {
    const mo = content.rewards.momentum[last.step] ?? 0;
    if (mo) mods.push({ key: 'momentum', value: mo });
  }
  // Seed traits (D73): the situations the AI named, valued by the engine.
  mods.push(...seedModifiers(state, content, scene, intent.situations ?? []));
  const judgement = Math.max(-1, Math.min(1, intent.shift)) * m.judgement;
  if (judgement) mods.push({ key: 'judgement', value: judgement });
  if (m.physicalAttributes.includes(attribute)) {
    if (c.wounds && m.woundPhysical)
      mods.push({ key: 'wounds', value: c.wounds * m.woundPhysical });
    if (c.health < c.maxHealth * m.lowHealthBelow && m.lowHealthPhysical)
      mods.push({ key: 'low_health', value: m.lowHealthPhysical });
  }
  return { attribute, mods, bonus: mods.reduce((a, x) => a + x.value, 0) };
}

/** The outcome step for one d20 face. Shared by the roll and the odds, so they always agree. */
export function stepForRoll(
  roll: number,
  bonus: number,
  target: number,
  boldness: SceneIntent['boldness'],
  margins: { disaster: number; success: number; triumph: number },
): number {
  const margin = roll + bonus - target;
  let step =
    margin < margins.disaster
      ? 0
      : margin < 0
        ? 1
        : margin < margins.success
          ? 2
          : margin < margins.triumph
            ? 3
            : 4;
  if (roll === 20) step += 1;
  if (roll === 1) step -= 1;
  if (boldness === 'bold') step += step >= 3 ? 1 : step <= 1 ? -1 : 0;
  if (boldness === 'cautious') step = step >= 4 ? 3 : step <= 0 ? 1 : step;
  return Math.max(0, Math.min(4, step));
}

/** Exact chance of each outcome step (disaster..triumph), in whole percent of 20 faces x5. */
export function beatOdds(
  bonus: number,
  target: number,
  boldness: SceneIntent['boldness'],
  margins: { disaster: number; success: number; triumph: number },
): number[] {
  const out = [0, 0, 0, 0, 0];
  for (let r = 1; r <= 20; r++) out[stepForRoll(r, bonus, target, boldness, margins)]! += 5;
  return out;
}

/** The outcome step (0..4) for each d20 face 1..20, for the roll window's rows (D86). */
export function beatFaces(
  bonus: number,
  target: number,
  boldness: SceneIntent['boldness'],
  margins: { disaster: number; success: number; triumph: number },
): number[] {
  return Array.from({ length: 20 }, (_, i) => stepForRoll(i + 1, bonus, target, boldness, margins));
}

/** The roll bonus an item gives when it fits the attribute (D47), from scene-rewards.yaml. */
export function gearBonus(content: YearContent, item: { rare: boolean }): number {
  return item.rare ? content.rewards.gearBonus.rare : content.rewards.gearBonus.normal;
}

/**
 * The engine's limits on what the AI read from a reply (B1, Dave 2026-12-16).
 * A "certain" act (D45) is only allowed when nothing resists: never on a fight
 * beat or against a foe, where it becomes an ordinary roll. A certain act that
 * stands happens as written but earns no story aims and learns no hint: rewards
 * always come from a roll.
 */
export function fitIntent(scene: SceneState, intent: SceneIntent): SceneIntent {
  if (!intent.certain) return intent;
  const beat = scene.plan[scene.results.length];
  if (beat && (beat.fight || beat.foe)) return { ...intent, certain: false };
  return { ...intent, aims: [], pursuesHint: false };
}

/** Resolves one beat from the intent the AI read. Pure apart from the rolls. */
export function resolveBeat(
  state: GameState,
  content: YearContent,
  rules: Ruleset,
  scene: SceneState,
  text: string,
  intent: SceneIntent,
  rng: Rng,
): SceneBeatResult {
  const t = content.scenes.tuning;
  const target = beatTarget(state, content, scene);
  const { attribute, mods, bonus } = beatModifiers(state, content, rules, scene, intent);
  // The narrator's judgement is now a visible roll modifier (D44), not a hidden step.
  const shift = 0;
  if (!intent.possible) {
    return {
      reply: text,
      attribute,
      boldness: intent.boldness,
      possible: false,
      roll: null,
      bonus,
      target,
      shift,
      step: 1,
      note: intent.note,
      mods,
    };
  }
  // A deliberate, certain act happens as written: no roll, a middling result, and the
  // story shows its natural consequences. A roll never turns it into its opposite.
  if (intent.certain) {
    return {
      reply: text,
      attribute,
      boldness: intent.boldness,
      possible: true,
      roll: null,
      bonus,
      target,
      shift,
      step: t.certainStep,
      note: intent.note,
      mods,
    };
  }
  const roll = rng.int(1, 20);
  const step = stepForRoll(roll, bonus, target, intent.boldness, t.margins);
  return {
    reply: text,
    attribute,
    boldness: intent.boldness,
    possible: true,
    roll,
    bonus,
    target,
    shift,
    step,
    note: intent.note,
    mods,
  };
}
