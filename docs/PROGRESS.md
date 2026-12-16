# Development progress tracker

Source: handover v0.2, "Milestones and acceptance checks". Build in order. A milestone does not start until the owner has played the previous one and approved it.

**Last updated:** 2026-12-16
**Current milestone:** 2 — Life loop (2a approved 2026-12-15; 2b in progress, PRs 3–8 merged, the youth and adult options (D60) in review; Milestone 1 approved 2026-12-14).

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
| 2 | Life loop (text only) | 🟦 In progress | 2026-12-14 | | | | 2a, 2b interface, year card, scenes, childhood and realm options, reward icons and the foundation audit merged; adult options in review |
| 2.5 | NPCs and relationships | ⬜ Design for review | | | | | NPCs, family, relationships, NPC memory, living world, People tab (D37) |
| 3 | Skills | ⬜ Not started | | | | | Needs schools of magic from owner |
| 4 | Items and combat | ⬜ Not started | | | | | Needs one boss's lore from owner |
| 5 | World pressure | ⬜ Not started | | | | | Needs world deadline and central mystery |
| 6 | Playtest and tune | ⬜ Not started | | | | | |
| 7 | Depth | ⬜ Not started | | | | | |
| 8 | Special zones | ⬜ Not started | | | | | Needs one zone's layout and rules |
| 9 | Presentation | ⬜ Not started | | | | | Needs art assets and licence check |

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
| Event log (append-only) and layered summaries | ⬜ | | |
| Open threads | ⬜ | | |
| Context builder with token budget and prompt-cache ordering | ⬜ | | |
| Minimal world scheduler and yearly chronicle | ⬜ | | |
| Personal ambitions (steps ticked only by saved facts) | ⬜ | | |
| Save and load | 🟩 | store.test, e2e | Every action saves at once; the title screen lists saved lives to continue |
| Death and epitaph | 🟨 | actions.test | A character dies at 0 health and can't act; the epitaph is not built |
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
| Youth and adult options (batch 5): 44 options for 14+, 164 in all | 🟦 | lore check, unit, e2e | Approved by Dave (D60); every path is the main path of 6 adult options. Card tuning with it, chosen by Dave (D61). In review |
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
| "You die." and some action lines are still second person | ⬜ Open | Small wording pass, with Dave's OK on the text |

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

## Milestone 4 — Items and combat

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| AI-generated items with game-approved granting and rarity check | ⬜ | | |
| Inventory (use, give, sell, examine) | ⬜ | | |
| Turn-based fights (attack, skill, defend, observe, flee, item, custom) | ⬜ | | |
| Lasting injuries and death in combat | ⬜ | | |
| One owner-authored boss with phases and weaknesses | ⬜ | | Owner lore needed |
| Arena fights as real combat (ranked tiers, champions) | ⬜ | | Dave, 2026-12-15 |

## Milestone 5 — World pressure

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

## Milestone 7 — Depth

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Breakthroughs and transcendence | ⬜ | | |
| Mutations, prototypes, lost knowledge, combining skills | ⬜ | | |
| Magic and martial ranks | ⬜ | | Rank names are proposals |
| Emergent paths with AI-named titles and per-path ranks | ⬜ | | |
| Crafting paths (artificer, alchemist, scholar) | ⬜ | | |
| World reaction to outstanding public feats | ⬜ | | |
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
