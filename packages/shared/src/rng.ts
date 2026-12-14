/**
 * Seeded, replayable randomness.
 *
 * Every random decision in the game comes from a named stream derived from
 * (save seed, stream name, action id). Adding a new roll in one subsystem never
 * shifts the rolls of another, and replaying the same actions on the same seed
 * gives the same results. No code in the game may use Math.random().
 */

/** cyrb128: hashes a string into four 32-bit seeds. */
function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** Stable 32-bit hash of a string, as 8 hex characters. */
export function hashString(str: string): string {
  return cyrb128(str)[0].toString(16).padStart(8, '0');
}

export interface DiceRoll {
  expression: string;
  rolls: number[];
  modifier: number;
  total: number;
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(seedText: string) {
    [this.a, this.b, this.c, this.d] = cyrb128(seedText);
  }

  /** A stream for one subsystem and one action. */
  static stream(saveSeed: string, streamName: string, actionId: string): Rng {
    return new Rng(`${saveSeed}|${streamName}|${actionId}`);
  }

  /** sfc32: float in [0, 1). */
  next(): number {
    this.a >>>= 0;
    this.b >>>= 0;
    this.c >>>= 0;
    this.d >>>= 0;
    let t = (this.a + this.b) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.d = (this.d + 1) | 0;
    t = (t + this.d) | 0;
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }

  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new Error(`Rng.int: invalid range ${min}..${max}`);
    }
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** True with probability p (0..1). */
  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick: empty list');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** Rolls dice notation such as "2d6+1", "d20", "3d8-2". */
  roll(expression: string): DiceRoll {
    const m = /^\s*(\d*)d(\d+)\s*([+-]\s*\d+)?\s*$/i.exec(expression);
    if (!m) throw new Error(`Rng.roll: bad dice expression "${expression}"`);
    const count = m[1] ? Number(m[1]) : 1;
    const sides = Number(m[2]);
    const modifier = m[3] ? Number(m[3].replace(/\s/g, '')) : 0;
    if (count < 1 || count > 100 || sides < 2) {
      throw new Error(`Rng.roll: unsupported dice "${expression}"`);
    }
    const rolls = Array.from({ length: count }, () => this.int(1, sides));
    return { expression, rolls, modifier, total: rolls.reduce((s, r) => s + r, 0) + modifier };
  }
}
