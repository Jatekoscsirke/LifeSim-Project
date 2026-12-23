# Milestone 2.5: NPCs and relationships design

Dec 15, 2026 · @Dave

Milestone 2.5 gives the world real people. NPCs are records the engine owns, relationships are numbers the engine changes, and the AI only writes the words. It comes after the year card is finished and Milestone 2 is merged. It is built in 6 steps, each with its own plan, content review, pull request and playtest (D29). Nothing here is built until Dave approves this design.

## Scope and steps

| Step | What it builds | Playtest question |
| --- | --- | --- |
| 2.5a NPC records | Key and generated NPCs as engine records, the NPC tables from Dave, generation per region (D16, D17) | Do the people in my village feel varied and believable? |
| 2.5b Family | Family situation at birth, parents and siblings as NPCs, family options that check it | Does my childhood feel like it belongs to a real family? |
| 2.5c Relationships | Scores, labels, how they change, what they unlock | Do my friendships and feuds change what I can do? |
| 2.5d NPC memory | What each NPC remembers about you, so the AI stays consistent | Do people remember what I did to them years later? |
| 2.5e Living world | NPCs age, marry, move, rise and die on their own each year | Does the world move without me? |
| 2.5f People screen and hooks | A People tab, year-card options tied to real NPCs, people met in scenes becoming records | Can I find, follow and pursue the people I care about? |

These move here from Milestone 2: the scene closer's relationship changes, NPC records and memories, and generated regional NPCs. Romance, marriage and children of your own are covered in outline in 2.5c and 2.5e, with the details in a later batch.

## NPCs

There are three kinds of NPC, all stored the same way. What differs is who made them and how much detail they carry.

| Kind | Made by | How many | Detail |
| --- | --- | --- | --- |
| Key NPC | Dave, hand-written in lore | 5–10 per region | Full backstory, goals, secrets, fixed traits |
| Generated NPC | Engine, from Dave's tables, seeded per run | 10 per region to start (D17) | Rolled traits, occupation, looks, attributes, short backstory |
| Passing NPC | Engine, inside a scene | As needed | Name, role, one trait; kept only if they matter |

**Every NPC record holds:** id, name, age and birth year, sex, realm and home, occupation, social rank, the ten attributes, 5 traits with real effects (D17), bloodline, paths (the same 13 as the player), memberships, alive or dead, and a short backstory.

**How generation works.** When a life starts, the engine rolls the generated NPCs for the home region from Dave's tables. Other regions are rolled the first time the player arrives. The same seed always gives the same people, and there is no AI call. The AI writes a description only the first time you meet someone, and that text is stored.

**Rising to matter.** Any NPC gets an importance score. It goes up when you interact, when the relationship is strong in either direction, or when they do something big (win the arena, take a post). Above a threshold, a generated or passing NPC is promoted to key NPC: they get a full backstory, a goal and a secret, written once by the AI within the rules and stored. This is how a random village kid can become your lifelong rival.

## Family

At birth, the engine sets your family situation. You can choose it or roll it, like attributes. The situations and their odds are creative content for Dave; here are placeholders:

| Situation | Who you live with | Effect on options |
| --- | --- | --- |
| Both parents | Mother, father, 0–4 siblings | All family options |
| One parent | One parent, 0–3 siblings | Family options with one parent; more work at home |
| Raised by kin | Grandparent, aunt or uncle | Family options with kin |
| Temple ward | Priests and other wards | No parent options; temple options early |
| Orphanage | Caretakers and orphans | No parent options; street and shadow options early |
| Street child | No one | Survival options only |

**Parents and siblings are NPC records,** rolled at birth with their own occupations, traits and paths. Your background (Village Child, War Orphan and so on) sets or limits the situation, so a War Orphan never rolls Both parents.

**Bloodline inheritance** already works from the parents' bloodlines. In 2.5b the parents become real records, so a parent's bloodline, occupation and social rank feed into yours.

**Family options check the family.** "Follow a parent at work" needs a living parent and uses their occupation for the scene. Parents can die, leave or remarry through the living world in 2.5e.

## Relationships

A relationship is two numbers plus labels, kept by the engine for each pair. The AI never sets the numbers; it can only propose a change inside a scene's rule sheet, the same way scene rewards work (D34).

- **Affection (−100 to +100):** how much they like you.
- **Trust (−100 to +100):** how much they rely on you. You can be liked and not trusted.
- **Labels** come from the numbers and from events: friend, best friend, rival, enemy, mentor, student, lover, spouse, sworn brother, betrayed. A label like spouse or sworn is set by an event, not by numbers alone.

**How they change.** Each scene with a person can move affection and trust within caps (for example ±10 a scene, ±25 for a betrayal or a life saved). Traits shift it: a Proud NPC loses more affection when you embarrass them. Relationships drift toward neutral by 2 a year unless you spend time together, so old friends fade if you ignore them.

**What they unlock.** Relationships feed the year card the same way standing does:

- A mentor at the academy gives +3 to study options and a bigger gain bonus.
- A rival in the arena makes arena options score higher and adds a rival bout.
- A noble friend opens court options before your social rank allows.
- An enemy can trigger scenes against you (an ambush, a rumour, a lawsuit).
- Spouse and children unlock home and family options in adult life.

Romance and marriage use the same numbers plus a few event rules (courting, proposal, wedding). The exact rules come in a later content batch.

## NPC memory

Each NPC keeps a short list of memories about you, written by the engine when a scene ends. This is what stops the AI from forgetting or inventing history.

- **A memory** is one line plus facts: the year, what happened, how it felt to them, and its weight. Example: "Year 17: beat me in the arena in front of my father. Humiliated. Weight 8."
- **What the AI sees:** when an NPC appears in a scene, the prompt gets their record, the relationship numbers and their top 5 memories by weight and recency. Nothing else about them is invented.
- **Fading:** small memories fade after a few years; heavy ones (a betrayal, a life saved) never do.
- **They only know what they saw** (the four layers of truth in Milestone 3). An NPC who wasn't there doesn't know your secret, unless it spread as a rumour.
- **Cost:** memories are short engine text, so they add only a little to each prompt. Summaries of old memories are made by the cheap model when the list grows long.

## Living world

At each Age Up, the engine runs a short yearly tick for the NPCs you know, with no AI call:

- They age, and their attributes grow or decline along their own paths.
- Rolled life events from Dave's tables: marry, have a child, change job, move, fall ill, die, rise in rank.
- Relationships between NPCs change too (two of your friends can fall out).
- Anything that touches you becomes a line in your story, such as "Your sister married the miller's son."

Only the NPCs you know, plus key NPCs, are ticked every year. The rest of a region is ticked when you arrive, so cost and speed stay flat. Children of your own come here too: they are NPC records who grow up and, after Milestone 5, can become your heir.

## Hooks and the People screen

**People met in scenes.** Year scenes (D34) already record people met as hooks. In 2.5f each hook becomes a passing NPC record, so a rival from the arena can come back next year by name.

**Dormant and active people (D39).** You meet about 24 people in a life, and that stays. Most of them are **dormant**: a small record (name, role, where and when you met, how it went) that costs nothing each year and sends nothing to the AI. A scene can reuse a dormant person when it needs someone, such as an old arena opponent or the priest who taught you letters. A person becomes **active**, with full NPC records, memories and the yearly tick, only when you seek them out (through the People tab or an option), or when the story pulls them in (a rival returns, a relationship turns strong). Only active people and key NPCs are ticked every year.

**Year-card options tied to people.** Options like "Make a friend" and "Court someone" will name a real NPC ("Make friends with Ilka, the tanner's daughter"). New options appear from relationships: "Train with your mentor", "Settle the score with your rival", "Visit your mother".

**People tab.** A new tab in the bottom bar lists the people you know, grouped as family, friends, rivals and others. Each entry shows name, age, role, affection and trust bars, labels, and their last memory of you. Clicking one opens their card, with a portrait slot for later art.

## Risks and questions for Dave

**Risks.** The biggest risk is the AI drifting from the records, for example forgetting a betrayal or reviving a dead NPC. The engine owning every number and memory is the guard, and tests will check that a dead NPC never appears in a scene. The second risk is prompt size as you meet more people. Only the NPCs in a scene go into its prompt.

**Questions:**

1. Should affection and trust be two separate numbers, or is one relationship score enough?
2. Should family situation be chosen, rolled, or both (like attributes)?
3. Can NPCs die of old age and events without you being involved?
4. Do you want to write the key NPCs per region, or should I draft them for your review?
5. Is 2.5 the right place for romance and marriage, or should it wait for Milestone 5 (legacy)?
