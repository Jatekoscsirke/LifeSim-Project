# The Hollow Age: music instrument palette (proposal)

Dec 18, 2026 · @Dave

## How the palette works

Every track in the game draws on one shared core of 10 instruments, and each realm adds at most 2 signature instruments on top. That keeps the menu, the five realms, scenes, combat and death sounding like one game, while a player can still hear which realm they are in.

- **Core first.** Every track uses some of the core. A realm never replaces it.
- **Two signatures per realm, no more.** More than that turns realms into genre pastiche.
- **Small by default, big when earned.** Everyday life is 1 to 3 instruments. Full strings, choir and organ are saved for gods, bosses and turning points. The world’s tone is melancholic grandeur with something worth losing, so grandeur has to stay rare to land.
- **Period acoustic, magic as texture.** Ejdrad is late medieval to early Renaissance raised by magic, so the instruments are historical and acoustic. Magic is carried by unusual sounds (bowed glass, bowed metal), not by synths.
- **Empire of Ashes is the anchor.** It is already the menu music, so the core should agree with what is in it.

## Core palette (every track)

The core is a solo cello as the voice of the life being lived, over low strings, with harp, bells and bowed glass for wonder, time and magic. Choir, organ and horns are the reserve for big moments.

| Instrument | Role in the game | Why it fits Ejdrad |
| --- | --- | --- |
| Solo cello (or viola da gamba) | Main melodic voice: the player’s own life | Human, warm and sad at once; the gamba is period-correct and more fragile |
| Low strings (cellos, basses, violas) | Foundation under almost everything | Melancholy and weight without being loud |
| Harp | Arpeggios, wonder, childhood, the gods’ world | Old, courtly, and reads as magic and beauty |
| Solo female voice (wordless) | Memory, loss, quiet divine moments | Gives the ancient world a human face |
| Low male choir (wordless) | Reserve: gods, history, bosses | Historical depth; loses power if it is on every track |
| Pipe organ (low pedal drones) | Reserve: cathedrals, the gods, death | Monumental architecture made audible |
| Bells (church bells, tubular bells) | Time passing: the year turning, death | The game is built on years; one bell can mark each one |
| Bowed glass (glass harmonica, bowed crystal) | Magic, the hollowness of the age | Shimmering, slightly wrong, fits the word Hollow |
| Frame drums and timpani | Pulse for danger, travel, combat | Ancient and physical, not modern trailer drums |
| French horns (soft, low) | Reserve: grandeur, oaths, realms at their height | Noble and distant; played soft they sound like a memory |

If 10 feels too many, horns and choir could be merged into one “reserve” slot if Dave wants a tighter core.

## The game’s voice: a folk band

Dave chose (2026-12-18) a folk band as the one distinct sound of the whole soundtrack, the way Celtic folk instruments sit on top of the orchestra in How to Train Your Dragon. It plays over the core in every realm and carries the main theme.

| Instrument | Use |
| --- | --- |
| Folk violin (ornaments, slides, drone strings) | Lead: the main theme and melodies |
| Hurdy-gurdy | Buzzing drone, joins the melody on repeats |
| Concertina | Short, breathy answers to the violin |
| Grand piano, played percussively | Short, driving repeated notes underneath; no lush chords, which sound like generic film music |
| Frame drums and a deep tom | Nonstop forward rhythm |
| Bells: one deep church bell, bright handbells | Church bell opens and closes a piece; handbells double only the top notes of the melody’s leaps |

The hurdy-gurdy was Vaelora’s signature; Vaelora needs a new one, which Dave picks. Prompt habits that keep it from sounding generic: no genre words (fantasy, cinematic, epic, orchestral), close-miked and dry, and “not cinematic, no orchestra, no choir, no synths, not Christmas”.

## Main theme (leitmotif)

One short theme comes back across the soundtrack in different moods: slow and bare for loss, full band for triumph, a few notes on a bell for a year passing. Working spec: D Dorian, 140 BPM, 6/8 with a dancing lilt, about 30 seconds per take (ElevenLabs’ minimum).

- **Shape:** (Dave, 2026-12-18) starts high, keeps climbing to a peak, a short drop, then a controlled acceleration like flying: the notes get shorter (long, then eighths, then running sixteenths) while the tempo stays fixed, and the melody rises in steps before resolving on D.
- **What makes it jumpy but flowing:** quick pickup notes into each phrase, leaps of a sixth or an octave, fast running notes back down, syncopated accents, and nonstop rhythm underneath.
- **Keeping it the same across tracks:** condition new tracks on a stored slice of the best take ([inpainting guide](https://elevenlabs.io/docs/eleven-api/guides/how-to/music/inpainting)), or hum the hook and upload it as the reference. The theme itself is Dave’s to pick.

## Realm signatures

Each realm adds two instruments that come straight from its lore, so the music tells the player where they are before any text does.

| Realm | Signature instruments | What it should feel like |
| --- | --- | --- |
| Aurelith | Harpsichord, natural trumpet | Ivory and gold, scholars and counterpoint; the trumpet is prestige and ambition |
| Valdren | Male plainchant, anvil and tabor drum | Gothic cathedrals and knightly vows; the anvil is the smiths, the tabor the tournaments |
| Veyrath | Pizzicato strings and solo violin, bass clarinet | The Queen of Strings made literal: plucked, sly court dances and masquerades over intrigue, in long cavern reverb |
| Elaris | Open mixed choir, wooden flutes from several traditions | The Choir of One: many voices in one harmony, and a different flute for each people who found refuge there |
| Vaelora | Open (the hurdy-gurdy moved to the game’s voice), low bowed “whale call” (bass or trombone glissando) | Taverns, guilds and the road; the Leviathan’s call under the city |

The Unfinished God gets no instrument on screen. One idea for later, only once its secret is unlocked: the core played reversed or detuned, as the sound of what humanity rejected. That is lore, so it is Dave’s call and stays out of the game until then.

## Moods and moments

The size of the ensemble follows how rare the moment is: a quiet year is one or two instruments, a god or a boss is everything.

| Moment | Size | Instruments |
| --- | --- | --- |
| Main menu | Full | Empire of Ashes (already in the game) |
| An ordinary year, the year card | 1 to 3 | Solo cello or harp, plus one realm signature, quiet |
| Childhood | 1 to 2 | Harp, solo female voice, high and simple |
| A year passing (Age Up) | Sting | One bell |
| Tension, crime, danger | 2 to 4 | Low string tremolo, frame drum, bowed glass |
| Combat (Milestone 4) | 4 to 6 | Frame drums, timpani, low strings, horns, the realm signature on top |
| Boss | Full | Combat plus low choir and organ |
| The gods, divine moments | 3 to 5 | Low choir, organ pedal, bells, bowed glass |
| Death and epitaph | 1, then silence | Solo cello alone, one low bell, then nothing |

Silence is part of the palette too. Not every scene needs music, and a scene that goes quiet after a death will hit harder than any cue.

## What to avoid

The biggest risk is the generic “epic fantasy trailer” sound, because it would make The Hollow Age sound like every other dark fantasy game.

- **Trailer drums and braams.** Walls of taiko and huge brass hits get tiring in a game played for hours, year after year.
- **Choir on everything.** It is the fastest way to make grandeur cheap.
- **Synth leads and modern pulses.** They break the period. Subtle processed drones under acoustic instruments are fine.
- **Lute-and-flute tavern music everywhere.** Keep the tavern sound for Vaelora, where it means something.
- **Mixing tracks from different sources without the palette.** If tracks come from AI music tools, they drift in style fast. Writing every track’s prompt from these tables is what keeps them consistent.

## Decisions for Dave

Nothing here is final until Dave decides. In-game music has no row in PROGRESS yet, and the roadmap is frozen until Milestone 2 is done, so the proposal is a 💡 row in Milestone 9 (Presentation), with no build work until then.

- [ ] Which instruments are in Empire of Ashes? The core should match it.
- [ ] Keep, cut or swap instruments in the core (10, or 9 with horns and choir merged).
- [ ] Approve or change each realm’s two signatures.
- [ ] Approve the moods and moments table. Pick the main theme and which moments it returns in.
- [ ] How the music will be made: Dave composing, AI music tools, a composer, or licensed tracks.
- [ ] Add the 💡 “In-game music” row to Milestone 9 in PROGRESS.
