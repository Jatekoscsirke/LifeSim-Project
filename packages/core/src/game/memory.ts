/**
 * The scene closer (D85): what the game remembers of each finished scene, and the
 * small "Remembered" block later scene prompts get. The call that narrates a scene's
 * end also returns its closing (summary, facts, people); a cheap fallback call writes
 * it when that is missing, and the engine's own line is used when both fail.
 * Memories are text for the AI only: no rule reads them, so they never change the game.
 */
import type { Ruleset, SceneMemory, StoryClosing } from '@hollow/shared';
import { THREAD_RULES } from './threads';
import type { MockProvider } from '../ai/mock';

export const SCENE_END_SCHEMA_NAME = 'scene_end';
export const SCENE_CLOSING_SCHEMA_NAME = 'scene_closing';

/** What the closing narration is asked to return besides the story. */
export const CLOSING_RULES = [
  'Also return "closing", what later years should remember of this scene, all in third person, past tense, using the character\'s name:',
  '- summary: 1-2 sentences on what happened and how it ended, following the outcome facts.',
  '- facts: 0-3 short lines (under 20 words each) worth remembering years later: who was met, what was promised, found, learned, won, lost or left unfinished. Only what this scene showed. Never numbers, health or gold.',
  '- Anything found or learned (a lead, a clue, a place, a piece of lore) only when the outcome facts say so (D100): never from the story text alone.',
  '- people: 0-3 people who appeared by name, each with a role of a few words (like "the miller\'s son, a rival").',
].join('\n');

/**
 * What a typed own deed's narration returns besides its story (D87): the memory of the
 * whole moment so far, so each follow-up rewrites it instead of adding another.
 */
export const DEED_CLOSING_RULES = [
  'Also return "closing", what later years should remember of this whole moment (from the first line of the story so far to what you just told), all in third person, past tense, using the character\'s name:',
  '- summary: 1-2 sentences on what the character did and how it went, following the outcome facts.',
  '- facts: 0-3 short lines (under 20 words each) worth remembering years later: who was met, what was promised, found, learned, won, lost or left unfinished. Only what this moment showed. Never numbers, health or gold.',
  '- people: 0-3 people who appeared by name, each with a role of a few words (like "the smith who lent her knives").',
].join('\n');

/** The fallback call (job scene_closer_fallback): the closing alone, from the scene's text. */
export function buildClosingPrompt(
  name: string,
  optionName: string,
  facts: string,
  story: string[],
  threads = '',
): string {
  return [
    `Job: read a finished scene from the life of ${name} and write what later years should remember of it.`,
    CLOSING_RULES.split('\n').slice(1).join('\n'),
    // Loose ends (D91): the same notes the closing narration gives.
    THREAD_RULES.split('\n').slice(1).join('\n'),
    threads,
    `Scene: ${optionName}.`,
    facts ? `Outcome facts: ${facts}` : '',
    story.length ? `The scene as told:\n${story.map((x) => x.slice(0, 1500)).join('\n---\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** The engine's own memory when the AI gives none: its plain line, no facts or people. */
export function plainClosing(facts: string, optionName: string): StoryClosing {
  const text = (facts || `This year: ${optionName}.`).replace(/\s+/g, ' ').trim();
  return {
    summary: text.slice(0, 300),
    facts: [],
    people: [],
    thread: null,
    ended: [],
    touched: [],
  };
}

/**
 * The memories later scene prompts get (D85): every one from this year and the
 * last `recentYears` years, plus older ones scoring at least `keepFrom`, at most `keepMax` of those,
 * newest first. Returned oldest first, as the story ran.
 */
export function rememberedMemories(
  memories: SceneMemory[],
  year: number,
  rules: Ruleset['memory'],
): SceneMemory[] {
  const from = year - rules.recentYears;
  const recent = memories.filter((m) => m.year >= from);
  const old = memories
    .filter((m) => m.year < from && m.importance >= rules.keepFrom)
    .sort((a, b) => b.year - a.year || b.importance - a.importance)
    .slice(0, rules.keepMax);
  const keep = new Set([...recent, ...old]);
  return memories.filter((m) => keep.has(m));
}

/** One line per memory, short enough that the whole block stays near 300 tokens. */
export function rememberedBlock(memories: SceneMemory[]): string {
  if (!memories.length) return '';
  const lines = memories.map((m) => {
    const facts = m.facts.length ? ` ${m.facts.join(' ')}` : '';
    const people = m.people.length
      ? ` People: ${m.people.map((p) => `${p.name} (${p.role})`).join(', ')}.`
      : '';
    return `- Year ${m.year}, age ${m.age}: ${m.summary}${facts}${people}`.slice(0, 400);
  });
  return `Remembered from earlier (the character's own past; bring it up only when it fits, keep the same names, never contradict it):\n${lines.join('\n')}`;
}

/** Offline mocks: a plain closing from the outcome facts, so the game remembers something. */
export function registerMockMemory(mock: MockProvider): void {
  mock.register(SCENE_END_SCHEMA_NAME, (_rng, req) => {
    const facts = /Outcome facts: (.*)/.exec(req.prompt)?.[1] ?? '';
    return {
      narration: `[Mock narration] It is done. ${facts}`.slice(0, 3000),
      suggestions: [],
      closing: {
        summary: `[Mock memory] ${facts || 'The scene ended.'}`.slice(0, 300),
        facts: [],
        people: [],
      },
    };
  });
  mock.register(SCENE_CLOSING_SCHEMA_NAME, (_rng, req) => {
    const facts = /Outcome facts: (.*)/.exec(req.prompt)?.[1] ?? '';
    return {
      summary: `[Mock memory] ${facts || 'The scene ended.'}`.slice(0, 300),
      facts: [],
      people: [],
    };
  });
}
