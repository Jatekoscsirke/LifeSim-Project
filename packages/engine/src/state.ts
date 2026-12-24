import { SAVE_SCHEMA_VERSION, type GameState, type Place, type Ruleset } from '@hollow/shared';

export interface NewLifeInput {
  saveId: string;
  name: string;
  seed: string;
  loreVersion: string;
  startYear: number;
  costLimitUsd: number;
  createdAt: string;
  characterName: string;
  /** Starting attributes (already checked or rolled). Defaults to the ruleset's start values. */
  stats?: Record<string, number>;
  realmId?: string;
  bloodlineId?: string;
  backgroundId?: string;
  /** Head start from the background (D31): path ranks and social rank. */
  start?: { paths?: Record<string, number>; socialRank?: string; arenaWins?: number };
  /** The generated world; the character starts in `homeId`. */
  world?: { places: Record<string, Place>; homeId: string };
  /** Seed traits chosen or rolled at birth (D73), and the omen if the life was described. */
  seeds?: string[];
  omen?: string | null;
}

/** A new life at age 0. */
export function createInitialState(input: NewLifeInput, rules: Ruleset): GameState {
  return {
    meta: {
      saveId: input.saveId,
      name: input.name,
      seed: input.seed,
      schemaVersion: SAVE_SCHEMA_VERSION,
      loreVersion: input.loreVersion,
      currentYear: input.startYear,
      monthsLeft: rules.monthsPerYear,
      costLimitUsd: input.costLimitUsd,
      createdAt: input.createdAt,
      endedAt: null,
      debugUsed: false,
    },
    character: {
      id: 'char_player',
      name: input.characterName,
      age: 0,
      alive: true,
      health: rules.startingHealth,
      stats: input.stats ?? Object.fromEntries(rules.stats.map((s) => [s.key, s.start])),
      affinities: Object.fromEntries(rules.affinities.map((a) => [a.key, 0])),
      traits: [],
      conditions: [],
      locationId: input.world?.homeId ?? null,
      money: rules.startingMoney,
      reputation: 0,
      flags: [],
      bloodlineId: input.bloodlineId ?? null,
      backgroundId: input.backgroundId ?? null,
      birthplaceId: input.world?.homeId ?? null,
      birthYear: input.startYear,
      realmId: input.realmId ?? null,
      paths: Object.fromEntries(
        Object.entries(input.start?.paths ?? {}).map(([id, rank]) => [
          id,
          { rank, peak: rank, lastGrownAge: null },
        ]),
      ),
      socialRank: input.start?.socialRank ?? 'commoner',
      memberships: {},
      renown: {},
      repute: {},
      yearCard: null,
      yearPicks: [],
      scene: null,
      wounds: 0,
      maxHealth: 100,
      arenaWins: input.start?.arenaWins ?? 0,
      hooks: [],
      items: [],
      knowledge: [],
      discoveries: [],
      leads: [],
      leadsDone: [],
      heard: [],
      body: null,
      deathbed: false,
      death: null,
      seeds: [...(input.seeds ?? [])],
      seedGrowth: {},
      omen: input.omen ?? null,
      workYears: 0,
      workWay: null,
      carry: null,
    },
    npcs: {},
    places: input.world?.places ?? {},
    items: {},
    traits: {},
    threads: {},
    playerFacts: [],
    activityCounts: {},
  };
}

/** Canonical JSON (sorted keys) so two states can be compared byte for byte. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
      );
    }
    return v;
  });
}
