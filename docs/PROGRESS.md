# Development progress tracker

The one planning document (D62). Every piece of work, idea, known issue and thing waiting on Dave sits in its milestone's table with a status square (D69). Anything waiting on Dave is marked ⛔ with what it waits for. The original plan is kept at the end as reference. Source: handover v0.2, "Milestones and acceptance checks". Build in order. A milestone does not start until the owner has played the previous one and approved it.

**Last updated:** 2026-12-24
**Current milestone:** 2 — Life loop (2a approved 2026-12-15; 2b in progress, pull requests up to 53 merged; Milestone 1 approved 2026-12-14).

**Tests no row names yet** (all pass; audit 2026-12-24): `die3d`, `roll-window` (core and desktop), `length`, `odds`, `package`, `providers`, `yearcard`, `bloodline`, `effects`.

### Status key

| Status | Meaning |
| --- | --- |
| ⬜ Not started | No work yet |
| 🟦 In progress | Being built |
| 🟨 Built, testing | Built and tests pass; waiting for Dave's playtest or approval |
| 🟩 Done | Implemented and tests pass |
| 🟪 Awaiting playtest | Milestone complete, waiting for the owner |
| ✅ Approved | Owner played it and signed off |
| ⛔ Waiting on Dave | Needs a decision or content from Dave; the Notes say what |
| 💡 Idea | Dave's idea, placed in a milestone, not designed yet |
| ⏸ Parked | Planned, deliberately put off (the Notes say until when) |
| ➡️ Moved | Moved to another milestone (the Notes say where) |

---

## Build order (agreed with Dave, 2026-12-17)

1. Finish death and epitaph (step 3: death screen and epitaph) and make it work.
2. **Save fix next**, so saves survive updates and long test lives stay safe (Milestone 2, "Save fix"). Done (D72): Dave playtested and approved it on 2026-12-17.
3. Then the remaining Milestone 2 items, one at a time.
4. **Traits (Dave, 2026-12-17):** only the seed traits and trait evolution are built; the Sovereign tier waits until every system it needs is in the game (last row of Milestone 7).
5. **The roadmap is frozen until Milestone 2 is done.** New ideas still get a row in their milestone here, but no planning sessions for them. Brainstorming in parallel is fine as long as it doesn't become a second build.
6. **Check this document before every idea (Dave, 2026-12-17).** Before any idea, brainstorm or design proposal, read the newest PROGRESS.md on main and fit the idea to where the roadmap already places it (its milestone, its row and the build order).

## How each step is done (D29)

1. **Plan.** A short written plan of the step. Dave approves it before any code.
2. **Creative content.** Anything creative (names, traits, activities, places, values) goes to Dave first. Dave decides.
3. **Build and test.** One pull request per step, with unit and end-to-end tests.
4. **Windows build and playtest checklist.** A downloadable build plus a short list of what to try.
5. **Approval and merge.** Dave approves, then the pull request is merged. Only then does the next step start.

## Milestone overview

| # | Milestone | Status | Started | Built | Owner playtest | Approved | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Setup | ✅ Approved | 2026-12-14 | 2026-12-14 | 2026-12-14 | 2026-12-14 | 63 unit tests and 9 end-to-end checks at approval (431 and 122 on 2026-12-24) |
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


## Milestone 1 — Setup

Goal: a working foundation with no gameplay yet.

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Repository and project structure | 🟩 | CI | pnpm monorepo (D10) |
| Electron desktop app shell that launches the UI and backend | 🟩 | e2e | Sandboxed window, typed IPC bridge. Electron chosen by Dave (D9) |
| Windows build | 🟩 | CI on Windows | Portable exe only, unsigned (D14, D89: the NSIS installer was dropped, playtests use the portable) |
| Shared schemas (Zod) for core records | 🟩 | schemas.test | Plus the effect language (D11) |
| SQLite save store with migrations and versioned schemas | 🟩 | store.test, save-fix.test, save-library.test | Save-format upgrades on load and a library of sample saves (D72) |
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
| Character creation: pick from lists or Random | ✅ | life.test, m2.test, e2e | Realm and attributes (points or roll); bloodline and background rolled at birth. Starting age 0 (D19), stats decided (D22–D24), 33 backgrounds rolled at birth (D27) |
| Background odds, rolled or chosen, The Sleeping Heir start, Last Disciple playstyle (O16) | ⛔ | | Waiting on Dave: backgrounds are rolled at birth with even odds until then |
| Bloodline details: rewording of overlapping pairs, Unmarked perk, Mythical extra perks, inheritance rule (O15) | ⛔ | | Waiting on Dave |
| Character creation: free description to bloodline, background, 2–4 traits | ⬜ | | |
| Trait records with point budget (upside and downside) | 🟩 | seeds.test | Seeds carry an upside and a downside (D73); the point budget comes with tiers 2 and 3 | Comes with the seed traits below |
| Seed traits (trait tier 1): choose 2 of Dave's 10 seeds at creation, Roll, Describe it, or Answer questions (5 questions, broad to specific; the AI picks 2 and gives an omen); each has an upside and a downside, and the game counts how you use them | 🟩 | seeds.test, e2e | D73. Playtested and approved by Dave. Numbers and situations in `lore/seeds.yaml`. Seed list from Dave, 2026-12-17 (Hungry, Curious, Possessive, Competitive, Imaginative, Attached, Stubborn, Sensitive, Watchful, Restless), in the [traits doc](https://claude.ai/artifact/46m6rf6jRe848PVgzbWCuo). Step 1 uses only systems that exist; a seed grows only when something real is at stake. Tiers 2 and 3 are in Milestone 3, the Sovereign tier at the end of Milestone 7 |
| Debug panel: traits section | 🟩 | seeds.test | D73: set seeds and growth points | Added with the seed traits; the debug panel (D63) has none because no traits exist yet |
| Age up and yearly AI call (summary + sub-options, structured JSON) | ✅ | life.test | Yearly story done. No AI-written sub-options (D74): the year card and scenes are the yearly choices |
| Fixed categories with generated sub-options and option tags | ✅ | m2.test | Engine categories: rest, train, work, travel, with age gates and tags. Generated sub-options dropped (D74): the year card (D31) fills that role |
| Rework the Actions tab: Work, Train and Rest | 🟩 | ways.test, attributes.test, e2e | D80. Step 2 of the time model below; plan in "Actions tab rework: plan". Built: ways to rest, work and train with their own months, numbers by Claude at Dave's request, trade names by Dave. Playtested and approved by Dave, 2026-12-18 |
| Follow-up chains (1–3 steps) | 🟩 | scenes.test | Leads: 1–3 step follow-ups found in scenes, shown on the next card (D48, D59) |
| Custom free-text actions (intent parsing, same rules as buttons) | ✅ | custom.test, e2e | D75: outside a scene the box matches a button (same action, same rules), or makes an own deed (one roll only when it needs one, like D&D; ordinary acts just happen; follow-ups in one moment are free and remembered; caps by size in `rules.yaml`), or refuses; a card shows it before anything is spent. Deed numbers and the age gate (3) are placeholders. Playtested and approved by Dave, 2026-12-17 |
| Typed actions follow leads and knowledge | ✅ | pursuits.test | D100, plan approved by Dave, 2026-12-24 (his hermit and sunken tower playtest). Typed words can look for a lead with a trail (opens it), do an open lead's next step (like picking it, any open lead), or ask about a topic (learned into the Journal); the engine lists and checks every target, and the narrator never invents lore. No new lore text. Playtested and approved by Dave, 2026-12-24 |
| Action pipeline: intent, validate, resolve and save, narrate | ✅ | custom.test, scenes.test | D75: typed actions go read, check on a copy, resolve and save with the words in one transaction, narrate (plain line if the AI fails). Scene replies already did (D34, D44). Approved by Dave, 2026-12-17 |
| Action ids so retries never apply twice | 🟩 | store.test | From M1 |
| Plain-summary fallback when AI fails | 🟩 | life.test, untold.test | Since D101 the engine's line shows as a result, with Try again, never as story |
| No empty AI stories: thinking per job, a 4,000 limit, a roomier retry, Try again | 🟨 | untold.test, providers.test, prompt-log.test, scenes.test, e2e | D101, audit problem 1, plan approved by Dave, 2026-12-24. 209 real story calls, half with prompts about 70% longer: none empty. `pnpm ai:check` repeats the measurement; run it when prompts, rules or models change. Waiting for Dave's playtest |
| Settings: Close is out of reach in a small window when a real AI is chosen (the model list pushes it above the top) | ⬜ | | Found while testing D101, 2026-12-24. Clicking beside the panel closes it |
| Monthly time budget (12 months, diminishing returns) | 🟩 | actions.test, e2e | |
| Main menu music | ✅ | music.test, settings.test, e2e | D76: Dave's "Empire of Ashes" on the title and New Life screens, fade in, looped with a dip at the seam, fade out when a life starts; volume (45% default) and mute in Settings. Playtested and approved by Dave, 2026-12-18 |
| App icon (the eclipse) | 🟩 | CI build | D92: Dave's eclipse on a dark grey-black rounded square for the exe, window and taskbar; simplified 32 and 16 px cut. Waiting for Dave's playtest |
| Game music while playing | 🟩 | e2e | D92: Dave's "Harbor and Meadow" loops during play, the menu theme on the menus, with a fade between them; one Music setting for both. Waiting for Dave's playtest |
| Main menu: video background and new layout | ✅ | title.test, e2e | D79: Dave's Ashfall video loops muted behind the menu, with its still while loading or if it fails. Left side: the logo in flat gold Cinzel, then Continue, New Game, Settings, Quit in Cormorant Garamond with the gold diamond on the hovered or focused button (Dave picked the font mockup). Continue opens every saved life (with Delete) on the same side and is hidden with no saves; Quit closes the game; arrow keys, Enter and Escape work. Playtested and approved by Dave, 2026-12-18. 2026-12-24: the clouds' snap at 6 s is smoothed so the video loops without a jump (Dave) |
| Years pass naturally: no Age Up button | 🟩 | actions.test, yearpass.test, e2e | D77, step 1 of "Time model: years pass naturally" below. When the last month is spent the year ends on its own (after a warning) and the new year card opens; a small "Let the year pass" button turns unused months into one quiet rest (1d6+2 health plus 1 per 3 unused months, Dave). Playtested and approved by Dave, 2026-12-17 |
| Activities that cross into the next year | ✅ | actions.test, m2.test, yearpass.test, custom.test, hud.test, e2e | D84, step 3 of the time model below; plan approved by Dave, 2026-12-18. An action longer than the months left starts anyway: results land at once, the months still owed come out of next year (Dave). The `carry` commitment record (kind, label, months, year started) is what prison (5a) and the academy or army (M7) reuse; the loop for whole years inside one commitment comes with them. Playtested and approved by Dave, 2026-12-18 |
| Option dependency checks and refresh | 🟩 | m2.test | Age and time checks |
| Scene closer (summary, facts, threads, importance) | ✅ | memory.test, store.test, e2e | D85, plan approved by Dave, 2026-12-18. The end narration also returns a summary, up to 3 facts and up to 3 named people; a cheap fallback call, then the engine's line, if it doesn't. Saved once per scene with the engine's importance (D66, Dave). Later scenes get a "Remembered" block (`memory` in `rules.yaml`, placeholders). Hidden from the player; debug panel only (Dave). Threads are the "Open threads" row. Relationship changes moved to Milestone 2.5. Playtested and approved by Dave, 2026-12-18 |
| Memories for typed deeds | ✅ | deed-memory.test, custom.test | D87, plan approved by Dave, 2026-12-18. Playtested and approved by Dave, 2026-12-19. An own deed typed in the box leaves a memory like a scene (D85): one per moment, a deed and its follow-ups together, rewritten by each follow-up (Dave). Typed lines that only match a button leave none (Dave). Typed actions now get the "Remembered" block too, and scenes see deed memories. Hidden from the player; debug panel only. Built before Open threads so threads can open and close from deeds (Dave) |
| NPC records, relationships, NPC memories, generated regional NPCs | ➡️ | | Moved to Milestone 2.5 |
| Place records (key and generated) | 🟩 | m2.test, life.test | Capitals from lore, settlements generated per run (D20) |
| Event log (append-only) | ✅ | importance.test, debug.test, e2e | Every action's line is scored 1–10 by the engine with its reasons (D66), shown in the debug panel |
| Layered summaries of old years | ⬜ | | Not built. The "Summaries" model setting exists but nothing calls it yet (audit 2026-12-24) **Audit 2026-12-24, waits for this step:** only memories scored 6 or more outlive three years and under 2% reach that, so old years are lost to the narrator (C6) |
| Open threads | 🟩 | threads.test, store.test, save-library.test, e2e | D91, plan approved by Dave, 2026-12-18. A scene or own deed leaves at most one promise, debt, mystery or grudge (one line by the AI, the person it is about); later scenes and deeds see the open ones and can end them (kept, paid, solved, settled, broken), checked by the engine. At most 5 open, fading after 5 years untouched unless the moment scored 6+ (`threads` in `rules.yaml`, Dave). Player-visible in the new Journal on the left rail (Dave picked the clean ledger concept); leads and knowledge moved from the inventory into its own Leads and Knowledge sections (D98, Dave's playtest); debug panel lists and clears them. Text only: no rule reads them. Making them come back as card options is Returning consequences (5b). Waiting on Dave's playtest |
| Context builder with token budget and prompt-cache ordering | ⬜ | | **Audit 2026-12-24, covered by this row:** the narrator gets only name, age and health, so it invents family, items and a fit body for a dying 74-year-old (C25); the reading call does not see the scene's last text (A4, C11); 600 to 900 tokens of fixed rules are sent uncached (C18); lists nobody reads are built and sent (A12, d18); instructions contradict each other (C10, C32, A8, A6); the memory line is cut at 400 characters (C30). Build this row instead of patching each: one fact sheet per call (body, wounds, items, family and background, place facts, open leads, last scene text) |
| Minimal world scheduler and yearly chronicle | ⬜ | | Uses the data shape of the full Milestone 5b scheduler **Audit 2026-12-24, covered by this row:** later years have no opening story (d11, the D41 question); the year's wait between lead steps is explained by a system message, not the story (A43, A27); a small form of returning consequences (A44) |
| Simple tension value for pacing | ⬜ | | Full pacing phases come in Milestone 5b **Audit 2026-12-24, covered by this row:** years do not add up to a story and repeat in kind (A38, A30) |
| 3–5 dated world events for the starting region | ⛔ | | Waiting on Dave (open question from the roadmap). The bigger world-events system is in Milestone 5b |
| Personal ambitions (steps ticked only by saved facts) | ⬜ | | **Audit 2026-12-24, covered by this row:** lives have no direction after about age 20 (A38) |
| Save and load | 🟩 | store.test, e2e | Every action saves at once; the title screen lists saved lives to continue |
| Death and epitaph | ✅ | ageing.test, importance.test, actions.test, debug.test, e2e | Designed with Dave (D65). Step 1, event log importance (D66), and step 2, ageing and the life ending for good (D67), merged. Step 3, the last moment, the death screen and the epitaph (D70), merged |
| Debug panel for playtesting (F9) | 🟩 | debug.test, e2e | D63: set age (quiet years), health, gold, months, attributes, path ranks, standing, place, flags, conditions; kill; play any option now; reveal mode. Playtest builds only; marks the life "debug used" |
| AI prompt log for playtesting | ✅ | prompt-log.test | D96: every AI call written to a text file per life in `Documents\The Hollow Age\AI prompts` (full prompt, reply, tokens, cost). Playtest builds only. Plan approved by Dave, 2026-12-19. Playtested and approved by Dave, 2026-12-24 |
| One starting region with its key locations (capitals, starting region) | ⛔ | | Waiting on Dave's lore. Reminder (Dave, 2026-12-16): remind Dave before this step starts. Key NPCs for it are in Milestone 2.5a **Audit 2026-12-24, waits for this step:** stories are set in "Samplemere" and "Tempford", and the AI is handed "Capital of Aurelith (placeholder)" (d8) |
| Settlement rule tables: fields and values for every realm (O14, D20) | ⛔ | | Waiting on Dave; settlements use placeholder tables until then **Audit 2026-12-24, waits for this step:** every town is described the same way because the rolled facts (size, terrain, trade, danger) are not sent to the narrator; send them once the real tables exist |
| Cost limit per life (O6) | ⛔ | | Waiting on Dave. The game enforces a $5 limit per save until Dave sets the number; the handover targets about $4 per 80-year life. The player-set spending cap is in Milestone 6 **Audit 2026-12-24, covered by this row:** the seer's questions count against no life (C27); the token estimate runs a third too high (C33); a limit changed mid-life would fail the replay check (C34) |
| Chat-style story feed UI with top bar, category buttons, Let the year pass (was Age up, D77), option buttons | 🟩 | e2e | Dave's mockup layout (2b step 1, merged in PR 3) |
| Attribute tooltips: hover an attribute to see what uses it | ✅ | attributes.test, e2e | D78. Dave, 2026-12-17. Hover or focus an attribute in Core Stats or on character creation. The engine builds each tooltip from the data that reads the attribute: the paths it is key to, the scenes that roll it, the year options that raise it (those open at your age in play), the rules that read it alone (Vitality's ageing, the wound and low-health penalty on physical attributes) and the rules shared by all (Train, roll bonus, Work pay, year card, own deeds), plus the value's roll bonus and where it next grows. Later systems (skills, combat, items) add their own lines. Ten base attributes only (Dave); description lines approved by Dave. Built after "Years pass naturally" and before the Actions tab rework (Dave paused the Train design until this is done). Playtested and approved by Dave, 2026-12-18 |

### Time model: years pass naturally (Dave, 2026-12-17)

**The model.** Each year has 12 months. Rest 1, Train 3, Work 3, Travel 1 (3 to another realm) and own typed deeds (brief 1, a season 3, half a year 6; D75) spend months; these already have costs, so no new numbers are needed to start. The year card pick, its scene, scene replies and talking cost nothing for now (Dave). When the months reach 0 the year rolls over by itself: age, ageing and death checks, conditions, path and lead fading, and the new year card. The Age Up button goes.

**Rules for the rollover (built in step 1, D77):**
- The engine rolls the year over inside the same saved action that spends the last month, so a crash or reload can never leave a life stuck at 0 months, and a retried action never ages twice.
- A running scene always finishes first: months can reach 0 mid-scene (a seed's backing-away months), and the year turns when the scene closes.
- An action that would spend the last months warns first ("this ends your year"); the same warning says so if this year's card is still unpicked. Skipping the card is one confirm, never a hard block.
- "Let the year pass" turns the unused months into one quiet rest: 1d6+2 health plus 1 for every 3 unused months, no stacking (Dave). Without it, ages 0 to 2 (where only Rest exists) would be twelve Rest clicks.
- Debug "set months" never triggers a rollover; debug quiet years stay as they are.
- If the character dies or reaches the deathbed at a rollover, the last moment shows instead of a new card.

**How each mechanic fits:**

| Mechanic | Fit with the time model |
| --- | --- |
| Year card and scenes | Free for now. The year-end wear check reads the picked option, so a skipped card counts as a quiet year |
| Own deeds (PR 24) | Sizes set the months; a deed longer than the months left runs on into next year (step 3, D84). Follow-up deeds stay in the year they started |
| Diminishing returns | Reset at each rollover, unchanged |
| Ageing, death, leads, conditions, path fading | Unchanged, but the year-end checks that live in Age Up today (wear, work streak, ageing, deathbed) move into one shared year-end step any action can trigger |
| Event log and feed | An action that ends the year writes two entries: the action in the old year and the year start in the new one |
| Balance simulation | Uses "Let the year pass" instead of Age Up |
| Actions tab rework (step 2) | Every way to Work, Train and Rest gets its own month cost (plan below). A job that reserves months every year moves to careers in 5a (Dave, 2026-12-18) |
| NPCs (2.5) | Talking free; the yearly NPC tick and relationship drift run at rollover |
| Skills (M3) | Researching or creating a skill spends months; the M3 plan sets how many |
| Items and combat (M4) | Fights inside scenes free; healing an injury or illness can take months; upkeep and income at rollover |
| Crime, career, property (5a) | Prison takes months or whole years (needs carry-over); decide whether skipped years get one story or one each |
| World pressure (5b) | Events stay dated by year; events by month can come later |
| Academy, army (M7) | Multi-year commitments (carry-over) |
| Dungeons (M8) | An expedition spends months |

**Build order:**
1. Automatic rollover, "Let the year pass" with the quiet-rest rule, and the warning. Done (D77): playtested and approved by Dave, 2026-12-17.
2. Actions tab rework (Work, Train, Rest), with month costs designed with Dave. Done (D80): playtested and approved by Dave, 2026-12-18.
3. Activities that cross into the next year (carry-over). Done (D84): results land at once, the owed months come out of next year. Playtested and approved by Dave, 2026-12-18.

**Rule from now on:** every later milestone plan states the month cost of each new activity.

**Known weakness:** while the Actions tab is a placeholder and the card and scene are free, many years will end with "Let the year pass", close to Age Up renamed. The change pays off with step 2. A month cost for the card or scene is the expected next lever, left for later (Dave).

### Actions tab rework: plan (Dave, 2026-12-18)

Agreed with Dave in the design thread. Each activity offers a few **ways** to do it, built by the engine from age, paths and gold; each way has its own month cost. Names, ages and numbers below are placeholders: Dave sets them in the build step's plan. Checked against the roadmap: careers with ranks, promotions and a standing job that reserves months every year stay in 5a (they need the M4 economy), named mentors in 2.5f, skills in M3, healers and illness in M4, and stress, morale and rest quality in M7.

**Work**
1. **Odd jobs**: 1 month, from age 8. Small pay, no risk. Fills leftover months.
2. **Hard labour**: 3 months, from age 12. The best pay early on, from Strength and Endurance. The only way to work that adds labour strain (today any work adds it).
3. **Your trade**: 3 months, at rank 1 in a path (pick which path if several). Pay from that path's key attributes, and the path grows a little. Each of the 13 paths needs a short work name ("Copy texts", "Guard caravans"); creative, so Dave writes or approves them.

Pay stops using the average of all ten attributes; each way uses its own. Restless counts years in the same way of working, so switching resets it; Imaginative keeps its −1 pay. Repeats in a year still give 0.6 of the last. Gold buys little until the M4 economy, so pay numbers are placeholders M4 tunes.

**Train**
1. **Practise**: 1 month, from age 3. One attribute, small gain. Fills leftover months.
2. **Drill hard**: 3 months, from age 8. Today's training, unchanged (D49).
3. **Study your path**: 3 months, at rank 1 in a path. Trains the path's two key attributes (a smaller gain on each) and grows the path more than working the trade does.
4. **Pay a teacher**: 3 months, from age 6, costs gold (one placeholder price; M4 tunes it). A bonus on the roll and no injury. A named mentor replaces it in 2.5f. Kept by Dave as the first use for gold.

A natural 1 only hurts on a physical attribute (the `physicalAttributes` list the tooltips use); on a mental one it only wastes the months. The Train line in every attribute tooltip (D78, `attributeGuide`) is updated in the same PR.

**Rest**
1. **Rest**: 1 month. Heals health, as today.
2. **A quiet season**: 3 months. Heals more and clears some recoverable strain, the only active way to recover from hard years.

Watchful keeps its −2 when resting away from home. Feasting, drinking or a paid holiday wait for stress and morale (M7): without it they would be a dearer Rest.

**Starting numbers** (Dave left them to Claude, 2026-12-18; a full rebalance comes once most systems are in). For scale: today's Work pays about 6 gold for 3 months, a year-card option of normal impact grows its path by 0.5, and Drill hard works on a d20 of 5+.

| Way | Months | Result |
| --- | --- | --- |
| Odd jobs | 1 | 1d4 gold |
| Hard labour | 3 | 2d6 + (Strength + Endurance) / 4 gold, about 9.5 at average attributes; labour strain 0.08 for the year (the existing value) |
| Your trade | 3 | 1d6 + (the two key attributes) / 4 + 2 per path rank gold: about 8 at rank 1, about 16 at rank 5, so it passes hard labour around rank 2; the path grows 0.25; no strain |
| Practise | 1 | d20: 11+ gives +1 (scaled with the attribute, D23); a natural 1 hurts on a physical attribute |
| Drill hard | 3 | Unchanged (D49) |
| Study your path | 3 | One d20 for each key attribute: 8+ gives +1, 18+ gives +2 (scaled); the path grows 0.5, twice the trade |
| Pay a teacher | 3 | 10 gold (about one 3-month stint of work); +5 on the d20; no injury |
| Rest | 1 | 1d6+2 health, as today |
| A quiet season | 3 | 3d6+6 health (about 16.5, more than three rests with repeats) and 25% of current strain cleared |

Repeats in a year give 0.6 of the last for every way (unchanged). Ages as listed above.

**Trade names** (approved by Dave, 2026-12-18): Faith "Serve at the shrine", Warrior "Stand guard", Mercenary "Guard caravans", Scholar "Copy texts", Arcane "Grind reagents for coin", Craft "Take craft commissions", Trade "Run a market stall", Wilds "Hunt and trap for market", Healer "Tend the sick", Shadow "Run quiet errands" (harmless on purpose: crime is 5a), Court "Clerk for a noble house", Wanderer "Guide travellers", Hearth "Keep house for others".

Built in D80. Ages Claude added (not in the plan): your trade from 12, study your path from 6. The carry-over step (3) designs the pending-commitment shape that careers (5a), prison and the academy reuse.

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
| Village variety: more village spots and options, so Faith stops winning most lives | ✅ | balance | Dave's note after the year-card playtest. Done in batches 3 to 5: Faith now wins 10% of simulated lives (was 64%) |
| Rank-gated options: some year-card options only appear past a rank in a path | ⬜ | | Approved by Dave as the step after the year-card playtest **Audit 2026-12-24, covered by this row:** mercenary is never anyone's strongest path, half its adult options need rank 2 or 3 (B8); the arena is almost never offered without warrior rank, 223 of 300 capital lives never saw it (B7). Decide both inside this row |
| Capstone perks and titles for path ranks | ⛔ | | Not decided. Dave's concern: fixed per-path perks don't fit hybrid builds. Idea to design: titles and perks built from parts of the character's top 2–3 paths, so 13 paths don't need 78 hand-written combinations |

### 2b: year scenes and the scene package (D34-D49, D51, D52)

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| Year scenes: 9 templates, beats, free-text replies, AI reads intent, engine rolls (D34, D36) | 🟩 | unit, e2e | Fights are one check until Milestone 4 (D35, D42) |
| Odds before you roll, Rethink, roll at once (D44) | 🟩 | unit, e2e | Shown in the roll window since D88 (play screen step 7) |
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

### Scene topics fit the scene, replies answered first (D97)

Playtested and approved by Dave on 2026-12-24, merged in PR 47. Dave, playtest 2026-12-19: a woman scavenging the rubbish heaps brought up "magic is everywhere" out of nowhere, and when he asked about it and failed, nobody reacted.

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| Each knowledge entry for ordinary scenes names who would know it (`knownBy`); the narrator uses one of them or an object, with a reason from the scene | ✅ | scenes.test | The 12 `knownBy` lists: Claude's draft, approved by Dave 2026-12-24 |
| The topic comes up in the first or second moment, whichever fits | ✅ | scenes.test | |
| A failed question about the topic gets a reaction in the story; a mixed result answers grudgingly | ✅ | scenes.test | Story words only, no new game cost |
| The scene's own hint is not blocked by the 3-rewards-per-scene cap | ✅ | scenes.test | |
| The reply reader counts loose follow-ups as going after the topic | ✅ | scenes.test | |
| Replies answered first, sized to the roll; learned facts said by someone; an answer counts as progress; the ending pays off what the scene raised (Dave, pilgrimage playtest 2026-12-24) | ✅ | scenes.test | |
| Questions and examines get 80 words instead of 60 (a third more than the normal cap) | ✅ | scenes.test | Dave approved |
| A forced option (F9) gets its own opening, also twice in one year and after a restart | ✅ | debug.test | It reused the year's earlier scene |

### To-do from the audit (Part C, the childhood options PR)

| Item | Status | Where |
|---|---|---|
| A lead's payoff teaches only that lead's knowledge (D51) | ✅ Done | PR 5 (166def1) |
| D50 wording on the 45 options and 6 retags; proposal added as `docs/content/year-options-batch-03-childhood.md` | ✅ Done | PR 5 |
| Engine facts and the plain fallback in first person, to match narrator v3 | ✅ Done | PR 5 |
| The scene hint uses its own random stream | ✅ Done | PR 5. Saves from before PR 5 failed the replay check (rule changes); since D72 they check OK from a checkpoint |
| Offline reading needs a real question word to pursue a hint, not a bare "?" | ✅ Done | PR 5 |
| PROGRESS updated for the new options | ✅ Done | PR 5 and this audit |
| A certain act could learn the hint with no roll | ✅ Done | Audit B1 |
| "You die." and some action lines are still second person | 🟨 Partly | The death line is now third person ("Ilse dies.", D67, text in rules.yaml). Other action lines still to do, with Dave's OK on the text **Audit 2026-12-24, covered by this row:** a few on-screen texts are out of date and player-facing sentences still live in engine code (d5, d29); move them to the lore files together |

### Death and epitaph (D65), in three steps

Design: `docs/design/lifespan-and-ageing.md` and `docs/design/death-and-epitaph.md`.

| Step | Status | Tests | Notes |
|---|---|---|---|
| 1. Event log importance: each line scored 1–10 by rules in `rules.yaml`, with reasons; Event log section in the debug panel | 🟩 | importance.test, debug.test, e2e | D66. Merged in PR 14 |
| 2. Death: body age and strain, lifespan modifiers, old-age warnings, the life really ends, the death record | 🟩 | ageing.test, actions.test, debug.test, e2e | D67. Merged in PR 16. Bloodline ageing speeds wait for Dave (row below). Real-play balance sim (150 lives, working every year from 10): deaths at 61 / 68 / 73. Playtest round 1 fixes: earlier warnings, frailty |
| Ageing speed per bloodline and which options add strain | ⛔ | | Waiting on Dave, before long playtest lives and step 3 at the latest. Set `ageing.bloodlines` in `lore/rules.yaml` (1 = normal, 0.6 = about 140 years). Claude's suggestions: Everlasting Spring 0.6, Unbroken Giant 0.8, Forgotten Genesis 0.8, Perfect Vessel 0.8; maybe a dark price for Devourer or Last Ember. Also which year options add strain (drink, hard trades: `ageing.optionStrain`). Every bloodline ages normally until then (D67) **Audit 2026-12-24, covered by this row:** the lifespan design doc's arena target and "telegraphed" line do not match the game (B23, B7, B9); settle with the early-death decision (audit problem 10) |
| 3. Death screen and epitaph: headstone line, epithet, chronicle paragraph, hidden traits revealed, facts panel, deathbed scene, no-AI fallback | 🟩 | epitaph.test, ageing.test, e2e | D70. Merged in PR 20. Content approved by Dave as drafted; all texts in `lore/epitaph.yaml` |
| Review the epitaph texts | ⛔ | | Reminder (Dave, 2026-12-17): when Milestone 2 is finishing, go over `lore/epitaph.yaml`: the epithets and their rules, the last-moment choices and closing lines, the AI's tone line and the no-AI template. Each field is explained in `docs/design/death-and-epitaph.md`, "Where to change the epitaph". The drafted texts are in use until then (D70) **Audit 2026-12-24, covered by this row:** the epitaph is built from game log lines and leaves out leads, threads and memories (A29, C7); fix that first so Dave reviews the final form |


### Save fix (D72)

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| Save fix: rule fingerprint on each action, checkpoints when rules change so "Check save integrity" replays only from the last one, save-format upgrades on load, a library of old saves that CI opens every run | ✅ | save-fix.test, save-library.test, store.test, e2e | D72. Plan approved by Dave 2026-12-17 without the backup step; playtested and approved by Dave 2026-12-17. Lives from before it get a checkpoint the first time they are opened, so the integrity check no longer reports a false FAILED. |

### Every game document in the repository (D90)

Dave, 2026-12-20: the repository alone should hold everything about the game, so another AI tool can keep developing it.

| Deliverable | Status | Tests | Notes |
|---|---|---|---|
| `AGENTS.md` onboarding with the project rules; `docs/reference/` with every lore text, design draft, planning doc, art prompt and reasonably sized concept image from the project files | 🟩 | docs only | Big files listed as kept outside in `docs/reference/README.md` |

### Fixes from Dave's playtests

| Issue | Status | Notes |
|---|---|---|
| A new life starts at 80% health (Dave, 2026-12-16) | ✅ Fixed | `startingHealth: 80` in `lore/rules.yaml` was a Milestone 1 placeholder; `createInitialState` copied it as the newborn's health. Dave chose 100, so newborns start at full health |

## Milestone 2.5 — NPCs and relationships

Big and complex, so it has its own milestone (D37). Comes after Milestone 2 is merged. Full design for Dave's review: [Milestone 2.5: NPCs and relationships design](https://claude.ai/artifact/EMxBtVuj8Yp8TQtqhjpnpD). Nothing here is built until Dave approves the design. Each step follows D29: plan, content to Dave, build and test in one PR, Windows build and playtest, approval.

**Core rule:** NPCs are engine records, relationship numbers and memories are owned by the engine, and the AI only writes the words. The AI can propose relationship changes inside a scene's rule sheet, the same way scene rewards work (D34).

| Step | Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- | --- |
| Design | Dave's review of the Milestone 2.5 design, and its open questions: two numbers (affection and trust) or one score; family chosen, rolled or both; NPCs dying without you involved; who writes key NPCs per region; romance and marriage here or in Milestone 5 | ⛔ | | Waiting on Dave. Nothing here is built until the design is approved |
| 2.5a NPC records | Key NPCs (hand-written, 5–10 per region), generated NPCs (10 per region, engine-rolled from owner tables, seeded, no AI call), passing NPCs from scenes; one record shape for all | ⬜ | | D16, D17. Record: name, age, sex, home, occupation, social rank, ten attributes, 5 traits with effects, bloodline, paths, memberships, alive, backstory. Presence (Dave, 2026-12-19): every NPC has a current location the engine checks; a scene reply or typed deed that acts on someone who isn't there ("I give Hella her knives back" during an academy scene, Hella in another town) is refused with where they are, never narrated as if present **Audit 2026-12-24, waits for this step:** the narrator re-invents people (a parent forgotten by age 8, the name Mara on six people, four mages offering the same apprenticeship), and after a move the old village's people still turn up, because nobody is recorded or tied to a place (findings C6, A26, C4, A28). A stopgap in memory is on the fix list |
| 2.5a Key NPCs and NPC tables | 5–10 key NPCs per region; the contents of the generated-NPC tables (O11) | ⛔ | | Waiting on Dave's lore. Reminder (Dave, 2026-12-16): remind Dave before 2.5a starts |
| Races | Races and peoples (Dave, 2026-12-19): NPCs belong to different races, and the player picks a race at character creation. Each race has its own pluses and traits, what it is good at and what it is bad at | 💡 | | Not designed yet. Races, their strengths and weaknesses are Dave's content. To settle in the design: how a race differs from a bloodline and a realm, how race and bloodline combine (race sets the base pace, the bloodline shifts it, for example multiplied) and which races live in which realm. **Ageing (Dave, 2026-12-19):** both the race and the bloodline have a say in how fast you age (D65, `ageing` in `rules.yaml`); NPCs age by the same rule. Lilith's new people (Sovereign tier, Milestone 7) builds on it. Moved from Milestone 7 |
| 2.5a Rising to matter | Importance score; above a threshold a generated or passing NPC becomes a key NPC (backstory, goal, secret written once and stored) | ⬜ | | A village kid can become your lifelong rival |
| 2.5b Family | Family situation at birth (chosen or rolled): both parents, one parent, kin, temple ward, orphanage, street child; parents and siblings as NPC records; background limits the situation; family options check it | ⬜ | | Placeholder situations; table and odds from Dave. Dave's note: year-card options like "Follow a parent at work", "Listen to bedtime stories", "Help at home", "Help in the kitchen" and "Tend the family animals" need a family; an orphan gets orphanage options instead. Backgrounds like Temple Orphan and War Orphan set it |
| 2.5c Relationships | Affection and trust (−100 to +100), labels (friend, rival, enemy, mentor, lover, spouse, sworn, betrayed), changes capped per scene, traits shift changes, drift to neutral 2 a year | ⬜ | | Relationships feed the year card like standing does |
| 2.5c Unlocks | Mentor boosts study, rival adds arena bouts, noble friend opens court options, enemies trigger scenes against you, spouse and children unlock family options | ⬜ | | Romance and marriage rules in a later content batch |
| 2.5c Asking someone for something | Whether a typed ask (borrow, a favour, a loan) needs a roll at all depends on the NPC: their personality, how well they know the character and how much they trust them. A friend who trusts you just lends the knives; a wary stranger needs a Charisma roll, or refuses. Until NPC records exist, asking is a deed that can fail (D75) | 💡 | | Dave, 2026-12-19, from the open threads playtest |
| 2.5d NPC memory | Per-NPC memories of you (year, event, feeling, weight); top 5 go into the prompt; small ones fade, heavy ones never do; NPCs only know what they saw. Keyword activation (Dave, 2026-12-18, D87): memories hang on the NPC record by its id, like a small lore book; when the player types a name or the NPC is in a scene, the engine finds the record and its memories come along, however old. Players only ever type names, never ids | ⬜ | | Guards against the AI forgetting or inventing history **Audit 2026-12-24, waits for this step:** this is the full fix for the narrator forgetting people after three years (C6, A26) |
| 2.5e Living world | Yearly tick for known and key NPCs: age, grow, marry, have children, move, fall ill, die, rise; NPC-to-NPC relationships; events that touch you become story lines | ⬜ | | No AI call; other regions ticked on arrival. NPCs age with the same body-age function as the player; powerful characters can live 150 years or more (D65) |
| 2.5e Deaths with lasting effects | When a character dies, especially a powerful one, the world reacts: heirs, a grave as a place, rumours, a faction losing its leader | 💡 | | Dave, 2026-12-16. Builds on the death record; continues in later milestones |
| 2.5f Hooks | People met in year scenes become NPC records; people options name real NPCs; new options from relationships (train with mentor, settle a score, visit your mother) | ⬜ | | Dave's note: "Make a friend" and "Court someone" should create or deepen a real relationship with a named NPC instead of only raising Charisma **Audit 2026-12-24, covered by this row:** hooks are saved for people the story never showed, and nothing reads them (C24) |
| 2.5f Relevant lore per scene | Each scene gets the world core plus 1 to 3 relevant entries (places, people, bosses); wire the visibility and secret layer into prompts | ⬜ | | From the audit (D54). Today scenes get the world core and the character's knowledge lines; the secret layer exists and is tested but isn't in prompts yet **Audit 2026-12-24, waits for this step:** confirmed in real prompts, only the world core is sent, no place, person or boss entries **Audit 2026-12-24, covered by this row:** the knowledge layers and secrets are wired into no prompt (C20) |
| 2.5f People tab | Bottom-bar tab: family, friends, rivals, others; affection and trust bars, labels, last memory; NPC card with portrait slot | ⬜ | | |

**Risks:** the AI drifting from the records (a dead NPC returning, a forgotten betrayal), guarded by engine-owned records and tests; prompt size as you meet more people, guarded by only putting NPCs in the scene into the prompt.

## Milestone 3 — Skills

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Teachers who really teach: a mentor or lead reward that promises teaching gives a skill or a lesson | ⬜ | | **Audit 2026-12-24, waits for this step:** the hermit's lead ends on "I said I'd teach you" and nothing teaches, because skills do not exist yet (audit report, sunken tower table). Ties in with mentors in 2.5c |
| Magic lore pass: schools of magic and their laws (O2, O12), approve the Weapon Skills draft, what transcended techniques look like, rank names, the open magic and weapon items in `lore/game-rules.md` | ⛔ | | Waiting on Dave. Reminder (Dave, 2026-12-16): remind Dave at the start of Milestone 3 planning. Ranks and transcendence are used in Milestone 7 |
| Skill creation from free text (magic and martial) | ⬜ | | |
| Closed list of building blocks (magic and martial) | ⬜ | | |
| Attempt results: success, prototype, failure with side effect, research goal | ⬜ | | |
| Skill records with version history | ⬜ | | |
| Skill book UI | ⬜ | | |
| Usage log with context per use | ⬜ | | |
| First evolutions (pattern-based, anti-farming) | ⬜ | | |
| Emergent paths and their names | ⬜ | | Paths are recognised mainly from skills created and used (plan: systems without a milestone) |
| Witness tracking: who saw a cast | ⬜ | | Logged from the first spell, so Milestone 7's world reaction to public feats has data |
| Gods' ideals and themes | 🟩 | | Approved by Dave, 2026-12-17: six gods with one ideal each and about 5 themes (table in the [traits doc](https://claude.ai/artifact/46m6rf6jRe848PVgzbWCuo)). The Unfinished God holds what humanity rejected; its name and themes stay out of player-facing text until its secret is unlocked |
| Trait evolution (trait tiers 2 and 3, Awakened and Ascended): a seed used enough evolves; the AI proposes branches from the fixed effect list, the engine checks each tier's own point budget, you pick | ⬜ | | Dave, 2026-12-16 and 2026-12-17. Reuses the skill evolution rules. Each branch belongs to a god (or is Self-Made); only gods your play leaned toward are open, the rest dimmed with a hint; before its secret is unlocked the Unfinished God's branch is unnamed, with no god slot. You may hold a seed up to about 5 years, then you choose a branch yourself. Traits never add a menu button; active powers are skills. **Cap (Dave):** seeds and evolution are the only trait work until every system the Sovereigns need is in the game |
| Real exclusions between powers (holy magic versus necromancy, opposing affinities, rival gods' blessings) | 💡 | | Dave, 2026-12-17: choices should close doors, and Adam (Sovereign) needs something to break. Also for the faith system |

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
| Economy: prices, income, upkeep, what money buys | ⬜ | | D68, **high priority**, first step of M4; placeholder, not designed. Builds on gold and the reward system. Items, selling and property all need it. Prices and content go to Dave first **Audit 2026-12-24, waits for this step:** typed deeds sell, eat and repay things in the story while the pack and the gold stay unchanged, and a tavern paid profits with no roll (A15, A36, C9, C15). Until this step a prompt rule tells the narrator items and gold cannot change hands in a deed |
| AI-generated items with game-approved granting and rarity check | ⬜ | | |
| Inventory (use, give, sell, examine) | ⬜ | | Dave, 2026-12-17: becomes a full inventory system together with equipment (next row). Placeholder, not designed; design waits on Dave. Dave, 2026-12-19: items gained in a deed, scene or deal (borrowing, buying, a gift, a find) show up in the inventory, like borrowing Hella's knives in a typed deed. Engine first: the AI's reading only proposes an item from the engine's tables and the engine grants it (D34); a borrowed item keeps its owner and opens a thread to give it back (Open threads, M2). Deeds today give no items (D75) |
| Equipment: equip slots and gear effects on stats and combat | ⬜ | | Dave, 2026-12-17. Placeholder, not designed; slots, gear and effects go to Dave first. The engine owns every number (slots, bonuses, durability); the AI only describes gear. Comes after the inventory and before turn-based fights, which read gear from it |
| Turn-based fights (attack, skill, defend, observe, flee, item, custom) | ⬜ | | |
| Lasting injuries and death in combat | ⬜ | | Dave, 2026-12-16 playtest: cutting off a leg in a scene should be a real lasting injury with effects, such as a lost limb. Today only a disaster roll gives a lasting wound, and what the player writes is only an attempt |
| Illness and injury outside combat (disease, accidents, healers and cures) | ⬜ | | D68, placeholder, not designed. Builds on body age and strain (D65). Includes illness as a cause of death, left out of D65 because without an illness system it would be random dice. Plague as a world event waits for the Milestone 5b scheduler **Audit 2026-12-24, waits for this step:** outside the arena nothing but age ever kills, so every early death reads "Died of old age" (B18, B9) |
| One owner-authored boss with phases and weaknesses | ⛔ | | Waiting on Dave: one boss's lore (O3) |
| Arena fights as real combat (ranked tiers, champions) | ⬜ | | Dave, 2026-12-15 |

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
| Crime and law: stealing and other crimes, being seen, getting caught, fines, prison, bounties, outlaw status; laws that differ by realm | ⬜ | | D68, **high priority**; placeholder, not designed. Needs economy (M4) and NPC memory and witnesses (2.5d) |
| Career and property: jobs with ranks and promotions; owning a house, shop or land, with upkeep and income | ⬜ | | D68, placeholder, not designed. Includes the standing job that reserves months every year (moved here from the Actions tab rework, Dave 2026-12-18); it plugs in as a new way to Work. Needs economy, paths and NPCs. Separate from the academy and military ideas in Milestone 7 |
| Reputation: fame and infamy that NPCs, prices, laws and year-card options react to | ⬜ | | D68, placeholder, not designed. Builds on renown per realm and repute (M2) and NPC memory (2.5d); today few things read them. Milestone 7's world reaction to public feats is its big-feat part |

## Milestone 5b — World pressure

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Central mystery and world deadline (O3) | ⛔ | | Waiting on Dave |
| Full scheduler with lore events and choice follow-ups | ⬜ | | |
| World events: a war, a plague, a new ruler happen on their own and show up in the story and on the year card | 💡 | | Dave, 2026-12-16. Runs on the scheduler |
| Returning consequences: what you did years ago comes back (a rival you made, a debt, a favour owed, a crime someone saw) | 💡 | | Dave, 2026-12-16. Builds on story hooks, leads and the scheduler's choice follow-ups **Audit 2026-12-24, waits for this step:** nothing on later year cards follows from finished leads, grudges or promises; a finished lead simply vanishes (A44, A23). The threads already exist and the card ignores them, so a small form could be pulled forward |
| World deadline | ⛔ | | Waiting on Dave (row above) |
| Key NPC progression (rules-based, no AI call) | ⬜ | | |
| Four layers of truth (canon, save, player knowledge, NPC knowledge) | ⬜ | | |
| Clue chains for secrets | ⬜ | | |
| "Look up lore" tool mid-response | ⬜ | | Most useful once clue chains gate what the player may know |
| Discovery encyclopedia | ⬜ | | |
| Pacing director (tension value and phases) | ⬜ | | The simple tension value comes in Milestone 2 |
| Batch API for summaries | ⬜ | | Only worth it once the summary jobs exist |
| Lore leak tests | ⬜ | | |
| Faith system: devotion, favor, joining, leaving, turning and renouncing, temples and priests reacting, blessings, divine quests, divine tension | 💡 | | Dave, 2026-12-15 and 2026-12-16; temples as places arrived in 2b. Needed before the Sovereign trait tier. A trait that resonates with a god you don't serve gives the choice to stay loyal (weaker), turn (traitor to your old faith) or hold both in secret (heretic). A trait's god changes only through a big story moment, at a cost. Come back to the traits design doc and thread when this is built |
| Godless lives (the Self-Made): godless traits evolve along their own Self-Made branches, unique but with no temple support | ⬜ | | Dave, 2026-12-16: a life with no god must be possible. Decided 2026-12-17: you become godless by renouncing at a story moment, never by drifting |

## Milestone 6 — Playtest and tune

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| 30-minute session notes | ⬜ | | |
| 1-hour session notes | ⬜ | | |
| 3-hour session notes | ⬜ | | |
| Repetition and boring-year fixes | ⬜ | | **Audit 2026-12-24, waits for this step:** from age 20 the card repeats about eight options and each year reads as a fresh short story with a new teacher (audit report, "Does a whole life make sense") |
| Full rebalance of attributes, gold and rewards | ⬜ | | Planned since the Actions tab rework ("a full rebalance comes once most systems are in"). **Audit 2026-12-24, waits for this step:** attributes and gold grow without limit; one character reached Intellect 1,494 by age 36, with single scenes giving +560 and +691 (B12, A31) |
| Longer big scenes: templates with 4 and 5 beats | ⬜ | | From the audit (D54, B2): big scenes promise 3 to 5 beats, but most templates have 3 written. A content step; texts go to Dave first |
| Time-cost and dice tuning | ⬜ | | |
| Model comparison on shared scenarios (tone, dark themes) | ⬜ | | |
| Real cost per life measured | ⬜ | | |
| Embeddings search | ⏸ | | Only if keyword retrieval misses too often; the handover says keywords and tags are enough to start |
| Settings and onboarding: text speed, a spending cap per life the player sets, a short first-life tutorial | ⬜ | | D68, placeholder, not designed. Settings already has AI keys and models per function (D30, D41). Needed before anyone but Dave plays |

## Milestone 7 — Depth

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Breakthroughs and transcendence | ⬜ | | |
| Mutations, prototypes, lost knowledge, combining skills | ⬜ | | |
| Magic and martial ranks | ⬜ | | Rank names are proposals |
| Emergent paths with AI-named titles and per-path ranks (also for non-combat paths) | ⬜ | | |
| Earned traits: traits from how you lived (years of fighting give *Scarred*) | 💡 | | Left out of the trait steps for now (Dave) |
| Strain testing with Midas | 💡 | | Dave, 2026-12-17: Midas (Sovereign) makes abilities cost nothing, so strain is the only limit left. Playtest strain hard when Midas is built |
| Races and peoples | ➡️ | | Moved to Milestone 2.5 (Dave, 2026-12-19). Lilith's (Sovereign) new people, descended from the player through her infection, still comes with the Sovereign tier and builds on that row |
| Stress and morale (mental strain, motivation, rest quality, emotional distress) | 💡 | | Dave, 2026-12-17: seven of the ten seed downsides need it (Hungry, Possessive, Competitive, Attached, Sensitive, Watchful, Restless). Until it exists, seeds use only systems that exist. Placement is a proposal |
| Crafting paths (artificer, alchemist, scholar) | ⬜ | | Reuses the Milestone 3 create-and-evolve system |
| World reaction to outstanding public feats | ⬜ | | The big-feat part of the reputation system (D68); uses Milestone 3's witness tracking |
| Artifacts | ⬜ | | |
| Titles with powers and obligations | ⬜ | | |
| Factions and politics | ⬜ | | |
| Ruling a realm and ruling style | ⬜ | | |
| Kingdom management with buildings | 💡 | | Dave, 2026-12-16: idea only, no design yet. Goes with ruling a realm |
| Academy or school system | 💡 | | Dave, 2026-12-16: idea only, no design yet. Placement is a proposal |
| Military system | 💡 | | Dave, 2026-12-16: idea only, no design yet. Placement is a proposal |
| Academy and army options leave the year card | 💡 | | Dave, 2026-12-16: when those systems are built. Each option removed gets a replacement on the same main path, so the 6-per-path balance holds (D60) |
| Lore for the big institutions and buildings (universities, academies, fighting schools, guild halls, temples) | ⛔ | | Waiting on Dave. Reminder (Dave, 2026-12-16): remind Dave before the academy, military and kingdom-management planning starts |
| Successor in the same world: after a death, a new character in the same world, where the old one is history (a grave, a legend NPCs remember) | 💡 | | Dave, 2026-12-16. Death records (D67) are kept apart from the world so this can be added without a rebuild. Lazarus (Sovereign reincarnation, Dave likes it) is parked until this exists |
| Legacy after death (O5) | ⛔ | | Waiting on Dave: whether and how legacy continues. Finished lives are kept in the save. Placement is a proposal |
| Sovereign traits (trait tier 4): Dave's 36 hand-written legends, one thread per god (plus the Self-Made), built only after every system they need is in the game | 💡 | | Dave, 2026-12-17: this is the last trait work, after skills (M3), items and combat (M4), NPCs (M2.5), faith (M5b), and the Milestone 7 rows above (breakthroughs, mastery, stress and morale, successor), races and peoples (Milestone 2.5). Rules from the audit (Dave, 2026-12-17, see the [traits doc](https://claude.ai/artifact/46m6rf6jRe848PVgzbWCuo)): one per life, never copied, inherited, fused or carried into a new life; one holder per Sovereign per world; its own point budget; Joan, Hammurabi, the debt legend, Faust, Tiresias and Odysseus run on engine records, never AI judgement. **When designing this tier:** define the triggers and vague terms ("big moment", "far stronger", "under your protection", "deep bond") and revisit hidden conditions that have no system behind them |

## Milestone 8 — Special zones

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Dungeon mode (rooms or floors, traps, loot, rests, fights) | ⬜ | | |
| Big multi-floor dungeons, each ending in a big boss | ⬜ | | Dave, 2026-12-15 |
| Zone rules that bend the game | ⬜ | | |
| World events opening and closing zones | ⬜ | | |
| One owner-authored zone (for example the inverted sky castle) | ⛔ | | Waiting on Dave: one zone's layout and rules |

## Milestone 9 — Presentation

| Deliverable | Status | Tests | Notes |
| --- | --- | --- | --- |
| Dave's existing 2D art earlier than Milestone 9 | ⛔ | | Waiting on Dave (open question from the roadmap). Proposed: yes for existing 2D art as soon as image slots exist, since it costs nothing per life; generated images and 3D stay here |
| Generated portraits at life stages | ⬜ | | |
| Key-moment images (background, budget, cooldown, off switch) | ⬜ | | |
| Batch API for image briefs | ⬜ | | |
| Gallery | ⬜ | | |
| 2D portraits and boss art with simple motion | ⬜ | | |
| 3D models (Three.js viewer, static fallback) | ⛔ | | Waiting on Dave: which boss or character gets the first animation, and which animations (idle, attack, death). Proposed: the simplest humanoid model first |
| Licence check for Meshy and art tools | ⬜ | | |
| Final title, world map and regions (O1) | ⛔ | | Waiting on Dave, before release |
| Game-style play screen (pulled forward from this milestone) | 🟦 | moment.test, hud.test, e2e | Dave, 2026-12-18: the play screen feels like a plain UI with too much text, not a game; he picked the concept in `main-menu/gameplay-concept/game-style-concept.png` and asked to make it work. Slot: built after the Actions tab rework is merged (Dave). Plan and steps below, approved by Dave on 2026-12-18 (step 1 as written). Steps 1 to 4 built (D81, D82; Dave asked for the whole concept at once on 2026-12-18), playtested and approved by Dave on 2026-12-18 (PR 34). Step 5 (shorter AI text) built (D83), playtested and approved by Dave on 2026-12-18 (PR 36). Step 6, the face-off view, parked by Dave (a maybe for much later) |
| Immersion pass for the play screen (later) | ⏸ | | Dave, 2026-12-18: brainstormed and parked for a later stage, after the game-style play screen steps are done. Ideas and concept pictures below. Pick up again in the "Make an immersive play screen concept" thread |

### Game-style play screen (Dave, 2026-12-18)

The concept: the place's art fills the screen with its name banner; a dialogue box shows only the current moment, with the speaker's portrait; older story moves behind a Chronicle icon; big choice buttons show only the attribute and the risk; few numbers on screen (a health bar, coin, 12 month diamonds); the character's portrait top left; an icon rail on the right for the panels; an hourglass for "Let the year pass". The names and lines in the picture (the smith, Bellwake) are placeholders, not content.

**Slot:** after the Actions tab rework is merged (Dave). **Plan approved by Dave, 2026-12-18**, step 1 as written. **Steps 1 to 4 built (D81, D82)**: Dave asked on 2026-12-18 for the whole concept at once instead of one step at a time. Waiting on Dave's playtest. One step at a time, each with its own plan, pull request, Windows build and playtest. The engine does not change: this is presentation only.

| Step | What it includes | Needs from Dave |
| --- | --- | --- |
| 1. Dialogue box and choice buttons | The story feed is replaced on the play screen by one dialogue box with only the current moment (narration, then the line someone says in gold). Scene replies and year card paths become 2 to 4 big buttons: icon, short label, the attribute it rolls and SAFE or the odds in red. The "or do something of your own" line sits inside the box. Long narration is split into pages, clicked through, instead of being cut. The old feed stays reachable as the Chronicle | The look of the box and buttons (done in the concept) |
| 2. Screen frame | Built (D82): the place's picture fills the screen; top left the player's portrait in a gold ring with name, age, year, background, a health bar and coin; top centre the moment's gains as chips; top right the place name, realm and season (from the months spent) and 12 month diamonds; a diamond icon rail on the right (Character, Inventory, Actions, Relationships later, Travel, Life Log, Settings, Main menu) opening windows over the scene; the round hourglass for Let the year pass. The old top bar, left menu, side panel and bottom bar are gone | Done (Dave, 2026-12-18: "make it look like this") |
| 3. Place art | Built (D82): Dave's pixel-art Bellwake is the background behind every place (Dave's pick, 2026-12-18). More pictures can be added later by place kind: they drop into `assets/places/` named `<kind>-<name>.webp` and each place keeps the same one | Done: Dave's art. Later: one picture per place kind |
| 4. Portraits | Built (D82): the Crimson Elf portrait for the player in every life (Dave), until generated portraits arrive in this milestone. In a scene, one of Dave's 25 villager portraits stands on the dialogue box in an arched gold frame, the same one for the whole scene, picked at random by the scene, not by role, age or sex (scenes have no speaker data until NPC records, Milestone 2.5) | Done: Dave's portraits |
| 5. Shorter AI text | Built (D83): every AI text shown in the dialogue box (scene moments, the story of a typed action, the year opening) is capped, narration and dialogue together. Dynamic (Dave): 60 words for an ordinary moment, 120 for a big one (a big scene, a triumph, a disaster, a twist). Both numbers can be changed in the debug panel (F9), 0 = no cap. Only the prompt asks for it; an overrun is paged, never cut, and stays whole in the Chronicle. Playtested and approved by Dave, 2026-12-18 | Done: 60 and 120 (Dave, 2026-12-18) |
| 6. Face-off view | Dave's theatre concept (`play-screen-theatre-concept.png`, 2026-12-18): the scene darkens, the player's portrait on the left and the other person's on the right, the place name and season at the top, narration and the spoken line in the middle, and the choices as 2 to 4 tall numbered cards (icon, label, attribute, safe or risky) with "or do something of your own" under them. Shown only at risky moments: when a choice can really fail (Dave's pick, 2026-12-18); the normal screen stays for everything else. ⏸ Parked by Dave (2026-12-18): a maybe for much later, not the next step | Done: risky moments only. Names on the right side wait for NPC records (Milestone 2.5); until then the portrait's role |
| Fix: year choice details | Built (D86): each year choice shows its scene size under its name, the wildcard is marked "A different road" in violet and follow-ups say "Follow-up" again (lost in D81, found in Dave's playtest). Concept approved, playtested and approved by Dave, 2026-12-18 (PR 40) | Done |
| Fix: quick years never twist | Built (D95): a "Quick, plays itself" year always plays itself; only a "One moment" year can twist into a longer scene, and the name plate then says "A twist" (Dave's playtest and pick, 2026-12-19). Playtested and approved by Dave 2026-12-24, merged in PR 47 | Done |
| 7. Roll window | Built (D88; since D99 the die lands as soon as the engine rolls and the story is written after it): the odds card becomes a centred window, Dave's concept A: the five outcomes as a vertical ladder with a line-drawn d20 on the target line between Mixed and Failure, the bonus on its left and the target on its right, each row with its chance and the faces that land in it. The die is Dave's 3D marble and gold d20 (Meshy) with our numbers: Roll spins it on its place, never travelling (Dave), for at least 1.3 s, longer while the story is written, a click skips) and it settles on the engine's real face with a gold flash and sparks; where 3D can't run, the flat die tumbles instead; the result's row lights up and the sum shows (concept A2) until Continue. Scene replies and own deeds share it. Waiting on Dave's playtest | Done: Dave picked A and A2 (2026-12-18) and asked for the animation. Concepts in `dice-window/` in the project files |
| Later: dice sound | 💡 A short dice sound for the tumble and the landing (roadmap, kept out of step 7) | A sound, or approval to use a free one |
| Later: worn-materials UI art | Dave (2026-12-18) felt the frames and buttons look generic, not dark fantasy, and picked painted worn materials (iron, stone, parchment, wax) as the direction, then parked it: the screen stays as it is for now. Brief with the 11 pieces needed: `play-screen/ui-art-brief.md` in the project files | Parked by Dave. Needs the art pieces before any code |

**Costs, honestly:**
- **Art is the big cost.** The concept works because of the painting behind it. Without art the new screen is an empty dark frame, so step 3 should not lag far behind step 2. Every new place or NPC type later needs a picture, or it falls back to its realm's.
- **NPC portraits can't be real yet.** Scenes have no NPC records until Milestone 2.5, so the speaker portrait in step 4 can only be a stand-in by role (a smith, a guard).
- **Shorter text means less story per moment.** Paging (step 1) keeps everything the AI writes; the cap in step 5 (60 words, 120 for big moments) also cuts AI cost a little. A flat cap would have erased the size difference between quiet and big moments (D46), so it is dynamic. The full text always stays in the Chronicle.
- **Numbers move, they don't vanish.** Odds, modifiers and the "read as" line go behind a hover or the Chronicle, so the odds card (D41) and debug panel keep working.
- **Two layouts for a while.** Until step 2, the new box and buttons sit inside today's frame. That is on purpose: step 1 can be played and judged on its own.

### Immersion pass for the play screen (parked, Dave 2026-12-18)

Not planned or approved yet: a list of ideas to choose from later, after the game-style play screen steps above are done. Back to the "Make an immersive play screen concept" thread when it starts. Concept pictures only, nothing built (in the project files, `main-menu/gameplay-concept/`):

- `immersive-play-concept.png` and `-annotated.png`: today's screen with the ideas painted in.
- `play-screen-cinematic-concept.png`: no boxes; the story sits on a dark fade at the bottom like a book page, choices as numbered lines, the NPC unframed and lit from the dark.
- `play-screen-journal-concept.png`: the story is written on a parchment page beside the scene; ink sketch of the NPC, a wax seal for Let the year pass.
- `play-screen-theatre-concept.png`: the town dimmed like a stage, player and NPC face each other, choices as three cards.

Ideas, cheap first:

1. Ambient motion: banners sway, chimney smoke, leaves or embers, the bell swings now and then.
2. Ambient sound: town murmur, anvil, wind; a real toll when the text says the bell tolls.
3. Words instead of odds ("Safe", "Risky, he might notice") with the exact number on hover. Open point: the odds card (D41) showed odds on purpose, and "Risky" alone hides 15% vs 45%, so keep the number on hover or use a three-step scale.
4. Gains told in the story (a coin clinks into the purse) in place of floating chips.
5. Reactive NPC portraits: blinks, a few expressions, a glance when you go for something risky.
6. Typewriter text with a soft voice sound; a click finishes the line.
7. Season and time-of-day tint (cold blue with snow in winter).
8. A candle that burns down one notch a month in place of the 12 month diamonds.
9. Letting the year pass becomes a moment: sand falls, the scene fades through the seasons.
10. The icon rail hides until the mouse reaches the edge.
11. Health shown on the portrait (wound tint, red edge), the bar only on hover.

A possible mix from the brainstorm: the cinematic layout as the default, the theatre layout when an NPC speaks, and the journal look for the life log or the epitaph screen. Every idea and its wording still goes to Dave first.

## Acceptance checks

From the handover. Each check gets a test once the milestone that introduces it is built.

| Check | First milestone | Test | Status |
| --- | --- | --- | --- |
| Save and reload keeps everything | 1–2 | store.test, e2e | 🟦 M1 part passing |
| Same seed and actions give the same mechanical results | 1–2 | actions.test, store.test (replay) | 🟦 M1 part passing |
| AI responses can't grant unapproved items, money or powers. **Audit 2026-12-24, covered by this row:** typed deeds sell, eat and repay things in the story, and the narrator grants what a reply names (audit problem 6, A15, A36, A35); the unused id check (C19) belongs here | 2 | | ⬜ |
| A retried action never applies twice | 2 | store.test | 🟦 M1 part passing |
| The game stays playable with a plain summary when the AI fails | 2 | ai.test (fallback), untold.test | 🟦 adapter part passing |
| Cost per life is tracked and stays within the set limit | 1–2 | ai.test | 🟦 M1 part passing |
| Unsupported skill effects become research goals or failures, with a reason | 3 | | ⬜ |
| The same skill evolves differently with different use | 3 | | ⬜ |
| NPCs don't know secrets they never learned | 5 | lore.test (visibility) | 🟦 lore filter passing |
| Owner lore is never contradicted | 5 | | ⬜ |

---

---

## Reference: the original plan (merged from the roadmap doc)

**Now (D69):** every open item from this plan is a row in its milestone's table above; this section is kept as reference only.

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
| Save and lore schemas change over 9 milestones | Old saves stop loading | Versioned schemas, SQL migrations from day one, lore version stamped on each save, a test that loads a save from every previous milestone. **Now (2026-12-17):** built (D72): save-format upgrades on load, rules fingerprints, checkpoints, and a library of sample saves that CI opens every run | M1 |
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

Generated items with a rarity check and grant decision by the game; inventory actions (use, give, sell, examine); equipment with equip slots and gear effects on stats and combat, numbers owned by the engine (design waits on Dave); turn-based fight scenes resolved by rules with AI describing only results; lasting injuries; one owner-authored boss with fixed abilities, phases and weaknesses. Cheap model for routine rounds, mid model for start and end.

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

**Now (D69):** every system in this table is a row in its milestone above. Dave's later ideas (academy, military, kingdom management, successor, legacy) are rows in Milestone 7.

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

**Now:** starting age 0 (D19), backgrounds and bloodlines (D26, D27), the core world summary is Dave's Ejdrad entry (D54), the year card replaced the category names question (D31), model per function (D30, D41). Still open: the starting region, world events, the API budget per life (rows in Milestone 2).

#### Later

- Placement of unassigned systems. Accept the proposed milestones for pacing, paths, ranks, world reactions and the others in the table above?
- Legacy. Keep finished lives in the save so legacy can be added later without a migration? Default: yes.
- Cost limit per life. The handover targets about $4 per 80-year life. What hard limit should the game enforce?
- Art earlier than M9? The handover adds art only after the loop is fun. Should Dave's existing 2D images (portraits, bosses, places) appear as soon as M2's image slots exist, with generated images and 3D staying in M9? Default: yes for existing 2D art, since it costs nothing per life.
- Which boss or character gets the first animation, and which animations (idle, attack, death)? Default: the simplest humanoid model first.

**Now:** still open, each a row in its milestone: cost limit (Milestone 2), legacy (Milestone 7), art earlier and the first animation (Milestone 9); the unassigned systems are placed (D69). The game already enforces a cost limit per save (default $5) until Dave sets the final number.

#### The roadmap's first next step

Once Dave approves this roadmap and answers questions 1–7, Milestone 1 starts. It ends with a Windows installer that opens the app, a passing test suite and the project documents, then stops for Dave's review. No game code is written before that approval.

**Now:** done. Milestone 1 was approved on 2026-12-14.

---
