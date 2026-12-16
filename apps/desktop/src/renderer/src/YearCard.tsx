/**
 * The year card (D31): after each Age Up, six options for the year, the five
 * that best match the character and one wildcard. One free pick per year.
 */
import { useEffect } from 'react';
import type { YearCardView } from '../../shared/api';
import { Icon } from './icons';

/** How much the year will hold (D46), in words. */
const SIZE_TEXT: Record<string, string> = {
  instant: 'A quick year: plays itself',
  quiet: 'A quiet year: one moment',
  normal: 'A full year: a few moments',
  big: 'A big year: a whole story',
};

export function YearCard(props: {
  card: YearCardView;
  busy: boolean;
  /** Debug reveal mode (D63): option ids and card scores. */
  reveal?: boolean;
  onPick: (optionId: string) => void;
  onLater: () => void;
}) {
  const { card } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onLater();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props]);

  return (
    <div className="yc-backdrop" role="dialog" aria-modal="true" aria-label="Year card">
      <div className="yc frame" data-testid="year-card">
        <div className="yc-head">
          <small>
            Year {card.year} · Age {card.age}
          </small>
          <h2>What will you do this year?</h2>
          {card.warning && (
            <p className="yc-warning" data-testid="yc-warning">
              {card.warning}
            </p>
          )}
          <p className="quiet small">
            One choice, free of your months. Your months stay for the Actions tab.
          </p>
        </div>
        <div className="yc-grid">
          {card.options.map((o) => (
            <button
              key={o.id}
              className={`yc-option ${o.wildcard ? 'wild' : ''} ${o.lead ? 'lead' : ''}`}
              data-testid={`yc-${o.id}`}
              data-size={o.size}
              disabled={props.busy}
              onClick={() => props.onPick(o.id)}
            >
              {o.wildcard && <span className="yc-wild">A different road</span>}
              {o.lead && <span className="yc-wild yc-lead">Follow-up</span>}
              <span className="yc-name">{o.name}</span>
              <span className="yc-paths">
                {o.paths.map((p) => (
                  <span key={p} className="chip">
                    {p}
                  </span>
                ))}
              </span>
              {o.gains && (
                <span className="yc-line">
                  <Icon name="star" size={14} /> {o.gains}
                  {o.bonusPct > 0 && <b className="yc-bonus"> +{o.bonusPct}%</b>}
                </span>
              )}
              <span className={`yc-line ${o.risky ? 'risk' : 'quiet'}`}>
                <Icon name={o.risky ? 'swords' : 'heart'} size={14} /> {o.risk ?? 'No real danger'}
              </span>
              <span className="yc-meta">
                <span className="yc-size quiet">{SIZE_TEXT[o.size] ?? ''}</span>
                <RewardIcons rewards={o.rewards} />
              </span>
              {o.reasons.length > 0 && !o.wildcard && (
                <span className="yc-why">Suits you: {o.reasons.join(' · ')}</span>
              )}
              {props.reveal && (
                <span className="yc-debug" data-testid="yc-debug">
                  {o.id} · score {o.score ?? 'n/a'}
                </span>
              )}
              {o.wildcard && (
                <span className="yc-why">
                  Something you have barely tried. A new path starts fast.
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="yc-foot">
          <button className="ghost" onClick={props.onLater} data-testid="yc-later">
            Decide later
          </button>
        </div>
      </div>
    </div>
  );
}

/** Paths and standing for the character panel. */
export function PathsPanel(props: { card: YearCardView | null }) {
  const p = props.card?.profile;
  if (!p) return null;
  const shown = p.paths.filter((x) => x.rank > 0 || x.weight >= 0.3).slice(0, 5);
  return (
    <>
      <dl className="stat-list paths" data-testid="paths">
        {shown.map((x) => (
          <div key={x.id} title={`Weight ${x.weight.toFixed(2)}: how well this path fits you now`}>
            <dt>
              {x.name}
              {x.rank > 0 && <small className="quiet"> rank {x.rank}</small>}
            </dt>
            <dd>{x.weight.toFixed(1)}</dd>
          </div>
        ))}
      </dl>
      <dl className="kv standing" data-testid="standing">
        <dt>Rank</dt>
        <dd>{p.socialRank}</dd>
        {p.memberships.length > 0 && (
          <>
            <dt>Member of</dt>
            <dd>{p.memberships.map((m) => `${m.name} (${m.rank})`).join(', ')}</dd>
          </>
        )}
        {p.realmName && (
          <>
            <dt>{p.realmName}</dt>
            <dd>
              Renown {p.renown}
              {p.name ? `, ${p.name}` : ''}
            </dd>
          </>
        )}
      </dl>
    </>
  );
}

/** What the scene can still give if played well (D56). Hints, never promises. */
const REWARD_ICONS = [
  {
    key: 'knowledge',
    icon: 'scroll',
    text: 'Knowledge: when a name or rumour comes up in the scene, ask about it.',
  },
  { key: 'lead', icon: 'compass', text: 'A lead: explore, or slip off to look somewhere hidden.' },
  { key: 'item', icon: 'bag', text: 'An item: search or look around for something useful.' },
] as const;

function RewardIcons(props: { rewards: { knowledge: boolean; lead: boolean; item: boolean } }) {
  const shown = REWARD_ICONS.filter((r) => props.rewards[r.key]);
  if (shown.length === 0) return null;
  return (
    <span className="yc-rewards" data-testid="yc-rewards">
      {shown.map((r) => (
        <span
          key={r.key}
          className="yc-reward"
          title={r.text}
          aria-label={r.text}
          data-reward={r.key}
        >
          <Icon name={r.icon} size={17} />
        </span>
      ))}
    </span>
  );
}
