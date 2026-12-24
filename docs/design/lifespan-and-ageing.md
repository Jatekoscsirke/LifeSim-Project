# Lifespan and ageing (design note)

Status: agreed with Dave on 2026-12-16 (D65), built in death and epitaph step 2 (D67). Bloodline speeds and option strain wait for Dave. Weights are prototype values from a throwaway simulation and will be tuned again in the game's balance sim.

## Goal

Lifespans are dynamic, with no hard cap. How long a character lives depends on bloodline, traits, how they lived and how well they were cared for. Death from age should feel earned and visible, never a random hit out of nowhere. Child deaths are rare.

## Model

Every character (the player now, NPCs later through the same function) has two ages:

- **Calendar age**: years lived.
- **Body age**: how worn the body is. Death risk comes from body age.

Each year the engine:

1. Adds body age: `ageing rate` (1.0 for a normal human) adjusted by Vitality and comfort.
2. Adds or heals **strain** from hardship (see below).
3. Rolls for death with risk = small flat background risk + an ageing risk that doubles about every 6 years of (body age + strain). This is the Gompertz–Makeham curve that insurers use: near zero when young, closing in fast when old.

Risky actions (arena bouts, fights, disasters) keep their own death and wound rolls on top.

### Permanent vs. recoverable

- **Permanent** (adds body age for good): ageing itself, the arena's wear, lasting wounds (+2 body years each).
- **Strain** (mostly heals): poverty and hunger, hard labour, drink. While the hardship lasts, 80% goes into strain and 20% becomes permanent body age. When it stops, strain fades by 15% a year, so about 10 good years clear most of it.

This means a poor childhood followed by a comfortable life costs about 1 year, while a whole life of poverty and labour costs about 8.

## Modifiers (prototype weights)

| Modifier | Kind | Per year | Effect on a commoner's median |
|---|---|---|---|
| Normal human | ageing rate | 1.0 | baseline, median 71 |
| Elven blood | ageing rate | x0.6 | median about 143 |
| Vitality | ageing rate | ±2.5% per point from average | about −4 (low) to +6 (high) years |
| Wealth and comfort | ageing rate | −0.10 | about +5 years |
| Healers or temple care | ageing rate | −0.10 | about +5 years |
| Poverty and hunger | strain | +0.10 | mostly recoverable |
| Hard labour | strain | +0.08 | mostly recoverable |
| Drink | strain | +0.12 | mostly recoverable |
| Arena fighting | permanent + risk | +0.4, 1.2% fatal-bout risk, 8% wound chance | the biggest lever |
| Lasting wound | permanent | +2 body years at once | |

Later levers, not in this step: power rank, transcendence, rituals, and magic costs (blood magic is designed with the magic system). The effect language's existing `lifespan_years` modifier is the hook for bloodlines and traits.

## Targets and prototype results (4,000 simulated lives each)

| Type of life | Target | Most die between | Median |
|---|---|---|---|
| Careful commoner | 65–80 | 63–78 | 71 |
| Comfortable merchant | | 69–87 | 80 |
| Poor until 20, then royal | barely affected | 71–90 | 81 |
| Poor and labouring all life | | 56–68 | 63 |
| Arena brawler (16–40) | 40–60 | 36–59 | 51 |
| Elven-blood scholar | 120+ | 122–160 | 143 |

Deaths before 15: under 1% for every type.

## Visibility

Body age is shown in words, not numbers (for example "Body: worn beyond your years"), with yearly hints as decline sets in, so old-age death is telegraphed. The exact wording is Dave's call.

## Testing when built

The game's balance sim plays many lives per archetype and checks each median and range against the targets above, so later weight changes that push lifespans off target fail the tests.

## Open for later

- Showing body age on screen: placement and wording.
- NPC lifespans (Milestone 2.5) use the same function, with powerful characters reaching 150+.

## As built (D67)

> **Under review (audit, 2026-12-24).** Two lines in this document do not match the game today and wait for Dave's decision: the arena brawler target (36–59, median 51; the game's own lives give a median near 69), and "old-age death is telegraphed" (about 1 deathbed in 8 comes without a warning).

- Modifiers in play now: comfort for Gentry and above, poverty for Outcasts, hard labour (since D80 the only work that adds strain), arena wear in a year with an arena scene, lasting wounds, Vitality (capped at 10% faster or 6% slower, because attributes grow far past 10 over a life). Healers come later. Drink and other options: `ageing.optionStrain`, filled by Dave.
- No flat background risk before 16, so childhood deaths stay rare.
- Arena deaths come from the arena scenes' own injuries, not an extra yearly risk.
- Conditions also go by the yearly risk of dying: Worn from 1.5%, Failing from 3%, Dying from 20% (playtest fix).
- Frailty (Dave): injuries cost more the older the body is: x1 at body age 50, doubling every 10 body years, from x0.25 to x4. It scales lasting wounds and heavy hits (a quarter of max health at once adds 1 hardship).
- Real-play balance sim, 150 lives working twice a year from age 10: deaths at 61 / 68 / 73 (quarter, median, three quarters), all of old age. That is a lifelong labourer, a little under the careful commoner by design.
