/**
 * Save-format upgrades (D72). When a change to the game state's shape can't be
 * filled in by a schema default, raise SAVE_SCHEMA_VERSION and add one upgrade
 * here that turns a state of the old version into the new one. An old life runs
 * through the upgrades in order the first time it is opened, then is written back.
 *
 * Fields that only gain a default need no upgrade: loading fills them in.
 * Changes to the database's tables go in migrations.ts instead.
 */

/** A game state as stored, before it is checked against today's schemas. */
export type RawState = Record<string, unknown> & { meta: Record<string, unknown> };

export interface SaveUpgrade {
  /** The version it upgrades from; the result is version from + 1. */
  from: number;
  description: string;
  /** Returns the upgraded state. It may change the object it is given. */
  state(raw: RawState): RawState;
}

/** Every upgrade, oldest first. Never edit a shipped upgrade: add a new one. */
export const SAVE_UPGRADES: SaveUpgrade[] = [];

export class SaveTooNewError extends Error {}

/** Runs a stored state through the upgrades until it reaches `target`. */
export function upgradeState(raw: RawState, target: number, upgrades: SaveUpgrade[]): RawState {
  let state = raw;
  let version = Number(state.meta.schemaVersion);
  if (version > target)
    throw new SaveTooNewError(
      `This life was saved by a newer version of the game (save format v${version}, this build knows v${target}).`,
    );
  while (version < target) {
    const step = upgrades.find((u) => u.from === version);
    if (!step) throw new Error(`No save upgrade from format v${version}`);
    state = step.state(state);
    version += 1;
    state.meta = { ...state.meta, schemaVersion: version };
  }
  return state;
}
