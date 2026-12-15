/**
 * End-to-end smoke test: launches the built Electron app with a fresh data
 * folder, creates a life, plays a few years with the mock AI and checks replay.
 * Run with `pnpm --filter @hollow/desktop e2e` after `pnpm build`.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron as electron } from 'playwright-core';

const appDir = resolve(import.meta.dirname, '..');
const userData = mkdtempSync(join(tmpdir(), 'hollow-e2e-'));
const shots = process.env.E2E_SCREENSHOTS;
/** Set to a packaged executable (for example release/win-unpacked/The Hollow Age.exe) to test the installed build. */
const executablePath = process.env.HOLLOW_E2E_EXECUTABLE;
const launchArgs = () => [
  ...(executablePath ? [] : [appDir]),
  `--user-data-dir=${userData}`,
  ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
];

function check(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`E2E check failed: ${msg}`);
  console.log(`ok - ${msg}`);
}

const noKeys = { ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', DEEPSEEK_API_KEY: '' };
const app = await electron.launch({
  args: launchArgs(),
  ...(executablePath ? { executablePath } : {}),
  env: { ...process.env, ...noKeys },
});
try {
  const win = await app.firstWindow();
  win.on('pageerror', (e) => console.error(`page error: ${e.message}`));
  win.on('console', (m) => {
    if (m.type() === 'error') console.error(`console: ${m.text()}`);
  });
  await win.waitForSelector('text=HOLLOW AGE');
  check(await win.isVisible('text=Placeholder content.'), 'placeholder content banner is shown');

  const nodeVisible = await win.evaluate(
    () => typeof (globalThis as { require?: unknown }).require,
  );
  check(nodeVisible === 'undefined', 'the window has no Node access');
  const bridge = await win.evaluate(() =>
    Object.keys((window as unknown as { hollow: object }).hollow)
      .sort()
      .join(','),
  );
  check(
    bridge.includes('perform') && !bridge.includes('db'),
    `only the game API is exposed (${bridge})`,
  );

  // Settings: one key field per AI service, mock by default.
  await win.click('button:has-text("Settings")');
  for (const label of ['Claude (Anthropic)', 'ChatGPT (OpenAI)', 'DeepSeek']) {
    check(await win.isVisible(`input[aria-label="${label} API key"]`), `a key field for ${label}`);
  }
  check(await win.isVisible('text=AI: Mock (free, offline)'), 'the mock AI is the default');
  if (shots) await win.screenshot({ path: join(shots, 'm2-settings.png') });
  await win.click('button:has-text("Close")');

  // Character creation.
  await win.click('text=Begin a new life');
  await win.fill('input[aria-label="Character name"]', 'Ilse');
  await win.click('.card:has-text("Valdren")');
  check(
    (await win.textContent('[data-testid=points-left]')) === '0 left',
    '50 points start fully spent',
  );
  await win.click('button[aria-label="Raise Strength"]');
  check(
    (await win.textContent('[data-testid=points-left]')) === '0 left',
    'cannot go over 50 points',
  );
  await win.click('button[aria-label="Lower Charisma"]');
  await win.click('button[aria-label="Raise Strength"]');
  if (shots) await win.screenshot({ path: join(shots, 'm2-new-life.png') });
  await win.click('button:has-text("Be born")');
  await win.waitForSelector('text=Ilse is born in');
  await win.waitForSelector('text=[Mock narration]');
  check(
    await win.isVisible('[data-testid=location] >> text=Valdren'),
    'born in a village of the chosen realm',
  );
  check(
    !(await win.isVisible('[data-testid="option-rest"]')),
    'the story panel starts clean, with no action cards',
  );
  await win.click('.g-bottom button:has-text("Actions")');
  await win.waitForSelector('[data-testid="panel-actions"]');
  check(true, 'the Actions tab opens the action panel');
  check(await win.isVisible('text=Working is possible from age 10'), 'a baby cannot work');
  check(
    /\(.+\)/.test((await win.textContent('[data-testid=bloodline]')) ?? ''),
    'the character is born with a bloodline',
  );

  await win.click('[data-testid="option-rest"]');
  await win.waitForSelector('[data-testid=months] >> text=11');
  check(true, 'resting uses 1 of the 12 months');

  const nextYear = async (age: number) => {
    await win.click('button.g-ageup');
    await win.waitForSelector(`[data-testid=age] >> text=${age}`);
  };
  for (let age = 1; age <= 3; age++) await nextYear(age);
  check(await win.isVisible('[data-testid=months] >> text=12'), 'a new year starts with 12 months');
  await win.click('[data-testid="option-train"]');
  await win.waitForSelector('[data-testid=months] >> text=9');
  check(true, 'training opens at age 3 and uses 3 months');

  for (let age = 4; age <= 8; age++) await nextYear(age);
  if (shots) await win.screenshot({ path: join(shots, 'm2-actions-open.png') });
  await win.click('.tab-panel-head button[aria-label="Close"]');
  check(
    !(await win.isVisible('[data-testid="panel-actions"]')),
    'closing the panel leaves only the story',
  );
  const before = await win.textContent('[data-testid=location]');
  await win.click('.g-bottom button:has-text("Travel")');
  await win.click('[data-testid="option-travel"]');
  await win.waitForFunction(
    (b) => document.querySelector('[data-testid=location]')?.textContent !== b,
    before,
  );
  check(true, 'at age 8 the character can travel within the realm');
  await win.click('.tab-panel-head button[aria-label="Close"]');
  if (shots) await win.screenshot({ path: join(shots, 'm2-play.png') });

  await win.click('text=Check save integrity');
  await win.waitForSelector('text=Replay OK');
  check(true, 'the save replays exactly from its actions');

  // Restart: the save must still be there.
  await app.close();
  const again = await electron.launch({
    args: launchArgs(),
    ...(executablePath ? { executablePath } : {}),
  });
  const w2 = await again.firstWindow();
  await w2.waitForSelector('text=Life of Ilse');
  await w2.click('text=Life of Ilse');
  await w2.waitForSelector('[data-testid=age] >> text=8');
  check(true, 'the save survives a restart');
  await again.close();
} catch (err) {
  const w = await app.firstWindow().catch(() => null);
  if (w) await w.screenshot({ path: join(shots ?? tmpdir(), 'e2e-failure.png') }).catch(() => {});
  throw err;
} finally {
  await app.close().catch(() => {});
  rmSync(userData, { recursive: true, force: true });
}
console.log('E2E smoke test passed');
