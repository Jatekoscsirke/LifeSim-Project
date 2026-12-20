# Start here

For any AI coding tool or new developer working on **The Hollow Age**. Read this first, then the files it points to. This repository holds everything about the game: code, lore, design docs, decisions, the roadmap and reference art.

The Hollow Age is a single-player dark fantasy life simulation for Windows (Electron, TypeScript, React, SQLite). Each turn is one year of a character's life. A deterministic engine decides what happens; an AI narrator only writes the words. The owner and designer is **Dave**.

## Read in this order

1. [`docs/PROGRESS.md`](docs/PROGRESS.md): the one roadmap and status tracker. Its "Build order" section says what comes next. Always read the newest copy on `main` before choosing work or proposing anything.
2. [`README.md`](README.md): what the game is, how to run it, the architecture, the project layout and the testing setup.
3. [`docs/DECISIONS.md`](docs/DECISIONS.md): every decision (D1, D2, ...) with its date and who made it. A newer decision overrides the handover and older decisions.
4. [`docs/handover-v0.2.md`](docs/handover-v0.2.md): the original design and technical specification, as changed by DECISIONS.md.
5. [`docs/CHANGELOG.md`](docs/CHANGELOG.md): what changed, step by step.

## Where everything is

| Path               | What                                                                                                                                                                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared/` | Zod schemas, the effect and condition language, the seeded random generator                                                                                                                                                                                                                                |
| `packages/engine/` | Pure deterministic rules: no I/O, no AI, no `Math.random`                                                                                                                                                                                                                                                  |
| `packages/core/`   | Saves (SQLite), lore loader, AI adapter and providers, the game service, the balance simulation                                                                                                                                                                                                            |
| `apps/desktop/`    | The Electron app: main process, preload bridge, React window                                                                                                                                                                                                                                               |
| `lore/`            | **The lore the game reads**: rules and tuning YAML, year options, scene templates, narrator voice, world core, realms, bloodlines, backgrounds, seed traits                                                                                                                                                |
| `docs/design/`     | Design docs for built systems (death and epitaph, lifespan and ageing)                                                                                                                                                                                                                                     |
| `docs/content/`    | Dave's approved year option batches                                                                                                                                                                                                                                                                        |
| `docs/reference/`  | Everything else: Dave's full lore texts, the realms, the lore wishlist and "lore so far", the traits design, planning docs, boss art, concepts, art prompts and screenshots. Start with [`docs/reference/README.md`](docs/reference/README.md), which also lists the big files kept outside the repository |

## Project rules (Dave's standing rules)

1. **Engine first.** The engine owns everything that can be a number, a table or a rule: stats, traits, NPCs, items, events, combat, magic rules, time, factions, secret unlock state. The AI only writes prose and dialogue from a small per-scene fact sheet the engine builds, and it can never change game state. Lore entries stay short; the short world core goes with every scene, plus only the 1 to 3 other entries relevant to it.
2. **Creative content is Dave's call.** Never add or change traits, backgrounds, NPC tables, events, lore, items, spells, bosses or any other creative element on your own. Propose it to Dave and wait for his decision. Placeholders must be marked as not canon.
3. **One small step at a time, never two at once.** Each step goes: (1) a short plan Dave approves, (2) any creative pieces go to Dave first, (3) build and test in one pull request, (4) a Windows playtest build and a short checklist for Dave, (5) Dave's yes merges it, then the next step starts.
4. **One system at a time, finished properly.** No half-built features. New ideas go into PROGRESS.md as a row in the right milestone, not into the current step.
5. **Docs in every pull request.** Every change to the game updates README, `docs/CHANGELOG.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md` and any affected design doc in the same pull request, so the docs always match the code. CI fails a game change without a changelog entry.
6. **PROGRESS.md is the single roadmap.** Don't create separate roadmap or plan documents; put the plan in PROGRESS.md. Fit every idea to where PROGRESS already places it (its milestone and what it depends on).
7. **Honest feedback.** Dave wants real opinions. If an idea or request looks weak, risky or inconsistent, say so with reasons and a better alternative. Dave makes the final call.
8. **Use the mock AI** for development and tests; it is free, offline and deterministic. Real AI calls cost money.
9. **Never remove or simplify a core mechanic** without Dave's approval. Preserve working systems when adding new ones.
10. **No audits unless Dave asks for one.**

## Working on the code

```sh
corepack enable && pnpm install
pnpm dev        # run the app with the mock AI
pnpm check      # typecheck, lint, format check, unit tests, lore check (run before every PR)
pnpm balance    # 300 simulated lives; refactors must leave the output identical
pnpm e2e        # end-to-end test of the built app
```

- Randomness only comes from the seeded `Rng` in `@hollow/shared`; `Math.random` is banned by lint. A life must replay exactly from its action log.
- Package layers are enforced by lint: `shared` → `engine` → `core` → `apps/desktop`.
- If the save format or database changes, add a migration, run `pnpm saves:sample <name>` and commit the new sample save. If the engine's results change, raise `ENGINE_RULES_VERSION` in `packages/engine/src/version.ts`.
- CI builds the Windows portable exe on every pull request; that exe is what Dave playtests.
- Pull requests follow `.github/pull_request_template.md`.
