/**
 * The story feed in the chronicle: narration, the player's own replies with their
 * results, and the year's facts under a star.
 */
import { useEffect, useRef } from 'react';
import type { EventLogEntry } from '@hollow/shared';
import type { YearStoryView } from '../../../shared/api';
import { Icon } from '../icons';
import { signed } from './odds';

export function Feed(props: { log: EventLogEntry[]; story: YearStoryView | null }) {
  const { log, story } = props;
  const feedEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    feedEnd.current?.scrollIntoView({ block: 'end' });
  }, [log.length]);
  return (
    <div className="feed" data-testid="feed">
      {feedItems(log).map((item) =>
        item.kind === 'facts' ? (
          <div key={item.e.seq} className="pick-facts" data-testid="pick-facts">
            <Icon name="star" size={13} /> {item.text}
          </div>
        ) : item.kind === 'reply' ? (
          <div key={item.e.seq} className="msg player" data-testid="scene-reply">
            <span>{String(item.e.data.text ?? '')}</span>
            {typeof item.e.data.read === 'string' && (
              <small className="read-as" data-testid="custom-read">
                Read as: {item.e.data.read}
              </small>
            )}
            {typeof item.e.data.outcome === 'string' && (
              <small className={`outcome ${item.e.data.outcome}`}>
                {item.e.data.outcome}
                {typeof item.e.data.check === 'string' && <> · {item.e.data.check}</>}
                {typeof item.e.data.roll === 'string' && <> · {item.e.data.roll}</>}
              </small>
            )}
            {Array.isArray(item.e.data.mods) && item.e.data.mods.length > 0 && (
              <small className="mods" data-testid="reply-mods">
                {(item.e.data.mods as { label: string; value: number }[])
                  .map((m) => `${m.label} ${signed(m.value)}`)
                  .join(' · ')}
              </small>
            )}
          </div>
        ) : (
          <Entry key={item.e.seq} e={item.e} count={item.count} />
        ),
      )}
      {story?.source === 'plain' && (
        <div className="msg system">
          <small>The narrator is unavailable ({story.note}); showing the plain summary.</small>
          {story.story}
        </div>
      )}
      <div ref={feedEnd} />
    </div>
  );
}

type FeedItem =
  | { kind: 'entry'; e: EventLogEntry; count?: number }
  | { kind: 'reply'; e: EventLogEntry }
  | { kind: 'facts'; e: EventLogEntry; text: string };

/**
 * The story feed: scene narration as story, the player's replies as their own
 * lines with the result, and the year's facts under a star. Beat-by-beat engine
 * lines are hidden, since the narration already tells them.
 */
function feedItems(log: EventLogEntry[]): FeedItem[] {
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

function Entry({ e, count }: { e: EventLogEntry; count?: number }) {
  if (e.kind === 'year')
    return (
      <div className="divider">
        <span>
          Year {e.year} · age {e.age}
        </span>
      </div>
    );
  const text = typeof e.data.text === 'string' ? e.data.text : e.summary;
  return (
    <div className={`msg ${e.kind}`}>
      {text}
      {count && count > 1 ? <span className="times"> ×{count}</span> : null}
    </div>
  );
}
