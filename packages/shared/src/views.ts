/**
 * What the game service hands the game window: ready-to-show views of the year,
 * the year card, scenes and odds. One definition, used by both sides of the bridge.
 */

export interface YearStoryView {
  year: number;
  age: number;
  story: string;
  mood: 'grim' | 'uneasy' | 'quiet' | 'hopeful' | null;
  /**
   * provider, recorded, stored (already in the log), plain (AI unavailable), or
   * none: after birth there is no recap of last year (playtest, Dave, D41).
   */
  source: 'provider' | 'recorded' | 'stored' | 'plain' | 'none';
  note: string | null;
}

export interface YearCardOptionView {
  id: string;
  name: string;
  description: string;
  paths: string[];
  gains: string;
  risk: string | null;
  risky: boolean;
  wildcard: boolean;
  /** Extra gain from the main path's rank, in percent. */
  bonusPct: number;
  reasons: string[];
  /** A follow-up of one of the character's leads (D46). */
  lead: boolean;
  /** How much the year will hold: instant, quiet, normal or big (D46). */
  size: string;
  /** Rewards the scene can still give if played well (D56): never a promise. */
  rewards: { knowledge: boolean; lead: boolean; item: boolean };
  /** The option's card score (debug reveal mode, D63). The random part varies, so it is a guide. */
  score: number | null;
}

/** A rolled check, for the roll window's result (D88): the d20 face, bonus, target and outcome step. */
export interface RollResultView {
  roll: number;
  bonus: number;
  target: number;
  /** 0 (disaster) to 4 (triumph). */
  step: number;
}

export interface SceneEntryView {
  kind: 'narration' | 'reply';
  text: string;
  /** For replies: the beat's result word and the roll, e.g. "success" and "1d20+7 vs 12: 19". */
  outcome: string | null;
  roll: string | null;
  /** For replies: what the reply was read as, e.g. "Strength, bold". */
  check: string | null;
  /** For replies: every modifier on the roll (D44). */
  mods: { label: string; value: number }[];
  /** For rolled replies: the d20 face and the outcome (D88). Older saves have none. */
  die: RollResultView | null;
}

export interface SceneView {
  year: number;
  optionId: string;
  optionName: string;
  templateName: string;
  open: boolean;
  /** Beat being played (1-based) and the number of beats. */
  beat: number;
  beats: number;
  beatLabel: string | null;
  foe: string | null;
  /** A quiet year that turned into more (D46): shown on the scene's name plate. */
  twist: boolean;
  entries: SceneEntryView[];
  suggestions: string[];
  /** Set when the AI was unavailable: why no story, or no proper reading, came back. */
  note: string | null;
}

/** The latest moment, when its story never arrived (D101): it is saved and can be told again. */
export interface UntoldView {
  /** What the engine did, shown as the result and never as story. */
  facts: string;
}

/** The odds card shown before a reply is rolled (D44). */
export interface SceneOddsView {
  text: string;
  possible: boolean;
  /** The narrator's one-line reading of the reply. */
  note: string;
  attribute: string;
  boldness: 'cautious' | 'steady' | 'bold';
  mods: { label: string; value: number }[];
  bonus: number;
  target: number;
  /** Why the target is what it is, in words. */
  targetWhy: string;
  /** Percent chance of disaster, failure, mixed, success, triumph. */
  odds: number[];
  /** The outcome step (0..4) for each d20 face 1..20, from the engine; empty with no roll (D88). */
  faces: number[];
  /** True for suggestion odds read offline, without the AI. */
  estimate: boolean;
  /** A deliberate, certain act: it happens with no roll. */
  certain: boolean;
}

/**
 * A typed action outside a scene, read but not yet done (D75): what it was read
 * as, what it costs, and for an own deed its odds and caps. Nothing is spent yet.
 */
export interface CustomPreviewView {
  text: string;
  /** match = runs a button's action; deed = an own deed; refused = nothing happens. */
  kind: 'match' | 'deed' | 'refused';
  /** What the words were read as, e.g. "Train Strength" or "Own deed, a season". */
  label: string;
  months: number;
  /** The reader's one line: how it was read, or why it is refused. */
  note: string;
  /** Why it can't be done right now (too young, not enough months); nothing is spent. */
  blocked: string | null;
  /** An own deed's odds card. */
  odds: SceneOddsView | null;
  /** The most an own deed can give or take. */
  caps: { stats: number; gold: number; healthPct: number; earns: boolean; risky: boolean } | null;
  /** plain = the AI was unavailable, so the words were read by keywords. */
  source: 'ai' | 'plain';
}

/** A typed action that was done (D75). */
export interface CustomDoneView {
  /** Set when it was refused: nothing was spent. */
  refused: string | null;
  /** It picked this year's path, so the year's scene opens next. */
  opensScene: boolean;
  /** Set when the narrator was unavailable: why no story came back. */
  note: string | null;
  /** An own deed's roll, for the roll window's result (D88); null with no roll. */
  rolled: RollResultView | null;
}

export interface YearCardView {
  year: number;
  age: number;
  hasCard: boolean;
  pickedId: string | null;
  options: YearCardOptionView[];
  /** The body's warning for this year (D67), or null. */
  warning: string | null;
  profile: {
    /** The last moment, while the character is on their deathbed (D70). */
    deathbed: { prompt: string; facings: { id: string; label: string; line: string }[] } | null;
    /** How worn the body is, in words (D67). */
    body: { condition: string; name: string; about: string };
    /** Set once the life has ended (D67). */
    death: { causeText: string; age: number; year: number; place: string | null } | null;
    paths: { id: string; name: string; rank: number; weight: number }[];
    socialRank: string;
    memberships: { name: string; rank: string }[];
    realmName: string | null;
    renown: number;
    name: 'honored' | 'infamous' | null;
    /** Scene package (D46): what the character carries, knows, found and can follow up. */
    /** `bonus` is what the item adds to rolls with the attribute it helps (D47). */
    items: { name: string; about: string; helps: string | null; rare: boolean; bonus: number }[];
    knowledge: { text: string; kind: string }[];
    discoveries: string[];
    leads: { name: string; next: string; yearsLeft: number }[];
  };
}

/** Everything the debug panel shows and can pick from (D63). Playtest builds only. */
export interface DebugInfoView {
  age: number;
  health: number;
  maxHealth: number;
  money: number;
  monthsLeft: number;
  monthsPerYear: number;
  alive: boolean;
  stats: { key: string; name: string; value: number }[];
  /** Every path with the character's rank and the card weight now. */
  paths: { id: string; name: string; rank: number; weight: number }[];
  socialRank: string;
  socialRanks: { id: string; name: string }[];
  memberships: { id: string; name: string; rank: number | null }[];
  realmName: string | null;
  renown: number;
  repute: number;
  locationId: string | null;
  places: { id: string; name: string; realm: string }[];
  flags: string[];
  conditions: { id: string; name: string; kind: string; remainingYears: number | null }[];
  /** Every year option, with why it couldn't be on the card now (null = it could). */
  options: { id: string; name: string; ages: string; paths: string[]; blocked: string | null }[];
  debugUsed: boolean;
  /** Ageing (D67): body age, strain, condition and this year's risk of dying of age. */
  body: { age: number; strain: number; condition: string; risk: number; rate: number };
  /** Seed traits (D73): every seed, whether the character has it, and its growth. */
  seeds: { id: string; name: string; has: boolean; points: number; last: string | null }[];
  /** D100: every knowledge entry, and whether it is known or only heard of (came up in a scene). */
  knowledge: { id: string; text: string; known: boolean; heard: boolean }[];
  /** The event log, newest first: each line's importance (1-10) and why. */
  events: {
    seq: number;
    year: number;
    age: number;
    kind: string;
    importance: number;
    why: string[];
    summary: string;
  }[];
  /** What the game remembers of finished scenes (D85), newest first. Debug only. */
  memories: {
    year: number;
    age: number;
    option: string;
    importance: number;
    source: 'closer' | 'fallback' | 'plain';
    /** Whether the next scene prompt would include it. */
    sent: boolean;
    summary: string;
    facts: string[];
    people: string[];
  }[];
  /** Every open story thread and how the closed ones ended (D91), newest first. Debug only. */
  threads: {
    id: string;
    kind: string;
    status: string;
    year: number;
    importance: number;
    /** Years before it fades; null when it never fades or is closed. */
    yearsLeft: number | null;
    /** Whether the next scene or deed prompt would include it. */
    sent: boolean;
    text: string;
    person: string | null;
  }[];
}

/** The death screen (D70): the headstone, the epitaph and the facts of a finished life. */
export interface DeathView {
  name: string;
  epithet: string | null;
  born: number;
  died: number;
  age: number;
  causeText: string;
  place: string | null;
  birthplace: string | null;
  /** How they met an old-age death; null for sudden deaths. */
  facing: { label: string; line: string } | null;
  lastWords: string | null;
  /** The chronicle paragraph, written once (AI or the fallback template). */
  chronicle: string;
  source: 'ai' | 'stored' | 'plain';
  keyMoments: { year: number; age: number; text: string }[];
  facts: { label: string; value: string }[];
  /** Hidden things the life never learned. */
  neverKnew: string[];
}

/** The integrity check's result (D72). */
export interface ReplayCheck {
  ok: boolean;
  /** Actions replayed, from the latest checkpoint on. */
  actions: number;
  /** Earlier actions, played under older rules, that were not replayed. */
  skipped: number;
  /** When the checkpoint the replay started from was taken; null for the life's start. */
  since: string | null;
}

/** Attribute tooltips (Dave, 2026-12-17): built by the engine from the rules and content that use each attribute. */
export interface AttributeGuide {
  key: string;
  name: string;
  /** Dave's one-line description (rules.yaml). */
  about: string;
  /** Paths it is a key attribute of: a good fit makes their year-card options come up more. */
  paths: string[];
  /** Scenes with a step that can roll it. */
  scenes: string[];
  /** Year-card options that raise it, youngest first, with the ages they are open (max null: no limit). */
  options: { name: string; min: number; max: number | null }[];
  /** Rules that read this attribute and no other. */
  notes: string[];
}

export interface AttributeGuideBook {
  attributes: AttributeGuide[];
  /** Rules that read every attribute alike. */
  everyAttribute: string[];
  /** bonusSteps[i] is the smallest value whose roll bonus is i + 1. */
  bonusSteps: number[];
}

/** One thread in the Journal (D91). */
export interface JournalThreadView {
  id: string;
  kind: 'promise' | 'debt' | 'mystery' | 'grudge';
  text: string;
  person: { name: string; role: string } | null;
  /** Open, faded, or how it ended. */
  status: 'open' | 'faded' | 'kept' | 'paid' | 'solved' | 'settled' | 'broken';
  year: number;
  age: number;
  closedYear: number | null;
  /** Years before an open thread fades; null when it never fades or is closed. */
  yearsLeft: number | null;
  /** The year option that opened it, or "A deed of your own". */
  from: string;
  /** A scene's portrait key (year and option, as the scene used it); null for deeds. */
  portraitKey: string | null;
  /** What the game remembers of the moment that opened it. */
  remembered: string | null;
}

/** One open lead in the Journal (D46, shown here since D98). */
export interface JournalLeadView {
  id: string;
  name: string;
  /** The step to play next, as the year card names it. */
  next: string;
  /** 1-based number of the next step, and how many steps the lead has. */
  step: number;
  steps: number;
  opened: number;
  yearsLeft: number;
}

/** One thing the character has learned (D46, shown here since D98). Knowledge never fades. */
export interface JournalKnowledgeView {
  id: string;
  text: string;
  kind: 'lore' | 'politics' | 'rumour' | 'opportunity' | 'secret';
  /** The lead this knowledge opens, if any. */
  lead: string | null;
}

/** The Journal (D91): open threads first (oldest first), then closed ones (newest first). */
export interface JournalView {
  open: JournalThreadView[];
  closed: JournalThreadView[];
  maxOpen: number;
  /** Years a thread lasts without coming up, for the pips. */
  fadeYears: number;
  /** Leads and knowledge (D98): moved here from the inventory. */
  leads: JournalLeadView[];
  maxLeads: number;
  leadFadeYears: number;
  knowledge: JournalKnowledgeView[];
}
