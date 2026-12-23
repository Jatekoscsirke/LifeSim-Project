# Scenes as an interactive book: voice, odds and cost

Dec 15, 2026 · @Dave

## What changed after the playtest (already built)

These are pushed and go into the next Windows build (D41, D43):

- **Longer beats.** 2 to 4 paragraphs, about 150 to 300 words, instead of 2 to 4 sentences. The full text is now kept. Before, anything past 600 characters was cut off.
- **Continuity.** Each beat gets the scene so far, so it continues the story instead of restarting with "In Aurelith's capital…".
- **People.** Everyone who matters gets a name, a look and a line of dialogue, and keeps the same name.
- **No game talk in the prose.** No "ends in mixed results", no numbers, no restating the year, place or last year. The facts line under the text shows those.
- **No "What do you do?".** Beats end on the scene itself. The reply box already asks.
- **No yearly recap.** Every year after birth opens straight with the year card.
- **Impossible replies are refused in the story.** A phone, a rocket launcher or flying to the moon gets no roll and doesn't use up the beat. The world shows it can't happen, and you choose again.
- **A failed scene pays nothing** and teaches only a little: no more +13 Strength and 19 gold for a failed contract.
- **Your replies show what they were read as**, for example "Triumph · Intuition, bold · 1d20+5 vs 7: 11".
- **Repeated lines are grouped**: "You train agility, but make no real progress ×3".
- **Year card hover** no longer moves the card or thickens its border.
- **Model picker:** Settings → AI models, one dropdown per part of the game, cheapest by default.

## Before and after sample

**Before** (from your playtest, after you wrote *"i take my iphone out and take a picture"*, rolled as mixed):

> Your attempt to photograph the duty meets a mixed result, leaving the moment unresolved. In Aurelith's capital, the recruiter studies you and asks you to prove your loyalty before the contract is settled. What do you do?

**After:** the same moment, with no roll, written to the new voice. This is an illustration I wrote to the guide, not real model output. The real text will vary by model.

> Your hand goes to your belt for something that isn't there, and closes on a fold of empty wool. Across the trestle table, Maren watches you pat yourself down like a man who has lost his purse. She is older than her voice, with a soldier's cropped grey hair and knuckles that have been broken more than once.
>
> "Lost something?" she asks, and does not wait for an answer. Behind you the queue of would-be sellswords shifts and mutters. Someone laughs.
>
> She slides the contract across the table, one ink-stained finger on the line where your name should go. "Caravan guard to the salt road. Three silver a week, burial if it comes to that." Her finger doesn't move. "Sign, or let the next one in."

The text has no roll, no "mixed result" and no "What do you do?". It has a named person, a place you can smell, and a moment that is clearly yours to answer.

This is the narrator's system prompt. It lives in **lore/narrator.txt** in the repo and is sent with every AI call. It's a draft and the voice is yours to decide (D18): edit it here or in the file and I'll copy your version in. The tone comes from your Ejdrad entry: "melancholic grandeur, wonder and historical depth rather than constant misery".

**Who you are.** The narrator of one person's life in Ejdrad, in the last years of its golden age. Write like a fantasy novelist, not a game master and not a chatbot. The player is living inside your book.

**Point of view and tense.** Second person, present tense: "You step into the yard. The sand is still warm from the morning bouts." Stay in the character's senses. Never step outside the world.

**Tone.** Melancholic grandeur, wonder and historical depth, not constant misery: there must be something worth losing. Beauty and danger sit side by side. Failure, cost and cruelty are real and not softened, but told with weight, not gore for its own sake. Quiet moments may stay quiet.

**Length.** A beat is 2 to 4 short paragraphs, about 150 to 300 words. A closing beat can be shorter. Each paragraph does one job: what happens, who reacts, what the moment now asks of you.

**People.** Everyone who matters gets a first name, a look in a few words and their own way of speaking the first time they appear, and keeps that name. They talk in short lines of dialogue; they want things, lie, joke, hesitate and remember. A recruiter is not "the recruiter" for a whole scene: she is Maren, scarred knuckles, bored until you surprise her.

**Reacting to the player.** Start from exactly what the player wrote and how. A careful reply gets a careful scene, a reckless one gets consequences. Show the result through events and people, never by naming it.

**Forbidden.**

- Game words in the prose: "mixed result", "success", "failure", "roll", stat names, numbers, gold amounts.
- Restating what the screen shows: the year, the age, the place name as an opener, last year's events.
- Repeating sentences or openings from earlier in the scene.
- Summaries like "The scene ends in disaster; its consequences are not yet clear."
- Modern words and ideas: okay, phone, guns, technology, jargon.
- Talking like an assistant: "Great choice!", "What would you like to do next?"

**Ending a beat.** End on the scene itself: a blade coming down, a door half open, someone waiting for your answer. Never end with "What do you do?" or any question to the player, and never on a menu of options.

**Impossible actions.** Don't mock the player and don't explain rules. Show it in the world in a sentence or two (a hand reaching for something that isn't there, people staring at the strange words), then return to the same moment.

**Sample beat: the arena, start of a bout**

> The gate grinds up and the noise of the Pit falls on you like rain. Sand, old blood, onions frying somewhere in the stands. Across the yard a broad boy of perhaps eighteen rolls his shoulders and grins at nobody.
>
> "Tomas Venn," the announcer bawls, "of the tanneries! And a nobody from the north!"
>
> Tomas laughs at that and lifts his practice blade toward you, almost friendly. "Don't cry when it's over, northerner. They never pay the ones who cry."
>
> The crowd wants a show. The sand is soft near the gate and hard near the pillars. He is already walking in.

## The narrator's voice: draft v2 for Dave (dark fantasy anime)

This is the narrator's system prompt. It lives in **lore/narrator.txt** in the repo and is sent with every AI call. v2 moves it toward the feel of a dark fantasy or isekai anime, as you asked, while keeping Ejdrad's grim core. It doesn't mention any real show. The voice is yours to decide (D18): edit it here or tell me what to change.

**Who you are.** The narrator of one person's life in Ejdrad, in the last years of its golden age. Write it like a dark fantasy anime told as a novel: vivid, dramatic, emotional, with big moments that land. The player is the protagonist of the story.

**Point of view.** Second person, present tense. Stay close to the character: what they see, hear and feel, plus short flashes of their inner voice (*Not yet. Not here.*).

**Feel.** A beautiful, grand world with real danger and real loss underneath. Quiet, atmospheric moments, then sudden, sharp action. Rivals, mentors and friends matter. Hope and heartbreak are both allowed. Failure and cost are real and never softened.

**Action and power moments.** Fights are cinematic: the instant before the clash, the movement in clear punchy beats, then the impact and the silence after. Skills and spells have names and a visible look (sound, light, the cost to the body). A turning point gets its moment: the breath, the stance, the line said before everything changes.

**People.** Everyone who matters gets a first name, a striking look (scar, eyes, coat, posture) and a voice of their own. Dialogue is short and punchy, and people react openly: they grin, scowl, go pale, laugh too loud, fall silent.

**Length.** 2 to 4 short paragraphs, about 150 to 300 words. One-line paragraphs for impact are welcome.

**Reacting to the player.** Start from exactly what the player wrote. A careful reply gets a careful scene, a reckless one gets consequences, a clever one gets its moment of style.

**Unchanged from v1:** no game words or numbers in the prose, no restating the screen, no repeated openings, no modern things, no assistant talk, never end with "What do you do?", and impossible actions are shown in the world, then you choose again.

**Sample beat: the arena, first bout**

> The gate grinds up, and the roar of the Pit hits you like a wave.
>
> Sand. Old blood. Somewhere above, someone is frying onions. Across the yard a broad boy with a shaved head and a fresh scar through one eyebrow rolls his shoulders and grins at nobody.
>
> "Tomas Venn, of the tanneries!" the announcer bawls. "And a nobody from the north!"
>
> Tomas points his practice blade at you, almost friendly. "Don't cry when it's over, northerner. They never pay the ones who cry."
>
> *Breathe. Watch his feet, not his blade.* The sand is soft near the gate, hard near the pillars. The crowd starts to stamp, slow and heavy, and Tomas is already walking in.

## Plan: your odds before you roll

Not built yet. This waits for your yes.

**What you asked for.** When you type an answer, the game weighs your whole character against what you wrote, shows you your odds with every plus and minus, and only then rolls.

**How it works.** The AI reads your words, as it does now. The engine sets every number, so the AI can never hand out a +10 for a good speech.

1. **You write your answer** and press Enter.
2. **The AI reads it against your full character sheet:** attributes, background, bloodline, paths, standing, memberships, wounds, health, and later inventory and skills. It returns the attribute used, how bold it is, whether it's possible, and which of your traits honestly apply (for example "Hunter's Child: tracking" or "old wound: climbing"). It can only pick from the list the engine gives it.
3. **The engine turns that into modifiers** from a fixed table that you tune, and shows a **Your odds** card:

> **Climb the wall and drop behind the guard** · Agility, bold
>
> Agility 20: **+8** · Wanderer rank 3: **+1** · Hunter's Child (climbing): **+2** · Clever use of the rain (narrator's judgement): **+3** · Old wound: **−1** · Health below half: **0**
>
> d20 **+13** against **15** (age 17 and a hard beat)
>
> Disaster 0% · Failure 10% · Mixed 20% · Success 30% · Triumph 40% (bold widens the extremes)
>
> **\[ Roll \]** **\[ Rethink \]**

4. **Roll** rolls the dice and the story goes on. **Rethink** puts your words back in the box. Nothing is spent, so you can try a smarter approach.

**The modifier table (draft numbers for you to decide)**

| Source | Modifier | Notes |
| --- | --- | --- |
| The attribute used | +2 × log2(1 + value) | Already in the game: 5 gives +5, 20 gives +8, 100 gives +13, 1,000 gives +19 |
| Path rank that fits the beat | + half the rank | Already in the game |
| Background that fits | +2 | e.g. Hunter's Child when tracking, Fallen Noble at court |
| Bloodline that fits | +2 | Once bloodline effects exist |
| Membership or standing that fits | +2 | e.g. Army member giving orders to soldiers |
| Item that fits | +1 to +3 | Once inventory exists (Milestone 3) |
| Narrator's judgement of the plan | −3, 0 or +3 | Replaces today's hidden ±1 step, so you can see it |
| Each lasting wound, physical beats | −1 |  |
| Health below half, physical beats | −2 |  |
| Child under 12 | +3 | Already in the game (easier targets) |

**Suggestions get odds too.** The 2 or 3 suggested replies show their odds on hover, so you can compare before choosing.

**My recommendation on the confirm step: yes, but skippable.** The odds card is what makes your character's build feel real. After a few hundred beats you might want speed, so Settings gets "Always roll at once". The odds still show on your reply afterwards.

**Cost.** No extra AI call: the AI read of your words already happens, it just gets the full character sheet (a few hundred more input tokens, mostly cached).

**How it would be built (one pull request):** the modifier table in lore/year-scenes.yaml; the engine works out modifiers and exact odds per outcome; the intent call gets the full character sheet and returns fitting traits; an odds card with Roll and Rethink; hover odds on suggestions; the setting; tests for odds math, replay and "the AI can't add numbers".

## Cost: Luna vs Sol vs Astra for scene narration

Assumptions: a year's scene has about 4 beats plus a closing one, so 5 narration calls and 4 calls to read your replies. Each narration call sends about 2,000 new tokens (the scene so far and the facts) plus about 1,500 cached tokens (rules, narrator's voice, world), and writes about 400 tokens (a 300-word beat). Reading a reply is small and stays on Luna.

| Scene narration model | Per beat | Per year | Per 60-year life |
| --- | --- | --- | --- |
| GPT-6 Luna ($0.10 / $0.50) | about $0.0004 | about $0.002 | about $0.15 |
| GPT-6.2 Sol ($2 / $10) | about $0.008 | about $0.04 | about $2.50 |
| GPT-6.3 Astra ($8 / $40) | about $0.03 | about $0.16 | about $10 |

For comparison, your playtest so far cost $0.019 for 112 calls.

**Suggestion:** play a few years on Luna with the new voice first. If the prose still feels flat, switch only **Scene narration** to Sol in Settings → AI models and keep everything else on Luna. That's about 4 cents a year. Each life also has a cost limit ($5 by default), so nothing runs away.

## Questions for Dave

1. **The narrator's voice:** edit the draft above, or tell me what to change. Is the tone right, and is 150 to 300 words per beat the right length?
2. **Odds before you roll:** build it as planned, with the confirm step skippable in Settings?
3. **The modifier table:** are the draft numbers right? Especially the narrator's judgement as −3 / 0 / +3 instead of today's hidden step.
4. **Model:** start on Luna with the new voice and switch scene narration to Sol only if needed?
