import { describe, expect, it } from 'vitest';
import type { GameState } from '@hollow/shared';
import {
  buildBeatPrompt,
  buildCustomStoryPrompt,
  buildYearPrompt,
  capWords,
  cleanWordCaps,
  DEFAULT_WORD_CAPS,
  registerMockCustom,
  registerMockScene,
  registerMockStory,
  wordCapLine,
} from '../src';
import { setup, uid } from './helpers';

/** A life at 20 in a scene, ready for a beat prompt. */
function sceneAt(size: 'quiet' | 'normal' | 'big') {
  const t = setup();
  const life = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: `length-${size}` });
  const id = life.meta.saveId;
  t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 20 } });
  const s = structuredClone(t.game.load(id)) as GameState;
  const tpl = t.lore.yearContent.scenes.templates[0]!;
  s.character.scene = {
    optionId: 'x',
    templateId: tpl.id,
    size,
    twist: false,
    plan: [{ label: 'First', attribute: 'strength', difficulty: 10 }],
    results: [],
  } as unknown as GameState['character']['scene'];
  const beat = (caps = DEFAULT_WORD_CAPS, st = s) =>
    buildBeatPrompt(st, st.character.scene!, 'Drill', tpl, t.lore.realms, '', false, [], null, {
      sizes: t.lore.yearContent.rewards.sizes,
      wordCaps: { ...caps },
    });
  return { t, s, beat };
}

describe('AI text fits the dialogue box (D83)', () => {
  it('brings a word range down to the cap, never up, and 0 means no cap', () => {
    expect(capWords([80, 140], 60)).toEqual([36, 60]);
    expect(capWords([150, 300], 120)).toEqual([72, 120]);
    expect(capWords([30, 60], 60)).toEqual([30, 60]);
    expect(capWords([150, 300], 0)).toEqual([150, 300]);
    expect(wordCapLine(0)).toBe('');
    expect(wordCapLine(60)).toMatch(/at most 60 words in all, narration and dialogue together/);
  });

  it('cleans caps from an edited file: defaults, clamping, 0 stays off', () => {
    expect(cleanWordCaps(undefined)).toEqual({ normal: 60, big: 120 });
    expect(cleanWordCaps({ normal: 'x', big: 9999 })).toEqual({ normal: 60, big: 400 });
    expect(cleanWordCaps({ normal: 0, big: 5 })).toEqual({ normal: 0, big: 20 });
  });

  it('gives an ordinary moment the normal cap and a big scene the big cap', () => {
    const normal = sceneAt('normal').beat();
    expect(normal).toMatch(/about 36-60 words/);
    expect(normal).toMatch(/at most 60 words/);
    const big = sceneAt('big').beat();
    expect(big).toMatch(/about 72-120 words/);
    expect(big).toMatch(/at most 120 words/);
  });

  it('gives a triumph, a disaster or a twist the big cap, even in a quiet scene (Dave: dynamic)', () => {
    const { s, beat } = sceneAt('quiet');
    expect(beat()).toMatch(/at most 60 words/);
    const twist = structuredClone(s);
    twist.character.scene!.twist = true;
    expect(beat(DEFAULT_WORD_CAPS, twist)).toMatch(/at most 120 words/);
    for (const step of [0, 4] as const) {
      const st = structuredClone(s);
      st.character.scene!.results = [{ reply: 'go', step } as never];
      expect(beat(DEFAULT_WORD_CAPS, st)).toMatch(/at most 120 words/);
    }
  });

  it('keeps the old lengths when the caps are off', () => {
    const p = sceneAt('big').beat({ normal: 0, big: 0 });
    expect(p).toMatch(/about 150-300 words/);
    expect(p).not.toMatch(/Hard limit/);
  });

  it('caps the typed-action story and the year opening at the normal cap', () => {
    const { t, s } = sceneAt('normal');
    const story = buildCustomStoryPrompt(s, t.lore.realms, '', 'Walk', 'I walk', 'ok', [], 60);
    expect(story).toMatch(/1 short paragraph, about 36-60 words/);
    expect(story).toMatch(/at most 60 words/);
    expect(buildCustomStoryPrompt(s, t.lore.realms, '', 'Walk', 'I walk', 'ok')).toMatch(
      /1-2 short paragraphs, about 60-140 words/,
    );
    expect(buildYearPrompt(s, 'plain', t.lore.realms, '', 60)).toMatch(/at most 60 words/);
  });

  it('reads the caps at every call, so a change in the debug panel applies at once', async () => {
    let caps = { normal: 45, big: 90 };
    const t = setup({ wordCaps: () => caps });
    registerMockStory(t.mock);
    registerMockScene(t.mock);
    registerMockCustom(t.mock);
    const life = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'length-live' });
    const id = life.meta.saveId;
    await t.game.yearStory(id);
    expect(t.mock.requests.at(-1)!.prompt).toMatch(/at most 45 words/);
    t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
    caps = { normal: 70, big: 140 };
    await t.game.customAction(id, uid(), 'I walk to the well and draw water');
    const story = t.mock.requests.filter((r) => r.schemaName === 'custom_deed_story').at(-1)!;
    expect(story.prompt).toMatch(/at most 70 words/);
  });
});
