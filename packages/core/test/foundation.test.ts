/**
 * Foundation safety (audit, 2026-12-16): the window can't skip the scene flow,
 * scene actions survive crashes and retries, and narration runs once.
 */
import { describe, expect, it } from 'vitest';
import { sceneSize } from '@hollow/engine';
import { registerMockScene, registerMockStory } from '../src';
import { setup, uid } from './helpers';

/** A life at 16 with a picked option that opens a real scene (not an instant year). */
async function inScene(seed: string) {
  const t = setup();
  registerMockScene(t.mock);
  const life = t.game.createLife({
    name: 'x',
    characterName: 'Ilse',
    realmId: 'realm_valdren',
    seed,
  });
  const id = life.meta.saveId;
  for (let i = 0; i < 16; i++) t.game.perform(id, { id: uid(), kind: 'age_up' });
  const card = t.game.load(id).character.yearCard!;
  const optionId = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
  t.game.perform(id, { id: uid(), kind: 'year_pick', optionId });
  await t.game.sceneOpen(id);
  expect(t.game.load(id).character.scene).not.toBeNull();
  return { ...t, id };
}

const narrationsFor = (t: Awaited<ReturnType<typeof inScene>>, actionId: string) =>
  t.game.eventLog(t.id).filter((e) => e.data.job === 'scene' && e.data.forAction === actionId);
const repliesFor = (t: Awaited<ReturnType<typeof inScene>>, actionId: string) =>
  t.game.eventLog(t.id).filter((e) => e.data.job === 'scene_reply' && e.data.replyId === actionId);

describe('foundation: the window cannot skip the scene flow', () => {
  it('refuses scene replies and walking away sent straight from the window', async () => {
    const t = await inScene('door');
    const intent = {
      attribute: 'strength',
      boldness: 'steady',
      possible: true,
      shift: 3,
      traits: [],
      note: '',
      certain: true,
      aims: ['find'],
      pursuesHint: false,
    };
    expect(() =>
      t.game.performPlayerAction(t.id, { id: uid(), kind: 'scene_reply', text: 'x', intent }),
    ).toThrow(/scene flow/);
    expect(() => t.game.performPlayerAction(t.id, { id: uid(), kind: 'scene_leave' })).toThrow(
      /scene flow/,
    );
    // Ordinary actions still go through.
    expect(t.game.performPlayerAction(t.id, { id: uid(), kind: 'rest' }).outcome.result).not.toBe(
      'rejected',
    );
  });
});

describe('foundation: scene actions survive retries and crashes', () => {
  it('a retried reply changes nothing and tells the story once', async () => {
    const t = await inScene('retry');
    const a = uid();
    await t.game.sceneReply(t.id, a, 'I watch closely, then act.');
    const before = t.game.load(t.id);
    const calls = t.game.cost(t.id).calls;
    await t.game.sceneReply(t.id, a, 'I watch closely, then act.');
    expect(t.game.load(t.id)).toEqual(before);
    expect(t.game.cost(t.id).calls).toBe(calls);
    expect(repliesFor(t, a)).toHaveLength(1);
    expect(narrationsFor(t, a)).toHaveLength(1);
  });

  it('two identical replies at once apply and tell the story once', async () => {
    const t = await inScene('double');
    const a = uid();
    await Promise.all([
      t.game.sceneReply(t.id, a, 'I watch closely, then act.'),
      t.game.sceneReply(t.id, a, 'I watch closely, then act.'),
    ]);
    expect(repliesFor(t, a)).toHaveLength(1);
    expect(narrationsFor(t, a)).toHaveLength(1);
  });

  it('saves the reply line with the action, and the beat result as a number', async () => {
    const t = await inScene('atomic');
    const a = uid();
    await t.game.sceneReply(t.id, a, 'I watch closely, then act.');
    const line = repliesFor(t, a)[0]!;
    expect(['disaster', 'failure', 'mixed', 'success', 'triumph']).toContain(line.data.outcome);
  });

  it('narrates a reply that was saved just before a crash when it is retried', async () => {
    const t = await inScene('crash');
    const a = uid();
    const scene = t.game.load(t.id).character.scene!;
    const beat = scene.plan[scene.results.length]!;
    // The engine step happened, then the app died before the narration.
    t.game.perform(t.id, {
      id: a,
      kind: 'scene_reply',
      text: 'I act.',
      intent: {
        attribute: beat.attributes[0]!,
        boldness: 'steady',
        possible: true,
        shift: 0,
        traits: [],
        note: '',
        certain: false,
        aims: [],
        pursuesHint: false,
      },
    });
    expect(narrationsFor(t, a)).toHaveLength(0);
    await t.game.sceneReply(t.id, a, 'I act.');
    expect(narrationsFor(t, a)).toHaveLength(1);
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
  });

  it('narrates a walk-away that was saved just before a crash when it is retried', async () => {
    const t = await inScene('crash-leave');
    const a = uid();
    t.game.perform(t.id, { id: a, kind: 'scene_leave' });
    expect(t.game.load(t.id).character.scene).toBeNull();
    await t.game.sceneLeave(t.id, a);
    expect(narrationsFor(t, a)).toHaveLength(1);
    expect(narrationsFor(t, a)[0]!.data.beat).toBe('end');
  });

  it('tells an impossible reply once, even when retried', async () => {
    const t = await inScene('phone');
    const a = uid();
    const before = t.game.load(t.id);
    await t.game.sceneReply(t.id, a, 'I take out my phone and call for help.');
    await t.game.sceneReply(t.id, a, 'I take out my phone and call for help.');
    expect(repliesFor(t, a)).toHaveLength(1);
    expect(repliesFor(t, a)[0]!.data.outcome).toBe('not possible');
    expect(narrationsFor(t, a)).toHaveLength(1);
    expect(t.game.load(t.id)).toEqual(before);
  });
});

describe('foundation: one narration at a time', () => {
  it('two calls for the birth story at once make one AI call and one story', async () => {
    const t = setup();
    registerMockStory(t.mock);
    const life = t.game.createLife({ name: 'x', characterName: 'Ilse', realmId: 'realm_valdren' });
    const id = life.meta.saveId;
    const [a, b] = await Promise.all([t.game.yearStory(id), t.game.yearStory(id)]);
    expect(a.story).toBe(b.story);
    expect(t.game.cost(id).calls).toBe(1);
    expect(t.game.eventLog(id).filter((e) => e.data.job === 'year')).toHaveLength(1);
  });

  it('writes a new life and its birth line together', () => {
    const t = setup();
    const life = t.game.createLife({ name: 'x', characterName: 'Ilse', realmId: 'realm_valdren' });
    const log = t.game.eventLog(life.meta.saveId);
    expect(log[0]!.summary).toMatch(/is born in/);
    // Newborns start at full health (Dave, 2026-12-16).
    expect(life.character.health).toBe(life.character.maxHealth);
  });
});
