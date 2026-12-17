/** Death screen and epitaph (D69): the last moment, the epithet, the epitaph written once. */
import { describe, expect, it } from 'vitest';
import { registerMockEpitaph } from '../src';
import { setup, uid } from './helpers';

function oldLife(t: ReturnType<typeof setup>) {
  const id = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed: 'ep-1',
  }).meta.saveId;
  const faith = t.lore.yearContent.file.paths.find((p) => p.id === 'faith')!.id;
  t.game.performPlayerAction(id, {
    id: uid(),
    kind: 'debug_set',
    set: { age: 80, paths: { [faith]: 9 } },
  });
  t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { bodyAge: 170 } });
  const bed = t.game.performPlayerAction(id, { id: uid(), kind: 'age_up' });
  expect(bed.state.character.deathbed).toBe(true);
  return id;
}

describe('death screen and epitaph (D69)', () => {
  it('shows the last moment on the deathbed, then ends the life with the facing and words', () => {
    const t = setup();
    const id = oldLife(t);
    const card = t.game.yearCard(id);
    expect(card.profile.deathbed?.facings.map((f) => f.id)).toEqual([
      'peace',
      'defiant',
      'afraid',
      'bitter',
    ]);
    const r = t.game.performPlayerAction(id, {
      id: uid(),
      kind: 'last_moment',
      facing: 'peace',
      words: 'Tell them I tried.',
    });
    expect(r.state.character.death).toMatchObject({
      cause: 'old_age',
      facing: 'peace',
      lastWords: 'Tell them I tried.',
    });
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });

  it('writes the epitaph once with the epithet and key moments, and stores it', async () => {
    const t = setup();
    registerMockEpitaph(t.mock);
    const id = oldLife(t);
    t.game.performPlayerAction(id, { id: uid(), kind: 'last_moment', facing: 'defiant' });
    const v = await t.game.deathView(id);
    expect(v.epithet).toBe('the Devout');
    expect(v.causeText).toBe('Died of old age');
    expect(v.age).toBe(81);
    expect(v.facing?.label).toBe('Defiant');
    expect(v.source).toBe('ai');
    expect(v.chronicle).toContain('[Mock epitaph] Ilse the Devout, born');
    expect(v.chronicle).toContain('They did not go quietly.');
    expect(v.facts.find((f) => f.label === 'Body age')?.value).toBe('171');
    expect(v.neverKnew[0]).toMatch(/years older than they were/);
    const calls = t.game.cost(id).calls;
    const again = await t.game.deathView(id);
    expect(again.source).toBe('stored');
    expect(again.chronicle).toBe(v.chronicle);
    expect(t.game.cost(id).calls).toBe(calls);
  });

  it('falls back to the template without the AI, and tries again next time', async () => {
    const t = setup();
    const id = oldLife(t);
    t.game.performPlayerAction(id, { id: uid(), kind: 'last_moment', facing: 'bitter' });
    t.mock.failNext = 10;
    const v = await t.game.deathView(id);
    expect(v.source).toBe('plain');
    expect(v.chronicle).toMatch(/^Ilse the Devout, born \d+ in .+, died of old age at 81 in .+\./);
    expect(v.chronicle).toContain('sure it had all been for nothing');
    expect(t.store.eventLog(id).some((e) => e.data.job === 'epitaph')).toBe(false);
  });

  it('a sudden death skips the last moment and has no epithet that does not fit', async () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'ep-2' }).meta.saveId;
    t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { health: 0 } });
    t.mock.failNext = 10;
    const v = await t.game.deathView(id);
    expect(v.epithet).toBe('the Brief');
    expect(v.facing).toBeNull();
    expect(v.chronicle).toContain('Death came for them without warning.');
  });

  it('refuses the death screen for a life that has not ended', async () => {
    const t = setup();
    const id = t.game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    await expect(t.game.deathView(id)).rejects.toThrow(/not ended/);
  });
});
