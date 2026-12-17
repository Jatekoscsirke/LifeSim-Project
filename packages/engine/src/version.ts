/**
 * The version of the engine's rules code (D71). Raise it by one in any change
 * that makes the same stored actions give a different result: a new roll, a
 * changed formula, a new effect. The save library test (packages/core/test/
 * save-library.test.ts) fails when this was forgotten.
 *
 * Lives played under older rules are not broken by a raise: the game takes a
 * checkpoint when it opens them, and the integrity check replays from there.
 */
export const ENGINE_RULES_VERSION = 1;
