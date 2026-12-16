/**
 * Year scenes (D34, D36): deterministic rules for the scene a year-card pick
 * starts. The AI reads intent from the player's words; everything here is
 * rolls, caps and bookkeeping, so the same save always replays the same way.
 */
export * from './start';
export * from './roll';
export * from './finish';
export * from './events';
export * from './possible';
