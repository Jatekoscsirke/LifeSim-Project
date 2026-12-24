/**
 * Open story threads (D91): promises, debts, mysteries and grudges that scenes and typed
 * deeds leave open. The AI writes the line; the engine keeps at most 5 open, fades old
 * ones and accepts an ending only for an open thread of the right kind.
 */
import { describe, expect, it } from 'vitest';
import { sceneSize } from '@hollow/engine';
import type { StoryClosing } from '@hollow/shared';
import {
  applyThreads,
  CUSTOM_DEED_STORY_SCHEMA_NAME,
  openThreads,
  registerMockCustom,
  registerMockMemory,
  registerMockScene,
  SCENE_END_SCHEMA_NAME,
  threadAt,
  threadsBlock,
  yearsLeft,
  buildJournalView,
  type ThreadMoment,
} from '../src';
import { setup, uid } from './helpers';

function life() {
  const t = setup();
  registerMockScene(t.mock);
  registerMockCustom(t.mock);
  registerMockMemory(t.mock);
  const s = t.game.createLife({ name: 'x', characterName: 'Ilse', seed: 'threads' });
  const id = s.meta.saveId;
  t.game.performPlayerAction(id, { id: uid(), kind: 'debug_set', set: { age: 16 } });
  return { ...t, id, threads: () => t.store.threads(id), rules: t.lore.rules.threads };
}

const none = { thread: null, ended: [], touched: [] };
function note(
  kind: 'promise' | 'debt' | 'mystery' | 'grudge',
  text = `A ${kind}`,
): Pick<StoryClosing, 'thread' | 'ended' | 'touched'> {
  return { ...none, thread: { kind, text, person: null } };
}
function moment(year: number, importance = 3, id = uid()): ThreadMoment {
  return {
    openedBy: id,
    closedBy: id,
    from: 'scene',
    optionId: 'x',
    year,
    age: year - 1000,
    importance,
  };
}

describe('open story threads (D91)', () => {
  it('open a promise from a typed deed and keep it with a later deed (Dave: the knives)', async () => {
    const t = life();
    await t.game.customAction(t.id, uid(), 'I borrow knives from the smith Hella');
    expect(t.threads()).toHaveLength(1);
    const [th] = t.threads();
    expect(th).toMatchObject({ id: 't1', kind: 'promise', status: 'open', from: 'deed' });
    expect(th!.person?.name).toBe('Hella');
    // A button ends the moment; the next deed sees the thread and settles it.
    await t.game.customAction(t.id, uid(), 'I rest');
    const back = uid();
    await t.game.customAction(t.id, back, 'I give Hella her knives back');
    const sent = t.mock.requests
      .filter((r) => r.schemaName === CUSTOM_DEED_STORY_SCHEMA_NAME)
      .at(-1)!;
    expect(sent.prompt).toMatch(/Open threads[\s\S]*\[t1\] promise/);
    expect(t.threads()[0]).toMatchObject({ status: 'kept', closedBy: back });
    expect(t.threads()).toHaveLength(1);
  });

  it('give scene prompts the open threads and ask the end for thread notes', async () => {
    const t = life();
    await t.game.customAction(t.id, uid(), 'I promise the old shepherd Aldo to watch his flock');
    const card = t.game.load(t.id).character.yearCard!;
    const pick = card.optionIds.find((o) => sceneSize(t.lore.yearContent, o) !== 'instant')!;
    t.game.perform(t.id, { id: uid(), kind: 'year_pick', optionId: pick });
    let v = await t.game.sceneOpen(t.id);
    const opening = t.mock.requests.filter((r) => r.schemaName === 'scene_beat').at(-1)!;
    expect(opening.prompt).toMatch(/Open threads[\s\S]*\[t1\] promise/);
    let guard = 0;
    while (v?.open && guard++ < 8) v = await t.game.sceneReply(t.id, uid(), 'I act.');
    expect(v?.open).toBe(false);
    const end = t.mock.requests.filter((r) => r.schemaName === SCENE_END_SCHEMA_NAME).at(-1)!;
    expect(end.prompt).toMatch(/\[t1\] promise/);
    expect(end.prompt).toMatch(/at most one NEW loose end/);
  });

  it('ignore endings of the wrong kind, unknown ids, and threads the same moment opened', () => {
    const t = life();
    const a = moment(1001);
    applyThreads(t.store, t.id, note('mystery'), a, t.rules);
    // A mystery can only be solved, never "kept".
    applyThreads(
      t.store,
      t.id,
      { ...none, ended: [{ id: 't1', outcome: 'kept' }] },
      moment(1002),
      t.rules,
    );
    // A thread that does not exist.
    applyThreads(
      t.store,
      t.id,
      { ...none, ended: [{ id: 't9', outcome: 'solved' }] },
      moment(1002),
      t.rules,
    );
    // The moment that opened it cannot close it.
    applyThreads(t.store, t.id, { ...none, ended: [{ id: 't1', outcome: 'solved' }] }, a, t.rules);
    expect(t.threads()[0]!.status).toBe('open');
    applyThreads(
      t.store,
      t.id,
      { ...none, ended: [{ id: 't1', outcome: 'solved' }] },
      moment(1003),
      t.rules,
    );
    expect(t.threads()[0]).toMatchObject({ status: 'solved', closedYear: 1003 });
  });

  it('open one thread per moment, even when the same closing is applied twice', () => {
    const t = life();
    const m = moment(1001);
    applyThreads(t.store, t.id, note('debt'), m, t.rules);
    applyThreads(t.store, t.id, note('debt'), m, t.rules);
    expect(t.threads()).toHaveLength(1);
    // A deed follow-up rewrites its moment's thread while it is open.
    applyThreads(
      t.store,
      t.id,
      note('debt', 'Owes the ferryman a crossing'),
      { ...m, closedBy: uid() },
      t.rules,
    );
    expect(t.threads()).toHaveLength(1);
    expect(t.threads()[0]!.text).toBe('Owes the ferryman a crossing');
  });

  it('keep at most 5 open: a new one pushes out the oldest that can fade', () => {
    const t = life();
    applyThreads(t.store, t.id, note('grudge'), moment(1000, 8), t.rules); // never fades
    for (let y = 1001; y <= 1005; y++)
      applyThreads(t.store, t.id, note('debt'), moment(y), t.rules);
    const all = t.threads();
    expect(openThreads(all, 1005, t.rules).map((x) => x.id)).toEqual([
      't1',
      't3',
      't4',
      't5',
      't6',
    ]);
    expect(all.find((x) => x.id === 't2')).toMatchObject({ status: 'faded', closedYear: 1005 });
  });

  it('fade a thread 5 years after it last came up, unless its moment scored 6 or more', () => {
    const t = life();
    applyThreads(t.store, t.id, note('debt'), moment(1000), t.rules);
    applyThreads(t.store, t.id, note('mystery'), moment(1000, 6), t.rules);
    const [debt, mystery] = t.threads();
    expect(yearsLeft(debt!, 1000, t.rules)).toBe(5);
    expect(yearsLeft(mystery!, 1000, t.rules)).toBeNull();
    expect(threadAt(debt!, 1004, t.rules).status).toBe('open');
    expect(threadAt(debt!, 1005, t.rules)).toMatchObject({ status: 'faded', closedYear: 1005 });
    expect(threadAt(mystery!, 1090, t.rules).status).toBe('open');
    // Coming up again starts the count over.
    applyThreads(t.store, t.id, { ...none, touched: ['t1'] }, moment(1003), t.rules);
    expect(threadAt(t.threads()[0]!, 1007, t.rules).status).toBe('open');
  });

  it('write the prompt block with ids, kinds and people', () => {
    const t = life();
    applyThreads(
      t.store,
      t.id,
      {
        ...none,
        thread: {
          kind: 'promise',
          text: 'Ilse swore to return the knives.',
          person: { name: 'Hella', role: 'the smith' },
        },
      },
      moment(1001),
      t.rules,
    );
    expect(threadsBlock(t.threads())).toMatch(
      /- \[t1\] promise, year 1001: Ilse swore to return the knives\. \(Hella, the smith\)/,
    );
    expect(threadsBlock([])).toBe('');
  });

  it('never fail a closing over broken thread notes', async () => {
    const t = life();
    t.mock.register(CUSTOM_DEED_STORY_SCHEMA_NAME, () => ({
      narration: 'She did it.',
      closing: {
        summary: 'Ilse did a thing.',
        facts: [],
        people: [],
        thread: { kind: 'oath' },
        ended: 'x',
      },
    }));
    await t.game.customAction(t.id, uid(), 'I promise something');
    expect(t.store.memories(t.id)).toHaveLength(1);
    expect(t.store.memories(t.id)[0]!.source).toBe('closer');
    expect(t.threads()).toHaveLength(0);
  });

  it('show the Journal: open threads with years left, closed ones with how they ended', async () => {
    const t = life();
    await t.game.customAction(t.id, uid(), 'I borrow knives from the smith Hella');
    let j = t.game.journal(t.id);
    expect(j.open).toHaveLength(1);
    expect(j.open[0]).toMatchObject({
      kind: 'promise',
      status: 'open',
      yearsLeft: 5,
      from: 'A deed of your own',
      portraitKey: null,
      person: { name: 'Hella' },
    });
    expect(j.open[0]!.remembered).toMatch(/borrow knives/);
    expect(j).toMatchObject({ maxOpen: 5, fadeYears: 5, closed: [] });
    await t.game.customAction(t.id, uid(), 'I rest');
    await t.game.customAction(t.id, uid(), 'I give Hella her knives back');
    j = t.game.journal(t.id);
    expect(j.open).toHaveLength(0);
    expect(j.closed[0]).toMatchObject({ status: 'kept', yearsLeft: null });
    // The debug panel lists them too, and can clear them.
    expect(t.game.debugInfo(t.id).threads[0]).toMatchObject({ id: 't1', status: 'kept' });
    t.game.debugClearThreads(t.id);
    expect(t.game.journal(t.id).closed).toHaveLength(0);
  });

  it('show leads and knowledge in the Journal, moved from the inventory (D98, Dave)', () => {
    const t = life();
    const state = t.store.loadState(t.id);
    const year = state.meta.currentYear;
    state.character.leads = [{ id: 'ruined_shrine', step: 1, opened: year - 2, touched: year - 1 }];
    state.character.knowledge = ['wonders_went_wrong', 'not_a_real_id'];
    const j = buildJournalView([], [], state, t.lore);
    expect(j.leads).toEqual([
      {
        id: 'ruined_shrine',
        name: 'The ruined shrine',
        next: 'Read the old inscription',
        step: 2,
        steps: 2,
        opened: year - 2,
        yearsLeft: 4,
      },
    ]);
    expect(j).toMatchObject({ maxLeads: 2, leadFadeYears: 5 });
    // Unknown ids are left out; knowledge names the lead it opens.
    expect(j.knowledge).toHaveLength(1);
    expect(j.knowledge[0]).toMatchObject({ id: 'wonders_went_wrong', kind: 'lore' });
    expect(j.knowledge[0]!.lead).toBeTruthy();
    // A new life has none, and the service sends them too.
    expect(t.game.journal(t.id)).toMatchObject({ leads: [], knowledge: [] });
  });
});
