# Decision log

Every creative, lore or architectural decision goes here with its date and who made it. Claude proposes; the owner decides.

## Decided (from handover v0.2)

| # | Date | Decision | By |
| --- | --- | --- | --- |
| D1 | 2026-12-14 | BitLife-style life sim, one year per turn, serious dark fantasy tone | Owner |
| D2 | 2026-12-14 | Owner writes lore, key characters, key locations and bosses; everything else AI-generated and saved | Owner |
| D3 | 2026-12-14 | Fixed categories with AI-generated sub-options, plus custom actions | Owner |
| D4 | 2026-12-14 | Free-form skill creation (magic and martial) with usage-based evolution | Owner |
| D5 | 2026-12-14 | AI-generated items in the inventory, granted only by the game | Owner |
| D6 | 2026-12-14 | AI provider and model are settings, never hard-coded | Owner |
| D7 | 2026-12-14 | TypeScript, React, Node, SQLite, shared Zod-style schemas, local-first, text before art | Owner |
| D8 | 2026-12-14 | Platform: standalone Windows desktop application, not a browser-based game. Replaces the handover's "runs locally in the browser". | Owner |
| D9 | 2026-12-14 | Desktop shell: Electron. The Node backend, SQLite saves and React UI from the handover run inside it unchanged; the AI adapter and API keys stay in Electron's main (Node) process, never in the UI. Owner left the choice to Claude. | Claude, approved by owner |
| D10 | 2026-12-14 | Stack details for M1: pnpm monorepo (`packages/shared`, `packages/engine`, `packages/core`, `apps/desktop`); better-sqlite3 13 with plain prepared SQL (Kysely from the roadmap dropped: one less dependency for a small schema); electron-vite; Vitest; Playwright for the Electron end-to-end test; ESLint with `Math.random` banned. | Claude, owner approved the defaults |
| D11 | 2026-12-14 | One closed effect and condition language (`packages/shared/src/effects.ts`) shared by traits now and skills, items, titles and option conditions later. Stat and affinity names come from `lore/rules.yaml`, so the owner decides them. | Claude, owner approved the defaults |
| D12 | 2026-12-14 | Every AI response is stored against the action that caused it and reused on retry or replay, so a life replays exactly and is never paid for twice. | Claude, owner approved the defaults |
| D13 | 2026-12-14 | Lore format: one Markdown file per entry with YAML front matter; `## Full` and `## Secret` sections; facts declared in `lore/lore.yaml`. | Claude, owner approved the defaults |
| D14 | 2026-12-14 | Windows builds: NSIS installer plus a portable exe, built by GitHub Actions; not code-signed until the game is distributed. API keys encrypted with Electron safeStorage (Windows DPAPI). | Claude, owner approved the defaults |
| D15 | 2026-12-14 | Version numbering `0.<milestone>.<patch>` until the first playable release. | Claude, owner approved the defaults |
| D16 | 2026-12-14 | **Key NPCs are few and hand-written** (about 5–10 per region). **Ordinary NPCs are generated per run** when the player first enters a region: the engine rolls them from owner-written tables (for example pick 5 of 70 traits, plus backstory pieces, looks, occupation, stats), seeded so the same run always gives the same people. The AI only writes prose on top of what was rolled. Generated NPCs are saved for the rest of that life. Lands in Milestone 2 (NPC records step); exact table format to confirm with the owner (see O11). | Owner |
| D17 | 2026-12-14 | Generated NPCs, details: (1) their traits change game numbers, the same way the player's traits do (same effect language and point budget); (2) start with **10 generated NPCs per region**, tuned in playtests; (3) a generated NPC can rise to key-NPC status (a villager who becomes your rival); (4) generation is done **only by the game engine** from the tables, with no AI call when they are created; the AI only writes about them once the player meets them. | Owner |
| D18 | 2026-12-14 | **Standing rule:** all creative content (traits, bloodlines, backgrounds, NPC tables, events, ambitions, stats, schools of magic, names, anything the player reads as part of the world) is proposed to the owner first; the owner makes the final decision before it is added. Placeholders stay clearly marked as not canon. | Owner |
| D19 | 2026-12-15 | **Run start:** the player chooses their starting realm (one of the five). Every life starts at **age 0**. The player either enters their own starting stats or has the game roll them. | Dave | Entered stats use a **point budget** (numbers open, O13). |
| D20 | 2026-12-15 | **Generated settlements:** each run, the engine generates the player's home village plus **5 other villages or towns** in the chosen realm, and generates towns for the other realms the same way each run from Dave's rule tables, seeded per run so every run differs. **Capitals are hand-written by Dave.** No AI call at generation; the AI writes prose about a place only when the player is there (same as D17). | Dave | The rule tables themselves are creative content (D18): Claude proposes the fields, Dave decides. |
| D21 | 2026-12-15 | **Mechanics unlock with age.** A young child has only a few actions; more open up as the character grows (for example, travelling to another kingdom isn't possible at age 3 or 7). The engine checks an age gate on every action. | Dave | The list of unlock ages is creative content (D18): Claude proposes it, Dave decides. |
| D22 | 2026-12-15 | **Character attributes** (ten): Strength (physical power, melee damage), Dexterity (precision, fine motor control), Agility (speed, reflexes, balance), Endurance (stamina, fatigue resistance), Vitality (health, recovery, resilience), Intellect (learning, reasoning, magical theory, problem-solving), Perception (awareness, detection), Willpower (concentration, determination, mental resistance), Charisma (persuasion, leadership, social influence), Intuition (instinct, reading people, spotting deception). | Dave | Replaces the M1 placeholders. Ranges and point budget: O13. Magic stats (essence, strain resistance) live in the magic system, M3. |
| D23 | 2026-12-15 | **Attributes grow to big numbers.** Small at birth, into the thousands by the endgame (for example 3,000 Strength). Checks compare an attribute against the task's difficulty as a ratio, not a flat d20 bonus, so the numbers can keep growing without breaking the dice. | Dave | Growth curve and caps are tuned in playtests. |
| D24 | 2026-12-15 | **Starting attributes:** each of the ten attributes starts between 1 and 10. The player spends exactly 50 points, or Roll spreads the same 50 points at random, so chosen and rolled characters are equally strong. | Dave | Resolves O13. |
| D25 | 2026-12-15 | **AI services:** the player can enter keys for Claude (Anthropic), ChatGPT (OpenAI) and DeepSeek and choose which one writes the story. Mock stays the default. | Dave | Keys encrypted with DPAPI like the Claude key (D14). |
| D26 | 2026-12-15 | **Bloodlines** (29, Dave's text) in `lore/bloodlines.yaml`. Magic uses **essence and strain** (not mana). Tier odds: Common & Uncommon 60%, Rare 25%, Very Rare 10%, Legendary 4%, Mythical 1% (to be tuned). Mostly inherited from the parents, with exceptions. Overlaps to be made distinct. | Dave | Claude's rewordings, Unmarked and Mythical perks and the exact inheritance rule (1 in 10 awakens) are proposed, awaiting Dave (O15). Benefits take effect as their systems arrive. |
| D27 | 2026-12-15 | **Backgrounds** (33, Dave's text) in `lore/backgrounds.yaml`, rolled at birth. | Dave | Odds, roll vs choose, The Sleeping Heir vs age-0 start and Last Disciple's "martial artist" are open (O16). Skyfarer fits: Vaelora has airship docks. |
| D28 | 2026-12-15 | **Currency is Gold.** Target look is Dave's mockup (crimson and gold, left menu, story centre with choice cards, character panel right, bottom bar, Age Up); restyle is 2b step 1. Art: Dave's atlas is the style guide; frames are drawn in code. | Dave | Mockup and atlas in project files, art/. |
| D29 | 2026-12-15 | Standing rule (Dave): development is one step at a time, and every step follows the same order: (1) a written plan Dave approves; (2) any creative content goes to Dave first (D18); (3) build and test in one pull request; (4) a Windows build with a short playtest checklist; (5) Dave's approval, then the merge. No step starts before the previous one is merged. | Dave | Applies from 2b step 1 onward |
| D30 | 2026-12-15 | AI model per function: in Settings, each AI function (yearly story, follow-ups, own actions, character from description, summaries, skill creation, big moments) gets its own service and model dropdown. Only models the game already lists, no typed names. Plan approved; building is deferred until Dave schedules it. | Dave | Planned step |
| D31 | 2026-12-15 | Year card: after each Age Up, one card with 6 options (the 5 best matches plus 1 wildcard from a path you barely have). One free pick per year; it does not use the 12 months, which stay for the Actions tab. Options live in lore lists sized for hundreds and are scored by paths, background, bloodline, attributes, place and a seeded random. Paths grow with picks and fade slowly. Design rule: the player can change direction freely (e.g. mercenary to priest); nothing shoehorns a play style. Path list, numbers and option batches are creative content for Dave. | Dave | Plan approved; content drafted in the year-card doc |
| D32 | 2026-12-15 | No classes. The engine reads the character (path ranks, how well attributes suit each path, recent picks, memberships) and gives a weight per path, e.g. Craft 1.6, Arcane 1.3, Scholar 1.1. Option scores use these weights (10 points per 1.0, second path at 60%) plus standing, background, top attributes, place, a seeded random part and a freshness penalty. All numbers live in lore/year-card.yaml for tuning. Approved as a first version: 13 paths, social ranks, 6 memberships, per-realm reputation, faith follows the god you serve, 40 options. | Dave | Built in 2b step 2 |
| D33 | 2026-12-15 | Standing rule (Dave): finish one system properly (working, detailed, snappy) before moving to the next. No half-built features; new ideas go to the roadmap, not into the current step. Honest pushback when something seems weak. | Dave | Applies to every step |
| D34 | 2026-12-15 | Year scenes: the yearly pick starts a 3-5 beat scene from one of 9 templates (contest, hunt, study, work, service, journey, social, shadow, quiet). The player roleplays in free text (with 2-3 suggested replies); the AI reads intent into rules, the engine rolls with all modifiers, the AI may move the result one step up or down for roleplay, and the engine clamps to the scene's rule sheet (max reward, max penalty, allowed effects). Caps grow with the character; big turns become story hooks; ~1% legendary result. Each option has a path impact (0.1 trivial to 2.0 life-defining). People met are recorded as hooks for 2c. | Dave | Plan approved; content batch next |
| D35 | 2026-12-15 | Fights inside year scenes (arena bouts, ambushes, duels) switch to the turn-based combat screen once Milestone 4 builds it; the fight's result feeds back into the scene. Until then each fight is one check, marked for the swap. | Dave | M2b, M4 | |
| D36 | 2026-12-15 | Year scenes content batch approved: 9 templates with rule sheets; caps grow (+10% of the attribute's value, tune later); path impact for all 60 options as listed; arena 3 bouts at Pit, 4 at Sand, 5 from Blood; arena tiers and hunt quarry as placeholders; lasting wounds from age 12 on a disaster (-5% max health each). | Dave | M2b | |
| D37 | 2026-12-15 | NPCs and relationships get their own Milestone 2.5, split into 6 steps (records, family, relationships, memory, living world, hooks and People tab). NPC and relationship items move there from Milestone 2. Design goes to Dave for review before anything is built. | Dave | M2.5 | |
| D38 | 2026-12-15 | CI (tests and the Windows build) runs only when a push changes code or lore. Pushes that change only docs or Markdown files skip it. CI can still be started by hand from the Actions tab. | Dave | CI | |
| D39 | 2026-12-15 | Keep meeting many people in scenes (about 24 per life; balance fix 5 dropped). People met are stored as dormant engine data: reused in scenes when needed, and only become active, simulated NPCs if the player seeks them out or the story pulls them in. To be designed in Milestone 2.5. | Dave | |
| D40 | 2026-12-15 | Background head starts approved as drafted: path ranks by tier (1, 1.5, 2, 3, 3), social rank at birth from the background's story (four outcast backgrounds), Arena Raised starts with 3 arena wins, orphan backgrounds set family only once Milestone 2.5b exists. Balance fixes 1 to 4 and 6 approved; big options rest 2 to 5 years after a pick. | Dave | |
| D41 | 2026-12-15 | Playtest round 1 (Dave): the model picker (D30) is built now. Settings > AI models has one dropdown per AI function, listing only priced models of services with a key; every function defaults to the service's cheapest model, so nothing expensive runs unless Dave picks it. Narration must not restate what the screen already shows (year, age, health, gold, attributes, place, last year's results), and there is no yearly recap after birth: a year starts with the year card. Each reply shows the attribute and boldness it was read as. | Dave | |
| D42 | 2026-12-15 | Extends D35: every fight in a scene (brawls, ambushes, hunts, duels, the arena) uses the turn-based combat once Milestone 4 builds it; until then each fight beat is one check, marked with `fight: true`. Open: an optional auto-resolve for trivial fights. | Dave | |
| D43 | 2026-12-15 | Playtest round 2 (Dave): scenes read like an interactive book. Beats are 2-4 paragraphs with named NPCs and dialogue; the full text is kept; the narrator's voice lives in lore/narrator.txt (draft, Dave edits and approves) and is sent with every call; beats never end with "What do you do?". Impossible replies (modern things, world-ending acts) are refused in the story with no roll and no beat used. A failed scene pays nothing and teaches little (failure gain share 0.15). Repeated action lines are grouped. Year card hover no longer shifts the layout. | Dave | |
| D44 | 2026-12-15 | Dave approved: (1) narrator voice v2, a dark fantasy anime feel (cinematic fights, named moves, inner voice, expressive people, grim core, no references to real shows); (2) odds before you roll, built as planned: the AI reads your reply against the full character sheet and picks fitting traits from a list the engine gives it, the engine sets every number from a fixed modifier table and shows a Your odds card with Roll and Rethink, suggestions show odds, and Settings can skip the confirm step; (3) the draft modifier table numbers for now; (4) models: everything on the cheapest model by default, with scene narration optionally switched to a mid model in Settings. | Dave | |
| D45 | 2026-12-16 | Players declare actions, not outcomes (Dave's tree example). A stated outcome is read as an attempt. A deliberate act nothing resists (letting go, jumping down, giving up) is certain: it happens as written with no roll and no odds card, scores as mixed, and the narrator shows its consequences. A roll measures how well the character's own aim went, even when the aim is to lose or fail on purpose, and never turns what they did into its opposite. | Dave | |
| D46 | 2026-12-16 | Scene package, approved by Dave ("Okay, so just fix it. Go."). (1) Four scene sizes: instant (plays itself, no reply), quiet (1 beat), normal (2-3), big (3-5); size comes from the option's impact, with hand-set overrides, and a 1-in-10 twist turns an instant or quiet year into a normal one. (2) Rewards grow with size (x1, x1.5, x2; caps grow the same). (3) A normal or big scene that ends mixed or better always gives one real thing. (4) Leads: light quests opened by finds, discoveries and knowledge; one follow-up slot on the card, at most 3 open, fade after 5 untouched years. (5) Momentum: triumph +2 ... disaster -2 on the next roll. (6) Rewards shaped by play: 60% of stat gains go to the attributes actually used; the AI may mark story aims (befriend, find, discover, learn, impress) from a fixed list, and the engine decides what they give, at most 3 per scene. (7) Knowledge list, sent to the narrator. (8) A minimal inventory. Narration length follows size (instant 30-60 words ... big 150-300), longer on a triumph, disaster or twist. All content in `lore/scene-rewards.yaml` is Dave's to change (D18). | Dave | Scene package: content list (Claude Doc) |
| D47 | 2026-12-16 | No junk finds (Dave). Every find is gold, gear that adds +1 to rolls with the attribute it helps (rare gear +2, the "item that fits" row of the D44 odds table), or a pointer (map, key, note) that opens a lead. No duplicate gear; pointers to a lead already held are skipped. Trading, equipping and breaking items come in Milestone 3. | Dave | Thread, 2026-12-16 |

## Defaults (owner can change)

| # | Default |
| --- | --- |
| F1 | Character created from a few backgrounds, starting in childhood |
| F2 | Death ends the life with an epitaph; legacy comes later |

## Open (owner to decide)

| # | Question | Needed by | Decision | Date |
| --- | --- | --- | --- | --- |
| O1 | Final title, world map, regions, key locations | Starting region by M2 | | |
| O2 | Schools of magic and their laws | M3 | | |
| O3 | Boss lore, central mystery, world deadline | M4–M5 | | |
| O4 | Starting age and backgrounds | M2 | | |
| O5 | Whether and how legacy continues after death | Later | | |
| O6 | API budget per life | M2 | | |
| O7 | Repository layout, package manager, libraries | M1 | D10 | 2026-12-14 |
| O8 | Changelog version numbering | M1 | D15 | 2026-12-14 |
| O9 | Desktop shell for the Windows app | M1 | Electron (D9) | 2026-12-14 |
| O10 | Installer format and packaging tool | M1 | D14 | 2026-12-14 |
| O11 | Generated regional NPCs (D16): trait kind, NPCs per region, promotion to key NPC | M2 | D17 | 2026-12-14 |
| O12 | The real stats and schools of magic | M2 | D22 (stats) | 2026-12-15 |
| O13 | Point budget numbers for entered stats | M2 | D24 | 2026-12-15 |
| O14 | Settlement rule tables (D20): which fields (size, terrain, trade, danger, factions, names…) and their values (every realm, D20) | M2 | | |
| O15 | Bloodlines: rewording of overlapping pairs, Unmarked perk, Mythical extra perks, inheritance rule | M2 | | |
| O16 | Backgrounds: odds, rolled or chosen, The Sleeping Heir start, Last Disciple playstyle | M2 | | |

## Template

```
### D<n> — <short title>
Date: YYYY-MM-DD
Decided by: Owner
Context: why this came up
Options considered: A, B, C
Decision: what was chosen
Consequences: what this changes
```
