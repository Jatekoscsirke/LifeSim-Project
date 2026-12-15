/**
 * Balance simulation (finishing pass, fix 3): plays many whole lives on the
 * engine alone (no AI) and reports what a typical life looks like, so the
 * tuning numbers can be judged before anyone changes them.
 *
 *   pnpm balance            300 lives, ages 0-50
 *   pnpm balance 1000 60    1000 lives, ages 0-60
 *
 * Each year: Age Up, then pick from the card (mostly the top match, sometimes
 * the wildcard or a random option), then play the scene with a steady reply
 * on the beat's first attribute and a random judgement shift (-1, 0, +1).
 * Months are not spent on Rest/Work/Train, so this measures the year card alone.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { resolveAction } from '@hollow/engine';
import { OUTCOME_STEPS, Rng, type GameState } from '@hollow/shared';
import { AiAdapter, GameService, importLore, MockProvider, mockConfig, SaveStore } from '../index';

const LIVES = Number(process.argv[2] ?? 300);
const MAX_AGE = Number(process.argv[3] ?? 50);
const CHECK_AGES = [10, 16, 20, 30, 40, 50].filter((a) => a <= MAX_AGE);

const lore = importLore(resolve(import.meta.dirname, '../../../../lore'));
const content = lore.yearContent;
const dir = mkdtempSync(join(tmpdir(), 'hollow-balance-'));
const store = new SaveStore(join(dir, 's.sqlite'));
const game = new GameService(
  store,
  lore,
  new AiAdapter(mockConfig(), new Map([['mock', new MockProvider()]]), store),
  { allowDebugActions: false, defaultCostLimitUsd: 0 },
);

let idn = 0;
const id = () => `00000000-0000-4000-c000-${(++idn).toString(16).padStart(12, '0')}`;
const opts = { allowDebug: false, content };

interface Snap {
  statSum: number;
  statMax: number;
  topRank: number;
  topPath: string;
  gold: number;
  health: number;
  wounds: number;
  alive: boolean;
}
const snaps = new Map<number, Snap[]>();
const steps = [0, 0, 0, 0, 0];
const stepsByTemplate = new Map<string, number[]>();
const capHits = { hit: 0, gains: 0 };
let deaths = 0;
const deathAges: number[] = [];
let legendary = 0;
let hooks = 0;
const arenaWins: number[] = [];
const pathCounts = new Map<string, number>();
const realmIds = lore.realms.map((r) => r.id);

for (let life = 0; life < LIVES; life++) {
  const seed = `balance-${life}`;
  let s: GameState = game.createLife({
    name: 'sim',
    characterName: 'Sim',
    realmId: realmIds[life % realmIds.length],
    seed,
    stats: { mode: 'roll' },
  });
  const choose = Rng.stream(seed, 'sim', 'choices');
  for (let age = 1; age <= MAX_AGE && s.character.alive; age++) {
    s = resolveAction(s, { id: id(), kind: 'age_up' }, lore.rules, opts).state;
    if (!s.character.alive) break;
    const card = s.character.yearCard;
    if (card) {
      const r = choose.next();
      const optionId =
        r < 0.7
          ? card.optionIds[0]!
          : r < 0.85 && card.wildcardId
            ? card.wildcardId
            : card.optionIds[choose.int(0, card.optionIds.length - 1)]!;
      s = resolveAction(s, { id: id(), kind: 'year_pick', optionId }, lore.rules, opts).state;
      const tpl = content.scenes.options[optionId]!.template;
      while (s.character.scene && s.character.alive) {
        const sc = s.character.scene;
        const beat = sc.plan[sc.results.length]!;
        const before = structuredClone(s.character.stats);
        const res = resolveAction(
          s,
          {
            id: id(),
            kind: 'scene_reply',
            text: 'sim',
            intent: {
              attribute: beat.attributes[0]!,
              boldness: (['steady', 'steady', 'bold', 'cautious'] as const)[choose.int(0, 3)]!,
              possible: true,
              shift: choose.int(-1, 1),
              note: '',
            },
          },
          lore.rules,
          opts,
        );
        const ended = !res.state.character.scene;
        s = res.state;
        if (ended) {
          const m = /This year: [^,]*, (disaster|failure|mixed|success|triumph)/.exec(
            res.outcome.plainSummary,
          );
          if (m) {
            const k = OUTCOME_STEPS.indexOf(m[1] as (typeof OUTCOME_STEPS)[number]);
            steps[k]! += 1;
            const arr = stepsByTemplate.get(tpl) ?? [0, 0, 0, 0, 0];
            arr[k]! += 1;
            stepsByTemplate.set(tpl, arr);
          }
          if (/legendary/i.test(res.outcome.plainSummary)) legendary += 1;
          // Did any attribute gain hit its rule-sheet cap?
          const t = content.scenes.templates.find((x) => x.id === tpl)!;
          for (const ch of res.outcome.changes) {
            const k = /^character\.stats\.(.+)$/.exec(ch.path)?.[1];
            if (!k) continue;
            const cur = before[k] ?? 0;
            const cap = t.caps.stats + Math.floor(content.scenes.tuning.capShareOfAttribute * cur);
            capHits.gains += 1;
            if ((ch.after as number) - (ch.before as number) >= cap) capHits.hit += 1;
          }
        }
      }
    }
    if (!s.character.alive) {
      deaths += 1;
      deathAges.push(s.character.age);
    }
    if (CHECK_AGES.includes(s.character.age)) {
      const c = s.character;
      const vals = Object.values(c.stats);
      const top = Object.entries(c.paths).sort((a, b) => b[1].rank - a[1].rank)[0];
      const list = snaps.get(c.age) ?? [];
      list.push({
        statSum: vals.reduce((a, b) => a + b, 0),
        statMax: Math.max(...vals),
        topRank: top?.[1].rank ?? 0,
        topPath: top?.[0] ?? '-',
        gold: c.money,
        health: c.health,
        wounds: c.wounds,
        alive: c.alive,
      });
      snaps.set(c.age, list);
    }
  }
  hooks += s.character.hooks.length;
  arenaWins.push(s.character.arenaWins);
  const top = Object.entries(s.character.paths).sort((a, b) => b[1].rank - a[1].rank)[0];
  if (top) pathCounts.set(top[0], (pathCounts.get(top[0]) ?? 0) + 1);
}

const pct = (xs: number[], p: number) => {
  const a = [...xs].sort((x, y) => x - y);
  return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))]! : 0;
};
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const row = (xs: number[]) => `${fmt(pct(xs, 0.1))} / ${fmt(pct(xs, 0.5))} / ${fmt(pct(xs, 0.9))}`;

const out: string[] = [];
out.push(`# Balance simulation: ${LIVES} lives, ages 0-${MAX_AGE}`, '');
out.push('Values are 10th / median / 90th percentile across living characters.', '');
out.push(
  '| Age | Alive | Sum of 10 attributes | Highest attribute | Top path rank | Gold | Health | Wounds |',
);
out.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const age of CHECK_AGES) {
  const l = (snaps.get(age) ?? []).filter((x) => x.alive);
  out.push(
    `| ${age} | ${l.length} | ${row(l.map((x) => x.statSum))} | ${row(l.map((x) => x.statMax))} | ${row(l.map((x) => x.topRank))} | ${row(l.map((x) => x.gold))} | ${row(l.map((x) => x.health))} | ${row(l.map((x) => x.wounds))} |`,
  );
}
const total = steps.reduce((a, b) => a + b, 0) || 1;
out.push('', '## Scene outcomes', '');
out.push('| Template | Scenes | Disaster | Failure | Mixed | Success | Triumph |');
out.push('| --- | --- | --- | --- | --- | --- | --- |');
const share = (a: number[]) => {
  const n = a.reduce((x, y) => x + y, 0) || 1;
  return a.map((x) => `${Math.round((100 * x) / n)}%`).join(' | ');
};
out.push(`| All | ${total} | ${share(steps)} |`);
for (const [k, a] of [...stepsByTemplate].sort())
  out.push(`| ${k} | ${a.reduce((x, y) => x + y, 0)} | ${share(a)} |`);
out.push('', '## Other numbers', '');
out.push(
  `- Attribute gains that hit the rule-sheet cap: ${Math.round((100 * capHits.hit) / (capHits.gains || 1))}% of ${capHits.gains}`,
);
out.push(
  `- Deaths before ${MAX_AGE}: ${deaths} of ${LIVES}${deathAges.length ? ` (median age ${pct(deathAges, 0.5)})` : ''}`,
);
out.push(`- Legendary turns: ${legendary} in ${total} scenes`);
out.push(`- People met (story hooks) per life: ${(hooks / LIVES).toFixed(1)}`);
out.push(`- Arena wins per life: ${row(arenaWins)}`);
out.push(
  `- Strongest path at the end: ${[...pathCounts]
    .sort((a, b) => b[1] - a[1])
    .map(([p, n]) => `${p} ${Math.round((100 * n) / LIVES)}%`)
    .join(', ')}`,
);
console.log(out.join('\n'));
store.close();
rmSync(dir, { recursive: true, force: true });
