import { SAVE_SCHEMA_VERSION, type GameState, type Ruleset } from '@hollow/shared';

export interface NewLifeInput {
  saveId: string;
  name: string;
  seed: string;
  loreVersion: string;
  startYear: number;
  costLimitUsd: number;
  createdAt: string;
  characterName: string;
}

/** A fresh state with ruleset defaults. Character creation proper arrives in Milestone 2. */
export function createInitialState(input: NewLifeInput, rules: Ruleset): GameState {
  return {
    meta: {
      saveId: input.saveId,
      name: input.name,
      seed: input.seed,
      schemaVersion: SAVE_SCHEMA_VERSION,
      loreVersion: input.loreVersion,
      currentYear: input.startYear,
      monthsLeft: 12,
      costLimitUsd: input.costLimitUsd,
      createdAt: input.createdAt,
      endedAt: null,
    },
    character: {
      id: 'char_player',
      name: input.characterName,
      age: 0,
      alive: true,
      health: rules.startingHealth,
      stats: Object.fromEntries(rules.stats.map((s) => [s.key, s.start])),
      affinities: Object.fromEntries(rules.affinities.map((a) => [a.key, 0])),
      traits: [],
      conditions: [],
      locationId: null,
      money: rules.startingMoney,
      reputation: 0,
      flags: [],
      bloodlineId: null,
      backgroundId: null,
      birthplaceId: null,
      birthYear: input.startYear,
    },
    npcs: {},
    places: {},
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
