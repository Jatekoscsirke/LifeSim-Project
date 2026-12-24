/** The debug panel's actions (D63): playtest builds only, logged, replayable. */
import { describe, expect, it } from 'vitest';
import { AiAdapter, GameService, MockProvider, mockConfig } from '../src';
import { sceneSize } from '@hollow/engine';
import { setup, uid } from './helpers';

function life(seed = 'debug-1') {
  const t = setup();
  const s = t.game.createLife({ name: 'x', characterName: 'Ilse', realmId: 'realm_valdren', seed });
  return { ...t, id: s.meta.saveId };
}

describe('debug panel actions', () => {
  it('skips years quietly to a later age and lands on that year card', () => {
    const t = life();
    const r = t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
    expect(r.outcome.result).toBe('success');
    const s = r.state;
    expect(s.character.age).toBe(16);
    expect(s.meta.currentYear).toBe(s.character.birthYear + 16);
    expect(s.character.yearCard?.year).toBe(s.meta.currentYear);
    expect(s.character.yearCard?.pickedId).toBeNull();
    expect(s.meta.debugUsed).toBe(true);
    // No AI was called for the skipped years.
    expect(t.game.cost(t.id).calls).toBe(0);
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
    // The life list shows the mark.
    expect(t.game.listSaves()[0]!.debugUsed).toBe(true);
  });

  it('turns the clock back to an earlier age', () => {
    const t = life();
    t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { age: 20 } });
    const r = t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { age: 8 } });
    expect(r.state.character.age).toBe(8);
    expect(r.state.meta.currentYear).toBe(r.state.character.birthYear + 8);
    expect(r.state.character.yearCard?.year).toBe(r.state.meta.currentYear);
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
  });

  it('sets attributes, paths, standing, place, flags and conditions', () => {
    const t = life();
    const before = t.game.load(t.id);
    const stat = t.lore.rules.stats[0]!.key;
    const path = t.lore.yearContent.file.paths[0]!.id;
    const member = t.lore.yearContent.file.memberships[0]!.id;
    const rank = t.lore.yearContent.file.socialRanks.at(-1)!.id;
    const place = Object.values(before.places).find((p) => p.id !== before.character.locationId)!;
    const r = t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_set',
      set: {
        stats: { [stat]: 250 },
        paths: { [path]: 5 },
        memberships: { [member]: 2 },
        socialRank: rank,
        money: 999,
        monthsLeft: 3,
        locationId: place.id,
        renown: 40,
        repute: -60,
        addFlags: ['test_flag'],
        addCondition: {
          id: 'cond_fever',
          name: 'Fever',
          kind: 'illness',
          severity: 2,
          remainingYears: 2,
          description: '',
        },
      },
    });
    const c = r.state.character;
    expect(c.stats[stat]).toBe(250);
    expect(c.paths[path]!.rank).toBe(5);
    expect(c.memberships[member]).toBe(2);
    expect(c.socialRank).toBe(rank);
    expect(c.money).toBe(999);
    expect(r.state.meta.monthsLeft).toBe(3);
    expect(c.locationId).toBe(place.id);
    expect(c.renown[place.regionId!]).toBe(40);
    expect(c.repute[place.regionId!]).toBe(-60);
    expect(c.flags).toContain('test_flag');
    expect(c.conditions.map((x) => x.id)).toEqual(['cond_fever']);
    const info = t.game.debugInfo(t.id);
    expect(info.paths.find((p) => p.id === path)!.rank).toBe(5);
    expect(info.renown).toBe(40);
    // Removing works too.
    const r2 = t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_set',
      set: {
        removeFlags: ['test_flag'],
        removeConditionIds: ['cond_fever'],
        memberships: { [member]: null },
      },
    });
    expect(r2.state.character.flags).not.toContain('test_flag');
    expect(r2.state.character.conditions).toEqual([]);
    expect(r2.state.character.memberships[member]).toBeUndefined();
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
  });

  it('refuses unknown values without changing anything', () => {
    const t = life();
    const r = t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_set',
      set: { money: 5, stats: { not_a_stat: 3 } },
    });
    expect(r.outcome.result).toBe('rejected');
    expect(t.game.load(t.id).character.money).not.toBe(5);
    expect(t.game.load(t.id).meta.debugUsed).toBe(false);
  });

  it('kills the character the same way health loss does', () => {
    const t = life();
    const r = t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_set',
      set: { health: 0 },
    });
    expect(r.state.character.alive).toBe(false);
    expect(r.outcome.plainSummary).toContain('Ilse dies.');
    expect(r.state.meta.endedAt).not.toBeNull();
    expect(r.state.character.death?.causeText).toBe('Killed by the debug panel');
    const after = t.game.performPlayerAction(t.id, { id: uid(), kind: 'age_up' });
    expect(after.outcome.result).toBe('rejected');
  });

  it('scores the event log by importance and shows it in the panel', () => {
    const t = life();
    const path = t.lore.yearContent.file.paths[0]!.id;
    t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_set',
      set: { paths: { [path]: 3 } },
    });
    t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { monthsLeft: 4 } });
    t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { health: 0 } });
    const log = t.game.debugInfo(t.id).events;
    // Newest first: the death, the dull change, the path rank, the birth.
    expect(log.map((e) => e.importance)).toEqual([10, 1, 5, 5]);
    expect(log[0]!.why[0]).toBe('Died');
    expect(log[1]!.why).toEqual([]);
    expect(log[2]!.why).toEqual(['Rose in a path']);
    expect(log[3]!.kind).toBe('system');
  });

  it('plays any option now, ignoring its needs', () => {
    const t = life();
    // An adult option, at age 0.
    const o = t.lore.yearContent.options.find(
      (x) => x.ages.min >= 14 && t.lore.yearContent.scenes.options[x.id],
    )!;
    const r = t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_force_option',
      optionId: o.id,
    });
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.state.character.yearCard?.pickedId).toBe(o.id);
    expect(r.state.character.yearPicks.at(-1)!.optionId).toBe(o.id);
    expect(r.state.meta.debugUsed).toBe(true);
    expect(t.game.verifyReplay(t.id).ok).toBe(true);
  });

  it('gives a forced option its own opening, even after a pick and twice in one year', async () => {
    const t = life('debug-force-open');
    t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { age: 20 } });
    const content = t.lore.yearContent;
    const scened = (id: string) => !!content.scenes.options[id];
    const card = t.game.load(t.id).character.yearCard!;
    const first = card.optionIds.find((id) => scened(id) && sceneSizeOf(t, id) !== 'instant')!;
    const pick = t.game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'year_pick',
      optionId: first,
    });
    expect(pick.outcome.result).not.toBe('rejected');
    const a = await t.game.sceneOpen(t.id);
    expect(a!.optionId).toBe(first);
    const others = content.options.filter(
      (o) => o.id !== first && sceneSizeOf(t, o.id) !== 'instant' && content.scenes.options[o.id],
    );
    const openings = new Set([a!.entries[0]!.text]);
    for (const o of others.slice(0, 2)) {
      const before = t.game.cost(t.id).calls;
      const forceId = uid();
      t.game.performPlayerAction(t.id, { id: forceId, kind: 'debug_force_option', optionId: o.id });
      const v = await t.game.sceneOpen(t.id);
      expect(v!.optionId).toBe(o.id);
      expect(v!.open).toBe(true);
      // Only this scene's own opening, narrated for the forced action, with a new AI call.
      expect(v!.entries).toHaveLength(1);
      expect(t.game.cost(t.id).calls).toBe(before + 1);
      const told = t.store.eventLog(t.id).filter((e) => e.data.forAction === forceId);
      expect(told).toHaveLength(1);
      expect(v!.entries[0]!.text).toBe(told[0]!.data.text);
      openings.add(v!.entries[0]!.text);
      // Opening again (a retry, or after a restart) shows the same story with no new call.
      const again = await t.game.sceneOpen(t.id);
      expect(again!.entries).toEqual(v!.entries);
      expect(t.game.cost(t.id).calls).toBe(before + 1);
      const restarted = new GameService(t.store, t.lore, t.game['ai'] as AiAdapter, {
        allowDebugActions: true,
        defaultCostLimitUsd: 1,
      });
      expect((await restarted.sceneOpen(t.id))!.entries).toEqual(v!.entries);
      expect(t.game.cost(t.id).calls).toBe(before + 1);
    }
    expect(openings.size).toBe(3);
  });

  it('is refused when debug is off (release builds)', () => {
    const t = life();
    const game = new GameService(
      t.store,
      t.lore,
      new AiAdapter(mockConfig(), new Map([['mock', new MockProvider()]]), t.store),
      { allowDebugActions: false, defaultCostLimitUsd: 1 },
    );
    const r = game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { age: 30 } });
    expect(r.outcome.result).toBe('rejected');
    const f = game.performPlayerAction(t.id, {
      id: uid(),
      kind: 'debug_force_option',
      optionId: t.lore.yearContent.options[0]!.id,
    });
    expect(f.outcome.result).toBe('rejected');
    expect(() => game.debugInfo(t.id)).toThrow();
    expect(game.load(t.id).character.age).toBe(0);
  });
});

function sceneSizeOf(t: ReturnType<typeof life>, id: string) {
  return sceneSize(t.lore.yearContent, id);
}
