import type {
  Character,
  EventLogEntry,
  Item,
  Npc,
  OpenThread,
  Place,
  SaveMeta,
  Trait,
} from './records';

/** Everything the engine needs to resolve an action. Loaded from and saved to SQLite. */
export interface GameState {
  meta: SaveMeta;
  character: Character;
  npcs: Record<string, Npc>;
  places: Record<string, Place>;
  items: Record<string, Item>;
  traits: Record<string, Trait>;
  threads: Record<string, OpenThread>;
  /** Facts the player knows (player-knowledge layer). */
  playerFacts: string[];
  /** Repeats of each activity this year, for diminishing returns. */
  activityCounts: Record<string, number>;
}

export type { EventLogEntry };
