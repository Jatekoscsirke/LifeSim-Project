/**
 * Typed actions that go after leads and knowledge (D100), from Dave's hermit and
 * sunken tower playtest: looking for a lead you have a trail to can open it, an open
 * lead's next step runs like picking it, asking about a topic can teach it (into the
 * Journal), and the narrator gets only true facts.
 */
import { describe, expect, it } from 'vitest';
import { pursuits, resolveAction, SEEK_NO_TRAIL, TOPIC_AGAIN } from '@hollow/engine';
import type { ActionRequest, DeedIntent, GameState } from '@hollow/shared';
import {
  CUSTOM_DEED_STORY_SCHEMA_NAME,
  CUSTOM_READ_SCHEMA_NAME,
  guessCustom,
  registerMockCustom,
  registerMockScene,
} from '../src';
import { setup, uid } from './helpers';

const DEED: DeedIntent = {
  attribute: 'perception',
  boldness: 'cautious',
  shift: 0,
  note: '',
  traits: [],
  situations: [],
  earns: false,
  risky: false,
  roll: false,
};

/** A life at `age` with strong attributes, on the mock AI, that heard the hermit rumour. */
function life(age = 16, heard: string[] = ['hermit_was_mage']) {
  const t = setup();
  registerMockScene(t.mock);
  registerMockCustom(t.mock);
  const s = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: `pursuit-${age}` });
  const id = s.meta.saveId;
  const stats = Object.fromEntries(t.lore.rules.stats.map((x) => [x.key, 400]));
  t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age, stats, heard } });
  const run = (st: GameState, a: ActionRequest) =>
    resolveAction(st, a, t.lore.rules, { allowDebug: false, content: t.lore.yearContent });
  return { ...t, id, run, state: () => t.game.load(id) };
}

const seek = (lead: string, extra: Record<string, unknown> = {}) =>
  ({
    id: uid(),
    kind: 'own_deed',
    text: 'I try to find the old hermit',
    size: 'season',
    intent: DEED,
    seek: lead,
    ...extra,
  }) as ActionRequest;

const storyPrompts = (t: ReturnType<typeof life>) =>
  t.mock.requests
    .filter((r) => r.schemaName === CUSTOM_DEED_STORY_SCHEMA_NAME)
    .map((r) => r.prompt);

describe('the engine lists what a typed action can go after (D100)', () => {
  it('has a trail to a lead from a topic that came up, and never offers a lead’s own secrets', () => {
    const t = life();
    const p = pursuits(t.state(), t.lore.yearContent);
    expect(p.seek.map((s) => s.id)).toContain('hermit_cave');
    // Entries a lead's own scenes give (D46) are never learned by asking around.
    expect(p.topics.map((x) => x.id)).not.toContain('k:hermit_notes');
    expect(p.topics.map((x) => x.id)).not.toContain('k:tower_workshop');
    expect(p.topics.map((x) => x.id)).toContain('k:wonders_went_wrong');
    // With no trail there is nothing to look for.
    const none = life(16, []);
    expect(pursuits(none.state(), none.lore.yearContent).seek).toEqual([]);
  });

  it('remembers a scene topic that came up as heard of', () => {
    const t = life(16, []);
    let s = t.state();
    for (const optionId of s.character.yearCard!.optionIds) {
      const r = t.run(s, { id: uid(), kind: 'year_pick', optionId });
      const hint = r.state.character.scene?.hint;
      if (hint) {
        expect(r.state.character.heard).toContain(hint);
        return;
      }
    }
    s = t.state();
    expect(s.character.heard).toEqual([]);
  });
});

describe('looking for a lead (D100)', () => {
  it('finds it on a mixed result or better: the lead opens and the place is found', () => {
    const t = life();
    const s = t.state();
    let found = 0;
    for (let i = 0; i < 12; i++) {
      const r = t.run(s, seek('hermit_cave'));
      expect(r.outcome.result).not.toBe('rejected');
      // Finding a lead always rolls, whatever the reading said.
      expect(r.outcome.rolls.length).toBe(1);
      const c = r.state.character;
      if ((r.outcome.beatStep ?? 0) >= 2) {
        found++;
        expect(c.leads.map((l) => l.id)).toContain('hermit_cave');
        expect(c.discoveries).toContain('hermit_cave');
        expect(r.outcome.plainSummary).toMatch(/Found a hermit's cave.*lead: The hermit's cave/);
      } else expect(c.leads.map((l) => l.id)).not.toContain('hermit_cave');
    }
    expect(found).toBeGreaterThan(0);
  });

  it('refuses a lead with no trail, one too young for, and a search in the middle of a moment', () => {
    const none = life(16, []);
    expect(none.run(none.state(), seek('hermit_cave')).outcome.reason).toMatch(/no trail/);
    const young = life(8);
    expect(young.run(young.state(), seek('hermit_cave')).outcome.reason).toMatch(/from age 10/);
    const t = life();
    expect(t.run(t.state(), seek('hermit_cave', { continues: true })).outcome.reason).toMatch(
      /deed of its own/,
    );
  });

  it('finds nothing when there is no trail at all', () => {
    const t = life(16, []);
    const r = t.run(t.state(), seek('unknown'));
    expect(r.outcome.result).not.toBe('rejected');
    expect(r.outcome.plainSummary).toContain(SEEK_NO_TRAIL);
    expect(r.state.character.leads).toEqual([]);
  });
});

describe("Dave's hermit and sunken tower, typed in the box (D100)", () => {
  it('opens the hermit lead, then a typed visit plays its step even off the card', async () => {
    const t = life();
    const p = await t.game.customPreview(t.id, uid(), 'I try to find the old hermit');
    expect(p.label).toMatch(/looking for The hermit's cave/);
    expect(p.odds).not.toBeNull();
    // Strong attributes: try until the search succeeds.
    for (let i = 0; i < 8 && !t.state().character.leads.length; i++)
      await t.game.customAction(t.id, uid(), 'I try to find the old hermit');
    const c = t.state().character;
    expect(c.leads.map((l) => l.id)).toEqual(['hermit_cave']);
    expect(storyPrompts(t).at(-1)).toMatch(/Never invent lore/);
    // Only the hermit lead is open, and its step is not on this year's card.
    expect(c.yearCard!.optionIds).not.toContain('lead_hermit_cave_s0');
    const id = uid();
    const visit = await t.game.customPreview(t.id, id, 'I visit the hermit');
    expect(visit.label).toBe("Lead: The hermit's cave, Visit the hermit");
    expect(visit.blocked).toBeNull();
    const done = await t.game.customAction(t.id, id, 'I visit the hermit');
    expect(done.opensScene).toBe(true);
    expect(t.state().character.scene?.optionId).toBe('lead_hermit_cave_s0');
  });

  it("says a lead waits for next year's card once this year's path is chosen", async () => {
    const t = life();
    const s = t.state();
    s.character.leads = [
      { id: 'hermit_cave', step: 0, opened: s.meta.currentYear, touched: s.meta.currentYear },
    ];
    s.character.yearCard = {
      ...s.character.yearCard!,
      pickedId: s.character.yearCard!.optionIds[0]!,
    };
    const r = t.run(s, { id: uid(), kind: 'year_pick', optionId: 'lead_hermit_cave_s0' });
    expect(r.outcome.reason).toMatch(/Follow The hermit's cave from next year's card/);
  });

  it('learns about the sunken tower by asking, into the Journal, and opens its lead', async () => {
    const t = life();
    const words = 'I ask him about the sunken tower';
    const p = await t.game.customPreview(t.id, uid(), words);
    expect(p.label).toMatch(/asking about The sunken tower/);
    expect(p.odds).not.toBeNull();
    for (let i = 0; i < 8 && !t.state().character.knowledge.includes('wonders_went_wrong'); i++)
      await t.game.customAction(t.id, uid(), words);
    const c = t.state().character;
    expect(c.knowledge).toContain('wonders_went_wrong');
    expect(c.leads.map((l) => l.id)).toContain('sunken_tower');
    expect(t.game.journal(t.id).knowledge.map((k) => k.id)).toContain('wonders_went_wrong');
    const prompt = storyPrompts(t).at(-1)!;
    expect(prompt).toMatch(/Learned: Many of today's wonders/);
    // Secrets not earned never reach the narrator.
    for (const k of t.lore.yearContent.rewards.knowledge)
      if (!c.knowledge.includes(k.id)) expect(prompt).not.toContain(k.text);
  });

  it('asking again a year later about what they know: no roll, the truth, even when the AI misses it', async () => {
    const t = life();
    // As in Dave's save: the tower topic learned first, its lead open.
    const words = 'I ask around about the sunken tower';
    for (let i = 0; i < 8 && !t.state().character.knowledge.includes('wonders_went_wrong'); i++)
      await t.game.customAction(t.id, uid(), words);
    expect(t.state().character.leads.map((l) => l.id)).toContain('sunken_tower');
    t.game.performPlayerAction(t.id, { id: uid(), kind: 'debug_set', set: { age: 17 } });
    // The reading misses the topic and asks for a roll, like the real AI did.
    t.mock.register(CUSTOM_READ_SCHEMA_NAME, () => ({
      ...guessCustom('x', {
        stats: [],
        places: [],
        options: [],
        pursuits: { leads: [], seek: [], topics: [], known: [] },
      }),
      attribute: 'charisma',
      roll: true,
      topic: '',
    }));
    const p = await t.game.customPreview(t.id, uid(), words);
    expect(p.odds?.certain).toBe(true);
    const again = uid();
    await t.game.customAction(t.id, again, words);
    expect(t.store.getAction(again)!.outcome.rolls).toHaveLength(0);
    const prompt = storyPrompts(t).at(-1)!;
    expect(prompt).toMatch(/Already known: Many of today's wonders/);
    expect(prompt).toMatch(/next: Climb into the sunken tower/);
    expect(prompt).toMatch(/never write that the character got a lead/);
  });

  it('gives the narrator what is already known, with no roll', async () => {
    const t = life();
    const s = t.state();
    s.character.knowledge = ['wonders_went_wrong'];
    const r = t.run(s, {
      id: uid(),
      kind: 'own_deed',
      text: 'Can you tell me more about it?',
      size: 'brief',
      intent: DEED,
      topic: 'k:wonders_went_wrong',
    } as ActionRequest);
    expect(r.outcome.rolls).toEqual([]);
    expect(r.outcome.plainSummary).toMatch(/Already known: Many of today's wonders/);
  });

  it('gives nothing more for asking the same thing again in one moment', () => {
    const t = life();
    const r = t.run(t.state(), {
      id: uid(),
      kind: 'own_deed',
      text: 'You surely know what im talking about',
      size: 'brief',
      intent: DEED,
      topic: 'k:wonders_went_wrong',
      again: true,
      continues: true,
    } as ActionRequest);
    expect(r.outcome.plainSummary).toContain(TOPIC_AGAIN);
    expect(r.state.character.knowledge).not.toContain('wonders_went_wrong');
  });

  it('refuses a topic the engine did not list', () => {
    const t = life();
    const r = t.run(t.state(), {
      id: uid(),
      kind: 'own_deed',
      text: 'I ask about the top room',
      size: 'brief',
      intent: DEED,
      topic: 'k:tower_workshop',
    } as ActionRequest);
    expect(r.outcome.reason).toMatch(/nothing you could learn/);
  });
});
