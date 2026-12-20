# The Hollow Age: foundation audit and fix plan

Dec 16, 2026 · @Dave

## The short version

The foundation is solid. All 172 tests, the type check, lint and the lore check pass on main. The packages are layered cleanly (rules, then game service, then the app), every dice roll is seeded so a life replays exactly, and saving an action is all-or-nothing. Two independent reviewer agents went through the code and docs separately from me, and I checked their main findings against the code myself.

The problems are in five places: one hole in the engine-first rule, a few spots where a crash or retry can leave a scene half-written, a CI filter that skips lore changes, docs that have drifted behind the code, and three files that have grown too big to work in comfortably. None of these are emergencies, but they are worth fixing before the next system goes on top.

Part A is cleanup that changes no gameplay. Part B needs your call because it changes how the game plays or touches creative content. Part C is for the childhood options thread (PR 5).

## Part A: fixes that change no gameplay (for your approval)

**A1. Lock the door between the screen and the rules (high).** Today the app's screen can send a scene reply straight to the rules engine with its own made-up reading of the reply, skipping the AI reading and the odds. Only the game service should be able to build that. Fix: the screen may only send the player-facing actions (pick an option, train, rest, travel and so on).

**A2. Make scenes safe against crashes and retries (medium).**

- If the app crashes between applying a beat and writing its story, a retry never writes the story. Fix: retries finish what is missing.
- An impossible reply (a phone, a rocket) retried twice shows the refusal twice. Fix: stored once.
- The last beat's result is read back by parsing the English summary text, which breaks if a beat name ever contains a colon. Fix: the engine returns the result as a number.
- A new life is saved in two steps. Fix: one step.
- In development mode the year story can be asked for twice at once (two AI calls). Fix: one call at a time per save.

**A3. The app must always start (medium).** If a saved API key can't be decrypted (a copied profile, a Windows change) or the settings file is damaged, the game currently refuses to open. Fix: drop the bad key with a notice, fall back to the mock AI, and write settings safely.

**A4. CI (medium).** CI skips any push that only changes `.md` files, which includes lore entries like the world core, so lore edits are never checked. It also only runs on branches named like `m2-...`. Fix: skip only `docs/` and the README, run on pull requests too, add the formatting check, and stop running the tests twice on Windows.

**A5. Split the three oversized files (cleanup, no behavior change).** The game service (900 lines), the scene rules (720) and the play screen (980) each do five jobs. Split them into small files by job, and put the screen's data types in one shared place instead of two copies. The tests must pass unchanged before and after.

**A6. Move the remaining rule numbers into the lore files (cleanup, same values).** About 20 numbers still live in code although D32 and D46 say they belong in YAML where you can tune them. Examples: training bands (D49), repeat-training decay 0.6, rest 1d6+2, gear +1 or rare +2, fight health loss 10% or 4%, chance of meeting someone 0.5, legendary cap x1.5, 12 months per year. They move with the same values, so nothing plays differently. One dead setting in `year-card.yaml` (a path growth rule nothing reads) gets removed.

**A7. Docs catch up with the code.** PROGRESS.md is dated 14 Dec, still shows the year card as awaiting playtest, has no rows for year scenes or the scene package, and lists the model picker and background head starts as not built. README still says Milestone 2 is in planning and that CI runs on every push. The DECISIONS table has more columns than its header, so GitHub hides the notes column. O4 is still open although D19 and D27 settled it. `scene-rewards.yaml` and `rules.yaml` still say draft or waiting.

**A8. Guard rails.** Lint rules that stop the rules engine from importing app code and catch forgotten async calls, plus tests for the cases above (retries, crash recovery, settings recovery, the locked door).

## Part B: needs your decision

**B1. Certain acts give free rewards (recommend fixing).** D45 says a deliberate act nobody resists happens with no roll and scores mixed. That part is right. The hole: a certain act still triggers story aims, so "I sit and listen quietly on purpose" can earn a find or knowledge with no dice at all, and the only thing stopping it on a fight beat is a line in the AI prompt that the player's own words can argue with. My recommendation: a certain act never earns aim rewards, and the engine itself refuses "certain" on fight beats or when someone resists. This is a gameplay rule, so it's your call.

**B2. Big scenes are shorter than promised.** D34 and D46 say big scenes run 3 to 5 beats, but a scene can never be longer than the beats written for its template. Only the arena reaches 5; most big scenes are 3, and the humming stone lead gets 2. Two ways out: write 1 to 2 more beats for the templates (creative content, I would draft them for you), or change the rule to "big scenes use every beat the template has". I recommend writing the beats, as a content step after this cleanup.

**B3. The world summary sent with every scene is still the placeholder.** It says "a dark, low-hope world in a slow decline" while the approved narrator voice says "the last years of its golden age". The AI gets both in every call. Your world-entry proposal from the lore thread is ready; I recommend you approve a short world core from it so the placeholder goes.

**B4. Lasting wounds.** D36 says each one costs 5% of max health. The code takes a flat 5 points. With health numbers small today this is nearly the same, but it diverges as characters grow. I recommend making it 5% as you decided.

**B5. Relevant lore per scene is not built yet.** Your rule says each scene gets the world core plus 1 to 3 relevant entries. Right now scenes get the world core and every knowledge line the character has, with no limit, and places, people and bosses are never sent. This is a feature, not a cleanup, so it goes on the roadmap: I recommend building it with Milestone 2.5, when places and NPCs exist to select from. Until then I would cap the knowledge lines sent per scene to the 3 most relevant to keep prompts small. That cap changes what the narrator sees, so I want your yes.

**B6. One word, two meanings.** "Follow-up" is the 7th lead option on the year card and also the internal name of the scene narration job. I would rename the internal one only. You'd see no change in the game; it just stops confusing future work.

## Part C: for the childhood options thread (PR 5)

PR 5 is green (178 tests) and follows engine-first. The reviewers found these, which I'll pass to that thread rather than editing its branch:

- D51 says the end-of-scene reward is never knowledge, but 8 leads still pay out random knowledge.
- D50 says 45 new options and 6 retags, but the batch files aren't changed that way and the cited source file isn't in the repo.
- The narrator is now first person, but engine lines and the plain fallback are still second person, so a scene can read "I walk away. You walk away before it begins."
- Saves from before PR 5 will fail the in-app replay check, because scenes now roll one extra die.
- PROGRESS.md and README are not updated for the new options.

## Order of work

PR 5 touches most of the same files as A5 and A6 (scenes, rewards, the game service, test fixtures). Doing both at once means painful merges. My recommendation: let PR 5 finish and merge first, then I do Parts A and the approved B items in one pull request on top, with tests, a Windows build and a short playtest checklist. While PR 5 finishes I can prepare the parts that don't overlap (CI, settings, docs) so the cleanup PR comes quickly after.

What the playtest will check: the game opens, a new life plays from birth to about age 15 exactly as before (cleanup only), a scene survives closing the app in the middle, and a broken API key no longer stops the app from opening.
