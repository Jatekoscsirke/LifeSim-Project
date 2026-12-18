/**
 * Year card pieces (D31): the size words and reward icons used by the year's choice
 * buttons on the play screen (play/Stage.tsx), and the paths panel.
 */
import type { YearCardView } from '../../shared/api';
import { Icon } from './icons';

/** How much the year will hold (D46), in words. */
export const SIZE_TEXT: Record<string, string> = {
  instant: 'A quick year: plays itself',
  quiet: 'A quiet year: one moment',
  normal: 'A full year: a few moments',
  big: 'A big year: a whole story',
};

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

export function RewardIcons(props: {
  rewards: { knowledge: boolean; lead: boolean; item: boolean };
}) {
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
