import { describe, expect, it } from 'vitest';
import { attributeBonus, attributeGuide } from '@hollow/engine';
import { importLore } from '../src';
import { LORE_DIR } from './helpers';

/** Attribute tooltips (Dave, 2026-12-17): built from the data that reads each attribute. */
describe('attribute guide', () => {
  const lore = importLore(LORE_DIR);
  const { rules, yearContent: content } = lore;
  const book = attributeGuide(rules, content);
  const get = (k: string) => book.attributes.find((a) => a.key === k)!;

  it('has one entry per attribute, in the rules order, with Dave’s description lines', () => {
    expect(book.attributes.map((a) => a.key)).toEqual(rules.stats.map((s) => s.key));
    for (const a of book.attributes) expect(a.about.length).toBeGreaterThan(0);
    expect(get('strength').about).toBe('physical power');
  });

  it('lists the paths an attribute is key to, from the year card', () => {
    for (const a of book.attributes) {
      const want = content.file.paths
        .filter((p) => p.keyAttributes.includes(a.key))
        .map((p) => p.name);
      expect(a.paths).toEqual(want);
    }
    expect(get('strength').paths).toEqual(expect.arrayContaining(['Warrior', 'Mercenary']));
  });

  it('lists the scenes that roll it and counts the year options that raise it', () => {
    for (const a of book.attributes) {
      for (const name of a.scenes) {
        const t = content.scenes.templates.find((x) => x.name === name)!;
        expect(t.beats.some((b) => b.attributes.includes(a.key))).toBe(true);
      }
      const want = content.options.filter((o) => o.gains.stats.includes(a.key));
      expect(a.options.map((o) => o.name).sort()).toEqual(want.map((o) => o.name).sort());
      expect(a.options.map((o) => o.min)).toEqual(
        [...a.options.map((o) => o.min)].sort((x, y) => x - y),
      );
    }
    expect(get('intellect').scenes).toContain('Study');
  });

  it('adds the rules that read one attribute only: ageing for Vitality, wounds for physical ones', () => {
    expect(get(rules.ageing.vitality.stat).notes.some((n) => n.startsWith('Ageing'))).toBe(true);
    const physical = content.scenes.tuning.modifiers.physicalAttributes;
    for (const a of book.attributes) {
      expect(a.notes.some((n) => n.startsWith('Physical'))).toBe(physical.includes(a.key));
      if (a.key !== rules.ageing.vitality.stat)
        expect(a.notes.some((n) => n.startsWith('Ageing'))).toBe(false);
    }
  });

  it('follows the rules when they change', () => {
    const changed = structuredClone(content);
    changed.file.paths[0]!.keyAttributes = ['charisma'];
    const name = changed.file.paths[0]!.name;
    const after = attributeGuide(rules, changed);
    expect(after.attributes.find((a) => a.key === 'charisma')!.paths).toContain(name);
    const r2 = structuredClone(rules);
    r2.timeCosts['train_stat:drill'] = 5;
    r2.activities.ways.teacher.price = 25;
    const line = attributeGuide(r2, content).everyAttribute[0]!;
    expect(line).toContain('drill hard (5 months)');
    expect(line).toContain('25 gold');
    r2.activities.ways.labour.attributes = ['charisma'];
    const charisma = attributeGuide(r2, content).attributes.find((a) => a.key === 'charisma')!;
    expect(charisma.notes).toContain('Hard labour: adds to its pay.');
  });

  it('roll bonus steps match the roll formula', () => {
    for (let v = 0; v <= 1100; v++) {
      const fromSteps = book.bonusSteps.filter((s) => v >= s).length;
      expect(fromSteps).toBe(Math.min(attributeBonus(v), book.bonusSteps.length));
    }
  });
});
