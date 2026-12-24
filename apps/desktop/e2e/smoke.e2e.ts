/**
 * End-to-end smoke test: launches the built Electron app with a fresh data
 * folder, creates a life, plays a few years with the mock AI and checks replay.
 * Run with `pnpm --filter @hollow/desktop e2e` after `pnpm build`.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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

/** Stands in for the ChatGPT service: every reply is cut off unless `writes` is on. */
const fake = { writes: false, waitMs: 0, limits: [] as number[] };
const fakeAi = createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    const limit = (JSON.parse(body) as { max_completion_tokens: number }).max_completion_tokens;
    fake.limits.push(limit);
    const text = 'A story at last.';
    res.setHeader('content-type', 'application/json');
    const send = (reply: string) => void setTimeout(() => res.end(reply), fake.waitMs);
    send(
      JSON.stringify({
        choices: [
          {
            finish_reason: fake.writes ? 'stop' : 'length',
            message: {
              role: 'assistant',
              content: fake.writes
                ? JSON.stringify({ story: text, narration: text, mood: 'quiet', suggestions: [] })
                : '',
            },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: fake.writes ? 10 : limit },
      }),
    );
  });
});
await new Promise<void>((done) => fakeAi.listen(0, '127.0.0.1', done));

const noKeys = { ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', DEEPSEEK_API_KEY: '' };
const app = await electron.launch({
  args: launchArgs(),
  ...(executablePath ? { executablePath } : {}),
  env: { ...process.env, ...noKeys },
});
try {
  const win = await app.firstWindow();
  // Optional window size for screenshots, e.g. E2E_SIZE=1920x1080 to compare with a concept.
  const size = process.env.E2E_SIZE?.split('x').map(Number);
  if (size?.length === 2)
    await app.evaluate(({ BrowserWindow }, [w, h]) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(w!, h!);
    }, size);
  win.on('pageerror', (e) => console.error(`page error: ${e.message}`));
  win.on('console', (m) => {
    if (m.type() === 'error') console.error(`console: ${m.text()}`);
  });
  await win.waitForSelector('[data-testid=title-screen]');
  // The main menu (D79): Dave's Ashfall video loops muted over its still.
  const video = await win.$eval('[data-testid=title-video]', (v) => {
    const el = v as HTMLVideoElement;
    return { loop: el.loop, muted: el.muted, poster: el.poster, src: el.currentSrc || el.src };
  });
  check(video.loop && video.muted, 'the menu video loops with no sound');
  check(
    video.poster.includes('menu-ashfall-still'),
    'the menu video shows its still while loading',
  );
  check(video.src.includes('menu-ashfall'), 'the menu plays the Ashfall video');
  await win.waitForFunction(
    () => {
      const v = document.querySelector('[data-testid=title-video]') as HTMLVideoElement | null;
      return v !== null && v.readyState >= 2 && v.error === null;
    },
    undefined,
    { timeout: 10_000 },
  );
  check(true, 'the menu video loads and plays');
  const menu = async () =>
    (await win.locator('nav[aria-label="Main menu"] button').allTextContents()).join(',');
  check(
    (await menu()) === 'New Game,Settings,Quit',
    'with no saves the menu is New Game, Settings, Quit',
  );
  check(
    await win.evaluate(() => document.activeElement?.textContent === 'New Game'),
    'the first menu button has keyboard focus',
  );
  await win.keyboard.press('ArrowDown');
  check(
    await win.isVisible('nav[aria-label="Main menu"] button.active:has-text("Settings")'),
    'the arrow keys move the gold diamond',
  );
  await win.keyboard.press('ArrowUp');
  if (shots) await win.screenshot({ path: join(shots, 'main-menu.png') });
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
  check(await win.isVisible('[data-testid=ai-models-off]'), 'no model picker without a service');
  // Menu music (D76): 45% by default, and the setting is saved.
  check((await win.inputValue('#music-volume')) === '45', 'menu music starts at 45%');
  // The box is controlled by the saved setting, so it ticks once the save comes back.
  const mute = 'input[aria-label="Mute music"]';
  await win.click(mute);
  await win.waitForSelector(mute + ':checked');
  check(
    (await win.evaluate(() => window.hollow.status())).music.muted,
    'muting the music is saved',
  );
  check(await win.isDisabled('#music-volume'), 'muting greys out the music slider');
  await win.click(mute);
  await win.waitForSelector(mute + ':not(:checked)');
  if (shots) await win.screenshot({ path: join(shots, 'm2-settings.png') });
  await win.click('button:has-text("Close")');

  // Character creation.
  await win.click('nav[aria-label="Main menu"] button:has-text("New Game")');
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
  // Attribute tooltips (Dave, 2026-12-17): hovering an attribute says what uses it.
  await win.hover('[data-testid=attr-tip-strength]');
  const tip = (await win.textContent('.attr-tip')) ?? '';
  check(
    /Physical power\./.test(tip) &&
      /Warrior/.test(tip) &&
      /Train:/.test(tip) &&
      /roll bonus \+\d/.test(tip),
    'hovering Strength at creation shows its description, paths, rules and roll bonus',
  );
  if (shots) await win.screenshot({ path: join(shots, 'attr-tip-creation.png') });
  await win.mouse.move(0, 0);
  check(!(await win.isVisible('.attr-tip')), 'the tooltip closes when the mouse leaves');
  // Seed traits (D73): choose 2; a third is ignored.
  await win.click('[data-testid=seed-curious]');
  await win.click('[data-testid=seed-stubborn]');
  await win.click('[data-testid=seed-hungry]');
  check(
    (await win.textContent('[data-testid=seeds-left]')) === '0 left',
    'exactly 2 seeds are chosen',
  );
  if (shots) await win.screenshot({ path: join(shots, 'm2-new-life.png') });
  // "Answer questions" (D73): five questions, then the omen.
  await win.click('[data-testid=seed-mode-questions]');
  await win.click('[data-testid=questions-begin]');
  for (let i = 1; i <= 5; i++) {
    await win.waitForSelector(`text=Question ${i} of 5`);
    await win.fill('textarea[aria-label="Your answer"]', 'I want to learn every secret.');
    await win.click('[data-testid=questions-next]');
  }
  await win.waitForSelector('[data-testid=omen]');
  check(
    ((await win.textContent('[data-testid=omen]')) ?? '').includes('Curious'),
    'answering the seer picks seeds and speaks an omen',
  );
  if (shots) await win.screenshot({ path: join(shots, 'm2-new-life-questions.png') });
  await win.click('button:has-text("Describe it")');
  await win.fill('textarea[aria-label="Describe your life"]', 'I want to roam the world.');
  await win.click('[data-testid=read-fate]');
  await win.waitForSelector('[data-testid=omen]');
  check(
    ((await win.textContent('[data-testid=omen]')) ?? '').includes('Restless'),
    'describing the life picks seeds and speaks an omen',
  );
  if (shots) await win.screenshot({ path: join(shots, 'm2-new-life-omen.png') });
  await win.click('button:has-text("Be born")');
  // The dialogue box shows only the current moment (game-style play screen, step 1).
  await win.waitForSelector('[data-testid=dialogue] >> text=Ilse is born in');
  await win.waitForSelector('[data-testid=dialogue] >> text=[Mock narration]');
  check(
    await win.isVisible('[data-testid=location] >> text=Valdren'),
    'born in a village of the chosen realm',
  );
  check(
    !(await win.isVisible('[data-testid="option-rest"]')),
    'the story panel starts clean, with no action cards',
  );
  // The game-style play screen (D81): place art, the player's portrait, the icon rail.
  check(
    (await win.getAttribute('[data-testid=place-art]', 'style'))?.includes('url(') ?? false,
    "the place's picture fills the screen",
  );
  check(await win.isVisible('[data-testid=player-portrait]'), 'the player portrait shows top left');
  await win.click('[data-testid=rail-actions]');
  await win.waitForSelector('[data-testid="panel-actions"]');
  check(true, 'the Actions tab opens the action panel');
  check(await win.isVisible('text=Odd jobs is possible from age 8'), 'a baby cannot work');
  await win.click('[data-testid=rail-character]');
  await win.waitForSelector('[data-testid=window-character]');
  check(
    /\(.+\)/.test((await win.textContent('[data-testid=bloodline]')) ?? ''),
    'the character is born with a bloodline',
  );
  check(
    ((await win.textContent('[data-testid=seeds]')) ?? '').includes('Restless'),
    'the character panel shows the seeds from the omen',
  );
  await win.click('[data-testid=window-character] button[aria-label="Close"]');
  // Opening a window closes the Actions panel (one overlay at a time): open it again.
  await win.click('[data-testid=rail-actions]');

  await win.click('[data-testid="option-rest"]');
  await win.waitForSelector('[data-testid=months] >> text=11');
  check(true, 'resting uses 1 of the 12 months');

  /** Lets the year pass, confirming the warning when this year's choice or scene is unfinished. */
  const ageUp = async () => {
    // A warning comes first when this year's path is unchosen or its scene unfinished.
    const warn =
      (await win.isVisible('[data-testid=open-year-card]')) ||
      (await win.isVisible('[data-testid=scene-bar]'));
    await win.click('[data-testid=age-up]');
    if (warn) {
      await win.waitForSelector('[data-testid=age-warning]');
      await win.click('[data-testid=age-warning-confirm]');
    }
  };
  /** Plays the open scene to its end: one suggested reply, then the player's own words. */
  const playScene = async () => {
    let first = true;
    for (let guard = 0; guard < 8 && (await win.isVisible('[data-testid=scene-bar]')); guard++) {
      const n = (await win.$$('[data-testid=scene-reply]')).length;
      if (first) {
        // Suggestions show free odds on hover (D44).
        const hint =
          (await win.getAttribute('[data-testid=scene-suggestion] >> nth=0', 'title')) ?? '';
        check(/Success \d+%/.test(hint), 'suggested replies show their odds on hover');
        await win.click('[data-testid=scene-suggestion] >> nth=0');
        await win.waitForSelector('[data-testid=odds-card]');
        // Rethink puts the words back in the box; nothing is rolled or spent.
        const said = (await win.textContent('[data-testid=odds-card] .odds-text')) ?? '';
        await win.click('[data-testid=odds-rethink]');
        await win.waitForSelector('[data-testid=odds-card]', { state: 'detached' });
        check(
          said.includes(await win.inputValue('[data-testid=scene-input]')) &&
            (await win.$$('[data-testid=scene-reply]')).length === n,
          'Rethink puts the reply back without rolling',
        );
        await win.fill('[data-testid=scene-input]', 'I watch carefully, then act.');
        await win.click('[data-testid=scene-send]');
        await win.waitForSelector('[data-testid=odds-card]');
        const chances = await win.$$eval('[data-testid=odds-chances] .roll-pct', (els) =>
          els.map((e) => Number(/(\d+)%/.exec(e.textContent ?? '')?.[1] ?? 0)),
        );
        check(
          chances.length === 5 &&
            chances.reduce((a, b) => a + b, 0) === 100 &&
            (await win.$$('[data-testid=odds-mods] li')).length >= 1,
          'the odds card lists the modifiers and the five chances (100% in all)',
        );
        await win.waitForTimeout(400);
        if (shots) await win.screenshot({ path: join(shots, 'm2-odds-card.png') });
        await win.click('[data-testid=odds-roll]');
        // The roll window (D88): the die tumbles, lands on the engine's face, its row lights up.
        await win.waitForSelector('[data-testid=roll-result]');
        const face = Number(await win.textContent('[data-testid=roll-face]'));
        const lit = await win.$$('[data-testid=odds-chances] .roll-row.hit');
        const sum = (await win.textContent('[data-testid=roll-result] .roll-sum')) ?? '';
        check(
          face >= 1 && face <= 20 && lit.length === 1 && sum.startsWith(`${face} `),
          'the roll window lands on the rolled face and lights up its outcome',
        );
        await win.waitForTimeout(400);
        if (shots) await win.screenshot({ path: join(shots, 'm2-roll-result.png') });
        await win.click('[data-testid=roll-continue]');
        await win.waitForSelector('[data-testid=roll-window]', { state: 'detached' });
      } else {
        await win.fill('[data-testid=scene-input]', 'I watch carefully, then act.');
        await win.click('[data-testid=scene-send]');
        await win.waitForSelector('[data-testid=odds-card]');
        await win.click('[data-testid=odds-roll]');
        await win.click('[data-testid=roll-continue]');
      }
      first = false;
      await win.waitForFunction(
        (k) => document.querySelectorAll('[data-testid=scene-reply]').length > k,
        n,
      );
      await win.waitForTimeout(100);
    }
  };
  const nextYear = async (age: number) => {
    await ageUp();
    await win.waitForSelector(`[data-testid=age] >> text=${age}`);
    if (age >= 3) {
      await win.waitForSelector('[data-testid=year-card]');
      await win.click('[data-testid=yc-later]');
      await win.waitForSelector('[data-testid=year-card]', { state: 'detached' });
    }
  };
  check(!(await win.isVisible('[data-testid=year-card]')), 'no year card for a baby');
  check(
    ((await win.textContent('[data-testid=age-up]')) ?? '').includes('LET THE YEAR PASS'),
    'the small "Let the year pass" button replaces Age Up',
  );
  // Years pass naturally (Dave, 2026-12-17): the last month ends the year, after a warning.
  for (let left = 10; left >= 1; left--) {
    await win.click('[data-testid="option-rest"]');
    await win.waitForSelector(`[data-testid=months] >> text=${left}`);
  }
  await win.click('[data-testid="option-rest"]');
  await win.waitForSelector('[data-testid=age-warning]');
  check(
    /ends your year/.test((await win.textContent('[data-testid=age-warning]')) ?? ''),
    'an action that spends the last month warns that it ends the year',
  );
  await win.click('[data-testid=age-warning-confirm]');
  await win.waitForSelector('[data-testid=age] >> text=1');
  await win.waitForSelector('[data-testid=months] >> text=12');
  check(true, 'spending the last month ends the year on its own');
  // Carry-over (D84): an action longer than the months left runs into next year.
  const season = '[data-testid="option-rest:quiet_season"]';
  await win.click('[data-testid="option-rest"]');
  await win.waitForSelector('[data-testid=months] >> text=11');
  for (const left of [8, 5, 2]) {
    await win.click(season);
    await win.waitForSelector(`[data-testid=months] >> text=${left}`);
  }
  check(
    /1 into next year/.test(
      (await win.textContent(`.choice:has(${season}) [data-testid=carries]`)) ?? '',
    ),
    'an action longer than the months left shows how far it runs into next year',
  );
  await win.click(season);
  await win.waitForSelector('[data-testid=age-warning]');
  check(
    /runs 1 month into next year and ends your year/.test(
      (await win.textContent('[data-testid=age-warning]')) ?? '',
    ),
    'the warning says the action runs into next year',
  );
  await win.click('[data-testid=age-warning-confirm]');
  await win.waitForSelector('[data-testid=age] >> text=2');
  await win.waitForSelector('[data-testid=months] >> text=11');
  check(
    /went to finishing what you started: A quiet season/.test(
      (await win.getAttribute('[data-testid=months-box]', 'title')) ?? '',
    ),
    'the new year starts with the carried month already taken',
  );
  await ageUp();
  await win.waitForSelector('[data-testid=age] >> text=3');
  await win.waitForSelector('[data-testid=year-card]');
  const cardOptions = await win.$$('[data-testid=year-card] .yc-option');
  check(
    cardOptions.length === 6,
    `the year card opens when the year passes, full at age 3 (${cardOptions.length} options at age 3)`,
  );
  check(
    (await win.$$('[data-testid=year-card] .yc-option.wild')).length <= 1,
    'at most one wildcard on the card',
  );
  // Every option shows its scene size under its name; the wildcard says so (Dave's playtest).
  const subs = await win.$$eval('[data-testid=year-card] .yc-option', (els) =>
    els.map((e) => ({
      wild: e.classList.contains('wild'),
      sub: e.querySelector('[data-testid=yc-sub]')?.textContent ?? '',
    })),
  );
  check(
    subs.every((x) => /(Quick, plays itself|One moment|A few moments|A whole story)$/.test(x.sub)),
    'every year option shows its scene size under its name',
  );
  check(
    subs.every((x) => x.wild === x.sub.startsWith('A different road')),
    'only the wildcard is marked as a different road',
  );
  await win.waitForTimeout(400);
  if (shots) await win.screenshot({ path: join(shots, 'm2-year-card.png') });
  await win.click('[data-testid=yc-later]');
  check(
    await win.isVisible('[data-testid=open-year-card]'),
    'Decide later closes the card and leaves a button to reopen it',
  );
  await win.click('[data-testid=open-year-card]');
  // An instant year plays itself (D46). Toddler cards are often all instant, so play
  // instant years until a card offers a scene, then test the scene there.
  let now = 3;
  const SCENE = '[data-testid=year-card] .yc-option:not([data-size=instant])';
  let sawInstant = false;
  while ((await win.$$(SCENE)).length === 0 && now < 8) {
    await win.click('[data-testid=year-card] .yc-option >> nth=0');
    await win.waitForSelector('[data-testid=year-card]', { state: 'detached' });
    if (!sawInstant) {
      await win.waitForSelector('[data-testid=dialogue] >> text=This year:');
      await win.waitForTimeout(300);
      // A 1-in-10 twist can turn it into a scene; otherwise there is nothing to answer.
      if (!(await win.isVisible('[data-testid=scene-bar]'))) {
        check(true, 'an instant year plays itself, with no reply needed');
        sawInstant = true;
      }
    }
    if (await win.isVisible('[data-testid=scene-bar]')) await playScene(); // a twist
    await ageUp();
    now += 1;
    await win.waitForSelector(`[data-testid=age] >> text=${now}`);
    await win.waitForSelector('[data-testid=year-card]');
  }
  // Reward icons (D56): never on an instant year; each one explains itself on hover.
  check(
    (await win.$$('.yc-option[data-size=instant] [data-testid=yc-rewards]')).length === 0,
    'instant years show no reward icons',
  );
  for (const el of await win.$$('[data-testid=yc-rewards] .yc-reward'))
    check(((await el.getAttribute('title')) ?? '').length > 0, 'a reward icon has hover text');
  if (shots) {
    await win.waitForTimeout(600); // let the card finish fading in
    await win.screenshot({ path: join(shots, 'm2-reward-icons.png') });
  }
  await win.click(`${SCENE} >> nth=0`);
  await win.waitForSelector('[data-testid=year-card]', { state: 'detached' });
  check(
    await win.isVisible('[data-testid=dialogue] >> text=This year:'),
    'the pick is written into the story',
  );
  await win.waitForSelector('[data-testid=scene-bar]');
  check(
    (await win.$$('[data-testid=scene-suggestion]')).length >= 2,
    'the pick opens its scene, with suggested replies',
  );
  await win.waitForSelector('[data-testid=scene-suggestion] .ctag');
  check(
    /^(SAFE|\d+%)$/.test(
      (await win.textContent('[data-testid=scene-suggestion] .ctag >> nth=1'))?.trim() ?? '',
    ),
    'each reply button shows its attribute and SAFE or the chance of success',
  );
  check(await win.isVisible('[data-testid=speaker-portrait]'), 'a scene shows a villager portrait');
  await win.waitForTimeout(600);
  if (shots) await win.screenshot({ path: join(shots, 'play-scene-choices.png') });
  check(
    !(await win.isVisible('[data-testid=dialogue] >> text=Ilse is born in')),
    'the dialogue box shows only the current moment',
  );
  await win.click('[data-testid=open-chronicle]');
  check(
    await win.isVisible('[data-testid=chronicle] >> text=Ilse is born in'),
    'the Chronicle opens with the whole story so far',
  );
  await win.click('[data-testid=chronicle] button[aria-label="Close"]');
  check(!(await win.isVisible('[data-testid=chronicle]')), 'the Chronicle closes again');
  check(
    await win.isEnabled('[data-testid=scene-input]'),
    'the player can answer in their own words',
  );
  await win.click('[data-testid=age-up]');
  await win.waitForSelector('[data-testid=age-warning]');
  check(
    /scene this year isn't finished/.test(
      (await win.textContent('[data-testid=age-warning]')) ?? '',
    ),
    'Letting the year pass warns while the scene is unfinished',
  );
  await win.click('[data-testid=age-warning-back]');
  await playScene();
  check(!(await win.isVisible('[data-testid=scene-bar]')), 'the scene ends after its last beat');
  await win.click('[data-testid=rail-inventory]');
  await win.waitForSelector('[data-testid=belongings]');
  {
    const inv = (await win.textContent('[data-testid=belongings]')) ?? '';
    check(
      /Carried[\s\S]*Places found/.test(inv) && !/Leads|Knowledge/.test(inv),
      'the Inventory tab shows what you carry and places found; leads and knowledge are in the Journal',
    );
  }
  await win.waitForTimeout(300);
  if (shots) await win.screenshot({ path: join(shots, 'm2-inventory.png') });
  await win.click('[data-testid=rail-inventory]');
  check(
    /disaster|failure|mixed|success|triumph/.test(
      (await win.textContent('[data-testid=scene-reply] >> nth=0')) ?? '',
    ),
    "each reply shows the beat's result",
  );
  check(
    /[+\u2212]\d/.test((await win.textContent('[data-testid=reply-mods] >> nth=0')) ?? ''),
    'each reply lists the modifiers it was rolled with',
  );
  check(
    (await win.$$('[data-testid=pick-facts]')).length >= 2,
    "the scene's outcome is written into the story",
  );
  if (shots) await win.screenshot({ path: join(shots, 'm2-scene.png') });
  check(
    await win.isVisible('[data-testid=months] >> text=12'),
    'the pick and its scene use none of the 12 months',
  );
  check(!(await win.isVisible('[data-testid=open-year-card]')), 'only one pick per year');
  await win.click('[data-testid=rail-character]');
  check(
    /rank [0-9]/.test((await win.textContent('[data-testid=paths]')) ?? ''),
    'the chosen path shows its rank on the character panel',
  );
  await win.hover('[data-testid=attr-tip-vitality]');
  check(
    /Ageing:/.test((await win.textContent('.attr-tip')) ?? ''),
    'hovering Vitality in Core Stats shows that it slows ageing',
  );
  await win.waitForTimeout(300);
  if (shots) await win.screenshot({ path: join(shots, 'attr-tip-play.png') });
  await win.mouse.move(0, 0);
  await win.click('[data-testid=rail-character]');
  await win.click('[data-testid=rail-actions]');
  check(
    /Rest[\s\S]*Work[\s\S]*Train/.test(
      (await win.textContent('[data-testid=panel-actions]')) ?? '',
    ),
    'the Actions tab groups its ways under Rest, Work and Train',
  );
  check(
    await win.isDisabled('[data-testid="option-train-drill"]'),
    `drilling hard is still closed at age ${now}`,
  );
  await win.click('[data-testid="option-train-practise"]');
  await win.waitForSelector('[data-testid=months] >> text=11');
  check(true, `practice is open at age ${now} and uses 1 month`);

  for (let age = now + 1; age <= 8; age++) await nextYear(age);
  if (shots) await win.screenshot({ path: join(shots, 'm2-actions-open.png') });
  await win.click('.tab-panel-head button[aria-label="Close"]');
  check(
    !(await win.isVisible('[data-testid="panel-actions"]')),
    'closing the panel leaves only the story',
  );
  const before = await win.textContent('[data-testid=location]');
  await win.click('[data-testid=rail-travel]');
  await win.click('[data-testid="option-travel"]');
  await win.waitForFunction(
    (b) => document.querySelector('[data-testid=location]')?.textContent !== b,
    before,
  );
  check(true, 'at age 8 the character can travel within the realm');
  await win.click('.tab-panel-head button[aria-label="Close"]');
  // Custom free-text actions (D75): outside a scene the box still works.
  check(await win.isEnabled('[data-testid=scene-input]'), 'the box works outside a scene');
  await win.fill('[data-testid=scene-input]', 'I rest at home');
  await win.click('[data-testid=scene-send]');
  await win.waitForSelector('[data-testid=custom-card]');
  check(
    (await win.textContent('[data-testid=custom-label]')) === 'Rest',
    'typed words that match a button are read as that action',
  );
  await win.click('[data-testid=custom-do]');
  await win.waitForSelector('[data-testid=custom-card]', { state: 'detached' });
  await win.waitForSelector('[data-testid=custom-read] >> text=Read as: Rest', {
    state: 'attached',
  });
  check(true, 'the typed action is done and shown in the story with what it was read as');
  await win.fill(
    '[data-testid=scene-input]',
    'I spend the season gathering herbs to sell, as I promised Mira',
  );
  await win.click('[data-testid=scene-send]');
  await win.waitForSelector('[data-testid=custom-card][data-kind=deed]');
  check(
    (await win.isVisible('[data-testid=custom-card] [data-testid=odds-chances]')) &&
      (await win.isVisible('[data-testid=custom-caps]')),
    'an own deed shows its odds and the most it can give or take',
  );
  await win.waitForTimeout(400);
  if (shots) await win.screenshot({ path: join(shots, 'm2-own-deed.png') });
  await win.click('[data-testid=odds-rethink]');
  await win.waitForSelector('[data-testid=custom-card]', { state: 'detached' });
  check(
    (await win.inputValue('[data-testid=scene-input]')).includes('gathering herbs'),
    'Change puts the words back in the box without doing anything',
  );
  await win.click('[data-testid=scene-send]');
  await win.waitForSelector('[data-testid=custom-card][data-kind=deed]');
  await win.click('[data-testid=odds-roll]');
  await win.click('[data-testid=roll-continue]');
  await win.waitForSelector('[data-testid=custom-read] >> text=Own deed, a season', {
    state: 'attached',
  });
  check(true, 'an own deed is rolled and told in the story');
  // Open story threads (D91): the deed's promise is written in the Journal.
  await win.click('[data-testid=rail-journal]');
  await win.waitForSelector('[data-testid=window-journal] [data-testid=journal-row-t1]');
  check(
    /Promise/.test((await win.textContent('[data-testid=journal-detail]')) ?? ''),
    'a promise made in a deed shows in the Journal',
  );
  await win.click('[data-testid=journal-filter-closed]');
  await win.waitForSelector('[data-testid=journal-empty]');
  check(true, 'the Journal filters by kind and closed threads');
  await win.click('[data-testid=journal-filter-all]');
  await win.waitForTimeout(300);
  if (shots) await win.screenshot({ path: join(shots, 'm2-journal.png') });
  // Leads and knowledge moved here from the inventory (D98).
  await win.click('[data-testid=journal-section-leads]');
  await win.waitForSelector(
    '[data-testid=window-journal] :is([data-testid^=journal-lead-], [data-testid=journal-empty])',
  );
  await win.click('[data-testid=journal-section-knowledge]');
  await win.waitForSelector(
    '[data-testid=window-journal] :is([data-testid^=journal-lore-row-], [data-testid=journal-empty])',
  );
  check(true, 'the Journal shows leads and knowledge in their own sections');
  if (shots) await win.screenshot({ path: join(shots, 'm2-journal-knowledge.png') });
  await win.click('[data-testid=journal-section-threads]');
  await win.keyboard.press('Escape');
  await win.waitForSelector('[data-testid=window-journal]', { state: 'detached' });
  check(true, 'Escape closes the Journal');
  await win.fill('[data-testid=scene-input]', 'I take out my phone and film it');
  await win.click('[data-testid=scene-send]');
  await win.waitForSelector('[data-testid=custom-card][data-kind=refused]');
  check(
    !(await win.isVisible('[data-testid=custom-do]')),
    'the impossible is refused and cannot be done',
  );
  await win.click('[data-testid=custom-change]');
  await win.fill('[data-testid=scene-input]', '');
  // Roll only for what needs it (Dave): an ordinary act just happens, with no card.
  await win.fill('[data-testid=scene-input]', 'I walk up to a girl in the village and talk to her');
  await win.click('[data-testid=scene-send]');
  await win.waitForSelector('[data-testid=custom-read] >> nth=2', { state: 'attached' });
  check(
    !(await win.isVisible('[data-testid=custom-card]')) &&
      /no roll needed/.test((await win.textContent('[data-testid=scene-reply] >> nth=-1')) ?? ''),
    'an ordinary act just happens, with no roll and no card',
  );
  // A talk stays one moment (Dave): an answer costs no months and needs no card.
  const monthsBefore = await win.textContent('[data-testid=months]');
  await win.fill('[data-testid=scene-input]', 'no im all alone now you can come over');
  await win.click('[data-testid=scene-send]');
  await win.waitForSelector('[data-testid=custom-read] >> text=In the same moment', {
    state: 'attached',
  });
  check(
    (await win.textContent('[data-testid=months]')) === monthsBefore,
    'an answer in the same moment costs no months',
  );
  if (shots) await win.screenshot({ path: join(shots, 'm2-play.png') });

  // A teenager in a village sees a full card: 5 matches and a wildcard.
  let scenes = 0;
  let teenShot = false;
  for (let age = 9; age <= 15; age++) {
    await ageUp();
    await win.waitForSelector(`[data-testid=age] >> text=${age}`);
    await win.waitForSelector('[data-testid=year-card]');
    // A card of only instant years plays itself: take one and move on.
    const hasScene = (await win.$$(SCENE)).length > 0;
    if (shots && !teenShot && (await win.$$('[data-testid=yc-rewards]')).length > 0) {
      await win.waitForTimeout(600);
      await win.screenshot({ path: join(shots, 'm2-reward-icons-teen.png') });
      teenShot = true;
    }
    await win.click(hasScene ? `${SCENE} >> nth=0` : '[data-testid=year-card] .yc-option >> nth=0');
    await win.waitForSelector('[data-testid=year-card]', { state: 'detached' });
    if (!hasScene) {
      await win.waitForTimeout(300);
      if (await win.isVisible('[data-testid=scene-leave]')) {
        await win.click('[data-testid=scene-leave]');
        await win.waitForSelector('[data-testid=scene-bar]', { state: 'detached' });
      }
      continue;
    }
    await win.waitForSelector('[data-testid=scene-bar]');
    scenes += 1;
    if (scenes === 1) await playScene();
    else if (scenes === 2) {
      // "Always roll at once" skips the odds card (D44).
      const setRollAtOnce = async (on: boolean) => {
        await win.click('button[aria-label="Settings"]');
        await win.waitForSelector('[data-testid=roll-at-once]');
        const box = '[data-testid=roll-at-once] input';
        if ((await win.isChecked(box)) !== on) await win.click(box);
        await win.waitForFunction(
          (want) =>
            (document.querySelector('[data-testid=roll-at-once] input') as HTMLInputElement | null)
              ?.checked === want,
          on,
        );
        await win.click('button:has-text("Close")');
      };
      await setRollAtOnce(true);
      const n = (await win.$$('[data-testid=scene-reply]')).length;
      await win.fill('[data-testid=scene-input]', 'I keep my head down and work.');
      await win.click('[data-testid=scene-send]');
      await win.waitForFunction(
        (k) => document.querySelectorAll('[data-testid=scene-reply]').length > k,
        n,
      );
      check(
        !(await win.isVisible('[data-testid=odds-card]')),
        'with "Always roll at once" the reply rolls without the odds card',
      );
      await setRollAtOnce(false);
      if (await win.isVisible('[data-testid=scene-leave]')) {
        await win.click('[data-testid=scene-leave]');
        await win.waitForSelector('[data-testid=scene-bar]', { state: 'detached' });
      }
    } else {
      await win.click('[data-testid=scene-leave]');
      await win.waitForSelector('[data-testid=scene-bar]', { state: 'detached' });
    }
  }
  check(scenes >= 2, `scenes can be played or walked away from, year after year (${scenes})`);
  // Skipping the choice: letting the year pass warns, and going back reopens the card.
  await win.click('[data-testid=age-up]');
  await win.waitForSelector('[data-testid=age] >> text=16');
  await win.waitForSelector('[data-testid=year-card]');
  await win.click('[data-testid=yc-later]');
  await win.click('[data-testid=age-up]');
  await win.waitForSelector('[data-testid=age-warning]');
  check(
    /haven't chosen/.test((await win.textContent('[data-testid=age-warning]')) ?? ''),
    "Letting the year pass warns when this year's path is not chosen",
  );
  await win.click('[data-testid=age-warning-back]');
  await win.waitForSelector('[data-testid=year-card]');
  check(true, 'going back reopens the year card');
  const full = await win.$$('[data-testid=year-card] .yc-option');
  check(full.length === 6, `at 16 the card shows 6 options (${full.length})`);
  check(
    (await win.$$('[data-testid=year-card] .yc-option.wild')).length === 1,
    'one of them is the wildcard',
  );
  await win.waitForTimeout(400);
  if (shots) await win.screenshot({ path: join(shots, 'm2-year-card-16.png') });
  await win.click('[data-testid=yc-later]');
  if (shots) await win.screenshot({ path: join(shots, 'm2-play-16.png') });

  // Debug panel (D63): F9 opens it in playtest builds; a new age skips quiet years.
  await win.keyboard.press('F9');
  await win.waitForSelector('[data-testid=debug-panel]');
  check(true, 'F9 opens the debug panel');
  await win.fill('[data-testid=dbg-age]', '18');
  await win.click('[data-testid=dbg-set-age]');
  await win.waitForSelector('[data-testid=age] >> text=18');
  await win.waitForSelector('[data-testid=year-card]');
  check(true, 'setting the age skips to 18 and opens that year card');
  await win.click('[data-testid=dbg-reveal]');
  await win.waitForSelector('[data-testid=yc-debug]');
  check(true, 'reveal mode shows option ids and scores on the card');
  // The event log section (death and epitaph step 1): every line with its importance.
  await win.waitForSelector('[data-testid=dbg-log] li');
  await win.selectOption('[data-testid=dbg-log-min]', '5');
  const strong = await win.locator('[data-testid=dbg-log] li').allTextContents();
  check(
    strong.length > 0 && strong.every((l) => Number(l.match(/^\d+/)?.[0]) >= 5),
    'the debug event log filters lines by importance',
  );
  await win.selectOption('[data-testid=dbg-log-min]', '1');
  // Scene closer (D85): finished scenes are remembered, shown only in the debug panel.
  await win.waitForSelector('[data-testid=dbg-memories] li');
  const mem = (await win.textContent('[data-testid=dbg-memory-0]')) ?? '';
  check(
    /closer|fallback|plain/.test(mem),
    'the debug panel lists what finished scenes left behind',
  );
  check(
    !(await win.evaluate(() => {
      const all = document.body.innerText;
      const dbg = document.querySelector('[data-testid=debug-panel]')?.textContent ?? '';
      return all.split('[Mock memory]').length - 1 > dbg.split('[Mock memory]').length - 1;
    })),
    'memories stay hidden from the player',
  );
  // Death (D67): a frail body dies of age when the next year passes, and the life ends for good.
  await win.click('[data-testid=rail-character]');
  await win.waitForSelector('[data-testid=body-condition]');
  check(true, 'the character panel shows the body condition');
  await win.fill('[data-testid=dbg-bodyAge]', '150');
  await win.click('[data-testid=dbg-set-body]');
  await win.waitForSelector('[data-testid=body-condition] >> text=Dying');
  check(true, 'a frail body shows as Dying');
  await win.keyboard.press('Escape');
  check(!(await win.isVisible('[data-testid=window-character]')), 'Escape closes the window');
  await win.waitForTimeout(300);
  if (shots) await win.screenshot({ path: join(shots, 'debug-panel.png') });
  // The debug panel sits over the year's choices on the right: close it first.
  await win.keyboard.press('F9');
  await win.waitForSelector('[data-testid=debug-panel]', { state: 'detached' });
  check(true, 'F9 closes the debug panel');
  await win.click('[data-testid=yc-later]');

  await win.click('[data-testid=age-up]');
  await win.waitForSelector('[data-testid=age-warning]');
  await win.click('[data-testid=age-warning-confirm]');
  // The last moment (D70): how to meet death, and last words.
  await win.waitForSelector('[data-testid=last-moment]');
  check(true, 'Letting the year pass with a dying body opens the last moment');
  if (shots) await win.screenshot({ path: join(shots, 'last-moment.png') });
  await win.fill('[data-testid=last-words]', 'Tell them I tried.');
  await win.click('[data-testid=facing-defiant]');
  await win.waitForSelector('[data-testid=death-screen] [data-testid=epitaph]');
  check(true, 'the death screen shows the epitaph');
  await win.waitForSelector('[data-testid=headstone] >> text=Tell them I tried.');
  await win.waitForSelector('[data-testid=headstone] >> text=Died of old age');
  check(true, 'the headstone shows the cause and the last words');
  check(
    (await win.locator('[data-testid=epitaph]').textContent())?.includes('did not go quietly') ??
      false,
    'the epitaph reflects how the character met death',
  );
  if (shots) await win.screenshot({ path: join(shots, 'death.png') });
  await win.click('[data-testid=death-log]');
  await win.waitForSelector('[data-testid=death-screen]', { state: 'detached' });
  await win.waitForSelector('[data-testid=window-log]');
  await win.click('[data-testid=rail-character]');
  await win.waitForSelector('[data-testid=death-record] >> text=Died of old age');
  await win.waitForSelector('[data-testid=age-up] >> text=EPITAPH');
  check(true, 'the life log can be read after death, and the epitaph reopened');

  await win.click('[data-testid=rail-log]');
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
  await w2.waitForSelector('[data-testid=title-screen]');
  check(
    (await w2.locator('nav[aria-label="Main menu"] button').allTextContents()).join(',') ===
      'Continue,New Game,Settings,Quit',
    'with a save the menu starts with Continue',
  );
  await w2.click('button:has-text("Continue")');
  await w2.waitForSelector('[data-testid=title-saves]');
  const ilse = w2.locator('[data-testid=title-saves] li:has-text("Ilse")');
  check(
    (await ilse.textContent())?.includes('ended') ?? false,
    'Continue lists the saved lives, this one as ended',
  );
  if (shots) await w2.screenshot({ path: join(shots, 'main-menu-saves.png') });
  await w2.keyboard.press('Escape');
  await w2.waitForSelector('nav[aria-label="Main menu"]');
  check(true, 'Escape goes back from the saves to the menu');
  /** Makes one game call fail, as a damaged save does, until it is mended. */
  const breakCall = (name: string, broken: boolean) =>
    again.evaluate(
      ({ ipcMain }, [channel, on]) => {
        type Handler = (...a: unknown[]) => unknown;
        const g = globalThis as unknown as { real?: Record<string, Handler> };
        const all = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })
          ._invokeHandlers;
        g.real ??= {};
        g.real[channel] ??= all.get(channel)!;
        // No named function here: tsx would wrap it in a helper the app doesn't have.
        all.set(
          channel,
          on ? () => Promise.reject(new Error('this save is damaged')) : g.real[channel],
        );
      },
      [`hollow:${name}`, broken] as [string, boolean],
    );
  await breakCall('load', true);
  await w2.click('button:has-text("Continue")');
  await ilse.locator('.title-save').click();
  await w2.waitForSelector('[data-testid=load-failed] >> text=this save is damaged');
  check(true, 'a life that cannot be opened says why instead of loading forever');
  if (shots) await w2.screenshot({ path: join(shots, 'load-failed.png') });
  await w2.click('[data-testid=load-menu]');
  await w2.waitForSelector('nav[aria-label="Main menu"]');
  check(true, 'it can be left for the main menu');
  await w2.click('button:has-text("Continue")');
  await ilse.locator('.title-save').click();
  await w2.waitForSelector('[data-testid=load-failed]');
  await breakCall('load', false);
  await breakCall('deathView', true);
  await w2.click('[data-testid=load-again]');
  await w2.waitForSelector('[data-testid=epitaph-failed] >> text=this save is damaged');
  check(true, 'Try again opens the life; a failed epitaph says so on the death screen');
  if (shots) await w2.screenshot({ path: join(shots, 'epitaph-failed.png') });
  await w2.click('[data-testid=death-menu]');
  await w2.waitForSelector('nav[aria-label="Main menu"]');
  check(true, 'the death screen can be left without its epitaph');
  await w2.click('button:has-text("Continue")');
  await ilse.locator('.title-save').click();
  await w2.waitForSelector('[data-testid=epitaph-failed]');
  await breakCall('deathView', false);
  await w2.click('[data-testid=epitaph-again]');
  await w2.waitForSelector('[data-testid=death-screen] [data-testid=epitaph]');
  check(true, 'the save survives a restart: a finished life opens on its death screen');
  await again.close();

  // Model per function (D30): with a (fake, never called) ChatGPT key, each part
  // of the game gets a model dropdown, the cheapest by default.
  const keyed = await electron.launch({
    args: launchArgs(),
    ...(executablePath ? { executablePath } : {}),
    env: {
      ...process.env,
      ...noKeys,
      OPENAI_API_KEY: 'sk-e2e-not-a-real-key',
      OPENAI_BASE_URL: `http://127.0.0.1:${(fakeAi.address() as AddressInfo).port}/v1`,
    },
  });
  const w3 = await keyed.firstWindow();
  await w3.click('button:has-text("Settings")');
  await w3.selectOption('#ai-mode', 'openai');
  await w3.waitForSelector('[data-testid=ai-models]');
  check(
    (await w3.locator('[data-testid=ai-models] select').count()) === 8,
    'a model dropdown for each of the 8 AI functions',
  );
  check(
    (await w3.locator('[data-testid=model-year] option').first().textContent())?.includes(
      'GPT-6 Luna',
    ),
    'the default is the cheapest ChatGPT model',
  );
  await w3.selectOption('[data-testid=model-year]', 'openai|gpt-6.2-sol');
  await w3.waitForFunction(
    () =>
      (document.querySelector('[data-testid=model-year]') as HTMLSelectElement | null)?.value ===
      'openai|gpt-6.2-sol',
  );
  check(true, 'a function can use another listed model');
  if (shots) await w3.screenshot({ path: join(shots, 'm2-ai-models.png') });
  await w3.selectOption('#ai-mode', 'mock');
  await w3.click('button:has-text("Close")');

  // A story that never arrives (D101): a stand-in for ChatGPT spends every reply's limit on
  // thinking, as the real one did, until it is told to write.
  await w3.click('button:has-text("Settings")');
  await w3.selectOption('#ai-mode', 'openai');
  await w3.waitForSelector('[data-testid=ai-models]');
  // With the model list open, Close can sit above a small window: click beside the panel.
  await w3.click('.overlay', { position: { x: 5, y: 5 } });
  await w3.click('nav[aria-label="Main menu"] button:has-text("New Game")');
  await w3.fill('input[aria-label="Character name"]', 'Edda');
  await w3.click('.card:has-text("Valdren")');
  await w3.click('[data-testid=seed-curious]');
  await w3.click('[data-testid=seed-stubborn]');
  await w3.click('button:has-text("Be born")');
  await w3.waitForSelector('[data-testid=untold]');
  check(
    fake.limits.join(',') === '4000,8000,8000',
    'a cut-off reply is asked again with twice the room',
  );
  check(true, 'a birth with no story says so and offers Try again');
  fake.writes = true;
  await w3.click('[data-testid=retell]');
  await w3.waitForSelector('[data-testid=dialogue-text] >> text=A story at last.');
  check(!(await w3.isVisible('[data-testid=untold]')), 'Try again brings the story');
  await w3.keyboard.press('F9');
  await w3.fill('[data-testid=dbg-age]', '16');
  await w3.click('[data-testid=dbg-set-age]');
  await w3.waitForSelector('[data-testid=year-card]');
  await w3.keyboard.press('F9');
  await w3.click('[data-testid=yc-later]');
  fake.writes = false;
  await w3.fill('input[aria-label="Write your own action"]', 'I rest');
  await w3.keyboard.press('Enter');
  await w3.click('[data-testid=custom-do]');
  await w3.waitForSelector('[data-testid=untold]');
  check(
    (await w3.locator('[data-testid=dialogue-facts], [data-testid=untold-facts]').count()) > 0 &&
      (await w3.textContent('[data-testid=dialogue-text]')) === '',
    "the result shows as a result, and the engine's line never as story",
  );
  if (shots) await w3.screenshot({ path: join(shots, 'untold.png') });
  fake.writes = true;
  await w3.click('[data-testid=retell]');
  await w3.waitForSelector('[data-testid=dialogue-text] >> text=A story at last.');
  check(!(await w3.isVisible('[data-testid=untold]')), 'Try again tells a typed action too');

  // Continue pressed before the story is written: the next odds card must start fresh, not
  // open on the last roll's result.
  await w3.keyboard.press('F9');
  await w3.click('[data-testid=dbg-force-tavern_brawl]');
  await w3.waitForSelector('[data-testid=scene-bar]');
  await w3.keyboard.press('F9');
  const sayInScene = async () => {
    await w3.fill('[data-testid=scene-input]', 'I watch carefully, then act.');
    await w3.click('[data-testid=scene-send]');
    await w3.waitForSelector('[data-testid=odds-card]');
  };
  await sayInScene();
  fake.waitMs = 6000;
  await w3.click('[data-testid=odds-roll]');
  await w3.click('[data-testid=roll-continue]');
  check(
    await w3.isDisabled('[data-testid=scene-input]'),
    'Continue can be pressed while the story is still being written',
  );
  await w3.waitForSelector('[data-testid=scene-input]:not([disabled])');
  fake.waitMs = 0;
  await sayInScene();
  check(
    (await w3.getAttribute('[data-testid=roll-window]', 'data-phase')) === 'ready',
    'the next odds card starts fresh after an early Continue',
  );
  await w3.click('[data-testid=odds-rethink]');
  await w3.click('button[aria-label="Main menu"]');
  await w3.waitForSelector('nav[aria-label="Main menu"]');

  // Quit on the main menu closes the game (D79).
  const closed = new Promise<void>((done) => keyed.once('close', () => done()));
  // The game can close before the click itself reports back.
  await w3.click('nav[aria-label="Main menu"] button:has-text("Quit")').catch((e: Error) => {
    if (!/closed/.test(e.message)) throw e;
  });
  await closed;
  check(true, 'Quit closes the game');
} catch (err) {
  const w = await app.firstWindow().catch(() => null);
  if (w) await w.screenshot({ path: join(shots ?? tmpdir(), 'e2e-failure.png') }).catch(() => {});
  throw err;
} finally {
  await app.close().catch(() => {});
  fakeAi.close();
  rmSync(userData, { recursive: true, force: true });
}
console.log('E2E smoke test passed');
