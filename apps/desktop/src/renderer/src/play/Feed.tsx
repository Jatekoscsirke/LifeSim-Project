/**
 * The story feed in the chronicle: narration, the player's own replies with their
 * results, and the year's facts under a star.
 */
import { useEffect, useRef } from 'react';
import type { EventLogEntry } from '@hollow/shared';
import type { YearStoryView } from '../../../shared/api';
import { Icon } from '../icons';
import { feedItems } from './moment';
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
