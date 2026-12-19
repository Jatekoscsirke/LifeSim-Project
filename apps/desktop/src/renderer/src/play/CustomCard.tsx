/**
 * The card for a typed action outside a scene (D75): what the words were read as
 * and what it costs, before anything is spent. An own deed also shows its odds and
 * the most it can give or take. Do it, or Change to edit the words. An own deed that
 * needs a roll is shown in the roll window (D88) instead, with the same lines on top.
 */
import type { CustomPreviewView } from '../../../shared/api';
import { RollWindow, type DieState } from './RollWindow';

export function CustomCard(props: {
  view: CustomPreviewView;
  busy: boolean;
  die: DieState;
  onDo: () => void;
  onChange: () => void;
  onClose: () => void;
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
  if (v.odds && canDo && !v.odds.certain)
    return (
      <RollWindow
        view={v.odds}
        die={props.die}
        onRoll={props.onDo}
        onRethink={props.onChange}
        onClose={props.onClose}
        rethinkLabel="Change"
        testid="custom-card"
        kind={v.kind}
        head={
          <p className="roll-deed">
            Read as: <span data-testid="custom-label">{v.label}</span>
            {v.months > 0 && <> · {months}</>}
            {caps && (
              <span className="custom-caps" data-testid="custom-caps">
                {caps}
              </span>
            )}
            {v.source === 'plain' && (
              <span className="quiet">
                The reader is unavailable; your words were read by keywords.
              </span>
            )}
          </p>
        }
      />
    );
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
    </div>
  );
}
