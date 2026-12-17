# Death and epitaph (design note)

Status: agreed with Dave on 2026-12-16 (D65). Step 1, event log importance, is built (D66); step 2, death and ageing, is built (D67); step 3 is not. Lifespan and ageing are in `lifespan-and-ageing.md`.

## Decisions so far

- Death is final. Every action already saves at once; there is no reload after death.
- Child deaths stay rare (under 1% before 15).
- The epitaph judges the life a little, not much, and only from engine facts.
- Epithets earned from deeds: yes. Dave writes the deed-to-title table later.
- Hidden bloodline and traits are revealed at death.
- The event log is part of this work.
- Every death leaves a permanent world record, so later systems (heirs, graves, rumours, a new character in the same world) can react to it. Those reactions are roadmap items, not this work.

## How death arrives

- **Old age.** Warnings on the year card as body age climbs (for example "Your body is failing", then "You sense this winter may be your last"), giving a year or two to settle things. Then a short deathbed scene with one or two choices: who you call to your side, last words, what you leave behind. Those choices feed the epitaph.
- **Sudden death** (arena, disasters, risky actions). No choices. One short narrated final moment, then the epitaph.

All causes go through one engine function that ends the life, records the cause and writes the death record.

## The death screen

- **Headstone line:** name, birth and death years, epithet, how they died.
- **Chronicle paragraph:** third person, obituary order: who they were and how they died, then the 3 to 5 most important events from the event log, then survivors (slot ready for when NPCs exist). Judges a little.
- **What they never knew:** hidden bloodline and traits revealed.
- **Facts panel:** age, body age, cause, paths, standing, gold, wounds, a short timeline of key events.
- **Buttons:** Back to title, New life. "New character in the same world" plugs in here later.

## Engine and AI split

The engine picks the cause, epithet, events, reveals and facts (the fact sheet). The AI writes only the chronicle paragraph and the deathbed and final-moment prose, from that sheet. The epitaph is written once and stored. The mock and the no-AI fallback use a template version.

## Event log

Every action's log line gets an importance score (1 to 10) when it is written, from engine rules in `lore/rules.yaml` (`importance`), with the reasons stored on the line, so the epitaph can pick what mattered. Built in step 1 (D66); the debug panel shows the scored log.

## Proposed build steps (one at a time, each with its own plan, PR and playtest)

1. **Event log with importance scores.** Visible in the debug menu.
2. **Death.** Lifespan, body age and strain, warnings, the life really ends, the death record.
3. **Death screen and epitaph.** Fact sheet, epithet, reveals, AI paragraph with fallback, deathbed scene.

## Content Dave writes before the matching step

- Body-age warning lines (step 2).
- Epithet table (step 3).
- Epitaph template wording for the no-AI fallback, and the epitaph tone line for the AI (step 3).
- Deathbed scene choices (step 3).

## Roadmap, not this work

Illness as a cause, reactions to deaths, NPC deaths (Milestone 2.5), a new character in the same world, legacy, blood magic's cost to lifespan (magic system).
