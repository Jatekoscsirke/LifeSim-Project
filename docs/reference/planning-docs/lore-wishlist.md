# The Hollow Age: lore wishlist

Dec 19, 2026 · @Dave

## How to use this list

This is every piece of lore the game will ask for, in build order from the current PROGRESS (Milestone 2 is in progress, 2.5 is next). Write from the top down: the first two milestones block real work soon, the rest can be rough notes that we detail when that system’s thread starts.

**Priority marks used below**

- **Blocking**: a PROGRESS row is waiting on it right now (marked ⛔ there).
- **Soon**: the next milestone needs it before its first step.
- **Later**: write a rough version now; we detail it when the system is planned.

**How to write each entry** (so it drops straight into the game)

1. One entry per thing: one place, one person, one god, one faction. Small entries are what the lore system pulls into a scene.
2. Three layers per entry, as in your existing files: **Short** (1 to 3 sentences, sent often), **Full** (100 to 300 words, sent when the player is there or it matters), **Secret** (only once unlocked; optional).
3. **Keep numbers out of the prose.** Odds, prices, sizes, ranks, ages, dates and yes/no rules go in a small list under the entry titled “Rules”. The engine owns those; the AI only gets the words.
4. Add **tags**: the words a player might type that should pull this entry in (names, nicknames, places).
5. Add **who knows it**: everyone, locals, scholars, a faction, nobody (secret).
6. Where you’re unsure, write “open” rather than inventing a filler. A gap is easy to spot later; a placeholder that sounds real is not.

Drop finished files into the project’s `lore/` folder. When we pick up a system, I’ll check them against the engine and send back anything that needs a number or a decision.

## Gaps in the lore you already have

The full list of what exists is in its own doc. These are the holes inside it that the game already trips over.

| Existing piece | What is missing | Priority |
| --- | --- | --- |
| Five realms (lore/realms) | Capital names and descriptions (the game shows “Capital of Aurelith (placeholder)”); Aurelith’s ruler is “Undetermined” | Blocking |
| Starting region | Only the placeholder “Grey Vale” with “Ashford” exists; no real region, places or people | Blocking |
| Settlements | Village names are “Placeholder-ford”, “Test-wick”: no naming style per realm | Blocking |
| Timeline | Ages are dated, but there is no calendar: year count, month names, festivals | Soon |
| Five gods | Ideal and themes approved; no look, temples, priests, rites or symbols | Soon (faith comes in 5b, but scenes already mention temples) |
| Magic entry | Laws are set; no schools of magic, rank names, or what transcended techniques look like | Soon (Milestone 3) |
| Weapon skills | Still a draft waiting for your approval | Soon (Milestone 3) |
| Divine Genesis and the Unfinished God | Secret texts exist; no clues (where and how a player finds them) | Later (5b) |
| Bloodlines (29) and backgrounds (33) | Decisions still open: O15 rewording, Unmarked perk, inheritance; O16 odds, roll or choose, Sleeping Heir, Last Disciple | Blocking (these are decisions, not new lore) |
| Placeholder boss “Pale Warden” and NPC “Old Mira” | Test stand-ins only; need real ones | Soon (2.5) and Later (4) |

## Milestone 2: needed now (Life loop)

These are the pieces PROGRESS marks as waiting on you. Write these first; everything else can wait.

### 1. The starting region (Blocking, O1)

One region where every new life begins. A player spends their first 15 years here, so it carries most of the early game.

- **Region entry**: name, which realm it sits in, landscape, climate, mood, what people do for a living, what they fear, one local legend. Short + Full.
- **4 to 8 key locations**, one entry each: the home village or town, a market town, a temple or shrine, an inn or tavern, a ruin or wonder, a dangerous wild place (forest, marsh, mines), a road or river crossing. For each: what it looks like, who is usually there, what you can do there, one sound or smell.
- **Local customs**: 3 to 5 things (a harvest festival, a coming-of-age rite, a superstition, how the dead are buried). Scenes reuse these constantly.
- **Local dangers**: which beasts and threats live here (today the game uses generic “wolf pack”, “corrupted beast”, “outlaw”).
- **Rules list**: which locations exist from birth, which need travel, rough danger level of each.

### 2. The five capitals (Blocking)

For each realm: the capital’s name, 2 to 4 sentences of look and feel, one famous landmark, one district a commoner would visit (market, arena, harbour, university quarter). The game already lets you travel there under a placeholder name.

### 3. Naming style per realm (Blocking, O14)

The single cheapest thing with the biggest effect. Every generated village and person uses it.

- **Place names**: 15 to 30 name parts per realm (beginnings and endings, or whole names), in each realm’s own sound.
- **People names**: 20 to 40 first names and 15 to 30 family names per realm. Note if commoners and nobles name differently, or if some cultures have no family names.
- **Settlement table values per realm**: which terrains are common, which trades, how big villages usually are, how dangerous the land is. Words only; I set the odds.

### 4. Calendar and the present year (Soon)

- What the year count is called and the current year number at the start of play.
- Do the 12 months have names? Seasons?
- 3 to 6 festivals or holy days across the year (which god, what people do).

### 5. 3 to 5 dated world events for the starting region (Blocking)

Things that happen on their own during a normal life: a bad harvest, a lord’s death, a summit, a border incident, a wandering divine entity sighted. For each: the year (counted from the start of play), what happens, who it touches, what it changes. The minimal world scheduler in Milestone 2 runs these.

### 6. Decisions on lore you already wrote (Blocking, not new writing)

- **Bloodlines (O15)**: approve or reject the rewordings of overlapping pairs, the Unmarked perk, the Mythical extra perks, the inheritance rule.
- **Backgrounds (O16)**: odds, rolled or chosen, how The Sleeping Heir starts at age 0, what “martial artist” means for Last Disciple.
- **Ageing per bloodline**: which bloodlines live longer or shorter, and which year options wear the body down (drink, hard trades).
- **Epitaph texts**: go over `lore/epitaph.yaml` (epithets, last-moment choices, closing lines). Asked for when Milestone 2 finishes.

### 7. Authored ambitions (Optional)

If you want: 3 to 6 life goals a player can take on in the starting region (become the village’s first scholar, find what’s under the old tower). Each with 2 to 4 steps written as plain facts. Without these, the AI only proposes small ones.

## Later milestones: what each system will ask for

Each table lists the lore, the level of detail worth writing now, and what we’ll need to add when the system’s own thread starts. “Now” means enough to build on; “When detailed” is what the system’s planning step will come back to you for.

### Milestone 2.5: NPCs and relationships (Soon)

| Lore | Write now | When detailed |
| --- | --- | --- |
| Races and peoples | List of races, where each lives, how they look, what they are good and bad at, how long they live, how the realms treat them | How race and bloodline combine; race-specific names; mixed heritage |
| Key NPCs, 5 to 10 for the starting region | Name, age, role, look, what they want, one secret, how they feel about newcomers | Their family ties, what they do each year, how they react to crime or fame |
| Generated-NPC tables (O11) | About 70 personality traits (one or two words each), 30 to 50 occupations, looks (hair, build, marks), short backstory fragments (“lost a brother to the mines”) | Which traits clash; occupations per realm and per social rank |
| Family situations | Your list (both parents, one parent, kin, temple ward, orphanage, street child, more?) and what each feels like | Odds per background; what an orphanage or temple childhood offers each year |
| Social ranks | The classes in each realm (serf, commoner, guildsman, knight, noble…) and how they treat each other | Which year options each rank opens or closes |
| Love and marriage customs | How courtship, marriage and divorce work in each realm; are there arranged marriages, same-sex unions, multiple spouses | Romance rules (PROGRESS asks whether romance lands here or in Milestone 5) |

### Milestone 3: Skills and magic (Soon)

| Lore | Write now | When detailed |
| --- | --- | --- |
| Schools of magic (O2) | The schools (blood magic was the handover’s example), what each does, how society sees it, which are forbidden where | Each school’s building blocks and limits, in plain words; I turn them into rules |
| Basic magic | What every child learns (light a candle, warm water?) | Exact starting skills |
| How casting and strain look | Incantations, symbols, silent casting, tattoos; strain’s signs (shaking, nosebleed…) | Per-school variations |
| Weapon skills | Approve or change the draft; what a transcended technique looks like | Weapon families and their styles per realm |
| Rank names | Magic ranks and martial ranks (the handover’s 7 are placeholders) | What each rank means socially |
| Affinities | How rare, how they show at birth, is a weapon affinity separate | Exceptions you want to allow |
| Trait tiers 2 and 3 | Nothing new: the gods’ themes already guide the branches | Branch names per god, if you want to write them yourself |

### Milestone 4: Items and combat (Later)

| Lore | Write now | When detailed |
| --- | --- | --- |
| Money | Coin names per realm, what a poor, normal and rich person carries | I set prices; you check they feel right |
| Materials | Special metals, woods, hides and stones, which realm they come from | Rarity tiers |
| Weapons and armour styles | What each realm’s smiths make and how it looks | Equip slots and named gear |
| Bestiary | Creatures per region: look, habits, danger, weakness, what hunters take from them | Combat stats (mine), creature traits (Orion’s Sovereign needs these) |
| One boss (O3) | Full entry: look, history, lair, how it fights in phases, weaknesses, what it leaves behind, secret | Each phase’s abilities as rules |
| Other bosses | Short entries for the handover’s concepts: the white thorned rose with a crimson eye, the white-haired knight in black armour, the god-bosses | Full entries when each is built |
| Illness and healing | 6 to 12 illnesses (name, signs, how bad, cure), healer types, medicine traditions (Elaris especially) | Plague as a world event |
| Lasting injuries | How the world treats the maimed; prosthetics, healing magic limits | Injury table (mine) |

### Milestone 5a: Crime, work and reputation (Later)

| Lore | Write now | When detailed |
| --- | --- | --- |
| Law per realm | What is a crime where, how harsh punishments are, who enforces law (watch, knights, inquisitors) | Fines and sentences (mine) |
| Prisons | One named prison per realm, what life there is like | Prison year options |
| Underworld | Thieves’ guilds, smugglers, assassins: names, territory, how to join | Ranks and jobs |
| Careers | Professions and their rank ladders (apprentice, journeyman, master…) per trade | Pay and promotions (mine) |
| Property | What a house, shop or farm looks like in each realm | Prices and upkeep (mine) |
| Reputation | What fame and infamy are called; titles people give you | Which options react |

### Milestone 5b: World pressure, faith and secrets (Later)

| Lore | Write now | When detailed |
| --- | --- | --- |
| Central mystery and world deadline (O3) | What is coming, roughly when, what the world looks like if no one stops it | The year-by-year signs |
| Clue chains | 5 to 10 clues each for the Divine Genesis and the Unfinished God: what the clue is, where or who holds it | Order and conditions (mine) |
| World events catalogue | Wars, plagues, new rulers, summits, divine sightings: what each looks like | Triggers and odds (mine) |
| The five gods in depth | Look, voice, how they act in the world, temples, priest ranks, rites, symbols, holy days, blessings, what they ask of the faithful | Divine quests; what turning or renouncing costs |
| Gods’ relations | Which gods are close, which are drifting apart and why | Starting tension numbers |
| Factions | 8 to 15 factions: name, type, reach, leader, goal, rivals, how to join | Ranks per faction |
| The Self-Made | How the world sees the godless | Godless branches |

### Milestone 7: Depth (Later)

| Lore | Write now | When detailed |
| --- | --- | --- |
| Institutions | Named universities, academies, fighting schools, guild halls, great temples: entry, life inside, famous teachers | Their year loops and ranks |
| Military | Each realm’s army or orders, ranks, how you join, what service is like | Campaign options |
| Nobility and titles | Noble titles per realm and what they owe and grant | Title powers (mine) |
| Ruling | How each realm’s rulers rule; what a ruler’s day looks like | Kingdom management buildings |
| Artifacts | 5 to 10 key artifacts: power, will or curse, history, where they are | Power rules (mine) |
| History per age | One short entry per age (Earliest civilization, Magical Discovery, Wonders, Divine Prosperity) | Ruins tied to each age |
| Wonders | 5 to 15 named wonders (floating mountains, rings): where, who built them, what’s inside | Which can be visited |
| Earned traits | Traits from how you lived (Scarred and the like) | Conditions (mine) |
| Legacy (O5) | Whether a life continues into a successor, and how the world remembers the dead | Rules |
| Sovereign traits | Already written (36 legends); only revisions | Triggers for vague terms |

### Milestone 8 and 9: Zones and presentation (Later)

| Lore | Write now | When detailed |
| --- | --- | --- |
| One special zone | The inverted sky castle or another: layout, floors, rules that bend the game, final boss, rewards | Room-by-room rules |
| Big dungeons | Names and themes of a few multi-floor dungeons, each with its boss | Floors |
| World map and regions (O1) | All regions per realm with one line each; the final title | Map art |

## Questions to settle while you write

These are places where the lore can contradict itself or the game. Answer them in the files as you go.

- **Races versus “humanity”.** The core world entry is built on humanity: humans made the gods, and the Unfinished God holds what humanity rejected. If other races exist, are they human peoples (different cultures and builds) or truly non-human? Non-human races need an answer to “who made their gods?” or they break the Divine Genesis secret.
- **One starting region or five.** The player already picks a realm at creation. One detailed region means only that realm has a real home. My suggestion: write one region in full first, then one short paragraph of home region for each other realm, so no realm starts empty.
- **Who can be met.** Are the gods ever met in person in a normal life, or only at the very end? This decides whether god entries need dialogue voice.
- **How dark the everyday is.** The tone flag has no limit, but the core says “not constant misery”. A line on what’s common (bandits, plague) versus rare (massacres, demons) keeps generated scenes consistent.
- **What the Hollow Age looks like to a farmer.** The divine cold war shows “indirectly”. Write 5 to 10 small signs a common person would notice. Scenes need these to feel the era.

**My honest advice on effort.** Spend most of your time on Milestone 2 and 2.5: the region, the capitals, the names, the NPC tables, races and the gods. That lore is used every single scene. Keep everything from Milestone 4 on to rough notes. Those systems aren’t designed yet, and detailed lore written now will likely need rework once the rules exist. A rough list of bosses, illnesses or factions is worth a lot; full pages for them may not survive the design.
