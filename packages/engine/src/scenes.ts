/**
 * Year scenes (D34, D36): deterministic rules for the scene a year-card pick
 * starts. The AI reads intent from the player's words; everything here is
 * rolls, caps and bookkeeping, so the same save always replays the same way.
 */
import {
  OUTCOME_STEPS,
  PATH_IMPACT,
  type AppliedChange,
  type GameState,
  Rng,
  type Ruleset,
  type SceneBeatResult,
  type SceneIntent,
  type SceneState,
  type SceneTemplate,
  type YearContent,
  type YearOptionDef,
} from '@hollow/shared';
import {
  findOption,
  parseLeadOption,
  pickHint,
  realizeReward,
  sceneSize,
  type RewardKind,
} from './rewards';
import { growPath, pathRank, realmHere, renownHere, socialIndex } from './yearcard';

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
  // can turn into something more. Arena bouts keep their count.
  let size = sceneSize(content, option.id);
  let twist = false;
  if ((size === 'instant' || size === 'quiet') && rng.next() < content.rewards.twistChance) {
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

/** One modifier on a roll. Keys: attribute:<id>, path:<id>, judgement, wounds, low_health, or a trait key. */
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

/** The whole scene's outcome step: the last beat counts double. */
export function sceneStep(results: SceneBeatResult[], lastBeatWeight: number): number {
  if (!results.length) return 1;
  let sum = 0;
  let w = 0;
  results.forEach((r, i) => {
    const weight = i === results.length - 1 ? lastBeatWeight : 1;
    sum += r.step * weight;
    w += weight;
  });
  return Math.max(0, Math.min(4, Math.round(sum / w)));
}

export interface SceneEnd {
  step: number;
  legendary: boolean;
  healthLoss: number;
  wounded: boolean;
  summary: string;
}

/**
 * Applies a finished (or abandoned) scene to the cloned state `next`:
 * gains scaled by the outcome and clamped to the rule sheet, penalties,
 * path growth by impact, arena wins, people met. Health loss is returned
 * for the caller to apply through the effect pipeline.
 */
export function finishScene(
  next: GameState,
  content: YearContent,
  rules: Ruleset,
  rng: Rng,
  changes: AppliedChange[],
  left: boolean,
): SceneEnd {
  const n = next.character;
  const scene = n.scene!;
  const o = findOption(content, scene.optionId)!;
  const setup = sceneSetup(content, o.id)!;
  const rw = content.rewards;
  const size = scene.size ?? 'normal';
  const mult = rw.sizes[size].reward;
  const tpl: SceneTemplate = setup.template;
  const t = content.scenes.tuning;
  const caps = tpl.caps;
  const child = n.age < t.childAgeBelow;
  const penaltyShare = child ? t.childPenaltyShare : 1;
  const realm = realmHere(next);
  const rank = pathRank(next, o.paths[0]!);
  const boost = 1 + rank * content.file.tuning.bonus.gainPerRank;
  const statName = (k: string) => rules.stats.find((s) => s.key === k)?.name ?? k;
  const parts: string[] = [];
  const bad: string[] = [];

  n.scene = null;
  changes.push({ path: 'character.scene', before: scene.optionId, after: null });

  if (left && scene.results.length === 0) {
    return {
      step: 1,
      legendary: false,
      healthLoss: 0,
      wounded: false,
      summary: `This year: ${o.name}. I walk away before it begins.`,
    };
  }
  let step = sceneStep(scene.results, t.lastBeatWeight);
  if (left) step = Math.min(step, t.leaveCapStep);
  const share = t.gainShare[step]!;
  const legendary = step === 4 && !left && rng.next() < t.legendaryChance;

  // Attributes, capped by the rule sheet, which grows with the attribute (D36).
  // Bigger scenes give more (D46), and most of it goes to what you actually used.
  if (share > 0) {
    const raw: Record<string, number> = {};
    for (const stat of o.gains.stats) {
      if (n.stats[stat] === undefined) continue;
      const scale = Math.max(1, Math.floor(n.stats[stat] / 10));
      raw[stat] = Math.floor(rng.int(1, 3) * scale * boost * share * mult);
    }
    const used = [
      ...new Set(
        scene.results
          .filter((r) => r.possible && n.stats[r.attribute] !== undefined)
          .map((r) => r.attribute),
      ),
    ];
    const total = Object.values(raw).reduce((a, b) => a + b, 0);
    const usedShare = used.length ? rw.usedShare : 0;
    const alloc: Record<string, number> = {};
    for (const [stat, v] of Object.entries(raw)) alloc[stat] = Math.round(v * (1 - usedShare));
    if (used.length) {
      const each = Math.floor((total * usedShare) / used.length);
      used.forEach((a, i) => {
        const extra = i === 0 ? Math.round(total * usedShare) - each * used.length : 0;
        alloc[a] = (alloc[a] ?? 0) + each + extra;
      });
    }
    const usual = new Set(Object.keys(raw));
    for (const stat of [...Object.keys(raw), ...used.filter((a) => !usual.has(a))]) {
      const cur = n.stats[stat]!;
      let cap = Math.floor((caps.stats + Math.floor(t.capShareOfAttribute * cur)) * mult);
      if (legendary) cap = Math.ceil(cap * t.legendaryCapBoost);
      const floor = step >= 2 && usual.has(stat) ? 1 : 0;
      const gain = Math.min(cap, Math.max(floor, alloc[stat] ?? 0));
      if (gain <= 0) continue;
      n.stats[stat] = cur + gain;
      changes.push({ path: `character.stats.${stat}`, before: cur, after: n.stats[stat] });
      parts.push(`${statName(stat)} +${gain}${usual.has(stat) ? '' : ' (I used it)'}`);
    }
  }

  // Gold: costs always apply; earnings scale with the outcome and the cap grows with standing.
  const goldCap = Math.floor(
    caps.gold *
      mult *
      (1 + Math.max(0, socialIndex(content, n.socialRank)) * t.goldPerSocialStep) *
      (1 + rank * t.goldPerRank),
  );
  let gold = 0;
  if (o.gains.gold) {
    const g = Math.floor(rng.int(o.gains.gold[0], o.gains.gold[1]) * boost);
    // Costs always apply; pay only comes with at least a mixed result (a failed contract pays nothing).
    gold += g < 0 ? g : step >= 2 ? Math.floor(g * share * mult) : 0;
  }
  const won = scene.results.filter((r, i) => scene.plan[i]!.fight && r.step >= 3).length;
  const sc = content.scenes;
  const tier = sc.arena.tiers.find((x) => x.id === scene.setting);
  if (tier && sc.arena.optionIds.includes(o.id)) {
    gold += won * tier.purse;
    if (won > 0) {
      const before = n.arenaWins;
      n.arenaWins += won;
      changes.push({ path: 'character.arenaWins', before, after: n.arenaWins });
      parts.push(`${won} of ${scene.plan.length} bouts won`);
    } else parts.push(`no bouts won`);
  }
  const quarry = sc.hunt.quarry.find((q) => q.id === scene.setting);
  let quarryRenown = 0;
  if (quarry && sc.hunt.optionIds.includes(o.id) && step >= 2) {
    gold += Math.floor(quarry.gold * share);
    quarryRenown = step >= 3 ? quarry.renown : 0;
    parts.push(step >= 3 ? `brought down ${quarry.name}` : `a poor catch`);
  }
  if (gold > 0) gold = Math.min(gold, Math.max(goldCap, 0));
  if (gold !== 0) {
    const before = n.money;
    n.money = Math.max(0, before + gold);
    changes.push({ path: 'character.money', before, after: n.money });
    parts.push(gold > 0 ? `${gold} gold` : `${-gold} gold spent`);
  }

  // Standing: joining needs at least a mixed result, rising in society a success.
  const memberName = (id: string) => content.file.memberships.find((m) => m.id === id)?.name ?? id;
  if (step >= 2 && o.gains.joins && n.memberships[o.gains.joins] === undefined) {
    n.memberships[o.gains.joins] = 1;
    changes.push({ path: `character.memberships.${o.gains.joins}`, before: null, after: 1 });
    parts.push(`joined the ${memberName(o.gains.joins)}`);
  }
  const up = o.gains.membershipRankUp;
  if (step >= 3 && up && n.memberships[up] !== undefined) {
    const def = content.file.memberships.find((m) => m.id === up);
    const before = n.memberships[up];
    n.memberships[up] = Math.min(def?.ranks.length ?? before + 1, before + 1);
    if (n.memberships[up] !== before) {
      changes.push({ path: `character.memberships.${up}`, before, after: n.memberships[up] });
      parts.push(`${memberName(up)} rank up`);
    }
  }
  if (step >= 3 && o.gains.socialStep) {
    const ranks = content.file.socialRanks;
    const i = socialIndex(content, n.socialRank);
    // Options never raise you to the top rank; that takes a story event.
    const j = Math.max(0, Math.min(ranks.length - 2, i + o.gains.socialStep));
    if (j !== i && i >= 0) {
      changes.push({ path: 'character.socialRank', before: n.socialRank, after: ranks[j]!.id });
      n.socialRank = ranks[j]!.id;
      parts.push(`now ${ranks[j]!.name}`);
    }
  }
  const repCap = (base: number) => base + Math.floor(rank) * t.repPerRank;
  if (realm) {
    const renownGain = Math.min(
      repCap(caps.renown),
      Math.floor((o.gains.renown ?? 0) * t.renownShare[step]!) + quarryRenown,
    );
    if (renownGain > 0) {
      const before = n.renown[realm] ?? 0;
      n.renown[realm] = Math.min(100, before + renownGain);
      changes.push({ path: `character.renown.${realm}`, before, after: n.renown[realm] });
      parts.push(`renown +${renownGain}`);
    }
    const nameGain = o.gains.name ?? 0;
    const nameDelta =
      nameGain < 0
        ? Math.max(-caps.nameLoss, nameGain)
        : Math.min(repCap(caps.name), Math.floor(nameGain * (step >= 2 ? 1 : 0)));
    if (nameDelta !== 0) {
      const before = n.repute[realm] ?? 0;
      n.repute[realm] = Math.max(-100, Math.min(100, before + nameDelta));
      changes.push({ path: `character.repute.${realm}`, before, after: n.repute[realm] });
    }
  }

  // Penalties: a disaster always brings the risk, a failure brings it by chance.
  const maxH = n.maxHealth ?? 100;
  const healthCap = Math.floor((caps.healthPct / 100) * maxH * penaltyShare);
  let healthLoss = 0;
  scene.results.forEach((r, i) => {
    if (!scene.plan[i]!.fight) return;
    if (r.step === 0) healthLoss += Math.ceil((maxH * t.fightHealthLossPct.disaster) / 100);
    else if (r.step === 1) healthLoss += Math.ceil((maxH * t.fightHealthLossPct.failure) / 100);
  });
  if (o.risk && step <= 1) {
    const cut = Math.min(
      content.file.tuning.bonus.riskCutMax,
      rank * content.file.tuning.bonus.riskCutPerRank,
    );
    const riskHit = step === 0 || rng.next() < (o.risk.chance / 100) * (1 - cut);
    if (riskHit) {
      bad.push(o.risk.label);
      if (o.risk.health) healthLoss += rng.int(o.risk.health[0], o.risk.health[1]);
      if (o.risk.gold) {
        const loss = Math.min(
          Math.floor(caps.goldLoss * penaltyShare * (1 + rank * t.goldPerRank)),
          -rng.int(o.risk.gold[0], o.risk.gold[1]),
        );
        const before = n.money;
        n.money = Math.max(0, before - Math.max(0, loss));
        if (n.money !== before) {
          changes.push({ path: 'character.money', before, after: n.money });
          bad.push(`I lose ${before - n.money} gold`);
        }
      }
      if (realm && o.risk.name) {
        const before = n.repute[realm] ?? 0;
        const d = Math.max(-Math.ceil(caps.nameLoss * penaltyShare), o.risk.name);
        n.repute[realm] = Math.max(-100, before + d);
        changes.push({ path: `character.repute.${realm}`, before, after: n.repute[realm] });
        bad.push('your name suffers');
      }
      if (realm && o.risk.renown) {
        const before = n.renown[realm] ?? 0;
        n.renown[realm] = Math.max(0, before + o.risk.renown);
        changes.push({ path: `character.renown.${realm}`, before, after: n.renown[realm] });
      }
    }
  }
  healthLoss = Math.min(healthLoss, healthCap);
  // A lasting wound: only on a disaster that drew blood, and never in childhood (D36).
  const wounded = step === 0 && healthLoss > 0 && n.age >= t.woundFromAge;
  if (wounded) {
    const beforeW = n.wounds;
    n.wounds += 1;
    changes.push({ path: 'character.wounds', before: beforeW, after: n.wounds });
    const beforeM = maxH;
    // Each wound takes 5% of max health (D36), at least 1 point.
    const loss = Math.max(1, Math.round((maxH * t.woundMaxHealthPct) / 100));
    n.maxHealth = Math.max(t.minMaxHealth, maxH - loss);
    changes.push({ path: 'character.maxHealth', before: beforeM, after: n.maxHealth });
    if (n.health > n.maxHealth) {
      changes.push({ path: 'character.health', before: n.health, after: n.maxHealth });
      n.health = n.maxHealth;
    }
    bad.push('a wound that will not fully heal');
  }
  if (healthLoss > 0) bad.push(`I lose ${healthLoss} health`);

  // Paths grow by the option's impact, scaled by the outcome (D34).
  o.paths.forEach((p, i) => {
    const cur = pathRank(next, p);
    const fresh = cur < t.freshStartBelow ? t.freshStartGrowth : 1;
    const share = i === 0 ? 1 : t.secondPathShare;
    const amount = Math.round(setup.impact * t.impactShare[step]! * fresh * share * 100) / 100;
    const r = growPath(n.paths, p, amount, n.age, content);
    changes.push({ path: `character.paths.${p}.rank`, before: r.before, after: r.after });
  });

  // Someone from the scene may stay in the story (hooks for Milestone 2.5).
  // People met are dormant data until the player seeks them out (D39).
  const meet = rng.next() < t.personChance;
  if (legendary || meet) {
    const role = tpl.roles[rng.int(0, tpl.roles.length - 1)]!;
    n.hooks.push({ year: next.meta.currentYear, age: n.age, optionId: o.id, role, legendary });
    changes.push({ path: 'character.hooks', before: null, after: role });
  }

  // One real thing (D46): a normal or big scene that went at least mixed always gives
  // something besides numbers, if nothing the player aimed at already did.
  const ctx = { template: tpl.id, source: o.id, big: size === 'big' };
  const got: string[] = [...scene.events];
  if (!left && step >= 2 && (size === 'normal' || size === 'big') && scene.events.length === 0) {
    const kind = rw.defaultReward[tpl.id] ?? 'find';
    const line =
      realizeReward(next, content, kind, ctx, rng, changes) ??
      realizeReward(next, content, 'find', ctx, rng, changes);
    if (line) got.push(line);
  }
  // A lead step: success moves it on, the last step pays off and closes it.
  const lead = parseLeadOption(content, o.id);
  if (lead) {
    const open = n.leads.find((l) => l.id === lead.lead.id);
    if (open) {
      open.touched = next.meta.currentYear;
      if (step >= 2 && !left) {
        if (lead.step + 1 >= lead.lead.steps.length) {
          n.leads = n.leads.filter((l) => l !== open);
          n.leadsDone.push(lead.lead.id);
          changes.push({
            path: `character.leads.${lead.lead.id}`,
            before: open.step,
            after: 'done',
          });
          for (const p of lead.lead.payoff) {
            const line = realizeReward(
              next,
              content,
              p as RewardKind,
              { ...ctx, big: true },
              rng,
              changes,
            );
            if (line) got.push(line);
          }
          got.push(`${lead.lead.name}: done`);
        } else {
          open.step = lead.step + 1;
          changes.push({
            path: `character.leads.${lead.lead.id}`,
            before: lead.step,
            after: open.step,
          });
          got.push(`${lead.lead.name}: next, ${lead.lead.steps[open.step]}`);
        }
      }
    }
  }
  if (got.length) parts.push(...got);

  const word = OUTCOME_STEPS[step]!;
  const summary =
    `This year: ${o.name}, ${left ? 'left early, ' : ''}${word}.` +
    (legendary ? ' A legendary turn: people will talk about this for years.' : '') +
    (parts.length ? ` ${parts.join(', ')}.` : '') +
    (bad.length ? ` ${bad.join(', ')}.` : '');
  return { step, legendary, healthLoss, wounded, summary };
}

/**
 * Turns what a reply aimed at into rewards as the beat happens (D46). Mixed or
 * better realizes the aim; a disaster while trying to befriend makes an enemy.
 * At most eventsPerScene per scene. Lines go on the scene for the narrator.
 */
export function beatEvents(
  next: GameState,
  content: YearContent,
  aims: SceneIntent['aims'],
  pursuesHint: boolean,
  step: number,
  rng: Rng,
  changes: AppliedChange[],
): string[] {
  const n = next.character;
  const scene = n.scene;
  if (!scene) return [];
  const setup = sceneSetup(content, scene.optionId);
  if (!setup) return [];
  const ctx = { template: setup.template.id, source: scene.optionId, big: scene.size === 'big' };
  const out: string[] = [];
  // Knowledge is only learned by going after the scene's hint (Dave): asking about some
  // other topic gives nothing, and the hint is never handed over unasked.
  const wants: SceneIntent['aims'] = [...new Set(aims ?? [])]
    .filter((a) => a !== 'learn')
    .slice(0, 2);
  if (pursuesHint && scene.hint && !n.knowledge.includes(scene.hint)) wants.unshift('learn');
  for (const aim of wants) {
    if (scene.events.length >= content.rewards.eventsPerScene) break;
    const kind: RewardKind | null =
      step >= 2 ? aim : aim === 'befriend' && step === 0 ? 'rival' : null;
    if (!kind) continue;
    const line = realizeReward(
      next,
      content,
      kind,
      aim === 'learn' ? { ...ctx, knowledgeId: scene.hint! } : ctx,
      rng,
      changes,
    );
    if (line) {
      scene.events.push(line);
      out.push(line);
    }
  }
  return out;
}
