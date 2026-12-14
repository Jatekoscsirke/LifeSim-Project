/**
 * Token estimate for context budgeting. Exact counts are provider-specific
 * (Anthropic counts via an API call), so the game uses a conservative local
 * estimate: about 3.5 characters per token, rounded up, plus a 10% margin.
 * A calibration test against real counts is added when real models are wired in (M2).
 */
export const CHARS_PER_TOKEN = 3.5;
export const SAFETY_MARGIN = 1.1;

export function estimateTokens(text: string): number {
  return Math.ceil((text.length / CHARS_PER_TOKEN) * SAFETY_MARGIN);
}
