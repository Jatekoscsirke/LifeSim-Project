/** The scene closer (D85): what the game remembers of each finished scene. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { sceneSize } from '@hollow/engine';
import type { SceneMemory } from '@hollow/shared';
import {
  registerMockScene,
  rememberedBlock,
  rememberedMemories,
  SCENE_END_SCHEMA_NAME,
  SceneEndSchema,
} from '../src';
import { setup, uid } from './helpers';

/** A grown life with a scene-opening pick made; returns the ids to play it. */
async function sceneLife(seed: string, register = true) {
  const t = setup();
  if (register) registerMockScene(t.mock);
  const life = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed,
  });
  const id = life.meta.saveId;
  for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
  return { ...t, id };
}

/** Picks a scene on this year's card and plays it to the end. Returns the last reply's id. */
async function playScene(t: Awaited<ReturnType<typeof sceneLife>>): Promise<string> {
  const card = t.game.load(t.id).character.yearCard!;
  const pick = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
  t.game.perform(t.id, { id: uid(), kind: 'year_pick', optionId: pick });
  let v = await t.game.sceneOpen(t.id);
  let last = '';
  let guard = 0;
  while (v!.open && guard++ < 8) {
    last = uid();
    v = await t.game.sceneReply(t.id, last, 'I watch closely, then act.');
  }
  expect(v!.open).toBe(false);
  return last;
}

function memory(year: number, importance: number, summary = `Year ${year}`): SceneMemory {
  return {
    actionId: uid(),
    year,
    age: year - 1000,
    optionId: 'x',
    importance,
    source: 'closer',
    known: 'player',
    kind: 'scene',
    through: null,
    summary,
    facts: [],
    people: [],
  };
}

describe('scene closer: the end narration', () => {
  it('asks for a closing, and a missing or broken one never fails the narration', () => {
    const json = z.toJSONSchema(SceneEndSchema, { target: 'draft-7', unrepresentable: 'any' });
    expect((json as { required: string[] }).required).toContain('closing');
    const missing = SceneEndSchema.parse({ narration: 'It ends.', suggestions: [] });
    expect(missing.closing).toBeNull();
    const broken = SceneEndSchema.parse({
      narration: 'It ends.',
      suggestions: [],
      closing: { summary: 'x', facts: ['a', 'b', 'c', 'd'], people: [] },
    });
    expect(broken.narration).toBe('It ends.');
    expect(broken.closing).toBeNull();
  });

  it('saves one memory per scene, scored by the engine, from the closing narration', async () => {
    const t = await sceneLife('memory-1');
    const last = await playScene(t);
    const mems = t.store.memories(t.id);
    expect(mems).toHaveLength(1);
    const m = mems[0]!;
    expect(m.source).toBe('closer');
    expect(m.summary).toMatch(/^\[Mock memory\] \S/);
    expect(m.known).toBe('player');
    // Importance is the engine's score for the action that ended the scene (D66).
    const line = t.store.eventLog(t.id).find((e) => e.actionId === last && e.kind === 'action')!;
    expect(m.importance).toBe(line.importance);
    expect(m.year).toBe(line.year);
    // The end narration asked for the closing.
    const end = t.mock.requests.find((r) => r.schemaName === SCENE_END_SCHEMA_NAME)!;
    expect(end.prompt).toContain('Also return "closing"');
    expect(end.prompt).toContain('third person');
    // Memories are hidden from the story the player reads.
    expect(t.store.eventLog(t.id).some((e) => e.summary.includes('[Mock memory]'))).toBe(false);
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
  });

  it('is written once, and after a crash it comes back from the recorded closing for free', async () => {
    const t = await sceneLife('memory-2');
    const last = await playScene(t);
    // The same reply again: nothing new is written or paid for.
    const calls = t.mock.requests.length;
    await t.game.sceneReply(t.id, last, 'I watch closely, then act.');
    expect(t.store.memories(t.id)).toHaveLength(1);
    expect(t.mock.requests.length).toBe(calls);
    // A crash between the end story and its memory: the retry writes it from the record.
    const before = t.store.memories(t.id)[0]!;
    t.store.db.prepare('DELETE FROM scene_memories').run();
    await t.game.sceneReply(t.id, last, 'I watch closely, then act.');
    const after = t.store.memories(t.id);
    expect(after).toHaveLength(1);
    expect(after[0]).toEqual(before);
    expect(t.mock.requests.length).toBe(calls);
  });

  it('falls back to a cheap closing call when the narration brings none', async () => {
    const t = await sceneLife('memory-3');
    t.mock.register(SCENE_END_SCHEMA_NAME, () => ({
      narration: 'It is done.',
      suggestions: [],
      closing: null,
    }));
    await playScene(t);
    const m = t.store.memories(t.id)[0]!;
    expect(m.source).toBe('fallback');
    expect(m.summary).toMatch(/^\[Mock memory\]/);
    const fb = t.mock.requests.find((r) => r.schemaName === 'scene_closing')!;
    // The fallback reads the scene as it was told, opening to end.
    expect(fb.prompt).toContain('The scene as told:');
    expect(fb.prompt).toContain('It is done.');
  });

  it("uses the engine's own line when the AI is down", async () => {
    const t = await sceneLife('memory-4', false);
    const card = t.game.load(t.id).character.yearCard!;
    t.game.perform(t.id, { id: uid(), kind: 'year_pick', optionId: card.optionIds[0]! });
    t.mock.failNext = 1000;
    let v = await t.game.sceneOpen(t.id);
    let guard = 0;
    while (v?.open && guard++ < 8) v = await t.game.sceneReply(t.id, uid(), 'I dodge and strike.');
    const m = t.store.memories(t.id)[0]!;
    expect(m.source).toBe('plain');
    expect(m.summary).toMatch(/This year: /);
    expect(m.facts).toEqual([]);
  });

  it('remembers earlier scenes in the next scene, and shows them only in the debug panel', async () => {
    const t = await sceneLife('memory-5');
    await playScene(t);
    const first = t.store.memories(t.id)[0]!;
    // On to a later year with a new scene.
    let guard = 0;
    while (t.game.load(t.id).meta.currentYear === first.year && guard++ < 20)
      t.game.perform(t.id, { id: uid(), kind: 'rest' });
    const before = t.mock.requests.length;
    await playScene(t);
    const prompts = t.mock.requests.slice(before).filter((r) => r.schemaName === 'scene_beat');
    expect(prompts.length).toBeGreaterThan(0);
    for (const p of prompts) {
      expect(p.prompt).toContain('Remembered from earlier');
      expect(p.prompt).toContain(first.summary);
    }
    const dbg = t.game.debugInfo(t.id);
    expect(dbg.memories).toHaveLength(2);
    expect(dbg.memories[1]!.summary).toBe(first.summary);
    expect(dbg.memories.every((m) => m.sent)).toBe(true);
  });
});

describe('scene closer: what later scenes get', () => {
  const rules = { recentYears: 3, keepFrom: 6, keepMax: 2 };
  it('keeps the last years and the important old ones, oldest first', () => {
    const all = [
      memory(1000, 9, 'old and big'),
      memory(1001, 2, 'old and small'),
      memory(1002, 7, 'old, big, newer'),
      memory(1003, 6, 'old, big, newest'),
      memory(1007, 1, 'recent small'),
      memory(1009, 1, 'this year'),
    ];
    const got = rememberedMemories(all, 1009, rules).map((m) => m.summary);
    // keepMax 2: the two newest important old ones; 1000 fades.
    expect(got).toEqual(['old, big, newer', 'old, big, newest', 'recent small', 'this year']);
  });
  it('writes a short block, or nothing', () => {
    expect(rememberedBlock([])).toBe('');
    const m = {
      ...memory(1004, 5, 'Ilse beat Tomas at the fair.'),
      facts: ['Tomas swore to win next year.'],
      people: [{ name: 'Tomas', role: "the miller's son, a rival" }],
    };
    const b = rememberedBlock([m]);
    expect(b).toContain('Year 1004, age 4: Ilse beat Tomas at the fair.');
    expect(b).toContain('Tomas swore to win next year.');
    expect(b).toContain("People: Tomas (the miller's son, a rival).");
    expect(b).toContain('never contradict it');
  });
});
