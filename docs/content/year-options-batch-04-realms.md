# Year options, batch 4: realm childhoods (draft for Dave)

Status: **APPROVED by Dave on 2026-12-16 as written.** Not built yet; built in the realm step together with the `needs.realms` condition, after the childhood batch.

## The engine change (its own step)

Add one condition to year options: `needs.realms`, a list of realms. The option only appears while the character **lives in** one of those realms (current realm, not birth realm, so a child who moves gets the new realm's options). One condition, one test, no other changes. It also lets later batches add realm options for youth and adults.

## The rule I used

Every realm gets **3** childhood options, so no realm's children get more than another's. They lean toward each realm's specialty on purpose: that's what makes a Valdren childhood feel unlike a Veyrath one. They sit on top of the 78 equal options, so the 6-per-path balance of the shared pool is untouched.

| # | Realm | Option | Ages | Paths | Trains | Extra | Risk | Scene |
|---|---|---|---|---|---|---|---|---|
| R1 | Aurelith | Sneak into a university lecture | 7-13 | Scholar, Arcane | Int, Per | | Thrown out, 15%, fail | study, light |
| R2 | Aurelith | Watch the catalyst makers at work | 6-12 | Arcane, Craft | Per, Dex | | none | quiet, trivial |
| R3 | Aurelith | Compete in the young scholars' fair | 8-13 | Court, Scholar | Cha, Int | name +1 | Embarrassed in public, 20%, name -1 | social, light |
| R4 | Valdren | Squire for a day at the tournament | 7-13 | Warrior, Court | Str, Agi | | Trampled in the lists, 10%, 2-6 hp | contest, light |
| R5 | Valdren | Pump the bellows at a master's forge | 7-13 | Craft, Warrior | End, Str | | Burns, 10%, 1-3 hp | instant, light |
| R6 | Valdren | Help the cathedral feed the poor | 6-13 | Faith, Healer | Will, Cha | | none | service, light |
| R7 | Veyrath | Run the hanging bridges on a dare | 6-13 | Wanderer, Shadow | Agi, Will | | A slip, 15%, 2-6 hp | quiet, light |
| R8 | Veyrath | Carry notes at a masquerade | 8-13 | Court, Shadow | Intu, Cha | 0-3 gold | none | social, light |
| R9 | Veyrath | Haggle in the markets of the depths | 6-13 | Trade | Cha, Intu | 0-3 gold; **commoner or lower** | Cheated, 15%, lose 1-3 gold | social, trivial |
| R10 | Elaris | Help at the public healing house | 6-13 | Healer, Hearth | Intu, Dex | | Caught a fever, 10%, 1-4 hp | service, light |
| R11 | Elaris | Befriend a refugee family's child | 5-12 | Hearth, Wanderer | Cha, Intu | | none | social, trivial |
| R12 | Elaris | Poke at a broken construct | 7-13 | Craft, Arcane | Int, Dex | | Pinched by a gear, 10%, 1-3 hp | quiet, trivial |
| R13 | Vaelora | Watch the airships dock | 4-11 | Wanderer, Trade | Per, Intu | | none | quiet, trivial |
| R14 | Vaelora | Clean monster trophies in the guild hall | 7-13 | Mercenary, Wilds | Per, End | 1-3 gold | A tooth still sharp, 10%, 1-3 hp | work, light |
| R15 | Vaelora | Lie down and listen to the Leviathan's heartbeat | 4-12 | Faith, Arcane | Intu, Will | | none | quiet, trivial |

All are "anywhere" in their realm, since places and their spots come later.

### Honest notes

- **R15** is the only one that touches lore: it assumes a child can feel the Leviathan is alive under the city. I think it's the single most memorable childhood moment Vaelora can have, but it's your god, so your call.
- **R9** stacks a realm lock and a rank lock (poor children of Veyrath live in the depths). That fits the realm text exactly and shows how the two combine.
- Aurelith, Elaris and Vaelora have no realm-specific Warrior option, and Valdren has no Shadow one. That's deliberate, but if you'd rather each realm give a little to every playstyle, I'd need more than 3 each.

## Traits: why they come later, and one design point

Trait-gated options need characters to *have* traits, and the trait system isn't built yet (it's still open in Milestone 2). So the order I'd suggest:

1. Build the 45 childhood options (content only), after the current build is merged.
2. Realm step: the `needs.realms` condition plus these 15 options.
3. Trait records step: you approve the trait list, the engine stores traits on characters.
4. Trait-gated options, as content on top.

**Design point to decide at step 3:** the handover says the AI can generate unique traits from a free description ("a sickly noble child obsessed with forbidden blood magic"). An option locked to a trait *name* would never appear for those generated traits. I'd give every trait 1 or 2 **tags** from a short list you write (for example sickly, bold, cunning, devout, gifted), and lock options to tags. Then "Sickly" and an AI-made "Weak lungs" both open the same options, like a year spent bedridden with books.

**Decided by Dave on 2026-12-16:** use trait **tags**. Each trait carries 1 or 2 tags from a short list Dave writes, and trait-gated options lock to tags, not trait names. The tag list is part of the trait records step.
