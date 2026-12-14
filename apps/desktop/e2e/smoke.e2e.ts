/**
 * End-to-end smoke test: launches the built Electron app with a fresh data
 * folder, creates a life, takes actions, asks the mock AI and checks replay.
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

const app = await electron.launch({
  args: launchArgs(),
  ...(executablePath ? { executablePath } : {}),
  env: { ...process.env, ANTHROPIC_API_KEY: '' },
});
try {
  const win = await app.firstWindow();
  await win.waitForSelector('text=THE HOLLOW AGE');
  check(await win.isVisible('text=Placeholder lore.'), 'placeholder lore banner is shown');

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

  await win.fill('input[placeholder="Character name"]', 'Ilse');
  await win.click('button:has-text("Create")');
  await win.waitForSelector('text=Ilse is born.');
  check(true, 'a new life is created and saved');

  await win.click('button:has-text("Train body")');
  await win.waitForSelector('text=Months left 9');
  check(true, 'training uses 3 of the 12 months');

  await win.click('button:has-text("Rest")');
  await win.click('button:has-text("Age up")');
  await win.waitForSelector('text=Age 1');
  check(await win.isVisible('text=Months left 12'), 'age up starts a new year with 12 months');

  await win.click('button:has-text("Ask for an omen")');
  await win.waitForSelector('text=mock');
  check(await win.isVisible('text=AI calls'), 'the mock AI answers and the call is logged');

  await win.click('button:has-text("Verify replay")');
  await win.waitForSelector('text=Replay check passed: 3 actions');
  check(true, 'the save replays exactly from its actions');

  if (shots) await win.screenshot({ path: join(shots, 'm1-foundation-check.png') });

  // Restart: the save must still be there.
  await app.close();
  const again = await electron.launch({
    args: launchArgs(),
    ...(executablePath ? { executablePath } : {}),
  });
  const w2 = await again.firstWindow();
  await w2.waitForSelector('text=Life of Ilse');
  check(true, 'the save survives a restart');
  await again.close();
} finally {
  await app.close().catch(() => {});
  rmSync(userData, { recursive: true, force: true });
}
console.log('E2E smoke test passed');
