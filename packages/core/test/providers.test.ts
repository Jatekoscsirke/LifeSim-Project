import { describe, expect, it } from 'vitest';
import {
  AI_JOBS,
  applyModelChoices,
  budgetConfig,
  MODEL_CATALOG,
  buildChatRequest,
  DEFAULT_PRICES,
  deepSeekOptions,
  jobThinking,
  leastThinking,
  mapFinishReason,
  openAiOptions,
  OUTPUT_LIMIT,
  REAL_PROVIDERS,
} from '../src';
import type { ProviderRequest, Thinking } from '../src/ai/types';

const req: ProviderRequest = {
  model: 'm',
  cachedPrefix: ['A', 'B'],
  prompt: 'Do it.',
  schemaName: 'omen',
  jsonSchema: { type: 'object', properties: { omen: { type: 'string' } } },
  maxOutputTokens: 300,
};

describe('OpenAI and DeepSeek requests', () => {
  it('OpenAI enforces the schema and keeps the fixed prefix first', () => {
    const body = buildChatRequest(openAiOptions('k'), req);
    expect(body.messages[0]).toEqual({ role: 'system', content: 'A\n\nB' });
    expect(body.messages[1]).toEqual({ role: 'user', content: 'Do it.' });
    expect(body.max_completion_tokens).toBe(300);
    expect(body.response_format).toMatchObject({
      type: 'json_schema',
      json_schema: { name: 'omen', schema: req.jsonSchema },
    });
  });

  it('DeepSeek uses JSON mode with the schema in the prompt', () => {
    const opts = deepSeekOptions('k');
    expect(opts.baseURL).toBe('https://api.deepseek.com');
    const body = buildChatRequest(opts, req);
    expect(body.max_tokens).toBe(300);
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[1]?.content).toContain(JSON.stringify(req.jsonSchema));
    expect(body.messages[0]).toEqual({ role: 'system', content: 'A\n\nB' });
  });

  it('says how hard to think, the way each service wants it (D101)', () => {
    const openai = (thinking?: Thinking) =>
      buildChatRequest(openAiOptions('k'), { ...req, ...(thinking ? { thinking } : {}) });
    expect(openai('low').reasoning_effort).toBe('low');
    expect(openai('none').reasoning_effort).toBe('none');
    expect(openai()).not.toHaveProperty('reasoning_effort');
    const deepseek = (thinking: Thinking) =>
      buildChatRequest(deepSeekOptions('k'), { ...req, thinking });
    expect(deepseek('low').reasoning_effort).toBe('low');
    expect(deepseek('none')).toMatchObject({ thinking: { type: 'disabled' } });
    expect(deepseek('none')).not.toHaveProperty('reasoning_effort');
  });

  it('maps cut-off and filtered replies to the adapter stop reasons', () => {
    expect(mapFinishReason('length')).toBe('max_tokens');
    expect(mapFinishReason('content_filter')).toBe('refusal');
    expect(mapFinishReason('stop')).toBe('stop');
  });
});

describe('budget configs', () => {
  it.each(REAL_PROVIDERS)('%s: every job uses that provider with a known price', (p) => {
    const cfg = budgetConfig(p);
    for (const j of AI_JOBS) {
      expect(cfg.jobs[j].provider).toBe(p);
      expect(DEFAULT_PRICES[cfg.jobs[j].model]).toBeDefined();
    }
  });
});

describe('room to think and write (D101)', () => {
  it.each(REAL_PROVIDERS)('%s: every job has the full limit and a thinking level', (p) => {
    const cfg = budgetConfig(p);
    for (const j of AI_JOBS)
      expect(cfg.jobs[j]).toMatchObject({
        maxOutputTokens: OUTPUT_LIMIT,
        thinking: jobThinking(j),
      });
  });

  it('writes the story on low and reads the player on medium (Dave)', () => {
    expect(jobThinking('scene_narration')).toBe('low');
    expect(jobThinking('year')).toBe('low');
    expect(jobThinking('intent')).toBe('medium');
    expect(jobThinking('character_creation')).toBe('medium');
  });

  it('never asks a model for less thinking than it accepts', () => {
    expect(leastThinking('gpt-6-luna')).toBe('none');
    // These refuse "none" with an error (checked against the live API, 2026-12-24).
    expect(leastThinking('gpt-6.2-sol')).toBe('low');
    expect(leastThinking('gpt-6.3-astra')).toBe('low');
    for (const m of MODEL_CATALOG.anthropic) expect(leastThinking(m.id)).toBe('low');
  });
});

describe('choosing a model per function (D30)', () => {
  it('defaults every job to the cheapest listed model', () => {
    const cfg = budgetConfig('openai');
    for (const j of AI_JOBS) expect(cfg.jobs[j].model).toBe('gpt-6-luna');
  });

  it('lists only priced models', () => {
    for (const p of REAL_PROVIDERS)
      for (const m of MODEL_CATALOG[p]) expect(DEFAULT_PRICES[m.id], m.id).toBeDefined();
  });

  it('applies picks only for services with a key and listed models', () => {
    const base = budgetConfig('openai');
    const cfg = applyModelChoices(
      base,
      {
        year: { provider: 'openai', model: 'gpt-6.2-sol' },
        scene_narration: { provider: 'anthropic', model: 'claude-sonnet-5-5' },
        summary: { provider: 'deepseek', model: 'deepseek-flash' }, // no key
        intent: { provider: 'openai', model: 'gpt-99' }, // not listed
      },
      new Set(['openai', 'anthropic']),
    );
    expect(cfg.jobs.year.model).toBe('gpt-6.2-sol');
    expect(cfg.jobs.scene_narration).toMatchObject({
      provider: 'anthropic',
      model: 'claude-sonnet-5-5',
    });
    expect(cfg.jobs.scene_closer_fallback.model).toBe('claude-sonnet-5-5'); // follows narration
    expect(cfg.jobs.summary.model).toBe('gpt-6-luna');
    expect(cfg.jobs.intent.model).toBe('gpt-6-luna');
    expect(cfg.jobs.year.maxOutputTokens).toBe(OUTPUT_LIMIT);
  });
});
