import { describe, expect, it } from 'vitest';
import {
  AI_JOBS,
  budgetConfig,
  buildChatRequest,
  DEFAULT_PRICES,
  deepSeekOptions,
  mapFinishReason,
  openAiOptions,
  REAL_PROVIDERS,
} from '../src';
import type { ProviderRequest } from '../src/ai/types';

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
