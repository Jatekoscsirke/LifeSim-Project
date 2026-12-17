/**
 * Seed traits at birth (D73): "Describe it". The player writes what they want
 * from this life; the AI picks seeds from Dave's fixed list and speaks an omen.
 * The AI finds the legend that fits the player best (Dave, 2026-12-17) and the
 * engine gives that legend's seeds; the omen hints at it without naming it or
 * its god (legend names and gods never reach the AI).
 */
import { z } from 'zod';
import { checkSeeds } from '@hollow/engine';
import type { SeedFile, YearContent } from '@hollow/shared';
import type { MockProvider } from '../ai/mock';

export const SEED_PICK_SCHEMA_NAME = 'seed_pick';

export const SeedPickSchema = z.object({
  /** The number of the possibility that fits the player best; its seeds are the pick. */
  aim: z.number().int(),
  omen: z.string().min(1).max(300),
});
export type SeedPick = z.infer<typeof SeedPickSchema>;

/** What the player sees after describing their life. */
export interface SeedOmen {
  seeds: string[];
  omen: string;
  source: 'ai' | 'plain';
  /** Debug only: the legend the omen aimed at, and every legend these seeds can reach. */
  aim: string | null;
  reachable: string[];
}

/** Legends both seeds lead to; the hint numbers count from 1 in lore order. */
export function reachableLegends(ids: string[], file: SeedFile): string[] {
  return file.legends.filter((l) => l.seeds.every((s) => ids.includes(s))).map((l) => l.id);
}

/** The legend behind the AI's aim number, or null when it isn't one these seeds reach. */
export function aimedLegend(aim: number, ids: string[], file: SeedFile): string | null {
  const l = file.legends[aim - 1];
  return l && l.seeds.every((s) => ids.includes(s)) ? l.id : null;
}

export const SEED_QUESTION_SCHEMA_NAME = 'seed_question';

export const SeedQuestionSchema = z.object({ question: z.string().min(1).max(240) });

/** One question from the seer and the player's answer ("Answer questions", D73). */
export interface SeedAnswer {
  question: string;
  answer: string;
}

export interface SeedQuestion {
  question: string;
  /** Counts from 1. */
  n: number;
  total: number;
  source: 'ai' | 'plain';
}

/** The seer's next question, tailored to the answers so far: broad first, specific at the end. */
export function buildSeedQuestionPrompt(file: SeedFile, answers: SeedAnswer[]): string {
  const n = answers.length + 1;
  const total = file.tuning.questions;
  return [
    'Job: before a soul is born, a seer questions it to learn its nature. Write the next question.',
    `This is question ${n} of ${total}.`,
    'Shape: the first questions are broad (what they want from this life, what they value, what they fear). The middle ones follow up on what their answers revealed. The last ones are specific and sharp: concrete dilemmas or either-or choices that test what the answers left open, so the seer can tell apart the natures below that still fit.',
    'Tailor it to this player: build on their own words, never repeat a question, and never ask what an answer already settled.',
    `The natures the seer chooses from (never name them, never mention traits, powers, legends or gods): ${file.seeds.map((s) => `${s.name}: ${s.about}`).join('; ')}.`,
    'Write one question, at most 2 short sentences, in plain words, spoken to the player as "you". Dark fantasy tone, no game terms.',
    answers.length
      ? `The questions and answers so far:\n${answersText(answers)}`
      : 'No questions asked yet.',
  ].join('\n');
}

/** The questions and answers as one text for the seer. */
export function answersText(answers: SeedAnswer[]): string {
  return answers
    .map((a, i) => `${i + 1}. Q: ${a.question.slice(0, 240)}\nA: ${a.answer.slice(0, 400)}`)
    .join('\n');
}

/** The questions used without the AI (broad to specific). */
const PLAIN_QUESTIONS = [
  'What do you want this life to be about?',
  'What would you never give up, whatever it cost you?',
  'When trouble finds you, do you face it, slip around it, or outthink it?',
  'Who would you bleed for, and what would you do to keep them?',
  'If one thing could set you apart from everyone else, what would it be?',
];

export function plainSeedQuestion(n: number): string {
  return PLAIN_QUESTIONS[(n - 1) % PLAIN_QUESTIONS.length]!;
}

export function buildSeedPrompt(file: SeedFile, wish: string, maxLength = 600): string {
  return [
    'Job: a newborn is given its nature. Read what the player wants from this life and how they want to play it, and find the one possibility below that fits them best: the power their life is most likely to grow toward.',
    'Set aim to its number. The newborn is then given the seeds that lead there.',
    `The seeds, for context: ${file.seeds.map((s) => `${s.id} = ${s.name}: ${s.about}`).join('; ')}.`,
    `Possibilities (number, the seeds that lead there, the hint): ${file.legends.map((l, i) => `#${i + 1} ${l.seeds.join('+')}: ${l.hint}`).join(' | ')}`,
    'Then write the omen: 1-2 sentences, like a seer bent over the cradle. Dark and mystical. Hint at the power of the possibility you chose. Never name a power, a legend or a god, never mention gods at all, and promise nothing.',
    `What the player wrote: """${wish.slice(0, maxLength)}"""`,
  ].join('\n');
}

/** The engine's check of the AI's pick: the chosen legend's seeds, or null when it can't be used. */
export function fitSeedPick(pick: SeedPick, content: YearContent): string[] | null {
  const legend = content.seeds.legends[pick.aim - 1];
  if (!legend) return null;
  return checkSeeds(legend.seeds, content).length ? null : [...legend.seeds];
}

const WORDS: [RegExp, string][] = [
  [/\b(rich|power|ambition|rule|more|everything)\b/, 'hungry'],
  [/\b(learn|know|secret|study|discover|magic)\b/, 'curious'],
  [/\b(mine|protect|keep|treasure|own)\b/, 'possessive'],
  [/\b(best|win|rival|beat|strongest|fight)\b/, 'competitive'],
  [/\b(create|build|invent|craft|art|new)\b/, 'imaginative'],
  [/\b(family|friend|love|together|loyal)\b/, 'attached'],
  [/\b(never give up|endure|stubborn|will|refuse)\b/, 'stubborn'],
  [/\b(heal|help|people|care|kind)\b/, 'sensitive'],
  [/\b(watch|spy|hunt|careful|notice)\b/, 'watchful'],
  [/\b(travel|roam|wander|explore|free|adventure)\b/, 'restless'],
];

/** Offline pick by keywords, and the plain omen used without the AI. */
export function guessSeeds(wish: string, file: SeedFile): string[] {
  const t = wish.toLowerCase();
  const ids = file.seeds.map((s) => s.id);
  const out: string[] = [];
  for (const [re, id] of WORDS)
    if (re.test(t) && ids.includes(id) && !out.includes(id)) out.push(id);
  for (const id of ids) if (out.length < file.tuning.pick && !out.includes(id)) out.push(id);
  return out.slice(0, file.tuning.pick);
}

/** The omen without the AI: the first legend hint the seeds reach, as a plain line. */
export function plainOmen(ids: string[], file: SeedFile): string {
  const legend =
    file.legends.find((l) => l.seeds.every((s) => ids.includes(s))) ??
    file.legends.find((l) => l.seeds.some((s) => ids.includes(s)));
  return legend
    ? `The seer falls quiet, then whispers: one day, perhaps, ${legend.hint}.`
    : 'The seer falls quiet, and says nothing more.';
}

export function registerMockSeeds(mock: MockProvider, file: () => SeedFile): void {
  mock.register(SEED_PICK_SCHEMA_NAME, (_rng, req) => {
    const wish = /What the player wrote: """([\s\S]*?)"""/.exec(req.prompt)?.[1] ?? '';
    const seeds = guessSeeds(wish, file());
    // The legend both guessed seeds lead to, else one the first guess leads to.
    const legends = file().legends;
    const both = legends.findIndex((l) => l.seeds.every((s) => seeds.includes(s)));
    const aim = (both >= 0 ? both : legends.findIndex((l) => l.seeds.includes(seeds[0]!))) + 1;
    return { aim: aim || 1, omen: `[Mock omen] ${plainOmen(seeds, file())}`.slice(0, 300) };
  });
  mock.register(SEED_QUESTION_SCHEMA_NAME, (_rng, req) => {
    const n = Number(/This is question (\d+) of/.exec(req.prompt)?.[1] ?? 1);
    return { question: `[Mock] ${plainSeedQuestion(n)}` };
  });
}
