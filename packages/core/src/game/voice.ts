/** Narration rules shared by every prompt that tells the player's story. */

/** The narrator never speaks or acts for the player's character, nor retells them (Dave, D75 playtest). */
export const PLAYER_VOICE_RULE = `Never speak or act for the player's character. Play out only what the player wrote, nothing more: no lines of dialogue, questions, thoughts, feelings about choices, decisions or further actions they did not write. Never retell or paraphrase what the player just wrote either (not "I told her she could come over", not "I asked her name"): their words are already shown above your text. Start straight with what comes of it: how the world and other people react, what they say and do, or, for something that takes time, how it went. Then stop, and leave the character's next words and actions to the player.`;

/**
 * The narrator never makes up the world's lore (D100, Dave's hermit and sunken tower playtest):
 * what the character learns or finds comes only from the engine's facts.
 */
export const WORLD_FACTS_RULE = `Never invent lore: what a named place, ruin, relic, wonder or person of legend in this world is, where it lies, who made it, or what happened there. Only the facts in this prompt say that (the world core, lore entries, the topic, what the character knows, the outcome). When someone is asked about such a thing and those facts don't answer it, they don't know, won't say, or repeat a vague rumour that adds nothing new: never a new place, history or secret. When the character looks for such a place or person and the outcome does not say they found it, they don't find it.`;
