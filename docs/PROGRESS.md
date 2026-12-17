# Development progress tracker

The one planning document (D62): status of every milestone, the full plan (merged from the roadmap doc), roadmap notes and what waits on the owner. Source: handover v0.2, "Milestones and acceptance checks". Build in order. A milestone does not start until the owner has played the previous one and approved it.

**Last updated:** 2026-12-17
**Current milestone:** 2 — Life loop (2a approved 2026-12-15; 2b in progress, PRs 3–11 merged, debug panel in review; Milestone 1 approved 2026-12-14).

### Status key

| Status | Meaning |
| --- | --- |
| ⬜ Not started | No work yet |
| 🟦 In progress | Being built |
| 🟨 Built, testing | Code written, tests not all passing yet |
| 🟩 Done | Implemented and tests pass |
| 🟪 Awaiting playtest | Milestone complete, waiting for the owner |
| ✅ Approved | Owner played it and signed off |
| ⛔ Blocked | Waiting on a decision or dependency (see Notes) |

---

## How each step is done (D29)

1. **Plan.** A short written plan of the step. Dave approves it before any code.
2. **Creative content.** Anything creative (names, traits, activities, places, values) goes to Dave first. Dave decides.
3. **Build and test.** One pull request per step, with unit and end-to-end tests.
4. **Windows build and playtest checklist.** A downloadable build plus a short list of what to try.
5. **Approval and merge.** Dave approves, then the pull request is merged. Only then does the next step start.

## Milestone overview

| # | Milestone | Status | Started | Built | Owner playtest | Approved | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Setup | ✅ Approved | 2026-12-14 | 2026-12-14 | 2026-12-14 | 2026-12-14 | 63 unit tests, 9 end-to-end checks |
| 2 | Life loop (text only) | 🟦 In progress | 2026-12-14 | | | | 2a, 2b interface, year card, scenes, childhood and realm options, reward icons, the foundation audit and youth and adult options merged |
| 2.5 | NPCs and relationships | ⬜ Design for review | | | | | NPCs, family, relationships, NPC memory, living world, People tab (D37) |
| 3 | Skills | ⬜ Not started | | | | | Needs schools of magic from owner |
| 4 | Items and combat | ⬜ Not started | | | | | Needs one boss's lore from owner |
| 5a | Society: crime, work and reputation | ⬜ Not started | | | | | Split from 5 (D68); crime is high priority |
| 5b | World pressure | ⬜ Not started | | | | | Needs world deadline and central mystery |
| 6 | Playtest and tune | ⬜ Not started | | | | | |
| 7 | Depth | ⬜ Not started | | | | | |
| 8 | Special zones | ⬜ Not started | | | | | Needs one zone's layout and rules |
| 9 | Presentation | ⬜ Not started | | | | | Needs art assets and licence check |

---

## The plan (merged from the roadmap doc)

This section is the full implementation roadmap, moved here on 2026-12-16 so that this tracker is the one planning document (Dave). It keeps the roadmap's text as written on 2026-12-14, with later notes marked **Now:** where a decision has since changed or answered it. The decision log (`docs/DECISIONS.md`) records every decision.

### Summary

The plan follows the handover's nine milestones in order, with a playtest gate after each one. Milestone 1 (Setup) and Milestone 2 (Life loop) are planned in detail; later milestones are planned at the level needed to protect them now. Nothing is built until Dave approves this roadmap and answers the questions marked Blocking M1.

The game is built as a standalone Windows desktop application. The shell is Electron, approved by Dave, because it keeps the handover's TypeScript, React, Node and SQLite stack unchanged.

Three findings shape the plan:
- One shared rules vocabulary must exist before Milestone 2. Traits (M2), skills (M3), items (M4), titles and artifacts (M7) all "use the same building blocks". If traits get their own ad-hoc format in M2, M3 forces a rewrite. The plan designs a single effect and condition language in M1.
- Milestone 2 is most of the game's skeleton. It holds character creation two ways, the year engine, time budget, categories, follow-up chains, custom actions, NPCs, places, scene closing, memory, scheduler, chronicle, ambitions, death and save/load. The plan splits it into six internally tested steps with one playtest gate at the end.
- Milestone 2 needs Dave's lore to feel real. One starting region, the core world summary, backgrounds and trait lists are inputs, not things Claude should invent. The plan uses clearly marked placeholder lore so building is never blocked, but the M2 playtest is only meaningful with real lore.

Several systems in the handover have no milestone (pacing director, emergent paths, ranks, world reaction to public feats, leak tests). The milestone plan proposes a home for each, for Dave to confirm.

**Now:** the roadmap was approved and Milestone 1 started on 2026-12-14; the status of each milestone is in the overview above.

### Technical dependencies

The effect language is the one piece that every later feature depends on, so it is built first and kept small and closed.

The dependencies that drive the build order:
- Effect and condition language → traits, skills, items, titles, option checks. Traits need stat changes, affinities, conditions, NPC reactions and event triggers. Spells need damage, heal, move or pull, shield, sense, construct, transform, bind and curse. Option dependencies ("father alive and nearby", "costs 20 gold") are conditions in the same language. One interpreter serves all of them.
- Knowledge layers → scene closer, NPC memory, clue chains, encyclopedia, leak safety. The handover puts clue chains and the encyclopedia in M5, but canon, player knowledge and NPC knowledge must be separate tables from M2. Otherwise M2's NPC records and scene closer store knowledge in a shape M5 can't use.
- Recorded AI responses → determinism. The acceptance check "same seed and actions give the same mechanical results" only holds if AI outputs that feed state (generated options, new NPCs, items) are stored and replayed. Every AI response is saved against the action id that caused it.
- NPC record → NPC progression. Key NPCs share the character core (stats, traits, skills, titles) so M5 can roll their yearly progress with the same rules as the player.
- Lore importer and token counting → context builder. Retrieval and the 10–15k token budget can't be tuned until real lore entries exist and tokens are counted consistently.
- Time budget → every action. Every option carries a month cost, and multi-month activities persist across Age up, so the resolver and year engine are built together.
- Scheduler → chronicle, pacing, world deadline. The minimal M2 scheduler must already use the data shape of the full M5 scheduler (dated lore events plus follow-ups from choices).

Module layers (the roadmap's diagram): `shared` (schemas, the effect language, seeded dice) is used by `engine` (pure rules), which is used by `core` (saves, lore, AI, the game service), which is used by the desktop app. The effect language is the highlighted piece every later feature depends on.

### Architectural risks and mitigations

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
| Provider refuses or softens dark content | Blood magic, violence and death are core to the tone | A short model bake-off at the end of M2 using the pig-blood scenario, across 3–4 models, before locking model choices. **Now (2026-12-16):** Dave has played on the ChatGPT API and the tone held up; speed and cost per life are still to be measured at the end of M2 | M2 |
| Save and lore schemas change over 9 milestones | Old saves stop loading | Versioned schemas, SQL migrations from day one, lore version stamped on each save, a test that loads a save from every previous milestone. **Now (2026-12-16):** parked by Dave while we only test; see "Save fix (parked)" in Dave's roadmap notes | M1 |
| M2 scope is very large | Too much to test at once; hard to find what broke | Six internal steps, each with its own tests, behind one playtest gate | M2 |
| Lore isn't written yet | Retrieval, pacing and tone can't be tuned against placeholder text | Clearly marked placeholder lore pack so building isn't blocked; real starting-region lore needed before the M2 playtest | M2 |
| API keys exposed in a desktop app | With no separate server, keys live on the player's own machine; a careless setup puts them in the UI process or a plain file | Keys only in the main process, encrypted with Windows DPAPI via safeStorage, never sent over IPC to the window; window sandboxed with context isolation | M1 |
| Native SQLite module fails to build or load | better-sqlite3 is compiled code that must match Electron's Node version | Rebuild for Electron in the packaging step, run tests inside Electron in CI, and pin versions | M1 |
| Windows SmartScreen warns on the installer | Unsigned apps show an "unknown publisher" warning; fine for personal use, a problem if the game is ever sold | Ship unsigned for personal builds; decide on a code-signing certificate only if the game is distributed | M1 |

### Milestone plan

Each milestone ends with a playable build, passing tests, an updated README, changelog, decision log and progress tracker, and a stop for Dave's playtest. The mock AI provider is the default everywhere; real API calls are opt-in per run.

#### Stack details (approved: D8, D9, D10)

The game ships as a standalone Windows desktop application, not a browser game (Dave's decision, Dec 14). The handover's TypeScript, React, Node, SQLite and Zod choices still hold. The shell is Electron (approved by Dave on Dec 14), because it keeps that stack unchanged. There is no third-party game engine such as Unity or Godot: the game's engine is the project's own TypeScript rules package, `engine`, and Three.js joins only in M9 for 3D models.

| Option | What changes from the handover stack | Main trade-off |
| --- | --- | --- |
| Electron (chosen) | Nothing: React renders the window, the Node backend runs in Electron's main process, better-sqlite3 works as is | Larger installer (about 100 MB) and more memory, irrelevant for a single-player text game |
| Tauri | React stays; the Node backend must run as a bundled sidecar process or be rewritten in Rust | Small installer, but two runtimes or a second language for the core engine |
| Native .NET (WPF, WinUI, Avalonia) | Everything is rewritten in C#; shared Zod schemas are lost | Most "native" feel, but drops "TypeScript everywhere" |

The stack inside Electron:
- A pnpm monorepo with four packages: shared (schemas, effect language, RNG), engine (pure deterministic rules, no I/O, no AI), app-main (Electron main process: SQLite through better-sqlite3 and Kysely, the AI adapter, the lore importer), app-ui (React with Vite, rendered in the window).
- The UI talks to the main process only through a narrow, typed IPC bridge. The window has no Node access and never sees API keys.
- API keys are entered once in a settings screen and stored encrypted with Windows' own credential protection (Electron safeStorage, which uses DPAPI). No .env file ships with the game; a git-ignored .env is used only in development.
- Saves live in the user's AppData folder; lore ships inside the app as read-only files, with a dev setting to load lore from the repository folder so Dave can edit and re-import without rebuilding.
- A lore/ folder with one file per entry: YAML front matter for the structured fields and a Markdown body for the long full and secret text.
- Vitest for unit and integration tests; Playwright, which can drive Electron, for a few end-to-end tests from M2.
- electron-builder produces a Windows installer (and a portable .exe) from CI from M1 onward.

**Now:** the packages are `shared`, `engine`, `core` and `apps/desktop`, and Kysely was dropped for plain prepared SQL (D10).

#### M1 — Setup (plan)

Goal: a foundation that every later system can rely on, with no gameplay yet.
- Repository, monorepo layout, lint, formatting, CI running tests on every push. An Electron shell that opens a window, the IPC bridge, and a Windows installer built by CI, so every milestone is played from a real install.
- Shared schemas for Character, NPC, Place, Item, Skill, Trait, Event log entry, Open thread, Action, AI call record.
- Effect and condition language v1: stat change, money, health, affinity, condition (wound, curse), relationship change, NPC reaction, event trigger, plus conditions (location, NPC alive and nearby, item held, money, health, months left, age). Includes a point-cost function for trait balance. Skill building blocks are reserved names, implemented in M3.
- Seeded RNG with named streams and dice helpers.
- SQLite save store: migrations, versioned schemas, append-only event log, AI call log, atomic action commits keyed by action id.
- Lore store: importer that validates entries (missing id, triggers pointing at nothing) with clear errors; lore version stamp; a small placeholder lore pack marked as non-canon.
- Knowledge layer tables: canon, save state, player knowledge, NPC knowledge.
- AI adapter: provider and model per job from config, JSON schema output, validation and retry, fallback to plain summary, cost tracking per call and per save, a per-save cost limit, and a seeded template-based mock provider.
- Test harness: unit tests for each module, a replay test (same seed and actions give the same state), an idempotency test (retried action applies once), a prompt-prefix snapshot test.
- README, CHANGELOG.md, docs/DECISIONS.md, docs/PROGRESS.md.

Playtest at M1 is a short walkthrough: run the test suite, import the lore pack, create a save, make a mock AI call, see the cost log. There is no game to play yet.

#### M2 — Life loop (text only) (plan)

Goal: a 15–20 minute life that feels alive. Built in six internally tested steps, with one playtest gate at the end.
- Character creation. Pick from lists or Random; describe-it creation through one AI call that returns bloodline, background and 2–4 traits in the effect language, checked against the point budget. Hidden bloodline traits stored but not revealed.
- Year engine and time budget. Age up, 12-month budget, time costs per option, diminishing returns for repeats, multi-month activities carrying into the next year, the yearly AI call with summary plus first-level options for every category, pre-written outcomes for low-stakes options, plain-summary fallback.
- Categories and the chat-feed UI. Top bar, story feed, 3–4 option buttons with tags, always-available write-your-own box, category buttons, Age up. Follow-up chains of 1–3 steps. Custom actions through intent parsing into the same resolver. Option refresh after every action.
- NPCs, places and memory. Run start (decisions D19, D20): the player picks a starting realm, starts at age 0, and enters stats within a point budget or rolls them; the engine generates a home village plus 5 other villages or towns in that realm, and towns in the other realms too, from Dave's rule tables, seeded per run, while capitals are hand-written. Actions unlock with age, so a small child can't travel to another kingdom (D21). NPC and place records with stable ids; hand-written key NPCs (about 5–10 per region) plus ordinary NPCs generated per run on first entry to a region, rolled by the engine from Dave's tables (traits, backstory pieces, looks, occupations, stats) with a seeded roll, the AI writing only prose on top once the player meets them (decisions D16, D17: 10 per region to start, traits with real game effects, no AI call at creation, generated NPCs can rise to key NPCs); relationships with scores and labels, scene closing data returned by the final narration call (cheap-model fallback), NPC memories, open threads, yearly summaries merging into period summaries, the context builder with keyword and tag retrieval within the token budget.
- AI model per function (planned step, D30). Approved, not yet scheduled. In Settings, choose the AI service and model for each function (yearly story, follow-ups, own actions, character from description, summaries, skill creation, big moments), from listed models only.
- World and direction. Minimal scheduler for dated lore events and follow-ups from choices, the yearly chronicle, a simple tension value for pacing, personal ambitions with steps that tick only from saved facts.
- Death, saves and tuning. Death from age, illness, accidents and risky actions; the epitaph; save and load; leak tests; the model bake-off on real APIs; a real-model playtest run to check pace and cost per life.

Acceptance for M2: all ten handover checks that apply so far pass (save and reload, determinism, no unapproved grants, idempotent retry, NPC knowledge, canon respected, plain-summary fallback, cost tracked within the limit), plus a full life played end to end with the mock and with a real model.

**Now:** Milestone 2 was split into 2a (birth and first years) and 2b (interface, year card, year scenes and options). NPCs, relationships and memory moved to their own Milestone 2.5 (D37). The yearly sub-options became the year card (D31) and year scenes (D34). The AI model per function was built in playtest round 1 (D41).

#### M3 — Skills (plan)

Skill creation from free text for magic, martial and hybrid skills; the skill building blocks added to the effect language; the four attempt outcomes (success, weaker prototype, failure with side effect, research goal); skill book UI; usage log with context; first evolutions offered from varied use, with old versions kept; anti-farming rules. Key test: the same skill evolves differently under different use. First-spell scenes use the scene system from M2.

#### M4 — Items and combat (plan)

Generated items with a rarity check and grant decision by the game; inventory actions (use, give, sell, examine); turn-based fight scenes resolved by rules with AI describing only results; lasting injuries; one owner-authored boss with fixed abilities, phases and weaknesses. Cheap model for routine rounds, mid model for start and end.

#### M5 — World pressure (plan)

**Now:** Milestone 5 is split in two (D68, Dave 2026-12-17): 5a Society (crime and law, career and property, reputation) comes first, then 5b World pressure (everything below, plus the faith system).

Full scheduler with lore events and the world deadline; key NPC progression rolled by rules with no AI call (about 20–50 NPCs per life); off-screen life events for NPCs; clue chains with eligible clues passed to the AI; discovery encyclopedia built from the player-knowledge layer; the full pacing director with phases.

#### M6 — Playtest and tune (plan)

Sessions at 30 minutes, 1 hour and 3 hours. Tracked: repeated event types, boring years, cost per life against the limit, latency per Age up, and whether Dave wants another life. Output: a tuning list, fixed before M7.

#### M7 — Depth (plan)

Breakthroughs, mastery milestones and transcendence with permanent costs; magic and martial ranks; artifacts with will, curse or history; titles with powers and obligations; factions and realms as records; climbing to and ruling a realm with the yearly realm menu and ruling style tracked from actions.

#### M8 — Special zones (plan)

Dungeon mode as a reusable mode system: room-by-room movement, traps, loot, rests, detailed fights, time added back on exit. One owner-authored zone, such as the inverted sky castle, with its own rule bends and an appearance window.

#### M9 — Presentation (plan)

Dave wants pictures throughout the game and one or two animated 3D models for bosses or key characters. Electron with Three.js handles both with no change of stack. Generated portraits at life stages and key-moment images, queued in the background with budget, cooldown and off switch; the gallery; Dave's 2D art with simple motion (breathing, floating, swaying); then one or two animated Meshy GLB models (for example an idle loop and an attack) played in a Three.js viewer, with a static image fallback. Humanoid models can use auto-rigging; multi-armed or vine-covered bosses need custom rigging, so the first animated model should be the simplest one. The UI reserves image slots in the top bar, story feed and character sheet from M2, so art drops in without UI rework.

#### Systems without a milestone in the handover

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

Dave's later ideas (academy, military, kingdom management) are in "Roadmap notes from Dave" above.

### Open questions from the roadmap

Questions marked Blocking M1 must be answered before any code is written. Before M2 questions can wait until M1 is reviewed. Each has a proposed default that applies if Dave agrees.

#### Blocking M1

- Desktop framework. Decided: Electron.
- Where the code lives. A new private GitHub repository that Claude creates, or a folder on your computer? Default: a private GitHub repo, so every milestone is a reviewable pull request.
- Stack details. Approve the pnpm monorepo, pure engine package, better-sqlite3 with Kysely, Vite, Vitest and electron-builder? Default: yes.
- Recorded AI responses. Approve storing every AI response with its action id so replays and the determinism check work? Default: yes.
- One effect language shared by traits, skills, items, titles and option conditions? Default: yes.
- Lore file format. YAML front matter plus Markdown body per entry, instead of pure YAML? Default: yes, because long full and secret texts are easier to write in Markdown.
- Installer. Is an unsigned installer fine for now (Windows shows an "unknown publisher" warning)? Default: yes, until you plan to distribute the game.

**Now:** all answered on 2026-12-14: a private GitHub repository, the stack (D10), recorded AI responses (D12), one effect language (D11), the lore format (D13), an unsigned installer (D14).

#### Before M2

- Starting region. Which region does M2 use, with which key locations and named NPCs? Or should M2 be built on marked placeholder lore while you write it?
- Core world summary. The always-sent 2–4k token text: tone, laws of magic, main conflict, era. Needed for any real-model playtest.
- Character creation lists. Bloodlines, backgrounds, birthplaces and starting traits. How many of each for M2?
- Starting age and early childhood. Start at birth or later? Should ages 0–5 auto-advance with only a few choices? Which categories unlock at which age?
- World events for M2. 3–5 dated events for the starting region, and is the world deadline needed in M2 or only in M5?
- Category names. The handover lists the fifth category as Skills in one place and Magic in another. Which name? And should it stay hidden until M3, when skills exist? Default: "Skills", hidden until M3.
- Death before combat exists. Is death in M2 from old age, illness, accidents and risky actions enough? Default: yes.
- Time costs. Start with the handover's example table (talk free, ruins 2 weeks, research 1 month, travel 2 months, training 3 months, academy 6 months)? Default: yes, tuned in playtests.
- Real API budget for development. Which providers do you have keys for, and is about $5–10 acceptable for the M2 model bake-off and real-model playtests? Mock stays the default.
- Yearly call latency. If one yearly call is too slow even with streaming, may it be split into two parallel calls at somewhat higher cost? Default: try streaming first.
- Mid-M2 check-in. Do you want an optional short playtest halfway through M2 (creation, Age up, categories), with the formal gate at the end? Default: yes.
- Authored ambitions. Any owner-written ambitions for the starting region in M2? Default: AI-proposed minor ambitions only.

**Now:** starting age 0 (D19), backgrounds and bloodlines (D26, D27), the core world summary is Dave's Ejdrad entry (D54), the year card replaced the category names question (D31), model per function (D30, D41). Still open: the starting region, world events, the API budget per life (see "Waiting on the owner").

#### Later

- Placement of unassigned systems. Accept the proposed milestones for pacing, paths, ranks, world reactions and the others in the table above?
- Legacy. Keep finished lives in the save so legacy can be added later without a migration? Default: yes.
- Cost limit per life. The handover targets about $4 per 80-year life. What hard limit should the game enforce?
- Art earlier than M9? The handover adds art only after the loop is fun. Should Dave's existing 2D images (portraits, bosses, places) appear as soon as M2's image slots exist, with generated images and 3D staying in M9? Default: yes for existing 2D art, since it costs nothing per life.
- Which boss or character gets the first animation, and which animations (idle, attack, death)? Default: the simplest humanoid model first.

**Now:** still open. The game already enforces a cost limit per save (default $5) until Dave sets the final number.

#### The roadmap's first next step

Once Dave approves this roadmap and answers questions 1–7, Milestone 1 starts. It ends with a Windows installer that opens the app, a passing test suite and the project documents, then stops for Dave's review. No game code is written before that approval.

**Now:** done. Milestone 1 was approved on 2026-12-14.

---

## Milestone 1 — Setup

Goal: a working foundation with no gameplay yet.

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Repository and project structure | 🟩 | CI | pnpm monorepo (D10) |
| Electron desktop app shell that launches the UI and backend | 🟩 | e2e | Sandboxed window, typed IPC bridge |
| Windows installer build | 🟩 | CI on Windows | NSIS installer + portable exe, unsigned (D14) |
| Shared schemas (Zod) for core records | 🟩 | schemas.test | Plus the effect language (D11) |
| SQLite save store with migrations and versioned schemas | 🟩 | store.test | |
| AI adapter (provider and model per job, JSON schemas, retries, cost tracking) | 🟩 | ai.test | Anthropic provider not yet called live (M2 bake-off) |
| Mock AI provider (default) | 🟩 | ai.test | |
| Validator for AI responses | 🟩 | ai.test | Schema + unknown-id checks |
| Seeded random number generator | 🟩 | rng.test | |
| Lore importer (YAML/Markdown, rejects broken entries) | 🟩 | lore.test | Placeholder lore only |
| Test harness | 🟩 | | Vitest + Playwright e2e |
| README (quick start, configuration) | 🟩 | | |

## Milestone 2 — Life loop (text only)

Goal: a 15–20 minute life that feels alive.

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Character creation: pick from lists or Random | 🟨 | life.test, m2.test, e2e | Realm and attributes (points or roll); bloodline and background rolled at birth |
| Character creation: free description to bloodline, background, 2–4 traits | ⬜ | | |
| Trait records with point budget (upside and downside) | ⬜ | | |
| Age up and yearly AI call (summary + sub-options, structured JSON) | 🟨 | life.test | Yearly story done; AI-written sub-options next |
| Fixed categories with generated sub-options and option tags | 🟨 | m2.test | Engine categories: rest, train, work, travel, with age gates |
| Follow-up chains (1–3 steps) | 🟩 | scenes.test | Leads: 1–3 step follow-ups found in scenes, shown on the next card (D48, D59) |
| Custom free-text actions (intent parsing, same rules as buttons) | ⬜ | | |
| Action pipeline: intent, validate, resolve and save, narrate | ⬜ | | |
| Action ids so retries never apply twice | 🟩 | store.test | From M1 |
| Plain-summary fallback when AI fails | 🟩 | life.test | |
| Monthly time budget (12 months, diminishing returns) | 🟩 | actions.test, e2e | |
| Activities that cross into the next year | ⬜ | | |
| Option dependency checks and refresh | 🟨 | m2.test | Age and time checks |
| Scene closer (summary, facts, threads, importance) | ⬜ | | Relationship changes moved to Milestone 2.5 |
| NPC records, relationships, NPC memories, generated regional NPCs | ➡️ | | Moved to Milestone 2.5 |
| Place records (key and generated) | 🟩 | m2.test, life.test | Capitals from lore, settlements generated per run (D20) |
| Event log (append-only) and layered summaries | 🟨 | importance.test, debug.test, e2e | Every action's line is scored 1–10 by the engine with its reasons (D66), shown in the debug panel. Layered summaries are not built |
| Open threads | ⬜ | | |
| Context builder with token budget and prompt-cache ordering | ⬜ | | |
| Minimal world scheduler and yearly chronicle | ⬜ | | |
| Personal ambitions (steps ticked only by saved facts) | ⬜ | | |
| Save and load | 🟩 | store.test, e2e | Every action saves at once; the title screen lists saved lives to continue |
| Death and epitaph | 🟨 | ageing.test, importance.test, actions.test, debug.test, e2e | Designed with Dave (D65). Step 1, event log importance (D66), and step 2, ageing and the life ending for good (D67), built. The death screen and the epitaph come in step 3 |
| Debug panel for playtesting (F9) | 🟩 | debug.test, e2e | D63: set age (quiet years), health, gold, months, attributes, path ranks, standing, place, flags, conditions; kill; play any option now; reveal mode. Playtest builds only; marks the life "debug used" |
| One starting region from the lore | ⬜ | | Owner lore needed |
| Chat-style story feed UI with top bar, category buttons, Age up, option buttons | 🟩 | e2e | Dave's mockup layout (2b step 1, merged in PR 3) |

### 2b step 2: the year card (D31, D32)

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| Year card after each Age Up: 5 best matches + 1 wildcard, one free pick | 🟩 | unit, e2e | Merged in PR 4 |
| Paths with growth, fading and rank bonuses; path weights (no classes) | 🟩 | unit | Mercenary-to-priest switch tested |
| Standing: social rank, memberships, renown and name per realm | 🟩 | unit | Membership rank names are placeholders |
| 40 options (batch 1) + 20 childhood (batch 2) + 45 childhood (batch 3): 105 in all | 🟩 | lore check, unit, e2e | All approved by Dave; every path is the main path of exactly 6 childhood options (D50). Merged in PR 5 |
| Realm childhoods (batch 4): `needs.realms` plus 3 options per realm, 120 in all | 🟩 | lore check, unit, e2e | Approved by Dave (D55); playtested and merged in PR 8 |
| Reward icons on the year card (knowledge, lead, item) | 🟩 | unit, e2e | Approved by Dave (D56); rewards made reachable (D58), follow-ups fixed (D59); playtested and merged in PR 8 |
| Youth and adult options (batch 5): 44 options for 14+, 164 in all | 🟩 | lore check, unit, e2e | Approved by Dave (D60); every path is the main path of 6 adult options. Card tuning with it, chosen by Dave (D61). Playtested and merged in PR 10 |
| Background head starts | 🟩 | unit | D40 |

### 2b: year scenes and the scene package (D34-D49, D51, D52)

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| Year scenes: 9 templates, beats, free-text replies, AI reads intent, engine rolls (D34, D36) | 🟩 | unit, e2e | Fights are one check until Milestone 4 (D35, D42) |
| Odds before you roll, Rethink, roll at once (D44) | 🟩 | unit, e2e | |
| Certain acts (D45) | 🟩 | unit | Refused on fight beats and against a foe; earn no aims (D54, B1) |
| Scene sizes, rewards shaped by play, leads, momentum, knowledge, inventory (D46-D48, D51) | 🟩 | unit, e2e | Big scenes use every beat their template has; longer big scenes come later (D54, B2) |
| Training works about 80% of the time (D49) | 🟩 | unit | Bands in `lore/rules.yaml` |
| AI model per function (D30, D41) | 🟩 | unit, e2e | Built in playtest round 1 |
| Narrator voice v3 (D52) | 🟩 | prompt snapshot | |

### Foundation audit (D54), merged (PR 7)

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| The window cannot send scene actions straight to the engine (A1) | 🟩 | foundation.test | |
| Crash- and retry-safe scenes; one narration at a time (A2) | 🟩 | foundation.test | |
| The app starts with a broken key or settings file (A3) | 🟩 | settings.test | |
| CI on pull requests, lore Markdown checked, format check (A4) | 🟩 | CI | |
| Big files split: play screen, title/new life/settings, scene rules, game service, styles (A5) | 🟩 | all, e2e | No behaviour change; 300-life balance run identical |
| Rule numbers moved into the lore files with the same values (A6) | 🟩 | all, balance | |
| Lint guards for package layers and bridge channels (A8) | 🟩 | lint | |
| Docs rule: CI checks a game change updates the changelog; PR template (D53) | 🟩 | CI | |
| World core is Dave's Ejdrad entry (B3); wounds 5% (B4); `scene_narration` job (B6) | 🟩 | unit | |

### Scene replies move the story forward (D57), merged in PR 8

Dave, playtest 2026-12-16: suggested replies circled the problem instead of moving the story on.

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| Every beat gets the scene goal (the option or lead step); beat labels only shape the moment | 🟩 | scenes.test | A lead like the sealed door no longer narrates "a lesson" |
| Every beat must change the situation: progress, a clue, a new obstacle, someone stepping in, or a price | 🟩 | scenes.test | |
| Suggested replies are concrete actions toward the goal, each a different route forward, never a manner alone | 🟩 | scenes.test | Offline placeholder suggestions are unchanged |

### To-do from the audit (Part C, the childhood options PR)

| Item | Status | Where |
|---|---|---|
| A lead's payoff teaches only that lead's knowledge (D51) | ✅ Done | PR 5 (166def1) |
| D50 wording on the 45 options and 6 retags; proposal added as `docs/content/year-options-batch-03-childhood.md` | ✅ Done | PR 5 |
| Engine facts and the plain fallback in first person, to match narrator v3 | ✅ Done | PR 5 |
| The scene hint uses its own random stream | ✅ Done | PR 5. Saves from before PR 5 still fail the replay check (rule changes); fine for test builds |
| Offline reading needs a real question word to pursue a hint, not a bare "?" | ✅ Done | PR 5 |
| PROGRESS updated for the new options | ✅ Done | PR 5 and this audit |
| A certain act could learn the hint with no roll | ✅ Done | Audit B1 |
| "You die." and some action lines are still second person | 🟨 Partly | The death line is now third person ("Ilse dies.", D67, text in rules.yaml). Other action lines still to do, with Dave's OK on the text |

### Death and epitaph (D65), in three steps

Design: `docs/design/lifespan-and-ageing.md` and `docs/design/death-and-epitaph.md`.

| Step | Status | Tests | Notes |
|---|---|---|---|
| 1. Event log importance: each line scored 1–10 by rules in `rules.yaml`, with reasons; Event log section in the debug panel | 🟩 | importance.test, debug.test, e2e | D66. Merged in PR 14 |
| 2. Death: body age and strain, lifespan modifiers, old-age warnings, the life really ends, the death record | 🟨 | ageing.test, actions.test, debug.test, e2e | D67. Merged in PR 16. Bloodline ageing speeds wait for Dave (see Waiting on the owner). Real-play balance sim (150 lives, working every year from 10): deaths at 61 / 68 / 73. Playtest round 1 fixes: earlier warnings, frailty |
| 3. Death screen and epitaph: headstone line, epithet, chronicle paragraph, hidden traits revealed, facts panel, deathbed scene, no-AI fallback | ⬜ | | Dave writes the epithet table, fallback wording and deathbed choices first |

### Known issues (reported by Dave)

| Issue | Cause | Status |
|---|---|---|
| A new life starts at 80% health (Dave, 2026-12-16) | `startingHealth: 80` in `lore/rules.yaml`, a Milestone 1 placeholder never revisited; max health is 100. `createInitialState` (`packages/engine/src/state.ts`) copies it as the newborn's health. | ✅ Fixed: Dave chose 100, so newborns start at full health |

### Roadmap notes from Dave (not in the current step)

| Note | Goes with | Details |
|---|---|---|
| Family situation at birth | Milestone 2.5b (Family) | Choose or roll how you were born and raised: with both parents, one parent, orphanage, raised by the temple and so on. Year-card options then check it, e.g. "Follow a parent at work", "Listen to bedtime stories", "Help at home", "Help in the kitchen" and "Tend the family animals" need a family; an orphan gets orphanage options instead. Backgrounds like Temple Orphan and War Orphan should set it. |
| "Make a friend" and other people options | Milestone 2.5 (NPCs and relationships) | Revisit when relationships and NPCs exist, so the option creates or deepens a real relationship with a named NPC instead of only raising Charisma. Same for "Court someone". |
| Village variety (first content batch after the year-card playtest) | Done: batches 3 to 5 | Faith now wins 10% of simulated lives (was 64%). Original note: Dave sees today's 60 options as a test set and wants many more. Faith wins 58% of simulated lives because villages only have a tavern, temple, wilds and road. Draft more village spots (a smithy and market tested: faith 41%) and more village options for craft, trade, warrior and wilds, for Dave to approve. |
| World events | Later milestone (not built) | Dave, 2026-12-16: things happen in the world on their own (a war, a plague, a new ruler) and show up in the story and on the year card. |
| Returning consequences | Later milestone (not built) | Dave, 2026-12-16: what you did years ago comes back (a rival you made, a debt, a favour owed, a crime someone saw). Builds on story hooks and leads. |
| Rewards for path ranks | Step after the year-card playtest | Approved: some year-card options only appear past a certain rank in a path (rank-gated options). Not decided: capstone perks and titles. Dave's concern is that fixed per-path perks and titles don't fit custom hybrid builds. Idea to design then: titles and perks come from the blend of the character's top 2-3 weighted paths, built from parts, so 13 paths don't need 78 hand-written combinations. |
| Academy and army options leave the card | When the academy and military systems are built | Dave, 2026-12-16: the year-card options about the academy and the army move into those systems. Each option removed gets a replacement on the same main path, so the 6-per-path balance holds (D60). |
| Academy or school system | Later milestone (not built) | Dave, 2026-12-16: idea only, no design yet. |
| Military system | Later milestone (not built) | Dave, 2026-12-16: idea only, no design yet. |
| Kingdom management with buildings | Later milestone (not built) | Dave, 2026-12-16: a system for managing a kingdom and its buildings. Idea only, no design yet. |
| Save fix (parked) | Before outside players or long test lives | Dave, 2026-12-16: saves may break after updates while we only test. The plan for later: stamp each action with a fingerprint of the rules it was played under, checkpoint the state when the rules change so "Check save integrity" replays only from the last checkpoint (today it reports FAILED for any life older than a rule change, though the life itself is fine), a chain of save-format upgrades run on load, and a library of saves from older builds that CI opens every run. |
| Successor in the same world | Later milestone (not built) | Dave, 2026-12-16: after a death, start a new character in the same world, where the old one is history (a grave, a legend NPCs remember). Death records (D65 step 2) are kept separate from the world so this can be added without a rebuild. |
| Deaths with lasting effects | Milestone 2.5 and later | Dave, 2026-12-16: when a character dies, especially a powerful one, the world reacts (heirs, a grave as a place, rumours, a faction losing its leader). Builds on the death record. |
| NPC lifespans | Milestone 2.5e (living world) | NPCs age with the same body-age function as the player; powerful characters can live 150 years or more (D65). |
| Illness as a cause of death | Illness and injury outside combat (Milestone 4, see "Missing base systems" below) | Left out of D65 because without an illness system it would be random dice. |
| Lost limbs and lasting injuries with effects | Milestone 4 (lasting injuries) | Dave, 2026-12-16 playtest: cutting off a leg in a scene should be a real lasting injury with effects. Today only a disaster roll gives a lasting wound, and what the player writes is only an attempt. |
| Debug panel: traits | When traits exist in the game | The debug panel (D63) has no trait section because no traits exist yet. Add one with the system that adds traits. |
| Traits in three tiers | Milestone 2 (seeds), then later steps | Dave, 2026-12-16: no full trait set at birth. (1) **Seeds:** you choose 2 small seed traits at creation (or Roll); each has an upside, a downside and 1-2 themes, and the game counts how you use them. (2) **Awakening:** a seed that has been used enough evolves; the AI proposes branches from the fixed effect list, the engine checks the budget, you pick. Each branch belongs to a god; only gods your play leaned toward are open, the rest are dimmed with a hint, and the Unfinished God's branch appears only after you touch its themes. You may hold a seed to wait for a better branch. (3) **Sovereign:** rare, late; the trait resonates with its god (with breakthroughs, Milestone 7). Traits stay passive; active powers are skills. Design doc: [Traits: seeds, evolution and the gods](https://claude.ai/artifact/46m6rf6jRe848PVgzbWCuo). Seed list is Dave's to write. |
| Gods' ideals and themes | Before trait awakening | Each god gets one core ideal and about 5 themes (draft in the design doc, not canon). The Unfinished God holds everything people don't want, the things the gods were made to end: war and bloodshed, death, hunger and famine, plague, ruin, hollowness (Dave, 2026-12-16). A trait built on bloodshed and fighting for its own sake leads to the Unfinished God; fighting to protect leads to the Walking Cathedral. |
| Faith system | Before the Sovereign trait tier | Dave, 2026-12-16: which god you serve; joining, leaving, turning and renouncing; temples and priests reacting; blessings. A trait that resonates with a god you don't serve gives the choice to stay loyal (weaker), turn (traitor to your old faith) or hold both in secret (heretic). A trait's god can only change through a big story moment, at a cost. Come back to the traits design doc and thread when this is built. |
| Godless lives (Unbound) | With the faith system | Dave, 2026-12-16: a life with no god must be possible. Godless traits evolve along their own Unbound branches instead of god branches: unique, but with no temple support. How you become godless is open (Dave decides). |
| Earned traits | Later (not built) | Traits gained from how you lived (years of fighting give *Scarred*). Left out of the trait steps for now (Dave). |
| Strain testing with Midas | When Midas (Sovereign) is built | Dave, 2026-12-17: Midas makes abilities cost no essence or stamina, so magical strain is the only limit left. Playtest strain hard when Midas is in the game, so it can't become endless casting. |
| Exclusions between powers | Milestone 3 (skills) and the faith system | Dave, 2026-12-17: make real exclusions happen (for example holy magic versus necromancy, opposing affinities, rival gods' blessings), so choices close doors and Adam (Sovereign) has something to break. |
| Races and peoples | Later milestone (not built) | Dave, 2026-12-17: a system for races or peoples, needed for Lilith (Sovereign), whose infection creates a new people descended from the player. |

### Missing base systems (D68)

Dave, 2026-12-17: six base systems the plan didn't cover, added as placeholders. Nothing is designed yet. Each one gets its own thread, a short plan for Dave, and any content (prices, crimes, jobs, illnesses and so on) goes to Dave first. **Economy and crime come first**, because much else hangs off them. The milestone choice is a proposal; Dave can move any of them.

| System | Milestone | Priority | Builds on | What's missing today |
|---|---|---|---|---|
| Economy | 4 (first step) | **High** | Gold and the reward system (M2) | Prices, income, upkeep and what money buys. Items, selling and property all need it. |
| Crime and law | 5a | **High** | Economy, NPC memory and witnesses (2.5d), standing | Stealing and other crimes, being seen, getting caught, fines, prison, bounties, outlaw status; laws that differ by realm. |
| Illness and injury outside combat | 4 | Normal | Body age and strain (D65), lasting injuries (M4) | Disease, lasting wounds from accidents, healers and cures. Plague as a world event needs the Milestone 5b scheduler. Also illness as a cause of death (left out of D65). |
| Career and property | 5a | Normal | Economy, paths and path ranks, NPCs | Jobs with ranks and promotions; owning a house, shop or land, with upkeep and income. Different from Dave's academy and military ideas, which stay their own notes. |
| Reputation | 5a | Normal | Renown per realm and repute (M2), NPC memory (2.5d) | Fame and infamy as one system that NPCs, prices, laws and year-card options react to. Today renown and repute are numbers few things read. Overlaps M7's "world reaction to public feats"; that row becomes the big-feat part of this system. |
| Settings and onboarding | 6 | Normal | Settings screen with AI keys and models per function (D30, D41) | Text speed, a spending cap per life the player sets (O6 is still open), and a short first-life tutorial. Needed before anyone but Dave plays. |

### Roadmap notes from the audit (D54)

| Note | Goes with | Details |
|---|---|---|
| Relevant lore per scene | Milestone 2.5 | Each scene gets the world core plus 1 to 3 relevant entries (places, people, bosses). Today scenes get the world core and the character's knowledge lines. The visibility and secret layer exists and is tested but is not wired into prompts yet. |
| Longer big scenes | A later content step | Big scenes promise 3 to 5 beats, but most templates have 3 beats written. Add bigger scene templates later (Dave, B2). |

## Milestone 2.5 — NPCs and relationships

Big and complex, so it has its own milestone (D37). Comes after Milestone 2 is merged. Full design for Dave's review: [Milestone 2.5: NPCs and relationships design](https://claude.ai/artifact/EMxBtVuj8Yp8TQtqhjpnpD). Nothing here is built until Dave approves the design. Each step follows D29: plan, content to Dave, build and test in one PR, Windows build and playtest, approval.

**Core rule:** NPCs are engine records, relationship numbers and memories are owned by the engine, and the AI only writes the words. The AI can propose relationship changes inside a scene's rule sheet, the same way scene rewards work (D34).

| Step | Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- | --- |
| 2.5a NPC records | Key NPCs (hand-written, 5–10 per region), generated NPCs (10 per region, engine-rolled from owner tables, seeded, no AI call), passing NPCs from scenes; one record shape for all | ⬜ | | D16, D17. Record: name, age, sex, home, occupation, social rank, ten attributes, 5 traits with effects, bloodline, paths, memberships, alive, backstory |
| 2.5a Rising to matter | Importance score; above a threshold a generated or passing NPC becomes a key NPC (backstory, goal, secret written once and stored) | ⬜ | | A village kid can become your lifelong rival |
| 2.5b Family | Family situation at birth (chosen or rolled): both parents, one parent, kin, temple ward, orphanage, street child; parents and siblings as NPC records; background limits the situation; family options check it | ⬜ | | Placeholder situations; table and odds from owner |
| 2.5c Relationships | Affection and trust (−100 to +100), labels (friend, rival, enemy, mentor, lover, spouse, sworn, betrayed), changes capped per scene, traits shift changes, drift to neutral 2 a year | ⬜ | | Relationships feed the year card like standing does |
| 2.5c Unlocks | Mentor boosts study, rival adds arena bouts, noble friend opens court options, enemies trigger scenes against you, spouse and children unlock family options | ⬜ | | Romance and marriage rules in a later content batch |
| 2.5d NPC memory | Per-NPC memories of you (year, event, feeling, weight); top 5 go into the prompt; small ones fade, heavy ones never do; NPCs only know what they saw | ⬜ | | Guards against the AI forgetting or inventing history |
| 2.5e Living world | Yearly tick for known and key NPCs: age, grow, marry, have children, move, fall ill, die, rise; NPC-to-NPC relationships; events that touch you become story lines | ⬜ | | No AI call; other regions ticked on arrival |
| 2.5f Hooks | People met in year scenes become NPC records; people options name real NPCs; new options from relationships (train with mentor, settle a score, visit your mother) | ⬜ | | Picks up the roadmap notes above |
| 2.5f People tab | Bottom-bar tab: family, friends, rivals, others; affection and trust bars, labels, last memory; NPC card with portrait slot | ⬜ | | |

**Risks:** the AI drifting from the records (a dead NPC returning, a forgotten betrayal), guarded by engine-owned records and tests; prompt size as you meet more people, guarded by only putting NPCs in the scene into the prompt.

**Open questions for Dave:** two numbers (affection and trust) or one score; family chosen, rolled or both; NPCs dying without you involved; who writes key NPCs per region; romance and marriage here or in Milestone 5.

## Milestone 3 — Skills

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Skill creation from free text (magic and martial) | ⬜ | | |
| Closed list of building blocks (magic and martial) | ⬜ | | |
| Attempt results: success, prototype, failure with side effect, research goal | ⬜ | | |
| Skill records with version history | ⬜ | | |
| Skill book UI | ⬜ | | |
| Usage log with context per use | ⬜ | | |
| First evolutions (pattern-based, anti-farming) | ⬜ | | |

**Reminder: what Dave's Sovereign traits assume about skills** (Dave, 2026-12-17; see the [traits doc](https://claude.ai/artifact/46m6rf6jRe848PVgzbWCuo)). Design Milestone 3 so these stay possible, or reword the legends that depend on them:

- [ ] Witness tracking: learning a skill by seeing it (Solomon)
- [ ] Combining two skills into a new one (Daedalus) and chaining two existing skills into one action (Orpheus)
- [ ] Ability slots and cooldowns, if the skill system uses them (Orpheus)
- [ ] Skills evolving past mastery limits (Icarus) and evolving from use (Daedalus)
- [ ] Subconscious research toward a spell or mystery, gated by evidence (Solomon)
- [ ] Teaching a unique skill to an NPC who can then improve it (Prometheus)
- [ ] Mastered physical techniques acting as instincts (Hephaestus)
- [ ] Skills and knowledge inherited from a dead bonded NPC (Legion)
- [ ] Strain that stays a real limit even when abilities cost nothing (Midas)
- [ ] Real exclusions between disciplines, affinities and blessings, or Adam does nothing (Adam)
- [ ] Skills and items made of separable parts that can be moved between them, still checked against the point budget (Leonardo)
- [ ] Each ability has a stable identity, with variations told apart, so counters can target it (Musashi)

## Milestone 4 — Items and combat

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| AI-generated items with game-approved granting and rarity check | ⬜ | | |
| Inventory (use, give, sell, examine) | ⬜ | | |
| Turn-based fights (attack, skill, defend, observe, flee, item, custom) | ⬜ | | |
| Lasting injuries and death in combat | ⬜ | | |
| One owner-authored boss with phases and weaknesses | ⬜ | | Owner lore needed |
| Arena fights as real combat (ranked tiers, champions) | ⬜ | | Dave, 2026-12-15 |
| Economy: prices, income, upkeep, what money buys | ⬜ | | D68, **high priority**, first step of M4; placeholder |
| Illness and injury outside combat (disease, accidents, healers) | ⬜ | | D68, placeholder; plague waits for the M5b scheduler |

**Reminder: what Dave's Sovereign traits assume about items and combat** (Dave, 2026-12-17; see the [traits doc](https://claude.ai/artifact/46m6rf6jRe848PVgzbWCuo)). Design Milestone 4 so these stay possible, or reword the legends that depend on them:

- [ ] Strength gap between you and a foe, measured as a ratio, scaling you during a fight and paid for after (Icarus)
- [ ] Created items that evolve through use and can gain consciousness (Daedalus, Pygmalion)
- [ ] Status effects that can be inflicted and stolen (Psyche)
- [ ] Combat rounds where enemies commit to actions and targets first (Tiresias)
- [ ] Interrupting an enemy action and redirecting it later (Arachne)
- [ ] Damage and healing shared between two combatants (Castor and Pollux)
- [ ] Injuries moved to or from other people (Atlas, Narcissus)
- [ ] Permanent body adaptations from surviving hardship, with limited slots (Heracles)
- [ ] Delayed death while keeping a promise (Hachikō)
- [ ] Several actions per turn and borrowing future turns (Phaethon)
- [ ] Restrictions (silence, binding, stun, sealed abilities, compulsion) that can be defied at a health cost (Fenrir)
- [ ] Creature traits that can be taken from a kill, each with a weakness (Orion)
- [ ] Rerolling a failed check, with a debt that rerolls a later success (Fortuna; scene rolls already exist, so this one could be built early)
- [ ] Hidden temporary destinations generated by the engine from place tables while travelling (Sinbad)
- [ ] Slain foes kept as summonable allies, reserving max health (Apollyon)
- [ ] Recovery only from outside sources (Midas)
- [ ] Hidden weak points that permanently break a property such as regeneration or a barrier (Eyes of Entropy)
- [ ] Rebirth into the same world as a newborn, keeping skills and memories; needs the successor system (Lazarus)
- [ ] An infection that creates a new people descended from you; needs bloodlines and NPC generation (Lilith)
- [ ] Equipment blueprints summoned in combat, locking essence capacity (Gilgamesh)
- [ ] Permanent immunity to a specific ability once countered; bosses must be designed with this in mind (Musashi)
- [ ] Borrowing future skills by spending lifespan (Faust)
- [ ] Convictions from a fixed list, tracked from life choices, that become personal laws (Joan)

## Milestone 5a — Society: crime, work and reputation

Split from Milestone 5 (D68, Dave 2026-12-17) so World pressure doesn't hold five systems at once. Comes first because crime is high priority and none of these need the scheduler. Each system gets its own thread, plan and content round with Dave.

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Crime and law (crimes, witnesses, prison, bounties, outlaw status) | ⬜ | | D68, **high priority**; placeholder; needs economy and NPC memory |
| Career and property (jobs with ranks, owning a house, shop or land) | ⬜ | | D68, placeholder; needs economy |
| Reputation: fame and infamy that NPCs and options react to | ⬜ | | D68, placeholder; builds on renown and repute |

## Milestone 5b — World pressure

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Full scheduler with lore events and choice follow-ups | ⬜ | | |
| World deadline | ⬜ | | Owner decision needed |
| Key NPC progression (rules-based, no AI call) | ⬜ | | |
| Four layers of truth (canon, save, player knowledge, NPC knowledge) | ⬜ | | |
| Clue chains for secrets | ⬜ | | |
| Discovery encyclopedia | ⬜ | | |
| Pacing director (tension value and phases) | ⬜ | | |
| Lore leak tests | ⬜ | | |
| Faith system: devotion, favor, switching gods, divine quests, divine tension | ⬜ | | Dave, 2026-12-15; temples as places arrive in 2b |

## Milestone 6 — Playtest and tune

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| 30-minute session notes | ⬜ | | |
| 1-hour session notes | ⬜ | | |
| 3-hour session notes | ⬜ | | |
| Repetition and boring-year fixes | ⬜ | | |
| Time-cost and dice tuning | ⬜ | | |
| Model comparison on shared scenarios (tone, dark themes) | ⬜ | | |
| Real cost per life measured | ⬜ | | |
| Settings and onboarding (text speed, spending cap, first-life tutorial) | ⬜ | | D68, placeholder |

## Milestone 7 — Depth

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Breakthroughs and transcendence | ⬜ | | |
| Mutations, prototypes, lost knowledge, combining skills | ⬜ | | |
| Magic and martial ranks | ⬜ | | Rank names are proposals |
| Emergent paths with AI-named titles and per-path ranks | ⬜ | | |
| Crafting paths (artificer, alchemist, scholar) | ⬜ | | |
| World reaction to outstanding public feats | ⬜ | | The big-feat part of the reputation system (D68) |
| Artifacts | ⬜ | | |
| Titles with powers and obligations | ⬜ | | |
| Factions and politics | ⬜ | | |
| Ruling a realm and ruling style | ⬜ | | |

## Milestone 8 — Special zones

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Dungeon mode (rooms or floors, traps, loot, rests, fights) | ⬜ | | |
| Big multi-floor dungeons, each ending in a big boss | ⬜ | | Dave, 2026-12-15 |
| Zone rules that bend the game | ⬜ | | |
| World events opening and closing zones | ⬜ | | |
| One owner-authored zone (for example the inverted sky castle) | ⬜ | | Owner lore needed |

## Milestone 9 — Presentation

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Generated portraits at life stages | ⬜ | | |
| Key-moment images (background, budget, cooldown, off switch) | ⬜ | | |
| Gallery | ⬜ | | |
| 2D portraits and boss art with simple motion | ⬜ | | |
| 3D models (Three.js viewer, static fallback) | ⬜ | | |
| Licence check for Meshy and art tools | ⬜ | | |

---

## Acceptance checks

From the handover. Each check gets a test once the milestone that introduces it is built.

| Check | First milestone | Test | Status |
| --- | --- | --- | --- |
| Save and reload keeps everything | 1–2 | store.test, e2e | 🟦 M1 part passing |
| Same seed and actions give the same mechanical results | 1–2 | actions.test, store.test (replay) | 🟦 M1 part passing |
| AI responses can't grant unapproved items, money or powers | 2 | | ⬜ |
| A retried action never applies twice | 2 | store.test | 🟦 M1 part passing |
| The game stays playable with a plain summary when the AI fails | 2 | ai.test (fallback) | 🟦 adapter part passing |
| Cost per life is tracked and stays within the set limit | 1–2 | ai.test | 🟦 M1 part passing |
| Unsupported skill effects become research goals or failures, with a reason | 3 | | ⬜ |
| The same skill evolves differently with different use | 3 | | ⬜ |
| NPCs don't know secrets they never learned | 5 | lore.test (visibility) | 🟦 lore filter passing |
| Owner lore is never contradicted | 5 | | ⬜ |

---

## Waiting on the owner

| Item | Needed by | Status |
| --- | --- | --- |
| Starting region and its key locations | Milestone 2 | Open |
| Starting age and backgrounds | Milestone 2 | Age 0 (D19); backgrounds in (D27), odds open |
| Schools of magic and their laws | Milestone 3 | Open |
| One boss's lore | Milestone 4 | Open |
| Central mystery and world deadline | Milestone 5 | Open |
| Legacy after death | Later | Open |
| API budget per life | Milestone 2 | Open |
| Desktop shell for the Windows app | Milestone 1 | Decided: Electron |
| Generated NPC tables: trait kind, NPCs per region, promotion to key NPC (O11) | Milestone 2 | Decided (D17); table contents from owner |
| Real stats and schools of magic (O12) | Milestone 2 | Stats decided (D22–D24) |
| Final title, world map, regions | Before release | Open |
| Reminder (Dave, 2026-12-16): lore for the big institutions and buildings (universities, academies, fighting schools, guild halls, temples and the like) | When the academy, military and kingdom-management systems are planned | Open. Remind Dave before that planning starts |
| Reminder (Dave, 2026-12-16): key locations and key NPCs (capitals, starting region, 5–10 key NPCs per region) | Milestone 2 (locations), Milestone 2.5a (key NPCs) | Open. Remind Dave before those steps start |
| Reminder (Dave, 2026-12-16): ageing speed per bloodline. Set which bloodlines age slower or faster (`ageing.bloodlines` in `lore/rules.yaml`, 1 = normal, 0.6 = about 140 years). Claude's suggestions: Everlasting Spring 0.6, Unbroken Giant 0.8, Forgotten Genesis 0.8, Perfect Vessel 0.8; maybe a dark price for Devourer or Last Ember. Also which year options add strain (drink, hard trades: `ageing.optionStrain`) | Before long playtest lives; death and epitaph step 3 at the latest | Open. Every bloodline ages normally until Dave sets them (D67) |
| Reminder (Dave, 2026-12-16): magic lore pass. Schools of magic, approve the Weapon Skills draft, what transcended techniques look like, rank names, and the open magic and weapon items in lore/game-rules.md | Milestone 3 (Skills); ranks and transcendence in Milestone 7 | Open. Remind Dave at the start of Milestone 3 planning |
