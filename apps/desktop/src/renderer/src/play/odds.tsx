/** The odds card (D44) and the short odds line shown when hovering a suggested reply. */
import type { SceneOddsView } from '../../../shared/api';

export const OUTCOME_NAMES = ['Disaster', 'Failure', 'Mixed', 'Success', 'Triumph'];

export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0';
}

/** One line for a hover: the chances in short form. */
export function oddsLine(v: SceneOddsView): string {
  const head = `${v.attribute}, ${v.boldness} \u00b7 d20 ${signed(v.bonus)} vs ${v.target}`;
  const chances = v.odds.map((p, i) => `${OUTCOME_NAMES[i]} ${p}%`).join(' \u00b7 ');
  return `${head}\n${chances}${v.estimate ? '\n(estimate; your exact odds show when you choose it)' : ''}`;
}

/** The odds card (D44): every modifier, the target and the chances, then Roll or Rethink. */
export function OddsCard(props: {
  view: SceneOddsView;
  busy: boolean;
  onRoll: () => void;
  onRethink: () => void;
}) {
  const v = props.view;
  return (
    <div className="odds-card" data-testid="odds-card">
      <div className="odds-head">
        <b>Your odds</b> · {v.attribute}, {v.boldness}
      </div>
      <p className="odds-text">“{v.text}”</p>
      {v.note && <p className="odds-note quiet small">{v.note}</p>}
      <ul className="odds-mods" data-testid="odds-mods">
        {v.mods.map((m) => (
          <li key={m.label} className={m.value < 0 ? 'minus' : m.value > 0 ? 'plus' : ''}>
            <span>{m.label}</span>
            <b>{signed(m.value)}</b>
          </li>
        ))}
      </ul>
      <p className="odds-target">
        d20 <b>{signed(v.bonus)}</b> against <b>{v.target}</b>{' '}
        <small className="quiet">({v.targetWhy})</small>
      </p>
      <div className="odds-bar" data-testid="odds-chances">
        {v.odds.map((p, i) => (
          <span key={i} className={`chance s${i}`} style={{ flexGrow: Math.max(p, 4) }}>
            {OUTCOME_NAMES[i]} {p}%
          </span>
        ))}
      </div>
      <div className="odds-actions">
        <button data-testid="odds-roll" disabled={props.busy} onClick={props.onRoll}>
          Roll
        </button>
        <button
          className="ghost"
          data-testid="odds-rethink"
          disabled={props.busy}
          onClick={props.onRethink}
        >
          Rethink
        </button>
      </div>
    </div>
  );
}
