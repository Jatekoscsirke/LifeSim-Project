/**
 * The roll window (D88): the engine hands the window the real d20 face, the bonus,
 * the target and the outcome, and which faces land in each outcome row. The window
 * only shows them; nothing here changes how a roll works.
 */
import { describe, expect, it } from 'vitest';
import { beatFaces, beatOdds, sceneSize, stepForRoll } from '@hollow/engine';
import { OUTCOME_STEPS } from '@hollow/shared';
import { registerMockCustom, registerMockScene } from '../src';
import { setup, uid } from './helpers';

const MARGINS = { disaster: -8, success: 4, triumph: 10 };

describe('roll window: the faces of each outcome row', () => {
  it('match the odds and the roll rule face by face', () => {
    for (const boldness of ['cautious', 'steady', 'bold'] as const)
      for (const [bonus, target] of [
        [4, 14],
        [0, 20],
        [-3, 8],
        [12, 10],
      ] as const) {
        const faces = beatFaces(bonus, target, boldness, MARGINS);
        expect(faces).toHaveLength(20);
        faces.forEach((s, i) =>
          expect(s).toBe(stepForRoll(i + 1, bonus, target, boldness, MARGINS)),
        );
        const odds = beatOdds(bonus, target, boldness, MARGINS);
        for (let s = 0; s < 5; s++) expect(faces.filter((x) => x === s).length * 5).toBe(odds[s]);
      }
  });
});

describe('roll window: the result after the roll', () => {
  it('a scene reply gives the window its d20 face, bonus, target and outcome', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'roll-window',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    const optionId = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId });
    await t.game.sceneOpen(id);
    const a = uid();
    const words = 'I watch closely, then act.';
    const odds = (await t.game.sceneOdds(id, a, words))!;
    expect(odds.faces).toHaveLength(20);
    const v = (await t.game.sceneReply(id, a, words))!;
    const reply = [...v.entries].reverse().find((e) => e.kind === 'reply')!;
    const die = reply.die!;
    expect(die.roll).toBeGreaterThanOrEqual(1);
    expect(die.roll).toBeLessThanOrEqual(20);
    expect(die).toMatchObject({ bonus: odds.bonus, target: odds.target });
    // The face the window lands on is the one the engine rolled and the story used.
    expect(reply.roll).toBe(`1d20+${die.bonus} vs ${die.target}: ${die.roll + die.bonus}`);
    expect(reply.outcome).toBe(OUTCOME_STEPS[die.step]);
    expect(odds.faces[die.roll - 1]).toBe(die.step);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });

  it('an own deed gives the window its result, and a deed with no roll gives none', async () => {
    const t = setup();
    registerMockScene(t.mock);
    registerMockCustom(t.mock);
    const s = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'roll-window-deed' });
    const id = s.meta.saveId;
    t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
    const words = 'I spend the season fishing at the river to sell the catch';
    const a = uid();
    const p = await t.game.customPreview(id, a, words);
    const done = await t.game.customAction(id, a, words);
    const line = t.game.eventLog(id).find((e) => e.data.job === 'custom')!;
    expect(done.rolled).not.toBeNull();
    expect(OUTCOME_STEPS[done.rolled!.step]).toBe(line.data.outcome);
    expect(done.rolled).toMatchObject({ bonus: p.odds!.bonus, target: p.odds!.target });
    expect(p.odds!.faces[done.rolled!.roll - 1]).toBe(done.rolled!.step);
    const calm = 'I walk up to a girl in the village and start talking to her';
    const b = uid();
    await t.game.customPreview(id, b, calm);
    expect((await t.game.customAction(id, b, calm)).rolled).toBeNull();
  });
});

describe('roll window: the die lands before the story is written (D99)', () => {
  it('a scene reply rolls with no story call, then the same id writes the story once', async () => {
    const t = setup();
    registerMockScene(t.mock);
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'roll-window-fast',
    });
    const id = life.meta.saveId;
    for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
    const card = t.game.load(id).character.yearCard!;
    const optionId = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
    t.game.perform(id, { id: uid(), kind: 'year_pick', optionId });
    await t.game.sceneOpen(id);
    const a = uid();
    const words = 'I watch closely, then act.';
    await t.game.sceneOdds(id, a, words);
    const calls = t.mock.requests.length;
    const first = (await t.game.sceneReply(id, a, words, false))!;
    // The reading was made for the odds card, so rolling calls no AI at all.
    expect(t.mock.requests.length).toBe(calls);
    const die = [...first.entries].reverse().find((e) => e.kind === 'reply')!.die!;
    expect(die.roll).toBeGreaterThanOrEqual(1);
    const told = () => t.game.eventLog(id).filter((e) => e.data.forAction === a).length;
    expect(told()).toBe(0);
    // Asking again without the story changes nothing.
    await t.game.sceneReply(id, a, words, false);
    expect(t.mock.requests.length).toBe(calls);
    const v = (await t.game.sceneReply(id, a, words))!;
    expect(told()).toBe(1);
    expect([...v.entries].reverse().find((e) => e.kind === 'reply')!.die).toEqual(die);
    await t.game.sceneReply(id, a, words);
    expect(told()).toBe(1);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });

  it('an own deed rolls with no story call, then the same id writes the story once', async () => {
    const t = setup();
    registerMockScene(t.mock);
    registerMockCustom(t.mock);
    const s = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      seed: 'roll-window-deed-fast',
    });
    const id = s.meta.saveId;
    t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
    const words = 'I spend the season fishing at the river to sell the catch';
    const a = uid();
    await t.game.customPreview(id, a, words);
    const calls = t.mock.requests.length;
    const first = await t.game.customAction(id, a, words, false);
    expect(t.mock.requests.length).toBe(calls);
    expect(first.rolled).not.toBeNull();
    const stories = () =>
      t.game.eventLog(id).filter((e) => e.data.job === 'custom_story' && e.data.forAction === a)
        .length;
    expect(stories()).toBe(0);
    const done = await t.game.customAction(id, a, words);
    expect(done.rolled).toEqual(first.rolled);
    expect(stories()).toBe(1);
    await t.game.customAction(id, a, words);
    expect(stories()).toBe(1);
    expect(t.game.verifyReplay(id).ok).toBe(true);
  });
});
