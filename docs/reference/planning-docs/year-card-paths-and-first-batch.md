# Year card: paths and first batch of options

Dec 15, 2026 · @Dave

Every name, number and effect in this doc is a proposal. Nothing goes into the game until Dave approves it (D18).

## How the year card works

After each Age Up, one card shows **6 options**: the **5 that best match you** and **1 wildcard**. You pick **one**. It is free and does not use the 12 months; those stay for the Actions tab.

> **Built (D32):** the path points below became path **weights**. The game reads your ranks, how well your attributes suit each path, your recent picks and your memberships, and gives each path a weight (for example Craft 1.6, Arcane 1.3, Scholar 1.1). An option gets 10 points per 1.0 of its main path's weight, and 60% of that for its second path. There are no classes. Everything else below is as approved, and every number is in `lore/year-card.yaml` for tuning.

**Matching score** for each option the game could show (age and place limits first):

- **Paths:** +2 points per rank you have in each path the option fits, at most +10 per path, so a long past can't drown out a new direction. Recent direction: +6 for an option whose path you picked in the last 2 years
- **Background or bloodline** that fits the option: +4
- **Attributes:** +1 for each of the option's key attributes that is among your three highest
- **Place:** +2 if the option belongs to where you are right now (temple town, capital, village)
- **Seeded random:** +0 to 3, so two similar lives still see different cards
- **Standing:** +3 if it suits your social rank, +4 for a membership you hold, +2 if it suits your reputation (see Standing below)
- **Freshness:** -4 for an option you picked last year, so the card doesn't repeat itself

The 5 highest scores go on the card.

**The wildcard** is drawn from options that fit a path where you have **rank 0 or 1**. It's always a door to a different life. It's marked on the card as *“A different road”*.

**Paths** are what make choices carry over. Each option fits one or two paths. Picking it grows them, and later options that fit the same paths pay more. The point is to reward who you have been without locking you in.

## Paths

### Rules

- **Rank 0 to 10** in each path, shown on the character panel.
- **Growth:** picking an option grows its main path by **+1**. Its second path, if it has one, grows by +1 every other time.
- **Fresh start:** while a path is below rank 3, it grows **+2** instead of +1. A new direction catches up quickly, so changing your life never feels hopeless.
- **Fading:** a path you don't grow for **3 years** loses 1 rank. It never drops below **half of its highest rank**, because a life leaves marks. An old soldier still knows how to hold a sword.
- **Bonus:** each rank gives **+10%** to the option's gains and **-5%** to its risk, with risk capped at -50%.
- **Milestones:** rank 5 and rank 10 unlock special options, such as *Take holy orders* at Faith 5.
- **Head start:** your background and bloodline give rank 1 or 2 in fitting paths at birth. For example, Smith's Apprentice gives Craft 2. The full mapping comes in a later batch.

### The paths

| Path | What it is about | Key attributes |
| --- | --- | --- |
| Faith | Devotion to a god (your realm's god by default; changing gods is a big event in Milestone 5) | Willpower, Intuition |
| Warrior | Drills, soldiering, the arena | Strength, Endurance |
| Mercenary | Fighting for pay, contracts, bounties | Strength, Agility |
| Scholar | Letters, study, libraries | Intellect, Perception |
| Arcane | Essence and the study of magic (magic itself arrives later; the path can grow now) | Intellect, Willpower |
| Craft | Smithing, trades, making things | Dexterity, Endurance |
| Trade | Buying, selling, haggling, money | Charisma, Intellect |
| Wilds | Hunting, foraging, survival | Perception, Agility |
| Healer | Tending the sick and wounded | Intellect, Intuition |
| Shadow | Theft, spying, the underworld | Dexterity, Perception |
| Court | Charm, nobles, intrigue | Charisma, Intuition |
| Wanderer | Travel and exploration | Endurance, Perception |
| Hearth | Family, home, love | Charisma, Vitality |

## Standing: who you are in the world

Paths say what you **do**. Standing says what the world **sees**. The two combine, so a mage in the army and a noble mage get different cards.

### 1. Social rank (one at a time)

Outcast → Commoner → Citizen → Gentry → Minor noble → High noble → Royal

- You start at the rank your background gives you. Most start as Commoner, and Noble Scion starts as Minor noble.
- Rank changes through big options and events: being knighted, buying land, marrying up, being disgraced or exiled.
- Options can **need** a rank (Attend a noble's feast needs Gentry or an invitation) or **suit** one (+3 to the score).

### 2. Memberships (several at once)

Army, Clergy, Guild, Academy, Court, Underworld

- You **join** through an option, such as *Enlist*, *Take holy orders*, *Enroll at the academy*, *Join the guild*, or *Swear to a lord*. You can **leave**, or be **thrown out**.
- Each membership has a simple rank, from recruit up to officer. In later milestones that rank links to the Factions menu.
- An option tied to a membership you hold gets **+4**. Many options need one.

### 3. Reputation (per realm)

- **Renown** (0 to 100): how well known you are.
- **Name** (from Infamous to Honored): what people say about you.
- Both grow or shrink from the outcomes of options, and they're kept separately for each realm. A hero in Valdren can be unknown in Elaris.
- Options can need them, such as *Petition the court* needing Renown 30, or *Run the thieves' den* needing an Infamous name. Options that suit your reputation get **+2**.

### How it mixes with paths

An option lists any mix of paths, rank, memberships and reputation. Every part you match adds to its score, so options that fit **all of you** rise to the top:

- **Arcane 4 + Army:** *Serve as a battle mage*, *Ward the camp at night*
- **Arcane 4 + Minor noble:** *Host a salon of scholars*, *Fund your own laboratory*
- **Arcane 4 + Commoner, no membership:** *Sell charms at the market*, *Study essence with a hedge witch*

### Saved for later milestones

Standing with each faction (the Factions menu), standing with individual people (2c Relationships), and titles at rank 10 all plug into the same scoring later. Nothing needs redesigning.

## Example: from mercenary to priest

1. **Age 16 to 25.** Ilse takes mercenary contracts most years. Mercenary reaches **rank 8**. Her cards are mostly contracts, bounties and the arena.
2. **Age 26.** The wildcard (*A different road*) offers **Seek the temple's counsel**, because Faith is rank 0. She picks it. Faith goes **0 → 2** (fresh start).
3. **Age 27.** Mercenary options score +10 (the cap). Faith options score +4 for rank, +6 for recent direction, and +2 because she lives in a temple town, which puts them level. The card shows 2 or 3 faith options next to the mercenary ones. She picks **Serve at the temple**, and Faith goes to **4**.
4. **Age 28 to 29.** Two more faith picks take Faith to **6**. At rank 5, **Take holy orders** unlocks, and she takes it.
5. **Her past still counts.** Mercenary has had no picks for 3 years, so it drops to 7. Over time it fades to **rank 4** (half of 8) and stops there. Options that fit both paths, like **Guard the temple** (Faith and Warrior) or **Hunt the god's enemies** (Faith and Mercenary), now suit her better than anyone else.

So the switch takes about **3 years** of play. Her old life doesn't vanish. It becomes part of who the priest is.

## First batch: 30 options

The attributes listed under Gains grow by a small roll that scales with their size, like training (D23). Gold amounts get tuned in playtests. Later batches add more options for each path, each realm and each age.

| # | Option | Ages | Where | Paths | Gains | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Play in the fields | 3–9 | Anywhere | Wilds, Hearth | Agility, Perception | Scraped knees |
| 2 | Help at home | 5–15 | Home | Hearth, Craft | Endurance, a little gold | None |
| 3 | Learn your letters | 6–14 | Temple or school | Scholar, Faith | Intellect | Fee in towns |
| 4 | Follow the priest on rounds | 6–14 | Temple | Faith, Healer | Willpower, Intuition | None |
| 5 | Listen to travelers' tales | 6–16 | Tavern or road | Wanderer, Court | Perception, Charisma | None |
| 6 | Run with the street children | 6–14 | Town, capital | Shadow | Dexterity, Agility | Caught by the watch |
| 7 | Hunt and forage | 10+ | Village, wilds | Wilds | Perception, pelts to sell | Beasts |
| 8 | Apprentice at the smithy | 10–20 | Town, capital | Craft | Dexterity, Strength | Bound for 2 years |
| 9 | Work for wages | 10+ | Town | Trade, Craft | Gold | Fatigue |
| 10 | Mind a market stall | 12+ | Town, capital | Trade | Charisma, gold | Losing money |
| 11 | Serve at the temple | 12+ | Temple | Faith | Willpower, devotion | None |
| 12 | Pick pockets in the crowd | 12+ | Town, capital | Shadow | Dexterity, gold | Prison |
| 13 | Seek the temple's counsel | 10+ | Temple | Faith | Willpower, a clearer sense of yourself | None |
| 14 | Drill with the town watch | 14+ | Town, capital | Warrior | Strength, Endurance | Injury |
| 15 | Study at the academy | 14+ | Capital | Scholar, Arcane | Intellect, Willpower | High fee, entrance test |
| 16 | Copy texts in the archive | 14+ | Capital | Scholar | Intellect, Perception, a little gold | None |
| 17 | Tend the sick | 14+ | Temple, healer | Healer, Faith | Intellect, Intuition | Catching illness |
| 18 | Seek out rumors | 14+ | Tavern | Shadow, Wanderer | Intuition, leads for events | Being cheated |
| 19 | Brawl at the tavern | 14+ | Tavern | Warrior, Shadow | Strength, Endurance | Injury, trouble with the watch |
| 20 | Study essence with a hedge witch | 14+ | Village | Arcane, Healer | Intuition, Willpower | Strange side effects |
| 21 | Travel the realm | 14+ | Anywhere | Wanderer | Endurance, Perception, new places | Bandits |
| 22 | Take a mercenary contract | 16+ | Guild hall | Mercenary | Gold, Strength | Injury, death |
| 23 | Enter the arena | 16+ | Capital | Warrior, Mercenary | Strength, Agility, fame | Injury, death at high tiers |
| 24 | Make a pilgrimage | 16+ | Temple of your god | Faith, Wanderer | Willpower, Endurance | Travel danger |
| 25 | Guard the temple | 16+, Faith 3 | Temple town | Faith, Warrior | Strength, Willpower | Fights |
| 26 | Attend a noble's feast | 16+, needs an invitation | Capital | Court | Charisma, contacts | Scandal |
| 27 | Court someone | 16+ | Anywhere | Hearth | A relationship | Rejection |
| 28 | Hunt a bounty | 18+, Mercenary 3 | Guild hall | Mercenary, Wilds | Gold, Agility | Injury, death |
| 29 | Take holy orders | 18+, Faith 5 | Temple | Faith | Become a priest: Willpower, standing | Vows (to be decided) |
| 30 | Hunt the god's enemies | 20+, Faith 3 and Mercenary 3 | Temple | Faith, Mercenary | Strength, Willpower, standing | Death |

### Added for standing: 10 options

These show how rank, memberships and reputation open different doors for the same path.

| # | Option | Ages | Needs | Paths | Gains | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| 31 | Enlist in the army | 16+ | Commoner or above | Warrior | Join the Army, Strength, pay | War |
| 32 | Serve as a battle mage | 18+ | Army, Arcane 4 | Arcane, Warrior | Willpower, Intellect, Army rank | Battle |
| 33 | Ward the camp at night | 18+ | Army, Arcane 2 | Arcane | Willpower, Perception | Ambush |
| 34 | Lead a patrol | 20+ | Army officer rank | Warrior, Wanderer | Renown, Army rank | Ambush |
| 35 | Host a salon of scholars | 20+ | Gentry or above, Arcane or Scholar 4 | Scholar, Court | Intellect, Renown | Gold spent |
| 36 | Fund your own laboratory | 22+ | Minor noble or above, Arcane 4 | Arcane | Intellect, Willpower | Accidents, gold spent |
| 37 | Sell charms at the market | 14+ | Arcane 2 | Arcane, Trade | Gold, Charisma | Charlatan reputation |
| 38 | Swear to a lord | 18+ | Renown 20 in this realm | Court, Warrior | Join the Court, Honored name | Bound by oath |
| 39 | Petition the court for a post | 20+ | Court or Renown 30 | Court | Social rank, Charisma | Disgrace |
| 40 | Run the thieves' den | 22+ | Underworld, Infamous name | Shadow | Gold, Underworld rank | Prison, death |

## Batch 2: childhood, ages 3 to 13 (for review)

These fill the early years, so a child at home in a village sees **6 or more options from age 3** (only 1 or 2 today). They cover all 13 paths except Court and Mercenary on their own, so early picks already start to shape who the child becomes, and the wildcard always has something to offer. Risks are small: these are children.

| # | Option | Ages | Where | Paths | Gains | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| 41 | Follow a parent at work | 3–9 | Home | Craft, Hearth | Dexterity, Endurance | None |
| 42 | Listen to bedtime stories | 3–8 | Home | Scholar, Hearth | Intellect, Intuition | None |
| 43 | Chase animals in the yard | 3–8 | Anywhere | Wilds | Agility, Perception | Bitten |
| 44 | Light candles at the shrine | 3–9 | Temple | Faith | Willpower, Intuition | None |
| 45 | Make a friend | 3–10 | Anywhere | Hearth, Court | Charisma | None |
| 46 | Climb everything | 4–10 | Anywhere | Warrior, Wanderer | Strength, Agility | A bad fall |
| 47 | Hide and watch the grown-ups | 4–10 | Anywhere | Shadow, Court | Perception, Intuition | None |
| 48 | Wander past the village edge | 5–11 | Anywhere | Wanderer, Wilds | Endurance, Perception | Getting lost |
| 49 | Play at swords with sticks | 5–11 | Anywhere | Warrior | Strength, Agility | Bruises |
| 50 | Help in the kitchen | 5–12 | Home, tavern | Hearth, Trade | Dexterity, a little gold | Burns |
| 51 | Gather herbs with the healer | 6–12 | Wilds, temple, healer | Healer, Wilds | Intuition, Perception | A poisonous leaf |
| 52 | Watch the smith at work | 6–12 | Anywhere | Craft | Dexterity, Perception | Sparks |
| 53 | Trade trinkets with other children | 6–12 | Anywhere | Trade | Charisma, Intellect, a little gold | None |
| 54 | Sing in the temple choir | 6–13 | Temple | Faith, Court | Charisma, Willpower | None |
| 55 | Stare at the stars and wonder | 6–13 | Anywhere | Arcane, Scholar | Intuition, Intellect | None |
| 56 | Steal sweets from the market | 6–12 | Market, tavern | Shadow | Dexterity, Agility | Caught and scolded |
| 57 | Tend the family animals | 6–13 | Home, wilds | Hearth, Wilds | Endurance, Vitality | Kicked by a mule |
| 58 | Spar with older children | 8–13 | Anywhere | Warrior, Mercenary | Strength, Endurance | Beaten |
| 59 | Run errands for coin | 8–13 | Anywhere | Trade, Wanderer | Agility, a little gold | None |
| 60 | Learn a small charm from a hedge witch | 9–13 | Wilds | Arcane, Healer | Willpower, Intuition | Strange side effects |

After this batch, a child at home in a village has about **6 options to choose from at age 3 and over 20 from age 6**, instead of 1 and 5. The card always shows the best 6 of them.

## Questions for Dave

1. **The 13 paths.** Any to add, merge, rename or drop?
2. **The numbers.** Are fresh start +2 below rank 3, fading 1 rank per 3 years down to half the peak, and +10% gains per rank right? Or should switching be faster or slower?
3. **Rank 10.** What should it feel like? For example, a title like *High Priest* or *Legendary Sellsword*, plus unique options.
4. **The 30 options.** Approve, edit or drop any of them. Should some realm-specific ones come in the next batch, such as Aurelith's academy or Valdren's swordschools?
5. **Faith and your god.** Is Faith one path that follows whichever god you serve, or one path per god?

**New questions on standing:**

6. **Social ranks.** Is the ladder Outcast, Commoner, Citizen, Gentry, Minor noble, High noble, Royal right for Ejdrad? Does each realm need its own names, for example Veyrath being a dominion?
7. **Memberships.** Are Army, Clergy, Guild, Academy, Court and Underworld the right six for now?
8. **Reputation.** Is keeping it per realm right, or should it be one reputation for the whole world?
