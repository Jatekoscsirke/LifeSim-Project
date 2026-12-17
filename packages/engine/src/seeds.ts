/**
 * Seed traits, step 1 (D73). Every number comes from lore/seeds.yaml; the AI only
 * names which situations a moment is, from a fixed list, and the engine decides
 * what that is worth. Pure and deterministic.
 */
import {
  Rng,
  type AppliedChange,
  type GameState,
  type SceneBeatPlan,
  type SceneState,
  type SeedDef,
  type YearContent,
} from '@hollow/shared';
import type { RollModifier } from './scenes/roll';

/** The character's seeds, in the order they were chosen. Unknown ids are skipped. */
export function seedsOf(state: GameState, content: YearContent | undefined): SeedDef[] {
  const all = content?.seeds?.seeds ?? [];
  return state.character.seeds
    .map((id) => all.find((s) => s.id === id))
    .filter((s): s is SeedDef => s !== undefined);
}

/** Problems with a chosen pair of seeds; empty when they are fine. */
export function checkSeeds(ids: string[], content: YearContent): string[] {
  const want = content.seeds.tuning.pick;
  const problems: string[] = [];
  if (ids.length !== want) problems.push(`Choose exactly ${want} seeds.`);
  if (new Set(ids).size !== ids.length) problems.push('Choose different seeds.');
  for (const id of ids)
    if (!content.seeds.seeds.some((s) => s.id === id)) problems.push(`There is no seed "${id}".`);
  return problems;
}

/** Seeds chosen at random for a life, from its seed: the same life always gets the same. */
export function rollSeeds(seed: string, content: YearContent): string[] {
  const rng = Rng.stream(seed, 'creation', 'seeds');
  const pool = content.seeds.seeds.map((s) => s.id);
  const out: string[] = [];
  while (out.length < content.seeds.tuning.pick && pool.length > 0)
    out.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]!);
  return out;
}

const SEED = 'seed:';
const DOWN = ':down';

/** The seed a modifier key belongs to, or null. */
export function seedOfKey(key: string): { id: string; down: boolean } | null {
  if (!key.startsWith(SEED)) return null;
  const rest = key.slice(SEED.length);
  return rest.endsWith(DOWN)
    ? { id: rest.slice(0, -DOWN.length), down: true }
    : { id: rest, down: false };
}

/** True when a seed bonus already counted earlier in this scene (one per scene). */
function bonusUsed(scene: SceneState): boolean {
  return scene.results.some((r) =>
    r.mods.some((m) => m.value > 0 && seedOfKey(m.key)?.down === false),
  );
}

/**
 * The roll modifiers seeds add for this beat: the first seed whose upside situation
 * fits gives the bonus (once per scene), and every seed whose live downside fits
 * gives the penalty. Situations not on the list are ignored.
 */
export function seedModifiers(
  state: GameState,
  content: YearContent,
  scene: SceneState,
  situations: readonly string[],
): RollModifier[] {
  const file = content.seeds;
  if (!file) return [];
  const known = new Set(file.situations.map((s) => s.id));
  const here = new Set(situations.filter((s) => known.has(s)));
  if (here.size === 0) return [];
  const out: RollModifier[] = [];
  const seeds = seedsOf(state, content);
  if (!bonusUsed(scene)) {
    const helps = seeds.find((s) => s.up.some((t) => here.has(t)));
    if (helps && file.tuning.bonus)
      out.push({ key: `${SEED}${helps.id}`, value: file.tuning.bonus });
  }
  for (const s of seeds)
    if (!s.downOff && s.down.some((t) => here.has(t)) && file.tuning.penalty)
      out.push({ key: `${SEED}${s.id}${DOWN}`, value: file.tuning.penalty });
  return out;
}

/** A beat with real risk: a fight, a foe, or extra difficulty. */
export function realRisk(beat: SceneBeatPlan): boolean {
  return beat.fight || beat.foe !== null || beat.difficulty > 0;
}

/**
 * Growth (D73): +1 for the seed whose bonus counted on a beat with real risk and a
 * roll. The same situation counts at most `streak` times in a row. Mutates `state`.
 */
export function growSeeds(
  state: GameState,
  content: YearContent,
  beat: SceneBeatPlan,
  rolled: boolean,
  mods: RollModifier[],
  situations: readonly string[],
  changes: AppliedChange[],
): void {
  if (!rolled || !realRisk(beat)) return;
  const file = content.seeds;
  for (const m of mods) {
    const k = seedOfKey(m.key);
    if (!k || k.down || m.value <= 0) continue;
    const def = file.seeds.find((s) => s.id === k.id);
    const tag = def?.up.find((t) => situations.includes(t));
    if (!def || !tag) continue;
    const c = state.character;
    const before = c.seedGrowth[k.id] ?? { points: 0, last: null, streak: 0 };
    const streak = before.last === tag ? before.streak + 1 : 1;
    const counts = streak <= file.tuning.streak;
    const after = { points: before.points + (counts ? 1 : 0), last: tag, streak };
    c.seedGrowth = { ...c.seedGrowth, [k.id]: after };
    if (counts)
      changes.push({
        path: `character.seedGrowth.${k.id}.points`,
        before: before.points,
        after: after.points,
      });
  }
}

/** Months a seed's downside costs this beat (Curious backing away). */
export function seedMonths(mods: RollModifier[], content: YearContent): number {
  let months = 0;
  for (const m of mods) {
    const k = seedOfKey(m.key);
    if (!k?.down) continue;
    months += content.seeds.seeds.find((s) => s.id === k.id)?.fixed.backingAwayMonths ?? 0;
  }
  return months;
}

/** Gold seeds add to one work's pay. */
export function seedWorkPay(state: GameState, content: YearContent | undefined): number {
  let pay = 0;
  for (const s of seedsOf(state, content)) {
    pay += s.fixed.workPay ?? 0;
    const after = s.fixed.workPayAfter;
    if (after && state.character.workYears >= after.years) pay += after.amount;
  }
  return pay;
}

/** Health seeds add to a rest here (Watchful away from home or in danger). */
export function seedRest(state: GameState, content: YearContent | undefined): number {
  const c = state.character;
  const place = c.locationId ? state.places[c.locationId] : undefined;
  const danger = Number(place?.attributes.danger ?? 0);
  let heal = 0;
  for (const s of seedsOf(state, content)) {
    const f = s.fixed;
    if (f.restAway === undefined) continue;
    const away = c.locationId !== c.birthplaceId;
    const dangerous = f.dangerAtLeast !== undefined && danger >= f.dangerAtLeast;
    if (away || dangerous) heal += f.restAway;
  }
  return heal;
}

/** How much harder poverty wears the body (Hungry). 1 = no change. */
export function seedPovertyStrain(state: GameState, content: YearContent | undefined): number {
  return seedsOf(state, content).reduce((m, s) => m * (s.fixed.povertyStrain ?? 1), 1);
}

/** True when an option's main path suits one of the character's seeds. */
export function seedSuits(state: GameState, content: YearContent, mainPath: string): boolean {
  return seedsOf(state, content).some((s) => s.paths.includes(mainPath));
}
