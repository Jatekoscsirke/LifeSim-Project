/**
 * The scene package (D46): scene sizes, rewards shaped by play, finds,
 * discoveries, knowledge and leads. Content lives in lore/scene-rewards.yaml
 * and is Dave's to approve (D18). The engine sets every number; the AI only
 * marks what a reply aims at, from a fixed list.
 */
import { z } from 'zod';

const Key = z.string().regex(/^[a-z][a-z0-9_]*$/, 'lowercase_with_underscores');

export const SCENE_SIZES = ['instant', 'quiet', 'normal', 'big'] as const;
export const SceneSizeSchema = z.enum(SCENE_SIZES);
export type SceneSize = z.infer<typeof SceneSizeSchema>;

/** What a reply can aim at. The AI picks from this list; the engine decides what it becomes. */
export const STORY_AIMS = ['befriend', 'find', 'discover', 'learn', 'impress'] as const;
export const StoryAimSchema = z.enum(STORY_AIMS);
export type StoryAim = z.infer<typeof StoryAimSchema>;

export const SizeDefSchema = z.object({
  /** Beats in the scene: [min, max]. Instant scenes have one beat that plays itself. */
  beats: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
  /** Words per narrated beat: [min, max]. */
  words: z.tuple([z.number().int().min(10), z.number().int().min(10)]),
  /** Multiplies gains and their caps. */
  reward: z.number().min(0),
});

export const FindSchema = z.object({
  id: Key,
  name: z.string().min(1).max(80),
  about: z.string().max(200).default(''),
  minAge: z.number().int().min(0).default(0),
  /** A find that is gold, not an item: [min, max]. */
  gold: z.tuple([z.number().int().min(0), z.number().int().min(0)]).optional(),
  /** Gear: the attribute it helps; +1 to rolls with it (+2 when rare). */
  helps: z.string().optional(),
  /** A find that points somewhere: it opens this lead. */
  lead: Key.optional(),
});
export type Find = z.infer<typeof FindSchema>;

export const DiscoverySchema = z.object({
  id: Key,
  name: z.string().min(1).max(120),
  /** Settlement kinds where it can be found; empty means anywhere. */
  where: z.array(Key).default([]),
  minAge: z.number().int().min(0).default(0),
  lead: Key.nullable().default(null),
  /** Scene templates this belongs to: only those scenes can give it (Dave: rewards fit the scene). */
  fits: z.array(Key).default([]),
  /** A lead whose own scenes give this, and no other scene. */
  from: Key.optional(),
});
export type Discovery = z.infer<typeof DiscoverySchema>;

export const KnowledgeSchema = z.object({
  id: Key,
  text: z.string().min(1).max(300),
  kind: z.enum(['lore', 'politics', 'rumour', 'opportunity', 'secret']),
  minAge: z.number().int().min(0).default(0),
  lead: Key.nullable().default(null),
  /** Scene templates this belongs to: only those scenes can give it (Dave: rewards fit the scene). */
  fits: z.array(Key).default([]),
  /** A lead whose own scenes give this, and no other scene. */
  from: Key.optional(),
  /** Who would plausibly say this (Dave, D90): the narrator gives the line to one of them, or to an object. */
  knownBy: z.array(z.string().min(1).max(80)).max(6).default([]),
});
export type Knowledge = z.infer<typeof KnowledgeSchema>;

export const LeadDefSchema = z.object({
  id: Key,
  name: z.string().min(1).max(80),
  minAge: z.number().int().min(0).default(14),
  /** The scene template each step plays with, and the paths it grows. */
  template: Key,
  paths: z.array(Key).min(1).max(2),
  stats: z.array(z.string()).min(1),
  /** Step labels, shown as the option's name on the year card. */
  steps: z.array(z.string().min(1).max(80)).min(1).max(3),
  /** What finishing the last step always gives. */
  payoff: z
    .array(z.enum(['find', 'rare_find', 'discover', 'learn', 'gold', 'renown', 'person']))
    .default([]),
});
export type LeadDef = z.infer<typeof LeadDefSchema>;

export const RewardFileSchema = z.object({
  sizes: z.object({
    instant: SizeDefSchema,
    quiet: SizeDefSchema,
    normal: SizeDefSchema,
    big: SizeDefSchema,
  }),
  sizeByImpact: z.record(z.string(), SceneSizeSchema),
  /** Chance that an instant or quiet year turns into a normal one with a twist. */
  twistChance: z.number().min(0).max(1),
  /** Share of stat gains that goes to the attributes actually used in the scene. */
  usedShare: z.number().min(0).max(1),
  /** Added to the next roll, by the previous beat's step (disaster..triumph). */
  momentum: z.array(z.number().int()).length(5),
  /** At most this many story events become rewards in one scene. */
  eventsPerScene: z.number().int().min(0),
  /** Chance of a rare find instead of a normal one, in big scenes. */
  rareChance: z.number().min(0).max(1),
  /** Roll bonus from gear that fits the attribute (D47): normal and rare. */
  gearBonus: z.object({ normal: z.number().int(), rare: z.number().int() }),
  /** A gold reward: between min and max, times bigMultiplier in a big scene. */
  goldReward: z.object({
    min: z.number().int().min(0),
    max: z.number().int().min(0),
    bigMultiplier: z.number().min(0),
  }),
  /** Chance that a friend you made becomes a lead to see them again. */
  befriendLeadChance: z.number().min(0).max(1),
  /** Renown from a renown reward and from impressing people, and the most renown there is. */
  renownReward: z.object({
    renown: z.number().int(),
    impress: z.number().int(),
    max: z.number().int().min(1),
  }),
  leadRules: z.object({ maxOpen: z.number().int().min(0), fadeYears: z.number().int().min(1) }),
  /** The kind of reward a scene gives by default, by template. */
  defaultReward: z.record(z.string(), z.enum(['find', 'discover', 'learn', 'gold', 'person'])),
  finds: z.record(z.string(), z.array(FindSchema)),
  rareFinds: z.array(FindSchema).min(1),
  discoveries: z.array(DiscoverySchema).min(1),
  knowledge: z.array(KnowledgeSchema).min(1),
  leads: z.array(LeadDefSchema).min(1),
});
export type RewardFile = z.infer<typeof RewardFileSchema>;

// --- On the character --------------------------------------------------------

export const CarriedItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  about: z.string().default(''),
  year: z.number().int(),
  /** The option or lead the item came from. */
  source: z.string(),
  rare: z.boolean().default(false),
  /** The attribute this gear helps on rolls, if any. */
  helps: z.string().nullable().default(null),
});
export type CarriedItem = z.infer<typeof CarriedItemSchema>;

export const OpenLeadSchema = z.object({
  id: z.string(),
  /** The step to play next (0-based). */
  step: z.number().int().min(0),
  opened: z.number().int(),
  /** The year it was last opened or advanced: it fades after fadeYears. */
  touched: z.number().int(),
});
export type OpenLead = z.infer<typeof OpenLeadSchema>;
