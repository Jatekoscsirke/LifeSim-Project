/**
 * Game-level checks on AI output, after schema validation. The AI may only
 * reference ids that exist, or create new records with the generated prefix.
 * Anything else is rejected and the call is retried.
 */
import { GENERATED_PREFIX } from '@hollow/shared';

export interface IdCheckOptions {
  knownIds: ReadonlySet<string>;
  /** Whether the response may introduce new generated records (ids starting with gen_). */
  allowNewGenerated: boolean;
}

const isIdKey = (k: string) => k === 'id' || k.endsWith('Id') || k.endsWith('Ids');

/** Returns the unknown ids referenced anywhere in a value (fields named id, *Id, *Ids). */
export function findUnknownIds(value: unknown, opts: IdCheckOptions): string[] {
  const unknown = new Set<string>();
  const visit = (v: unknown, key: string | null) => {
    if (Array.isArray(v)) {
      for (const x of v) visit(x, key);
      return;
    }
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) visit(x, k);
      return;
    }
    if (typeof v === 'string' && key !== null && isIdKey(key)) {
      if (opts.knownIds.has(v)) return;
      if (opts.allowNewGenerated && v.startsWith(GENERATED_PREFIX)) return;
      unknown.add(v);
    }
  };
  visit(value, null);
  return [...unknown].sort();
}
