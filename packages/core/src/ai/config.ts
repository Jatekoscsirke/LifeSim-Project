import { DEFAULT_PRICES } from './pricing';
import { AI_JOBS, type AiConfig, type JobConfig } from './types';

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
 * The handover's "budget" setup as a starting point once real keys are set:
 * Haiku 5.5 for most jobs, Sonnet 5.5 for the yearly call, Opus 5.5 for major moments.
 * Final model choices are made in the M2 bake-off.
 */
export function anthropicBudgetConfig(): AiConfig {
  const base = mockConfig();
  const haiku: JobConfig = {
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    maxOutputTokens: 1500,
  };
  for (const j of AI_JOBS) base.jobs[j] = { ...haiku };
  base.jobs.year = { provider: 'anthropic', model: 'claude-sonnet-5-5', maxOutputTokens: 2500 };
  base.jobs.skill_creation = {
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    maxOutputTokens: 2000,
  };
  base.jobs.major_moment = {
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    maxOutputTokens: 2500,
  };
  return base;
}
