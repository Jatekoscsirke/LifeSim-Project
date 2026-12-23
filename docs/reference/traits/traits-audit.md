# Traits audit

Dec 17, 2026 · @Dave

Two reviewers checked the traits doc and the seed route table: one for balance and exploits, one for engine fit, lore and consistency. The design holds up, but 11 problems should be fixed before anything is built. The biggest are ways around “one Sovereign per life”, three death-cheat or near-immortality loopholes, Unfinished God leaks, and seeds that rely on systems that don’t exist yet.

## Critical

1. **“One Sovereign per life” can be dodged.** Apollyon’s shadows keep their abilities (kill a Sovereign NPC, gain a second Sovereign); Legion, Lilith, Prometheus, Adam, fusion and Lazarus leak the same way. **Fix:** one hard rule: a Sovereign trait can never be copied, inherited, fused or carried into a new life. Dave still has to confirm the one-per-life rule itself.
2. **Either seed or both?** The route table doesn’t say whether a Sovereign needs both its seeds or just one. With “both”, most seed pairs reach nothing. **Fix:** either seed opens the route (about 16 reachable Sovereigns per character).
3. **Lazarus makes death meaningless.** A reborn baby with full mastery is a master swordsman at 2, dying on purpose rerolls body and family, and “lost memories” cost nothing because the player remembers. It also contradicts “death is final” (D65) and needs the unbuilt successor system. **Fix:** park it until the successor system exists; deliberate deaths don’t count; skills return gradually; each rebirth permanently costs mastery or uses up a limited number.
4. **Hachikō is near-immortality.** Open-ended promises (“protect my family forever”) never end, and small promises can be chained. **Fix:** a promise is an engine record with a named person and a concrete end; one per decade.
5. **Arachne can instakill.** Mime cutting your own throat while the foe holds a dagger. **Fix:** the mirrored move keeps its original target, and the link breaks after one use.
6. **Hammurabi farms years of life.** It doesn’t say who receives forfeited collateral, and NPCs can be tricked. **Fix:** collateral is destroyed, not transferred; stakes are capped; deals made under threat don’t bind; terms come from a fixed list.
7. **Castor and Pollux is ambiguous.** Split damage makes a high-health tank beat any boss; mirrored damage is suicide; self-harm bypasses defences. **Fix:** say “split” and exclude self-inflicted damage.
8. **AI deciding game state.** Joan (“your deepest conviction becomes a law”), Hammurabi, Shylock, Faust, Tiresias and Odysseus let the AI judge free text in ways that change numbers. **Fix:** each runs on engine records: Joan picks from a fixed list Dave writes; Shylock’s debts come from named events (saving a life); Faust uses an engine projection; Tiresias reads an intention field on NPC records; Odysseus shows odds per approach and never previews the real dice.
9. **Unfinished God leaks.** Its existence is itself the secret, yet the branch menu shows its “whisper”, the seed directions list its themes (famine, obsession), the doc calls it “the Joker”, and the death screen reveals hidden traits (D65). **Fix:** before unlock, show only an unnamed branch with no god slot; keep its themes out of player text and the narrator’s fact sheet; the death screen uses safe names.
10. **The point budget can’t hold Sovereigns.** The trait budget is −4 to +6, so no world-shaking trait passes the check. **Fix:** a separate budget per tier (seed, awakened, ascended, Sovereign) in the rules file.
11. **Argus and Solomon could dig up the core secrets.** **Fix:** both may only advance clue-chain steps (Milestone 5b); Argus only senses engine secrets marked as sensable (an NPC’s crime), never locked lore.

## Important

- **Seeds lean on missing systems.** Stress, morale, motivation, rest quality and mental strain don’t exist and aren’t planned; ambitions and relationships aren’t built. **Fix:** for step 1, map each seed only to what exists (roll modifiers, training, work pay, healing, rest); mark the rest “added with system X”; add a stress system to the roadmap.
- **Players will game seed bonuses** by wording every reply to fit their upside. **Fix:** the engine tags situations and lists downside tags for the AI (like D44’s trait list); some scene types trigger downsides automatically; one seed bonus per scene; evolution only counts in scenes with real risk.
- **Seed downsides that take control away.** Curious (“harder to resist”) and Stubborn (“harder to drop an approach”) clash with D45. **Fix:** make them odds penalties or time costs, never forced choices.
- **Seed exploits.** Stubborn rewards failing cheaply on purpose; Competitive gives a permanent bonus from sparring with a parent; Watchful covers too much; Hungry and Competitive do almost nothing for a baby.
- **Route table is lopsided.** Attached reaches 9 Sovereigns, Curious and Imaginative 6. Sensitive and Attached share 4 legends. Several seeds can’t reach whole gods (the Cathedral is out of reach for Curious, Imaginative, Hungry, Watchful and Restless). **Fix:** aim for about 7 Sovereigns and at least 4 gods per seed.
- **Holding a seed dodges its bigger downside forever.** **Fix:** after a deadline it awakens to the best open branch.
- **Faith choices are unbalanced.** “Hold both” is strongest and a single player never gets caught; godless legends skip the faith trade-off. **Fix:** hold-both has a constant cost; becoming godless requires renouncing at a story moment.
- **Farmable legends.** Musashi (sparring partner makes you immune to everything), Heracles, Icarus and Daedalus (fake hardship), Gilgamesh (briefly own every item), Sinbad (shuttle between places), Shylock (hundreds of small kindnesses), Narcissus (chained captive vessels), Legion (befriend masters, let them die). **Fix:** only real danger counts; one gain per year; minimum ownership time; caps on debts and souls; deaths you caused don’t count; Musashi caps at strong resistance and fades.
- **Avoidable costs.** Asclepius (free if unhurt), Midas (if food counts as an outside source; also its interaction with yearly strain healing), Phaethon (fight ends first), Fortuna (paid with trivial rolls), Faust (long lifespans). **Fix:** tighten each, as listed by the reviewer.
- **NPC Sovereigns can break the world.** Lilith NPCs could overrun the simulation; Lazarus NPCs pile up. **Fix:** one holder per Sovereign per world, a world cap on NPC Sovereigns, and Lilith passes on seed-level traits only.
- **Loops between traits.** Two Atlas holders bounce a wound forever; Atlas with Narcissus too. **Fix:** a wound can only be moved once.
- **Triggers are undefined.** “Big story moment”, “after a big moment”, “far stronger”, “under your protection”, “deep bond”, “formidable”, “compatible”, “variation”, “unfamiliar”. **Fix:** use the engine’s importance score plus named events, and define each term.
- **Themes can’t be counted yet.** Options and scenes are tagged by path, not theme. **Fix:** a path-and-template-to-theme mapping (content for Dave).
- **Hidden conditions with no system.** Creating a school of magic clashes with Dave owning the schools; “being resurrected” clashes with final death; living another’s memories and meeting a god have no system. **Fix:** reword or list the missing systems.
- **Determinism and saves.** Lilith changes seeded NPC generation; Lazarus erases memories; trait drops and Fortuna debt. **Fix:** all stored state with its own random streams; erased memories are hidden from the AI, never deleted; AI branch proposals are stored by action, so a held seed can’t regenerate different branches.
- **Lore.** “What humanity rejected” is new canon for the Unfinished God, whose origin is still open in the lore. **Fix:** write it as a lore entry for Dave to approve, with the planned “resonance” entry.

## Minor

- **Duplicates and clashes:** Hephaestus twice (rename the Unfinished God’s); “Unbound” is Fenrir’s subtitle, the godless branch name and an existing bloodline (the Adam perk overlaps it too); “Sovereign Soul” is a bloodline name; Shylock’s name is an antisemitic caricature.
- **Overlap clusters:** combining abilities (Orpheus, Leonardo, Adam); borrowing from the future (Phaethon, Fortuna, Faust); adapting (Heracles, Musashi, Orion, Icarus); moving wounds (Atlas, Narcissus, Castor and Pollux); foresight (Odysseus, Tiresias); gaining from the dead (Legion, Apollyon, Orion).
- **Weak legends:** Atlas and Argus are mostly downside. Atlas could reduce the wounds it takes.
- **“Traits stay passive” is out of date.** Gilgamesh, Phaethon, Apollyon, Arachne, Orpheus, Faust and Leonardo act. **Fix:** restate as “no menu-activated powers” or “passive unlocks of an action”.
- **Hephaestus (instincts) could give two actions a turn.** Instincts should use the body’s action.
- **Doc housekeeping:** the old Sovereign table (Pygmalion etc.) is outdated; “about 15 to 25 Sovereigns” should be 36; the Unfinished God has 6 themes, not 5; the godless themes aren’t in the themes table; answered open questions and “waiting on Dave” lines are stale; the worksheet’s “seeds that lead in” column should take the route table.
- **Simultaneous Sovereign:** if both seeds qualify in the same year, which one goes first?

## What checks out

The route table is correct: 72 routes, every Sovereign has 2 seeds, every seed reaches exactly one godless and at least one Unfinished God legend. The overall structure (seeds, generated middle tiers, hand-written legends, life decides) has no fundamental flaw.
