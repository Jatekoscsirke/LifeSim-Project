/** Words for the play screen's HUD: the season and the gains of a moment (D81). */

/** The season shown under the place name, from how much of the year is spent. */
export function seasonOf(monthsLeft: number, monthsPerYear: number): string {
  const spent = Math.max(0, Math.min(monthsPerYear - 1, monthsPerYear - monthsLeft));
  const names = [
    'Early Spring',
    'Spring',
    'Late Spring',
    'Early Summer',
    'Summer',
    'Late Summer',
    'Early Autumn',
    'Autumn',
    'Late Autumn',
    'Early Winter',
    'Winter',
    'Late Winter',
  ];
  return names[Math.floor((spent / monthsPerYear) * names.length)] ?? 'Spring';
}

/** Gains named in the moment's facts ("Charisma +1, Perception +2"), as short chips. */
export function gainsOf(facts: string[]): string[] {
  const out: string[] = [];
  for (const f of facts)
    for (const m of f.matchAll(/([A-Z][a-z]+(?: [a-z]+)?) ([+\u2212-]\d+)/g)) {
      const n = m[2]!.replace('-', '\u2212');
      out.push(`${n} ${m[1]}`);
    }
  return [...new Set(out)].slice(0, 4);
}
