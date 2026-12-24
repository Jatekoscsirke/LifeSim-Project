/**
 * Provider for OpenAI (ChatGPT) and DeepSeek. Both speak the OpenAI Chat
 * Completions format, so one class serves both through the official `openai` SDK;
 * DeepSeek only changes the base URL.
 *
 * - OpenAI: JSON-schema structured output (`response_format: json_schema`).
 * - DeepSeek: JSON mode only, so the schema goes into the prompt as text.
 * Either way the adapter validates the reply with Zod and retries on errors.
 * Both providers cache a repeated prompt start automatically, so the fixed prefix
 * goes first, unchanged, as the system message.
 *
 * Used live with OpenAI since the December 2026 playtests. The DeepSeek path has not
 * been called live yet.
 */
import OpenAI from 'openai';
import type { AiProvider, ProviderRequest, ProviderResponse, Thinking } from './types';

export interface OpenAiCompatibleOptions {
  name: 'openai' | 'deepseek';
  apiKey: string;
  baseURL?: string;
  /** json_schema: the API enforces the schema. json_object: valid JSON only, schema in the prompt. */
  outputMode: 'json_schema' | 'json_object';
  /** OpenAI's newer models take max_completion_tokens; DeepSeek takes max_tokens. */
  tokenParam: 'max_completion_tokens' | 'max_tokens';
}

export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

export function openAiOptions(apiKey: string): OpenAiCompatibleOptions {
  return { name: 'openai', apiKey, outputMode: 'json_schema', tokenParam: 'max_completion_tokens' };
}

export function deepSeekOptions(apiKey: string): OpenAiCompatibleOptions {
  return {
    name: 'deepseek',
    apiKey,
    baseURL: DEEPSEEK_BASE_URL,
    outputMode: 'json_object',
    tokenParam: 'max_tokens',
  };
}

/** How each service is told how hard to think (D101). DeepSeek turns thinking off with a switch. */
function thinkingParams(name: 'openai' | 'deepseek', thinking: Thinking | undefined): object {
  if (!thinking) return {};
  if (name === 'deepseek' && thinking === 'none') return { thinking: { type: 'disabled' } };
  return { reasoning_effort: thinking };
}

/** Builds the request body. Exported so tests can check it without calling the API. */
export function buildChatRequest(
  opts: Pick<OpenAiCompatibleOptions, 'name' | 'outputMode' | 'tokenParam'>,
  req: ProviderRequest,
): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
  const user =
    opts.outputMode === 'json_object'
      ? `${req.prompt}\n\nReply with a single JSON object that matches this JSON Schema:\n${JSON.stringify(req.jsonSchema)}`
      : req.prompt;
  return {
    model: req.model,
    messages: [
      { role: 'system', content: req.cachedPrefix.join('\n\n') },
      { role: 'user', content: user },
    ],
    [opts.tokenParam]: req.maxOutputTokens,
    ...thinkingParams(opts.name, req.thinking),
    response_format:
      opts.outputMode === 'json_schema'
        ? {
            type: 'json_schema',
            // strict: false because Zod's schemas don't always meet OpenAI's strict-mode rules.
            json_schema: { name: req.schemaName, schema: req.jsonSchema, strict: false },
          }
        : { type: 'json_object' },
  };
}

/** Maps the API's finish reason onto the names the adapter checks. */
export function mapFinishReason(reason: string | null | undefined): string | null {
  if (reason === 'length') return 'max_tokens';
  if (reason === 'content_filter') return 'refusal';
  return reason ?? null;
}

export class OpenAiCompatibleProvider implements AiProvider {
  readonly name: string;
  private readonly client: OpenAI;

  constructor(private readonly opts: OpenAiCompatibleOptions) {
    this.name = opts.name;
    this.client = new OpenAI({ apiKey: opts.apiKey, baseURL: opts.baseURL });
  }

  async complete(req: ProviderRequest): Promise<ProviderResponse> {
    const res = await this.client.chat.completions.create(buildChatRequest(this.opts, req));
    const choice = res.choices[0];
    const message = choice?.message;
    const refused = Boolean(message && 'refusal' in message && message.refusal);
    const usage = res.usage;
    // OpenAI reports cached tokens in prompt_tokens_details; DeepSeek as prompt_cache_hit_tokens.
    const cached =
      usage?.prompt_tokens_details?.cached_tokens ??
      (usage as { prompt_cache_hit_tokens?: number } | undefined)?.prompt_cache_hit_tokens ??
      0;
    return {
      text: message?.content ?? '',
      stopReason: refused ? 'refusal' : mapFinishReason(choice?.finish_reason),
      usage: {
        // Uncached input only, so cached tokens are priced at the cache rate.
        inputTokens: Math.max(0, (usage?.prompt_tokens ?? 0) - cached),
        cacheReadTokens: cached,
        cacheWriteTokens: 0,
        outputTokens: usage?.completion_tokens ?? 0,
        thinkingTokens: usage?.completion_tokens_details?.reasoning_tokens,
      },
    };
  }
}
