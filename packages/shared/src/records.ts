/**
 * Records the game keeps (handover: "The golden rule: AI writes, game remembers").
 * Every record is validated with these schemas before it is saved, and every
 * AI response is validated before it can become a record.
 */
import { z } from 'zod';
import { SceneStateSchema, StoryHookSchema } from './scenes';
import { CarriedItemSchema, OpenLeadSchema } from './rewards';
import { ConditionInstanceSchema, ConditionSchema, EffectSchema } from './effects';
import { ActionIdSchema, IdSchema } from './ids';
import { FACINGS } from './epitaph';
import { SeedGrowthSchema } from './seeds';
import { PathProgressSchema, YearCardStateSchema, YearPickSchema } from './yearcard';

/** Bumped whenever a record shape changes; each change ships with a migration. */
export const SAVE_SCHEMA_VERSION = 1;

export const OriginSchema = z.enum(['lore', 'generated', 'engine']);

// --- Traits -----------------------------------------------------------------

export const TraitSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(60),
  description: z.string().max(600),
  positive: z.array(EffectSchema).min(1),
  negative: z.array(EffectSchema).min(1),
  rarity: z.enum(['common', 'uncommon', 'rare', 'legendary']),
  /** inherited = from bloodline; gained/lost = can change during life. */
  inheritance: z.enum(['inherited', 'gained', 'innate']),
  canBeLost: z.boolean().default(false),
  /** Hidden bloodline traits stay secret until revealed by an event. */
  hiddenUntilRevealed: z.boolean().default(false),
  origin: OriginSchema,
});
export type Trait = z.infer<typeof TraitSchema>;

export const CharacterTraitSchema = z.object({
  traitId: IdSchema,
  revealed: z.boolean(),
  gainedAtAge: z.number().int().min(0),
});

// --- Character --------------------------------------------------------------

/** Shared core for the player and key NPCs, so NPC progression uses the same rules. */
export const BeingCoreSchema = z.object({
  name: z.string().min(1).max(80),
  age: z.number().int().min(0),
  alive: z.boolean(),
  health: z.number().int().min(0).max(100),
  stats: z.record(z.string(), z.number().int()),
  affinities: z.record(z.string(), z.number().int()),
  traits: z.array(CharacterTraitSchema),
  conditions: z.array(ConditionInstanceSchema),
  locationId: IdSchema.nullable(),
  money: z.number().int(),
  reputation: z.number().int(),
  flags: z.array(z.string()),
});

export const BODY_CONDITIONS = ['hale', 'sound', 'worn', 'failing', 'dying'] as const;
export type BodyCondition = (typeof BODY_CONDITIONS)[number];

/**
 * Ageing (D65): body age is how worn the body is, strain is wear that heals.
 * Death risk comes from body age plus strain, never from the calendar age.
 */
export const BodyStateSchema = z.object({
  age: z.number().min(0),
  strain: z.number().min(0),
  /** Lasting wounds already counted into body age. */
  woundsCounted: z.number().int().min(0),
  condition: z.enum(BODY_CONDITIONS),
  /** The calendar year the condition last changed. */
  conditionSince: z.number().int(),
});
export type BodyState = z.infer<typeof BodyStateSchema>;

export const DEATH_CAUSES = ['old_age', 'wounds', 'arena', 'scene', 'debug'] as const;
export type DeathCause = (typeof DEATH_CAUSES)[number];

/** The permanent record of a death (D65), kept for the epitaph and later systems. */
export const DeathRecordSchema = z.object({
  year: z.number().int(),
  age: z.number().int(),
  cause: z.enum(DEATH_CAUSES),
  /** The cause in words, as recorded (from rules.yaml). */
  causeText: z.string(),
  placeId: IdSchema.nullable(),
  /** The scene option the character died in, if any. */
  optionId: z.string().nullable(),
  bodyAge: z.number(),
  /** How they met an old-age death and their last words (D70); null for sudden deaths. */
  facing: z.enum(FACINGS).nullable().default(null),
  lastWords: z.string().max(300).nullable().default(null),
});
export type DeathRecord = z.infer<typeof DeathRecordSchema>;

/**
 * An activity that runs past the end of the year (time model step 3, D84). Its results
 * land when it starts; only its months carry on into the next year. Prison (5a) and the
 * academy or army (M7) reuse this shape for commitments that last whole years.
 */
export const CommitmentSchema = z.object({
  /** The rule key of the action that started it ("train_stat:drill", "own_deed"). */
  kind: z.string().max(60),
  /** Words for the player ("drilling Strength hard"). */
  label: z.string().max(120),
  /** Months it takes from the next year. */
  months: z.number().int().min(1).max(12),
  /** The year it started in; the next year's months pay for it. */
  fromYear: z.number().int(),
});
export type Commitment = z.infer<typeof CommitmentSchema>;

export const CharacterSchema = BeingCoreSchema.extend({
  id: IdSchema,
  bloodlineId: IdSchema.nullable(),
  backgroundId: IdSchema.nullable(),
  birthplaceId: IdSchema.nullable(),
  birthYear: z.number().int(),
  /** The realm the player chose at the start (D19). */
  realmId: IdSchema.nullable().default(null),
  // --- Year card (D31, D32). Defaults keep older saves loading. ---
  /** Path progress by path id. */
  paths: z.record(z.string(), PathProgressSchema).default({}),
  socialRank: z.string().default('commoner'),
  /** Membership id -> membership rank (1 = lowest). */
  memberships: z.record(z.string(), z.number().int().min(1)).default({}),
  /** Per realm id: how well known (0-100) and what people say (-100 infamous to 100 honored). */
  renown: z.record(z.string(), z.number().int()).default({}),
  repute: z.record(z.string(), z.number().int()).default({}),
  /** This year's card, or null when there is none. */
  yearCard: YearCardStateSchema.nullable().default(null),
  /** Past year-card picks, oldest first. */
  yearPicks: z.array(YearPickSchema).default([]),
  // --- Year scenes (D34, D36). ---
  /** The scene this year's pick started, while it is being played. */
  scene: SceneStateSchema.nullable().default(null),
  /** Lasting wounds: each lowers max health (D36). */
  wounds: z.number().int().min(0).default(0),
  maxHealth: z.number().int().min(1).max(100).default(100),
  arenaWins: z.number().int().min(0).default(0),
  /** People met and legendary turns, kept for Milestone 2.5. */
  hooks: z.array(StoryHookSchema).default([]),
  // --- Scene package (D46). Defaults keep older saves loading. ---
  /** What the character carries. Equipping and item effects arrive in Milestone 3. */
  items: z.array(CarriedItemSchema).default([]),
  /** Knowledge and discovery ids the character has. */
  knowledge: z.array(z.string()).default([]),
  discoveries: z.array(z.string()).default([]),
  /** Light quests to follow up on later years' cards. */
  leads: z.array(OpenLeadSchema).default([]),
  /** Lead ids finished or faded, so they don't come back. */
  leadsDone: z.array(z.string()).default([]),
  /** Knowledge ids that came up as a scene's topic (D97) without being learned yet (D100). */
  heard: z.array(z.string()).default([]),
  // --- Death and epitaph, step 2 (D65, D67). Defaults keep older saves loading. ---
  /** How worn the body is. Null until the first Age Up tracks it (then it starts at the age). */
  body: BodyStateSchema.nullable().default(null),
  /** An old-age death was rolled: the last moment is waiting to be played (D70). */
  deathbed: z.boolean().default(false),
  /** Set once, when the life ends. */
  death: DeathRecordSchema.nullable().default(null),
  // --- Seed traits, step 1 (D73). Defaults keep older saves loading. ---
  /** The seed ids the character was born with (lore/seeds.yaml). */
  seeds: z.array(z.string()).default([]),
  /** Each seed's growth toward awakening, by seed id. */
  seedGrowth: z.record(z.string(), SeedGrowthSchema).default({}),
  /** The omen spoken at birth when the life was described (D73), or null. */
  omen: z.string().max(400).nullable().default(null),
  /** Years in a row in the same work, for seeds that tire of routine. */
  workYears: z.number().int().min(0).default(0),
  /**
   * The work those years were in ("odd_jobs", "labour" or "trade:<path>"), so switching
   * work resets the count (Actions tab rework). Null before any work.
   */
  workWay: z.string().nullable().default(null),
  // --- Time model step 3 (D84). Defaults keep older saves loading. ---
  /**
   * An activity that ran past the end of a year. While fromYear is this year it is still
   * owed; in the year after, its months have been taken and it is kept to show why.
   */
  carry: CommitmentSchema.nullable().default(null),
});
export type Character = z.infer<typeof CharacterSchema>;

// --- NPCs, places, items ----------------------------------------------------

export const NpcMemorySchema = z.object({
  year: z.number().int(),
  summary: z.string().max(400),
  importance: z.number().int().min(1).max(10),
});

export const NpcSchema = BeingCoreSchema.extend({
  id: IdSchema,
  origin: OriginSchema,
  /** Key NPCs (20–50 per life) progress yearly by rules from Milestone 5. */
  isKey: z.boolean(),
  personality: z.string().max(400),
  goals: z.array(z.string().max(200)),
  relationship: z.object({
    score: z.number().int().min(-100).max(100),
    labels: z.array(z.string()),
  }),
  memories: z.array(NpcMemorySchema),
  lastSeenYear: z.number().int().nullable(),
});
export type Npc = z.infer<typeof NpcSchema>;

export const PlaceSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(80),
  description: z.string().max(800),
  /** For settlements, the realm they belong to. */
  regionId: IdSchema.nullable(),
  origin: OriginSchema,
  isKeyLocation: z.boolean(),
  kind: z.enum(['capital', 'town', 'village', 'hamlet', 'other']).default('other'),
  /** Rolled settlement facts (size, terrain, trade, danger); the engine owns them. */
  attributes: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  state: z
    .enum(['intact', 'burned', 'abandoned', 'conquered', 'ruined', 'hidden'])
    .default('intact'),
});
export type Place = z.infer<typeof PlaceSchema>;

export const ItemSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(80),
  description: z.string().max(600),
  type: z.enum([
    'weapon',
    'armour',
    'tool',
    'reagent',
    'relic',
    'keepsake',
    'book',
    'consumable',
    'other',
  ]),
  rarity: z.enum(['common', 'uncommon', 'rare', 'legendary', 'artifact']),
  properties: z.array(EffectSchema),
  origin: OriginSchema,
  ownerId: IdSchema.nullable(),
});
export type Item = z.infer<typeof ItemSchema>;

// --- Story records ----------------------------------------------------------

export const OpenThreadSchema = z.object({
  id: IdSchema,
  kind: z.enum(['promise', 'debt', 'goal', 'mystery', 'enemy', 'plot']),
  summary: z.string().max(400),
  involvedIds: z.array(IdSchema),
  openedYear: z.number().int(),
  resolvedYear: z.number().int().nullable(),
  importance: z.number().int().min(1).max(10),
});
export type OpenThread = z.infer<typeof OpenThreadSchema>;

/**
 * What the game remembers of a finished scene (scene closer, D85). Written by the AI
 * as text for later prompts only: no rule ever reads it, so it can never change the
 * game. Importance is the engine's score of the action that ended the scene (D66).
 */
export const MemoryPersonSchema = z.object({
  name: z.string().min(1).max(40),
  role: z.string().min(1).max(60),
});
export type MemoryPerson = z.infer<typeof MemoryPersonSchema>;

export const SceneClosingSchema = z.object({
  /** 1-2 sentences, third person, past tense. */
  summary: z.string().min(1).max(300),
  /** Up to 3 short things worth remembering in later years. */
  facts: z.array(z.string().min(1).max(160)).max(3),
  /** Up to 3 named people from the scene. */
  people: z.array(MemoryPersonSchema).max(3),
});
export type SceneClosing = z.infer<typeof SceneClosingSchema>;

/**
 * Open story threads (D91): loose ends a scene or typed deed leaves behind. The AI
 * writes the line; the engine numbers it, keeps at most a few open, fades old ones and
 * accepts an ending only for a thread it sent. Text only: no rule reads a thread.
 */
export const ThreadKindSchema = z.enum(['promise', 'debt', 'mystery', 'grudge']);
export type ThreadKind = z.infer<typeof ThreadKindSchema>;

/** How a thread ended: kept or broken (promise), paid or broken (debt), solved, settled. */
export const ThreadOutcomeSchema = z.enum(['kept', 'paid', 'solved', 'settled', 'broken']);
export type ThreadOutcome = z.infer<typeof ThreadOutcomeSchema>;

/** The endings each kind allows; any other ending the AI names is ignored. */
export const THREAD_OUTCOMES: Record<ThreadKind, ThreadOutcome[]> = {
  promise: ['kept', 'broken'],
  debt: ['paid', 'broken'],
  mystery: ['solved'],
  grudge: ['settled'],
};

/** A new thread as the AI writes it in a closing. */
export const NewThreadSchema = z.object({
  kind: ThreadKindSchema,
  /** One line, third person, past tense, using the character's name. */
  text: z.string().min(1).max(160),
  /** The one person it is owed to or about, if any. */
  person: MemoryPersonSchema.nullable(),
});
export type NewThread = z.infer<typeof NewThreadSchema>;

/** An open thread the moment settled, by the id the prompt gave it. */
export const ThreadEndingSchema = z.object({
  id: z.string().min(1).max(12),
  outcome: ThreadOutcomeSchema,
});
export type ThreadEnding = z.infer<typeof ThreadEndingSchema>;

/**
 * A closing as the AI returns it (D85, D87) plus its thread notes (D91). Broken thread
 * notes never fail the closing: they become "none".
 */
export const StoryClosingSchema = SceneClosingSchema.extend({
  /** At most one new loose end. */
  thread: NewThreadSchema.nullable().catch(null).default(null),
  /** Open threads this moment settled. */
  ended: z.array(ThreadEndingSchema).max(3).catch([]).default([]),
  /** Open threads that came up but stay open: their fading starts over. */
  touched: z.array(z.string().min(1).max(12)).max(3).catch([]).default([]),
});
export type StoryClosing = z.infer<typeof StoryClosingSchema>;

/** A thread as the game keeps it (D91). */
export const StoryThreadSchema = z.object({
  /** Short id the prompts use, like "t3". */
  id: z.string().min(1).max(12),
  kind: ThreadKindSchema,
  text: z.string().min(1).max(160),
  person: MemoryPersonSchema.nullable(),
  /** Open, ended with an outcome, or faded (pushed out or untouched too long). */
  status: z.union([z.literal('open'), z.literal('faded'), ThreadOutcomeSchema]),
  /** The action whose memory opened it (a scene's last action or a deed's first). */
  openedBy: ActionIdSchema,
  from: z.enum(['scene', 'deed']),
  /** The year option that opened it (own_deed for a deed). */
  optionId: z.string(),
  year: z.number().int(),
  age: z.number().int(),
  /** The engine's score of the moment that opened it (D66): high ones never fade. */
  importance: z.number().int().min(1).max(10),
  /** The last year it was opened or came up; fading counts from here. */
  touched: z.number().int(),
  closedYear: z.number().int().nullable(),
  /** The action whose memory ended it; null when it faded. */
  closedBy: ActionIdSchema.nullable(),
  /** Knowledge layer: what the player's character knows. */
  known: z.literal('player').default('player'),
});
export type StoryThread = z.infer<typeof StoryThreadSchema>;

export const SceneMemorySchema = SceneClosingSchema.extend({
  /**
   * The action the memory is keyed by: for a scene, the one that ended it (the last
   * reply, walking away, or an instant year's pick); for a typed deed, the deed that
   * opened the moment (D87).
   */
  actionId: ActionIdSchema,
  /** A year scene's memory (D85) or a typed own deed's moment (D87). */
  kind: z.enum(['scene', 'deed']).default('scene'),
  /** A deed moment: the last action it covers, so a follow-up rewrites it once (D87). */
  through: ActionIdSchema.nullable().default(null),
  year: z.number().int(),
  age: z.number().int(),
  optionId: z.string(),
  importance: z.number().int().min(1).max(10),
  /** Where the text came from: the closing narration, the fallback call, or the engine's line. */
  source: z.enum(['closer', 'fallback', 'plain']),
  /** Knowledge layer: what the player's character saw. NPC and canon layers come later. */
  known: z.literal('player').default('player'),
});
export type SceneMemory = z.infer<typeof SceneMemorySchema>;
/** A memory to save: kind and through may be left out (a scene's). */
export type SceneMemoryInput = z.input<typeof SceneMemorySchema>;

export const EventLogEntrySchema = z.object({
  seq: z.number().int().min(0),
  year: z.number().int(),
  age: z.number().int(),
  actionId: ActionIdSchema.nullable(),
  kind: z.enum(['year', 'action', 'scene', 'world', 'system']),
  /** Short fact summary; never the full narration. */
  summary: z.string().max(600),
  importance: z.number().int().min(1).max(10),
  data: z.record(z.string(), z.unknown()).default({}),
});
export type EventLogEntry = z.infer<typeof EventLogEntrySchema>;

// --- Knowledge layers -------------------------------------------------------

/** Canon lives in the lore store. These are the save-side knowledge layers. */
export const KnowledgeHolderSchema = z.union([z.literal('player'), IdSchema]);

export const KnowledgeFactSchema = z.object({
  factId: IdSchema,
  holder: KnowledgeHolderSchema,
  learnedYear: z.number().int(),
  source: z.string().max(200),
});
export type KnowledgeFact = z.infer<typeof KnowledgeFactSchema>;

// --- Save meta --------------------------------------------------------------

export const SaveMetaSchema = z.object({
  saveId: z.uuid(),
  name: z.string().min(1).max(80),
  seed: z.string().min(1),
  schemaVersion: z.number().int(),
  loreVersion: z.string(),
  currentYear: z.number().int(),
  monthsLeft: z.number().min(0).max(12),
  costLimitUsd: z.number().min(0),
  createdAt: z.string(),
  endedAt: z.string().nullable(),
  /** True once the debug panel changed this life (D63). */
  debugUsed: z.boolean().default(false),
});
export type SaveMeta = z.infer<typeof SaveMetaSchema>;

// --- Option conditions (used from Milestone 2) ------------------------------

export const OptionRequirementSchema = z.object({
  condition: ConditionSchema,
  tag: z.string().max(40),
});
