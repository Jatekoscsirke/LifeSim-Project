/** The top bar: age, year, health, gold, place, months left and the settings button. */
import type { ReactNode } from 'react';
import type { GameState } from '@hollow/shared';
import { Icon } from '../icons';

export function TopBar(props: {
  state: GameState;
  realmName: (id: string | null | undefined) => string;
  monthsPerYear: number;
  onSettings: () => void;
}) {
  const { state, realmName } = props;
  const c = state.character;
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const health = Math.max(0, Math.min(100, c.health));
  return (
    <header className="g-top frame">
      <TopItem
        icon="compass"
        label="Age"
        value={
          <span data-testid="age">
            {c.age}
            {state.meta.debugUsed && (
              <small className="debug-mark" title="The debug panel changed this life (D63)">
                {' '}
                debug
              </small>
            )}
          </span>
        }
      />
      <TopItem icon="cross" label="Year" value={state.meta.currentYear} />
      <div className="top-item">
        <span className="heart">
          <Icon name="heart" />
        </span>
        <div className="health">
          <span>
            Health <b>{health}%</b>
          </span>
          <div className="bar">
            <div style={{ width: `${health}%` }} />
          </div>
        </div>
      </div>
      <TopItem icon="coins" label="Gold" value={<span data-testid="gold">{c.money}</span>} />
      <TopItem
        icon="pin"
        label=""
        value={
          <span data-testid="location">
            {here ? `${here.name}, ${realmName(here.regionId)}` : 'Unknown'}
          </span>
        }
      />
      <TopItem
        icon="hourglass"
        label=""
        value={
          <span>
            <b data-testid="months">{state.meta.monthsLeft}</b> / {props.monthsPerYear} Months
          </span>
        }
      />
      <button className="icon-button" aria-label="Settings" onClick={props.onSettings}>
        <Icon name="gear" size={22} />
      </button>
    </header>
  );
}

function TopItem(props: { icon: string; label: string; value: ReactNode }) {
  return (
    <div className="top-item">
      <Icon name={props.icon} />
      <span>
        {props.label && <>{props.label} </>}
        <b>{props.value}</b>
      </span>
    </div>
  );
}
