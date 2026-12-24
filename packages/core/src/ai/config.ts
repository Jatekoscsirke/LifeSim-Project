import { DEFAULT_PRICES } from './pricing';
import { AI_JOBS, type AiConfig, type AiJob, type JobConfig } from './types';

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

/** The models a player can pick for each service (D30: listed models only). */
export const MODEL_CATALOG: Record<RealProviderName, { id: string; name: string }[]> = {
  anthropic: [
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
    { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
    { id: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
  ],
  openai: [
    { id: 'gpt-6-luna', name: 'GPT-6 Luna' },
    { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol' },
    { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra' },
  ],
  deepseek: [
    { id: 'deepseek-flash', name: 'DeepSeek Flash' },
    { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro' },
  ],
};

/** What the AI does, as the player sees it in Settings. Hidden jobs follow another one. */
export const AI_FUNCTIONS: { job: AiJob; name: string; about: string }[] = [
  { job: 'year', name: 'Yearly story', about: 'The opening of each year.' },
  {
    job: 'scene_narration',
    name: 'Scene narration',
    about: 'Each beat of a scene, and what came of an action you typed.',
  },
  { job: 'intent', name: 'Reading your replies', about: 'Turns what you write into an action.' },
  { job: 'summary', name: 'Summaries', about: 'Shortens old years to keep prompts small.' },
  { job: 'epitaph', name: 'Epitaph', about: 'The chronicle of a life, written once at death.' },
  {
    job: 'character_creation',
    name: 'Character from a description',
    about: 'When you describe your character in words.',
  },
  { job: 'skill_creation', name: 'Skill creation', about: 'New magic and martial skills (later).' },
  { job: 'major_moment', name: 'Big moments', about: 'Bosses and revelations (later).' },
];
const FOLLOWS: Partial<Record<AiJob, AiJob>> = {
  scene_closer_fallback: 'scene_narration',
  diagnostic: 'summary',
};

export interface ModelChoice {
  provider: RealProviderName;
  model: string;
}

const OUTPUT_TOKENS: Partial<Record<AiJob, number>> = {
  year: 2500,
  skill_creation: 2000,
  major_moment: 2500,
};

/**
 * Every job on the service's cheapest model (Dave: nothing expensive unless he
 * picks it in Settings). The first model in the catalog is the cheapest.
 */
export function budgetConfig(provider: RealProviderName): AiConfig {
  const base = mockConfig();
  const cheap = MODEL_CATALOG[provider][0]!.id;
  for (const j of AI_JOBS)
    base.jobs[j] = { provider, model: cheap, maxOutputTokens: OUTPUT_TOKENS[j] ?? 1500 };
  return base;
}

/** True when the model is one the player may pick for that service. */
export function isListedModel(provider: string, model: string): boolean {
  return (MODEL_CATALOG[provider as RealProviderName] ?? []).some((m) => m.id === model);
}

/**
 * Applies the player's per-function picks on top of a base config. A pick is
 * used only if its service has a key and the model is listed; otherwise the job
 * keeps the base choice.
 */
export function applyModelChoices(
  base: AiConfig,
  choices: Partial<Record<AiJob, ModelChoice>>,
  available: ReadonlySet<string>,
): AiConfig {
  const out: AiConfig = { ...base, jobs: { ...base.jobs } };
  const pick = (j: AiJob) => {
    const c = choices[j];
    return c && available.has(c.provider) && isListedModel(c.provider, c.model) ? c : undefined;
  };
  for (const j of AI_JOBS) {
    const c = pick(FOLLOWS[j] ?? j);
    if (c) out.jobs[j] = { ...out.jobs[j], provider: c.provider, model: c.model };
  }
  return out;
}

/** The cheapest Anthropic model for every function. Nothing calls this today. */
export function anthropicBudgetConfig(): AiConfig {
  return budgetConfig('anthropic');
}
