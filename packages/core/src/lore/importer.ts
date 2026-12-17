/**
 * Imports the lore bible from a folder: lore.yaml (manifest), rules.yaml
 * (ruleset) and one Markdown file per entry with YAML front matter.
 * Broken entries are rejected with a clear error naming the file and field.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import {
  BackgroundFileSchema,
  EpitaphContentSchema,
  type EpitaphContent,
  BloodlineFileSchema,
  type BackgroundFile,
  RealmFileSchema,
  type BloodlineFile,
  SettlementTablesSchema,
  type Realm,
  type Ruleset,
  type SettlementTables,
  SceneFileSchema,
  RewardFileSchema,
  SeedFileSchema,
  type RewardFile,
  type SceneFile,
  type SeedFile,
  YearCardFileSchema,
  YearOptionFileSchema,
  type YearContent,
  type YearOptionDef,
} from '@hollow/shared';
import {
  ID_PREFIX,
  LoreFrontMatterSchema,
  LoreManifestSchema,
  RulesetSchema,
  type LoreEntry,
  type LoreManifest,
} from './schema';

export interface LoreBible {
  manifest: LoreManifest;
  rules: Ruleset;
  realms: Realm[];
  settlements: SettlementTables;
  bloodlines: BloodlineFile;
  backgrounds: BackgroundFile;
  /** The year card: paths, standing, tuning and all options (D31, D32). */
  yearContent: YearContent;
  entries: Map<string, LoreEntry>;
  /** Epithets, the last moment and the epitaph's wording (lore/epitaph.yaml, D70). */
  epitaph: EpitaphContent;
  /** The narrator's voice (lore/narrator.txt), sent with every AI call. Empty if missing. */
  narrator: string;
}

export class LoreImportError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Lore import failed with ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  }
}

function listMarkdown(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listMarkdown(full));
    else if (name.endsWith('.md')) out.push(full);
  }
  return out;
}

/** Splits "## Full" and "## Secret" sections out of a Markdown body. */
function splitBody(body: string): { full: string; secret: string | null } {
  const sections: Record<string, string[]> = { full: [] };
  let current = 'full';
  for (const line of body.split(/\r?\n/)) {
    const m = /^##\s+(Full|Secret)\s*$/i.exec(line);
    if (m) {
      current = m[1]!.toLowerCase();
      sections[current] = [];
      continue;
    }
    (sections[current] ??= []).push(line);
  }
  const full = (sections.full ?? []).join('\n').trim();
  const secret = sections.secret ? sections.secret.join('\n').trim() || null : null;
  return { full, secret };
}

function readYaml(path: string, problems: string[], root: string): unknown {
  try {
    return parseYaml(readFileSync(path, 'utf8'));
  } catch (err) {
    problems.push(`${relative(root, path)}: cannot read YAML (${(err as Error).message})`);
    return undefined;
  }
}

function zodProblems(
  file: string,
  error: { issues: { path: PropertyKey[]; message: string }[] },
): string[] {
  return error.issues.map(
    (i) => `${file}: ${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`,
  );
}

export function importLore(dir: string): LoreBible {
  const problems: string[] = [];

  const manifestRaw = readYaml(join(dir, 'lore.yaml'), problems, dir);
  const manifestParsed = LoreManifestSchema.safeParse(manifestRaw);
  if (!manifestParsed.success) problems.push(...zodProblems('lore.yaml', manifestParsed.error));

  const rulesRaw = readYaml(join(dir, 'rules.yaml'), problems, dir);
  const rulesParsed = RulesetSchema.safeParse(rulesRaw);
  if (!rulesParsed.success) problems.push(...zodProblems('rules.yaml', rulesParsed.error));

  const realmsRaw = readYaml(join(dir, 'realms.yaml'), problems, dir);
  const realmsParsed = RealmFileSchema.safeParse(realmsRaw);
  if (!realmsParsed.success) problems.push(...zodProblems('realms.yaml', realmsParsed.error));
  else {
    const seen = new Set<string>();
    for (const r of realmsParsed.data.realms) {
      for (const id of [r.id, r.capital.id]) {
        if (seen.has(id)) problems.push(`realms.yaml: duplicate id "${id}"`);
        seen.add(id);
      }
    }
  }

  const tablesRaw = readYaml(join(dir, 'tables/settlements.yaml'), problems, dir);
  const tablesParsed = SettlementTablesSchema.safeParse(tablesRaw);
  if (!tablesParsed.success)
    problems.push(...zodProblems('tables/settlements.yaml', tablesParsed.error));

  const bloodRaw = readYaml(join(dir, 'bloodlines.yaml'), problems, dir);
  const bloodParsed = BloodlineFileSchema.safeParse(bloodRaw);
  if (!bloodParsed.success) problems.push(...zodProblems('bloodlines.yaml', bloodParsed.error));
  else {
    const ids = new Set<string>();
    for (const b of bloodParsed.data.bloodlines) {
      if (ids.has(b.id)) problems.push(`bloodlines.yaml: duplicate id "${b.id}"`);
      ids.add(b.id);
    }
    if (!bloodParsed.data.tiers.some((t) => t.odds > 0))
      problems.push('bloodlines.yaml: at least one tier needs odds above 0');
  }

  const bgRaw = readYaml(join(dir, 'backgrounds.yaml'), problems, dir);
  const bgParsed = BackgroundFileSchema.safeParse(bgRaw);
  if (!bgParsed.success) problems.push(...zodProblems('backgrounds.yaml', bgParsed.error));
  else {
    const ids = new Set<string>();
    for (const b of bgParsed.data.backgrounds) {
      if (ids.has(b.id)) problems.push(`backgrounds.yaml: duplicate id "${b.id}"`);
      ids.add(b.id);
    }
  }

  const cardRaw = readYaml(join(dir, 'year-card.yaml'), problems, dir);
  const cardParsed = YearCardFileSchema.safeParse(cardRaw);
  if (!cardParsed.success) problems.push(...zodProblems('year-card.yaml', cardParsed.error));
  const yearOptions: YearOptionDef[] = [];
  const optDir = join(dir, 'year-options');
  const optFiles = readdirSync(optDir)
    .filter((f) => f.endsWith('.yaml'))
    .sort();
  for (const f of optFiles) {
    const parsed = YearOptionFileSchema.safeParse(readYaml(join(optDir, f), problems, dir));
    if (!parsed.success) problems.push(...zodProblems(`year-options/${f}`, parsed.error));
    else yearOptions.push(...parsed.data.options);
  }
  if (cardParsed.success) {
    problems.push(
      ...checkYearContent(
        cardParsed.data,
        yearOptions,
        rulesParsed.data?.stats,
        realmsParsed.data?.realms.map((x) => x.id),
      ),
    );
  }
  const scenesParsed = SceneFileSchema.safeParse(
    readYaml(join(dir, 'year-scenes.yaml'), problems, dir),
  );
  if (!scenesParsed.success) problems.push(...zodProblems('year-scenes.yaml', scenesParsed.error));
  else if (cardParsed.success)
    problems.push(
      ...checkScenes(scenesParsed.data, cardParsed.data, yearOptions, rulesParsed.data?.stats),
    );

  const rewardsParsed = RewardFileSchema.safeParse(
    readYaml(join(dir, 'scene-rewards.yaml'), problems, dir),
  );
  if (!rewardsParsed.success)
    problems.push(...zodProblems('scene-rewards.yaml', rewardsParsed.error));
  else if (scenesParsed.success && cardParsed.success)
    problems.push(
      ...checkRewards(
        rewardsParsed.data,
        scenesParsed.data,
        cardParsed.data,
        rulesParsed.data?.stats,
      ),
    );

  const epitaphParsed = EpitaphContentSchema.safeParse(
    readYaml(join(dir, 'epitaph.yaml'), problems, dir),
  );
  if (!epitaphParsed.success) problems.push(...zodProblems('epitaph.yaml', epitaphParsed.error));
  else if (cardParsed.success) {
    const paths = new Set(cardParsed.data.paths.map((p) => p.id));
    const ranks = new Set(cardParsed.data.socialRanks.map((r) => r.id));
    for (const e of epitaphParsed.data.epithets) {
      if (e.topPath && !paths.has(e.topPath.id))
        problems.push(`epitaph.yaml: "${e.title}" names unknown path "${e.topPath.id}"`);
      for (const r of e.socialRanks ?? [])
        if (!ranks.has(r)) problems.push(`epitaph.yaml: "${e.title}" names unknown rank "${r}"`);
    }
  }

  const seedsParsed = SeedFileSchema.safeParse(readYaml(join(dir, 'seeds.yaml'), problems, dir));
  if (!seedsParsed.success) problems.push(...zodProblems('seeds.yaml', seedsParsed.error));
  else
    problems.push(...checkSeedFile(seedsParsed.data, cardParsed.success ? cardParsed.data : null));

  const entries = new Map<string, LoreEntry>();
  for (const path of listMarkdown(dir)) {
    const file = relative(dir, path).replace(/\\/g, '/');
    const text = readFileSync(path, 'utf8');
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
    if (!m) {
      problems.push(`${file}: missing YAML front matter between --- lines`);
      continue;
    }
    let front: unknown;
    try {
      front = parseYaml(m[1]!);
    } catch (err) {
      problems.push(`${file}: cannot read front matter (${(err as Error).message})`);
      continue;
    }
    const parsed = LoreFrontMatterSchema.safeParse(front);
    if (!parsed.success) {
      problems.push(...zodProblems(file, parsed.error));
      continue;
    }
    const fm = parsed.data;
    if (!fm.id.startsWith(ID_PREFIX[fm.type])) {
      problems.push(
        `${file}: id "${fm.id}" must start with "${ID_PREFIX[fm.type]}" for type ${fm.type}`,
      );
    }
    const existing = entries.get(fm.id);
    if (existing) {
      problems.push(`${file}: duplicate id "${fm.id}" (also in ${existing.file})`);
      continue;
    }
    const { full, secret } = splitBody(m[2]!);
    entries.set(fm.id, { ...fm, full, secret, file });
  }

  // Cross-references: regions and required facts must point at something real.
  const facts = new Set(manifestParsed.success ? manifestParsed.data.facts : []);
  for (const e of entries.values()) {
    for (const r of e.regions) {
      const target = entries.get(r);
      if (!target) problems.push(`${e.file}: region "${r}" points at nothing`);
      else if (target.type !== 'region')
        problems.push(`${e.file}: "${r}" is a ${target.type}, not a region`);
    }
    for (const f of [...e.requires, ...e.secretRequires]) {
      if (!facts.has(f)) problems.push(`${e.file}: fact "${f}" is not declared in lore.yaml facts`);
    }
    if (e.secret && e.secretRequires.length === 0) {
      problems.push(
        `${e.file}: has a Secret section but no secretRequires, so it could never be unlocked`,
      );
    }
  }
  if (![...entries.values()].some((e) => e.type === 'world')) {
    problems.push('No entry of type "world": the core world summary is required.');
  }

  if (rulesParsed.success) {
    const c = rulesParsed.data.creation;
    const n = rulesParsed.data.stats.length;
    if (c.points < c.min * n || c.points > c.max * n)
      problems.push(
        `rules.yaml: creation.points ${c.points} can't be spent on ${n} stats of ${c.min}-${c.max}`,
      );
  }

  if (
    problems.length > 0 ||
    !manifestParsed.success ||
    !rulesParsed.success ||
    !realmsParsed.success ||
    !tablesParsed.success ||
    !bloodParsed.success ||
    !bgParsed.success ||
    !cardParsed.success ||
    !scenesParsed.success ||
    !rewardsParsed.success ||
    !epitaphParsed.success ||
    !seedsParsed.success
  ) {
    throw new LoreImportError(problems);
  }
  return {
    manifest: manifestParsed.data,
    rules: rulesParsed.data,
    realms: realmsParsed.data.realms,
    settlements: tablesParsed.data,
    bloodlines: bloodParsed.data,
    backgrounds: bgParsed.data,
    yearContent: {
      file: cardParsed.data,
      options: yearOptions,
      scenes: scenesParsed.data,
      rewards: rewardsParsed.data,
      seeds: seedsParsed.data,
    },
    entries,
    epitaph: epitaphParsed.data,
    narrator: existsSync(join(dir, 'narrator.txt'))
      ? readFileSync(join(dir, 'narrator.txt'), 'utf8').replace(/\r\n/g, '\n').trim()
      : '',
  };
}

/** Cross-checks lore/seeds.yaml (D73): situations, paths and legend seeds must exist. */
function checkSeedFile(f: SeedFile, card: YearContent['file'] | null): string[] {
  const problems: string[] = [];
  const situations = new Set(f.situations.map((s) => s.id));
  const seeds = new Set<string>();
  const paths = new Set(card?.paths.map((p) => p.id) ?? []);
  for (const s of f.seeds) {
    if (seeds.has(s.id)) problems.push(`seeds.yaml: duplicate seed "${s.id}"`);
    seeds.add(s.id);
    for (const t of [...s.up, ...s.down])
      if (!situations.has(t)) problems.push(`seeds.yaml: ${s.id} names unknown situation "${t}"`);
    if (card)
      for (const p of s.paths)
        if (!paths.has(p)) problems.push(`seeds.yaml: ${s.id} names unknown path "${p}"`);
  }
  if (f.seeds.length < f.tuning.pick)
    problems.push(`seeds.yaml: ${f.seeds.length} seeds, but each life picks ${f.tuning.pick}`);
  for (const l of f.legends)
    for (const s of l.seeds)
      if (!seeds.has(s)) problems.push(`seeds.yaml: legend ${l.id} names unknown seed "${s}"`);
  return problems;
}

/** Cross-checks the year card: every id an option uses must exist. */
function checkYearContent(
  file: YearContent['file'],
  options: YearOptionDef[],
  stats: { key: string }[] | undefined,
  realmIds: string[] | undefined,
): string[] {
  const out: string[] = [];
  const realms = new Set(realmIds ?? []);
  const paths = new Set(file.paths.map((p) => p.id));
  const ranks = new Set(file.socialRanks.map((r) => r.id));
  const members = new Set(file.memberships.map((m) => m.id));
  const statKeys = new Set((stats ?? []).map((s) => s.key));
  const spots = new Set(['anywhere', 'home', ...Object.values(file.facilities).flat()]);
  if (!ranks.has(file.startingSocialRank))
    out.push(
      `year-card.yaml: startingSocialRank "${file.startingSocialRank}" is not a social rank`,
    );
  for (const p of file.paths)
    for (const a of p.keyAttributes)
      if (statKeys.size && !statKeys.has(a))
        out.push(`year-card.yaml: path ${p.id} uses unknown attribute "${a}"`);
  for (const m of file.memberships)
    for (const p of m.paths)
      if (!paths.has(p)) out.push(`year-card.yaml: membership ${m.id} uses unknown path "${p}"`);
  const seen = new Set<string>();
  for (const o of options) {
    const at = `year-options: ${o.id}`;
    if (seen.has(o.id)) out.push(`${at}: duplicate id`);
    seen.add(o.id);
    for (const p of [...o.paths, ...Object.keys(o.needs.paths), ...Object.keys(o.needs.anyPaths)])
      if (!paths.has(p)) out.push(`${at}: unknown path "${p}"`);
    for (const w of o.where) if (!spots.has(w)) out.push(`${at}: unknown spot "${w}"`);
    for (const st of o.gains.stats)
      if (statKeys.size && !statKeys.has(st)) out.push(`${at}: unknown attribute "${st}"`);
    for (const r of [o.needs.socialMin, o.needs.socialMax, ...o.suits.social])
      if (r && !ranks.has(r)) out.push(`${at}: unknown social rank "${r}"`);
    for (const r of o.needs.realms)
      if (realms.size && !realms.has(r)) out.push(`${at}: unknown realm "${r}"`);
    for (const m of [
      ...o.needs.memberships,
      ...Object.keys(o.needs.membershipRank),
      o.gains.joins,
      o.gains.membershipRankUp,
    ])
      if (m && !members.has(m)) out.push(`${at}: unknown membership "${m}"`);
    if (o.ages.max !== null && o.ages.max < o.ages.min) out.push(`${at}: ages max is below min`);
  }
  return out;
}

/** Cross-checks the scene package (D46): every template, path, attribute and lead must exist. */
function checkRewards(
  rw: RewardFile,
  scenes: SceneFile,
  file: YearContent['file'],
  stats: { key: string }[] | undefined,
): string[] {
  const out: string[] = [];
  const f = 'scene-rewards.yaml';
  const templates = new Set(scenes.templates.map((t) => t.id));
  const paths = new Set(file.paths.map((x) => x.id));
  const statKeys = new Set((stats ?? []).map((s) => s.key));
  const leads = new Set<string>();
  for (const l of rw.leads) {
    if (leads.has(l.id)) out.push(`${f}: duplicate lead "${l.id}"`);
    leads.add(l.id);
    if (!templates.has(l.template))
      out.push(`${f}: lead ${l.id} uses unknown template "${l.template}"`);
    for (const p of l.paths)
      if (!paths.has(p)) out.push(`${f}: lead ${l.id} uses unknown path "${p}"`);
    for (const s of l.stats)
      if (statKeys.size && !statKeys.has(s))
        out.push(`${f}: lead ${l.id} uses unknown attribute "${s}"`);
  }
  for (const d of rw.discoveries)
    if (d.lead && !leads.has(d.lead))
      out.push(`${f}: discovery ${d.id} opens unknown lead "${d.lead}"`);
  for (const k of rw.knowledge)
    if (k.lead && !leads.has(k.lead))
      out.push(`${f}: knowledge ${k.id} opens unknown lead "${k.lead}"`);
  // Every entry belongs to some scene: fitting templates, or a lead's own scenes.
  for (const [kind, list] of [
    ['discovery', rw.discoveries],
    ['knowledge', rw.knowledge],
  ] as const)
    for (const x of list) {
      for (const t of x.fits)
        if (!templates.has(t)) out.push(`${f}: ${kind} ${x.id} fits unknown template "${t}"`);
      if (x.from && !leads.has(x.from))
        out.push(`${f}: ${kind} ${x.id} comes from unknown lead "${x.from}"`);
      if (!x.from && x.fits.length === 0)
        out.push(`${f}: ${kind} ${x.id} fits no scene (add fits or from)`);
    }
  for (const t of Object.keys(rw.finds))
    if (!templates.has(t)) out.push(`${f}: finds for unknown template "${t}"`);
  for (const x of [...Object.values(rw.finds).flat(), ...rw.rareFinds]) {
    if (x.lead && !leads.has(x.lead)) out.push(`${f}: find ${x.id} opens unknown lead "${x.lead}"`);
    if (x.helps && statKeys.size && !statKeys.has(x.helps))
      out.push(`${f}: find ${x.id} helps unknown attribute "${x.helps}"`);
  }
  for (const t of templates) {
    if (!rw.finds[t]?.length) out.push(`${f}: no finds for template "${t}"`);
    if (!rw.defaultReward[t]) out.push(`${f}: no default reward for template "${t}"`);
  }
  for (const i of ['trivial', 'light', 'normal', 'serious', 'defining'])
    if (!rw.sizeByImpact[i]) out.push(`${f}: no size for impact "${i}"`);
  return out;
}

function checkScenes(
  scenes: SceneFile,
  file: YearContent['file'],
  options: YearOptionDef[],
  stats: { key: string }[] | undefined,
): string[] {
  const out: string[] = [];
  const statKeys = new Set((stats ?? []).map((s) => s.key));
  const templates = new Set<string>();
  for (const t of scenes.templates) {
    if (templates.has(t.id)) out.push(`year-scenes.yaml: duplicate template "${t.id}"`);
    templates.add(t.id);
    for (const b of t.beats)
      for (const a of b.attributes)
        if (statKeys.size && !statKeys.has(a))
          out.push(`year-scenes.yaml: template ${t.id} uses unknown attribute "${a}"`);
  }
  const optionIds = new Set(options.map((o) => o.id));
  for (const o of options)
    if (!scenes.options[o.id]) out.push(`year-scenes.yaml: option ${o.id} has no template`);
  for (const [id, m] of Object.entries(scenes.options)) {
    if (!optionIds.has(id)) out.push(`year-scenes.yaml: unknown option "${id}"`);
    if (!templates.has(m.template))
      out.push(`year-scenes.yaml: option ${id} uses unknown template "${m.template}"`);
  }
  for (const id of [...scenes.arena.optionIds, ...scenes.hunt.optionIds])
    if (!optionIds.has(id)) out.push(`year-scenes.yaml: unknown option "${id}"`);
  const kinds = new Set(Object.keys(file.facilities));
  for (const q of scenes.hunt.quarry)
    for (const w of q.where)
      if (!kinds.has(w))
        out.push(`year-scenes.yaml: quarry ${q.id} uses unknown place kind "${w}"`);
  return out;
}
