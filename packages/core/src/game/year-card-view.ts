/** The year card view (D31, D32, D46): the card's options, paths, standing and belongings. */
import {
  bodyOf,
  bodyWarning,
  nameHere,
  pathRank,
  pathWeights,
  renownHere,
  gearBonus,
  scoreOptions,
  findOption,
  sceneSize,
  parseLeadOption,
  possibleRewards,
} from '@hollow/engine';
import {
  Rng,
  type YearOptionDef,
  type GameState,
  type YearCardOptionView,
  type YearCardView,
} from '@hollow/shared';
import type { LoreBible } from '../lore/importer';

/** This year's card and the character's paths and standing, ready to show. */
export function buildYearCardView(state: GameState, lore: LoreBible): YearCardView {
  const content = lore.yearContent;
  const c = state.character;
  const file = content.file;
  const pathName = (id: string) => file.paths.find((p) => p.id === id)?.name ?? id;
  // Reasons don't depend on the random part, so any fixed stream will do.
  const { scored } = scoreOptions(state, content, new Rng(`view:${state.meta.seed}`));
  const card = c.yearCard && c.yearCard.year === state.meta.currentYear ? c.yearCard : null;
  const describe = (o: YearOptionDef) => {
    const g = o.gains;
    const bits = [...g.stats.map((x) => lore.rules.stats.find((s) => s.key === x)?.name ?? x)];
    if (g.gold) bits.push(g.gold[1] < 0 ? 'costs gold' : 'gold');
    const memberName = (id: string) => file.memberships.find((m) => m.id === id)?.name ?? id;
    if (g.joins && c.memberships[g.joins] === undefined)
      bits.push(`join the ${memberName(g.joins)}`);
    if (g.socialStep) bits.push('social rank');
    if (g.renown) bits.push('renown');
    return bits.join(', ');
  };
  const options: YearCardOptionView[] = (card?.optionIds ?? []).flatMap((id) => {
    const o = findOption(content, id);
    if (!o) return [];
    const lead = parseLeadOption(content, id);
    const rank = pathRank(state, o.paths[0]!);
    return [
      {
        id: o.id,
        name: o.name,
        description: o.description,
        paths: o.paths.map(pathName),
        gains: describe(o),
        risk: o.risk?.label ?? o.riskText ?? null,
        risky: Boolean(o.risk),
        wildcard: card?.wildcardId === o.id,
        bonusPct: Math.round(rank * file.tuning.bonus.gainPerRank * 100),
        reasons: lead
          ? [`Follow-up: ${lead.lead.name}`]
          : (scored.find((x) => x.option.id === o.id)?.reasons ?? []),
        lead: Boolean(lead),
        size: sceneSize(content, o.id),
        rewards: possibleRewards(state, content, o.id),
        score: (() => {
          const x = scored.find((y) => y.option.id === o.id);
          return x ? Math.round(x.score * 100) / 100 : null;
        })(),
      },
    ];
  });
  const weights = pathWeights(state, content);
  const realm = state.character.locationId
    ? (state.places[state.character.locationId]?.regionId ?? c.realmId)
    : c.realmId;
  return {
    year: state.meta.currentYear,
    age: c.age,
    hasCard: Boolean(card),
    pickedId: card?.pickedId ?? null,
    options,
    warning: bodyWarning(state, lore.rules),
    profile: {
      deathbed: c.deathbed
        ? {
            prompt: lore.epitaph.lastMoment.prompt,
            facings: Object.entries(lore.epitaph.lastMoment.facings).map(([id, f]) => ({
              id,
              label: f.label,
              line: f.line,
            })),
          }
        : null,
      body: (() => {
        const b = bodyOf(state);
        const lines = lore.rules.ageing.conditions[b.condition];
        return { condition: b.condition, name: lines.name, about: lines.about };
      })(),
      death: c.death
        ? {
            causeText: c.death.causeText,
            age: c.death.age,
            year: c.death.year,
            place: c.death.placeId ? (state.places[c.death.placeId]?.name ?? null) : null,
          }
        : null,
      paths: file.paths
        .map((p) => ({
          id: p.id,
          name: p.name,
          rank: Math.round((c.paths[p.id]?.rank ?? 0) * 10) / 10,
          weight: weights[p.id] ?? 0,
        }))
        .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name)),
      socialRank: file.socialRanks.find((r) => r.id === c.socialRank)?.name ?? c.socialRank,
      memberships: Object.entries(c.memberships).map(([id, r]) => {
        const m = file.memberships.find((x) => x.id === id);
        return { name: m?.name ?? id, rank: m?.ranks[r - 1] ?? `rank ${r}` };
      }),
      realmName: lore.realms.find((r) => r.id === realm)?.name ?? null,
      renown: renownHere(state),
      name: nameHere(state, content),
      items: c.items.map((i) => ({
        name: i.name,
        about: i.about,
        helps: i.helps ? (lore.rules.stats.find((x) => x.key === i.helps)?.name ?? i.helps) : null,
        rare: i.rare,
        bonus: gearBonus(content, i),
      })),
      knowledge: c.knowledge.flatMap((id) => {
        const k = content.rewards.knowledge.find((x) => x.id === id);
        return k ? [{ text: k.text, kind: k.kind }] : [];
      }),
      discoveries: c.discoveries.flatMap((id) => {
        const d = content.rewards.discoveries.find((x) => x.id === id);
        return d ? [d.name] : [];
      }),
      leads: c.leads.flatMap((l) => {
        const d = content.rewards.leads.find((x) => x.id === l.id);
        if (!d) return [];
        const yearsLeft = Math.max(
          0,
          content.rewards.leadRules.fadeYears - (state.meta.currentYear - l.touched),
        );
        return [{ name: d.name, next: d.steps[l.step] ?? d.steps.at(-1)!, yearsLeft }];
      }),
    },
  };
}
