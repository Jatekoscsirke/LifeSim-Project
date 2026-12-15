import type { Ruleset } from '@hollow/shared';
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
  timeCosts: { rest: 1, train_stat: 3, work: 3, travel: 1, travel_realm: 3 },
  creation: { min: 1, max: 10, points: 10 },
  ageGates: {},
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
