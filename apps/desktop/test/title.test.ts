import { describe, expect, it } from 'vitest';
import { menuItems, stepIndex } from '../src/renderer/src/screens/titleMenu';

describe('main menu (D79)', () => {
  it('shows Continue, New Game, Settings and Quit when there are saves', () => {
    expect(menuItems(2).map((i) => i.label)).toEqual(['Continue', 'New Game', 'Settings', 'Quit']);
  });

  it('hides Continue when there is no life to continue', () => {
    expect(menuItems(0).map((i) => i.id)).toEqual(['new', 'settings', 'quit']);
  });

  it('moves with the arrow keys and wraps at both ends', () => {
    expect(stepIndex(0, 1, 4)).toBe(1);
    expect(stepIndex(3, 1, 4)).toBe(0);
    expect(stepIndex(0, -1, 4)).toBe(3);
  });
});
