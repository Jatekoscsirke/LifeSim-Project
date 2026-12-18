import { describe, expect, it } from 'vitest';
import { baseName, hashOf, pickPlaceArt, pickPortrait } from '../src/renderer/src/play/art';

describe('game-style play screen: art', () => {
  const places = {
    '../assets/places/capital-vesperglass.webp': 'cap.webp',
    '../assets/places/town-bellwake.webp': 'town.webp',
    '../assets/places/village-hartshollow.webp': 'v1.webp',
    '../assets/places/village-ribwater.webp': 'v2.webp',
  };

  it('picks a picture of the place kind', () => {
    expect(pickPlaceArt(places, { id: 'p1', kind: 'capital' })).toBe('cap.webp');
    expect(pickPlaceArt(places, { id: 'p1', kind: 'town' })).toBe('town.webp');
    expect(['v1.webp', 'v2.webp']).toContain(pickPlaceArt(places, { id: 'p9', kind: 'village' }));
  });

  it('always picks the same picture for the same place', () => {
    const a = pickPlaceArt(places, { id: 'hamlet-7', kind: 'village' });
    expect(pickPlaceArt(places, { id: 'hamlet-7', kind: 'village' })).toBe(a);
  });

  it('falls back to any picture when no kind matches, and to none when there is no art', () => {
    expect(pickPlaceArt(places, { id: 'x', kind: 'hamlet' })).not.toBeNull();
    expect(pickPlaceArt({}, { id: 'x', kind: 'town' })).toBeNull();
  });

  it('keeps the same speaker portrait for the same scene', () => {
    const faces = { 'a.webp': 'a', 'b.webp': 'b', 'c.webp': 'c' };
    expect(pickPortrait(faces, 'save:1003:swim')).toBe(pickPortrait(faces, 'save:1003:swim'));
    expect(pickPortrait({}, 'k')).toBeNull();
  });

  it('hashes and names files predictably', () => {
    expect(hashOf('abc')).toBe(hashOf('abc'));
    expect(baseName('../assets/places/town-bellwake.webp')).toBe('town-bellwake');
  });
});
import { carryShown, gainsOf, seasonOf } from '../src/renderer/src/play/hudText';

describe('game-style play screen: HUD words', () => {
  it('turns the year into seasons as months are spent', () => {
    expect(seasonOf(12, 12)).toBe('Early Spring');
    expect(seasonOf(4, 12)).toBe('Late Autumn');
    expect(seasonOf(0, 12)).toBe('Late Winter');
  });

  it('reads the gains out of a moment as chips', () => {
    expect(
      gainsOf(['This year: Make a friend, success. Charisma +1, Perception +2 (I used it).']),
    ).toEqual(['+1 Charisma', '+2 Perception']);
    expect(gainsOf(['This year: Walk away.'])).toEqual([]);
  });
});

describe('months counter: carry-over (D84)', () => {
  const at = (fromYear: number | null) => ({
    meta: { currentYear: 1000 },
    character: {
      carry: fromYear === null ? null : { label: 'Hard labour', months: 2, fromYear },
    },
  });
  it('shows a carry still owed this year, one paid last year, and nothing older', () => {
    expect(carryShown(at(1000))).toEqual({ label: 'Hard labour', months: 2, pending: true });
    expect(carryShown(at(999))).toEqual({ label: 'Hard labour', months: 2, pending: false });
    expect(carryShown(at(998))).toBeNull();
    expect(carryShown(at(null))).toBeNull();
  });
});
