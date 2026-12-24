# Save library (D72)

Sample save files made by earlier builds of the game. Every test run opens a
copy of each one, upgrades it, runs the integrity check and plays one more year
(`packages/core/test/save-library.test.ts`).

- Make a new sample with `pnpm saves:sample <name>` whenever the save format
  (`SAVE_SCHEMA_VERSION`) or the database (a new migration) changes. The tests
  fail until a sample in the current format exists.
- Never change or delete an old sample: they prove old lives still open.

| File                             | Made by                                                         | Format               |
| -------------------------------- | --------------------------------------------------------------- | -------------------- |
| `2026-12-before-save-fix.sqlite` | The build before the save fix (death and epitaph step 3, PR 20) | database v2, save v1 |
| `2026-12-m2-death.sqlite`        | The save fix build (D72)                                        | database v3, save v1 |
| `2026-12-m2-seeds.sqlite`        | The seed traits build (D73), lives with rolled seeds            | database v3, save v1 |
| `2026-12-m2-memories.sqlite`     | The scene closer build (D85), database with scene memories      | database v4, save v1 |
| `2026-12-m2-threads.sqlite`      | The open story threads build (D91), lives with story threads    | database v5, save v1 |
