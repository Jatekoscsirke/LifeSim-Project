/**
 * The card for a typed action outside a scene (D75): what the words were read as
 * and what it costs, before anything is spent. An own deed also shows its odds and
 * the most it can give or take. Do it (or Roll), or Change to edit the words.
 */
import type { CustomPreviewView } from '../../../shared/api';
import { OddsCard } from './odds';

export function CustomCard(props: {
  view: CustomPreviewView;
  busy: boolean;
  onDo: () => void;
  onChange: () => void;
}) {
  const v = props.view;
  const months = v.months === 1 ? '1 month' : `${v.months} months`;
  const caps = v.caps
    ? [
        v.caps.stats ? `up to +${v.caps.stats} ${v.odds?.attribute ?? 'attribute'}` : '',
        v.caps.earns ? `up to ${v.caps.gold} gold` : '',
        v.caps.risky ? `can cost up to ${v.caps.healthPct}% of your health` : 'no danger to life',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  const canDo = v.kind !== 'refused' && !v.blocked;
  return (
    <div className="custom-card" data-testid="custom-card" data-kind={v.kind}>
      <div className="odds-head">
        {v.kind === 'refused' ? (
          'Not possible'
        ) : (
          <>
            Read as: <span data-testid="custom-label">{v.label}</span>
            {v.months > 0 && <small className="quiet"> · {months}</small>}
          </>
        )}
      </div>
      <p className="odds-text">“{v.text}”</p>
      {v.note && <p className="odds-note quiet small">{v.note}</p>}
      {v.blocked && (
        <p className="custom-blocked" data-testid="custom-blocked">
          {v.blocked}
        </p>
      )}
      {v.source === 'plain' && (
        <p className="quiet small">The reader is unavailable; your words were read by keywords.</p>
      )}
      {caps && canDo && (
        <p className="custom-caps small" data-testid="custom-caps">
          {caps}
        </p>
      )}
      {v.odds?.certain && (
        <p className="quiet small" data-testid="custom-no-roll">
          No roll needed: it simply happens.
        </p>
      )}
      {v.odds && canDo && !v.odds.certain ? (
        <OddsCard
          view={v.odds}
          busy={props.busy}
          onRoll={props.onDo}
          onRethink={props.onChange}
          rethinkLabel="Change"
          bare
        />
      ) : (
        <div className="odds-actions">
          {canDo && (
            <button data-testid="custom-do" disabled={props.busy} onClick={props.onDo}>
              Do it
            </button>
          )}
          <button
            className="ghost"
            data-testid="custom-change"
            disabled={props.busy}
            onClick={props.onChange}
          >
            Change
          </button>
        </div>
      )}
    </div>
  );
}
