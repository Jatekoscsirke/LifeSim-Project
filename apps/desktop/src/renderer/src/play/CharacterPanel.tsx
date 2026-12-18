/** The character panel on the right: who, core stats, paths, conditions and AI cost. */
import type { GameState } from '@hollow/shared';
import { AttributeTip } from '../AttributeTip';
import type { AppStatus, CostSummary, CreationInfo, YearCardView } from '../../../shared/api';
import { Icon } from '../icons';
import { aiLabel, SectionTitle } from '../ui';
import { PathsPanel } from '../YearCard';

export function CharacterPanel(props: {
  state: GameState;
  info: CreationInfo;
  card: YearCardView | null;
  cost: CostSummary | null;
  status: AppStatus | null;
}) {
  const { state, info, card, cost } = props;
  const c = state.character;
  const statName = (k: string) => info.stats.find((s) => s.key === k)?.name ?? k;
  const blood = info.bloodlines.find((b) => b.id === c.bloodlineId);
  const background = info.backgrounds.find((b) => b.id === c.backgroundId);
  return (
    <aside className="g-side frame">
      <div className="who">
        <div>
          <h2>{c.name}</h2>
          <small data-testid="bloodline" title={blood?.benefit}>
            {blood ? `${blood.name} (${blood.tier})` : 'No bloodline'}
          </small>
          <small data-testid="background" title={background?.benefit}>
            {background ? `${background.name} (${background.tier})` : ''}
          </small>
          {c.seeds.length > 0 && (
            <small data-testid="seeds">
              {c.seeds.map((id, i) => {
                const s = info.seeds.list.find((x) => x.id === id);
                return (
                  <span key={id} title={s ? `${s.upside} ${s.downside}` : ''}>
                    {i > 0 ? ', ' : ''}
                    {s?.name ?? id}
                  </span>
                );
              })}
            </small>
          )}
        </div>
        <div className="portrait" title="Portraits arrive in Milestone 9">
          <Icon name="person" size={54} />
        </div>
      </div>
      {card && (
        <p className="body-line" data-testid="body-condition" title={card.profile.body.about}>
          Body: <b>{card.profile.body.name}</b>{' '}
          <small className="quiet">{card.profile.body.about}</small>
        </p>
      )}
      {card?.profile.death && (
        <p className="death-line" data-testid="death-record">
          {card.profile.death.causeText}, age {card.profile.death.age}, year{' '}
          {card.profile.death.year}
          {card.profile.death.place ? `, in ${card.profile.death.place}` : ''}.
        </p>
      )}

      <SectionTitle>Core Stats</SectionTitle>
      <dl className="stat-list">
        {Object.entries(c.stats).map(([k, v]) => (
          <div key={k}>
            <dt>
              <AttributeTip guide={info.attributeGuide} statKey={k} value={v} age={c.age}>
                <Icon name={k} size={16} /> {statName(k)}
              </AttributeTip>
            </dt>
            <dd>{v.toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      <SectionTitle icon="compass">Paths &amp; Standing</SectionTitle>
      <PathsPanel card={card} />

      <SectionTitle>Current Conditions</SectionTitle>
      {c.conditions.length === 0 ? (
        <p className="quiet small">None.</p>
      ) : (
        <ul className="conditions">
          {c.conditions.map((x) => (
            <li key={x.id}>
              <b>{x.name}</b>
              {x.remainingYears !== null && <small> ({x.remainingYears} years)</small>}
            </li>
          ))}
        </ul>
      )}

      <SectionTitle icon="laurel">Active Ambitions</SectionTitle>
      <p className="quiet small">Ambitions arrive in Milestone 2e.</p>

      <p className="quiet tiny side-foot">
        AI: {aiLabel(props.status?.ai.mode ?? 'mock')} · {cost?.calls ?? 0} calls · $
        {(cost?.usd ?? 0).toFixed(4)} of ${(cost?.limitUsd ?? 0).toFixed(2)}
      </p>
    </aside>
  );
}
