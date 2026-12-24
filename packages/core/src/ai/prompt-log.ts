/**
 * The playtest prompt log (D96): every AI call written to a plain text file,
 * one file per life, so Dave can read exactly what the AI was sent and what it
 * answered. Playtest builds only; the database itself keeps only a hash of the
 * prompt. Writing is best-effort and never breaks the game.
 */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { AiCallTrace } from './adapter';

/** What the log needs to know about a life to name its file. */
export interface PromptLogLife {
  name: string;
  /** ISO time the life was created. */
  createdAt: string;
}

const RULE = '='.repeat(78);

const pad = (n: number): string => String(n).padStart(2, '0');

/** Local date and time, `2026-12-19 02:41:07`. */
export function localStamp(d: Date, withSeconds = true): string {
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}${withSeconds ? `:${pad(d.getSeconds())}` : ''}`;
  return `${date} ${time}`;
}

/** A file name that Windows accepts: `Aldric - 2026-12-19 02-30.txt`. */
export function promptLogFileName(life: PromptLogLife | null): string {
  if (!life) return 'Outside a life.txt';
  const name =
    life.name
      // eslint-disable-next-line no-control-regex -- control characters are not allowed in Windows file names
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
      .replace(/[. ]+$/, '')
      .trim() || 'Unnamed';
  const created = new Date(life.createdAt);
  const stamp = Number.isNaN(created.getTime())
    ? 'unknown date'
    : localStamp(created, false).replace(':', '-');
  return `${name} - ${stamp}.txt`;
}

/** JSON replies are shown indented so they are easy to read; anything else as it came. */
function readable(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** A reply that used half its output limit or more: the early sign of cut-offs to come (D101). */
export function nearLimit(t: Pick<AiCallTrace, 'outputTokens' | 'maxOutputTokens'>): boolean {
  return t.maxOutputTokens > 0 && t.outputTokens * 2 >= t.maxOutputTokens;
}

/** One call as a block of plain text. */
export function formatPromptEntry(t: AiCallTrace): string {
  const lines: string[] = [];
  lines.push(RULE);
  lines.push(
    `${localStamp(t.at)}  ${t.job}  |  ${t.provider} / ${t.model}  |  attempt ${t.attempt}`,
  );
  lines.push(`Answer format: ${t.schemaName}${t.actionId ? `  |  action ${t.actionId}` : ''}`);
  lines.push(RULE);
  lines.push('');
  t.cachedPrefix.forEach((part, i) => {
    const n = t.cachedPrefix.length > 1 ? ` (${i + 1} of ${t.cachedPrefix.length})` : '';
    lines.push(`----- FIXED PART${n}: sent first, the same for every call -----`);
    lines.push(part);
    lines.push('');
  });
  lines.push('----- THIS CALL: the part written for this moment -----');
  lines.push(t.prompt);
  lines.push('');
  lines.push('----- REPLY -----');
  lines.push(t.response === null ? '(no reply)' : readable(t.response));
  lines.push('');
  lines.push('----- RESULT -----');
  lines.push(t.ok ? 'Accepted' : `Rejected: ${t.error ?? 'unknown error'}`);
  lines.push(
    `Tokens: ${t.inputTokens} in (${t.cacheReadTokens} read from cache, ${t.cacheWriteTokens} written to cache), ${t.outputTokens} out${t.thinkingTokens === undefined ? '' : ` (${t.thinkingTokens} of them thinking)`}  |  $${t.costUsd.toFixed(4)}  |  ${t.latencyMs} ms`,
  );
  lines.push(
    `Limit: ${t.maxOutputTokens} out  |  thinking: ${t.thinking ?? "the model's default"}`,
  );
  if (nearLimit(t))
    lines.push(
      `WARNING: this reply used ${Math.round((100 * t.outputTokens) / t.maxOutputTokens)}% of its limit. At 100% the story is cut off.`,
    );
  lines.push('');
  lines.push('');
  return lines.join('\n');
}

export class PromptLog {
  private readonly names = new Map<string, string>();

  constructor(
    private readonly dir: string,
    /** Looks up a life by save id; null when it is not found. */
    private readonly lifeFor: (saveId: string) => PromptLogLife | null,
  ) {}

  /** The file a call for this save goes to. */
  fileFor(saveId: string | null): string {
    const key = saveId ?? '';
    let name = this.names.get(key);
    if (!name) {
      name = promptLogFileName(saveId ? this.lifeFor(saveId) : null);
      this.names.set(key, name);
    }
    return join(this.dir, name);
  }

  /** Adds one call to the bottom of its life's file. Never throws. */
  write(trace: AiCallTrace): void {
    try {
      mkdirSync(this.dir, { recursive: true });
      const file = this.fileFor(trace.saveId);
      // A byte order mark so Notepad always reads the file as UTF-8.
      const head = existsSync(file) ? '' : '\uFEFF';
      appendFileSync(file, head + formatPromptEntry(trace), 'utf8');
    } catch {
      // The log is a playtest aid; a full disk or locked file must not stop play.
    }
  }
}
