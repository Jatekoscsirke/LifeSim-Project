/**
 * Empty AI replies (D101): a cut-off reply is asked again with more room, and when no
 * attempt brings a story the moment is saved, says so and can be told again. The engine's
 * own line is never stored as story.
 */
import { describe, expect, it } from 'vitest';
import { registerMockCustom, registerMockMemory, registerMockScene } from '../src';
import { setup, uid } from './helpers';

function life(seed = 'untold') {
  const t = setup();
  registerMockScene(t.mock);
  registerMockCustom(t.mock);
  registerMockMemory(t.mock);
  const id = t.game.createLife({ name: 'x', characterName: 'Ilse', seed }).meta.saveId;
  t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
  const stories = () =>
    t.game
      .eventLog(id)
      .filter((e) => e.data.job === 'scene' || e.data.job === 'custom_story')
      .map((e) => String(e.data.text));
  /** Picks a path that plays as a scene, or one that plays itself at once. */
  const pick = (instant = false) => {
    const sizes = instant ? ['instant'] : ['normal', 'big'];
    // Years pass until the card has one.
    for (let i = 0; i < 40; i++) {
      const o = t.game.yearCard(id).options.find((x) => sizes.includes(x.size));
      if (o) return void t.game.perform(id, { id: uid(), kind: 'year_pick', optionId: o.id });
      t.game.perform(id, { id: uid(), kind: 'age_up' });
    }
    throw new Error('no such option came up');
  };
  /** Everything the engine owns: must not move when a story is told again. */
  const engine = () => JSON.stringify([t.game.load(id), t.store.listActions(id)]);
  const down = () => void (t.mock.failNext = 1000);
  const up = () => void (t.mock.failNext = 0);
  return { ...t, id, stories, pick, engine, down, up };
}

describe('a cut-off reply (D101)', () => {
  it('is asked again with twice the room and the least thinking, in the same words', async () => {
    const t = life();
    Object.assign(t.config.jobs.diagnostic, {
      model: 'gpt-6-luna',
      maxOutputTokens: 4000,
      thinking: 'medium',
    });
    t.mock.cutOffNext = 1;
    expect(await t.game.omen(t.id)).toMatchObject({ ok: true, attempts: 2 });
    const [first, second] = t.mock.requests.slice(-2);
    expect(first).toMatchObject({ maxOutputTokens: 4000, thinking: 'medium' });
    expect(second).toMatchObject({ maxOutputTokens: 8000, thinking: 'none' });
    expect(second!.prompt).toBe(first!.prompt);
  });

  it('never reaches the player when a later attempt works', async () => {
    const t = life();
    t.pick();
    t.mock.cutOffNext = 2;
    const v = await t.game.sceneOpen(t.id);
    expect(v!.note).toBeNull();
    expect(t.stories()).toHaveLength(1);
    expect(t.game.untold(t.id)).toBeNull();
  });
});

describe('a story that never arrives (D101)', () => {
  it('leaves nothing missing in ordinary play', async () => {
    const t = life();
    expect(t.game.untold(t.id)).toBeNull();
    t.pick();
    let v = await t.game.sceneOpen(t.id);
    for (let i = 0; v?.open && i < 8; i++) {
      expect(t.game.untold(t.id)).toBeNull();
      v = await t.game.sceneReply(t.id, uid(), 'I dodge and strike.');
    }
    expect(t.game.untold(t.id)).toBeNull();
    await t.game.customAction(t.id, uid(), 'I wave at the smith Hella');
    expect(t.game.untold(t.id)).toBeNull();
    await t.game.customAction(t.id, uid(), 'I rest');
    expect(t.game.untold(t.id)).toBeNull();
  });

  it('tells every moment of a scene again without rolling twice', async () => {
    const t = life();
    t.pick();
    const retold = async (n: number) => {
      const before = t.engine();
      expect(t.stories()).toHaveLength(n);
      expect(t.game.untold(t.id)!.facts.length).toBeGreaterThan(0);
      // Still down: it says why, and stays missing.
      expect(await t.game.retell(t.id)).toBeTruthy();
      expect(t.stories()).toHaveLength(n);
      t.up();
      expect(await t.game.retell(t.id)).toBeNull();
      expect(t.stories()).toHaveLength(n + 1);
      expect(t.game.untold(t.id)).toBeNull();
      expect(t.engine()).toBe(before);
    };
    t.down();
    let v = await t.game.sceneOpen(t.id);
    await retold(0);
    let n = 1;
    while (v?.open && n < 8) {
      t.down();
      v = await t.game.sceneReply(t.id, uid(), 'I dodge and strike.');
      await retold(n++);
    }
    expect(v!.open).toBe(false);
    expect(n).toBeGreaterThan(2);
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
  });

  it('tells a year that plays itself again', async () => {
    const t = life();
    t.pick(true);
    t.down();
    await t.game.sceneOpen(t.id);
    expect(t.stories()).toHaveLength(0);
    expect(t.store.memories(t.id)[0]!.source).toBe('plain');
    t.up();
    expect(await t.game.retell(t.id)).toBeNull();
    expect(t.stories()).toHaveLength(1);
    expect(t.store.memories(t.id)[0]!.source).toBe('closer');
  });

  it("remembers the engine's facts until the ending is told, then the told ending", async () => {
    const t = life();
    t.pick();
    await t.game.sceneOpen(t.id);
    t.down();
    await t.game.sceneLeave(t.id, uid());
    expect(t.store.memories(t.id)).toHaveLength(1);
    expect(t.store.memories(t.id)[0]!.source).toBe('plain');
    t.up();
    expect(await t.game.retell(t.id)).toBeNull();
    expect(t.store.memories(t.id)).toHaveLength(1);
    expect(t.store.memories(t.id)[0]!.source).toBe('closer');
  });

  it('tells a typed deed again and rewrites its memory', async () => {
    const t = life();
    const id = uid();
    await t.game.customPreview(t.id, id, 'I carve a small boat for my sister');
    t.down();
    await t.game.customAction(t.id, id, 'I carve a small boat for my sister');
    expect(t.stories()).toHaveLength(0);
    expect(t.game.untold(t.id)).not.toBeNull();
    expect(t.store.memories(t.id)[0]!.source).toBe('plain');
    const before = t.engine();
    t.up();
    expect(await t.game.retell(t.id)).toBeNull();
    expect(t.stories()).toHaveLength(1);
    expect(t.store.memories(t.id)).toHaveLength(1);
    expect(t.store.memories(t.id)[0]!.source).toBe('closer');
    expect(t.engine()).toBe(before);
  });

  it('tells an impossible reply again without ever rolling it', async () => {
    const t = life();
    t.pick();
    await t.game.sceneOpen(t.id);
    t.down();
    await t.game.sceneReply(t.id, uid(), 'I fly to the moon');
    const before = t.engine();
    t.up();
    // Even if a second reading would allow it.
    t.mock.register('scene_intent', () => ({ possible: true }));
    expect(await t.game.retell(t.id)).toBeNull();
    expect(t.engine()).toBe(before);
    expect(t.game.scene(t.id)!.entries.filter((e) => e.kind === 'reply')).toHaveLength(1);
  });

  it('is over once the player does something else', async () => {
    const t = life();
    t.down();
    await t.game.customAction(t.id, uid(), 'I wave at the smith Hella');
    expect(t.game.untold(t.id)).not.toBeNull();
    t.up();
    t.game.perform(t.id, { id: uid(), kind: 'rest' });
    expect(t.game.untold(t.id)).toBeNull();
    expect(await t.game.retell(t.id)).toBeNull();
  });

  it('survives a scene that ends the year', async () => {
    const t = life();
    t.pick();
    await t.game.sceneOpen(t.id);
    const year = t.game.load(t.id).meta.currentYear;
    t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { monthsLeft: 0 } });
    t.down();
    for (let i = 0; t.game.scene(t.id)?.open && i < 8; i++)
      await t.game.sceneReply(t.id, uid(), 'I dodge and strike.');
    expect(t.game.load(t.id).meta.currentYear).toBe(year + 1);
    expect(t.game.untold(t.id)!.facts).toMatch(/This year: /);
    t.up();
    expect(await t.game.retell(t.id)).toBeNull();
    expect(t.stories().length).toBeGreaterThan(1);
  });
});
