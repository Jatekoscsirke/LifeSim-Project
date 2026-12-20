# The Hollow Age — implementation roadmap

Dec 14, 2026 · @Someone

**Moved (2026-12-16, D62):** this roadmap now lives in full in [docs/PROGRESS.md](https://github.com/Jatekoscsirke/LifeSim-Project/blob/main/docs/PROGRESS.md) under “The plan”, together with the status of every milestone. This doc is kept as it was and is no longer updated.

## Summary

**Status as of 2026-12-16:** Milestone 1 approved and merged. Milestone 2a (birth and first years) approved. Milestone 2b is in progress, with PRs 3 to 8 merged: the new interface, the year card with 120 approved options (childhood and realm childhoods) and reward icons, interactive scenes (sizes, rewards, leads), earned knowledge (D51), the light novel narrator (D52) and the foundation audit (D54). The youth and adult batch (44 options, D60) and its card tuning (D61) are in review in PR 10. Next up is Milestone 2.5 (NPCs and relationships). The decision log in the repo (`docs/DECISIONS.md`, D1 to D61) is the record of every decision since this roadmap was written.

The plan follows the handover's nine milestones in order, with a playtest gate after each one. Milestone 1 (Setup) and Milestone 2 (Life loop) are planned in detail; later milestones are planned at the level needed to protect them now. Nothing is built until Dave approves this roadmap and answers the questions marked **Blocking M1**.

The game is built as a standalone Windows desktop application. The shell is Electron, approved by Dave, because it keeps the handover's TypeScript, React, Node and SQLite stack unchanged.

Three findings shape the plan:

- **One shared rules vocabulary must exist before Milestone 2.** Traits (M2), skills (M3), items (M4), titles and artifacts (M7) all "use the same building blocks". If traits get their own ad-hoc format in M2, M3 forces a rewrite. The plan designs a single effect and condition language in M1.
- **Milestone 2 is most of the game's skeleton.** It holds character creation two ways, the year engine, time budget, categories, follow-up chains, custom actions, NPCs, places, scene closing, memory, scheduler, chronicle, ambitions, death and save/load. The plan splits it into six internally tested steps with one playtest gate at the end.
- **Milestone 2 needs Dave's lore to feel real.** One starting region, the core world summary, backgrounds and trait lists are inputs, not things Claude should invent. The plan uses clearly marked placeholder lore so building is never blocked, but the M2 playtest is only meaningful with real lore.

Several systems in the handover have no milestone (pacing director, emergent paths, ranks, world reaction to public feats, leak tests). The milestone plan proposes a home for each, for Dave to confirm.

## Technical dependencies

The effect language is the one piece that every later feature depends on, so it is built first and kept small and closed.

*Diagram: Every feature sits on one shared foundation built in Milestone 1 (module layers · 4 layers, the effect language highlighted)*

The dependencies that drive the build order:

- **Effect and condition language → traits, skills, items, titles, option checks.** Traits need stat changes, affinities, conditions, NPC reactions and event triggers. Spells need damage, heal, move or pull, shield, sense, construct, transform, bind and curse. Option dependencies ("father alive and nearby", "costs 20 gold") are conditions in the same language. One interpreter serves all of them.
- **Knowledge layers → scene closer, NPC memory, clue chains, encyclopedia, leak safety.** The handover puts clue chains and the encyclopedia in M5, but canon, player knowledge and NPC knowledge must be separate tables from M2. Otherwise M2's NPC records and scene closer store knowledge in a shape M5 can't use.
- **Recorded AI responses → determinism.** The acceptance check "same seed and actions give the same mechanical results" only holds if AI outputs that feed state (generated options, new NPCs, items) are stored and replayed. Every AI response is saved against the action id that caused it.
- **NPC record → NPC progression.** Key NPCs share the character core (stats, traits, skills, titles) so M5 can roll their yearly progress with the same rules as the player.
- **Lore importer and token counting → context builder.** Retrieval and the 10–15k token budget can't be tuned until real lore entries exist and tokens are counted consistently.
- **Time budget → every action.** Every option carries a month cost, and multi-month activities persist across Age up, so the resolver and year engine are built together.
- **Scheduler → chronicle, pacing, world deadline.** The minimal M2 scheduler must already use the data shape of the full M5 scheduler (dated lore events plus follow-ups from choices).

## Architectural risks and mitigations

The biggest risks are the AI quietly becoming the database, M2 latency, and building M2 before real lore exists. Each one has a mitigation built into the milestone where it first appears.

| Risk | Why it matters | Proposed mitigation | First milestone |
| --- | --- | --- | --- |
| AI-generated mechanics drift outside what the engine can apply | Traits, spells and items are generated from free text; anything the engine can't interpret becomes a free power or a silent no-op | One closed effect language (Zod discriminated union) with a point-cost function for balance. The AI only picks blocks from it; anything else becomes a research goal or a failure with a reason | M1 |
| Narration says something the save doesn't hold | "You find a sword" in prose with no item record breaks the golden rule and confuses later years | Narration runs after resolution and receives the resolved outcome. Grants travel only in structured proposal fields. Prose claims with no record are treated as non-canon; ambitions tick only from saved facts | M2 |
| Determinism breaks because AI output feeds state | The "same seed and actions" check fails if replay calls the AI again | Every AI response is stored against its action id and replayed from the log. Separate RNG streams per subsystem, derived from save seed plus action id, so a new roll in one system doesn't shift others | M1 |
| Double-applied actions on retry | Network or AI failures cause repeat submissions | Every action gets an id; the resolver commits state in one SQLite transaction keyed on it; narration failure never rolls back a valid action | M1 |
| Age up feels slow | One yearly call returns the summary plus options for five categories, roughly 1.5–3k output tokens, which can take many seconds | Stream the summary field first and show it while options finish; measure in M2. Fallback, if still slow: split into a summary call and a parallel options call (slightly higher cost, needs Dave's OK) | M2 |
| Stale options | "Visit your father" after he died or you left town | Each option stores conditions in the effect language; the same checker runs after every action and refills an empty category with one small call | M2 |
| Prompt caching breaks silently | The fixed prompt prefix must be byte-identical; providers cache differently (explicit breakpoints, automatic prefix, separate cache objects) | Deterministic serialisation of the fixed prefix, a snapshot test that fails if it changes, and a per-provider caching strategy inside the adapter | M1 |
| Token budget can't be counted exactly | "Use a real tokenizer" is provider-specific; some providers only count via an API call | Local estimate with a safety margin, calibrated against provider token counts in a test, re-checked whenever the model changes | M2 |
| Secrets leak into narration | Locked lore reaching player-facing prompts can't be undone in a save | Knowledge layers as separate tables from M2; the context builder filters by layer; leak tests in CI from M2 onward, not M5 | M2 |
| Player text acts as instructions | Custom actions could try to steer the AI or extract secrets | Free text goes through intent parsing into a structured action; it is quoted as in-world speech, never placed in instruction position; secrets are never in the prompt to begin with | M2 |
| Mock provider too dull to playtest with | If the mock produces flat content, M2 can be built but not judged | A seeded, template-based mock that returns varied, schema-valid years. The M2 playtest itself uses a real model with a small budget | M1 |
| Provider refuses or softens dark content | Blood magic, violence and death are core to the tone | A short model bake-off at the end of M2 using the pig-blood scenario, across 3–4 models, before locking model choices | M2 |
| Save and lore schemas change over 9 milestones | Old saves stop loading | Versioned schemas, SQL migrations from day one, lore version stamped on each save, a test that loads a save from every previous milestone | M1 |
| M2 scope is very large | Too much to test at once; hard to find what broke | Six internal steps, each with its own tests, behind one playtest gate | M2 |
| Lore isn't written yet | Retrieval, pacing and tone can't be tuned against placeholder text | Clearly marked placeholder lore pack so building isn't blocked; real starting-region lore needed before the M2 playtest | M2 |
| API keys exposed in a desktop app | With no separate server, keys live on the player's own machine; a careless setup puts them in the UI process or a plain file | Keys only in the main process, encrypted with Windows DPAPI via safeStorage, never sent over IPC to the window; window sandboxed with context isolation | M1 |
| Native SQLite module fails to build or load | better-sqlite3 is compiled code that must match Electron's Node version | Rebuild for Electron in the packaging step, run tests inside Electron in CI, and pin versions | M1 |
| Windows SmartScreen warns on the installer | Unsigned apps show an "unknown publisher" warning; fine for personal use, a problem if the game is ever sold | Ship unsigned for personal builds; decide on a code-signing certificate only if the game is distributed | M1 |

## Milestone plan

Each milestone ends with a playable build, passing tests, an updated README, changelog, decision log and progress tracker, and a stop for Dave's playtest. The mock AI provider is the default everywhere; real API calls are opt-in per run.

### Proposed stack details (needs approval)

The game ships as a **standalone Windows desktop application**, not a browser game (Dave's decision, Dec 14). The handover's TypeScript, React, Node, SQLite and Zod choices still hold. The shell is Electron (approved by Dave on Dec 14), because it keeps that stack unchanged. There is no third-party game engine such as Unity or Godot: the game's engine is the project's own TypeScript rules package, \`engine\`, and Three.js joins only in M9 for 3D models.

| Option | What changes from the handover stack | Main trade-off |
| --- | --- | --- |
| **Electron (chosen)** | Nothing: React renders the window, the Node backend runs in Electron's main process, better-sqlite3 works as is | Larger installer (about 100 MB) and more memory, irrelevant for a single-player text game |
| Tauri | React stays; the Node backend must run as a bundled sidecar process or be rewritten in Rust | Small installer, but two runtimes or a second language for the core engine |
| Native .NET (WPF, WinUI, Avalonia) | Everything is rewritten in C#; shared Zod schemas are lost | Most "native" feel, but drops "TypeScript everywhere" |

The stack inside Electron:

- A pnpm monorepo with four packages: `shared` (schemas, effect language, RNG), `engine` (pure deterministic rules, no I/O, no AI), `app-main` (Electron main process: SQLite through better-sqlite3 and Kysely, the AI adapter, the lore importer), `app-ui` (React with Vite, rendered in the window).
- The UI talks to the main process only through a narrow, typed IPC bridge. The window has no Node access and never sees API keys.
- API keys are entered once in a settings screen and stored encrypted with Windows' own credential protection (Electron `safeStorage`, which uses DPAPI). No `.env` file ships with the game; a git-ignored `.env` is used only in development.
- Saves live in the user's AppData folder; lore ships inside the app as read-only files, with a dev setting to load lore from the repository folder so Dave can edit and re-import without rebuilding.
- A `lore/` folder with one file per entry: YAML front matter for the structured fields and a Markdown body for the long `full` and `secret` text.
- Vitest for unit and integration tests; Playwright, which can drive Electron, for a few end-to-end tests from M2.
- electron-builder produces a Windows installer (and a portable .exe) from CI from M1 onward.

### M1 — Setup

Goal: a foundation that every later system can rely on, with no gameplay yet.

1. Repository, monorepo layout, lint, formatting, CI running tests on every push. An Electron shell that opens a window, the IPC bridge, and a Windows installer built by CI, so every milestone is played from a real install.
2. Shared schemas for Character, NPC, Place, Item, Skill, Trait, Event log entry, Open thread, Action, AI call record.
3. **Effect and condition language** v1: stat change, money, health, affinity, condition (wound, curse), relationship change, NPC reaction, event trigger, plus conditions (location, NPC alive and nearby, item held, money, health, months left, age). Includes a point-cost function for trait balance. Skill building blocks are reserved names, implemented in M3.
4. Seeded RNG with named streams and dice helpers.
5. SQLite save store: migrations, versioned schemas, append-only event log, AI call log, atomic action commits keyed by action id.
6. Lore store: importer that validates entries (missing id, triggers pointing at nothing) with clear errors; lore version stamp; a small placeholder lore pack marked as non-canon.
7. Knowledge layer tables: canon, save state, player knowledge, NPC knowledge.
8. AI adapter: provider and model per job from config, JSON schema output, validation and retry, fallback to plain summary, cost tracking per call and per save, a per-save cost limit, and a seeded template-based mock provider.
9. Test harness: unit tests for each module, a replay test (same seed and actions give the same state), an idempotency test (retried action applies once), a prompt-prefix snapshot test.
10. README, `CHANGELOG.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`.

Playtest at M1 is a short walkthrough: run the test suite, import the lore pack, create a save, make a mock AI call, see the cost log. There is no game to play yet.

### M2 — Life loop (text only)

Goal: a 15–20 minute life that feels alive. Built in six internally tested steps, with one playtest gate at the end.

1. **Character creation.** Pick from lists or Random; describe-it creation through one AI call that returns bloodline, background and 2–4 traits in the effect language, checked against the point budget. Hidden bloodline traits stored but not revealed.
2. **Year engine and time budget.** Age up, 12-month budget, time costs per option, diminishing returns for repeats, multi-month activities carrying into the next year, the yearly AI call with summary plus first-level options for every category, pre-written outcomes for low-stakes options, plain-summary fallback.
3. **Categories and the chat-feed UI.** Top bar, story feed, 3–4 option buttons with tags, always-available write-your-own box, category buttons, Age up. Follow-up chains of 1–3 steps. Custom actions through intent parsing into the same resolver. Option refresh after every action.
4. **NPCs, places and memory.** Run start (decisions D19, D20): the player picks a starting realm, starts at age 0, and enters stats within a point budget or rolls them; the engine generates a home village plus 5 other villages or towns in that realm, and towns in the other realms too, from Dave's rule tables, seeded per run, while capitals are hand-written. Actions unlock with age, so a small child can't travel to another kingdom (D21). NPC and place records with stable ids; hand-written key NPCs (about 5–10 per region) plus ordinary NPCs generated per run on first entry to a region, rolled by the engine from Dave's tables (traits, backstory pieces, looks, occupations, stats) with a seeded roll, the AI writing only prose on top once the player meets them (decisions D16, D17: 10 per region to start, traits with real game effects, no AI call at creation, generated NPCs can rise to key NPCs); relationships with scores and labels, scene closing data returned by the final narration call (cheap-model fallback), NPC memories, open threads, yearly summaries merging into period summaries, the context builder with keyword and tag retrieval within the token budget.
5. **AI model per function (planned step, D30).** Approved, not yet scheduled. In Settings, choose the AI service and model for each function (yearly story, follow-ups, own actions, character from description, summaries, skill creation, big moments), from listed models only.
6. **World and direction.** Minimal scheduler for dated lore events and follow-ups from choices, the yearly chronicle, a simple tension value for pacing, personal ambitions with steps that tick only from saved facts.
7. **Death, saves and tuning.** Death from age, illness, accidents and risky actions; the epitaph; save and load; leak tests; the model bake-off on real APIs; a real-model playtest run to check pace and cost per life.

Acceptance for M2: all ten handover checks that apply so far pass (save and reload, determinism, no unapproved grants, idempotent retry, NPC knowledge, canon respected, plain-summary fallback, cost tracked within the limit), plus a full life played end to end with the mock and with a real model.

### M3 — Skills

Skill creation from free text for magic, martial and hybrid skills; the skill building blocks added to the effect language; the four attempt outcomes (success, weaker prototype, failure with side effect, research goal); skill book UI; usage log with context; first evolutions offered from varied use, with old versions kept; anti-farming rules. Key test: the same skill evolves differently under different use. First-spell scenes use the scene system from M2.

### M4 — Items and combat

Generated items with a rarity check and grant decision by the game; inventory actions (use, give, sell, examine); turn-based fight scenes resolved by rules with AI describing only results; lasting injuries; one owner-authored boss with fixed abilities, phases and weaknesses. Cheap model for routine rounds, mid model for start and end.

### M5 — World pressure

Full scheduler with lore events and the world deadline; key NPC progression rolled by rules with no AI call (about 20–50 NPCs per life); off-screen life events for NPCs; clue chains with eligible clues passed to the AI; discovery encyclopedia built from the player-knowledge layer; the full pacing director with phases.

### M6 — Playtest and tune

Sessions at 30 minutes, 1 hour and 3 hours. Tracked: repeated event types, boring years, cost per life against the limit, latency per Age up, and whether Dave wants another life. Output: a tuning list, fixed before M7.

### M7 — Depth

Breakthroughs, mastery milestones and transcendence with permanent costs; magic and martial ranks; artifacts with will, curse or history; titles with powers and obligations; factions and realms as records; climbing to and ruling a realm with the yearly realm menu and ruling style tracked from actions.

### M8 — Special zones

Dungeon mode as a reusable mode system: room-by-room movement, traps, loot, rests, detailed fights, time added back on exit. One owner-authored zone, such as the inverted sky castle, with its own rule bends and an appearance window.

### M9 — Presentation

Dave wants pictures throughout the game and one or two animated 3D models for bosses or key characters. Electron with Three.js handles both with no change of stack. Generated portraits at life stages and key-moment images, queued in the background with budget, cooldown and off switch; the gallery; Dave's 2D art with simple motion (breathing, floating, swaying); then one or two animated Meshy GLB models (for example an idle loop and an attack) played in a Three.js viewer, with a static image fallback. Humanoid models can use auto-rigging; multi-armed or vine-covered bosses need custom rigging, so the first animated model should be the simplest one. The UI reserves image slots in the top bar, story feed and character sheet from M2, so art drops in without UI rework.

### Systems without a milestone in the handover

| System | Proposed milestone | Reason |
| --- | --- | --- |
| Pacing director | Simple tension value in M2, full phases in M5 | The yearly call needs a phase from the start; the full director needs the scheduler |
| Emergent paths and their names | M3 | Paths are recognised mainly from skills created and used |
| Path-specific ranks for non-combat paths | M7 | Ranks sit alongside breakthroughs and titles |
| Magic and martial ranks | M7 | Ranks need breakthroughs and discoveries to be earned |
| World reaction to public feats | Witness tracking in M3, reactions in M7 | Who saw a cast must be logged from the first spell |
| Crafting paths (artificer, alchemist, scholar) | M7, reusing the M3 create-and-evolve system | Needs items and skills both in place |
| "Look up lore" tool mid-response | M5 | Most useful once clue chains gate what the player may know |
| Embeddings search | After M6, only if keyword retrieval misses too often | The handover says keywords and tags are enough to start |
| Batch API for summaries and image briefs | M5 for summaries, M9 for images | Only worth it once those jobs exist |
| Legacy after death | Not scheduled; finished lives kept in the save for later | The handover leaves this open for Dave |

### Future ideas from Dave (not designed)

Dave added these on 2026-12-16 as later ideas. None has a milestone or a design yet.

| Idea | Status |
| --- | --- |
| Academy or school system | Idea only |
| Military system | Idea only |
| Kingdom management, with buildings to manage | Idea only |

## Open questions for Dave

Questions marked **Blocking M1** must be answered before any code is written. **Before M2** questions can wait until M1 is reviewed. Each has a proposed default that applies if Dave agrees.

### Blocking M1

1. **Desktop framework.** Decided: Electron.
2. **Where the code lives.** A new private GitHub repository that Claude creates, or a folder on your computer? Default: a private GitHub repo, so every milestone is a reviewable pull request.
3. **Stack details.** Approve the pnpm monorepo, pure `engine` package, better-sqlite3 with Kysely, Vite, Vitest and electron-builder? Default: yes.
4. **Recorded AI responses.** Approve storing every AI response with its action id so replays and the determinism check work? Default: yes.
5. **One effect language** shared by traits, skills, items, titles and option conditions? Default: yes.
6. **Lore file format.** YAML front matter plus Markdown body per entry, instead of pure YAML? Default: yes, because long `full` and `secret` texts are easier to write in Markdown.
7. **Installer.** Is an unsigned installer fine for now (Windows shows an "unknown publisher" warning)? Default: yes, until you plan to distribute the game.

### Before M2

8. **Starting region.** Which region does M2 use, with which key locations and named NPCs? Or should M2 be built on marked placeholder lore while you write it?
9. **Core world summary.** The always-sent 2–4k token text: tone, laws of magic, main conflict, era. Needed for any real-model playtest.
10. **Character creation lists.** Bloodlines, backgrounds, birthplaces and starting traits. How many of each for M2?
11. **Starting age and early childhood.** Start at birth or later? Should ages 0–5 auto-advance with only a few choices? Which categories unlock at which age?
12. **World events for M2.** 3–5 dated events for the starting region, and is the world deadline needed in M2 or only in M5?
13. **Category names.** The handover lists the fifth category as Skills in one place and Magic in another. Which name? And should it stay hidden until M3, when skills exist? Default: "Skills", hidden until M3.
14. **Death before combat exists.** Is death in M2 from old age, illness, accidents and risky actions enough? Default: yes.
15. **Time costs.** Start with the handover's example table (talk free, ruins 2 weeks, research 1 month, travel 2 months, training 3 months, academy 6 months)? Default: yes, tuned in playtests.
16. **Real API budget for development.** Which providers do you have keys for, and is about $5–10 acceptable for the M2 model bake-off and real-model playtests? Mock stays the default.
17. **Yearly call latency.** If one yearly call is too slow even with streaming, may it be split into two parallel calls at somewhat higher cost? Default: try streaming first.
18. **Mid-M2 check-in.** Do you want an optional short playtest halfway through M2 (creation, Age up, categories), with the formal gate at the end? Default: yes.
19. **Authored ambitions.** Any owner-written ambitions for the starting region in M2? Default: AI-proposed minor ambitions only.

### Later

20. **Placement of unassigned systems.** Accept the proposed milestones for pacing, paths, ranks, world reactions and the others in the table above?
21. **Legacy.** Keep finished lives in the save so legacy can be added later without a migration? Default: yes.
22. **Cost limit per life.** The handover targets about $4 per 80-year life. What hard limit should the game enforce?
23. **Art earlier than M9?** The handover adds art only after the loop is fun. Should Dave's existing 2D images (portraits, bosses, places) appear as soon as M2's image slots exist, with generated images and 3D staying in M9? Default: yes for existing 2D art, since it costs nothing per life.
24. **Which boss or character gets the first animation**, and which animations (idle, attack, death)? Default: the simplest humanoid model first.

## Next step

Once Dave approves this roadmap and answers questions 1–7, Milestone 1 starts. It ends with a Windows installer that opens the app, a passing test suite and the project documents, then stops for Dave's review. No game code is written before that approval.
