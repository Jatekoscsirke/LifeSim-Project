/**
 * Attribute tooltips: what each attribute is good for, read from the rules and
 * content that actually use it. Nothing here is hand-written per attribute
 * except the one-line `about` in rules.yaml, so the tooltips stay correct when
 * paths, options, scenes or rules change. Later systems (skills, combat, items)
 * add their own lines here when they start reading attributes.
 */
import type { AttributeGuide, AttributeGuideBook, Ruleset, YearContent } from '@hollow/shared';
import { attributeBonus } from './scenes/roll';

/** Roll bonus steps sent to the interface (bonus 20 needs about 1,000 points). */
const BONUS_STEPS = 20;

const num = (n: number) => String(Math.round(n * 1000) / 1000);
const months = (n: number) => `${n} month${n === 1 ? '' : 's'}`;

/** Builds every attribute's tooltip from the rules and content. Pure and deterministic. */
export function attributeGuide(rules: Ruleset, content: YearContent): AttributeGuideBook {
  const mods = content.scenes.tuning.modifiers;
  const vit = rules.ageing.vitality;
  const training = rules.activities.training;

  const attributes = rules.stats.map((s): AttributeGuide => {
    const paths = content.file.paths
      .filter((p) => p.keyAttributes.includes(s.key))
      .map((p) => p.name);
    const scenes = content.scenes.templates
      .filter((t) => t.beats.some((b) => b.attributes.includes(s.key)))
      .map((t) => t.name);
    const raising = content.options
      .filter((o) => o.gains.stats.includes(s.key))
      .sort((a, b) => a.ages.min - b.ages.min || a.name.localeCompare(b.name));
    const notes: string[] = [];
    if (s.key === vit.stat) {
      notes.push(
        `Ageing: each point above ${num(vit.average)} slows your body's ageing by ${num(vit.perPoint)} years a year ` +
          `(at most ${num(vit.maxBonus)}); each point below speeds it (at most ${num(vit.maxPenalty)}).`,
      );
    }
    if (rules.activities.ways.labour.attributes.includes(s.key))
      notes.push('Hard labour: adds to its pay.');
    if (mods.physicalAttributes.includes(s.key)) {
      notes.push(
        `Physical: each lasting wound gives ${mods.woundPhysical} to its rolls, and health below ` +
          `${Math.round(mods.lowHealthBelow * 100)}% gives ${mods.lowHealthPhysical}.`,
      );
    }
    return {
      key: s.key,
      name: s.name,
      about: s.about ?? '',
      paths,
      scenes,
      options: raising.map((o) => ({ name: o.name, min: o.ages.min, max: o.ages.max })),
      notes,
    };
  });

  const ways = rules.activities.ways;
  const cost = (key: string) => months(rules.timeCosts[key] ?? rules.timeCosts.train_stat ?? 0);
  const hurt = training.hurtAtOrBelow <= 1 ? 'a 1' : `a roll of ${training.hurtAtOrBelow} or less`;
  const everyAttribute = [
    `Train: practise (${cost('train_stat:practise')}), drill hard (${cost('train_stat:drill')}) or pay a teacher ` +
      `(${cost('train_stat:teacher')}, ${ways.teacher.price} gold, +${ways.teacher.bonus} on the d20, never hurts). ` +
      `On a d20, ${hurt} hurts a physical attribute and only wastes the months on the others.`,
    `Rolls: a higher attribute adds more to every roll that uses it.`,
    `Work and study: your trade pays from its path's key attributes, and studying a path trains them.`,
    `Year card: options that raise your three highest attributes come up more often.`,
    `Your own deeds can roll it when the deed calls for it.`,
  ];

  const bonusSteps: number[] = [];
  let v = 0;
  for (let b = 1; b <= BONUS_STEPS; b++) {
    while (attributeBonus(v) < b) v++;
    bonusSteps.push(v);
  }
  return { attributes, everyAttribute, bonusSteps };
}
