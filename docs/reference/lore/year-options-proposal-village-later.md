# Year options: village and road life (draft for a LATER batch)

Status: **superseded** by year-options-proposal-batch-05-adult.md (Part A there is this list, reworked).

## Where the 60 options fall short today

I counted which options a character with no special standing can actually get, by age and place (card size is 6):

| Age | Options open anywhere | Open in a village | Notes |
|---|---|---|---|
| 4 | 8 | 8 | A toddler sees almost the same card every year |
| 8 | 25 | 24 | Fine |
| 12 | 23 | 18 | Fine |
| 15 | 17 | **10** | 6 of 10 shown every year, so repeats are constant |
| 18 to 80 | 19 | **10** | The same 10 for an entire adult life, 3 of them Faith |

So the real problem is not the total. It is the **village adult**, the most common life, who gets 10 options forever, and Faith leads because the village has a temple and little else. The playtest note about Faith winning 58% of lives comes from exactly this.

Two more gaps: nothing changes after about age 22 (a 50-year-old sees the same card as a 20-year-old), and nothing depends on your **realm**, so a life in Valdren and a life in Veyrath look the same.

## The plan: six batches, about 95 new options

| Batch | What | Count | Needs engine work? |
|---|---|---|---|
| **3 (below)** | Village and road life, ages 10+, no Faith | 20 | No, content only |
| 4 | Little ones (3 to 5) and orphan or street lives | 12 | No |
| 5 | Realm flavor: 4 options per realm | 20 | **Yes, small**: a "realm" condition on options |
| 6 | Town and capital, the thin paths (Healer, Court, Craft, Wanderer, Mercenary) | 20 | No |
| 7 | Mastery options that open past path rank 5 or 7 (you already approved rank-gating) | 15 | No (the field exists) |
| 8 | Later life, 40+: teaching, passing on a trade, old wounds | 10 | No |

That lands at about 155.

### Honest notes on gating

- **Backgrounds**: the engine can already *favor* an option for a background (it adds to its score) but not *lock* it to one. I used "favors" below. That's the better default anyway: a Hunter's Child sees the hunt options more often, but a village child can still stumble into hunting. Hard locks should be rare and saved for the very rare backgrounds.
- **Realm**: not possible yet. It's a small engine addition (one condition, one test), so it goes in its own step before batch 5, per the one-step-at-a-time rule.
- **Traits**: I'd hold off. The trait system doesn't exist yet (characters don't have trait records), so any trait-gated option would be a promise the engine can't keep. Put it on the roadmap for after traits are built.

## Batch 3: village and road life (20 options)

Goal: give the village adult twice the choice, with no new Faith options, using only spots villages already have (home, tavern, wilds, road, anywhere). No new spots or engine changes needed.

Size follows impact (light = quiet scene, normal = normal scene, serious = big scene). Gold and risk numbers are first guesses, in line with batch 1.

| # | Option | Ages | Where | Paths (main first) | Gains | Risk | Scene | Favors backgrounds |
|---|---|---|---|---|---|---|---|---|
| 1 | Mend roofs and fences | 12+ | home, anywhere | Craft, Hearth | Dex, End, 2-8 gold | Fall from a roof, 10%, 2-6 hp | work, light | Village Child |
| 2 | Carve tools to sell | 12+ | home | Craft, Trade | Dex, Int, 3-12 gold | none | work, normal | Smith's Apprentice |
| 3 | Fell timber with the woodcutters | 14+ | wilds | Craft, Warrior | Str, End, 5-15 gold | A falling tree, 15%, 3-12 hp | work, normal | |
| 4 | Bring in the harvest | 10+ | anywhere | Hearth, Craft | End, Vit, 3-10 gold | A bad harvest, 20%, fail | work, light | Village Child |
| 5 | Care for an ailing elder | 12+ | home | Hearth, Healer | Will, Intu, name +1 | none | quiet, light | Temple Orphan |
| 6 | Take goods to the town market | 14+ | road | Trade, Wanderer | Cha, Int, 5-25 gold | Robbed on the road, 15%, lose 5-15 gold | journey, normal | Merchant's Child, Guild Raised |
| 7 | Haggle with a passing peddler | 12+ | road, tavern | Trade | Cha, Intu, 0-10 gold | Cheated, 20%, lose 2-8 gold | social, light | Merchant's Child |
| 8 | Keep the tavern's books | 14+ | tavern | Trade, Scholar | Int, Per, 4-10 gold | none | work, light | Tavern Child |
| 9 | Train with the village militia | 14+ | anywhere | Warrior | Str, End, name +1 | Drill injury, 15%, 2-8 hp | service, normal | Knight's Squire, War Orphan |
| 10 | Wrestle at the harvest fair | 12+ | anywhere | Warrior, Court | Str, Agi, 0-10 gold, renown +1 | Thrown hard, 20%, 1-5 hp | contest, light | Arena Raised |
| 11 | Guard a merchant caravan | 16+ | road | Mercenary, Wanderer | Str, Per, 15-40 gold, renown +1 | Ambush, 25%, 5-20 hp | journey, normal | Mercenary's Child |
| 12 | Hunt the beast that takes the flocks | 16+ | wilds | Mercenary, Wilds | Agi, Str, 10-30 gold, renown +2, name +2 | Mauled, 30%, 6-25 hp | hunt, **serious** | Monster's Survivor, Hunter's Child |
| 13 | Run a trapline | 10+ | wilds | Wilds, Trade | Dex, Per, 3-12 gold | Caught in your own snare, 10%, 1-4 hp | hunt, light | Hunter's Child |
| 14 | Tame a wild animal | 10+ | wilds | Wilds, Hearth | Intu, Agi | Bitten, 20%, 2-6 hp | quiet, light | Beastkeeper, Raised by a Monster |
| 15 | Guide travelers through the hills | 14+ | road, wilds | Wanderer, Wilds | End, Per, 5-15 gold | Lost in a storm, 15%, 3-10 hp | journey, normal | Wandering Nomad, Sole Survivor |
| 16 | Explore the old ruin past the ridge | 14+ | wilds | Wanderer, Scholar | Per, Int | A collapse, 20%, 3-12 hp | journey, normal | Forbidden Scholar |
| 17 | Set bones and stitch wounds | 14+ | anywhere | Healer | Int, Dex, name +2 | Someone dies under your hands, 15%, name -3 | service, normal | Alchemist's Apprentice |
| 18 | Smuggle goods past the toll road | 16+ | road | Shadow, Trade | Dex, Per, 10-40 gold, name -2 | Caught by tollmen, 20%, lose 5-20 gold and 2-6 hp | shadow, normal | Underworld Heir, Street Urchin |
| 19 | Tell tales by the tavern fire | 14+ | tavern | Court, Scholar | Cha, Int, 1-5 gold | none | social, light | Tavern Child |
| 20 | Teach the village children their letters | 18+ | anywhere | Scholar, Hearth | Int, Cha, 2-6 gold, name +2 | none | study, light | Academy Student |

Needs: only #20 has one (Scholar rank 2, so you have to know your letters first). The rest are open to everyone.

Main paths in this batch: Craft 3, Trade 3, Warrior 2, Mercenary 2, Wilds 2, Wanderer 2, Hearth 2, Healer 1, Shadow 1, Court 1, Scholar 1, Faith 0.

Effect on the village adult (18+): 10 options become 28, and Faith goes from 3 of 10 to 3 of 28.

### Things I'd like your eye on

- **#12, the beast hunt**, is the only big scene. I think one dangerous, renown-making village option is right: it's the classic "the farm kid who killed the wolf" start, and it ties into Vaelora's monster-hunting later. Cut it if it feels too heroic for a village.
- **#16, the old ruin**, is a natural fit for the Age of Wonders discoveries and leads you already approved (sunken tower, ruined shrine). It doesn't add new lore, it just gives villages a way into it.
- **#18, smuggling**, keeps Shadow alive outside towns. Without it, village Shadow lives are almost impossible.
- I deliberately left out farming as its own path. Harvest and timber sit under Hearth and Craft so they feed paths you already have.
