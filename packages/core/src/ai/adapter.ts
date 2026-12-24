/**
 * The AI adapter: the only door between the game and any AI model.
 * - provider and model per job, from settings
 * - JSON schema output, validated with Zod and game-level id checks
 * - retries, then a plain-summary fallback (never throws for AI failures)
 * - every call logged with tokens and cost; a per-save cost limit
 * - a response recorded for an action is reused on retry and replay, so the
 *   same actions always produce the same results and are never paid for twice
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { SaveStore } from '../db/store';
import { estimateTokens } from '../lore/tokens';
import { leastThinking } from './config';
import { costUsd, estimateCostUsd } from './pricing';
import type { AiConfig, AiJob, AiProvider, ProviderUsage, Thinking } from './types';
import { findUnknownIds, type IdCheckOptions } from './validator';

export interface AiCallContext {
  saveId: string | null;
  actionId: string | null;
  /** Cost limit for this save in USD; calls that could cross it are not made. */
  costLimitUsd: number;
  ids?: IdCheckOptions;
}

export type AiResult<T> =
  | { ok: true; value: T; source: 'provider' | 'recorded'; attempts: number }
  | {
      ok: false;
      reason: 'cost_limit' | 'invalid_output' | 'provider_error' | 'no_provider';
      detail: string;
      attempts: number;
    };

/**
 * One call as it was sent and answered, for the playtest prompt log (D96).
 * The database keeps only a hash of the prompt; this carries the full text.
 */
export interface AiCallTrace {
  saveId: string | null;
  actionId: string | null;
  job: AiJob;
  attempt: number;
  provider: string;
  model: string;
  /** The fixed part sent first (the system text), in order. */
  cachedPrefix: string[];
  /** The changing part, exactly as sent on this attempt. */
  prompt: string;
  schemaName: string;
  /** The raw reply, or null when the provider failed. */
  response: string | null;
  ok: boolean;
  error: string | null;
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  /** The part of the output that was hidden thinking, when the provider reports it (D101). */
  thinkingTokens?: number;
  /** The output limit and thinking this attempt was sent with (D101). */
  maxOutputTokens: number;
  thinking?: Thinking;
  costUsd: number;
  latencyMs: number;
  at: Date;
}

export class AiAdapter {
  constructor(
    private readonly config: AiConfig,
    private readonly providers: Map<string, AiProvider>,
    private readonly store: SaveStore,
    /** Called after every attempt sent to a provider (D96). Must not throw. */
    private readonly onCall?: (trace: AiCallTrace) => void,
  ) {}

  async run<T>(
    job: AiJob,
    input: { cachedPrefix: string[]; prompt: string; schemaName: string; schema: z.ZodType<T> },
    ctx: AiCallContext,
  ): Promise<AiResult<T>> {
    const jobCfg = this.config.jobs[job];
    const check = (raw: string): { ok: true; value: T } | { ok: false; error: string } => {
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return { ok: false, error: 'Response was not valid JSON.' };
      }
      const parsed = input.schema.safeParse(json);
      if (!parsed.success) {
        return {
          ok: false,
          error: parsed.error.issues
            .slice(0, 5)
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; '),
        };
      }
      if (ctx.ids) {
        const unknown = findUnknownIds(parsed.data, ctx.ids);
        if (unknown.length) return { ok: false, error: `Unknown ids: ${unknown.join(', ')}` };
      }
      return { ok: true, value: parsed.data };
    };

    // 1. Reuse a response already recorded for this action (retry or replay).
    if (ctx.actionId) {
      const recorded = this.store.recordedAiResponse(ctx.actionId, job);
      if (recorded !== null) {
        const r = check(recorded);
        if (r.ok) return { ok: true, value: r.value, source: 'recorded', attempts: 0 };
      }
    }

    const provider = this.providers.get(jobCfg.provider);
    if (!provider)
      return {
        ok: false,
        reason: 'no_provider',
        detail: `No provider "${jobCfg.provider}" configured`,
        attempts: 0,
      };
    const price = this.config.prices[jobCfg.model];

    const jsonSchema = z.toJSONSchema(input.schema, {
      target: 'draft-7',
      unrepresentable: 'any',
    }) as Record<string, unknown>;
    const requestHash = createHash('sha256')
      .update([job, jobCfg.model, ...input.cachedPrefix, input.prompt].join('\u0000'))
      .digest('hex');
    let prompt = input.prompt;
    let lastError = '';
    // A cut-off reply changes these for the next attempt (D101).
    let maxOutputTokens = jobCfg.maxOutputTokens;
    let thinking = jobCfg.thinking;

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      // 2. Cost limit: refuse a call that could push the save over its limit.
      if (ctx.saveId) {
        const spent = this.store.costForSave(ctx.saveId).usd;
        const inputTokens = estimateTokens(input.cachedPrefix.join('\n') + prompt);
        if (spent + estimateCostUsd(inputTokens, maxOutputTokens, price) > ctx.costLimitUsd) {
          return {
            ok: false,
            reason: 'cost_limit',
            detail: `Cost limit $${ctx.costLimitUsd.toFixed(2)} reached ($${spent.toFixed(4)} spent)`,
            attempts: attempt - 1,
          };
        }
      }

      const started = Date.now();
      let text: string | null = null;
      let usage: ProviderUsage = {
        inputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
      };
      let error: string | null = null;
      let cutOff = false;
      try {
        const res = await provider.complete({
          model: jobCfg.model,
          cachedPrefix: input.cachedPrefix,
          prompt,
          schemaName: input.schemaName,
          jsonSchema,
          maxOutputTokens,
          ...(thinking ? { thinking } : {}),
        });
        text = res.text;
        usage = res.usage;
        if (res.stopReason === 'refusal') error = 'The model declined this request.';
        else if (res.stopReason === 'max_tokens') {
          cutOff = true;
          error = 'The response was cut off at the token limit.';
        }
      } catch (err) {
        error = `Provider error: ${(err as Error).message}`;
      }

      let result: ReturnType<typeof check> | null = null;
      if (!error && text !== null) {
        result = check(text);
        if (!result.ok) error = result.error;
      }
      const latencyMs = Date.now() - started;
      const cost = costUsd(usage, price);
      this.store.logAiCall({
        saveId: ctx.saveId,
        actionId: ctx.actionId,
        job,
        attempt,
        provider: provider.name,
        model: jobCfg.model,
        requestHash,
        response: result?.ok ? JSON.stringify(result.value) : text,
        ok: result?.ok === true,
        error,
        ...usage,
        costUsd: cost,
        latencyMs,
      });
      if (this.onCall) {
        try {
          this.onCall({
            saveId: ctx.saveId,
            actionId: ctx.actionId,
            job,
            attempt,
            provider: provider.name,
            model: jobCfg.model,
            cachedPrefix: input.cachedPrefix,
            prompt,
            schemaName: input.schemaName,
            response: text,
            ok: result?.ok === true,
            error,
            ...usage,
            maxOutputTokens,
            thinking,
            costUsd: cost,
            latencyMs,
            at: new Date(),
          });
        } catch {
          // A logging problem never breaks the game.
        }
      }
      if (result?.ok)
        return { ok: true, value: result.value, source: 'provider', attempts: attempt };

      lastError = error ?? 'Unknown error';
      if (lastError.startsWith('Provider error') && attempt === this.config.maxAttempts) {
        return { ok: false, reason: 'provider_error', detail: lastError, attempts: attempt };
      }
      if (cutOff) {
        // Nothing was wrong with the words, only the room: ask the same again with twice
        // the limit and the least thinking the model accepts (D101).
        maxOutputTokens = jobCfg.maxOutputTokens * 2;
        if (thinking) thinking = leastThinking(jobCfg.model);
        prompt = input.prompt;
        continue;
      }
      // The retry tells the model what was wrong. The cached prefix stays unchanged.
      prompt = `${input.prompt}\n\nYour previous reply was rejected: ${lastError}. Reply again with valid JSON only.`;
    }
    return {
      ok: false,
      reason: 'invalid_output',
      detail: lastError,
      attempts: this.config.maxAttempts,
    };
  }
}
