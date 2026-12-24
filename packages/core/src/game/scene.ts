/**
 * Year scenes, the AI side (D34): reading intent from the player's words and
 * narrating each beat. The engine decides every number; these prompts only
 * ask for structured intent and for prose that follows the engine's facts.
 */
import { z } from 'zod';
import {
  OUTCOME_STEPS,
  StoryClosingSchema,
  STORY_AIMS,
  type RewardFile,
  type GameState,
  type Realm,
  type SceneIntent,
  type StoryAim,
  type SceneState,
  type SceneTemplate,
} from '@hollow/shared';
import {
  HINT_GRUDGING,
  HINT_MISSED,
  seedOfKey,
  seedsOf,
  traitCandidates,
  type RollModifier,
} from '@hollow/engine';
import type { MockProvider } from '../ai/mock';
import type { LoreBible } from '../lore/importer';
import { answerCap, capWords, NO_WORD_CAPS, wordCapLine, type WordCaps } from './length';
import { CLOSING_RULES, registerMockMemory } from './memory';
import { THREAD_RULES } from './threads';
import { PLAYER_VOICE_RULE, WORLD_FACTS_RULE } from './voice';

export const SCENE_INTENT_SCHEMA_NAME = 'scene_intent';
export const SCENE_BEAT_SCHEMA_NAME = 'scene_beat';

export const SceneNarrationSchema = z.object({
  narration: z.string().min(1).max(3000),
  /** 2-3 short replies the player could give next (empty when the scene is over). */
  suggestions: z.array(z.string().min(1).max(80)).max(3),
});
export type SceneNarration = z.infer<typeof SceneNarrationSchema>;

/**
 * The end of a scene (scene closer, D85): the narration plus what later years should
 * remember. A missing or broken closing becomes null instead of failing the narration;
 * the fallback call writes it then.
 */
export const SceneEndSchema = SceneNarrationSchema.extend({
  closing: StoryClosingSchema.nullable().catch(null),
});
export type SceneEnd = z.infer<typeof SceneEndSchema>;

/** Keyword reading of a reply: the offline fallback and the mock's answer. Deterministic. */
/** Offline reading of what a reply aims at (D46). The AI does this properly online. */
function guessAims(t: string): StoryAim[] {
  const out: StoryAim[] = [];
  if (/\b(befriend|make friends?|talk to|get to know|help (him|her|them))\b/.test(t))
    out.push('befriend');
  if (/\b(search|look for|loot|dig|rummage|find)\b/.test(t)) out.push('find');
  if (/\b(explore|wander|scout|map|follow the path|go further)\b/.test(t)) out.push('discover');
  if (/\b(ask|listen|study|read|learn|eavesdrop|question)\b/.test(t)) out.push('learn');
  if (/\b(show off|impress|perform|win them over|make a name)\b/.test(t)) out.push('impress');
  return out.slice(0, 2);
}

/** Offline reading of what kind of moment a reply is (D73). The AI does this properly online. */
function guessSituations(t: string): string[] {
  const out: string[] = [];
  const rules: [RegExp, string][] = [
    [/\b(search|hidden|secret|uncover|figure out)\b/, 'hidden_thing'],
    [/\b(learn|study|practise|practice)\b/, 'learning'],
    [/\b(lie|lying|liar|threat|ambush|trap|weak spot)\b/, 'threat_or_lie'],
    [/\b(comfort|console|read (him|her|them))\b/, 'reading_people'],
    [/\b(trick|invent|unusual|improvise)\b/, 'unusual_solution'],
    [/\b(explore|first time|new place)\b/, 'new_ground'],
    [/\b(try again|again)\b/, 'retry_after_cost'],
  ];
  for (const [re, id] of rules) if (re.test(t)) out.push(id);
  return out.slice(0, 4);
}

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
    traits: [],
    aims: guessAims(t),
    situations: possible ? guessSituations(t) : [],
    // Offline: a question is taken as following up whatever came up.
    pursuesHint:
      possible && /\b(ask|asks|why|who|where|tell me|what happened|look into|follow)\b/.test(t),
    certain:
      possible &&
      /\b(let go|i (fall|drop|jump down|give up|sit down|lie down|surrender|yield|walk away)|on purpose)\b/.test(
        t,
      ),
  };
}

export function placeLine(state: GameState, realms: Realm[]): string {
  const c = state.character;
  const p = c.locationId ? state.places[c.locationId] : undefined;
  const realm = realms.find((r) => r.id === (p?.regionId ?? c.realmId));
  return p ? `${p.name} (${p.kind})${realm ? `, ${realm.name}, patron god ${realm.god}` : ''}` : '';
}

/** What a trait key means, in words, for the AI and the odds card. */
export function traitLabel(key: string, lore: LoreBible): string {
  const [kind, id] = key.split(':') as [string, string | undefined];
  const yc = lore.yearContent.file;
  switch (kind) {
    case 'background': {
      const b = lore.backgrounds.backgrounds.find((x) => x.id === id);
      return b ? `${b.name} (background)` : 'Background';
    }
    case 'bloodline': {
      const b = lore.bloodlines.bloodlines.find((x) => x.id === id);
      return b ? `${b.name} (bloodline)` : 'Bloodline';
    }
    case 'membership':
      return yc.memberships.find((x) => x.id === id)?.name ?? 'Membership';
    case 'standing':
      return `${yc.socialRanks.find((x) => x.id === id)?.name ?? id} (standing)`;
    default:
      return key;
  }
}

/** The odds card's line for one modifier. */
export function modifierLabel(m: RollModifier, state: GameState, lore: LoreBible): string {
  const [kind, id] = m.key.split(':') as [string, string | undefined];
  const c = state.character;
  switch (kind) {
    case 'attribute': {
      const name = lore.rules.stats.find((s) => s.key === id)?.name ?? id ?? '';
      return `${name} ${(c.stats[id ?? ''] ?? 0).toLocaleString('en-US')}`;
    }
    case 'path': {
      const name = lore.yearContent.file.paths.find((x) => x.id === id)?.name ?? id ?? '';
      return `${name} rank ${c.paths[id ?? '']?.rank ?? 0}`;
    }
    case 'judgement':
      return "Narrator's judgement of the plan";
    case 'wounds':
      return c.wounds === 1 ? 'Old wound' : `Old wounds (${c.wounds})`;
    case 'low_health':
      return 'Health below half';
    case 'momentum':
      return m.value >= 0 ? 'Momentum from the last moment' : 'Shaken by the last moment';
    case 'item':
      return c.items.find((i) => i.id === id)?.name ?? 'Gear';
    case 'seed': {
      const k = seedOfKey(m.key);
      const name = lore.yearContent.seeds.seeds.find((s) => s.id === k?.id)?.name ?? id ?? '';
      return k?.down ? `${name} (seed downside)` : `${name} (seed)`;
    }
    default:
      return traitLabel(m.key, lore);
  }
}

/** The scene's hint topic while the character hasn't learned it yet, or null. */
export function hintText(state: GameState, scene: SceneState, lore: LoreBible): string | null {
  const id = scene.hint;
  if (!id || state.character.knowledge.includes(id)) return null;
  return lore.yearContent.rewards.knowledge.find((k) => k.id === id)?.text ?? null;
}

/** Who would plausibly say the scene's hint (D97), while it is still unlearned. */
export function hintSources(state: GameState, scene: SceneState, lore: LoreBible): string[] {
  if (!hintText(state, scene, lore)) return [];
  return lore.yearContent.rewards.knowledge.find((k) => k.id === scene.hint)?.knownBy ?? [];
}

/** The character sheet the AI reads a reply against (D44). Facts only; numbers stay with the engine. */
export function characterSheet(state: GameState, lore: LoreBible): string[] {
  const c = state.character;
  const yc = lore.yearContent.file;
  const stats = lore.rules.stats.map((s) => `${s.name} ${c.stats[s.key] ?? 0}`).join(', ');
  const paths = Object.entries(c.paths)
    .filter(([, p]) => p.rank > 0)
    .map(([id, p]) => `${yc.paths.find((x) => x.id === id)?.name ?? id} ${p.rank}`)
    .join(', ');
  const bg = lore.backgrounds.backgrounds.find((x) => x.id === c.backgroundId);
  const bl = lore.bloodlines.bloodlines.find((x) => x.id === c.bloodlineId);
  const members = Object.keys(c.memberships)
    .map((id) => yc.memberships.find((x) => x.id === id)?.name ?? id)
    .join(', ');
  return [
    `Character: ${c.name}, age ${c.age}, health ${c.health} of ${c.maxHealth}${c.wounds ? `, ${c.wounds} lasting wound(s)` : ''}.`,
    `Attributes: ${stats}.`,
    paths ? `Path ranks: ${paths}.` : '',
    bg ? `Background: ${bg.name}: ${bg.benefit}` : '',
    bl ? `Bloodline: ${bl.name}: ${bl.benefit}` : '',
    `Standing: ${yc.socialRanks.find((x) => x.id === c.socialRank)?.name ?? c.socialRank}${members ? `; member of ${members}` : ''}.`,
    seedLine(state, lore),
  ].filter(Boolean);
}

/** The character's seed traits in words (D73), for the AI's fact sheets. Empty without seeds. */
export function seedLine(state: GameState, lore: LoreBible): string {
  const seeds = seedsOf(state, lore.yearContent);
  return seeds.length
    ? `Nature (seed traits): ${seeds.map((s) => `${s.name}: ${s.about}`).join(' ')}`
    : '';
}

export function buildIntentPrompt(
  state: GameState,
  scene: SceneState,
  optionName: string,
  lore: LoreBible,
  text: string,
): string {
  const rules = lore.rules;
  const beat = scene.plan[scene.results.length]!;
  const traits = traitCandidates(state, lore.yearContent);
  return [
    "Job: read what the player's character tries to do in this moment of a roleplayed scene, against their whole character.",
    'Return the attribute it relies on, how bold it is, whether it is possible here at all, a judgement of the plan, and which listed traits honestly apply.',
    `Pick the attribute from this beat's list when it fits: ${beat.attributes.join(', ')}. Otherwise one of: ${rules.stats.map((s) => s.key).join(', ')}.`,
    'boldness: cautious (plays it safe), steady, or bold (big risk, big swing).',
    'possible: false when the reply is impossible in this world or moment: anything that does not exist in a dark fantasy world (phones, cameras, guns, rocket launchers, cars, the internet), flying, leaving the world, destroying a whole city or world, killing a whole crowd, or powers and items the character lacks. Tired, rude or silly but doable replies are possible.',
    'shift (the judgement): +1 for a clever, fitting, well-roleplayed plan that uses the situation; -1 for a careless or self-defeating one; otherwise 0. Never shift because of how strong the character is. Judge the plan toward the own aim of the character, even when that aim is to lose or fail on purpose.',
    traits.length
      ? `traits: the keys from this list that this reply genuinely draws on (usually none or one; never all): ${traits.map((t) => `${t.key} = ${traitLabel(t.key, lore)}`).join('; ')}.`
      : 'traits: return an empty list.',
    'certain: true only for a deliberate act fully in the character\'s control that nothing resists (letting go of a branch, jumping down, sitting down, giving up, surrendering). It then happens as written with no roll. Players declare actions, not outcomes: when a reply states an outcome ("I win", "I climb it easily", "I fall and hurt myself"), read it as an attempt at that aim with certain false, unless the act itself is the deliberate, certain kind. Never certain when someone or something resists.',
    `aims: what the reply is reaching for in the story, from this list only, at most two: ${STORY_AIMS.join(', ')} (befriend = wins someone over; find = looks for, picks up or takes something useful; discover = explores or goes somewhere to find a hidden place; learn = asks, reads or listens for knowledge; impress = shows off to be noticed). Set an aim whenever the reply plausibly reaches for it, even indirectly: looking around a room or checking a body is find, following a path or slipping off to look is discover, asking anyone a question is learn. Leave it empty only when the reply reaches for none of these. The game decides what they actually get.`,
    hintText(state, scene, lore)
      ? `pursuesHint: true when this reply asks about, looks into or follows up this topic that came up in the scene, even loosely (asking what someone meant by it, pressing them on it, looking into the thing it points at): "${hintText(state, scene, lore)}". Otherwise false. Do not count a question about something else.`
      : 'pursuesHint: false.',
    `situations: what kind of moment this is, from this list only, at most four (usually none or one). Judge the moment and what the character is doing in it, not the words they chose: ${lore.yearContent.seeds.situations.map((s) => `${s.id} = ${s.means}`).join('; ')}.`,
    'note: one short line explaining the judgement, in plain words for the player.',
    ...characterSheet(state, lore),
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
  extra: {
    sizes?: RewardFile['sizes'];
    knowledge?: string[];
    hint?: string | null;
    /** Who would plausibly say the hint (D97); empty = it comes from the place itself. */
    hintSources?: string[];
    /** What the scene is for: the option or lead step, so every beat works toward it. */
    goal?: string | null;
    /** Rewards still possible here (D56): one suggestion goes after one of them (D58). */
    rewards?: { knowledge: boolean; lead: boolean; item: boolean } | null;
    /** The character's seed traits in words (D73). */
    nature?: string;
    /** Most words per moment, so it fits the dialogue box (D83). Missing = no cap. */
    wordCaps?: WordCaps;
    /** What the character remembers of earlier scenes (D85), already formatted. */
    remembered?: string;
    /** The open story threads (D91), already formatted. */
    threads?: string;
    /**
     * The reply this moment answers (D97): the player's words, its outcome step and
     * whether it asked or examined something. Missing for the opening and a walk-away.
     */
    lastReply?: { words: string; step: number; asks: boolean } | null;
  } = {},
): string {
  const c = state.character;
  // Length follows how much is happening (D46): a triumph or disaster, or a twist, earns more.
  const order = ['instant', 'quiet', 'normal', 'big'] as const;
  const last = scene.results.at(-1);
  let at = order.indexOf(scene.size ?? 'normal');
  if (last && (last.step === 0 || last.step === 4)) at = Math.min(order.length - 1, at + 1);
  // The dialogue-box cap is dynamic (D83): a big scene, a triumph, a disaster or a twist
  // gets the big cap, everything else the normal one.
  const big =
    scene.size === 'big' ||
    (!!last && (last.step === 0 || last.step === 4)) ||
    (!!scene.twist && scene.results.length === 0);
  const caps = extra.wordCaps ?? NO_WORD_CAPS;
  const reply = extra.lastReply ?? null;
  const cap = big ? caps.big : reply?.asks ? answerCap(caps) : caps.normal;
  const [lo, hi] = capWords(extra.sizes?.[order[at]!].words ?? [150, 300], cap);
  const shape = hi <= 80 ? '1 short paragraph' : hi <= 140 ? '1-2 paragraphs' : '2-4 paragraphs';
  const history = scene.results
    .map(
      (r, i) =>
        `Beat ${i + 1} (${scene.plan[i]!.label}${scene.plan[i]!.foe ? `, ${scene.plan[i]!.foe}` : ''}): the player said "${r.reply.slice(0, 200)}" -> ${OUTCOME_STEPS[r.step]}.`,
    )
    .join('\n');
  const nextBeat = done ? null : scene.plan[scene.results.length];
  return [
    `Job: narrate one moment of a roleplayed scene in a dark fantasy life, like a page of an interactive book: ${shape}, about ${lo}-${hi} words, separated by blank lines. Keep small, everyday moments short; save long, vivid writing for exciting moments, high stakes and twists.`,
    wordCapLine(cap),
    scene.twist && scene.results.length === 0
      ? 'This was meant to be an ordinary year, but something unexpected happens: open with a surprise that turns it into a real scene.'
      : '',
    done
      ? 'The scene is over: narrate how it ended and where the scene goal now stands, following the outcome facts exactly. Return no suggestions.'
      : `First play out the result of the player's last reply, reacting to their exact words, with what the people there say and do. Then set up the next beat in the place and end on the scene itself, never with a question like "What do you do?".`,
    reply ? answerRule(reply) : '',
    done
      ? 'Pay off what the scene raised: anything that came up (a danger, a stranger, a strange sign, something learned) is dealt with or clearly left standing in the ending. Never let it vanish.'
      : 'After the answer, move the story forward: an answer, a clue or something learned already counts as progress for this moment. Bring in a new obstacle only when the next beat calls for it, and never answer a success with a sudden disaster. Never circle the same problem or repeat an obstacle already met. Anything raised earlier in the scene (a danger, a stranger, a strange sign) stays in the story: deal with it or carry it, never drop it.',
    /\blearned: /.test(facts)
      ? 'The outcome facts say what the character learned: someone in the scene says it in their own words (or the character reads or works it out). Never leave it unsaid.'
      : '',
    done
      ? ''
      : 'Return 2-3 suggested replies, each under 12 words: a concrete action the character takes right now toward the scene goal, saying what they do and to what or whom (like "Pry at the seal with my knife" or "Ask Mira who last opened it"). Each takes a different route forward. Never a manner or attitude alone (not "Be careful", "Go in hard" or "Try something clever").',
    'Use only the outcome facts for results. Do not invent gains, gold amounts, wounds or deaths. You may describe the people and place.',
    'Players declare actions, not outcomes. A rolled outcome measures how well what they attempted went, and never turns into the opposite of what they declared doing: a disaster while trying to fall on purpose is a fall that goes worse than meant, not a clean climb.',
    "The outcome measures how well the character's own aim went. If they meant to lose, fail or be caught (for example throwing a fight), a good outcome means the ruse worked; a failure or disaster means it backfired, at a cost. A bad outcome is never a hidden success.",
    'Give the people in the scene a first name and a voice the first time they appear (a short line of dialogue), and keep the same names afterwards.',
    PLAYER_VOICE_RULE,
    WORLD_FACTS_RULE,
    'Continue the story so far without repeating it: never reuse its sentences, and do not open with the place or realm name.',
    "The player already sees the year, age, health, gold, attributes, place and last year's results on screen. Never restate them; write only what is new: what happens now and how it feels.",
    'Do not list the numbers in the outcome facts either (the game shows them under your text); describe them in story terms.',
    `Character: ${c.name}, age ${c.age}, health ${c.health}.`,
    extra.nature ? `${extra.nature} Let it colour how they act and feel, never name it.` : '',
    `Place: ${placeLine(state, realms)}.`,
    `Scene: ${optionName} (${template.name}).`,
    extra.goal
      ? `Scene goal: ${extra.goal}. The whole scene is about this. Beat labels only give the shape of each moment (the kind of challenge); play every beat as a step toward this goal, never as a separate topic.`
      : '',
    history ? `So far:\n${history}` : 'The scene is just starting.',
    nextBeat
      ? `Next beat ${scene.results.length + 1} of ${scene.plan.length}: ${nextBeat.label}${nextBeat.foe ? `, against ${nextBeat.foe}` : ''}. Set it up only after the answer.`
      : '',
    earlier.length
      ? `Story so far (continue from here, do not repeat it):\n${earlier.map((x) => x.slice(0, 1500)).join('\n---\n')}`
      : '',
    impossible
      ? `The player tried something impossible here: "${impossible.slice(0, 200)}". No roll was made and nothing changes. In-world, show briefly why it cannot happen (such a thing does not exist here or is beyond them), then return to the same moment and stop on that same moment. When the same words also hold something possible, such as a question to someone there, that part still happens: the person answers it in a line, without giving anything new away.`
      : '',
    extra.hint && !done
      ? [
          `A topic for this scene: "${extra.hint}". It must grow out of the scene, never drop in from nowhere: someone or something here has a reason to bring it up (what they are doing, something they found, a mark, a book, a fear).`,
          extra.hintSources?.length
            ? `Only someone who would know it says it: ${extra.hintSources.join('; ')}. One of them may be here or turn up; if none could be, let it come from an object or a sign in the place instead of a person.`
            : 'Let it come from the place itself: something found, seen or overheard here.',
          scene.results.length === 0
            ? 'Bring it up in this moment or the next, whichever fits the scene better.'
            : 'If it has not come up in the story so far, bring it up now.',
          'Give only a hint, clearly enough that the player could ask about it, without explaining it. The character learns more only if they go after it.',
        ].join(' ')
      : '',
    facts.includes(HINT_MISSED)
      ? 'The player went after the topic that came up and learned nothing more. The person (or the trail) must react to being asked: show why nothing came of it (they clam up, are frightened, are interrupted, do not truly know, or want something first). Never ignore the question.'
      : '',
    facts.includes(HINT_GRUDGING)
      ? 'The topic was answered, but grudgingly: give the answer with suspicion, a warning or a look that says they asked too much.'
      : '',
    !done &&
    extra.rewards &&
    (extra.rewards.item || extra.rewards.lead || (extra.rewards.knowledge && extra.hint))
      ? `One of the suggested replies, still a concrete action in this moment, goes after one of these: ${[
          extra.rewards.item ? 'searching or looking around for something useful' : '',
          extra.rewards.lead ? 'exploring or slipping off to look somewhere hidden' : '',
          extra.rewards.knowledge && extra.hint ? 'asking about the topic that came up' : '',
        ]
          .filter(Boolean)
          .join('; ')}.`
      : '',
    extra.knowledge?.length
      ? `The character knows: ${extra.knowledge.map((k) => k.slice(0, 160)).join(' | ')}. Use it only when it fits.`
      : '',
    extra.remembered ?? '',
    extra.threads ?? '',
    done ? `${CLOSING_RULES}\n${THREAD_RULES}` : '',
    facts ? `Outcome facts: ${facts}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * How the narrator must answer the reply it is narrating (D97): first, directly, sized
 * to the roll. A question gets an answer from someone; an examine gets what was seen.
 */
export function answerRule(reply: { words: string; step: number; asks: boolean }): string {
  const by: Record<number, string> = {
    4: 'a full, specific answer or find, more than they hoped',
    3: 'a real, specific answer or find',
    2: 'part of it, or it comes at a cost (a warning, suspicion, a favour asked in words)',
    1: 'no answer or nothing found, and show why (they clam up, are frightened, are interrupted, do not know, or want something first)',
    0: 'nothing, and it goes wrong: offence taken, suspicion, a mistake noticed',
  };
  return [
    `The player's last reply: "${reply.words.slice(0, 300)}" -> ${OUTCOME_STEPS[reply.step] ?? 'mixed'}.`,
    'Answer it first, directly, before anything else happens: the people there react to these exact words.',
    reply.asks
      ? `It asks or examines something, so it gets ${by[reply.step] ?? by[2]}, in dialogue when a person answers.`
      : `Show how well it went (${OUTCOME_STEPS[reply.step] ?? 'mixed'}) before moving on.`,
  ].join(' ');
}

/** Offline mocks: intent from keywords, narration from the facts. */
export function registerMockScene(mock: MockProvider): void {
  registerMockMemory(mock);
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
