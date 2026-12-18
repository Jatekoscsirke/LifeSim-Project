/**
 * The story as the play screen reads it. `feedItems` turns the event log into the
 * Chronicle's items; `currentMoment` picks only what happened since the player's last
 * choice, for the dialogue box (game-style play screen, step 1); `pageText` splits a
 * long moment into pages that fit the box; `speechParts` finds spoken lines, shown in gold.
 */
import type { EventLogEntry } from '@hollow/shared';

export type FeedItem =
  | { kind: 'entry'; e: EventLogEntry; count?: number }
  | { kind: 'reply'; e: EventLogEntry }
  | { kind: 'facts'; e: EventLogEntry; text: string };

/**
 * The story feed: scene narration as story, the player's replies as their own
 * lines with the result, and the year's facts under a star. Beat-by-beat engine
 * lines are hidden, since the narration already tells them.
 */
export function feedItems(log: EventLogEntry[]): FeedItem[] {
  const out: FeedItem[] = [];
  // The scene's closing facts are logged before the closing narration; show them after it.
  let held: FeedItem | null = null;
  // A typed action's own engine line (D75), shown after its story rather than before the words.
  let after: { forAction: unknown; item: FeedItem } | null = null;
  const flush = () => {
    if (after) out.push(after.item);
    after = null;
  };
  for (const e of log) {
    if (
      after &&
      !(e.kind === 'scene' && e.data.job === 'custom_story' && e.data.forAction === after.forAction)
    )
      flush();
    if (e.kind === 'scene' && e.data.job === 'custom') {
      const last = out.at(-1);
      if (last && last.kind !== 'reply' && last.e.actionId === e.data.forAction) {
        out.pop();
        // Nothing to report beyond the words (no roll, nothing gained): no result line.
        if (!/no roll needed: it happens as they wrote it\.$/.test(last.e.summary))
          after = {
            forAction: e.data.forAction,
            item: { kind: 'facts', e: last.e, text: last.e.summary },
          };
      }
      out.push({ kind: 'reply', e });
    } else if (e.kind === 'scene' && e.data.job === 'custom_story') {
      out.push({ kind: 'entry', e });
      flush();
    } else if (e.kind === 'scene' && e.data.job === 'scene_reply') out.push({ kind: 'reply', e });
    else if (e.kind === 'action' && e.data.kind === 'year_pick')
      out.push({ kind: 'facts', e, text: e.summary });
    else if (
      e.kind === 'action' &&
      (e.data.kind === 'scene_reply' || e.data.kind === 'scene_leave')
    ) {
      const i = e.summary.indexOf('This year:');
      if (i >= 0) held = { kind: 'facts', e, text: e.summary.slice(i) };
    } else {
      // The same action line again and again ("You train agility...") shows once, with a count.
      const last = out.at(-1);
      if (
        e.kind === 'action' &&
        last?.kind === 'entry' &&
        last.e.kind === 'action' &&
        last.e.summary === e.summary
      ) {
        last.count = (last.count ?? 1) + 1;
        continue;
      }
      out.push({ kind: 'entry', e });
      if (held && e.kind === 'scene' && e.data.beat === 'end') {
        out.push(held);
        held = null;
      }
    }
  }
  flush();
  if (held) out.push(held);
  return out;
}

/** Whether an item is where a new moment starts: the player's own choice or a new year. */
function isAnchor(item: FeedItem): boolean {
  if (item.kind === 'reply') return true;
  if (item.kind === 'facts') return item.e.kind === 'action' && item.e.data.kind === 'year_pick';
  return item.e.kind === 'action' || item.e.kind === 'year';
}

/**
 * The current moment: the last choice the player made (a reply, an action, the year's
 * path, or the year beginning) and everything that followed it. Older story stays in
 * the Chronicle.
 */
export function currentMoment(items: FeedItem[]): FeedItem[] {
  for (let i = items.length - 1; i >= 0; i--) if (isAnchor(items[i]!)) return items.slice(i);
  return items.slice(-3);
}

/**
 * Splits text into pages of at most about `max` characters, at paragraph or sentence
 * ends, so nothing is cut. A single sentence longer than `max` stays whole on its page.
 */
export function pageText(text: string, max = 360): string[] {
  const pages: string[] = [];
  let page = '';
  const push = () => {
    if (page.trim()) pages.push(page.trim());
    page = '';
  };
  for (const para of text.split(/\n\s*\n|\n/)) {
    const sentences = para.match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)\s*/g) ?? [para];
    for (const s of sentences) {
      if (page && (page + s).length > max) push();
      page += s;
    }
    // A new paragraph starts a new line on the same page while it fits.
    if (page) page = page.trimEnd() + '\n';
  }
  push();
  return pages.length ? pages : [''];
}

/** Text split into narration and spoken lines (in quotes), so speech can be shown in gold. */
export function speechParts(text: string): { text: string; speech: boolean }[] {
  return text
    .split(/(“[^”]*”|"[^"]*")/)
    .filter((t) => t.length > 0)
    .map((t) => ({ text: t, speech: /^[“"]/.test(t) }));
}
