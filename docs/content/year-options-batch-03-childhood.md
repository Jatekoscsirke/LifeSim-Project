# Year options, batch 3: childhood (ages 3 to 13)

Status: **APPROVED by Dave on 2026-12-16.** 45 new options (the 26 plus the 19 below) and 6 retags are locked. Childhood = 78 options, 6 main per path. Built in `lore/year-options/batch-03-childhood.yaml` (D50, merged in PR 5).

## Why these 26

Childhood today has 33 options, but they're lopsided:

- **Ages 3 to 5 get only 8 options.** With 6 on a card, a toddler sees nearly the same card every year.
- **Attributes:** Vitality is trained by 1 option, Strength and Intellect by 4 each. Perception gets 8.
- **Paths:** Arcane (2) and Mercenary (1) barely exist in childhood. Faith already has 6.
- **Social standing:** every child gets the same card. A noble's child and a gutter child grow up identically.

So this batch fills the toddler years, balances attributes and paths, and adds the first options that depend on **social rank** (both ends) and that **favor backgrounds**. No Faith options (it has plenty). No options that need a parent, since the family system isn't built yet (that's on the roadmap).

All 26 use fields the engine already has, so building them is content only. Risks are kept small: these are children.

## The options

Scene: template and impact. Trivial and light play as instant or quiet scenes (a line or two, no reply needed), so childhood years stay fast.

### Toddlers (from age 3)

| # | Option | Ages | Where | Paths | Trains | Risk | Scene |
|---|---|---|---|---|---|---|---|
| 1 | Splash in the stream | 3-7 | anywhere | Wilds, Wanderer | Vit, Agi | Slipped on a rock, 10%, 1-3 hp | quiet, trivial |
| 2 | Build a fort from sticks and blankets | 3-8 | anywhere | Craft, Warrior | Dex, Int | none | quiet, trivial |
| 3 | Play knights and monsters | 3-8 | anywhere | Warrior, Court | Str, Cha | Bonked, 10%, 1-2 hp | quiet, trivial |
| 4 | Collect pretty stones and beetles | 3-8 | anywhere | Scholar, Wilds | Per, Int | Stung, 10%, 1-2 hp | quiet, trivial |
| 5 | Ask "why?" about everything | 3-7 | anywhere | Scholar, Arcane | Int, Intu | none | quiet, trivial |
| 6 | Play hide-and-seek | 3-9 | anywhere | Shadow, Wilds | Agi, Per | none | quiet, trivial |
| 7 | Eat everything and grow like a weed | 3-6 | home | Hearth | Vit, Str | none | instant, trivial |
| 8 | Race the other children | 4-10 | anywhere | Warrior, Wanderer | Agi, End | Scraped knees, 10%, 1-3 hp | quiet, trivial |
| 9 | Dance at the festival | 4-10 | anywhere | Court, Hearth | Cha, Agi | none | quiet, trivial |

### Older children (from age 5 to 8)

| # | Option | Ages | Where | Paths | Trains | Extra | Risk | Scene |
|---|---|---|---|---|---|---|---|---|
| 10 | Feel the hum in the old standing stones | 5-12 | wilds | Arcane, Wilds | Intu, Will | | A strange chill, 10%, 1-3 hp | quiet, trivial |
| 11 | Carry water and firewood | 6-12 | anywhere | Warrior, Hearth | Str, End | | none | instant, light |
| 12 | Learn to swim | 6-12 | wilds | Wilds, Wanderer | Vit, End | | Nearly drowned, 10%, 2-6 hp | quiet, light |
| 13 | Tinker with broken things | 6-12 | anywhere | Craft, Arcane | Dex, Int | | Pinched fingers, 10%, 1-2 hp | quiet, trivial |
| 14 | Bandage the other children's scrapes | 6-11 | anywhere | Healer, Hearth | Dex, Intu | | none | quiet, trivial |
| 15 | Look after the little ones | 7-13 | anywhere | Hearth, Healer | Will, Cha | | none | quiet, light |
| 16 | Stand up to a bully | 7-13 | anywhere | Warrior, Court | Will, Str | name +1 | Beaten, 25%, 1-5 hp | contest, light |
| 17 | Lead the other children's games | 7-13 | anywhere | Court, Warrior | Cha, Int | | none | social, trivial |
| 18 | Play strategy games with the old men | 7-13 | tavern | Scholar, Court | Int, Intu | 0-2 gold | none | quiet, trivial |
| 19 | Practice with a sling | 7-13 | anywhere | Wilds, Mercenary | Dex, Per | | Hit yourself, 10%, 1-3 hp | quiet, trivial |
| 20 | Sneak into the house everyone fears | 8-13 | anywhere | Shadow, Arcane | Will, Per | | A real scare, 15%, 1-4 hp | shadow, light |
| 21 | Fetch and carry for the sellswords | 8-13 | tavern | Mercenary, Trade | Agi, Cha | 1-4 gold | Cuffed for being slow, 10%, 1-2 hp | work, light |

### By social standing (new)

| # | Option | Ages | Where | Paths | Trains | Needs | Favors | Risk | Scene |
|---|---|---|---|---|---|---|---|---|---|
| 22 | Beg on the temple steps | 4-12 | temple, market | Trade, Shadow | Cha, Intu, 0-3 gold | commoner or lower | Street Urchin, War Orphan | Chased off, 15%, 1-2 hp | social, trivial |
| 23 | Scavenge the rubbish heaps | 5-12 | anywhere | Shadow, Craft | Per, End, 0-4 gold | commoner or lower | Street Urchin, War Orphan | Cut on scrap, 15%, 1-4 hp | quiet, light |
| 24 | Ride lessons | 7-13 | anywhere | Warrior, Wanderer | Agi, End | citizen or higher | Knight's Squire | Thrown, 15%, 2-6 hp | quiet, light |
| 25 | Lessons with a private tutor | 6-13 | home | Scholar, Court | Int, Will | gentry or higher | Fallen Noble, Forgotten Dynasty | none | study, light |
| 26 | Dancing and manners lessons | 6-13 | home | Court | Cha, Agi | gentry or higher | Royal Bastard, Exiled Heir | none | social, light |

Every other option above stays open to every child. Where a background is named, the engine shows that option more often to that background, but never locks others out.

## What it changes

- **Toddlers:** a 4-year-old goes from 8 options to 17.
- **Childhood total:** 33 become 59.
- **Attributes trained:** Vitality 1 to 4, Strength 4 to 8, Intellect 4 to 11, Charisma 5 to 12. Perception stops leading.
- **Paths:** every one of the 13 paths has at least 3 childhood options. Arcane goes 2 to 6, Mercenary 1 to 3, Faith stays 6.
- **Social:** a gentry child gets tutors and dancing, a gutter child begs and scavenges, so the first ten years already feel different.

## My honest notes

- **#10, the standing stones**, is the only one that touches lore. It hints at essence without saying anything new about magic. Cut it if you'd rather children not brush against magic that early.
- **#20, the feared house**, is a good seed for a future lead (a real discovery inside), but I left it as a plain scene for now.
- **#24 to #26** are the first options locked by social rank in childhood. I think that's right: being born a noble *should* change your childhood. But it means a noble child loses nothing and gains options, while an outcast gets begging and scavenging. If you want it fairer, the outcast could get a third option (for example "Learn the alleys by heart", Shadow and Wanderer).
- I avoided anything with parents ("Learn your father's trade") until the family system exists, so we don't build options we'll have to rewrite.

---

## Update after Dave's review (2026-12-16): every path gets the same number

Dave approved the 26 and asked that every path have the same number of childhood options.

**How I count:** an option counts for its **main** path (the first one), since that's the path it grows most. "Childhood" means every option a child can get between 3 and 13, including the youth options that open at 10 or 12, and options locked by social rank.

**Where the 59 options stood:** Warrior 8, Shadow 7, Wilds 6, Hearth 6, Scholar 6, Craft 5, Trade 5, Faith 5, Court 3, Arcane 3, Wanderer 2, Healer 2, Mercenary 1.

**Target: 6 main options per path = 78 childhood options.** To get there, 6 retags of the 26 new options (no approved option changes) and 19 more options.

### Retags (main and second path swapped)

| # | Option | Was | Becomes |
|---|---|---|---|
| 8 | Race the other children | Warrior, Wanderer | Wanderer, Warrior |
| 24 | Ride lessons | Warrior, Wanderer | Wanderer, Warrior |
| 20 | Sneak into the house everyone fears | Shadow, Arcane | Arcane, Shadow |
| 19 | Practice with a sling | Wilds, Mercenary | Mercenary, Wilds |
| 18 | Play strategy games with the old men | Scholar, Court | Court, Scholar |
| 15 | Look after the little ones | Hearth, Healer | Healer, Hearth |

### 19 more options

| # | Option | Ages | Where | Paths | Trains | Needs / extra | Risk | Scene |
|---|---|---|---|---|---|---|---|---|
| 27 | Polish armor for a coin | 6-13 | tavern, barracks | Mercenary, Craft | Dex, End | 1-3 gold | none | instant, light |
| 28 | Beg an old veteran for war stories | 5-12 | tavern | Mercenary, Wanderer | Will, Per | | none | quiet, trivial |
| 29 | Fight for sweets in a ring of children | 7-13 | anywhere | Mercenary, Warrior | Str, Agi | 0-2 gold; favors Arena Raised | Bloody nose, 25%, 1-4 hp | contest, light |
| 30 | Guard the neighbors' orchard for apples | 7-13 | anywhere | Mercenary, Wilds | Per, End | favors Mercenary's Child | none | quiet, light |
| 31 | Nurse a hurt bird back to health | 4-10 | anywhere | Healer, Wilds | Intu, Dex | | none | quiet, trivial |
| 32 | Grind herbs for the healer | 8-13 | healer, temple | Healer, Craft | Int, Dex | 0-2 gold; favors Alchemist's Apprentice | none | work, light |
| 33 | Sit with a sick friend | 5-12 | anywhere | Healer, Hearth | Will, Intu | | Caught it too, 10%, 1-4 hp | quiet, trivial |
| 34 | Carry messages between feuding neighbors | 7-13 | anywhere | Court, Trade | Cha, Intu | 0-2 gold | none | social, light |
| 35 | Put on a play for the village | 5-12 | anywhere | Court, Hearth | Cha, Will | | none | social, trivial |
| 36 | Try to light a candle by staring at it | 5-12 | anywhere | Arcane, Scholar | Will, Intu | | none | quiet, trivial |
| 37 | Spy on the village wise woman | 7-13 | wilds | Arcane, Shadow | Per, Int | | Caught, 10%, 1-2 hp | quiet, light |
| 38 | Follow the river to see where it goes | 6-12 | wilds, road | Wanderer, Wilds | End, Per | | Lost overnight, 15%, 1-4 hp | journey, light |
| 39 | Stow away on a cart to the next town | 8-13 | road | Wanderer, Shadow | Agi, Intu | | Caught and sent home, 20%, 1-3 hp | journey, light |
| 40 | Keep a secret den in the woods | 6-13 | wilds | Wilds, Shadow | Per, End | | none | quiet, trivial |
| 41 | Read in the family library | 6-13 | home | Scholar, Court | Int, Per | **gentry or higher** | none | quiet, trivial |
| 42 | Whittle toys from wood | 5-12 | anywhere | Craft, Trade | Dex, Intu | 0-2 gold | Cut finger, 10%, 1-2 hp | quiet, trivial |
| 43 | Sell berries by the road | 5-12 | road, market | Trade, Wilds | Cha, Per | 0-3 gold; **commoner or lower** | none | quiet, trivial |
| 44 | Pray for something you want badly | 4-11 | anywhere | Faith, Hearth | Will, Intu | | none | quiet, trivial |
| 45 | Keep a pet | 4-12 | home | Hearth, Wilds | Intu, Vit | | Scratched, 10%, 1-2 hp | quiet, trivial |

### Result

Every path is the main path of exactly **6** childhood options (78 total). Locked by social rank in childhood: 3 for gentry and up, 1 for citizens and up, 3 for commoners and below.

**Honest notes:**
- Equal options is not the same as equal chances. The card still favors paths you've been growing, your attributes and your background, which is what we want. Equal counts just stop a path from losing because it had no content.
- Mercenary at 6 years old is the stretch here. I kept those options childlike (polishing armor, war stories, guarding an orchard) instead of real fighting for pay.
- When later batches arrive (youth, adult, village), I'll keep the same rule: equal main-path counts within each age stage.
