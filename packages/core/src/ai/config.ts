import { DEFAULT_PRICES } from './pricing';
import { AI_JOBS, type AiConfig, type JobConfig } from './types';

/** The AI services a player can choose. `mock` is the free, offline default. */
export const AI_PROVIDERS = ['mock', 'anthropic', 'openai', 'deepseek'] as const;
export type AiProviderName = (typeof AI_PROVIDERS)[number];
export type RealProviderName = Exclude<AiProviderName, 'mock'>;
export const REAL_PROVIDERS = [
  'anthropic',
  'openai',
  'deepseek',
] as const satisfies readonly RealProviderName[];

/** Mock everywhere: the development default. No API key, no cost. */
export function mockConfig(): AiConfig {
  const job: JobConfig = { provider: 'mock', model: 'mock', maxOutputTokens: 2000 };
  return {
    jobs: Object.fromEntries(AI_JOBS.map((j) => [j, { ...job }])) as AiConfig['jobs'],
    prices: { ...DEFAULT_PRICES },
    maxAttempts: 3,
  };
}

/**
 * Per provider: a cheap model for most jobs, a mid model for the yearly call,
 * the top model for skill creation and major moments (the handover's "budget"
 * setup). Final choices are made in the model bake-off.
 */
const TIERS: Record<RealProviderName, { cheap: string; year: string; top: string }> = {
  anthropic: { cheap: 'claude-haiku-5-5', year: 'claude-sonnet-5-5', top: 'claude-opus-5-5' },
  openai: { cheap: 'gpt-6-luna', year: 'gpt-6.2-sol', top: 'gpt-6.3-astra' },
  deepseek: { cheap: 'deepseek-flash', year: 'deepseek-v4-pro', top: 'deepseek-v4-pro' },
};

export function budgetConfig(provider: RealProviderName): AiConfig {
  const base = mockConfig();
  const t = TIERS[provider];
  for (const j of AI_JOBS) base.jobs[j] = { provider, model: t.cheap, maxOutputTokens: 1500 };
  base.jobs.year = { provider, model: t.year, maxOutputTokens: 2500 };
  base.jobs.skill_creation = { provider, model: t.top, maxOutputTokens: 2000 };
  base.jobs.major_moment = { provider, model: t.top, maxOutputTokens: 2500 };
  return base;
}

/** Kept for existing callers. */
export function anthropicBudgetConfig(): AiConfig {
  return budgetConfig('anthropic');
}
