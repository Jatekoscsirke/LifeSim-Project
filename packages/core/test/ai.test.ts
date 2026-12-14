import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  buildFixedPrefix,
  findUnknownIds,
  hashForSnapshot,
  importLore,
  OmenSchema,
} from './ai-helpers';
import { LORE_DIR, setup, uid } from './helpers';

describe('AI adapter with the mock provider', () => {
  it('returns schema-valid output and logs the call', async () => {
    const { game, store } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const r = await game.omen(id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(OmenSchema.safeParse(r.value).success).toBe(true);
    expect(store.costForSave(id).calls).toBe(1);
  });

  it('retries invalid JSON and then succeeds', async () => {
    const { game, mock, store } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    mock.failNext = 2;
    const r = await game.omen(id);
    expect(r).toMatchObject({ ok: true, attempts: 3 });
    expect(store.costForSave(id).calls).toBe(3);
    // The retry prompt explains the error; the cached prefix is unchanged.
    expect(mock.requests[1]!.prompt).toMatch(/previous reply was rejected/);
    expect(mock.requests[1]!.cachedPrefix).toEqual(mock.requests[0]!.cachedPrefix);
  });

  it('falls back instead of throwing when every attempt fails', async () => {
    const { game, mock } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    mock.failNext = 10;
    const r = await game.omen(id);
    expect(r).toMatchObject({ ok: false, reason: 'invalid_output', attempts: 3 });
  });

  it('reuses the recorded response for the same action, so retries and replays are free and identical', async () => {
    const { game, mock, store } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const actionId = uid();
    const first = await game.omen(id, actionId);
    const second = await game.omen(id, actionId);
    expect(second).toMatchObject({ ok: true, source: 'recorded' });
    if (first.ok && second.ok) expect(second.value).toEqual(first.value);
    expect(mock.requests).toHaveLength(1);
    expect(store.costForSave(id).calls).toBe(1);
  });

  it('stops calling once the save reaches its cost limit', async () => {
    const { game, config, mock } = setup({ costLimitUsd: 0.001 });
    config.jobs.diagnostic.model = 'claude-opus-5-5'; // priced model, still served by the mock
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const r = await game.omen(id);
    expect(r).toMatchObject({ ok: false, reason: 'cost_limit' });
    expect(mock.requests).toHaveLength(0);
  });

  it('rejects output that references unknown ids', async () => {
    const { ai, mock, game } = setup();
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    mock.register('visit', () => ({ npcId: 'npc_invented_by_ai' }));
    const r = await ai.run(
      'diagnostic',
      {
        cachedPrefix: ['x'],
        prompt: 'p',
        schemaName: 'visit',
        schema: z.object({ npcId: z.string() }),
      },
      {
        saveId: id,
        actionId: null,
        costLimitUsd: 1,
        ids: { knownIds: new Set(['npc_old_mira']), allowNewGenerated: true },
      },
    );
    expect(r).toMatchObject({ ok: false, reason: 'invalid_output' });
    if (!r.ok) expect(r.detail).toMatch(/npc_invented_by_ai/);
  });
});

describe('validator', () => {
  const ids = { knownIds: new Set(['npc_old_mira', 'place_ashford']), allowNewGenerated: true };
  it('allows known ids and new generated ids', () => {
    expect(
      findUnknownIds(
        {
          npcId: 'npc_old_mira',
          options: [{ placeId: 'place_ashford' }, { id: 'gen_place_ruin' }],
        },
        ids,
      ),
    ).toEqual([]);
  });
  it('flags invented ids anywhere in the response', () => {
    expect(
      findUnknownIds({ deep: { list: [{ targetIds: ['npc_old_mira', 'npc_ghost'] }] } }, ids),
    ).toEqual(['npc_ghost']);
  });
  it('can forbid new records', () => {
    expect(findUnknownIds({ id: 'gen_item_sword' }, { ...ids, allowNewGenerated: false })).toEqual([
      'gen_item_sword',
    ]);
  });
});

describe('prompt prefix', () => {
  const bible = importLore(LORE_DIR);
  it('is byte-identical between builds', () => {
    expect(buildFixedPrefix(bible)).toEqual(buildFixedPrefix(bible));
  });
  it('changes only deliberately (update the snapshot when instructions or lore change)', () => {
    expect(hashForSnapshot(buildFixedPrefix(bible))).toMatchSnapshot();
  });
  it('never contains locked secrets', () => {
    expect(buildFixedPrefix(bible).join('\n')).not.toMatch(/LEAK-CANARY/);
  });
});
