import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatPromptEntry, PromptLog, promptLogFileName, type AiCallTrace } from '../src';
import { setup, tempDir, uid } from './helpers';

describe('Prompt log (D96)', () => {
  it('writes every attempt with its full prompt and reply to one file per life', async () => {
    const dir = join(tempDir(), 'AI prompts');
    let log: PromptLog | null = null;
    const { game, mock, store } = setup({ onCall: (t) => log!.write(t) });
    log = new PromptLog(dir, (id) => store.listSaves().find((m) => m.saveId === id) ?? null);
    const id = game.createLife({ name: 'Ilse: the "first"', characterName: 'Ilse' }).meta.saveId;
    mock.failNext = 1;
    const r = await game.omen(id);
    expect(r).toMatchObject({ ok: true, attempts: 2 });

    const files = readdirSync(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^Ilse the first - \d{4}-\d\d-\d\d \d\d-\d\d\.txt$/);
    const text = readFileSync(join(dir, files[0]!), 'utf8');
    expect(text.startsWith('\uFEFF')).toBe(true);
    // Both attempts, each with the exact text the provider got.
    expect(text.match(/attempt \d/g)).toEqual(['attempt 1', 'attempt 2']);
    for (const req of mock.requests) {
      for (const part of req.cachedPrefix) expect(text).toContain(part);
      expect(text).toContain(req.prompt);
    }
    expect(text).toMatch(/previous reply was rejected/);
    expect(text).toMatch(/Rejected: /);
    expect(text).toMatch(/Accepted/);
  });

  it('a reused recorded answer writes nothing new', async () => {
    const dir = tempDir();
    let log: PromptLog | null = null;
    const { game, store } = setup({ onCall: (t) => log!.write(t) });
    log = new PromptLog(dir, (id) => store.listSaves().find((m) => m.saveId === id) ?? null);
    const id = game.createLife({ name: 'x', characterName: 'Ilse' }).meta.saveId;
    const actionId = uid();
    await game.omen(id, actionId);
    const second = await game.omen(id, actionId);
    expect(second).toMatchObject({ ok: true, source: 'recorded' });
    const text = readFileSync(join(dir, readdirSync(dir)[0]!), 'utf8');
    expect(text.match(/attempt \d/g)).toHaveLength(1);
    expect(text).toContain(`action ${actionId}`);
  });

  it('never throws, even when the folder cannot be written', () => {
    const blocked = join(tempDir(), 'file');
    // The "folder" is a file, so it cannot be made.
    writeFileSync(blocked, '');
    expect(() => new PromptLog(blocked, () => null).write(trace())).not.toThrow();
    new PromptLog(join(blocked, 'x'), () => null).write(trace());
    expect(existsSync(join(blocked, 'x'))).toBe(false);
  });

  it('names files safely for Windows', () => {
    expect(promptLogFileName(null)).toBe('Outside a life.txt');
    expect(
      promptLogFileName({ name: 'A/B\\C?*. ', createdAt: '2026-12-19T01:30:00.000Z' }),
    ).toMatch(/^ABC - 2026-12-19 \d\d-30\.txt$/);
  });

  it('shows the thinking and warns when a reply nears its limit (D101)', () => {
    const fine = formatPromptEntry(trace({ outputTokens: 600, thinkingTokens: 400 }));
    expect(fine).toContain('600 out (400 of them thinking)');
    expect(fine).toContain('Limit: 4000 out');
    expect(fine).not.toContain('WARNING');
    expect(formatPromptEntry(trace({ outputTokens: 2000 }))).toContain('used 50% of its limit');
  });

  it('formats a failed provider call', () => {
    const text = formatPromptEntry(
      trace({ response: null, ok: false, error: 'Provider error: x' }),
    );
    expect(text).toContain('(no reply)');
    expect(text).toContain('Rejected: Provider error: x');
  });
});

function trace(over: Partial<AiCallTrace> = {}): AiCallTrace {
  return {
    saveId: null,
    actionId: null,
    job: 'diagnostic',
    attempt: 1,
    provider: 'mock',
    model: 'mock',
    cachedPrefix: ['fixed'],
    prompt: 'now',
    schemaName: 'S',
    response: '{"a":1}',
    ok: true,
    error: null,
    inputTokens: 1,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 1,
    maxOutputTokens: 4000,
    costUsd: 0,
    latencyMs: 1,
    at: new Date(),
    ...over,
  };
}
