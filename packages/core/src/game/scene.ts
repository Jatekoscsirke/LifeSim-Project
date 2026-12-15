/**
 * Year scenes, the AI side (D34): reading intent from the player's words and
 * narrating each beat. The engine decides every number; these prompts only
 * ask for structured intent and for prose that follows the engine's facts.
 */
import { z } from 'zod';
import {
  OUTCOME_STEPS,
  type GameState,
  type Realm,
  type Ruleset,
  type SceneIntent,
  type SceneState,
  type SceneTemplate,
} from '@hollow/shared';
import type { MockProvider } from '../ai/mock';

export const SCENE_INTENT_SCHEMA_NAME = 'scene_intent';
export const SCENE_BEAT_SCHEMA_NAME = 'scene_beat';

export const SceneNarrationSchema = z.object({
  narration: z.string().min(1).max(3000),
  /** 2-3 short replies the player could give next (empty when the scene is over). */
  suggestions: z.array(z.string().min(1).max(80)).max(3),
});
export type SceneNarration = z.infer<typeof SceneNarrationSchema>;

/** Keyword reading of a reply: the offline fallback and the mock's answer. Deterministic. */
export function guessIntent(text: string, allowed: string[], fallback: string): SceneIntent {
  const t = text.toLowerCase();
  const words: [RegExp, string][] = [
    [/\b(strike|hit|punch|smash|wrestle|lift|shove|grapple|overpower)/, 'strength'],
    [/\b(dodge|duck|leap|roll|run|sprint|climb|quick|fast|weave)/, 'agility'],
    [/\b(steal|pick|sleight|aim|shoot|throw|craft|fix|knot|lock)/, 'dexterity'],
    [/\b(endure|hold on|keep going|push through|last|outlast|stamina|carry)/, 'endurance'],
    [/\b(watch|look|listen|search|track|spot|scan|notice|observe)/, 'perception'],
    [/\b(think|study|plan|read|reason|figure|learn|calculate|recall)/, 'intellect'],
    [/\b(talk|charm|persuade|convince|bargain|joke|smile|flatter|lead|rally)/, 'charisma'],
    [/\b(pray|focus|resist|refuse|steel|calm|meditate|stand firm)/, 'willpower'],
    [/\b(sense|feel|trust my gut|instinct|read (him|her|them)|guess|wonder)/, 'intuition'],
  ];
  let attribute = fallback;
  for (const [re, key] of words)
    if (re.test(t) && allowed.includes(key)) {
      attribute = key;
      break;
    }
  if (attribute === fallback)
    for (const [re, key] of words)
      if (re.test(t)) {
        attribute = key;
        break;
      }
  const boldness: SceneIntent['boldness'] =
    /\b(charge|all in|hard|reckless|bold|everything|biggest|go for)/.test(t)
      ? 'bold'
      : /\b(careful|carefully|cautious|safe|slow|guard|wait|patient)/.test(t)
        ? 'cautious'
        : 'steady';
  const possible =
    !/\b(fly|teleport|kill everyone|become (a )?god|summon a dragon|blow up|moon|planet)/.test(t) &&
    !/\b(i?phone|camera|selfie|gun|pistol|rifle|rocket|launcher|grenade|car|laptop|internet|computer|drone)s?\b/.test(
      t,
    );
  return {
    attribute,
    boldness,
    possible,
    shift: 0,
    note: possible ? '' : 'That is not possible here.',
  };
}

function place(state: GameState, realms: Realm[]): string {
  const c = state.character;
  const p = c.locationId ? state.places[c.locationId] : undefined;
  const realm = realms.find((r) => r.id === (p?.regionId ?? c.realmId));
  return p ? `${p.name} (${p.kind})${realm ? `, ${realm.name}, patron god ${realm.god}` : ''}` : '';
}

export function buildIntentPrompt(
  state: GameState,
  scene: SceneState,
  optionName: string,
  rules: Ruleset,
  text: string,
): string {
  const beat = scene.plan[scene.results.length]!;
  const c = state.character;
  return [
    "Job: read what the player's character tries to do in this moment of a roleplayed scene.",
    'Return the attribute it relies on, how bold it is, whether it is possible here at all, and a shift.',
    `Pick the attribute from this beat's list when it fits: ${beat.attributes.join(', ')}. Otherwise one of: ${rules.stats.map((s) => s.key).join(', ')}.`,
    'boldness: cautious (plays it safe), steady, or bold (big risk, big swing).',
    'possible: false when the reply is impossible in this world or moment: anything that does not exist in a dark fantasy world (phones, cameras, guns, rocket launchers, cars, the internet), flying, leaving the world, destroying a whole city or world, killing a whole crowd, or powers and items the character lacks. Tired, rude or silly but doable replies are possible.',
    'shift: +1 for a clever, fitting, well-roleplayed reply that uses the situation; -1 for a careless or self-defeating one; otherwise 0. Never shift because of how strong the character is.',
    'note: one short line explaining the judgement.',
    `Character: ${c.name}, age ${c.age}.`,
    `Scene: ${optionName}. Beat ${scene.results.length + 1} of ${scene.plan.length}: ${beat.label}${beat.foe ? `, against ${beat.foe}` : ''}.`,
    `Player's reply: """${text.slice(0, 600)}"""`,
  ].join('\n');
}

export function buildBeatPrompt(
  state: GameState,
  scene: SceneState,
  optionName: string,
  template: SceneTemplate,
  realms: Realm[],
  facts: string,
  done: boolean,
  earlier: string[] = [],
  impossible: string | null = null,
): string {
  const c = state.character;
  const history = scene.results
    .map(
      (r, i) =>
        `Beat ${i + 1} (${scene.plan[i]!.label}${scene.plan[i]!.foe ? `, ${scene.plan[i]!.foe}` : ''}): the player said "${r.reply.slice(0, 200)}" -> ${OUTCOME_STEPS[r.step]}.`,
    )
    .join('\n');
  const nextBeat = done ? null : scene.plan[scene.results.length];
  return [
    'Job: narrate one moment of a roleplayed scene in a dark fantasy life, like a page of an interactive book: 2-4 paragraphs, about 150-300 words, separated by blank lines.',
    done
      ? 'The scene is over: narrate how it ended, following the outcome facts exactly. Return no suggestions.'
      : `First play out the result of the player's last reply, reacting to their exact words, with what the people there say and do. Then set up the next beat in the place and end on the scene itself, never with a question like "What do you do?". Return 2-3 short suggested replies (under 12 words each, different approaches).`,
    'Use only the outcome facts for results. Do not invent gains, gold amounts, wounds or deaths. You may describe the people and place.',
    'Give the people in the scene a first name and a voice the first time they appear (a short line of dialogue), and keep the same names afterwards.',
    'Continue the story so far without repeating it: never reuse its sentences, and do not open with the place or realm name.',
    "The player already sees the year, age, health, gold, attributes, place and last year's results on screen. Never restate them; write only what is new: what happens now and how it feels.",
    'Do not list the numbers in the outcome facts either (the game shows them under your text); describe them in story terms.',
    `Character: ${c.name}, age ${c.age}, health ${c.health}.`,
    `Place: ${place(state, realms)}.`,
    `Scene: ${optionName} (${template.name}).`,
    history ? `So far:\n${history}` : 'The scene is just starting.',
    nextBeat
      ? `Next beat ${scene.results.length + 1} of ${scene.plan.length}: ${nextBeat.label}${nextBeat.foe ? `, against ${nextBeat.foe}` : ''}.`
      : '',
    earlier.length
      ? `Story so far (continue from here, do not repeat it):\n${earlier.map((x) => x.slice(0, 1500)).join('\n---\n')}`
      : '',
    impossible
      ? `The player tried something impossible here: "${impossible.slice(0, 200)}". No roll was made and nothing changes. In-world, show briefly why it cannot happen (such a thing does not exist here or is beyond them), then return to the same moment and stop on that same moment.`
      : '',
    facts ? `Outcome facts: ${facts}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Offline mocks: intent from keywords, narration from the facts. */
export function registerMockScene(mock: MockProvider): void {
  mock.register(SCENE_INTENT_SCHEMA_NAME, (_rng, req) => {
    const text = /Player's reply: """([\s\S]*?)"""/.exec(req.prompt)?.[1] ?? '';
    const allowed = /when it fits: ([^.]*)\./.exec(req.prompt)?.[1]?.split(', ') ?? [];
    return guessIntent(text, allowed, allowed[0] ?? 'willpower');
  });
  mock.register(SCENE_BEAT_SCHEMA_NAME, (_rng, req) => {
    const next = /Next beat \d+ of \d+: (.*)\./.exec(req.prompt)?.[1];
    const facts = /Outcome facts: (.*)/.exec(req.prompt)?.[1] ?? '';
    const over = req.prompt.includes('The scene is over');
    const narration = over
      ? `[Mock narration] It is done. ${facts}`
      : `[Mock narration] ${facts ? `${facts} ` : ''}Now: ${next ?? 'the moment arrives'}.`;
    return {
      narration: narration.slice(0, 3000),
      suggestions: over ? [] : ['Go in hard', 'Wait and watch', 'Try something clever'],
    };
  });
}
