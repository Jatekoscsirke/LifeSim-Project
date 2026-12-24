/** What the debug panel shows (D63): the character's values and every list it picks from. */
import {
  ageingRate,
  bodyOf,
  deathRisk,
  ineligibleReason,
  pathWeights,
  realmHere,
} from '@hollow/engine';
import type {
  DebugInfoView,
  EventLogEntry,
  GameState,
  SceneMemory,
  StoryThread,
} from '@hollow/shared';
import type { LoreBible } from '../lore/importer';
import { findOption } from '@hollow/engine';
import { rememberedMemories } from './memory';
import { threadAt, yearsLeft } from './threads';

export function buildDebugInfo(
  state: GameState,
  lore: LoreBible,
  log: EventLogEntry[],
  memories: SceneMemory[] = [],
  threads: StoryThread[] = [],
): DebugInfoView {
  const c = state.character;
  const file = lore.yearContent.file;
  const weights = pathWeights(state, lore.yearContent);
  const realm = realmHere(state);
  const realmName = (id: string | null) => lore.realms.find((r) => r.id === id)?.name ?? '';
  const pathName = (id: string) => file.paths.find((p) => p.id === id)?.name ?? id;
  return {
    age: c.age,
    health: c.health,
    maxHealth: c.maxHealth,
    money: c.money,
    monthsLeft: state.meta.monthsLeft,
    monthsPerYear: lore.rules.monthsPerYear,
    alive: c.alive,
    stats: lore.rules.stats.map((s) => ({ key: s.key, name: s.name, value: c.stats[s.key] ?? 0 })),
    paths: file.paths.map((p) => ({
      id: p.id,
      name: p.name,
      rank: c.paths[p.id]?.rank ?? 0,
      weight: Math.round((weights[p.id] ?? 0) * 100) / 100,
    })),
    socialRank: c.socialRank,
    socialRanks: file.socialRanks.map((r) => ({ id: r.id, name: r.name })),
    memberships: file.memberships.map((m) => ({
      id: m.id,
      name: m.name,
      rank: c.memberships[m.id] ?? null,
    })),
    realmName: realm ? realmName(realm) : null,
    renown: realm ? (c.renown[realm] ?? 0) : 0,
    repute: realm ? (c.repute[realm] ?? 0) : 0,
    locationId: c.locationId,
    places: Object.values(state.places)
      .filter((p) => p.kind !== 'other')
      .map((p) => ({ id: p.id, name: p.name, realm: realmName(p.regionId) }))
      .sort((a, b) => a.realm.localeCompare(b.realm) || a.name.localeCompare(b.name)),
    flags: [...c.flags],
    conditions: c.conditions.map((x) => ({
      id: x.id,
      name: x.name,
      kind: x.kind,
      remainingYears: x.remainingYears,
    })),
    options: [...lore.yearContent.options]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((o) => ({
        id: o.id,
        name: o.name,
        ages: `${o.ages.min}${o.ages.max === null ? '+' : `-${o.ages.max}`}`,
        paths: o.paths.map(pathName),
        blocked: ineligibleReason(state, lore.yearContent, o),
      })),
    debugUsed: state.meta.debugUsed,
    body: (() => {
      const b = bodyOf(state);
      const a = lore.rules.ageing;
      const r2 = (n: number) => Math.round(n * 100) / 100;
      return {
        age: r2(b.age),
        strain: r2(b.strain),
        condition: b.condition,
        risk: Math.round(deathRisk(c.age, b.age + b.strain, a) * 1000) / 10,
        rate: r2(ageingRate(state, a)),
      };
    })(),
    seeds: lore.yearContent.seeds.seeds.map((s) => ({
      id: s.id,
      name: s.name,
      has: c.seeds.includes(s.id),
      points: c.seedGrowth[s.id]?.points ?? 0,
      last: c.seedGrowth[s.id]?.last ?? null,
    })),
    knowledge: lore.yearContent.rewards.knowledge.map((k) => ({
      id: k.id,
      text: k.text,
      known: c.knowledge.includes(k.id),
      heard: (c.heard ?? []).includes(k.id),
    })),
    events: [...log].reverse().map((e) => ({
      seq: e.seq,
      year: e.year,
      age: e.age,
      kind: e.data.job ? `${e.kind}: ${String(e.data.job)}` : e.kind,
      importance: e.importance,
      why: Array.isArray(e.data.why) ? e.data.why.map(String) : [],
      summary: e.summary,
    })),
    memories: (() => {
      const sent = new Set(rememberedMemories(memories, state.meta.currentYear, lore.rules.memory));
      return [...memories].reverse().map((m) => ({
        year: m.year,
        age: m.age,
        option:
          m.kind === 'deed'
            ? 'Own deed'
            : (findOption(lore.yearContent, m.optionId)?.name ?? m.optionId),
        importance: m.importance,
        source: m.source,
        sent: sent.has(m),
        summary: m.summary,
        facts: m.facts,
        people: m.people.map((p) => `${p.name} (${p.role})`),
      }));
    })(),
    threads: [...threads].reverse().map((raw) => {
      const t = threadAt(raw, state.meta.currentYear, lore.rules.threads);
      return {
        id: t.id,
        kind: t.kind,
        status: t.status,
        year: t.year,
        importance: t.importance,
        yearsLeft:
          t.status === 'open' ? yearsLeft(t, state.meta.currentYear, lore.rules.threads) : null,
        sent: t.status === 'open',
        text: t.text,
        person: t.person ? `${t.person.name} (${t.person.role})` : null,
      };
    }),
  };
}
