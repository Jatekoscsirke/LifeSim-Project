/**
 * Makes a sample save for the save library (D72): one SQLite file with a few
 * lives played by this build, kept in the repository so every later build is
 * tested against it (save-library.test.ts).
 *
 *   pnpm saves:sample <name>     writes packages/core/test/fixtures/saves/<name>.sqlite
 *
 * Add a new sample whenever the save format or the database changes
 * (SAVE_SCHEMA_VERSION or a new migration). Never change or delete an old one.
 */
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { findOption } from '@hollow/engine';
import { Rng } from '@hollow/shared';
import { AiAdapter, GameService, importLore, MockProvider, mockConfig, SaveStore } from '../../src';

const name = process.argv[2];
if (!name || !/^[a-z0-9-]+$/.test(name)) {
  console.error('Usage: pnpm saves:sample <name>  (lowercase letters, digits and dashes)');
  process.exit(1);
}
const out = resolve(import.meta.dirname, 'saves', `${name}.sqlite`);
if (existsSync(out)) {
  console.error(`${out} already exists. Old samples are never replaced.`);
  process.exit(1);
}

const lore = importLore(resolve(import.meta.dirname, '../../../../lore'));
const store = new SaveStore(out);
const game = new GameService(
  store,
  lore,
  new AiAdapter(mockConfig(), new Map([['mock', new MockProvider()]]), store),
  { allowDebugActions: true, defaultCostLimitUsd: 0 },
);

let n = 0;
const id = () => `00000000-0000-4000-b000-${(++n).toString(16).padStart(12, '0')}`;

/** Plays a life like the balance run does: the card's top pick, steady scene replies, work and rest. */
function play(seed: string, realmId: string, years: number): void {
  let s = game.createLife({
    name: `Sample ${seed}`,
    characterName: 'Sample',
    realmId,
    seed,
    seeds: { mode: 'roll' },
  });
  const saveId = s.meta.saveId;
  const choose = Rng.stream(seed, 'sample', 'choices');
  for (let y = 0; y < years && s.character.alive; y++) {
    s = game.perform(saveId, { id: id(), kind: 'age_up' }).state;
    if (s.character.deathbed)
      s = game.perform(saveId, { id: id(), kind: 'last_moment', facing: 'peace' }).state;
    if (!s.character.alive) break;
    const card = s.character.yearCard;
    if (card) {
      const optionId = card.optionIds[choose.int(0, card.optionIds.length - 1)]!;
      if (!findOption(lore.yearContent, optionId)) continue;
      s = game.perform(saveId, { id: id(), kind: 'year_pick', optionId }).state;
      while (s.character.scene && s.character.alive) {
        const sc = s.character.scene;
        const beat = sc.plan[sc.results.length]!;
        s = game.perform(saveId, {
          id: id(),
          kind: 'scene_reply',
          text: 'sample',
          intent: {
            attribute: beat.attributes[0]!,
            boldness: 'steady',
            possible: true,
            traits: [],
            certain: false,
            aims: [],
            pursuesHint: false,
            shift: choose.int(-1, 1),
            note: '',
          },
        }).state;
      }
    }
    if (s.character.age >= 10)
      for (const kind of ['work', 'rest'] as const)
        if (s.character.alive) s = game.perform(saveId, { id: id(), kind }).state;
  }
  // Story threads (D91) come from the AI's closings, so the sample writes two directly.
  for (const [kind, status] of [
    ['promise', 'open'],
    ['debt', 'paid'],
  ] as const)
    store.addThread(saveId, {
      kind,
      text: `Sample ${kind}.`,
      person: { name: 'Hella', role: 'the smith' },
      status,
      openedBy: id(),
      from: 'deed',
      optionId: 'own_deed',
      year: s.meta.currentYear,
      age: s.character.age,
      importance: 3,
      touched: s.meta.currentYear,
      closedYear: status === 'open' ? null : s.meta.currentYear,
      closedBy: null,
      known: 'player',
    });
}

try {
  play('sample-a', lore.realms[0]!.id, 30);
  play('sample-b', lore.realms[1]!.id, 12);
  const lives = store.listSaves().length;
  // One file, no -wal or -shm beside it.
  store.db.pragma('journal_mode = DELETE');
  store.close();
  console.log(`Wrote ${out} (${lives} lives, ${n} actions)`);
} catch (err) {
  store.close();
  rmSync(out, { force: true });
  throw err;
}
