import { DEFAULT_AGEING, DEFAULT_DEED_RULES, type Ruleset } from '@hollow/shared';
import { createInitialState } from '../src';

export const RULES: Ruleset = {
  stats: [
    { key: 'body', name: 'Body', start: 5 },
    { key: 'mind', name: 'Mind', start: 5 },
  ],
  affinities: [{ key: 'blood', name: 'Blood' }],
  startingMoney: 10,
  startingHealth: 80,
  traitBudget: { min: -4, max: 6 },
  timeCosts: {
    rest: 1,
    'rest:quiet_season': 3,
    train_stat: 3,
    'train_stat:practise': 1,
    train_path: 3,
    work: 3,
    'work:odd_jobs': 1,
    travel: 1,
    travel_realm: 3,
  },
  creation: { min: 1, max: 10, points: 10 },
  ageGates: {},
  startYear: 1000,
  monthsPerYear: 12,
  ageing: DEFAULT_AGEING,
  deeds: DEFAULT_DEED_RULES,
  memory: { recentYears: 3, keepFrom: 6, keepMax: 5 },
  threads: { maxOpen: 5, fadeYears: 5, keepFrom: 6 },
  importance: {
    default: 1,
    base: { year_pick: 2 },
    sceneOutcomes: { disaster: 4, triumph: 4 },
    rules: [
      { path: 'character.alive', score: 10, why: 'Died', when: 'any', atLeast: 0 },
      { path: 'character.wounds', score: 6, why: 'Lasting wound', when: 'up', atLeast: 0 },
      {
        path: 'character.paths.*.rank',
        score: 5,
        why: 'Rose in a path',
        when: 'up',
        atLeast: 0,
      },
      { path: 'character.items.*', score: 4, why: 'Found an item', when: 'added', atLeast: 0 },
      { path: 'character.health', score: 4, why: 'Badly hurt', when: 'down', atLeast: 25 },
      { path: 'character.repute.*', score: 3, why: 'Reputation shifted', when: 'any', atLeast: 10 },
    ],
  },
  activities: {
    repeatFactor: 0.6,
    restRoll: '1d6+2',
    quietRestRoll: '1d6+2',
    quietRestPer: 3,
    training: {
      hurtAtOrBelow: 1,
      injury: [2, 6],
      bands: [
        { from: 20, gain: 3 },
        { from: 15, gain: 2 },
        { from: 5, gain: 1 },
      ],
      scalePer: 10,
    },
    ways: {
      oddJobs: { pay: '1d4' },
      labour: { pay: '2d6', attributes: ['strength', 'endurance'], divisor: 4 },
      trade: { pay: '1d6', divisor: 4, perRank: 2, pathGrowth: 0.25, minRank: 1 },
      practise: { bands: [{ from: 11, gain: 1 }] },
      study: {
        bands: [
          { from: 18, gain: 2 },
          { from: 8, gain: 1 },
        ],
        pathGrowth: 0.5,
        minRank: 1,
      },
      teacher: { price: 10, bonus: 5 },
      quietSeason: { heal: '3d6+6', strainShare: 0.25 },
    },
  },
};

export function freshState(seed = 'test-seed') {
  return createInitialState(
    {
      saveId: '00000000-0000-4000-8000-000000000001',
      name: 'Test life',
      seed,
      loreVersion: 'test',
      startYear: 1000,
      costLimitUsd: 1,
      createdAt: '2026-12-14T00:00:00.000Z',
      characterName: 'Ilse',
    },
    RULES,
  );
}

let n = 0;
/** Deterministic UUIDs for tests. */
export function uid(): string {
  n += 1;
  return `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
}
