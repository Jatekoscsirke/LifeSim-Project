/**
 * The scene package (D46): scene sizes, finds, discoveries, knowledge and
 * leads. Pure and deterministic: every choice comes from the seeded stream,
 * and the AI only ever says what a reply aimed at (from a fixed list).
 */
import {
  YearOptionDefSchema,
  type AppliedChange,
  type Find,
  type GameState,
  type LeadDef,
  type Rng,
  type SceneSize,
  type StoryAim,
  type YearContent,
  type YearOptionDef,
} from '@hollow/shared';
import { realmHere } from './yearcard';

type Character = GameState['character'];

const LEAD_PREFIX = 'lead_';

/** The year-card option id for a lead's step, e.g. lead_ruined_shrine_s0. */
export function leadOptionId(leadId: string, step: number): string {
  return `${LEAD_PREFIX}${leadId}_s${step}`;
}

/** The lead and step behind a lead option id, or null for an ordinary option. */
export function parseLeadOption(
  content: YearContent,
  id: string,
): { lead: LeadDef; step: number } | null {
  if (!id.startsWith(LEAD_PREFIX)) return null;
  const m = /^lead_(.+)_s(\d+)$/.exec(id);
  if (!m) return null;
  const lead = content.rewards.leads.find((l) => l.id === m[1]);
  const step = Number(m[2]);
  if (!lead || step >= lead.steps.length) return null;
  return { lead, step };
}

/** A lead step as a year-card option: always big, available anywhere, from the lead's age. */
export function leadOption(lead: LeadDef, step: number): YearOptionDef {
  return YearOptionDefSchema.parse({
    id: leadOptionId(lead.id, step),
    name: lead.steps[step]!,
    description: `${lead.name}${lead.steps.length > 1 ? `, step ${step + 1} of ${lead.steps.length}` : ''}.`,
    ages: { min: lead.minAge, max: null },
    where: ['anywhere'],
    paths: lead.paths,
    gains: { stats: lead.stats, renown: 1 },
  });
}

/** Any option by id: an ordinary one from the lore, or a lead step (D46). */
export function findOption(content: YearContent, id: string): YearOptionDef | undefined {
  const o = content.options.find((x) => x.id === id);
  if (o) return o;
  const l = parseLeadOption(content, id);
  return l ? leadOption(l.lead, l.step) : undefined;
}

/** How big an option's scene is: its own size, or the default for its impact. Leads are big. */
export function sceneSize(content: YearContent, optionId: string): SceneSize {
  if (parseLeadOption(content, optionId)) return 'big';
  const m = content.scenes.options[optionId];
  if (!m) return 'normal';
  return m.size ?? content.rewards.sizeByImpact[m.impact] ?? 'normal';
}

/** Opens a lead if there is room and it is new. Returns its name, or null. */
/**
 * Whether a lead can open now (D59): not open or done, and the character is old enough to
 * follow it, so it shows on the very next card instead of waiting unseen (and fading) for years.
 */
export function leadCanOpen(
  n: Character,
  content: YearContent,
  leadId: string | null | undefined,
): boolean {
  if (!leadId) return false;
  const lead = content.rewards.leads.find((l) => l.id === leadId);
  return (
    Boolean(lead) &&
    n.age >= lead!.minAge &&
    !n.leadsDone.includes(leadId) &&
    !n.leads.some((l) => l.id === leadId)
  );
}

export function openLead(
  n: Character,
  content: YearContent,
  leadId: string | null,
  year: number,
  changes: AppliedChange[],
): string | null {
  if (!leadId) return null;
  const lead = content.rewards.leads.find((l) => l.id === leadId);
  if (!lead) return null;
  if (!leadCanOpen(n, content, leadId)) return null;
  // Full (Dave: only 2): the oldest lead fades to make room, so new ones are never blocked.
  let faded: string | null = null;
  if (n.leads.length >= content.rewards.leadRules.maxOpen) {
    const oldest = [...n.leads].sort(
      (a, b) => a.touched - b.touched || a.id.localeCompare(b.id),
    )[0];
    if (!oldest) return null;
    n.leads = n.leads.filter((l) => l !== oldest);
    n.leadsDone.push(oldest.id);
    changes.push({ path: `character.leads.${oldest.id}`, before: oldest.step, after: null });
    faded = content.rewards.leads.find((x) => x.id === oldest.id)?.name ?? oldest.id;
  }
  n.leads.push({ id: leadId, step: 0, opened: year, touched: year });
  changes.push({ path: `character.leads.${leadId}`, before: null, after: 0 });
  return faded ? `${lead.name} (${faded} faded)` : lead.name;
}

/** Leads left untouched for fadeYears fade away. Returns the names that faded. */
export function fadeLeads(
  n: Character,
  content: YearContent,
  year: number,
  changes: AppliedChange[],
): string[] {
  const years = content.rewards.leadRules.fadeYears;
  const gone = n.leads.filter((l) => year - l.touched >= years);
  if (!gone.length) return [];
  n.leads = n.leads.filter((l) => !gone.includes(l));
  const names: string[] = [];
  for (const l of gone) {
    n.leadsDone.push(l.id);
    changes.push({ path: `character.leads.${l.id}`, before: l.step, after: null });
    names.push(content.rewards.leads.find((x) => x.id === l.id)?.name ?? l.id);
  }
  return names;
}

/** The lead offered on this year's card: the oldest open one the character is old enough for. */
export function leadForCard(state: GameState, content: YearContent): string | null {
  const c = state.character;
  const open = [...c.leads].sort((a, b) => a.touched - b.touched || a.id.localeCompare(b.id));
  for (const l of open) {
    const def = content.rewards.leads.find((x) => x.id === l.id);
    if (def && c.age >= def.minAge && l.step < def.steps.length) return leadOptionId(l.id, l.step);
  }
  return null;
}

/** The scene's hint topic: one knowledge entry that fits it and the character doesn't know yet. */
export function pickHint(
  state: GameState,
  content: YearContent,
  template: string,
  optionId: string,
  rng: Rng,
): string | null {
  const n = state.character;
  const pool = fittingRewards(
    content,
    { template, source: optionId },
    content.rewards.knowledge.filter((k) => k.minAge <= n.age && !n.knowledge.includes(k.id)),
    content.rewards.knowledge,
  );
  return pick(rng, pool)?.id ?? null;
}

/**
 * Only what belongs to the scene you're in (Dave): a lead's own scenes give what comes
 * from that lead; other scenes give what fits their template. Nothing fitting, nothing given.
 */
export function fittingRewards<T extends { fits: string[]; from?: string | undefined }>(
  content: YearContent,
  ctx: { template: string; source: string },
  list: T[],
  all?: T[],
): T[] {
  const lead = parseLeadOption(content, ctx.source)?.lead.id;
  // A lead with its own entries gives only those, even once they are all known (no
  // random fallback). `all` is the unfiltered list, so known entries still count.
  if (lead && (all ?? list).some((x) => x.from === lead))
    return list.filter((x) => x.from === lead);
  return list.filter((x) => x.from === undefined && x.fits.includes(ctx.template));
}

export function placeKind(state: GameState): string {
  const id = state.character.locationId;
  return (id && state.places[id]?.kind) || 'other';
}

function pick<T>(rng: Rng, list: T[]): T | undefined {
  return list.length ? list[rng.int(0, list.length - 1)] : undefined;
}

function addFind(
  n: Character,
  f: Find,
  source: string,
  year: number,
  rare: boolean,
  rng: Rng,
  changes: AppliedChange[],
): string {
  if (f.gold) {
    const g = rng.int(f.gold[0], f.gold[1]);
    const before = n.money;
    n.money = before + g;
    changes.push({ path: 'character.money', before, after: n.money });
    return `found ${f.name} (${g} gold)`;
  }
  const id = `${f.id}_${year}_${n.items.length}`;
  n.items.push({ id, name: f.name, about: f.about, year, source, rare, helps: f.helps ?? null });
  changes.push({ path: `character.items.${id}`, before: null, after: f.name });
  return `found ${f.name}`;
}

export type RewardKind = StoryAim | 'gold' | 'person' | 'rare_find' | 'renown' | 'rival';

/**
 * Turns one story event into a real reward on the cloned state `next` (D46).
 * Returns a short line for the result, or null when nothing fitting is left.
 */
export function realizeReward(
  next: GameState,
  content: YearContent,
  kind: RewardKind,
  ctx: { template: string; source: string; big: boolean; role?: string; knowledgeId?: string },
  rng: Rng,
  changes: AppliedChange[],
): string | null {
  const n = next.character;
  const rw = content.rewards;
  const year = next.meta.currentYear;
  const age = n.age;
  switch (kind) {
    case 'find':
    case 'rare_find': {
      const rare = kind === 'rare_find' || (ctx.big && rng.next() < rw.rareChance);
      if (rare) {
        const f = pick(
          rng,
          rw.rareFinds.filter((x) => x.minAge <= age && !n.items.some((i) => i.name === x.name)),
        );
        if (f) {
          const line = addFind(n, f, ctx.source, year, true, rng, changes);
          // A rare find always opens a lead, when one is free.
          const free = rw.leads.filter(
            (l) =>
              l.id !== 'someone_met' &&
              l.template === ctx.template &&
              leadCanOpen(n, content, l.id) &&
              !n.leads.some((o) => o.id === l.id),
          );
          const lead = openLead(n, content, pick(rng, free)?.id ?? null, year, changes);
          return lead ? `${line}; lead: ${lead}` : line;
        }
      }
      // Gear you already carry isn't found twice; a pointer to a lead you can't open is skipped.
      const pool = (rw.finds[ctx.template] ?? []).filter(
        (x) =>
          x.minAge <= age &&
          !n.items.some((i) => i.name === x.name) &&
          (!x.lead || leadCanOpen(n, content, x.lead)),
      );
      const f = pick(rng, pool);
      if (!f) return null;
      const line = addFind(n, f, ctx.source, year, false, rng, changes);
      const lead = f.lead ? openLead(n, content, f.lead, year, changes) : null;
      return lead ? `${line}; lead: ${lead}` : line;
    }
    case 'discover': {
      const kindHere = placeKind(next);
      const pool = fittingRewards(
        content,
        ctx,
        rw.discoveries.filter(
          (d) =>
            d.minAge <= age &&
            !n.discoveries.includes(d.id) &&
            (d.from !== undefined || d.where.length === 0 || d.where.includes(kindHere)),
        ),
      );
      const d = pick(rng, pool);
      if (!d) return null;
      n.discoveries.push(d.id);
      changes.push({ path: `character.discoveries.${d.id}`, before: null, after: true });
      const lead = openLead(n, content, d.lead, year, changes);
      return `discovered ${d.name}${lead ? `; lead: ${lead}` : ''}`;
    }
    case 'learn': {
      if (ctx.knowledgeId) {
        const k = rw.knowledge.find((x) => x.id === ctx.knowledgeId);
        if (!k || n.knowledge.includes(k.id)) return null;
        n.knowledge.push(k.id);
        changes.push({ path: `character.knowledge.${k.id}`, before: null, after: true });
        const lead = openLead(n, content, k.lead, year, changes);
        return `learned: ${k.text}${lead ? ` Lead: ${lead}` : ''}`;
      }
      const pool = fittingRewards(
        content,
        ctx,
        rw.knowledge.filter((k) => k.minAge <= age && !n.knowledge.includes(k.id)),
        rw.knowledge,
      );
      const k = pick(rng, pool);
      if (!k) return null;
      n.knowledge.push(k.id);
      changes.push({ path: `character.knowledge.${k.id}`, before: null, after: true });
      const lead = openLead(n, content, k.lead, year, changes);
      return `learned: ${k.text}${lead ? ` Lead: ${lead}` : ''}`;
    }
    case 'gold': {
      const gr = content.rewards.goldReward;
      const g = rng.int(gr.min, gr.max) * (ctx.big ? gr.bigMultiplier : 1);
      const before = n.money;
      n.money = before + g;
      changes.push({ path: 'character.money', before, after: n.money });
      return `${g} gold`;
    }
    case 'befriend':
    case 'person':
    case 'rival': {
      const role = kind === 'rival' ? 'rival' : (ctx.role ?? 'friend');
      n.hooks.push({ year, age, optionId: ctx.source, role, legendary: false });
      changes.push({ path: 'character.hooks', before: null, after: role });
      // Someone worth seeing again becomes a lead, now and then.
      const lead =
        kind === 'befriend' && rng.next() < content.rewards.befriendLeadChance
          ? openLead(n, content, 'someone_met', year, changes)
          : null;
      return `${kind === 'rival' ? 'made an enemy' : `met a ${role}`}${lead ? `; lead: ${lead}` : ''}`;
    }
    case 'impress':
    case 'renown': {
      const realm = realmHere(next);
      if (!realm) return null;
      const before = n.renown[realm] ?? 0;
      const rr = content.rewards.renownReward;
      const gain = kind === 'renown' ? rr.renown : rr.impress;
      n.renown[realm] = Math.min(rr.max, before + gain);
      changes.push({ path: `character.renown.${realm}`, before, after: n.renown[realm] });
      return kind === 'renown' ? `renown +${gain}` : `impressed people (renown +${gain})`;
    }
  }
}
