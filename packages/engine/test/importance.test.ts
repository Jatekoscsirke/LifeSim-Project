import { describe, expect, it } from 'vitest';
import type { ActionOutcome, AppliedChange } from '@hollow/shared';
import { scoreImportance } from '../src';
import { RULES } from './helpers';

const outcome = (kind: string, changes: AppliedChange[], beatStep?: number): ActionOutcome => ({
  actionId: '00000000-0000-4000-8000-000000000099',
  kind,
  result: 'success',
  reason: null,
  monthsUsed: 0,
  rolls: [],
  changes,
  plainSummary: '',
  ...(beatStep === undefined ? {} : { beatStep }),
});

describe('event log importance', () => {
  it('scores an ordinary action at its base', () => {
    expect(scoreImportance(outcome('rest', []), RULES)).toEqual({ score: 1, why: [] });
    expect(scoreImportance(outcome('year_pick', []), RULES)).toEqual({ score: 2, why: [] });
  });

  it('takes the highest matching rule and lists every reason, highest first', () => {
    const r = scoreImportance(
      outcome('scene_reply', [
        { path: 'character.items.i1', before: null, after: 'Old knife' },
        { path: 'character.health', before: 60, after: 0 },
        { path: 'character.alive', before: true, after: false },
      ]),
      RULES,
    );
    expect(r).toEqual({ score: 10, why: ['Died', 'Found an item', 'Badly hurt'] });
  });

  it('matches * against one path part only', () => {
    const up = outcome('age_up', [{ path: 'character.paths.soldier.rank', before: 1, after: 2 }]);
    expect(scoreImportance(up, RULES).score).toBe(5);
    const wrong = outcome('age_up', [{ path: 'character.paths.soldier', before: 1, after: 2 }]);
    expect(scoreImportance(wrong, RULES).score).toBe(1);
  });

  it('respects when and atLeast', () => {
    // A path fading is not a rise.
    const fade = outcome('age_up', [{ path: 'character.paths.soldier.rank', before: 2, after: 1 }]);
    expect(scoreImportance(fade, RULES).score).toBe(1);
    // A small scrape is not "badly hurt"; a big hit is.
    const scrape = outcome('train_stat', [{ path: 'character.health', before: 80, after: 76 }]);
    expect(scoreImportance(scrape, RULES).score).toBe(1);
    const hit = outcome('train_stat', [{ path: 'character.health', before: 80, after: 50 }]);
    expect(scoreImportance(hit, RULES)).toEqual({ score: 4, why: ['Badly hurt'] });
    // `any` with atLeast counts both directions.
    const shame = outcome('year_pick', [{ path: 'character.repute.r1', before: 5, after: -10 }]);
    expect(scoreImportance(shame, RULES).score).toBe(3);
    // An item already held is not "found".
    const kept = outcome('rest', [{ path: 'character.items.i1', before: 'a', after: 'b' }]);
    expect(scoreImportance(kept, RULES).score).toBe(1);
  });

  it('scores a disaster or triumph in a scene', () => {
    expect(scoreImportance(outcome('scene_reply', [], 0), RULES)).toEqual({
      score: 4,
      why: ['Scene disaster'],
    });
    expect(scoreImportance(outcome('scene_reply', [], 2), RULES).score).toBe(1);
  });
});
