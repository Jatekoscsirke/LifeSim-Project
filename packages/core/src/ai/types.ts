/** Types shared by the AI adapter and its providers. */

/** Each job can use a different provider and model (handover: "AI models, cost and content"). */
export const AI_JOBS = [
  'year', // the yearly call: summary + first-level options (M2)
  'scene_narration', // each beat of a year scene (D34); called 'followup' before 2026-12-16
  'intent', // free text to a structured action (M2)
  'scene_closer_fallback', // only when the narration call's closing data is missing (M2)
  'character_creation', // describe-it character creation (M2)
  'skill_creation', // M3
  'major_moment', // bosses, revelations, transcendence (M4+)
  'summary', // period summaries (M2), batchable
  'epitaph', // the chronicle paragraph when a life ends (D70)
  'diagnostic', // M1 test call
] as const;
export type AiJob = (typeof AI_JOBS)[number];

/**
 * How hard a model thinks before it writes (D101). Thinking is billed as output and counts
 * against the output limit, so too much of it leaves no room for the reply itself.
 */
export type Thinking = 'none' | 'low' | 'medium' | 'high';

export interface ProviderRequest {
  model: string;
  /**
   * Fixed text that starts every prompt (instructions, core world summary).
   * Must be byte-identical between calls so providers can cache it.
   */
  cachedPrefix: string[];
  /** The changing part of the prompt (retrieved lore, character sheet, this year). */
  prompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  /** The most the model may write, its hidden thinking included. */
  maxOutputTokens: number;
  /** Left out: the model's own default. */
  thinking?: Thinking;
}

export interface ProviderUsage {
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** Everything written, hidden thinking included. */
  outputTokens: number;
  /** The part of `outputTokens` that was hidden thinking, when the provider reports it. */
  thinkingTokens?: number;
}

export interface ProviderResponse {
  text: string;
  usage: ProviderUsage;
  stopReason: string | null;
}

export interface AiProvider {
  readonly name: string;
  complete(req: ProviderRequest): Promise<ProviderResponse>;
}

/** US dollars per million tokens. Verify against the provider's pricing page before relying on it. */
export interface ModelPrice {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface JobConfig {
  provider: string;
  model: string;
  /** The most the model may write, its hidden thinking included. */
  maxOutputTokens: number;
  thinking?: Thinking;
}

export interface AiConfig {
  jobs: Record<AiJob, JobConfig>;
  prices: Record<string, ModelPrice>;
  /** Attempts per call before falling back to a plain summary. */
  maxAttempts: number;
}
