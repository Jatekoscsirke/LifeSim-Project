/**
 * Open story threads (D91): promises, debts, mysteries and grudges that a scene (D85) or
 * a typed deed's moment (D87) leaves open. The AI writes one line in the closing; the
 * engine numbers it, keeps at most `maxOpen` open, fades old ones and accepts an ending
 * only for an open thread of the right kind. Threads are text for the AI and the
 * Journal only: no rule reads them, so they never give gold, items or knowledge.
 */
import {
  THREAD_OUTCOMES,
  type NewThread,
  type Ruleset,
  type StoryClosing,
  type StoryThread,
} from '@hollow/shared';
import type { SaveStore } from '../db/store';

type ThreadRules = Ruleset['threads'];

/** What the closing narration is asked to return about threads, after the memory. */
export const THREAD_RULES = [
  'Also in "closing", the loose ends (all optional; most moments have none):',
  '- thread: at most one NEW loose end this moment clearly left open that the character carries forward, or null. kind is promise (they swore or agreed to do something), debt (they owe someone), mystery (something seen but not explained) or grudge (someone holds a wrong against them, or they against someone). text is one line under 25 words, third person, past tense, using the character\'s name. person is the one person it is owed to or about ({name, role}) or null. Never one already in "Open threads".',
  '- ended: threads from "Open threads" that this moment truly settled, by id, with outcome: a promise kept or broken, a debt paid or broken, a mystery solved, a grudge settled. Only what the story showed happening here.',
  '- touched: ids of open threads that came up here but stay open.',
].join('\n');

/** The first year a thread counts as faded, or null when it never fades. */
export function fadeYear(t: StoryThread, rules: ThreadRules): number | null {
  return t.importance >= rules.keepFrom ? null : t.touched + rules.fadeYears;
}

/** Years before an open thread fades (at least 1), or null when it never fades. */
export function yearsLeft(t: StoryThread, year: number, rules: ThreadRules): number | null {
  const at = fadeYear(t, rules);
  return at === null ? null : Math.max(1, at - year);
}

/** A thread as it stands in a year: an open one past its fade year has faded. */
export function threadAt(t: StoryThread, year: number, rules: ThreadRules): StoryThread {
  if (t.status !== 'open') return t;
  const at = fadeYear(t, rules);
  return at !== null && year >= at ? { ...t, status: 'faded', closedYear: at } : t;
}

/** The threads still open in a year, oldest first. */
export function openThreads(all: StoryThread[], year: number, rules: ThreadRules): StoryThread[] {
  return all.map((t) => threadAt(t, year, rules)).filter((t) => t.status === 'open');
}

/** The "Open threads" block for scene and deed prompts; empty when none are open. */
export function threadsBlock(open: StoryThread[]): string {
  if (!open.length) return '';
  const lines = open.map((t) => {
    const who = t.person ? ` (${t.person.name}, ${t.person.role})` : '';
    return `- [${t.id}] ${t.kind}, year ${t.year}: ${t.text}${who}`.slice(0, 300);
  });
  return `Open threads (loose ends from the character's past; let one come up only when it truly fits this moment, never force it; keep the same names):\n${lines.join('\n')}`;
}

/** Where a closing's thread notes come from. */
export interface ThreadMoment {
  /** The action the moment's memory is keyed by: it opens at most one thread. */
  openedBy: string;
  /** The action whose closing this is (a deed follow-up's own id). */
  closedBy: string;
  from: 'scene' | 'deed';
  optionId: string;
  year: number;
  age: number;
  /** The engine's score of the moment (D66). */
  importance: number;
}

/**
 * Applies a closing's thread notes (D91). Endings and touches count only for threads
 * open now, endings only with an outcome their kind allows, and never for a thread the
 * same moment opened. The moment's new thread is added once (a deed follow-up rewrites
 * it while it is open). Over `maxOpen`, the oldest threads that can fade are pushed out
 * first. Safe to run twice with the same closing.
 */
export function applyThreads(
  store: SaveStore,
  saveId: string,
  closing: Pick<StoryClosing, 'thread' | 'ended' | 'touched'>,
  at: ThreadMoment,
  rules: ThreadRules,
): void {
  const all = store.threads(saveId);
  // Threads past their fade year are written down as faded, so the cap sees the truth.
  for (const t of all) {
    const now = threadAt(t, at.year, rules);
    if (now !== t) store.putThread(saveId, now);
  }
  const open = new Map(openThreads(all, at.year, rules).map((t) => [t.id, t]));
  const done = new Set<string>();
  for (const e of closing.ended ?? []) {
    const t = open.get(e.id);
    if (!t || done.has(t.id) || t.openedBy === at.openedBy) continue;
    if (!THREAD_OUTCOMES[t.kind].includes(e.outcome)) continue;
    store.putThread(saveId, {
      ...t,
      status: e.outcome,
      closedYear: at.year,
      closedBy: at.closedBy,
    });
    done.add(t.id);
    open.delete(t.id);
  }
  for (const id of closing.touched ?? []) {
    const t = open.get(id);
    if (!t || t.openedBy === at.openedBy || t.touched === at.year) continue;
    const next = { ...t, touched: at.year };
    store.putThread(saveId, next);
    open.set(id, next);
  }
  const n = closing.thread;
  if (!n) return;
  const mine = all.find((t) => t.openedBy === at.openedBy);
  if (mine) {
    // A deed follow-up rewrites its moment: the thread follows while it is still open.
    const cur = open.get(mine.id);
    if (cur && (cur.kind !== n.kind || cur.text !== n.text || cur.person?.name !== n.person?.name))
      store.putThread(saveId, { ...cur, kind: n.kind, text: n.text, person: n.person });
    return;
  }
  const added = store.addThread(saveId, {
    kind: n.kind,
    text: n.text,
    person: n.person,
    status: 'open',
    openedBy: at.openedBy,
    from: at.from,
    optionId: at.optionId,
    year: at.year,
    age: at.age,
    importance: at.importance,
    touched: at.year,
    closedYear: null,
    closedBy: null,
    known: 'player',
  });
  if (!added) return;
  const live = [...open.values()];
  const over = live.length + 1 - rules.maxOpen;
  if (over <= 0) return;
  // The oldest that can fade go first; only when none can does a lasting one go.
  const order = [...live].sort(
    (a, b) =>
      Number(a.importance >= rules.keepFrom) - Number(b.importance >= rules.keepFrom) ||
      a.touched - b.touched ||
      Number(a.id.slice(1)) - Number(b.id.slice(1)),
  );
  for (const t of order.slice(0, over))
    store.putThread(saveId, { ...t, status: 'faded', closedYear: at.year, closedBy: null });
}

/**
 * Offline mocks (D91): thread notes from keywords in the player's words, so the Journal
 * fills in without an AI. Borrowing or promising opens a promise, owing a debt; giving
 * back or repaying ends the first matching open thread listed in the prompt. The AI
 * does this properly online.
 */
export function mockThreadNotes(
  words: string,
  prompt: string,
): Pick<StoryClosing, 'thread' | 'ended' | 'touched'> {
  const t = words.toLowerCase();
  const name = /Character: ([^,]+),/.exec(prompt)?.[1] ?? 'The character';
  const listed = [
    ...prompt.matchAll(/^- \[(t\d+)\] (promise|debt|mystery|grudge), year \d+: (.*)$/gm),
  ];
  // The first capitalised name after the opening word ("I give Hella her knives back").
  const who =
    words
      .trim()
      .split(/\s+/)
      .slice(1)
      .map((w) => w.replace(/[^A-Za-z]/g, ''))
      .find((w) => /^[A-Z][a-z]+$/.test(w)) ?? null;
  const ended: StoryClosing['ended'] = [];
  if (
    /\b(return\w*|repa(y|id)|kept my (promise|word))\b|\b(give|gave|bring|brought|pay|paid)\b[^.]*\bback\b/.test(
      t,
    )
  ) {
    const hit =
      listed.find((m) => (m[2] === 'promise' || m[2] === 'debt') && who && m[3]!.includes(who)) ??
      listed.find((m) => m[2] === 'promise' || m[2] === 'debt');
    if (hit) ended.push({ id: hit[1]!, outcome: hit[2] === 'debt' ? 'paid' : 'kept' });
  }
  const kind: NewThread['kind'] | null = ended.length
    ? null
    : /\b(borrow|promise|swear|swore|vow)/.test(t)
      ? 'promise'
      : /\b(owe|in debt|loan)/.test(t)
        ? 'debt'
        : /\b(strange|mystery|secret|unexplained)/.test(t)
          ? 'mystery'
          : /\b(insult|humiliate|cheat|steal from)/.test(t)
            ? 'grudge'
            : null;
  const line = words.replace(/\s+/g, ' ').trim().slice(0, 100);
  return {
    thread: kind
      ? {
          kind,
          text: `[Mock] ${name}: ${line}`.slice(0, 160),
          person: who ? { name: who, role: 'someone from the story' } : null,
        }
      : null,
    ended,
    touched: [],
  };
}
