# Year scenes: plan

Dec 15, 2026 · @Someone

A plan for Dave's approval. Nothing gets built until he approves it (D29).

## What a year scene is

The yearly pick no longer hands out a reward. It **starts that year's story**: a short scene of **3 to 5 beats** in the story panel.

- Each beat is a few lines of narration and **one engine check**, using your attributes and paths against a difficulty, with a seeded roll.
- **You roleplay.** The AI narrates and you **answer in your own words**, as in D&D. Two or three suggested replies are shown under the text for when you don't want to type.
- The results of the beats add up to an **outcome**: triumph, success, mixed, failure or disaster. Gold, attribute gains, renown, path growth and harm all **scale with that outcome**.
- A scene can **introduce people**: a rival, a mentor, a patron. They're remembered, and 2c Relationships turns them into real NPCs.

The pick still uses none of your 12 months.

## Example: Enter the arena

1. **Arrival.** You sign up at the arena gate. The engine builds a ladder of **5 opponents** for your age and the arena's tier. Each has a name, a fighting style and a strength rating.
2. **Bouts.** Each bout is a beat. The AI describes your opponent and you say what you do, for example *"I keep my distance and wait for him to overreach."* The AI reads that as a careful, Agility-tested move, the engine rolls, and the AI narrates the result. Win and you climb, lose and the run ends. You can always yield.
3. **Ranking.** How far you got sets the reward: gold, Strength and Agility gains, renown, and growth for Warrior and Mercenary. Losses bring injuries.
4. **People.** The champion you lost to, or a trainer who noticed you, can be remembered as a hook for 2c.

Until real turn-based combat arrives in Milestone 4, bouts are resolved by checks. Milestone 4 can later replace the check with an actual fight.

## Scene templates: how this scales to hundreds of options

Writing a separate scenario for every option won't scale. Instead, a small set of **scene templates** each describe a shape of story. Every option points at one template and fills in its details: who you face, what's tested, what's at stake.

| Template | Shape | Used by (examples) |
| --- | --- | --- |
| Contest | A ladder of opponents; climb until you lose or win it all | Enter the arena, Brawl at the tavern, Spar with older children, Play at swords |
| Hunt | Track, close in, take the quarry; it can turn on you | Hunt and forage, Hunt a bounty, Hunt the god's enemies |
| Study | Lessons and a test; insight or failure | Learn your letters, Study at the academy, Copy texts, Hedge witch |
| Work | Days of labour with a good or bad turn; pay depends on it | Work for wages, Mind a market stall, Apprentice at the smithy, Run errands |
| Service | Duty under someone; earn trust and rank | Serve at the temple, Drill with the watch, Enlist, Guard the temple, Lead a patrol |
| Journey | Set out, meet the road's dangers, arrive changed | Travel the realm, Make a pilgrimage, Wander past the village edge |
| Social | Win people over; a misstep can cost you | Attend a noble's feast, Court someone, Make a friend, Petition the court |
| Shadow | Plan, act, slip away or get caught | Pick pockets, Steal sweets, Run the thieves' den |
| Quiet | A gentle, reflective year with a small turn | Bedtime stories, Stare at the stars, Light candles at the shrine |

Each template sets the **beats**, which **choices** appear at the key moments, and how the results become an **outcome**. Options add their own touches: the opponents or quarry table, the difficulty, the rewards and the risks.

The templates' beat texts, choice names and the opponent and quarry tables are creative content, so they come to you in a batch to approve, like the options did.

## How a scene is decided

- **Checks:** each beat rolls d20, plus your tested attribute (scaled, so it still matters at 3,000 Strength), plus your path rank, against the beat's difficulty. Difficulty depends on the opponent, the option and your age.
- **Choices:** a choice changes which attribute is tested and the stakes. *Careful* means less risk and less reward, *bold* means more of both. *Yield* or *walk away* always ends the scene safely.
- **Outcome:** the beats you passed give one of five results, from disaster to triumph. Rewards and harm scale with it. The risks we have now, like injury, losing gold, a scandal or a failed entrance test, become **bad beat results** instead of one dice roll at the end.
- **Reading your reply:** the AI turns what you wrote into rules: which attribute is tested, how careful or bold it is, and whether it's possible at all. Impossible things are refused in the story.
- **Engine rolls, AI judges, engine clamps:** the engine rolls with all your modifiers and gives a base result. The AI judges your roleplay and may move the result **one step up or down**, explaining why in the story. The engine then clamps everything to the scene's **rule sheet**. Every AI judgment is saved, so saves replay exactly.

## Rule sheets: maximum reward and penalty

Every template, and any option that needs it, has a rule sheet:

- **Maximum reward**, for example the arena: gold, attribute gains, renown, and which paths may grow.
- **Maximum penalty**, for example health lost, gold lost, damage to your name, and whether death is possible at all.
- **Allowed effects:** what the scene may touch. The arena can't make you a noble.
- **Caps grow with you.** They scale with your attributes, path rank and the scene's tier, so a champion's arena pays thousands while a first-timer's pays a little.
- **Big turns become story hooks, not loot.** A noble offering patronage or a god taking notice opens a hook that later years pick up, with its own rule sheet.
- **A rare legendary result:** a small chance, about 1%, of an outcome above the normal cap.

## Path impact per option

Each option has a **path impact**: how much it counts toward its paths. This fixes ranks climbing too fast.

| Impact | Value | Example |
| --- | --- | --- |
| Trivial | 0.1 | Play at swords with sticks at 9 |
| Light | 0.25 | Brawl at the tavern, Chase animals |
| Normal | 0.5 | Drill with the watch, Serve at the temple |
| Serious | 1.0 | Take a mercenary contract, Study at the academy |
| Life-defining | 2.0 | Fight on the front lines of a war, Take holy orders |

The outcome scales it further: a triumph counts more than a failure. The fresh start for a new direction stays, doubling the impact while a path is below rank 3. Every option's impact comes to you in the content batch.

## People you meet

Some beats bring in a person, such as the arena champion, a trainer, a rival apprentice or a priest who notices you. The engine gives them a name and a role and records them as **people met this year**. For now they show up in the story and the Life Log. In 2c Relationships they become real NPCs you can meet again.

## AI use and cost

- With the **mock AI** everything is free and works offline. It's what the tests and the balance simulation use.
- With a real AI there are about 2 small calls per beat on the cheap model: one reads your reply, one narrates. That's 8 to 10 calls a year, still well under a cent a year. The cost limit still applies, and the plain fallback with suggested replies is used when it's reached.

## How this fits the 5 fixes

1. **The pick feels like a story:** this plan.
2. **Risks that are only words:** already made real. They now become bad beat results inside scenes. The big commitments (bound for 2 years, oaths, vows) go to their own systems later.
3. **Balance:** the simulation runs after scenes exist, because scenes change every reward. It runs whole lives on the mock AI, which is free, and you see the numbers before anything is tuned.
4. **Background head starts:** unchanged. I'll draft the mapping for you.
5. **Warning on Age Up with an unpicked card:** unchanged.

As you asked, all five are built first, then there's one Windows build and one playtest that covers all of them.

## Order of work

1. **Your approval of this plan.**
2. **Content for you to approve:** the 9 templates (beats, choices, plain texts), plus the arena opponents and the hunt quarry tables. I send these as one batch.
3. **Build:** the scene engine (beats, checks, choices, outcomes, people met), the scene view in the story panel, AI narration per beat with the mock, and every one of the 60 options linked to a template.
4. **Fixes 3 to 5**, then tests, the Windows build and the playtest checklist.

## Decided with Dave (2026-12-15)

- Free-text roleplay with the AI instead of fixed choice buttons, with suggested replies as a shortcut.
- The engine rolls, the AI judges one step up or down, and the engine clamps to the rule sheet.
- Caps grow with the character, big turns become story hooks, and there's a rare legendary result.
- Each option carries a path impact (0.1 to 2.0), so a backyard fight counts far less than a war.
- Still open: how many arena opponents a first-timer faces (5, or 3 that grow with fame). This will be in the content batch.
