import { describe, expect, it } from 'vitest';
import { resolveAction } from '@hollow/engine';
import type { ActionRequest, GameState } from '@hollow/shared';
import { setup, uid } from './helpers';

/** Years pass naturally: the year ends when its last month is spent (Dave, 2026-12-17). */
describe('years pass naturally', () => {
  it('the last month ends the year and logs the new year on its own line', () => {
    const { game } = setup();
    const life = game.createLife({ name: 'x', characterName: 'Ilse', seed: 'yearpass-1' });
    const id = life.meta.saveId;
    for (let k = 0; k < 11; k++) game.perform(id, { id: uid(), kind: 'rest' });
    expect(game.load(id).meta.monthsLeft).toBe(1);
    const last = uid();
    const r = game.perform(id, { id: last, kind: 'rest' });
    expect(r.outcome.newYear).toBeDefined();
    expect(r.state.character.age).toBe(1);
    expect(r.state.meta.monthsLeft).toBe(12);
    const lines = game.eventLog(id).filter((e) => e.actionId === last);
    expect(lines.map((e) => [e.kind, e.year])).toEqual([
      ['action', life.meta.currentYear],
      ['year', life.meta.currentYear + 1],
    ]);
    // Replaying the saved actions gives the same life.
    expect(game.verifyReplay(id).ok).toBe(true);
    // A retried action never ages twice.
    const again = game.perform(id, { id: last, kind: 'rest' });
    expect(again.duplicate).toBe(true);
    expect(game.load(id).character.age).toBe(1);
  });

  it('a running scene finishes before the year turns', () => {
    const t = setup();
    const life = t.game.createLife({
      name: 'x',
      characterName: 'Ilse',
      realmId: 'realm_valdren',
      seed: 'yearpass-2',
    });
    const run = (st: GameState, a: ActionRequest) =>
      resolveAction(st, a, t.lore.rules, { allowDebug: false, content: t.lore.yearContent });
    const base = structuredClone(t.game.load(life.meta.saveId));
    base.character.age = 16;
    // The first option whose scene opens for this character.
    let s: GameState | null = null;
    for (const o of t.lore.yearContent.options) {
      const c = structuredClone(base);
      c.character.yearCard = {
        year: c.meta.currentYear,
        optionIds: [o.id],
        wildcardId: null,
        pickedId: null,
        leadOptionId: null,
      };
      const r = run(c, { id: uid(), kind: 'year_pick', optionId: o.id });
      if (r.outcome.result !== 'rejected' && r.state.character.scene) {
        s = r.state;
        break;
      }
    }
    expect(s).not.toBeNull();
    s!.meta.monthsLeft = 1;
    const rest = run(s!, { id: uid(), kind: 'rest' });
    expect(rest.state.meta.monthsLeft).toBe(0);
    expect(rest.outcome.newYear).toBeUndefined();
    expect(rest.state.character.age).toBe(16);
    expect(rest.state.character.scene).not.toBeNull();
    const leave = run(rest.state, { id: uid(), kind: 'scene_leave' });
    expect(leave.outcome.newYear).toBeDefined();
    expect(leave.state.character.scene).toBeNull();
    expect(leave.state.character.age).toBe(17);
    expect(leave.state.meta.monthsLeft).toBe(12);

    // Carry-over (D84): a quiet season started mid-scene with 1 month left owes 2 months,
    // and the year turns when the scene closes, with those 2 months already taken.
    s!.meta.monthsLeft = 1;
    const season = run(s!, { id: uid(), kind: 'rest', way: 'quiet_season' });
    expect(season.outcome.result).not.toBe('rejected');
    expect(season.state.meta.monthsLeft).toBe(0);
    expect(season.state.character.carry).toMatchObject({ label: 'A quiet season', months: 2 });
    expect(season.outcome.newYear).toBeUndefined();
    const out = run(season.state, { id: uid(), kind: 'scene_leave' });
    expect(out.outcome.newYear).toMatch(
      /2 months of it go to finishing what you started: A quiet season/,
    );
    expect(out.state.meta.monthsLeft).toBe(10);
  });
});

/** Time model step 3: activities that cross into the next year (D84). */
describe('carry-over into the next year', () => {
  it('hard labour with 1 month left takes 2 from next year, saves, and replays the same', () => {
    const { game } = setup();
    const life = game.createLife({ name: 'x', characterName: 'Ilse', seed: 'carry-1' });
    const id = life.meta.saveId;
    game.perform(id, {
      id: uid(),
      kind: 'debug_set',
      set: { age: 20, monthsLeft: 1 },
    } as ActionRequest);
    const r = game.perform(id, { id: uid(), kind: 'work', way: 'labour' } as ActionRequest);
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.outcome.plainSummary).toMatch(/runs 2 months into next year/);
    const st = game.load(id);
    expect(st.character.age).toBe(21);
    expect(st.meta.monthsLeft).toBe(10);
    expect(st.character.carry).toMatchObject({ kind: 'work:labour', label: 'Hard labour' });
    // The labour counts in the year it started: the work streak has its first year.
    expect(st.character.workYears).toBe(1);
    expect(game.verifyReplay(id).ok).toBe(true);
  });
});
