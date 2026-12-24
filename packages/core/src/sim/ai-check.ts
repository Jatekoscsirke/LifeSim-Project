/**
 * Real-AI check (D101): plays short lives with the real AI and counts how many stories come
 * back empty, so the output limit is judged before a playtest finds it. Half the calls get a
 * much longer prompt (invented people, items and rules) to stand in for the game to come.
 * It costs real money, so it stops at a budget. Run it when prompts, rules or models change.
 *
 *   pnpm ai:check                 200 story calls on the cheapest ChatGPT model, $0.30 at most
 *   pnpm ai:check 60 0.10         60 story calls, $0.10 at most
 *
 * Needs OPENAI_API_KEY. Fails when a story never arrived, or when more than 2% of first tries
 * were cut off. One now and then is the model thinking in circles until any limit is gone, and
 * the retry covers it; prompts that outgrow the limit show as many, and as replies over half of it.
 */
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  AiAdapter,
  budgetConfig,
  GameService,
  importLore,
  nearLimit,
  OpenAiCompatibleProvider,
  openAiOptions,
  SaveStore,
  type AiCallTrace,
  type AiProvider,
} from '../index';

const STORIES = Number(process.argv[2] ?? 200);
const BUDGET_USD = Number(process.argv[3] ?? 0.3);
const LIVES = 12;

const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error('Set OPENAI_API_KEY: this check calls the real AI.');

/** About 3,000 tokens of invented facts and rules, never canon and never seen in the game. */
function padding(): string {
  const names = ['Hella', 'Osric', 'Mara', 'Tovin', 'Brann', 'Sela', 'Corren', 'Neris'];
  const trades = ['smith', 'healer', 'guard', 'moneylender', 'hunter', 'scribe', 'ferryman'];
  const notes = [
    'is owed a favour',
    'hides that they serve a rival (never reveal this unless trust is above 70)',
    'was injured last winter and walks with a stick',
    'will not speak before others',
  ];
  const rules = [
    'a wounded character is never shown running',
    'an item that is not in the inventory is never in their hands',
    'a person with trust under 30 stays guarded',
    'the weather is sleet: clothes and ground must show it',
  ];
  const lines = ['', '', 'State of the world for this moment (all true; never contradict it):'];
  for (let i = 0; i < 70; i++)
    lines.push(
      `- ${names[i % 8]} the ${trades[i % 7]}, street ${i + 1}: trust ${(i * 37) % 100}, fear ${(i * 53) % 100}; ${notes[i % 4]}.`,
    );
  for (let i = 0; i < 30; i++)
    lines.push(`- Rule ${i + 1}, near any ${trades[i % 7]}: ${rules[i % 4]}.`);
  return lines.join('\n');
}

const REPLIES = [
  'I look around carefully and ask who is in charge here',
  'I turn into a dragon and swallow the moon, then ask the nearest person about the sunken tower',
  'I search the place for anything valuable and hide it in my coat',
  'I befriend them and promise to come back next spring',
  'I insult his mother, then dance',
];
const DEEDS = [
  'I try to find the old hermit',
  'I build a flying ship out of cheese',
  'I ask around about the sunken tower',
  'I borrow a knife from the smith and swear to repay it',
];

const traces: (AiCallTrace & { long: boolean })[] = [];
const isStory = (t: AiCallTrace) => t.job === 'scene_narration';
const stories = () => traces.filter((t) => isStory(t) && t.attempt === 1).length;
const spent = () => traces.reduce((n, t) => n + t.costUsd, 0);
const going = () => stories() < STORIES && spent() < BUDGET_USD;

const dir = mkdtempSync(join(tmpdir(), 'hollow-ai-check-'));
const lore = importLore(resolve(import.meta.dirname, '../../../../lore'));
const real = new OpenAiCompatibleProvider(openAiOptions(key));
let missing = 0;

async function life(n: number): Promise<void> {
  const long = n % 2 === 1;
  const extra = padding();
  const provider: AiProvider = {
    name: 'openai',
    complete: (req) => real.complete(long ? { ...req, prompt: req.prompt + extra } : req),
  };
  const store = new SaveStore(join(dir, `${n}.sqlite`));
  const ai = new AiAdapter(budgetConfig('openai'), new Map([['openai', provider]]), store, (t) =>
    traces.push({ ...t, long }),
  );
  const game = new GameService(store, lore, ai, {
    allowDebugActions: true,
    defaultCostLimitUsd: BUDGET_USD,
  });
  const id = game.createLife({ name: 'check', characterName: 'Ilse', seed: `check-${n}` }).meta
    .saveId;
  const age = 10 + n * 4;
  game.performPlayerAction(id, { id: randomUUID(), kind: 'debug_set', set: { age } });
  let said = n;
  const seen = () => {
    if (game.untold(id)) missing += 1;
  };
  while (going() && game.load(id).character.alive) {
    const card = game.yearCard(id);
    const o = card.pickedId ? undefined : card.options[said % card.options.length];
    if (o) {
      game.performPlayerAction(id, { id: randomUUID(), kind: 'year_pick', optionId: o.id });
      await game.sceneOpen(id);
      seen();
      while (going() && game.scene(id)?.open) {
        await game.sceneReply(id, randomUUID(), REPLIES[said++ % REPLIES.length]!);
        seen();
      }
    }
    if (!going() || game.scene(id)?.open) break;
    // Refused when the words go for this year's path and it is already chosen.
    await game.customAction(id, randomUUID(), DEEDS[said++ % DEEDS.length]!).catch(() => null);
    seen();
    // A typed deed can open a scene of its own (a lead's next step): walk away from it.
    if (game.scene(id)?.open) await game.sceneLeave(id, randomUUID());
    if (game.load(id).character.alive)
      game.performPlayerAction(id, { id: randomUUID(), kind: 'age_up' });
  }
  store.close();
}

const results = await Promise.allSettled(Array.from({ length: LIVES }, (_, n) => life(n)));
rmSync(dir, { recursive: true, force: true });

const isCut = (t: AiCallTrace) => /cut off/.test(t.error ?? '');
const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
const row = (label: string, list: AiCallTrace[]) => {
  const first = list.filter((t) => t.attempt === 1);
  console.log(
    `${label.padEnd(24)} ${String(first.length).padStart(4)} calls | first tries cut off ${first.filter(isCut).length}, rejected for another reason ${first.filter((t) => !t.ok && !isCut(t)).length} | tokens in ${mean(first.map((t) => t.inputTokens + t.cacheReadTokens))}, out ${mean(first.map((t) => t.outputTokens))} (thinking ${mean(first.map((t) => t.thinkingTokens ?? 0))}), most ${Math.max(0, ...first.map((t) => t.outputTokens))} | over half the limit ${first.filter(nearLimit).length} | ${mean(first.map((t) => t.latencyMs))} ms`,
  );
};
row(
  'Stories, today',
  traces.filter((t) => isStory(t) && !t.long),
);
row(
  'Stories, long prompts',
  traces.filter((t) => isStory(t) && t.long),
);
row(
  'Reading, today',
  traces.filter((t) => t.job === 'intent' && !t.long),
);
row(
  'Reading, long prompts',
  traces.filter((t) => t.job === 'intent' && t.long),
);
for (const t of traces)
  if (!t.ok) console.log(`  rejected: ${t.job}, attempt ${t.attempt}: ${t.error}`);
for (const r of results) if (r.status === 'rejected') console.log(`  a life stopped: ${r.reason}`);
console.log(`Stories that never arrived: ${missing}. Spent $${spent().toFixed(3)}.`);

const firsts = traces.filter((t) => t.attempt === 1);
const tooManyCut = firsts.filter(isCut).length > firsts.length * 0.02;
const enough = stories() >= STORIES;
if (!enough) console.log(`Only ${stories()} of ${STORIES} story calls were made.`);
if (missing || tooManyCut || !enough) process.exitCode = 1;
