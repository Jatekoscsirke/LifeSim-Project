/**
 * The mock provider: the default for development and tests. It never calls the
 * network. Responses are seeded by the request, so the same prompt always gets
 * the same answer, and they are generated from the call's JSON schema, so they
 * always have the right shape. Jobs can register hand-written generators for
 * more lifelike content (used from Milestone 2).
 */
import { hashString, Rng } from '@hollow/shared';
import type { AiProvider, ProviderRequest, ProviderResponse } from './types';
import { estimateTokens } from '../lore/tokens';

export type MockGenerator = (rng: Rng, req: ProviderRequest) => unknown;

const WORDS = [
  'ash',
  'bell',
  'blood',
  'candle',
  'crow',
  'debt',
  'ember',
  'fog',
  'grave',
  'hollow',
  'iron',
  'mill',
  'oath',
  'river',
  'salt',
  'shrine',
  'thorn',
  'vow',
  'well',
  'winter',
];

type JsonSchema = {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  pattern?: string;
};

/** Builds a value that fits a (simple) JSON schema. */
export function valueFromSchema(schema: JsonSchema, rng: Rng, depth = 0): unknown {
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return rng.pick(schema.enum);
  const variants = schema.anyOf ?? schema.oneOf;
  if (variants?.length) return valueFromSchema(rng.pick(variants), rng, depth + 1);
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== 'null') : schema.type;
  switch (type) {
    case 'object': {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(schema.properties ?? {})) {
        if (schema.required?.includes(k) || depth < 2) out[k] = valueFromSchema(v, rng, depth + 1);
      }
      return out;
    }
    case 'array': {
      const min = schema.minItems ?? 1;
      const max = Math.max(min, Math.min(schema.maxItems ?? 3, 3));
      return Array.from({ length: rng.int(min, max) }, () =>
        valueFromSchema(schema.items ?? {}, rng, depth + 1),
      );
    }
    case 'integer':
      return rng.int(schema.minimum ?? 0, schema.maximum ?? 10);
    case 'number':
      return (
        Math.round(
          (schema.minimum ?? 0) +
            rng.next() * ((schema.maximum ?? 10) - (schema.minimum ?? 0)) * 100,
        ) / 100
      );
    case 'boolean':
      return rng.chance(0.5);
    case 'string': {
      if (schema.pattern?.includes('_')) return `gen_mock_${rng.int(1000, 9999)}`;
      const words = Array.from({ length: rng.int(2, 6) }, () => rng.pick(WORDS)).join(' ');
      const text = words.charAt(0).toUpperCase() + words.slice(1) + '.';
      return text.slice(0, schema.maxLength ?? text.length).padEnd(schema.minLength ?? 0, '.');
    }
    default:
      return null;
  }
}

export class MockProvider implements AiProvider {
  readonly name = 'mock';
  private readonly generators = new Map<string, MockGenerator>();
  /** Test hook: the next N calls return broken JSON. */
  failNext = 0;
  /** Test hook: the next N calls spend the whole limit on thinking and return nothing (D101). */
  cutOffNext = 0;
  /** Test hook: every request the mock received. */
  readonly requests: ProviderRequest[] = [];

  register(schemaName: string, generator: MockGenerator): void {
    this.generators.set(schemaName, generator);
  }

  complete(req: ProviderRequest): Promise<ProviderResponse> {
    this.requests.push(req);
    const prefix = req.cachedPrefix.join('\n');
    const usage = {
      inputTokens: estimateTokens(req.prompt),
      cacheReadTokens: estimateTokens(prefix),
      cacheWriteTokens: 0,
      outputTokens: 0,
    };
    if (this.failNext > 0) {
      this.failNext -= 1;
      return Promise.resolve({ text: '{"broken": ', usage, stopReason: 'end_turn' });
    }
    if (this.cutOffNext > 0) {
      this.cutOffNext -= 1;
      usage.outputTokens = req.maxOutputTokens;
      return Promise.resolve({ text: '', usage, stopReason: 'max_tokens' });
    }
    const rng = new Rng(`mock|${req.schemaName}|${hashString(prefix)}|${req.prompt}`);
    const gen = this.generators.get(req.schemaName);
    const value = gen ? gen(rng, req) : valueFromSchema(req.jsonSchema as JsonSchema, rng);
    const text = JSON.stringify(value);
    usage.outputTokens = estimateTokens(text);
    return Promise.resolve({ text, usage, stopReason: 'end_turn' });
  }
}
