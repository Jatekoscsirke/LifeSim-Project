# Changelog

All notable changes to The Hollow Age are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each entry names the milestone it belongs to.

Versioning: `0.<milestone>.<patch>` until a first playable release (for example `0.2.3` is the third patch during Milestone 2). Decision D15.

Section types used in each release:

- **Added** — new features
- **Changed** — changes to existing behaviour
- **Fixed** — bug fixes
- **Removed** — removed features (core mechanics are never removed without the owner's approval; link the decision)
- **Lore** — lore entries added or changed (with lore bible version)
- **Save format** — schema changes and migrations (old saves must keep loading)
- **AI** — prompt, schema, model or cost changes
- **Tests** — new or changed test coverage

---

## [Unreleased] — Milestone 2: two screens that could trap the player

### Fixed
- **A life that can't be opened** (a damaged save, for example) stayed on "Loading…" for good. It now says what went wrong, with Try again and Main menu (audit d1).
- **The death screen** had no way out when its epitaph could not be read. It now says so and offers Try again, and "Read the life log" and "Main menu" are always there, also while the epitaph is being written (audit d2).

### Tests
- The end-to-end test makes both calls fail, leaves each screen, and recovers with Try again.

---

## [Unreleased] — Milestone 2: no more empty AI stories (D101, audit problem 1)

### Fixed
- **About 1 AI story in 10 came back empty** and the player read the engine's raw line instead. The model's hidden thinking counts against the output limit (1,500 tokens) and often used all of it. Stories now think less, every job has a limit of 4,000, and a reply that is still cut off is asked again in the same words with 8,000 and the least thinking the model accepts.
- **A reply with an impossible and a possible half** ("I turn into a dragon, then I ask about the sunken tower") often had its question ignored. The narrator is now told to answer the possible half: 107 of 108 test replies did, against 40 of 108 before.
- **Pressing Continue on the roll window before the story had arrived** made the next reply open on the old roll's result, with no Roll button, so that reply was lost. The next odds card now always starts fresh, for scene replies and typed actions. Found by playing this change with the real AI; the bug was already in the game.

### Added
- **"The story for this moment didn't arrive. Your result is saved. Try again"** in the dialogue box when every attempt fails (scene openings, replies, endings, walking away, typed actions and the birth). Try again asks for the same moment: nothing is rolled, spent or logged twice. It survives a restart, and is over once the player acts again.
- `pnpm ai:check`: plays short lives on the real AI, half with much longer prompts, and counts empty stories, cut-offs and replies near the limit. Costs about $0.20 and stops at a budget.

### Changed
- When no story arrives, the engine's line is shown as a result and is no longer stored, or sent to later prompts, as if it were story. A finished scene or deed is still remembered by the engine's facts, and the told ending replaces them once it arrives.

### AI
- Thinking is set per job: low for the yearly story, scene and deed narration and the closing fallback; medium for everything else, above all reading what the player typed (Dave). Sent as `reasoning_effort` to ChatGPT and DeepSeek and as `effort` to Claude.
- The prompt log (D96) shows how many tokens were thinking, the limit and the thinking level, and a WARNING line when a reply used half its limit or more.
- Measured on GPT-6 Luna, 209 story calls (98 with today's prompts, 111 with prompts about 70% longer): none missing, no first try cut off, longest reply 726 tokens, 4 seconds on average. Of 165 readings one was cut off at 4,000 (the model thinking in circles) and the retry recovered it. The Claude and DeepSeek settings follow their documentation and were not called live.

### Tests
- New `untold.test`; new cases in `providers.test`, `prompt-log.test` and `scenes.test`; the end-to-end test plays against a stand-in service that cuts every reply off, then presses Try again, and presses Continue early on a slow story.

---

## [Unreleased] — Milestone 2: audit problems that wait are on the roadmap

### Changed
- **PROGRESS only, no game changes** (Dave, 2026-12-24). The twelve audit problems that a later milestone solves are now noted in that milestone's row: NPC records, NPC memory and lore per scene (2.5), teachers who really teach (3, new row), economy and illness (4), returning consequences (5b), repetition and a full rebalance (6, new row), and in Milestone 2 the settlement tables, the starting region and layered summaries.

---

## [Unreleased] — Milestone 2: documents brought in line with the game (audit step 1)

### Changed
- **Documents only, no game behaviour changes** (first fix step of the December 2026 audit, plan approved by Dave on 2026-12-24).
- **README:** the status lines list what is playable today; "bottom tabs" is now the icon rail (D82); invented magic, big-moment scenes and the living world are marked as planned with their milestones; the module table marks the context builder, the skill system and the scheduler as planned; the `.env` note says what works (variables set in the shell; nothing loads a `.env` file).
- **PROGRESS:** header date and merged pull requests brought up to date; 🟨 now means "built and tests pass, waiting for Dave's playtest or approval"; Character creation, Option dependency checks, Death and epitaph set to their true state; the Event log row split into the built log and the unbuilt layered summaries; test counts updated (431 unit tests, 122 end-to-end checks).
- **DECISIONS:** eleven older decisions (D3, D14, D28, D30, D31, D43, D44, D46, D57, D65, D67) now name the later decision that changed them; D93 and D94 noted as never used; D96 moved into order; D76 names `useMusic.ts`.
- **Design docs:** death and epitaph says step 3 is built and lists the death screen's real buttons; lifespan and ageing says only hard labour adds strain (D80) and marks two lines as under review; the reference index no longer calls open threads "in design" or the icon unused.
- **PROGRESS, parked ideas:** the immersion pass for the play screen (Dave's brainstorm of 2026-12-18, concept pictures and eleven ideas) is on the roadmap as parked, taken over from the older pull request 35.
- **Code comments:** five stale comments corrected (`openai-compatible.ts`, `records.ts`, `config.ts`, `App.tsx`, `balance.ts`). Comments only.

## [Unreleased] — Milestone 2: typed actions follow leads and knowledge (D100)

### Added
- **Typed actions can go after leads and knowledge** (Dave's playtest: he found the old hermit and learned about the sunken tower in words, but no lead moved, the Journal stayed empty, and the narrator made up the tower's story). The engine now lists what a typed action can go after: the character's open leads with their next step, the leads they have a trail to (a topic they know or that came up in a scene, a place found, a map carried), the topics they could learn by asking, and what they already know. The reader only picks ids from these lists; the engine checks every one.
- **Looking for a lead** ("I try to find the old hermit") is an own deed that always rolls. A mixed result or better finds the place (into Places found) and opens the lead; worse finds no trace. Without a trail there is nothing to find. A lead the character is too young for is refused on the card ("You can follow The hermit's cave from age 10"). A search is a deed of its own, never a free follow-up.
- **An open lead's next step typed in words** ("I visit the hermit") runs exactly like picking it on the year card, with its scene, and works for any open lead, not only the one on the card. Once this year's path is chosen, the card says to follow it from next year's card.
- **Asking about a topic** ("I ask him about the sunken tower") rolls when it is something new: a mixed result or better learns the topic's real text into the Journal (grudgingly on a mixed result), and opens the lead it points to; worse learns nothing. Asking again in the same moment gives nothing more. A lead's own entries are only learned in its own scenes (D46), never by asking around. Asking about something already known needs no roll.
- Debug panel (F9): **Heard of**, to tick a topic as if it came up in a scene, so its lead can be looked for.

### AI
- **The narrator never invents lore**, in typed actions and scenes: what a named place, ruin, wonder or person of legend is, where it lies or what happened there comes only from the prompt's facts. Asked about something the facts don't answer, people don't know, won't say or repeat a vague rumour; looked for and not found, it isn't found. The typed action narrator gets the learned or known text as the only truth, and story notes for a missed, grudging or repeated question and for a search that found nothing. Unlearned topic texts never go to the narrator.
- The typed action reading gets the lead and topic lists and returns `seek` and `topic`, and can match `lead`. Asking around counts as asking someone who would know (Dave's playtest: "I ask around about the sunken tower" was not read as the topic), and the narrator may never say a lead, clue or useful answer was found unless the outcome facts say so. Asking again about something already known is matched by the engine's own keywords when the reading misses it, needs no roll, and gives the narrator everything known about it plus the open lead's next step; a moment's memory records something found or learned only when the outcome facts say so.

### Save format
- Characters remember topics that came up in a scene without being learned (`heard`, empty for older saves). Engine rules version 4: a picked scene now records its topic as heard.

### Tests
- `pursuits.test.ts`: Dave's hermit and sunken tower case end to end on the mock AI, trails, refusals, known topics, repeated questions, and no unearned secret in the narrator's prompt.

 as soon as it is rolled (D99)

### Changed
- **The roll window no longer waits for the story** (Dave: "it rolls for so long"). Pressing Roll now only rolls and saves, which is pure engine and takes no time, so the die lands after its short tumble (1.3 s, or at once with a click) and the result shows straight away. The story is written after that, while you look at the result, and appears once you press Continue. Scene replies and own deeds both work this way. "Roll at once" and certain acts are unchanged.

### Tests
- A roll with the story held back makes no AI call and writes no story; the same id then writes the story exactly once, with the same die, and the save still replays.

## [Unreleased] — Milestone 2: AI prompt log (D96)

### Added
- Playtest builds write every AI call to a plain text file, one file per life, in `Documents\The Hollow Age\AI prompts` (for example `Aldric - 2026-12-19 02-30.txt`). Each entry has the time, job, model and attempt, the full prompt exactly as sent (the fixed part and the part written for this moment), the AI's reply, and the tokens, cost and any error. Retries get their own entry. A reused recorded answer is not a new call and adds nothing (Dave).

### Tests
- `prompt-log.test`: one file per life with every attempt's full text, nothing written for a reused answer, safe Windows file names, never throws when the folder can't be written.

---

## [Unreleased] — Milestone 2: scene topics fit the scene, replies answered first (D97)

### Fixed
- A scene's topic no longer drops in from nowhere: it must come from someone who would know it or from an object or sign in the place, with a reason from what is happening (Dave, playtest).
- Asking about the topic and failing now gets a reaction: the person clams up, is frightened, is interrupted, doesn't know, or wants something first. The narrator can no longer ignore the question.
- Going after the topic with a good roll always teaches it, even after the scene gave its 3 other rewards.
- **Replies get answered first** (Dave, pilgrimage playtest): the narrator answers what you just did before anything new happens, sized to the roll. A question that succeeds gets real information, mixed gives part of it or comes at a cost, a failure gets a refusal with a reason. When you learn something, someone in the scene says it. An answer counts as progress, so a new event no longer barges in; anything the scene raised is dealt with by its end. The last reply of a scene is answered too (it was missing from the ending's prompt).
- **A forced option (F9, "Play an option now") gets its own opening.** It reused the year's earlier scene: its action id and story. Each opening now has its own, also when two options are forced in one year and after a restart; a retry still reuses its recorded answer.

### Changed
- The topic may come up in the first or second moment of a scene, whichever fits, instead of always the first.
- A moment that answers a question or an examine may be a third longer than the normal word cap (60 -> 80 words; never above the big cap). Dave approved.
- A mixed result on asking about the topic teaches it, but grudgingly.

### Lore
- Each knowledge entry open to ordinary scenes has a `knownBy` list: who would plausibly say it (Claude's draft, approved by Dave).

### AI
- Beat prompt: topic source and reason rules, a rule for a failed or grudging answer. Reply reader: loose follow-ups count as going after the topic.
- Beat prompt: a "player's last reply" line with the outcome and how to answer it; "learned" facts must be said; "after the answer, move forward" replaces "every beat must change the situation" (D57); the ending pays off what the scene raised.

### Tests
- Topic sources in the prompt, timing, failed and grudging answers, the cap exemption, and every ordinary-scene topic having sources.
- Answers first: the reply line and each step's answer, the ending answering the last reply, learned facts said, the 80-word answer cap. debug.test: a forced option after a pick and twice in one year gets its own opening, and a retry or restart reuses it with no new AI call.

---

## [Unreleased] — Milestone 2: main menu video loops seamlessly (D79 fix)

### Fixed
- **The clouds in the main menu video no longer jump.** In Dave's Ashfall clip the cloud layers drift slowly left and snapped about 23 px back to the right at the 6-second mark, which showed on every loop. The clouds now blend into their after-snap position over the 2 seconds before it, only in the sky, so the drift runs on without a jump. Nothing else in the picture changed; the loop seam itself was already clean. Re-encoded as H.264 (CRF 14), 4.9 MB instead of 9.7 MB, same 1080p, 30 fps, 8 seconds, no sound.

---

## [Unreleased] — Milestone 2: open story threads and the Journal (D91)

### Added
- Open story threads: a year scene or an own deed can leave one loose end, a promise, debt, mystery or grudge, written by the AI in one line with the person it is about. Later scenes and deeds see the open ones and can bring them back, and a later scene or deed can end one: a promise kept or broken, a debt paid or broken, a mystery solved, a grudge settled. "I borrow knives from Hella" opens a promise; "I give Hella her knives back" keeps it (Dave).
- The Journal, a new button on the left rail (Dave picked the clean ledger concept): filters for all, each kind and closed; each thread as a row like the year choices, with diamond pips for the years left; the chosen thread's person (the scene's portrait), line, when it began, where it came from, when it fades and what the game remembers of that moment; closed threads with how they ended.
- Debug panel (F9): a Story threads list (id, kind, status, years left, whether prompts get it) and a Clear threads button.

### Changed
- `rules.yaml` has a new `threads` block: at most 5 open, fading after 5 years without coming up, never for a moment scoring 6 or more (approved by Dave).

### AI
- The scene end (`scene_end`), the own deed story (`custom_deed_story`) and the fallback (`scene_closing`) closings also return `thread` (at most one new), `ended` (by id, with an outcome) and `touched`. Broken notes never fail a closing; they count as none.
- Scene and deed prompts get an "Open threads" block (ids, kinds, lines, people), at most 5 lines.

### Save format
- Database migration 5: a `story_threads` table, one row per thread, a unique opening action so a retry never adds a thread twice. Old saves load with no threads. New sample save `2026-12-m2-threads.sqlite`.

### Tests
- threads.test: the knives promise opened by one deed and kept by another, scene prompts with the open threads and the thread rules, wrong-kind endings, unknown ids and same-moment endings ignored, one thread per moment and deed rewrites, the cap of 5 pushing out the oldest that can fade, fading after 5 years and never for important ones, the prompt block, broken notes, the Journal view and the debug list and clear. End-to-end: a promise typed in a deed shows in the Journal, the filters, Escape closes it.

---

## [Unreleased] — Milestone 2: leads and knowledge in the Journal (D98)

### Changed
- The Journal has three sections across the top: Threads (the promise, debt, mystery, grudge and closed filters as before), Leads and Knowledge (Dave's playtest: they belong in the Journal, not the inventory).
- Leads show their next step, which step of how many, the year they opened and diamonds for the years before they fade. Knowledge shows its kind (filters for the kinds you have), "Never fades", and the lead it opens, if any.
- Journal rows show their full arrow tip and outline (the tip was cut off by the row's clip).
- The inventory shows only what is carried and places found. How leads and knowledge are gained, followed and faded is unchanged, and existing saves show theirs in the Journal straight away.

### Tests
- threads.test: the Journal lists a lead's next step, step count and years left, and known knowledge with its lead. e2e: the inventory no longer lists leads or knowledge; the Journal's Leads and Knowledge sections open.

---

## [Unreleased] — Milestone 2: app icon and music during play (D92)

### Added
- The game has its own icon: Dave's eclipse on a dark grey-black square, on the exe, the window and the taskbar. The smallest sizes (32 and 16 px) leave out the star and the cracks so they stay readable.

### Changed
- Game music: while a life is played, Dave's "Harbor and Meadow" loops instead of the menu theme (Dave). The menu theme stays on the menus; going between them fades one out and the other in. Volume and mute work the same for both; the Settings slider is now called Music.
- New file `game-theme.ogg`: "Harbor and Meadow - Continuous Mix" (about 20 minutes), converted from Dave's 215 MB WAV to Vorbis at about 105 kbit/s (15 MB).

---

## [Unreleased] — Milestone 2: quick years never twist (D95)

### Changed
- A year labelled "Quick, plays itself" now always plays itself. The 1-in-10 twist only turns a "One moment" year into a longer scene (Dave's playtest, changes D46).
- When a "One moment" year twists, the dialogue box's name plate says "A twist", so the size on the button is never silently wrong.
- Follow-up choices on the year card get their own muted teal (icon, diamond and "Follow-up" label), like the violet of "A different road"; both keep their colour when hovered (Dave).

### Tests
- A quick year never opens a scene (40 seeds); a quiet year can still twist into a normal scene.

### Save format
- Engine rules version raised to 3 (D72): old lives still load; the integrity check replays them from a checkpoint.

---

## [Unreleased] — Milestone 2: every game document in the repository (D90)

### Added
- `AGENTS.md`: onboarding for any developer or AI tool: what to read first, where everything is, and Dave's project rules (engine first, creative content is Dave's call, one small step at a time, docs in every pull request, PROGRESS.md is the only roadmap) (Dave).
- `docs/reference/`: everything from the project's shared files that wasn't in the repository yet, copied without rewriting: Dave's lore entries and their long first versions, the five realms and their relations, the game rules list, lore proposals, the village options proposal, the traits design (doc export, Dave's .docx and a Markdown conversion) and its audit, 14 planning docs from the project's Claude Docs (among them the lore wishlist and "the lore so far"), boss art with prompts, idle scripts and the Blender source, menu, play screen, roll window and open threads concepts, the UI art brief and playtest screenshots. Its README is the index and lists what stays outside the repository and why.

### Changed
- README points new readers to `AGENTS.md` and `docs/reference/`.
- Reference images over 600 KB are stored as WebP (at most 1920 px) to keep clones small; full-size PNGs stay in the project files.

## [Unreleased] — Milestone 2: memories for typed deeds (D87)

### Added
- Own deeds typed in the box are remembered like year scenes: a short summary, up to 3 facts and up to 3 named people, scored by the engine. A deed and its follow-ups make one memory, rewritten as the moment goes on (Dave).
- Typed actions see what is remembered: the reader and the narrator get the same "Remembered" block as scenes, so "I give Hella her knives back" knows who Hella is. Scenes see deed memories too.
- Debug panel (F9): deed memories show as "Own deed" in the Memories list.

### Changed
- Typed lines that only match a button (rest, work, train, travel) leave no memory, like the button (Dave).

### AI
- An own deed's story uses the new `custom_deed_story` schema, which also returns the moment's closing. A missing closing falls back to `scene_closer_fallback`, then to the engine's line. Typed button matches keep `custom_story`.

### Save format
- No migration: a memory's kind (scene or deed) and the last action it covers sit in its JSON; old memories read as scenes.

### Tests
- deed-memory.test: one memory per deed and per moment, rewritten by follow-ups, none for button matches, the Remembered block in the read and story prompts without the moment being played, the fallback and plain paths, crash repair at no cost, and the debug list.

## [Unreleased] — Milestone 2: portable-only Windows build (D89)

### Removed
- The Windows NSIS installer is no longer built (Dave). Playtests use only the portable exe.

### Changed
- CI uploads the portable exe on its own as the `the-hollow-age-windows-portable` artifact, so a playtest download is just that one file instead of a zip with both executables.

## [Unreleased] — Milestone 2: scene size and wildcard on the year choices (D86)

### Fixed
- The year choice buttons show how long each scene is again, in a small line under the name: "Quick, plays itself", "One moment", "A few moments" or "A whole story" (Dave's playtest).
- The wildcard is marked again: its line starts with "A different road" in violet and its icon is violet. Follow-up leads say "Follow-up" again.

### Tests
- e2e: every year option shows its scene size, and only the wildcard says "A different road".
## [Unreleased] — Game-style play screen: the roll window (D88)

### Added
- **The roll window.** Before a roll, the odds open in one window in the middle of the screen: the five outcomes stacked from Triumph at the top to Disaster at the bottom, with a line-drawn d20 between Mixed and Failure on the target line, your bonus on its left and the number to beat on its right. Each row shows its chance and which rolls of the die land in it ("rolls 10–13", "out of reach"). Your modifiers and Roll and Rethink (Change for a typed deed) sit underneath.
- **Roll animation.** Roll makes the die tumble, its faces flickering, for at least 0.9 seconds and for as long as the story takes to come back, then it lands on the face the engine rolled with a gold flash. The outcome's row lights up, the others fade, and the sum is shown ("15 + 4 = 19 against 14"). A click on the die skips the tumble. Continue closes the window and the story goes on. The roll always animates, even with Windows animations turned off (Dave saw no movement with them off).

- **A 3D die.** The die is Dave's marble and gold d20 (made in Meshy, textures shrunk from 22 MB to 0.3 MB) with our numbers on its faces, opposite faces adding up to 21. Roll spins it on its place (Dave: it should not move around): it tumbles in place, rising slightly towards you, for about 1.3 seconds and for as long as the story takes, then settles turning the rolled number to you, with a gold flash and a burst of sparks. Its colours are aged and dimmed (old ivory, dull gold) so it sits in the dark screen instead of popping out (Dave). A click skips the throw. Where 3D can't run, the flat line-drawn die tumbles instead.

### Changed
- The odds card under the replies is gone; scene replies and own deeds that need a roll both use the roll window. Typed actions with no roll keep their small card. "Always roll at once" still skips the window.
- The engine now hands the window the rolled d20 face (with the bonus, target and outcome) and, for each outcome, which faces land in it. Nothing about how rolls work changed.

### Tests
- `die3d.test` (desktop): the model's 20 faces are numbered 1 to 20 with opposite faces adding up to 21, and every rolled face turns to the viewer upright and alone.
- `roll-window.test` (core): each row's faces match the odds and the roll rule face by face; a scene reply and an own deed hand the window the face the engine rolled and the story used; a deed with no roll hands none. `roll-window.test` (desktop): the row and sum wording. The e2e run rolls through the window, checks it lands on the rolled face with one row lit, and presses Continue.

## [Unreleased] — Milestone 2: the scene closer (D85)

### Added
- **Scene memories.** When a year scene ends, the game saves what later years should remember of it: a short summary, up to 3 facts and up to 3 named people. Later scenes get a short "Remembered" block with the last few years and the important older moments, so names and events can come back.
- Debug panel (F9): a **Memories** section lists each finished scene's memory, its importance, where the text came from (closer, fallback or plain) and whether it still goes into prompts.

### Changed
- Memories are hidden from the player for now (Dave); only the debug panel shows them.

### Fixed
- When a scene's last reply turned the year, its closing narration lost the scene's earlier beats. It now reads the scene's own year.

### AI
- The scene's end narration uses a new schema (`scene_end`) that adds `closing` (summary, facts, people). A missing or broken closing becomes null instead of failing the narration.
- New fallback call `scene_closing` on the `scene_closer_fallback` job (follows the Scene narration model) only when the closing is missing; the engine's line is used if that fails too. No extra call in the normal case.
- Scene prompts get the "Remembered" block (about 300 tokens at most). The rule (`memory` in `rules.yaml`: last 3 years, older ones scoring 6 or more, at most 5) is a placeholder to tune.

### Save format
- Database migration 4: new `scene_memories` table (one row per finished scene, keyed by the action that ended it). Old saves load unchanged and start remembering from their next scene. New sample save `2026-12-m2-memories.sqlite`.

### Tests
- Core (`memory.test`): the end schema tolerates a broken closing; one memory per scene scored by the engine; written once, restored after a crash from the recorded closing with no new call; the fallback call and the engine's line; the next scene's prompt remembers the first; the selection rule and the block's text. End-to-end: the debug panel lists memories and the player never sees them.

## [Unreleased] — Milestone 2: activities that cross into the next year (D84)

### Added
- **Carry-over** (time model step 3): an action longer than the months left now starts instead of being refused. It uses this year's last months, the year turns, and the months still owed come out of next year. Results land at once; only the months run on (Dave).
- The Actions tab shows how far an action runs into next year ("1 into next year"), and the year-end warning says "This runs N months into next year and ends your year".
- The months counter shows months taken by last year's activity as dim diamonds; hover says what took them. The new year's text says it too.

### Changed
- "Needs 3 months; 2 left this year" is gone. An action is still refused when something already runs into next year, or when it would take the whole next year.
- The typed-action reader is told that a longer deed runs on into next year.

### Save format
- New `character.carry` (kind, label, months, fromYear), defaulting to none. Old saves load unchanged.

### Tests
- Engine: carry-over months, the new year's months, the record clearing, one carry at a time, option view `carries`. Core: a quiet season started mid-scene turns the year when the scene closes; hard labour carried, saved and replayed; own deeds carry. Desktop: months counter text; end-to-end: the "into next year" note, the warning and the taken month.

## [Unreleased] — Game-style play screen, step 5: shorter AI text (D83)

### Changed
- **AI text fits the dialogue box.** Scene moments, the story after a typed action and the year opening are asked for at most 60 words, narration and dialogue together. Big moments (a big scene, a triumph, a disaster, a twist) get up to 120. Longer text is still paged, never cut, and the Chronicle keeps all of it.

### Added
- **Debug panel (F9): AI text length.** Set the normal and big caps (0 = no cap, up to 400), with a Default button. It is an app setting, not part of the life, and applies to the next AI text.

### AI
- Scene, typed-action and year prompts carry the cap: the word range comes down to it and a hard-limit line is added (`packages/core/src/game/length.ts`).

### Docs
- PROGRESS: step 5 built; the face-off view (step 6) parked by Dave; main menu music playtested and approved by Dave.

### Tests
- `length.test.ts`: caps on ranges, normal vs big moments (big scene, triumph, disaster, twist), caps off, typed-action and year prompts, live change of the caps. `settings.test.ts`: caps stored, defaults and clamping.

## [Unreleased] — Game-style play screen, steps 2 to 4: the full concept (D82)

### Added
- **Full-screen place art**: Dave's pixel-art Bellwake behind everything (his pick). More pictures can be added by place kind later. It is dimmed and a little desaturated, with a dark pool behind the choices, so it sits behind the story instead of competing with it (Dave's playtest ask).
- **The player's portrait** (the Crimson Elf, every life) in a gold ring top left, with name, age, year, background, a health bar and coin.
- **The place banner** top right: the place name in gold, realm and season, and the year's months as 12 diamonds.
- **Gains of the moment** as chips at the top ("+2 Perception").
- **An icon rail** on the right: Character, Inventory, Actions, Relationships (later), Travel, Life Log, Settings, Main menu. Character, Inventory and the Life Log open as windows over the scene.
- **The hourglass**: a round Let the year pass button, bottom right.
- **Speaker portraits** in scenes: one of Dave's villager portraits in an arched gold frame on the dialogue box, with a deep shadow that lifts it off the art.
- **Backing behind the top corners**: a feathered dark glow behind the player's name and the place banner so they stay readable over any art (Dave's playtest ask).
- **Pennant choices**: gold-outlined banner buttons with a pointed end and a swallowtail notch, icons in small gold diamond seals by attribute or path, and the attribute and odds tags in an engraved double frame. The rail diamonds have an inner engraved line and the hourglass a dotted inner ring (Dave's playtest ask: less generic, not overboard). They fade from solid on the left to see-through on the right so the place art shows through (Dave's playtest ask); the attribute and odds tags keep a dark backing to stay readable.

### Changed
- The top bar, left menu, side panel and bottom tabs are gone; their contents moved to the rail and its windows. "Check save integrity" is in the Life Log window.
- The placeholder-content notice shows on the menus, not over the play screen.
- The debug panel (F9) opens on the left so the rail and the choices stay usable.

### Removed
- The old year card pop-up styles (the year card has been buttons since step 1).

### Tests
- `hud.test` (place and portrait picking, seasons, gains). The end-to-end test uses the rail and the windows, checks the place art, the player portrait and a scene's speaker portrait. `E2E_SIZE=1920x1080` takes the screenshots at the concept's size.

## [Unreleased] — Game-style play screen, step 1: dialogue box and choice buttons (D81)

### Added
- **A dialogue box** in place of the story feed: only the current moment, your own words and their result above it, spoken lines in gold, the year's facts under a star, and the place (or the scene and its beat) on a gold name tag. Long text is split into pages you click through (or Space or Enter); nothing is cut.
- **Big choice buttons** above the box: a scene's replies show the attribute and SAFE or the chance of success; this year's paths show the attribute they raise and SAFE or RISKY. Everything else is on hover.
- **The Chronicle** button on the box opens the whole story so far; × or Escape closes it.

### Changed
- The year card is no longer a pop-up: its six paths are big buttons above the dialogue box, with Decide later.
- The "write your own" line moved inside the dialogue box ("Or do something of your own…").
- While a scene or this year's path waits for a choice, the Actions and Travel panels step aside.

### Tests
- `moment.test` (the current moment, pages, spoken lines); the end-to-end test reads the dialogue box, checks the reply buttons' tags and opens the Chronicle.

## [Unreleased] — Milestone 2: Actions tab rework (D80)

### Added
- **Ways to rest, work and train.** The Actions tab is grouped under Rest, Work and Train, and each offers a few ways with their own months: rest or **a quiet season** (3 months, heals more and eases a quarter of your strain); **odd jobs** (1 month, from 8), **hard labour** (3 months, from 12, pays from Strength and Endurance) or **your trade** (3 months, rank 1 in a path, pays from the path's key attributes and rank and grows the path); **practise** (1 month), **drill hard** (as before), **pay a teacher** (10 gold, +5 on the roll, never hurts) or **study your path** (trains its two key attributes and grows it twice as fast as the trade).
- Each path has a trade name (Dave's): Serve at the shrine, Stand guard, Guard caravans, Copy texts, Grind reagents for coin, Take craft commissions, Run a market stall, Hunt and trap for market, Tend the sick, Run quiet errands, Clerk for a noble house, Guide travellers, Keep house for others.
- A choice card can show a short note, such as a teacher's price or "Wears the body".

### Changed
- Work pay no longer uses the average of all ten attributes: each way uses its own.
- Only hard labour adds labour strain; odd jobs and trades don't.
- A natural 1 when training hurts only on a physical attribute (Strength, Dexterity, Agility, Endurance); on the others it wastes the months.
- Restless counts years in a row in the **same** work, so changing work resets it (its seed text says so).
- A plain typed "work" or "train" is hard labour or drilling once old enough, odd jobs or practice before.
- Attribute tooltips: the Train and Work lines describe the new ways, and Strength and Endurance say they add to hard labour's pay.
- Plan: the standing job that reserves months each year moves to careers (Milestone 5a).

### Save format
- New `character.workWay` (defaults to none), so old lives load unchanged. Engine rules version 2: lives played under the old rules get a checkpoint when opened.

### Tests
- `ways.test`: months, ages and blocks on the list; trade pay and path growth; only hard labour wears the body; years in the same work; a bad roll hurts only physical attributes; the teacher's price, bonus and safety; practice and studying a path; the quiet season's strain. e2e: the Actions tab's Rest, Work and Train groups, drilling closed for a small child, and practice using 1 month.

## [Unreleased] — Roadmap: game-style play screen

### Docs
- PROGRESS, Milestone 9: a row and a five-step plan for the game-style play screen Dave picked (dialogue box and choice buttons first), built after the Actions tab rework, with its costs.

## [Unreleased] — Milestone 2: main menu (D79)

### Added
- **A new main menu.** Dave's "Ashfall" video loops full screen with no sound behind a menu on the left; its first frame shows while it loads, or stays if it can't play. The logo is "The Hollow Age" in gold Cinzel, the buttons Continue, New Game, Settings and Quit in Cormorant Garamond, with a gold diamond on the hovered button.
- **Continue** lists every saved life on the same side of the video (newest first, each with Delete) and the logo steps back to make room. It is hidden when there are no saves. **Quit** closes the game.
- Keyboard: the arrow keys move between buttons, Enter picks, Escape goes back from the saves list.

### Changed
- The old title panel (Begin a new life and the saves list next to the castle picture) is gone. The New Life screen keeps its layout, and the menu music (D76) is unchanged.

### Tests
- `title.test`: the menu's buttons with and without saves, and arrow keys wrapping. e2e: the video loops muted with its still and loads; the menu with no saves and with one; keyboard focus and the arrow keys; Continue lists the saved life as ended and Escape goes back; Quit closes the game.

## [Unreleased] — Milestone 2: attribute tooltips (D78)

### Added
- **Hover an attribute to see what it is good for**, in Core Stats and on character creation (keyboard focus works too). The tooltip shows Dave's one-line description, the value with its roll bonus and where the bonus next grows, the paths it is key to, the scenes that can roll it, the year options that raise it (in play, only those open at your age, with the first few named), and the rules that read it: Vitality slows ageing, wounds and low health weaken physical attributes, and the rules every attribute shares (Train, Work pay, the year card's top three, own deeds).
- Every line comes from the engine's data (`attributeGuide`), so the tooltips stay correct when paths, options, scenes or rules change. The only hand-written text is the `about` line per attribute in `rules.yaml` (approved by Dave; "melee damage" left out of Strength until combat exists).

### Tests
- `attributes.test`: one entry per attribute with its description, paths, scenes, options and rule notes matching the content; the guide follows changed rules; the roll bonus steps match the roll formula. e2e: hovering Strength at creation and Vitality in play shows the tooltip, and it closes when the mouse leaves.

## [Unreleased] — Milestone 2: years pass naturally (D77)

### Changed
- **No more Age Up.** Rest, Train, Work, Travel and own deeds spend the year's 12 months; the action that spends the last month ends the year on its own and the new year card opens. A running scene finishes first.
- Before an action that spends the last months, a warning says "this ends your year" (and that this year's path is still unchosen, if it is).

### Added
- A small **Let the year pass** button in Age Up's place. Unused months become one quiet rest: 1d6+2 health plus 1 for every 3 unused months (`quietRestRoll`, `quietRestPer` in `rules.yaml`).

### Save format
- Action outcomes can carry `newYear` (the new year's summary when an action ended the year). Old saves load unchanged; the action kind stays `age_up` inside.

### Tests
- Engine: the last month ends the year, the quiet rest, a refused action that doesn't fit, debug months never end a year. Core: the new year's own log line, replay and retry safety, a scene finishing before the year turns. End-to-end: resting through a whole baby year ends it after the warning.

## [Unreleased] — Milestone 2: main menu music (D76)

### Added
- **Main menu music.** Dave's track "Empire of Ashes" plays on the title and New Life screens. It fades in over 2 seconds at launch, loops with a short dip at the seam instead of a hard cut, and fades out when a life starts or loads. Play itself stays silent for now.
- **Music volume and mute in Settings.** A slider (default 45%, because the track is loud and dynamic) and a Mute box, both saved in `settings.json`. An edited or old settings file falls back to 45% and unmuted.
- The track ships as a 2.3 MB OGG (`apps/desktop/src/renderer/src/assets/menu-theme.ogg`), converted from the 33 MB WAV.

### Changed
- The game window allows sound before the first click (Electron `autoplayPolicy`), so the music starts at launch. If Windows still blocks it, it starts on the first click or key press.

### Tests
- `music.test`: fade-in, loop seam, fade-out, mute and volume. `settings.test`: music volume and mute are saved, defaulted and clamped. e2e: the slider starts at 45% and mute is saved.

## [Unreleased] — Milestone 4: roadmap (inventory and equipment) and a planning rule

### Changed
- Docs only: Milestone 4 now plans a full inventory and equipment system (Dave's request). The inventory row is extended and a new row adds equip slots and gear effects on stats and combat, placed before turn-based fights. The engine owns every number. Not designed yet; the design waits on Dave.
- Docs only: new rule in the build order (Dave's request): before any idea, brainstorm or design proposal, read the newest PROGRESS.md on main and fit the idea to where the roadmap already places it.

## [Unreleased] — Milestone 2: custom free-text actions (D75)

### Added
- **The "write your own" box works all year.** Outside a scene you can type anything your character does. The words are read into one action and shown on a card first, with what they were read as and the months it takes; nothing is spent until you press Do it (or Roll), and Change puts the words back.
- **Matches a button:** rest, work, training an attribute, travelling to a place by name, or one of this year's card paths. The game runs exactly that action, by the same rules and costs as the button. A card path picked in words opens its scene.
- **Own deed:** anything else (fishing the river, selling herbs at market). One roll by the scene rules, with the same odds card and modifiers. Its size (brief, a season, half a year) sets the months and the most it can give: one attribute up to +1/+1/+2, gold only when done for money (up to 5/15/30), health only when risky (up to 10/20/30% of max health). Success or better gives the full cap, mixed half. Placeholder numbers in `rules.yaml` (`deeds`), Dave's to tune. Own deeds are possible from age 3 (placeholder).
- **Roll only for what needs it (Dave, like D&D):** an own deed rolls only when the outcome is truly uncertain and failing matters (someone resists, danger, skill under pressure, chance). Ordinary acts, like walking up to someone and talking, just happen: no roll and no card, and they count as the scene rules' certain result (half the caps, no health lost). A risky deed always rolls.
- **One moment, free follow-ups (Dave, after playtest):** lines that carry on the moment just told (answering someone, the next line of a talk) cost no months and give no gains, and the reader and narrator see the moment so far, so the same people keep their names. Up to 8 in a row (`deeds.followUps`); a button action, a scene or a new year ends the moment. An answer to someone is never refused for being short.
- **Refused:** the impossible, or words aimed at the game instead of the world. Nothing is spent.
- If the action can't be done now (too young, not enough months), the card says why and has no Do it.
- The story shows your words with what they were read as (and a deed's roll and modifiers), then the narration, then the result line.
- "Always roll at once" also skips this card, unless the words were refused or can't be done now.

### AI
- New schema `custom_read` on the "Reading your replies" function: one action from a fixed list (match with button and target, deed with size, attribute, boldness, judgement, traits, situations, earns, risky and whether it needs a roll, or refuse). The engine checks it: a match whose target doesn't exist becomes an own deed. The player's words are quoted and can't close their quotes. Without the AI, keywords are used and the card says so.
- The narrator never speaks or acts for the player's character (Dave, after playtest): in typed actions and in scenes it plays out only what the player wrote, never retells it (your line is already on screen), and starts with how the world reacts. The rule is in `packages/core/src/game/voice.ts`.
- New schema `custom_story` on the "Scene narration" function: 1-2 paragraphs telling what came of the typed action, from the engine's outcome facts.

### Tests
- `custom.test.ts`: deeds' months, caps, gold and health rules, age gate and open scene; matches for rest, training, travel and a card path; refusals spend nothing; blocked actions; retries apply once; keyword fallback; quoting. The end-to-end test types a rest, an own deed (with Change) and an impossible action.

### Save format
- New action kind `own_deed`. No change to the save or the database, so older lives load as before; the rules fingerprint changes with `rules.yaml`.

---

## [Unreleased] — Milestone 2: plan change (years pass naturally)

### Changed
- Docs only: plan for letting years pass naturally (PROGRESS, "Time model"). The Age Up button goes; the year rolls over once all 12 months are spent, with a small "Let the year pass" button, a quiet rest for unused months and a warning before an action that ends the year. Each mechanic's fit and a three-step build order are recorded. Not built yet.

## [Unreleased] — Milestone 2: plan change (D74)

### Changed
- Docs only: AI-written sub-options for the Actions tab are dropped (D74). The year card and year scenes are the yearly choices; next up is custom free-text actions. The Actions tab is recorded as a placeholder; Work, Train and Rest get a full rework later (roadmap row).

## [Unreleased] — Milestone 2: seed traits at birth (D73)

### Added
- **Seed traits.** Every new life starts with 2 of 10 seeds (Hungry, Curious, Possessive, Competitive, Imaginative, Attached, Stubborn, Sensitive, Watchful, Restless). Choose them, Roll, or **Describe it**: write a few lines about the life you want and fate picks 2 seeds and gives an omen.
- In scenes, a seed whose upside fits the moment adds +2 (one seed per scene); a live downside takes −2. Some downsides work outside scenes (poverty strain, work pay, rest, lost months). Downsides that need stress and morale are off until that system exists.
- Seeds grow when used where something real is at stake; repeating the same action stops counting after 3 in a row.
- Year card options that suit your seeds come up more often.
- Seeds and the omen show on the character panel and sheet, the death screen and the debug panel (set seeds and growth).
- **Answer questions** (Dave's request): a seer asks 5 questions (`tuning.questions`), broad at first and sharper at the end, each tailored to your earlier answers; then the omen and the pick, like Describe it. Ask again, Start over and Change work as there.
- Playtest builds show, under the omen from Describe it or Answer questions, which legend the omen aimed at and every legend the 2 seeds can reach (Dave's request). Release builds never show it.

### AI
- New AI function "seed_pick" for Describe it and Answer questions: finds the legend that fits the player best and returns its number and a short omen; the engine gives that legend's 2 seeds (Dave: legend first, then its seeds); only seeds and legend hint lines are sent, never names or gods. Without the AI a keyword pick and a plain omen are used.
- New AI function "seed_question" for Answer questions: returns one question, given the earlier questions and answers and which number it is. The seed names and descriptions are sent, never legends or gods. Without the AI five plain questions are used (in `packages/core/src/game/seeds.ts`, Dave's to change).
- The scene intent gains `situations` (up to 4 of 14 fixed situations). The narrator's fact sheet gains the character's nature.

### Save format
- Character gains `seeds`, `seedGrowth`, `omen` and `workYears`, all with defaults, so old lives load unchanged (no upgrade needed). New save sample `2026-12-m2-seeds.sqlite`.

### Tests
- `seeds.test.ts` (23 tests): lore checks, birth (pick, roll, describe), rolls, growth, outside-scene effects, card fit, debug. The desktop smoke test picks seeds and uses Describe it.

## [Unreleased] — Milestone 2: save fix (D72)

### Changed
- **Saves survive updates.** A life saved by an older build is upgraded the first time it is opened, instead of being refused. A life saved by a newer build is still refused, with a clear message.
- **"Check save integrity" after an update.** When a life is opened under rules that changed since it was last played, the game stores a checkpoint. The check replays only from the latest checkpoint and says so, for example "Replay OK since the update of 17 Dec (6 actions; 120 earlier not rechecked)". Lives from before this change get their checkpoint the first time they are opened, so the false FAILED is gone.

### Save format
- Database migration 3: a `rules` column on `actions` (the rules fingerprint each action was played under) and a new `checkpoints` table. Existing lives get their starting state as a first checkpoint under unknown rules.
- Save-format upgrades (`packages/core/src/db/save-upgrades.ts`): one function per format version step, run in order on load, applied to the life, its starting state and its checkpoints. None are needed yet (format v1).
- `ENGINE_RULES_VERSION` (`packages/engine/src/version.ts`), part of the rules fingerprint: raise it whenever the engine's results change.

### Tests
- `save-fix.test`: upgrades run once and in order, newer saves refused, fingerprints stored on every action, a rule change checkpoints the life and the check passes, lives from before migration 3 get a checkpoint.
- **Save library** (`save-library.test`, `packages/core/test/fixtures/saves`): two sample save files, one made by the build before this change and one by this build. Every CI run opens each life, upgrades it, runs the integrity check and plays one more year. CI fails if no sample is in the current save format; make one with `pnpm saves:sample <name>`.

## [Unreleased] — Milestone 3 prep: bloodline names (D71)

### Lore
- Bloodline **The Unbound** is renamed **The Twofold**, and **Sovereign Soul** is renamed **Archon Soul**. Ids and effects are unchanged.

---

## [Unreleased] — Milestone 2: death and epitaph, step 3: death screen and epitaph (D70)

### Added
- **The last moment.** A death of old age now comes with a deathbed: the Age Up that rolls it asks how the character meets the end (at peace, defiant, afraid or bitter) and lets the player write last words. Nothing else can be done until it is answered.
- **The death screen** after every death: a headstone with name, epithet, years, cause, place and last words, the chronicle paragraph, the 3 to 5 most important moments of the life, a facts panel and "What they never knew". Read the life log from it, or go back to the main menu. Age Up reads "Epitaph" and reopens it; loading a finished life opens on it.
- **Epithets** from Dave's table (for example "the Brief", "the Devout", "the Unbroken"): the first rule that fits.

### AI
- New AI function **Epitaph** in the model settings. It writes the chronicle once, from the engine's fact sheet, third person, judging a little, inventing nothing; it is stored and never rewritten. Without the AI a plain template version is shown and the AI tries again next time.

### Lore
- `lore/epitaph.yaml`: epithets, the last-moment choices and closings, the epitaph tone and the fallback template. Every text is Dave's to change (see `docs/design/death-and-epitaph.md`, "Where to change the epitaph").

### Save format
- Characters gain `deathbed`; the death record gains `facing` and `lastWords`. Older saves load with the defaults.

### Tests
- `epitaph.test`: last moment, epitaph written once and stored, plain fallback, sudden death, refusal for a living character. e2e: the last moment, the death screen, reopening it and loading a finished life.
## [Unreleased] — Progress tracker reorganized (D69)

### Changed
- `docs/PROGRESS.md`: every loose section (known issues, roadmap notes, missing base systems, waiting on the owner and so on) is now a row in its milestone's table, with ⛔ marking what waits on Dave and why. Agreed build order added: death and epitaph, then the save fix, then the rest of Milestone 2 one item at a time; roadmap frozen until Milestone 2 is done. Docs only; no game change.

## [Unreleased] — Roadmap: missing base systems (D68)

### Changed
- `docs/PROGRESS.md`: six base systems added to the roadmap as placeholders (economy, crime and law, illness and injury outside combat, career and property, reputation, settings and onboarding), with economy and crime marked high priority. Milestone 5 split into 5a Society (crime, career and property, reputation) and 5b World pressure. Docs only; no game change.

## [Unreleased] — Milestone 2: death and epitaph, step 2: ageing and the end of a life (D67)

### Added
- **Ageing.** Every Age Up ages the body: slower with comfort (Gentry and above) and high Vitality, faster with each lasting wound and every arena year; poverty (Outcast) and work add strain that mostly heals once the hardship ends. Death of age is rolled from body age plus strain, with no hard cap, so how a life is lived changes how long it lasts. Children are spared the flat yearly risk. All numbers and lines are in `lore/rules.yaml` under `ageing`.
- **Body condition** on the character panel: Hale, Sound, Worn, Failing or Dying, with a line about it. The year card warns when the body becomes Worn, and every year while Failing or Dying.
- **The life really ends.** Any death marks the save as ended, writes a death record (year, age, cause, place, body age) shown on the character panel, greys out Age Up ("Life ended") and the scene box, and the title screen lists the life as ended.
- **Frailty** (Dave's playtest): injuries cost more the older the body is. A heavy hit (a quarter of max health or more at once) adds hardship, and lasting wounds add body years, both scaled from x0.25 for a young body to x4 for an old one. A slow-ageing bloodline has a younger body, so the same hit matters less.
- **Debug panel: Ageing section** shows body age, strain, ageing speed and this year's chance to die of age, and sets body age and strain ("Make frail" adds 40 body years).
- The balance sim counts deaths at Age Up and reports causes of death and ages at death.

### Changed
- Body conditions also go by the yearly chance of dying of age (Worn from 1.5%, Failing from 3%, Dying from 20%), so an ordinary 65-year-old is warned before death (Dave's playtest: a 67-year-old died while still "Sound").
- The death line is third person: "Ilse dies." instead of "You die." (text in `rules.yaml`).
- Debug quiet years move the body with the calendar, without death rolls.

### Save format
- The character gains `body` and `death` (both default to empty, so older saves load; an older life's body starts as old as the character at its next Age Up).

### Tests
- `ageing.test` plays thousands of lives of the ageing rules and holds them to Dave's targets (careful commoner 65–80, arena brawler 40–60, a slow bloodline 120+, under 1% dead before 15, a poor childhood barely matters), and checks strain healing, wounds, conditions and warnings, death at Age Up, determinism and quiet years. The e2e smoke test kills a frail character at Age Up and checks the ended life after a restart.

## [Unreleased] — Milestone 2: death and epitaph, step 1: event log importance (D65, D66)

### Added
- **Event log importance.** Every action's log line is scored from 1 to 10 by the engine from what it changed (death, social rank, lasting wounds, orders, path ranks, finds, knowledge, conditions, heavy hits, big money changes, arena wins, renown and repute, leads, disasters and triumphs in scenes), with the reasons stored on the line. The rules and numbers live in `lore/rules.yaml` under `importance`. This is what the epitaph will pick a life's key moments from.
- **Event log section in the debug panel (F9):** every line, newest first, with its year, age, score and reasons, and a filter for the lowest score shown.
- Design notes for the whole death and epitaph system: `docs/design/lifespan-and-ageing.md` and `docs/design/death-and-epitaph.md` (D65).

### Changed
- Action log lines used to score 2 (10 on death); they now score by the rules above. Narration and birth lines keep their scores.

### Tests
- `importance.test` covers the scoring rules; `debug.test` checks the scores of a played life and the panel's log; the e2e smoke test checks the panel's filter.

## [Unreleased] — Milestone 2b: debug panel for playtesting (D63)

### Added
- **Debug panel (F9)** in playtest builds. Set the age (later ages pass as quiet years: no AI calls, no cards or scenes in between, and you land on the new year's card; earlier ages turn the clock back), health, max health, gold, months left, attributes, path ranks (with the card weight shown), social rank, memberships, renown and name in the current realm, place, flags and conditions. **Kill character** sets health to 0, the same death as in play. **Play an option now** starts any year option's scene this year, ignoring its needs, and shows why it would normally be blocked.
- **Reveal mode** in the panel: the year card shows each option's id and card score.
- A life changed by the debug panel is marked "debug used" on the title screen and next to the age.

### Changed
- CI keeps the Windows build artifact for 3 days instead of 30, to stay under the GitHub Actions storage quota (D64).
- Debug actions are allowed in every build unless it is made with `HOLLOW_RELEASE=1` (before, only in development, so never in the playtest exe).
- Age Up's new-year step and the year pick's scene start are shared functions now, used by the debug panel too. No change in play: all tests, replay and the snapshot are unchanged.

### Save format
- `meta.debugUsed` (default false), so older saves load and replay unchanged.

### Tests
- `debug.test`: quiet years with no AI calls, turning back, every value, refusing unknown values without changing anything, kill, forcing an option, and refusal when debug is off; replay matches after each. E2E: F9 opens and closes the panel, setting the age to 18 opens that year's card, reveal mode shows scores.

### Docs
- PROGRESS: debug panel row; the save fix is parked on the roadmap (Dave: saves may break while we only test); the dark-tone risk is noted as checked on the ChatGPT API; three lore reminders from Dave under "Waiting on the owner" (big institutions and buildings, key locations and key NPCs, the magic lore pass).

## [Unreleased] — Docs: one planning document (D62)

### Docs
- The implementation roadmap is merged whole into `docs/PROGRESS.md` ("The plan"): summary, technical dependencies, risks and mitigations, the stack, every milestone's plan, systems without a milestone and the roadmap's open questions. Notes marked **Now:** say where a later decision changed or answered something; nothing was cut.
- The roadmap doc now points to PROGRESS and is no longer updated. The README's roadmap section points there too.

## [Unreleased] — Milestone 2b: youth and adult options, batch 5 (D60, D61)

Dave's approved batch 5: before it, a village commoner had 10 options from 15 to the end of life, 3 of them Faith, and ages 14 and 15 had almost nothing.

### Lore
- 44 new year-card options for ages 14 and up in `lore/year-options/batch-05-adult.yaml`: 19 village options (reworked from the village draft) and 25 new ones, each with its scene template and size. 164 options in all.
- Every path is now the main path of exactly 6 adult options. Faith gets none (it already had 6).
- Standing locks: smuggling and debt collecting are for commoners and below; the page, the money lender and the village feast need citizen; the family estate needs gentry. Some options ask for a path first (for example the masterpiece needs Craft 5).
- "Keep a garden and a goat" is an instant year.
- Dave's list is in `docs/content/year-options-batch-05-adult.md`.

### Changed (card tuning, chosen by Dave)
- A path picked in the last 2 years weighs more on the card (0.3 to 0.8), so a character turning to a new path keeps seeing it. Without this, the new mercenary options crowded faith out and a veteran mercenary could no longer become a priest within 10 years.
- Options on the road no longer get the +2 "this place" bonus, since every settlement has a road. Without this, road options took over: wanderer and trade ended up the strongest path in about half of 300 simulated lives.

### Balance (300 simulated lives)
- Strongest path at the end, before: faith 64%. After: trade 19%, healer 19%, wanderer 14%, scholar 13%, hearth 13%, faith 10%, wilds 7%, others 2% or less.

### Tests
- 164 options; 6 adult options per path; standing locks; at least 15 options at 14 in a village; the road bonus; the masterpiece's Craft need; the instant garden.
- The odds test picks an option that opens a scene (the first card option can now be an instant year).

### Docs
- Read through every document: README layout and test list fixed, PROGRESS brought up to date (audit merged, PRs 3 to 8, Milestone 2 rows that were already built), old "not built yet" notes on batches 3 and 4 updated, decision log defaults marked where later decisions replaced them.

## [Unreleased] — Milestone 2b: follow-ups show up again (D59)

Dave's playtest: leads found as a child never came back as follow-ups. A child could open a lead meant for age 14 or older; it stayed hidden on the card until that age and usually faded first.

### Fixed
- A lead only opens once the character is old enough to follow it, so every open lead shows as a Follow-up on the next card. The lead icon follows the same rule.

### Tests
- A 10-year-old cannot open a 14+ lead; a lead they can follow shows on the next card.

## [Unreleased] — Milestone 2b: icon rewards are reachable (D58)

Dave's playtest: picking options with icons never gave anything. A simulation of 138 such scenes found a plain reply got a reward 5% of the time.

### Changed
- The reply reader no longer treats story aims as "usually none": a reply counts as searching, exploring or asking whenever it plausibly does.
- When a scene can still give a reward, one of the three suggested replies goes after it (search, explore, or ask about the topic that came up).
- The knowledge topic always comes up early in the scene instead of "maybe".
- Icon hover text says how to get each reward.
- Prompt version m2.5.

### Tests
- Prompt tests for the aims rule, the reward-reaching suggestion, and the early topic.

## [Unreleased] — Milestone 2b: realm childhoods and reward icons (D55, D56)

### Added
- Year options can require a realm (`needs.realms`): they appear only while the character lives there (current realm, not birth realm).
- 15 realm childhood options, 3 per realm, approved by Dave (batch 4, `lore/year-options/batch-04-realms.yaml`). 120 options in all.
- The lore check rejects unknown realm ids in options.
- Reward icons on the year card (D56): a scroll (knowledge), compass (lead) and pouch (item) show next to an option's size when its scene can still give that reward. Each one has a line of hover text. Instant years never show them.

### Tests
- Reward icons: none on instant years; knowledge, lead and item icons disappear once nothing fitting is left; the end-to-end test checks the hover text.
- Every realm has exactly 3; a realm option follows the realm you live in; the Veyrath depths market needs commoner rank or lower; the shared pool still has exactly 6 childhood options per path.

## [Unreleased] — Scene replies move the story forward (D57)

Dave's playtest: the three suggested replies kept circling the problem, so a scene felt like nothing happened.

### Changed

- The AI now gets the scene's goal (the option or lead step) on every beat. Beat labels such as "The lesson" only set the shape of the moment, which is played as a step toward the goal.
- Every beat must change the situation: ground gained, a clue, a new obstacle, someone stepping in, or a price paid.
- Suggested replies are concrete actions toward the goal, each a different route forward, instead of three manners of the same move.
- Prompt version m2.4.

### Tests

- Five prompt tests for the goal line, the progress rule and the suggestion rule.

---

## [Unreleased] — Foundation audit (D54)

A full check of the code, docs and tests, cross-checked by two independent reviewers. Gameplay is unchanged except where Dave approved it (B1, B4).

### Changed
- A "certain" act (D45) is refused on a fight beat or against a foe, where it rolls as usual; a certain act that stands earns no story aims and learns no hint (B1).
- A lasting wound takes 5% of max health, as D36 says, instead of a flat 5 (B4). Same result at 100 max health.
- About 20 rule numbers moved from code into the lore files with the same values: training bands (D49), rest and work rolls, repeat decay, months per year and start year (`rules.yaml`); path growth, last-beat weight, leave cap, certain step, legendary cap, renown share, fight health loss, low-health line (`year-scenes.yaml`); gear bonus, gold reward, friend lead chance, renown rewards (`scene-rewards.yaml`); recent picks (`year-card.yaml`). A 300-life balance run gives identical output.
- Code split into smaller files: the play screen (`play/`), the title, new life and settings screens (`screens/`), the stylesheet (`styles/`), the scene rules (`engine/scenes/`), and the game service (scene flow and the year card view now have their own files). The screen's data types are defined once, in `@hollow/shared`.
- CI runs on every pull request, checks lore Markdown and formatting, and fails a pull request that changes the game without updating `docs/CHANGELOG.md` (Dave's docs rule, D53). A pull request template lists the docs to update.
- New lives start at full health: `startingHealth` is 100 instead of the old Milestone 1 placeholder of 80 (Dave).
- The months shown in the top bar come from `rules.yaml`. The chosen training attribute and travel destination stay chosen when you switch views.

### Fixed
- The game window could send a scene reply straight to the engine with its own made-up reading, skipping the AI and the odds. Only the game service can now build scene replies and walk-aways.
- A crash between saving a reply and narrating it left a gap that a retry never filled. A retry now narrates what is missing; the reply line is saved together with the action.
- An impossible reply retried with the same id was told twice.
- The last beat's result was read back from English text; it is now a number on the action's outcome.
- A new life and its birth line are written together.
- In development the year story could be asked for twice at once (two AI calls). The same now holds for two identical replies at once.
- A saved API key that can't be decrypted, or a damaged settings file, stopped the game from starting. It now drops the key, uses the mock AI and shows a notice.
- One scene test depended on test order.

### Removed
- The unused path growth setting in `year-card.yaml` (scenes have their own growth rules).

### Lore
- The core world entry is Dave's Ejdrad entry instead of the placeholder (B3). Lore version 0.0.2-placeholder (other placeholder entries remain).

### AI
- Prompt m2.3: the instructions no longer invite the AI to propose items, money or powers or to create `gen_` ids; the game grants everything.
- The AI job `followup` is now `scene_narration` (B6). Settings > AI models looks the same.

### Save format
- Database migration 2 renames the AI job in recorded calls, so old saves still reuse their recorded narration. Settings keep a model chosen under the old name. Saves from before this change may fail the in-app replay check: certain acts now earn no aims and roll on fight beats (B1), and max health after several wounds differs slightly (B4). Fine for test builds.

### Tests
- New: the window can't send scene actions; retried replies change nothing; crash recovery for replies and walk-aways; impossible replies told once; one AI call for two story requests at once; certain acts on fight and calm beats; 5% wounds; the job-rename migration; settings recovery (5 tests).

## [Unreleased] — Docs refresh (2026-12-16)

### Changed
- README current state and game summary describe the game as it is now (year card, scenes, narrator).
- Progress tracker header up to date; D53: every game update keeps README, CHANGELOG, DECISIONS and PROGRESS current in the same pull request.

## [Unreleased] — Milestone 2b: earned knowledge and light novel voice

### Changed
- Knowledge is earned (D51): each scene has one hint topic that comes up in the story; you learn it only by going after it in a reply. No more random knowledge at the end of a scene.
- Narrator voice v3 (D52): light novel style, first person, past tense, plain and light.
- Engine facts and plain fallback text are first person too ("I lose 3 gold"), so they match the narrator.
- A lead's payoff only teaches that lead's own knowledge; once known, it teaches nothing instead of something random.
- The scene hint has its own random stream, so it doesn't shift any other roll.

### Tests
- Hint picked at scene start and fits the scene; nothing learned without pursuing it; exactly the hint learned when pursued; default rewards never give knowledge.

## [Unreleased] — Milestone 2b: approved yearly options

### Lore
- Childhood options, batch 3 (D50): 45 new options for ages 3 to 13 in `lore/year-options/batch-03-childhood.yaml`. Every path now has 6 childhood options; noble children get tutors and dancing, poor children beg and scavenge.

### Tests
- A test checks that every path has exactly 6 childhood options and that the social-rank locks work. The end-to-end test now plays instant toddler years until a card offers a scene.

## [Unreleased] — Milestone 2b: The year (finishing pass for the year card)

### Added
- Rewards fit the scene (D48): knowledge and discoveries come only from scenes they belong to, and a lead's scenes teach about that lead. At most 2 leads are open; a new one makes the oldest fade.
- Scene sizes (D46): instant years play themselves in a few lines with no reply; quiet years are one moment; normal years 2-3; big years 3-5. The year card says which. A quiet year can turn into a real scene with a twist.
- Rewards that follow what you did (D46): most stat gains go to the attributes you actually used, a good normal or big scene always gives one real thing, and what your replies reach for (making a friend, looking for something, exploring, asking, showing off) can turn into a person, a find, a discovery, knowledge or renown.
- Leads (D46): light quests opened by finds, discoveries and knowledge, offered as a Follow-up on later year cards. Each step is a big scene; the last one pays off. Untouched leads fade after 5 years.
- Momentum (D46): a triumph gives +2 to the next roll in the scene, a disaster -2.
- Inventory & Discoveries view (bottom Inventory tab): what you carry, your leads, places found and knowledge. Gear adds +1 to fitting rolls (rare +2) and shows on the odds card (D47).
- Odds before you roll (D44): the AI reads your reply against your whole character sheet and picks which of your traits (background, bloodline, memberships, standing) honestly apply, but only from a list the engine offers. The engine sets every number from a modifier table in `lore/year-scenes.yaml` and shows a Your odds card with each modifier, the target and the five chances. Roll rolls; Rethink puts your words back with nothing spent. Suggested replies show free offline odds on hover. Settings has "Always roll at once". Each reply lists the modifiers it was rolled with.
- The narrator's voice (`lore/narrator.txt`, v2, approved): dark fantasy anime feel.

### Changed
- The narrator's judgement of a plan is now a visible -3 / 0 / +3 on the roll instead of a hidden one-step shift.
- Wounds (-1 each) and health below half (-2) now count against physical attributes.
- Scene_reply results store their modifiers (`mods`); older saves load with none.

- Year scenes (D34, D36): the year's pick plays out as a short scene of 3 to 5 beats. You answer each beat in your own words or with a suggestion; the AI reads your intent, the engine rolls, and the AI narrates. Rule sheets cap what one scene can give or take. "Walk away" ends a scene early.
- The arena: tiers Pit (3 bouts), Sand (4), Blood and Crown (5), with purses per win. Hunts pick their quarry by place and age.
- Lasting wounds from age 12, on a disaster only: -5 max health each.
- People met in scenes are stored as story hooks for Milestone 2.5 (dormant data until you seek them out, D39).
- Age Up warns you when this year's card or scene isn't finished.
- Background head starts (D40): every background starts with its approved path ranks and social rank. Arena Raised also starts with 3 arena wins.
- Settings > AI models: choose the model for each part of the game (yearly story, scene narration, reading your replies, summaries, character from a description, skill creation, big moments), with prices shown. Default is the cheapest model of the chosen service (D30, D41).
- Balance simulation: `pnpm balance [lives] [maxAge] [arena|random]` plays whole lives and prints a report.

### Changed
- Balance pass (Dave approved fixes 1 to 4 and 6): path rank adds half its value to rolls; targets rise +1 every 5 years of age; fresh-start doubling only below rank 2; success and triumph grow paths x1.1 and x1.3; caps grow by 20% of the attribute; path weight per rank 0.05; repeating a main path costs -3 per recent pick; big options rest 2 to 5 years after you pick them; paid scenes, arena purses and hunt bounties pay about 25% more.
- Scenes read like an interactive book: 2-4 paragraphs per beat with named people and dialogue, continuing the story instead of restarting it, and never ending with "What do you do?". The narrator's voice is in lore/narrator.txt for Dave to edit (D43).
- Impossible replies (phones, rocket launchers, flying to the moon) are refused in the story, with no roll and no beat used up.
- Repeated action lines show once with a count (×3).
- Each scene reply shows what it was read as (the attribute tested and how bold), next to the outcome and roll, so you can see your words matter.
- No recap of last year when a new year starts: after birth, a year begins straight with the year card (D41).
- The AI no longer restates the year, age, health, gold, place or last year's results that the screen already shows (D41).
- Small windows: the story scrolls and the scene controls, panels and write box stay visible above the bottom bar.
- A failed scene pays nothing and gives only small gains.
- Year card options no longer move or thicken their border on hover.
- Gold, name and renown losses and failed tests from option risks are now real.

### Tests
- Scene tests (19), rest years and head starts; the end-to-end test plays scenes and checks the Age Up warnings.

## [Unreleased] — Milestone 2b: The year (step 2, the year card)

### Added
- The year card: after each Age Up, a card with 6 options for the year (the 5 that best match the character plus 1 wildcard, "A different road"). One free pick per year; it uses none of the 12 months. "Decide later" closes the card and a glowing button reopens it.
- Paths: 13 paths (Faith, Warrior, Mercenary, Scholar, Arcane, Craft, Trade, Wilds, Healer, Shadow, Court, Wanderer, Hearth) with ranks 0 to 10. Picks grow them (+2 while below rank 3), unused paths fade 1 rank every 3 years from age 12, never below half their peak. Each rank gives +10% gains and -5% risk.
- No classes: a weight per path is read from the whole character and drives the matching (D32).
- Standing: social rank (Outcast to Royal), memberships (Army, Clergy, Guild, Academy, Court, Underworld) and renown and name per realm. Options can need or suit them.
- 40 options from Dave's approved first batch and 20 childhood options (ages 3 to 13, batch 2), in lore/year-options/, with every tuning number in lore/year-card.yaml.
- Character panel: Paths & Standing section.

## [Unreleased] — Milestone 2b: The year (step 1, new interface)

### Changed
- New interface in Dave's crimson-and-gold style, based on his mockup and texture atlas: three-column layout with a left menu, a top bar (age, year, health, gold, location, months used), the story in the centre with choice cards (safe/risky, months, Do it), a character panel on the right with the ten attributes, bottom tabs and a large Age Up button.
- Serif fonts (Cormorant Garamond for headings, EB Garamond for text), bundled with the app so it works offline.
- Title, new-life and settings screens restyled to match.
- The story panel stays clean: Rest, Work, Train and Travel open from the Actions and Travel tabs at the bottom, in a panel that closes again.
- Menu entries for systems that come later (inventory, skills and magic, relationships, discoveries, factions) are shown but disabled.

## [Unreleased] — Milestone 2: Life loop (part 1)

### Added

- AI settings: keys for Claude (Anthropic), ChatGPT (OpenAI) and DeepSeek, encrypted on disk; choose which service writes the story (D25). Mock remains the default.
- New-life screen: name, realm of birth (Dave's five realms), and the ten attributes with a 50-point budget (1–10 each) or a roll that spreads the same 50 points (D19, D22, D24).
- Every life starts at age 0 in a generated home village; each run also generates 5 villages or towns in every realm from rule tables, seeded per run (D20).
- Bloodlines (29) and backgrounds (33) from Dave, rolled at birth; bloodlines mostly inherited from a parent, sometimes awakened (D26, D27).
- Age gates: actions unlock with age (D21). New actions: work and travel (within a realm, or to another realm when older).
- Year options from the engine, each with its time cost and the reason it's unavailable.
- The yearly story: one AI call per year that narrates the engine's facts, stored once in the life log, plain summary if the AI fails.
- Chat-style play screen: character sheet, running story with year dividers, choices with months left, Next year.

### Changed

- Attributes grow into the thousands (D23): training gains scale with the current value.

### Lore

- `lore/rules.yaml`: Dave's ten attributes, creation budget, age gates (placeholder ages), new time costs.
- New: `lore/realms.yaml` (capital names are placeholders), `lore/tables/settlements.yaml` (placeholder tables), `lore/bloodlines.yaml`, `lore/backgrounds.yaml`.

### Save format

- Characters gain `realmId`; places gain `kind` and `attributes`. Both have defaults, so 0.1 saves still load.

### Tests

- Engine: attribute budget and rolls, settlement generation, age gates, travel, work, big-number training, options, bloodline odds and inheritance.
- Core: realm and table import, new-life creation, yearly story (stored once, fallback), OpenAI/DeepSeek request building, provider presets.
- End to end: settings, character creation, eight years of play, travel, replay check, restart.

### Decided

- Key NPCs stay few and hand-written; ordinary NPCs are generated per run from owner-written tables when the player enters a region (decision D16, lands in Milestone 2). Details in D17: traits affect numbers, 10 per region to start, engine-only generation, generated NPCs can rise to key NPCs.

## [0.1.0] — 2026-12-14 — Milestone 1: Setup

### Added

- pnpm monorepo: `packages/shared`, `packages/engine`, `packages/core`, `apps/desktop` (D10).
- Zod schemas for character, NPC, place, item, trait, open thread, event log entry, knowledge fact, save meta and actions.
- The effect and condition language shared by traits now and skills, items and titles later (D11), with a trait point budget.
- Seeded RNG with independent named streams and dice notation (`2d6+1`).
- Deterministic engine: effects, conditions, passive modifiers, and four test actions (rest, train a stat, age up, debug effects) with the 12-month time budget and diminishing returns.
- SQLite save store: migrations, append-only event log, atomic action commits keyed by action id, knowledge layers per holder, AI call log.
- Lore importer with clear errors, lore visibility filter (locked entries and secrets never leave the store), token estimate, `pnpm lore:check`.
- AI adapter: provider and model per job, JSON schema output, validation, unknown-id rejection, retries, plain fallback, per-save cost limit, recorded responses reused on retry and replay (D12). Mock provider (default) and Anthropic provider (not yet called live).
- Electron desktop app with a sandboxed window, a narrow typed IPC bridge, encrypted API key storage (D14), and a Milestone 1 foundation-check screen.
- Windows NSIS installer and portable exe built by GitHub Actions (D14).
- Docs: README filled in for Milestone 1, decision log D10–D16.

### Changed

- Platform changed to a standalone Windows desktop application instead of a browser-based game (decision D8), using Electron as the desktop shell (decision D9).
- The handover moved to `docs/handover-v0.2.md`.

### Lore

- Lore bible version: `0.0.1-placeholder` (5 placeholder entries, not canon).

### Save format

- Schema version: v1 (database migration 1).

### AI

- Prompt version `m1.1`: fixed instructions plus core world summary as the cached prefix.

### Tests

- 62 unit and integration tests (`pnpm test`); end-to-end smoke test of the real app with 9 checks (`pnpm e2e`), also run against the packaged build.

### Playtest

- Owner review: approved 2026-12-14.

---

<!-- Template for a new release. Copy above the previous release.

## [0.X.Y] — YYYY-MM-DD — Milestone N: <name>

### Added
-

### Changed
-

### Fixed
- Training no longer fails almost every time when repeated in the same year: gains were rounded down to 0. Training now works about 80% of the time (D49).
- The arena no longer draws the same opponent twice in a row, so every bout is a new fighter (Dave's playtest).
-

### Removed
-

### Lore
- Lore bible version: vX

### Save format
- Schema version: vX → vY. Migration: <name>

### AI
-

### Tests
- Test run: <passed>/<total>, command used

### Playtest
- Owner playtest: <date>, result, link to notes

-->
