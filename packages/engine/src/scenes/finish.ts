/** Year scenes (D36, D46): ending a scene, with its gains, costs and path growth. */
import {
  OUTCOME_STEPS,
  type AppliedChange,
  type GameState,
  Rng,
  type Ruleset,
  type SceneBeatResult,
  type SceneTemplate,
  type YearContent,
} from '@hollow/shared';
import { findOption, parseLeadOption, realizeReward, type RewardKind } from '../rewards';
import { growPath, pathRank, realmHere, socialIndex } from '../yearcard';
import { sceneSetup } from './start';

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
