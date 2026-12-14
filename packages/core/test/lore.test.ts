import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { importLore, LoreImportError, visibleEntry } from '../src';
import { LORE_DIR, tempDir } from './helpers';

function loreCopy(): string {
  const dir = tempDir();
  cpSync(LORE_DIR, dir, { recursive: true });
  return dir;
}

function problemsOf(dir: string): string[] {
  try {
    importLore(dir);
  } catch (err) {
    if (err instanceof LoreImportError) return err.problems;
    throw err;
  }
  return [];
}

describe('lore importer', () => {
  it('imports the placeholder lore pack', () => {
    const bible = importLore(LORE_DIR);
    expect(bible.manifest.canon).toBe(false);
    expect(bible.entries.get('boss_pale_warden')?.secret).toMatch(/LEAK-CANARY/);
    expect(bible.rules.stats.length).toBeGreaterThan(0);
  });

  it('rejects an entry with no id', () => {
    const dir = loreCopy();
    writeFileSync(join(dir, 'npcs/broken.md'), '---\ntype: npc\nname: Nobody\nshort: x\n---\n');
    expect(problemsOf(dir).join('\n')).toMatch(/npcs\/broken\.md: id/);
  });

  it('rejects a region that points at nothing', () => {
    const dir = loreCopy();
    writeFileSync(
      join(dir, 'npcs/lost.md'),
      '---\nid: npc_lost\ntype: npc\nname: Lost\nregions: [region_atlantis]\nshort: x\n---\n',
    );
    expect(problemsOf(dir)).toContain('npcs/lost.md: region "region_atlantis" points at nothing');
  });

  it('rejects undeclared facts, duplicate ids, wrong prefixes and unknown fields', () => {
    const dir = loreCopy();
    writeFileSync(
      join(dir, 'npcs/a.md'),
      '---\nid: npc_twin\ntype: npc\nname: A\nrequires: [knows_nothing]\nshort: x\n---\n',
    );
    writeFileSync(join(dir, 'npcs/b.md'), '---\nid: npc_twin\ntype: npc\nname: B\nshort: x\n---\n');
    writeFileSync(
      join(dir, 'npcs/c.md'),
      '---\nid: place_wrong\ntype: npc\nname: C\nshort: x\n---\n',
    );
    writeFileSync(
      join(dir, 'npcs/d.md'),
      '---\nid: npc_d\ntype: npc\nname: D\nshort: x\nmood: grumpy\n---\n',
    );
    const all = problemsOf(dir).join('\n');
    expect(all).toMatch(/fact "knows_nothing" is not declared/);
    expect(all).toMatch(/duplicate id "npc_twin"/);
    expect(all).toMatch(/must start with "npc_"/);
    expect(all).toMatch(/npcs\/d\.md/);
  });

  it('rejects a secret that could never be unlocked', () => {
    const dir = loreCopy();
    writeFileSync(
      join(dir, 'npcs/s.md'),
      '---\nid: npc_s\ntype: npc\nname: S\nshort: x\n---\n## Secret\nhidden\n',
    );
    expect(problemsOf(dir).join('\n')).toMatch(/no secretRequires/);
  });
});

describe('lore visibility (leak safety)', () => {
  const bible = importLore(LORE_DIR);
  const warden = bible.entries.get('boss_pale_warden')!;

  it('never returns a locked entry', () => {
    expect(visibleEntry(warden, new Set(), 'full')).toBeNull();
  });

  it('returns the entry without its secret until the secret is unlocked', () => {
    const v = visibleEntry(warden, new Set(['heard_of_pale_warden']), 'full');
    expect(v?.text).toMatch(/Pale Warden|rusted plate/);
    expect(v?.secret).toBeNull();
    expect(JSON.stringify(v)).not.toMatch(/LEAK-CANARY/);
  });

  it('sends the secret only at full detail once unlocked', () => {
    const facts = new Set(['heard_of_pale_warden', 'pale_warden_origin']);
    expect(visibleEntry(warden, facts, 'short')?.secret).toBeNull();
    expect(visibleEntry(warden, facts, 'full')?.secret).toMatch(/LEAK-CANARY/);
  });
});
