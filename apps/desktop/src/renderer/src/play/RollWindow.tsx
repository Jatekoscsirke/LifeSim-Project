/**
 * The roll window (D88): the odds as a vertical ladder with the d20 on the target
 * line, the bonus on its left and the number to beat on its right. Roll tumbles the
 * die until the engine's result is in, then it lands on the real face, that outcome's
 * row lights up and the sum is shown. A click skips the tumble. The die is Dave's 3D
 * model (die3d.ts), thrown and landed in 3D; where 3D can't run, the flat line-drawn
 * die tumbles instead (at least ROLL_MS). The engine rolls before the die moves: the
 * animation is only for show.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { RollResultView, SceneOddsView } from '../../../shared/api';
import { OUTCOME_NAMES, signed } from './odds';
import { Die3D } from './die3d';

/** The shortest tumble, so even an instant result feels rolled. */
export const ROLL_MS = 900;

/** Where the window is: not rolled yet, tumbling, or landed on a result. */
export type DieState = { result: RollResultView | null } | null;

/** "rolls 10–13", "roll 20", "rolls 1–3, 20" or "out of reach", from the engine's face table. */
export function facesLabel(faces: number[], step: number): string {
  const hit = faces.map((s, i) => (s === step ? i + 1 : 0)).filter(Boolean);
  if (!hit.length) return 'out of reach';
  const runs: string[] = [];
  let start = hit[0]!;
  let prev = start;
  for (const f of [...hit.slice(1), 0]) {
    if (f === prev + 1) {
      prev = f;
      continue;
    }
    runs.push(start === prev ? `${start}` : `${start}\u2013${prev}`);
    start = prev = f;
  }
  return `${hit.length === 1 ? 'roll' : 'rolls'} ${runs.join(', ')}`;
}

/** The sum under a landed die: "15 + 4 = 19". */
export function rollSum(r: RollResultView): string {
  const op = r.bonus < 0 ? '\u2212' : '+';
  return `${r.roll} ${op} ${Math.abs(r.bonus)} = ${r.roll + r.bonus}`;
}

// The d20 seen from one face: an outer hexagon, the top face as a triangle, and nine side faces.
const T: [number, number] = [0, -60];
const R: [number, number] = [46, 12];
const L: [number, number] = [-46, 12];
const H: [number, number][] = [
  [0, -95],
  [82, -47.5],
  [82, 47.5],
  [0, 95],
  [-82, 47.5],
  [-82, -47.5],
];
type Pt = [number, number];
const SIDES: { pts: [Pt, Pt, Pt]; n: string; turn?: number; big?: boolean }[] = [
  { pts: [T, H[5]!, H[0]!], n: '18' },
  { pts: [T, H[0]!, H[1]!], n: '4' },
  { pts: [T, L, H[5]!], n: '2', turn: -28, big: true },
  { pts: [T, H[1]!, R], n: '14', turn: 28, big: true },
  { pts: [L, R, H[3]!], n: '8', turn: 0, big: true },
  { pts: [L, H[4]!, H[5]!], n: '7' },
  { pts: [R, H[1]!, H[2]!], n: '9' },
  { pts: [L, H[3]!, H[4]!], n: '10' },
  { pts: [R, H[2]!, H[3]!], n: '16' },
];
const pts = (p: [number, number][]) => p.map((q) => q.join(',')).join(' ');

/** The line-drawn d20, with `face` on its top face. */
export function D20(props: { face: number }) {
  return (
    <svg className="d20" viewBox="-112 -112 224 224" aria-hidden="true">
      <defs>
        <radialGradient id="d20-top" cx=".5" cy=".55" r=".6">
          <stop offset="0" className="d20-top-in" />
          <stop offset="1" className="d20-top-out" />
        </radialGradient>
      </defs>
      <polygon className="d20-body" points={pts(H)} />
      <polygon className="d20-face top" points={pts([T, R, L])} fill="url(#d20-top)" />
      {SIDES.map((s) => {
        const cx = (s.pts[0][0] + s.pts[1][0] + s.pts[2][0]) / 3;
        const cy = (s.pts[0][1] + s.pts[1][1] + s.pts[2][1]) / 3;
        const turn = s.turn ?? (Math.atan2(cy, cx) * 180) / Math.PI + 90;
        return (
          <g key={s.n}>
            <polygon className="d20-face" points={pts(s.pts)} />
            <text
              className={`d20-side${s.big ? ' big' : ''}`}
              x={cx}
              y={cy + 1}
              transform={`rotate(${turn} ${cx} ${cy})`}
            >
              {s.n}
            </text>
          </g>
        );
      })}
      <polygon className="d20-rim" points={pts(H)} />
      <text className="d20-num" x="0" y="-11" data-testid="roll-face">
        {props.face}
      </text>
    </svg>
  );
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The roll window. `die` is set by the caller: null before the roll, then the result. */
export function RollWindow(props: {
  view: SceneOddsView;
  die: DieState;
  onRoll: () => void;
  onRethink: () => void;
  onClose: () => void;
  /** The second button's word (Rethink in a scene, Change for a typed action). */
  rethinkLabel?: string;
  /** Extra lines under the words, such as an own deed's months and caps. */
  head?: ReactNode;
  testid?: string;
  kind?: string;
}) {
  const v = props.view;
  const result = props.die?.result ?? null;
  const rolling = props.die !== null;
  // The die lands once the result is in and the tumble has run its course (or was skipped).
  const [landed, setLanded] = useState(false);
  const [skip, setSkip] = useState(false);
  const [face, setFace] = useState(20);
  const started = useRef(0);
  // The 3D die: loading, shown, or failed (then the flat die stays).
  const [three, setThree] = useState<'loading' | 'ok' | 'failed'>('loading');
  const die3d = useRef<Die3D | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const windowRef = useRef<HTMLDivElement | null>(null);
  const dieRef = useRef<HTMLDivElement | null>(null);
  /** Which die this roll uses, fixed when it starts so a late model load can't switch mid-roll. */
  const mode = useRef<'3d' | '2d' | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let d: Die3D;
    try {
      d = new Die3D(canvas);
    } catch {
      setThree('failed');
      return;
    }
    die3d.current = d;
    const place = () => {
      const w = windowRef.current?.getBoundingClientRect();
      const r = dieRef.current?.getBoundingClientRect();
      if (!w || !r) return;
      d.layout(
        w.width,
        w.height,
        r.left - w.left + r.width / 2,
        r.top - w.top + r.height / 2,
        r.width,
      );
    };
    place();
    const watch = new ResizeObserver(place);
    if (windowRef.current) watch.observe(windowRef.current);
    d.load().then(
      () => setThree('ok'),
      () => setThree('failed'),
    );
    return () => {
      watch.disconnect();
      d.dispose();
      die3d.current = null;
    };
  }, []);

  // Start, reset and skip, for whichever die this roll uses.
  useEffect(() => {
    if (!rolling) {
      mode.current = null;
      started.current = 0;
      setLanded(false);
      setSkip(false);
      setFace(20);
      die3d.current?.idle();
      return;
    }
    if (mode.current) return;
    mode.current = three === 'ok' && die3d.current ? '3d' : '2d';
    started.current = Date.now();
    if (mode.current === '3d' && !reducedMotion()) die3d.current!.throw();
  }, [rolling, three]);

  // The 3D die lands on the engine's face once it is known.
  useEffect(() => {
    if (mode.current !== '3d' || !result || landed) return;
    die3d.current?.land(
      result.roll,
      () => {
        setFace(result.roll);
        setLanded(true);
      },
      reducedMotion(),
    );
  }, [result, landed, three]);

  useEffect(() => {
    if (mode.current === '3d' && skip) die3d.current?.skip();
  }, [skip]);

  // The flat die: faces flicker while it tumbles, then it lands.
  useEffect(() => {
    if (!rolling || mode.current !== '2d' || landed) return;
    if (result && (skip || reducedMotion())) {
      setFace(result.roll);
      setLanded(true);
      return;
    }
    // A scrambled walk through all twenty faces, for show only.
    let tick = 0;
    const flicker = window.setInterval(() => setFace(((tick++ * 7 + 3) % 20) + 1), 70);
    const wait = result ? Math.max(0, started.current + ROLL_MS - Date.now()) : -1;
    const land =
      wait >= 0
        ? window.setTimeout(() => {
            setFace(result!.roll);
            setLanded(true);
          }, wait)
        : 0;
    return () => {
      window.clearInterval(flicker);
      if (land) window.clearTimeout(land);
    };
  }, [rolling, result, skip, landed]);

  const phase = !rolling ? 'ready' : landed && result ? 'landed' : 'rolling';
  const step = phase === 'landed' ? result!.step : -1;
  const row = (s: number) => {
    const p = v.odds[s] ?? 0;
    const tone = s >= 3 ? 'good' : s === 2 ? 'mid' : 'bad';
    const state = step < 0 ? '' : s === step ? ' hit' : ' dim';
    return (
      <div
        key={s}
        className={`roll-row chance s${s} ${tone}${p === 0 ? ' zero' : ''}${state}`}
        data-testid={`roll-row-${s}`}
      >
        <i className="roll-fill" style={{ width: `${p}%` }} />
        <span className="roll-name">{OUTCOME_NAMES[s]}</span>
        <em className="roll-faces">{facesLabel(v.faces, s)}</em>
        <b className="roll-pct">{p}%</b>
      </div>
    );
  };

  // Over the whole screen, HUD included, whatever panel it is opened from.
  return createPortal(
    <div className="roll-veil" data-testid="roll-window" data-phase={phase}>
      <div
        ref={windowRef}
        onClick={() => phase === 'rolling' && setSkip(true)}
        className={`roll-window${three === 'ok' ? ' three' : ''}`}
        data-testid={props.testid ?? 'odds-card'}
        data-kind={props.kind}
        role="dialog"
        aria-label="Your odds"
      >
        <canvas className="roll-3d" ref={canvasRef} aria-hidden="true" />
        <i className="roll-pin tl" />
        <i className="roll-pin tr" />
        <i className="roll-pin bl" />
        <i className="roll-pin br" />
        <div className="roll-crest">{phase === 'landed' ? 'The die is cast' : 'Your odds'}</div>
        <div className="roll-kicker">
          {v.attribute} · {v.boldness}
        </div>
        <p className="roll-words odds-text">“{v.text}”</p>
        {v.note && <p className="roll-note">{v.note}</p>}
        {props.head}
        <div className="roll-rule" />
        <div className="roll-ladder" data-testid="odds-chances">
          {row(4)}
          {row(3)}
          {row(2)}
          <div className="roll-stage" title={phase === 'rolling' ? 'Click to skip' : undefined}>
            <i className="roll-line" />
            <i className="roll-glow" />
            <i className="roll-rays" />
            <div className="roll-side l">
              <div className="roll-medal">
                <b>{signed(v.bonus)}</b>
              </div>
              <small>Bonus</small>
            </div>
            <div className={`roll-die ${phase}`} ref={dieRef}>
              <D20 face={face} />
            </div>
            <div className="roll-side r">
              <div className="roll-medal">
                <b>{v.target}</b>
              </div>
              <small>Target</small>
            </div>
          </div>
          {row(1)}
          {row(0)}
        </div>
        {phase === 'landed' ? (
          <>
            <div className="roll-rule" />
            <div className="roll-result" data-testid="roll-result">
              <div className={`roll-outcome s${step}`}>{OUTCOME_NAMES[step]}</div>
              <div className="roll-sum">
                {rollSum(result!)} <em>against {result!.target}</em>
              </div>
            </div>
            <div className="roll-actions">
              <button
                className="roll-btn main"
                data-testid="roll-continue"
                autoFocus
                onClick={props.onClose}
              >
                Continue
              </button>
            </div>
          </>
        ) : (
          <>
            <ul className="roll-mods" data-testid="odds-mods">
              {v.mods.map((m) => (
                <li key={m.label} className={m.value < 0 ? 'minus' : m.value > 0 ? 'plus' : ''}>
                  <span>{m.label}</span>
                  <b>{signed(m.value)}</b>
                </li>
              ))}
            </ul>
            <p className="roll-why">
              d20 {signed(v.bonus)} against {v.target} · {v.targetWhy}
            </p>
            <div className="roll-actions">
              <button
                className="roll-btn main"
                data-testid="odds-roll"
                disabled={phase !== 'ready'}
                autoFocus
                onClick={props.onRoll}
              >
                {phase === 'rolling' ? 'Rolling…' : 'Roll'}
              </button>
              <button
                className="roll-btn ghost"
                data-testid="odds-rethink"
                disabled={phase !== 'ready'}
                onClick={props.onRethink}
              >
                {props.rethinkLabel ?? 'Rethink'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
