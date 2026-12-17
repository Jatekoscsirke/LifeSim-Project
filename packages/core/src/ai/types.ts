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
  maxOutputTokens: number;
}

export interface ProviderUsage {
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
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
  maxOutputTokens: number;
}

export interface AiConfig {
  jobs: Record<AiJob, JobConfig>;
  prices: Record<string, ModelPrice>;
  /** Attempts per call before falling back to a plain summary. */
  maxAttempts: number;
}
