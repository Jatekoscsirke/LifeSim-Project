/**
 * Anthropic provider (Claude). Uses the official SDK with structured JSON output
 * and prompt caching on the fixed prefix. Only used when an API key is set and a
 * job is configured for it; the mock provider is the default.
 *
 * Not yet exercised against the live API: the M2 model bake-off is the first real call.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { AiProvider, ProviderRequest, ProviderResponse } from './types';

export class AnthropicProvider implements AiProvider {
  readonly name = 'anthropic';
  private readonly client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async complete(req: ProviderRequest): Promise<ProviderResponse> {
    // Fixed prefix first, cache breakpoint on its last block; the changing prompt comes after.
    const system = req.cachedPrefix.map((text, i) => ({
      type: 'text' as const,
      text,
      ...(i === req.cachedPrefix.length - 1
        ? { cache_control: { type: 'ephemeral' as const } }
        : {}),
    }));
    const response = await this.client.messages.create({
      model: req.model,
      max_tokens: req.maxOutputTokens,
      system,
      messages: [{ role: 'user', content: req.prompt }],
      output_config: {
        format: { type: 'json_schema', schema: req.jsonSchema },
        // Every listed Claude model thinks by default; effort sets how much (D101).
        ...(req.thinking ? { effort: req.thinking === 'none' ? 'low' : req.thinking } : {}),
      },
    });
    const text = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return {
      text,
      stopReason: response.stop_reason,
      usage: {
        inputTokens: response.usage.input_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
        outputTokens: response.usage.output_tokens,
        thinkingTokens: response.usage.output_tokens_details?.thinking_tokens,
      },
    };
  }
}
