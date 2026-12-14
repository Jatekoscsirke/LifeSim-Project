import type { ModelPrice, ProviderUsage } from './types';

/**
 * List prices in USD per million tokens, December 2026. Check the providers'
 * pricing pages before relying on these; they are settings, not constants.
 * Cache writes are priced at 1.25x input and cache reads at the listed rate.
 */
export const DEFAULT_PRICES: Record<string, ModelPrice> = {
  mock: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
};

export function costUsd(usage: ProviderUsage, price: ModelPrice | undefined): number {
  if (!price) return 0;
  return (
    (usage.inputTokens * price.input +
      usage.cacheReadTokens * price.cacheRead +
      usage.cacheWriteTokens * price.cacheWrite +
      usage.outputTokens * price.output) /
    1_000_000
  );
}

/** Rough upper bound for a call, used to stop calls that would cross the cost limit. */
export function estimateCostUsd(
  inputTokens: number,
  maxOutputTokens: number,
  price: ModelPrice | undefined,
): number {
  return costUsd(
    { inputTokens, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: maxOutputTokens },
    price,
  );
}
