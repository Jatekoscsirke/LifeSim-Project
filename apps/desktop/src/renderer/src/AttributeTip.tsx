/**
 * Attribute tooltips (Dave, 2026-12-17): hover or focus an attribute to see what
 * uses it. Everything shown comes from the engine's attribute guide, so it stays
 * correct as rules and content change.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { AttributeGuideBook } from '@hollow/shared';

const WIDTH = 320;
/** Option names listed before "and N more". */
const OPTION_NAMES = 4;

/** The roll bonus for a value: how many of the engine's bonus steps it reaches. */
export function rollBonus(steps: number[], value: number): number {
  return steps.filter((s) => value >= s).length;
}

const sentence = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) + '.' : '');

export function AttributeTipBody({
  guide,
  statKey,
  value,
  age,
}: {
  guide: AttributeGuideBook;
  statKey: string;
  value: number;
  /** The character's age: only the year options open now are listed. None: a whole life's. */
  age?: number;
}) {
  const a = guide.attributes.find((x) => x.key === statKey);
  if (!a) return null;
  const bonus = rollBonus(guide.bonusSteps, value);
  const next = guide.bonusSteps[bonus];
  const open =
    age === undefined
      ? a.options
      : a.options.filter((o) => age >= o.min && (o.max === null || age <= o.max));
  const shown = open.slice(0, OPTION_NAMES);
  const more = open.length - shown.length;
  return (
    <>
      <div className="tip-head">
        <b>{a.name}</b>
        <span>
          {value} · roll bonus +{bonus}
          {next !== undefined ? ` (next at ${next})` : ''}
        </span>
      </div>
      {a.about && <p className="tip-about">{sentence(a.about)}</p>}
      <dl className="tip-uses">
        {a.paths.length > 0 && (
          <>
            <dt>Key to paths</dt>
            <dd>{a.paths.join(', ')}</dd>
          </>
        )}
        {a.scenes.length > 0 && (
          <>
            <dt>Rolled in scenes</dt>
            <dd>{a.scenes.join(', ')}</dd>
          </>
        )}
        {open.length > 0 && (
          <>
            <dt>
              Raised by {open.length} year option{open.length === 1 ? '' : 's'}
              {age === undefined ? ' in a life' : ` at age ${age}`}
            </dt>
            <dd>
              {shown.map((o) => o.name).join(', ')}
              {more > 0 ? `, and ${more} more` : ''}
            </dd>
          </>
        )}
      </dl>
      {a.notes.map((n) => (
        <p key={n} className="tip-note">
          {n}
        </p>
      ))}
      <ul className="tip-every">
        {guide.everyAttribute.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}

/** Wraps an attribute label; shows its tooltip beside it on hover or keyboard focus. */
export function AttributeTip(props: {
  guide: AttributeGuideBook;
  statKey: string;
  value: number;
  age?: number;
  children: ReactNode;
}) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    // Open toward the side with more room, and keep it inside the window.
    const right = r.left + r.width / 2 < window.innerWidth / 2;
    const left = right
      ? Math.min(r.right + 10, window.innerWidth - WIDTH - 8)
      : Math.max(8, r.left - WIDTH - 10);
    setAt({ left, top: r.top - 8 });
  };
  // Once its height is known, move it up if it would run off the bottom.
  useLayoutEffect(() => {
    if (!at || !tip.current) return;
    const h = tip.current.offsetHeight;
    const top = Math.max(8, Math.min(at.top, window.innerHeight - h - 8));
    if (top !== at.top) setAt({ ...at, top });
  }, [at]);
  return (
    <span
      className="attr-tip-anchor"
      tabIndex={0}
      data-testid={`attr-tip-${props.statKey}`}
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={() => setAt(null)}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={() => setAt(null)}
    >
      {props.children}
      {at &&
        createPortal(
          <div
            ref={tip}
            className="attr-tip"
            role="tooltip"
            style={{ left: at.left, top: at.top, width: WIDTH }}
          >
            <AttributeTipBody
              guide={props.guide}
              statKey={props.statKey}
              value={props.value}
              age={props.age}
            />
          </div>,
          document.body,
        )}
    </span>
  );
}
