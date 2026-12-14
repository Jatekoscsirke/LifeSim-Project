import { describe, expect, it } from 'vitest';
import { ConditionSchema, EffectSchema, IdSchema, TraitSchema } from '../src';

describe('ids', () => {
  it('accepts prefixed snake_case and rejects the rest', () => {
    expect(IdSchema.safeParse('npc_queen_of_strings').success).toBe(true);
    expect(IdSchema.safeParse('gen_npc_3f2a').success).toBe(true);
    for (const bad of ['Queen', 'npc', 'npc-queen', 'npc_Queen', '_npc_x', '']) {
      expect(IdSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe('effect language', () => {
  it('parses every effect type', () => {
    const effects = [
      { type: 'stat_change', stat: 'body', amount: 2 },
      { type: 'health_change', amount: -5 },
      { type: 'money_change', amount: 20 },
      { type: 'affinity_change', affinity: 'blood', amount: 3 },
      {
        type: 'add_condition',
        condition: {
          id: 'cond_slow_wounds',
          name: 'Slow wounds',
          kind: 'mark',
          severity: 2,
          remainingYears: null,
        },
      },
      { type: 'remove_condition', conditionId: 'cond_slow_wounds' },
      { type: 'relationship_change', npcId: 'npc_old_mira', amount: -10, addLabels: ['debtor'] },
      { type: 'npc_reaction', group: 'priests', attitude: -2 },
      { type: 'event_trigger', eventId: 'event_nosebleeds', yearlyChance: 0.2 },
      { type: 'passive_modifier', target: 'healing_rate', op: 'multiply', value: 0.5 },
      {
        type: 'passive_modifier',
        target: 'stat:body',
        op: 'add',
        value: 1,
        when: { type: 'age_between', max: 12 },
      },
      { type: 'set_flag', flag: 'orphan' },
    ];
    for (const e of effects)
      expect(EffectSchema.safeParse(e).success, JSON.stringify(e)).toBe(true);
  });

  it('rejects effects outside the closed list', () => {
    expect(EffectSchema.safeParse({ type: 'grant_immortality' }).success).toBe(false);
    expect(
      EffectSchema.safeParse({
        type: 'passive_modifier',
        target: 'everything',
        op: 'add',
        value: 99,
      }).success,
    ).toBe(false);
  });

  it('parses nested conditions', () => {
    const c = {
      type: 'all',
      of: [
        { type: 'npc_alive', npcId: 'npc_father' },
        { type: 'not', condition: { type: 'money_at_least', amount: 100 } },
        {
          type: 'any',
          of: [
            { type: 'at_place', placeId: 'place_ashford' },
            { type: 'knows_fact', factId: 'heard_of_pale_warden' },
          ],
        },
      ],
    };
    expect(ConditionSchema.safeParse(c).success).toBe(true);
    expect(ConditionSchema.safeParse({ type: 'all', of: [] }).success).toBe(false);
  });

  it('requires traits to have both an upside and a downside list', () => {
    const base = {
      id: 'trait_thin_blood',
      name: 'Thin Blood',
      description: '',
      rarity: 'uncommon',
      inheritance: 'inherited',
      origin: 'lore',
    };
    expect(TraitSchema.safeParse({ ...base, positive: [], negative: [] }).success).toBe(false);
  });
});
