# Engine vs lore: proposal for Dave

*Proposal only. Nothing in the entries or code has changed.*

## The ground rule (proposed)

- **The engine owns** anything that can be a number, a list, a yes/no rule, a table or a date. The engine decides what happens, and the AI can't change it.
- **The lorebook keeps** only how things look, feel and are talked about in the world, so the narration matches.
- **Each scene** the AI gets a small fact sheet from the engine (who, where, what stats, what just happened), plus 1 to 3 short lore entries.
- **Lore entries stay short**: core summary about 300 to 500 words, other entries about 100 to 300 words.

This matches the handover's own rule ("AI writes, game remembers"); it just applies it much harder.

---

## 01 Ejdrad (core, always sent)

**Moves to the engine**
- Calendar and timeline: current year, the ages with start and end years.
- God list: id, name, title, public or hidden (the Unfinished God is hidden).
- Kingdom list with the god each one belongs to.
- Player devotion rule: one of the five public gods, or none.
- Divine tension: a number for each pair of gods (how close they are to open war), which the engine moves over time.
- Tone setting: "no darkness limit" as a config flag sent with every call.
- Wonders (floating mountains, rings) as location records when you write specific ones.

**Stays as lore** (much shorter): the feel of Ejdrad, the visual style (ivory, antique gold, crimson, obsidian, muted blue, overgrowth), "the extraordinary is everyday", what the Hollow Age is in mood terms, life goes on (markets, festivals), "something worth losing", "not a fallen golden age but its final years".

## 02 Magic

Almost all of it moves to the engine. This is the biggest saving.

**Moves to the engine**
- **Essence**: a stat with capacity and refill rate.
- **External magic**: a casting mode that allows bigger spells but needs a control check.
- **Strain**: a meter with thresholds (none, exhaustion, overload). Every spell has a strain cost.
- **Strain resistance**: a stat that varies at birth and grows with practice.
- **Affinities**: can be born with one or gain one; one slot; rare exceptions as a special rule.
- **Classifications**: a fixed list of 7 elements and a fixed list of 8 academic disciplines.
- **Spell records**: formula, version, and the rule that an evolution or mutation makes a new formula. Also the rules for combining spells.
- **Catalysts**: an item type with modifiers (amplify, efficiency, precision, stability, discipline bonus). The rule that none removes strain.
- **Progression**: three stat groups (physical, intellectual, technical).
- **Recovery**: rates for rest, sleep and food. Healing and medicine add bonuses. Refilling essence does not clear strain.
- **Overload**: a consequences table (injury, permanently reduced ability), with some results that healing can't undo.
- **Transcendence**: the rule that it can break through the strain limit.
- **Gods' magic**: god records with stats far above any human's.
- **Education and law**: basic magic for everyone as a starting skill, institutions as location types, and "legal and regulated" as a law flag on each kingdom.

**Stays as lore** (about 200 words): magic is natural and mindless and doesn't come from the gods, what casting looks like (spoken incantations, symbols, silent casting), tattoos and ritual markings as culture, universities as centres of research, how strain looks (shaking, pale, nosebleed and so on, in your words).

## 03 History of Ejdrad

**Moves to the engine**: the ages table (name, start year, end year), and wonders and ruins as location records with an age attached.

**Stays as lore**: one short paragraph per age, pulled in only when history, ruins or old texts come up. The always-sent core just keeps one line ("13,500 years of human civilization").

## 04 The Divine Genesis (secret)

**Moves to the engine**: the secret's locked or unlocked state, its unlock conditions, and the clue chain records (each clue with its place, NPC, item or skill condition). Also the public belief ("the gods existed before humanity and created humans"), stored as a fact NPCs hold.

**Stays as lore**: the secret text itself, sent only once unlocked.

## 05 The Unfinished God (secret)

**Moves to the engine**: a god record marked hidden, plus a locked state and clues like entry 04.

**Stays as lore**: the secret text, sent only once unlocked.

## 06 Realms and Factions

**Moves to the engine**
- **Kingdoms table**: id, name, god, ruler, law flags (magic regulated, freedom of worship).
- **Relations table**: a number for each pair of kingdoms (allied, neutral, hostile), which the engine moves as divine tension rises.
- **Worship rule**: anyone may worship any god or none. Worshipping another kingdom's god gives a reputation penalty in that place.
- **Faction records**: type (merchant guild, magical association, religious order, adventurer guild, other), reach (national or international), size and influence numbers, ranks, leader.
- **Membership rules**: you can join several factions unless their allegiances conflict, rise through the ranks, become leader, or found your own.
- **Faction simulation**: each year factions grow, decline, ally, change leaders, dissolve or appear, without the player.
- **Hollow Age effects**: spying, distrust and military buildup as event types the engine schedules.

**Stays as lore**: each kingdom's culture, architecture and values, and how it reflects its god (your upcoming kingdom files), plus each important faction's identity and style.

## 07 Weapon Skills (draft)

**Moves to the engine**: everything rule-like. Techniques share the same skill system as spells (essence, strain, recovery, overload, progression, forms, versions, combining, hybrids, transcendence). The weapon works as a catalyst-type item. A weapon affinity is a stat. "Legal and regulated" is a law flag.

**Stays as lore** (about 100 words): swords and weapons, not martial arts. Techniques are essence channelled through a weapon. They're taught in fighting schools, by masters and from manuals, and you'll add what a transcended technique looks like.

## world-entry-proposal.md

This was replaced by the entries above. No action needed.

---

## What this means for you

1. **Decide whether you accept the ground rule.** If you do, I'll rewrite the entries to their short lore form and list every engine item in a game-rules file, with your decisions so far kept as they are.
2. **Numbers.** The engine items need actual numbers (essence sizes, strain thresholds, recovery rates). Those are balance values, not lore. I'd propose defaults when we build each system and you tune them in playtesting. Tell me if you'd rather set them yourself.
3. **How strain looks.** A few lore lines are still yours to write, such as what strain looks like and each kingdom's culture.
