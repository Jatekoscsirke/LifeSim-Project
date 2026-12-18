/** One action in the Actions or Travel panel: its months, a note (a price), its risk, and Do it. */
import type { ReactNode } from 'react';
import type { YearOptionView } from '../../../shared/api';
import { Icon } from '../icons';

export function ChoiceCard(props: {
  o: YearOptionView;
  icon: string;
  testid: string;
  busy: boolean;
  onPick: (a: Record<string, unknown>) => Promise<void>;
  label?: ReactNode;
  wide?: boolean;
}) {
  const { o } = props;
  return (
    <div
      className={`choice ${o.blocked ? 'blocked' : ''} ${props.wide ? 'wide' : ''}`}
      title={o.blocked ?? undefined}
    >
      <Icon name={props.icon} size={30} />
      <div className="choice-body">
        {props.label ?? <span>{o.label}</span>}
        {o.blocked ? (
          <small className="quiet">{o.blocked}</small>
        ) : (
          <small className="quiet">
            <Icon name="hourglass" size={12} /> {o.months} month{o.months === 1 ? '' : 's'}
            {o.carries > 0 && <span data-testid="carries"> · {o.carries} into next year</span>}
            {o.note && <> · {o.note}</>}
          </small>
        )}
      </div>
      <span className={`tag ${o.risk}`}>{o.risk === 'risky' ? 'RISKY' : 'SAFE'}</span>
      <button
        className="go"
        data-testid={props.testid}
        disabled={props.busy || Boolean(o.blocked)}
        onClick={() => void props.onPick(o.action)}
      >
        Do it
      </button>
    </div>
  );
}
