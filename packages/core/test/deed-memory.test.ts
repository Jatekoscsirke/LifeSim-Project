/**
 * Memories for typed deeds (D87): an own deed typed in the box leaves a memory the way
 * a year scene does (D85), one per moment (a deed and its free follow-ups), and typed
 * actions see the "Remembered" block. Typed button matches leave none (Dave).
 */
import { describe, expect, it } from 'vitest';
import {
  CUSTOM_DEED_STORY_SCHEMA_NAME,
  registerMockCustom,
  registerMockMemory,
  registerMockScene,
  SCENE_CLOSING_SCHEMA_NAME,
} from '../src';
import { setup, uid } from './helpers';

/** A grown-up life on the mock AI. */
function life() {
  const t = setup();
  registerMockScene(t.mock);
  registerMockCustom(t.mock);
  registerMockMemory(t.mock);
  const s = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'deed-memory' });
  const id = s.meta.saveId;
  t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
  const deeds = () => t.store.memories(id).filter((m) => m.kind === 'deed');
  return { ...t, id, deeds, state: () => t.game.load(id) };
}

describe('memories for typed deeds (D87)', () => {
  it('save one memory for an own deed, scored by the engine', async () => {
    const t = life();
    const id = uid();
    await t.game.customAction(t.id, id, 'I walk up to the smith Hella and ask about her knives');
    const [m] = t.deeds();
    expect(t.deeds()).toHaveLength(1);
    expect(m).toMatchObject({
      actionId: id,
      through: id,
      kind: 'deed',
      optionId: 'own_deed',
      source: 'closer',
      known: 'player',
      year: t.state().meta.currentYear,
      age: 16,
    });
    expect(m!.summary).toMatch(/Hella/);
    const line = t.game.eventLog(t.id).find((e) => e.kind === 'action' && e.actionId === id)!;
    expect(m!.importance).toBe(Math.max(t.lore.rules.importance.default, line.importance));
  });

  it('keep a deed and its follow-ups as one memory, rewritten each time (Dave)', async () => {
    const t = life();
    const first = uid();
    await t.game.customAction(t.id, first, 'I walk up to a girl in the village and talk to her');
    const next = uid();
    await t.game.customAction(t.id, next, 'no im all alone now you can come over');
    expect(t.deeds()).toHaveLength(1);
    expect(t.deeds()[0]).toMatchObject({ actionId: first, through: next });
    expect(t.deeds()[0]!.summary).toMatch(/all alone/);
    // A retry of the same follow-up writes nothing new.
    await t.game.customAction(t.id, next, 'no im all alone now you can come over');
    expect(t.deeds()).toHaveLength(1);
    // A button action ends the moment: the next deed is a memory of its own.
    await t.game.customAction(t.id, uid(), 'I rest');
    await t.game.customAction(t.id, uid(), 'I wave at her across the square');
    expect(t.deeds()).toHaveLength(2);
  });

  it('remember nothing for typed lines that only match a button (Dave)', async () => {
    const t = life();
    await t.game.customAction(t.id, uid(), 'I rest');
    await t.game.customAction(t.id, uid(), 'I train strength');
    expect(t.store.memories(t.id)).toHaveLength(0);
  });

  it('show typed actions what is remembered, without the moment being played', async () => {
    const t = life();
    await t.game.customAction(t.id, uid(), 'I borrow knives from the smith Hella');
    await t.game.customAction(t.id, uid(), 'I rest');
    await t.game.customAction(t.id, uid(), 'I give Hella her knives back');
    const read = t.mock.requests.filter((r) => r.schemaName === 'custom_read').at(-1)!;
    const story = t.mock.requests.filter((r) => r.schemaName === 'custom_deed_story').at(-1)!;
    for (const p of [read.prompt, story.prompt])
      expect(p).toMatch(/Remembered from earlier[\s\S]*borrow knives from the smith Hella/);
    expect(story.prompt).toMatch(/Also return "closing"/);
    // A follow-up's prompts leave out its own moment's memory: it is in the moment text.
    await t.game.customAction(t.id, uid(), 'and I thank her for lending them');
    const follow = t.mock.requests.filter((r) => r.schemaName === 'custom_deed_story').at(-1)!;
    expect(follow.prompt).not.toMatch(/- Year .*\[Mock memory\] I give Hella/);
    expect(follow.prompt).toMatch(/- Year .*\[Mock memory\] I borrow knives/);
  });

  it('fall back to a cheap call, then the engine line, when the story has no memory', async () => {
    const t = life();
    // The story comes back with a broken closing: the fallback call writes the memory.
    t.mock.register(CUSTOM_DEED_STORY_SCHEMA_NAME, () => ({
      narration: 'Ilse fished the river.',
      closing: { summary: '' },
    }));
    const a = uid();
    await t.game.customAction(t.id, a, 'I fish the river at dawn');
    expect(t.deeds()[0]).toMatchObject({ actionId: a, source: 'fallback' });
    const closers = t.mock.requests.filter((r) => r.schemaName === SCENE_CLOSING_SCHEMA_NAME);
    expect(closers.at(-1)!.prompt).toMatch(/I fish the river at dawn[\s\S]*Ilse fished the river/);
    await t.game.customAction(t.id, uid(), 'I rest');
    const b = uid();
    await t.game.customPreview(t.id, b, 'I gather herbs by the old mill');
    t.mock.failNext = 100;
    await t.game.customAction(t.id, b, 'I gather herbs by the old mill');
    t.mock.failNext = 0;
    const plain = t.deeds().find((m) => m.actionId === b)!;
    expect(plain.source).toBe('plain');
    expect(plain.summary.length).toBeGreaterThan(0);
  });

  it('write a missing memory from the recorded story after a crash, at no cost', async () => {
    const t = life();
    const id = uid();
    await t.game.customAction(t.id, id, 'I climb the bell tower to see the sea');
    const before = t.deeds()[0]!;
    // A crash between the story and its memory: the row is gone, the story is there.
    (t.store as unknown as { db: { prepare(sql: string): { run(): void } } }).db
      .prepare('DELETE FROM scene_memories')
      .run();
    const calls = t.mock.requests.length;
    await t.game.customAction(t.id, id, 'I climb the bell tower to see the sea');
    expect(t.mock.requests.length).toBe(calls);
    expect(t.deeds()[0]).toMatchObject({ actionId: id, summary: before.summary });
  });

  it('list deed memories in the debug panel', async () => {
    const t = life();
    await t.game.customAction(t.id, uid(), 'I carve a small boat for my sister');
    const info = t.game.debugInfo(t.id);
    expect(info.memories[0]).toMatchObject({ option: 'Own deed', sent: true });
  });
});
