/** Year scenes (D34, D36): setting up a scene when the year's pick is made. */
import {
  PATH_IMPACT,
  type GameState,
  Rng,
  type SceneState,
  type YearContent,
  type YearOptionDef,
} from '@hollow/shared';
import { parseLeadOption, pickHint, sceneSize } from '../rewards';
import { renownHere } from '../yearcard';

export function sceneSetup(content: YearContent, optionId: string) {
  const lead = parseLeadOption(content, optionId);
  if (lead) {
    const template = content.scenes.templates.find((t) => t.id === lead.lead.template);
    return template ? { template, impact: PATH_IMPACT.serious } : null;
  }
  const m = content.scenes.options[optionId];
  const template = m ? content.scenes.templates.find((t) => t.id === m.template) : undefined;
  if (!m || !template) return null;
  return { template, impact: PATH_IMPACT[m.impact] };
}

/** The arena tier a character fights at: the highest one they qualify for. */
export function arenaTier(state: GameState, content: YearContent) {
  const tiers = content.scenes.arena.tiers;
  const renown = renownHere(state);
  let tier = tiers[0]!;
  for (const t of tiers)
    if (state.character.arenaWins >= t.minWins && renown >= t.minRenown) tier = t;
  return tier;
}

/** Builds the scene's beats when the pick is made. Uses the pick's random stream. */
export function startScene(
  state: GameState,
  content: YearContent,
  option: YearOptionDef,
  rng: Rng,
): SceneState | null {
  const setup = sceneSetup(content, option.id);
  if (!setup) return null;
  const { template } = setup;
  const base = template.beats.map((b) => ({
    label: b.label,
    attributes: b.attributes,
    fight: b.fight,
    difficulty: b.difficulty,
    foe: null as string | null,
  }));
  let plan = base;
  let setting: string | null = null;
  const sc = content.scenes;
  if (sc.arena.optionIds.includes(option.id)) {
    const tier = arenaTier(state, content);
    setting = tier.id;
    const fight = template.beats.find((b) => b.fight) ?? template.beats[0]!;
    // A new opponent every bout (playtest, Dave): drawn without repeats, and when a tier
    // has fewer opponents than bouts, the list starts over but never twice in a row.
    const foes: string[] = [];
    let pool: string[] = [];
    for (let i = 0; i < tier.bouts; i++) {
      if (!pool.length)
        pool = tier.opponents.filter((o) => o !== foes.at(-1) || tier.opponents.length === 1);
      const pick = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
      foes.push(pick);
      if (!pool.length)
        pool = tier.opponents.filter((o) => o !== pick || tier.opponents.length === 1);
    }
    plan = foes.map((foe, i) => ({
      label: `${tier.name}, bout ${i + 1}`,
      attributes: fight.attributes,
      fight: true,
      difficulty: tier.difficulty + i,
      foe,
    }));
  } else if (sc.hunt.optionIds.includes(option.id)) {
    const place = state.character.locationId ? state.places[state.character.locationId] : undefined;
    const kind = place?.kind ?? 'other';
    const fits = sc.hunt.quarry.filter(
      (q) => q.where.includes(kind) && q.minAge <= state.character.age,
    );
    const pool = fits.length ? fits : [sc.hunt.quarry[0]!];
    const q = pool[rng.int(0, pool.length - 1)]!;
    setting = q.id;
    plan = base.map((b) => ({
      ...b,
      difficulty: b.fight ? b.difficulty + q.danger : b.difficulty,
      foe: b.fight || b.label.toLowerCase().includes('track') ? q.name : null,
    }));
  }
  // Size (D46): how much is happening decides the number of beats. A quiet year
  // can turn into something more; a quick year always plays itself, as its label
  // says (Dave). Arena bouts keep their count.
  let size = sceneSize(content, option.id);
  let twist = false;
  // Drawn for quick years too, so the scene's other rolls stay where they were.
  const twistRoll = size === 'instant' || size === 'quiet' ? rng.next() : 1;
  if (size === 'quiet' && twistRoll < content.rewards.twistChance) {
    size = 'normal';
    twist = true;
  }
  if (!sc.arena.optionIds.includes(option.id)) {
    const [lo, hi] = content.rewards.sizes[size].beats;
    const count = Math.max(1, Math.min(plan.length, rng.int(lo, hi)));
    // Keep the last beats: they hold the moment that matters (the bout, the encounter).
    plan = plan.slice(plan.length - count);
  }
  return {
    optionId: option.id,
    templateId: template.id,
    year: state.meta.currentYear,
    plan,
    results: [],
    setting,
    size,
    twist,
    events: [],
    // Its own stream, so the hint never shifts the scene's other rolls (older saves replay).
    hint: pickHint(
      state,
      content,
      template.id,
      option.id,
      Rng.stream(state.meta.seed, 'scene_hint', `${state.meta.currentYear}:${option.id}`),
    ),
  };
}
