import { describe, expect, it } from 'vitest';
import type { EventLogEntry } from '@hollow/shared';
import { currentMoment, feedItems, pageText, speechParts } from '../src/renderer/src/play/moment';

let seq = 0;
function entry(kind: EventLogEntry['kind'], summary: string, data: Record<string, unknown> = {}) {
  seq += 1;
  return {
    seq,
    kind,
    summary,
    data,
    year: 1003,
    age: 3,
    actionId: `a${seq}`,
  } as unknown as EventLogEntry;
}

describe('game-style play screen: the current moment', () => {
  it('starts at the last choice the player made', () => {
    const log = [
      entry('year', 'Year 1003'),
      entry('scene', 'Old story.'),
      entry('action', 'You rest for a month.'),
      entry('scene', 'The rain stops.'),
    ];
    const moment = currentMoment(feedItems(log));
    expect(moment.map((i) => i.e.summary)).toEqual(['You rest for a month.', 'The rain stops.']);
  });

  it('starts at a new year when nothing was chosen yet', () => {
    const log = [entry('scene', 'Last year.'), entry('year', 'Year 1004')];
    expect(currentMoment(feedItems(log)).map((i) => i.e.kind)).toEqual(['year']);
  });

  it("starts at the player's own reply in a scene", () => {
    const log = [
      entry('scene', 'A dog growls.'),
      entry('scene', 'I back away', { job: 'scene_reply', text: 'I back away' }),
      entry('scene', 'The dog lets you go.'),
    ];
    const moment = currentMoment(feedItems(log));
    expect(moment[0]!.kind).toBe('reply');
    expect(moment).toHaveLength(2);
  });
});

describe('game-style play screen: pages', () => {
  it('keeps short text on one page', () => {
    expect(pageText('One. Two.')).toEqual(['One. Two.']);
  });

  it('splits long text at sentence ends without losing any words', () => {
    const text = Array.from({ length: 12 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
    const pages = pageText(text, 100);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.every((p) => p.length <= 100)).toBe(true);
    expect(pages.join(' ').replace(/\s+/g, ' ')).toBe(text);
  });

  it('keeps one very long sentence whole', () => {
    const long = 'word '.repeat(50).trim() + '.';
    expect(pageText(long, 40)).toEqual([long]);
  });
});

describe('game-style play screen: spoken lines', () => {
  it('finds quoted speech in both quote styles', () => {
    const parts = speechParts('Harl looks up. “Want something?” He waits. "Well?"');
    expect(parts.filter((p) => p.speech).map((p) => p.text)).toEqual([
      '“Want something?”',
      '"Well?"',
    ]);
  });
});
