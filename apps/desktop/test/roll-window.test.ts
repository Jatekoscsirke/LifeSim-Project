import { describe, expect, it } from 'vitest';
import { facesLabel, rollSum } from '../src/renderer/src/play/RollWindow';

describe('roll window: words on the rows and the result', () => {
  // d20 +4 against 14, cautious: 1-9 failure, 10-13 mixed, 14-20 success.
  const faces = [...Array(9).fill(1), ...Array(4).fill(2), ...Array(7).fill(3)] as number[];

  it('names the rolls that land in each row', () => {
    expect(facesLabel(faces, 1)).toBe('rolls 1\u20139');
    expect(facesLabel(faces, 2)).toBe('rolls 10\u201313');
    expect(facesLabel(faces, 3)).toBe('rolls 14\u201320');
    expect(facesLabel(faces, 4)).toBe('out of reach');
    expect(facesLabel([...faces.slice(0, 19), 4], 4)).toBe('roll 20');
    const split = faces.map((s, i) => (i === 0 || i === 19 ? 0 : s));
    expect(facesLabel(split, 0)).toBe('rolls 1, 20');
  });

  it('shows the sum, with a minus for a negative bonus', () => {
    expect(rollSum({ roll: 15, bonus: 4, target: 14, step: 3 })).toBe('15 + 4 = 19');
    expect(rollSum({ roll: 7, bonus: -2, target: 10, step: 1 })).toBe('7 \u2212 2 = 5');
  });
});
