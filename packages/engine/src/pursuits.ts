/**
 * Typed actions that go after leads and knowledge (D100). The engine lists what a
 * character can go after right now: their open leads, the leads they have a trail
 * to, the topics they could learn by asking, and what they already know. The AI
 * only picks an id from these lists; the engine checks it and decides what comes of
 * it, by the same rules as scenes (D46, D97). Pure apart from the roll stream.
 */
import type { AppliedChange, GameState, Rng, YearContent } from '@hollow/shared';
import { leadOptionId, openLead, realizeReward } from './rewards';

type Character = GameState['character'];
type OwnDeed = {
  intent: { roll?: boolean; risky: boolean };
  continues: boolean;
  seek?: string | null;
  topic?: string | null;
  again?: boolean;
};

/** A seek for some particular place or person the character has no trail to. */
export const SEEK_UNKNOWN = 'unknown';

/** Plain facts for the outcome summary; the narrator's prompt says how to play them. */
export const SEEK_MISSED = 'Searched for it, but found no trace of it this time.';
export const SEEK_NO_TRAIL =
  'Went looking for something they have no real trail to, and found no trace of it.';
export const TOPIC_MISSED = 'Asked about it, but learned nothing.';
export const TOPIC_GRUDGING = 'The answer came grudgingly.';
export const TOPIC_AGAIN = 'Asked again, but nothing more comes of asking now.';

/** One of the character's open leads, at its next step. */
export interface LeadTarget {
  id: string;
  name: string;
  next: string;
  optionId: string;
  minAge: number;
}

/** A lead the character has a trail to but hasn't opened: it can be looked for. */
export interface SeekTarget {
  id: string;
  name: string;
  minAge: number;
  /** What they have to go on, in plain words (a map, a rumour, a place found). */
  trail: string[];
}

/** Something the character could learn by asking someone who would know (never a secret's lead text). */
export interface TopicTarget {
  /** 'k:<knowledge id>' */
  id: string;
  text: string;
  /** The lead's name it is about, if any. */
  about: string | null;
  knownBy: string[];
}

/** Something the character already knows: its true text, for the narrator. */
export interface KnownTarget {
  /** 'k:', 'd:' or 'l:' and the id. */
  id: string;
  text: string;
  /** The lead's name it is about, if any. */
  about: string | null;
}

export interface Pursuits {
  leads: LeadTarget[];
  seek: SeekTarget[];
  topics: TopicTarget[];
  known: KnownTarget[];
}

/** Leads the character has a trail to: from what they know, what came up, what they found or carry. */
function trails(n: Character, content: YearContent): Map<string, string[]> {
  const rw = content.rewards;
  const out = new Map<string, string[]>();
  const add = (lead: string | null | undefined, why: string) => {
    if (!lead) return;
    out.set(lead, [...(out.get(lead) ?? []), why]);
  };
  for (const k of rw.knowledge) {
    if (n.knowledge.includes(k.id)) add(k.lead, `knows: ${k.text}`);
    else if ((n.heard ?? []).includes(k.id)) add(k.lead, `heard it come up: ${k.text}`);
  }
  for (const d of rw.discoveries) if (n.discoveries.includes(d.id)) add(d.lead, `found ${d.name}`);
  const finds = [...Object.values(rw.finds).flat(), ...rw.rareFinds];
  for (const item of n.items) {
    const f = finds.find((x) => x.name === item.name && x.lead);
    if (f) add(f.lead, `carries ${item.name}`);
  }
  return out;
}

/** Everything a typed action can go after right now (D100). */
export function pursuits(state: GameState, content: YearContent): Pursuits {
  const n = state.character;
  const rw = content.rewards;
  const leads: LeadTarget[] = n.leads.flatMap((l) => {
    const def = rw.leads.find((x) => x.id === l.id);
    if (!def || l.step >= def.steps.length) return [];
    return [
      {
        id: def.id,
        name: def.name,
        next: def.steps[l.step]!,
        optionId: leadOptionId(def.id, l.step),
        minAge: def.minAge,
      },
    ];
  });
  const seek: SeekTarget[] = [...trails(n, content)].flatMap(([id, trail]) => {
    const def = rw.leads.find((x) => x.id === id);
    if (!def || n.leadsDone.includes(id) || n.leads.some((l) => l.id === id)) return [];
    return [{ id, name: def.name, minAge: def.minAge, trail }];
  });
  const leadName = (id: string | null | undefined) =>
    rw.leads.find((l) => l.id === id)?.name ?? null;
  // A lead's own entries come only from its own scenes (D46), never from asking around.
  const topics: TopicTarget[] = rw.knowledge
    .filter((k) => !k.from && k.minAge <= n.age && !n.knowledge.includes(k.id))
    .map((k) => ({ id: `k:${k.id}`, text: k.text, about: leadName(k.lead), knownBy: k.knownBy }));
  const known: KnownTarget[] = [
    ...rw.knowledge
      .filter((k) => n.knowledge.includes(k.id))
      .map((k) => ({ id: `k:${k.id}`, text: k.text, about: leadName(k.lead ?? k.from) })),
    ...rw.discoveries
      .filter((d) => n.discoveries.includes(d.id))
      .map((d) => ({
        id: `d:${d.id}`,
        text: `They have found ${d.name}.`,
        about: leadName(d.lead),
      })),
    ...leads.map((l) => ({
      id: `l:${l.id}`,
      text: `They are following ${l.name}; next: ${l.next}.`,
      about: l.name,
    })),
  ];
  return { leads, seek, topics, known };
}

/**
 * Whether going after this needs a roll: finding a lead or learning something new always
 * does (true); asking about something already known never does, unless it is risky (false).
 * Null leaves it to the reading.
 */
export function pursuitRolls(
  state: GameState,
  content: YearContent,
  deed: OwnDeed,
): boolean | null {
  const p = pursuits(state, content);
  if (deed.seek && deed.seek !== SEEK_UNKNOWN && p.seek.some((s) => s.id === deed.seek))
    return true;
  if (deed.topic && !deed.again && p.topics.some((t) => t.id === deed.topic)) return true;
  if (deed.topic && !deed.seek && !deed.intent.risky && p.known.some((k) => k.id === deed.topic))
    return false;
  return null;
}

/** Why the engine won't take this seek or topic, or null. */
export function pursuitProblem(
  state: GameState,
  content: YearContent,
  deed: OwnDeed,
): string | null {
  const p = pursuits(state, content);
  if (deed.seek && deed.seek !== SEEK_UNKNOWN) {
    const s = p.seek.find((x) => x.id === deed.seek);
    if (!s) return 'There is no trail to that.';
    if (deed.continues) return 'Looking for it is a deed of its own, not part of this moment.';
    if (state.character.age < s.minAge) return `You can follow ${s.name} from age ${s.minAge}.`;
  }
  if (deed.topic) {
    const ok =
      p.topics.some((t) => t.id === deed.topic) || p.known.some((k) => k.id === deed.topic);
    if (!ok) return 'That is nothing you could learn about now.';
  }
  return null;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * What a seek or topic gives once the deed's roll is known (step 0 disaster .. 4 triumph),
 * on the cloned state `next`. Mixed or better finds a lead or learns a topic, as in a
 * scene (D46, D97). Returns plain lines for the outcome summary.
 */
export function realizePursuit(
  before: GameState,
  next: GameState,
  content: YearContent,
  deed: OwnDeed,
  step: number,
  rng: Rng,
  changes: AppliedChange[],
): string[] {
  const out: string[] = [];
  const n = next.character;
  const rw = content.rewards;
  const p = pursuits(before, content);
  const year = next.meta.currentYear;
  if (deed.seek === SEEK_UNKNOWN) out.push(SEEK_NO_TRAIL);
  else if (deed.seek) {
    const s = p.seek.find((x) => x.id === deed.seek);
    if (s && step >= 2) {
      const disc = rw.discoveries.find((d) => d.lead === s.id && !n.discoveries.includes(d.id));
      if (disc) {
        n.discoveries.push(disc.id);
        changes.push({ path: `character.discoveries.${disc.id}`, before: null, after: true });
      }
      const lead = openLead(n, content, s.id, year, changes);
      out.push(`Found ${disc ? disc.name : s.name}${lead ? `; lead: ${lead}` : ''}.`);
    } else if (s) out.push(SEEK_MISSED);
  }
  if (deed.topic) {
    const learnable = p.topics.find((t) => t.id === deed.topic);
    const known = p.known.find((k) => k.id === deed.topic);
    if (learnable) {
      if (deed.again) out.push(TOPIC_AGAIN);
      else if (step >= 2) {
        const line = realizeReward(
          next,
          content,
          'learn',
          {
            template: 'own_deed',
            source: 'own_deed',
            big: false,
            knowledgeId: learnable.id.slice(2),
          },
          rng,
          changes,
        );
        if (line) out.push(cap(line));
        if (step === 2) out.push(TOPIC_GRUDGING);
      } else out.push(TOPIC_MISSED);
    } else if (known) {
      // Everything they know about the same lead, and the lead's next step when it is open.
      const same = p.known.filter((k) => k === known || (known.about && k.about === known.about));
      out.push(`Already known: ${same.map((k) => k.text).join(' ')}`);
    }
  }
  // A topic that came up and is learned now is no longer only heard of.
  const heard = n.heard ?? [];
  if (heard.some((id) => n.knowledge.includes(id)))
    n.heard = heard.filter((id) => !n.knowledge.includes(id));
  return out;
}

/** A scene's topic came up (D97): remembered as heard, so it can be followed later (D100). */
export function hearHint(next: GameState, changes: AppliedChange[]): void {
  const n = next.character;
  const id = n.scene?.hint;
  if (!id || n.knowledge.includes(id) || (n.heard ?? []).includes(id)) return;
  n.heard = [...(n.heard ?? []), id];
  changes.push({ path: `character.heard.${id}`, before: null, after: true });
}
