import { describe, expect, it } from 'vitest';
import type { GameState, Trait } from '@hollow/shared';
import { applyEffects, checkTrait, evaluateCondition, passiveModifier } from '../src';
import { freshState, RULES } from './helpers';

const thinBlood: Trait = {
  id: 'trait_thin_blood',
  name: 'Thin Blood',
  description: 'Blood answers you easily, but your wounds close slowly.',
  positive: [{ type: 'affinity_change', affinity: 'blood', amount: 2 }],
  negative: [{ type: 'passive_modifier', target: 'healing_rate', op: 'multiply', value: 0.5 }],
  rarity: 'uncommon',
  inheritance: 'inherited',
  canBeLost: false,
  hiddenUntilRevealed: false,
  origin: 'lore',
};

function withTrait(state: GameState, trait: Trait): GameState {
  const s = structuredClone(state);
  s.traits[trait.id] = trait;
  s.character.traits.push({ traitId: trait.id, revealed: true, gainedAtAge: 0 });
  return s;
}

describe('applyEffects', () => {
  it('applies changes without mutating the input', () => {
    const s = freshState();
    const { state, changes } = applyEffects(
      s,
      [
        { type: 'stat_change', stat: 'body', amount: 2 },
        { type: 'money_change', amount: -4 },
      ],
      RULES,
    );
    expect(state.character.stats.body).toBe(7);
    expect(state.character.money).toBe(6);
    expect(s.character.stats.body).toBe(5);
    expect(changes.map((c) => c.path)).toEqual(['character.stats.body', 'character.money']);
  });

  it('clamps health and kills at zero', () => {
    const { state } = applyEffects(freshState(), [{ type: 'health_change', amount: -500 }], RULES);
    expect(state.character.health).toBe(0);
    expect(state.character.alive).toBe(false);
  });

  it('rejects unknown stats, affinities and NPCs', () => {
    expect(() =>
      applyEffects(freshState(), [{ type: 'stat_change', stat: 'luck', amount: 1 }], RULES),
    ).toThrow(/Unknown stat/);
    expect(() =>
      applyEffects(freshState(), [{ type: 'affinity_change', affinity: 'sun', amount: 1 }], RULES),
    ).toThrow(/Unknown affinity/);
    expect(() =>
      applyEffects(
        freshState(),
        [
          {
            type: 'relationship_change',
            npcId: 'npc_nobody',
            amount: 5,
            addLabels: [],
            removeLabels: [],
          },
        ],
        RULES,
      ),
    ).toThrow(/Unknown NPC/);
  });

  it('adds and removes conditions', () => {
    const cond = {
      id: 'cond_fever',
      name: 'Fever',
      kind: 'illness' as const,
      severity: 2,
      remainingYears: 1,
      description: '',
    };
    let { state } = applyEffects(freshState(), [{ type: 'add_condition', condition: cond }], RULES);
    expect(evaluateCondition({ type: 'has_condition', conditionId: 'cond_fever' }, state)).toBe(
      true,
    );
    ({ state } = applyEffects(
      state,
      [{ type: 'remove_condition', conditionId: 'cond_fever' }],
      RULES,
    ));
    expect(state.character.conditions).toEqual([]);
  });
});

describe('passive modifiers', () => {
  it('applies trait modifiers while the trait is held', () => {
    const s = withTrait(freshState(), thinBlood);
    expect(passiveModifier(s, 'healing_rate', 8)).toBe(4);
    expect(passiveModifier(freshState(), 'healing_rate', 8)).toBe(8);
  });

  it('respects the when-condition', () => {
    const trait: Trait = {
      ...thinBlood,
      id: 'trait_young_strength',
      positive: [
        {
          type: 'passive_modifier',
          target: 'stat:body',
          op: 'add',
          value: 2,
          when: { type: 'age_between', max: 12 },
        },
      ],
    };
    const child = withTrait(freshState(), trait);
    expect(passiveModifier(child, 'stat:body', 5)).toBe(7);
    child.character.age = 30;
    expect(passiveModifier(child, 'stat:body', 5)).toBe(5);
  });
});

describe('conditions', () => {
  it('evaluates combinators', () => {
    const s = freshState();
    expect(
      evaluateCondition(
        {
          type: 'all',
          of: [
            { type: 'money_at_least', amount: 5 },
            { type: 'age_between', max: 3 },
          ],
        },
        s,
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        {
          type: 'any',
          of: [
            { type: 'money_at_least', amount: 500 },
            { type: 'flag_set', flag: 'x' },
          ],
        },
        s,
      ),
    ).toBe(false);
    expect(
      evaluateCondition({ type: 'not', condition: { type: 'npc_alive', npcId: 'npc_father' } }, s),
    ).toBe(true);
    expect(evaluateCondition({ type: 'months_left_at_least', months: 12 }, s)).toBe(true);
  });
});

describe('trait budget', () => {
  it('accepts a balanced trait', () => {
    const r = checkTrait(thinBlood, RULES);
    expect(r.problems).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('rejects a trait with no real downside', () => {
    const r = checkTrait({ ...thinBlood, negative: [{ type: 'money_change', amount: 5 }] }, RULES);
    expect(r.ok).toBe(false);
    expect(r.problems.join(' ')).toMatch(/downside/);
  });

  it('rejects a trait that is too strong overall', () => {
    const r = checkTrait(
      { ...thinBlood, positive: [{ type: 'affinity_change', affinity: 'blood', amount: 10 }] },
      RULES,
    );
    expect(r.ok).toBe(false);
    expect(r.problems.join(' ')).toMatch(/budget/);
  });

  it('rejects traits that refer to stats the ruleset lacks', () => {
    const r = checkTrait(
      { ...thinBlood, positive: [{ type: 'stat_change', stat: 'luck', amount: 1 }] },
      RULES,
    );
    expect(r.problems.join(' ')).toMatch(/Unknown stat/);
  });
});
