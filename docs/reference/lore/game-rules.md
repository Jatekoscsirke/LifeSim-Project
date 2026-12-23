# Game rules (engine-owned)

The engine owns everything here: these are numbers, lists, yes/no rules and tables. The AI never decides them; it receives the results in each scene's fact sheet. **Decided** means Dave has already ruled on it. **Open** means it is still needed from Dave. Numbers are not set yet.

**Numbers (decided 2026-12-15):** Claude proposes default values when each system is built; Dave tunes them in playtesting. "Numbers open" below means a default is still to be proposed.

## 1. World and time

| Item | Rule | Status |
|---|---|---|
| Tone | Config flag `tone_limit = none`: no limit on darkness. Sent with every call. | Decided |
| Timeline table | Age, start year (years before present), end year. Earliest civilization 13,500 to 9,500. Magical Discovery 9,500 to 6,500. Wonders 6,500 to 4,500. [Divine Genesis 4,500 to 4,000, hidden]. Divine Prosperity 4,000 to present. Hollow Age: now. | Decided |
| Calendar | Current year and the in-world calendar | Open (calendar names, start year of play) |
| Gods table | id, name, title, `public` yes/no. Astra the Unborn Sun, Queen of Strings, Walking Cathedral, Choir of One, Hollow Leviathan (public). Unfinished God (hidden). | Decided (details per god open) |
| Divine tension | A 0 to 100 number for each pair of public gods, moved by the engine over time and by events | Starting values open |
| Player devotion | One public god or none. Changing it is a choice event. | Decided (rules for switching open) |
| Wonders | Location records (type, age built, origin: human, divine, accident, unknown) | Specific wonders open |

## 2. Magic and skills (one shared skill system)

| Item | Rule | Status |
|---|---|---|
| Essence | Stat: capacity and refill rate. Used by spells and weapon techniques. | Decided (numbers open) |
| External magic | Casting mode: bigger effects possible, needs a control check, does not raise strain resistance | Decided |
| Strain | Meter. Every spell or technique has a strain cost. Thresholds: unnoticeable, exhaustion and lower concentration, overload. | Decided (numbers open) |
| Strain resistance | Stat. Varies at birth, grows with years of practice. | Decided |
| Essence vs strain | Separate limits. Refilling essence does not clear strain. | Decided |
| Affinities | Can be born with one or develop one through practice. Generally 1 slot; rare exceptions as a special rule. | Decided (how rare open; is weapon affinity a separate slot? open) |
| Classifications | Elements: fire, water, earth, wind, lightning, light, darkness. Disciplines: thermal, kinetic, material, biological, spatial, temporal, gravitational, mental. A spell can have several disciplines. | Decided |
| Skill record | Handover spell record (building blocks, tier, cost, version history) plus formula (spells) or form (techniques). An evolution or mutation creates a new formula version. | Decided |
| Combining | Established skills can be combined, each keeping its structure. Hybrid spell plus technique must meet both requirements and costs both strains. | Decided (hybrid strain rule open) |
| Catalysts | Item type with modifiers: amplify, efficiency, precision, stability, discipline bonus. Never removes strain. Weapons count as catalysts for techniques. | Catalyst decided. Weapons as catalysts open. |
| Progression | Three stat groups: physical (essence capacity, strain resistance, throughput), intellectual (principles, known formulas), technical (precision, concentration, speed, stability, efficiency) | Decided |
| Recovery | Strain fades with rest, sleep and food. Medicine, healing magic and instruments speed it up. | Decided (rates open) |
| Overload | Consequences table: lasting harm, permanently reduced ability. Some results can't be healed. | Decided (table entries open) |
| Transcendence | Can break through the strain limit (plus the handover rules on price and once per life) | Decided. What transcended techniques look like is open. |
| Ranks | The handover's 7 ranks as placeholders | Names open |
| Gods' magic | God records have stats far above any human cap | Decided |
| Basic education | Everyone starts with basic magic | Decided (which basics are open) |
| Institutions | Location types: university, academy, fighting school, master (NPC), manual (item) | Decided |
| Essence without technique | Is plain weapon use possible without essence, with essence only for techniques? | Open |
| External magic for fighters | Can fighters draw on external magic? | Open |

## 3. Realms and factions

| Item | Rule | Status |
|---|---|---|
| Kingdoms table | id, name, god, ruler, law flags | 5 kingdoms decided. Names and rulers open. |
| Law flags | `magic_legal_regulated = yes` (who regulates, per kingdom: open). `freedom_of_worship = yes`. | Decided |
| Worship penalty | Worshipping another kingdom's god gives a reputation penalty in that kingdom | Decided (size open) |
| Kingdom relations | A number for each pair (allied, neutral, hostile), linked to divine tension | Which kingdoms are allied or hostile: open |
| Hollow Age pressure | Event types: espionage, distrust, military buildup, scheduled by the engine | Decided |
| Faction records | Type (merchant guild, magical association, religious order, adventurer guild, other), reach (national or international), size, influence (never above a kingdom), ranks, leader | Decided |
| Membership | Several factions allowed unless allegiances conflict. You can rise through ranks, lead, or found a new faction. | Decided |
| Faction simulation | Each year: grow, decline, compete, ally, change leader, dissolve, new factions appear, without the player | Decided |

## 3b. Realm data (from Dave's realms and relations files, 2026-12-15)

Source text: lore/realms/. Magic policy "Free" means legal and regulated (Dave, 2026-12-15). The fields below are engine data; the realm descriptions stay as lore. Names, size, wealth and magic policy are provisional (Dave's design status).

| Realm | Type | Ruler | Government | Size | Wealth | Magic policy | God | Specialization |
|---|---|---|---|---|---|---|---|---|
| Aurelith | Kingdom | Undetermined | Hereditary monarchy, competitive succession, academic council | Large | Large | Free | Astra, the Unborn Sun | Magical research, education, spell development |
| Valdren | Republic | Federal Council | Federal chivalric republic | Large | Large | Free | The Walking Cathedral | Swordsmanship, martial education, blacksmithing |
| Veyrath | Dominion | Council of Noble Houses | Aristocratic oligarchy | Medium | Large | Free | The Queen of Strings | Commerce, diplomacy, politics, espionage |
| Elaris | Federation | Elected Federal Council | Democratic federation | Large | Medium | Free | The Choir of One | Medicine, healing magic, magical engineering |
| Vaelora | Free city | Council of Guilds | Autonomous free city | Small | Medium | Free | The Hollow Leviathan | Adventuring, monster hunting, exploration, traveling commerce |

Specializations give opportunities for progression, not class restrictions.

**Relations (confirmed categories: Ally, Neutral, Tense)**

| | Aurelith | Valdren | Veyrath | Elaris | Vaelora |
|---|---|---|---|---|---|
| Aurelith | — | Neutral | Tense | Ally | Neutral |
| Valdren | Neutral | — | Tense | Ally | Neutral |
| Veyrath | Tense | Tense | — | Neutral | Ally |
| Elaris | Ally | Ally | Neutral | — | Ally |
| Vaelora | Neutral | Neutral | Ally | Ally | — |

**International agreements (confirmed, as rules):** Divine Sovereignty (no realm may claim another realm's god); Freedom of Passage (civilians, merchants, adventurers generally travel freely); Magical Warfare Restrictions (large-scale destructive magic against civilians is condemned); International Summits (periodic, host rotates among the five realms). Enforcement mechanisms: not established.

**Political state:** officially at peace. Rising espionage, manipulation and military preparation as engine events.

**Secret (locked):** Veyrath covertly exploits Elaris's openness to expand its political influence. Publicly, Veyrath and Elaris are Neutral.

## 4. Secrets

| Item | Rule | Status |
|---|---|---|
| Secret state | Each secret is locked or unlocked per save. Locked text is never sent to the AI. | Decided |
| Divine Genesis | Clue chain (clues with place, NPC, item or skill conditions) | Clues open |
| Unfinished God | Hidden god record plus clue chain | Clues open |
| Public belief | NPCs hold the fact "the gods existed before humanity and created humans" | Decided |
