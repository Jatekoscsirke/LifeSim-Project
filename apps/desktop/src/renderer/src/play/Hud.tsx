/**
 * The heads-up pieces of the game-style play screen (Dave's concept): the player's
 * portrait badge top left, the gains of the moment top centre, the place banner with
 * the month diamonds top right, the icon rail on the right, and the windows the rail
 * opens over the scene.
 */
import { useEffect, type ReactNode } from 'react';
import type { GameState } from '@hollow/shared';
import playerPortrait from '../assets/player-portrait.webp';
import { Icon } from '../icons';
import { gainsOf, seasonOf } from './hudText';

/** The Actions and Travel panels, opened above the dialogue box. */
export type Tab = 'actions' | 'travel';

/** Top left: the portrait in its gold ring, name, age, year, background, health and coin. */
export function PlayerBadge(props: { state: GameState; background: string }) {
  const c = props.state.character;
  const health = Math.max(0, Math.min(100, c.health));
  return (
    <header className="hud-player">
      <img className="hud-portrait" src={playerPortrait} alt="" data-testid="player-portrait" />
      <div className="hud-player-text">
        <h1>{c.name}</h1>
        <p>
          Age <span data-testid="age">{c.age}</span> · Year {props.state.meta.currentYear}
          {props.background && <> · {props.background}</>}
          {props.state.meta.debugUsed && (
            <small className="debug-mark" title="The debug panel changed this life (D63)">
              {' '}
              debug
            </small>
          )}
        </p>
        <div className="hud-vitals">
          <div className="hud-health" title={`Health ${health}%`} data-testid="health">
            <div style={{ width: `${health}%` }} />
          </div>
          <span className="hud-coin" title="Gold">
            <i /> <span data-testid="gold">{c.money}</span>
          </span>
        </div>
      </div>
    </header>
  );
}

/** Top centre: what the moment just gave, as small framed chips. */
export function GainChips(props: { facts: string[] }) {
  const gains = gainsOf(props.facts);
  if (gains.length === 0) return null;
  return (
    <div className="hud-gains" data-testid="gains" title={props.facts.join('\n')}>
      {gains.map((g) => (
        <span key={g} className="hud-gain">
          {g}
        </span>
      ))}
    </div>
  );
}

/** Top right: the place name, realm and season, and the year's months as diamonds. */
export function PlaceBanner(props: {
  place: string;
  realm: string;
  monthsLeft: number;
  monthsPerYear: number;
  /**
   * An activity that ran on into this year (D84): its months show as dim diamonds.
   * `pending` is one from this year that will run into the next.
   */
  carry?: { label: string; months: number; pending: boolean } | null;
}) {
  const { monthsLeft, monthsPerYear } = props;
  const carry = props.carry ?? null;
  const taken = carry && !carry.pending ? carry.months : 0;
  const months = (n: number) => (n === 1 ? '1 month' : `${n} months`);
  const title =
    `${monthsLeft} of ${monthsPerYear} months left this year` +
    (carry
      ? carry.pending
        ? `. ${carry.label} runs ${months(carry.months)} into next year.`
        : `. ${months(carry.months)} went to finishing what you started: ${carry.label}.`
      : '');
  return (
    <div className="hud-place">
      <div data-testid="location">
        <h2 data-testid="place-name" className={props.place.length > 16 ? 'long' : ''}>
          {props.place}
        </h2>
        <p>
          {props.realm}
          <span className="hud-season">
            {props.realm && ' · '}
            {seasonOf(monthsLeft, monthsPerYear)}
          </span>
        </p>
      </div>
      <div className="hud-months" data-testid="months-box" title={title}>
        <span>
          Months <b data-testid="months">{monthsLeft}</b>
        </span>
        {Array.from({ length: monthsPerYear }, (_, i) => (
          <i
            key={i}
            className={i < monthsLeft ? 'on' : i >= monthsPerYear - taken ? 'carried' : ''}
          />
        ))}
      </div>
    </div>
  );
}

export interface RailItem {
  id: string;
  icon: string;
  label: string;
  active?: boolean;
  later?: string;
  onClick?: () => void;
}

/** The icon rail on the right: diamond buttons, each with its name on hover. */
export function IconRail(props: { items: RailItem[] }) {
  return (
    <nav className="hud-rail" aria-label="Game menu">
      {props.items.map((it) => (
        <button
          key={it.id}
          className={`hud-rail-btn ${it.active ? 'active' : ''}`}
          data-testid={`rail-${it.id}`}
          aria-label={it.label}
          disabled={Boolean(it.later)}
          title={it.later ? `${it.label}: arrives in ${it.later}` : undefined}
          onClick={it.onClick}
        >
          <span className="hud-rail-diamond">
            <Icon name={it.icon} size={20} />
          </span>
          <span className="hud-rail-label">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** A framed window over the scene, closed by × or Escape. */
export function HudWindow(props: {
  title: string;
  onClose: () => void;
  wide?: boolean;
  testid?: string;
  children: ReactNode;
}) {
  const { onClose } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <section
      className={`hud-window frame ${props.wide ? 'wide' : ''}`}
      data-testid={props.testid}
      role="dialog"
      aria-label={props.title}
    >
      <div className="hud-window-head">
        <span>{props.title}</span>
        <button aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="hud-window-body">{props.children}</div>
    </section>
  );
}

/** The round hourglass button, bottom right. */
export function Hourglass(props: {
  label: string;
  title?: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="hud-hourglass"
      data-testid="age-up"
      disabled={props.disabled}
      title={props.title}
      onClick={props.onClick}
    >
      <span className="hud-hourglass-ring">
        <Icon name="hourglass" size={44} />
      </span>
      <span className="hud-hourglass-label">{props.label}</span>
    </button>
  );
}
