/**
 * The game-style play screen, step 1 (Dave, 2026-12-18): one dialogue box with only the
 * current moment, and big choice buttons that show just the attribute and the risk.
 * Older story is in the Chronicle; odds and modifiers are one hover away.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { EventLogEntry } from '@hollow/shared';
import type {
  CreationInfo,
  SceneOddsView,
  UntoldView,
  YearCardView,
  YearStoryView,
} from '../../../shared/api';
import { Icon } from '../icons';
import { RewardIcons, SIZE_TEXT } from '../YearCard';
import { currentMoment, feedItems, pageText, speechParts, type FeedItem } from './moment';
import { gainsOf } from './hudText';
import { oddsLine } from './odds';

/** What the dialogue box shows: the moment, split into pages, and which page is open. */
export interface MomentView {
  /** The player's own words that started the moment, with the result word. */
  said: { text: string; outcome: string | null } | null;
  pages: string[];
  page: number;
  /** The year's facts gained in this moment ("This year: ..."). */
  facts: string[];
  /** True on the last page: the choices show. */
  done: boolean;
  next: () => void;
}

function itemText(item: FeedItem): string {
  if (item.kind === 'facts') return item.text;
  const e = item.e;
  if (e.kind === 'year') return '';
  const text = typeof e.data.text === 'string' ? e.data.text : e.summary;
  return item.kind === 'entry' && item.count && item.count > 1 ? `${text} (×${item.count})` : text;
}

/** Reads the current moment out of the log and keeps the open page. */
export function useMoment(log: EventLogEntry[]): MomentView & { yearLine: string | null } {
  const moment = useMemo(() => currentMoment(feedItems(log)), [log]);
  const view = useMemo(() => {
    let said: MomentView['said'] = null;
    let yearLine: string | null = null;
    const story: string[] = [];
    const facts: string[] = [];
    for (const item of moment) {
      if (item.kind === 'reply') {
        said = {
          text: String(item.e.data.text ?? ''),
          outcome: typeof item.e.data.outcome === 'string' ? item.e.data.outcome : null,
        };
      } else if (item.kind === 'facts') facts.push(item.text);
      else if (item.e.kind === 'year')
        yearLine = `Year ${item.e.year} begins. You are ${item.e.age}.`;
      else story.push(itemText(item));
    }
    const text = story.filter(Boolean).join('\n\n') || yearLine || '';
    return { said, facts, pages: pageText(text), yearLine };
  }, [moment]);
  const key = moment.at(-1)?.e.seq ?? -1;
  const [at, setAt] = useState<{ key: number; page: number }>({ key, page: 0 });
  const page = at.key === key ? Math.min(at.page, view.pages.length - 1) : 0;
  const done = page >= view.pages.length - 1;
  const next = () => setAt({ key, page: Math.min(page + 1, view.pages.length - 1) });
  return { ...view, page, done, next };
}

/** Narration with spoken lines in gold. */
function Spoken({ text }: { text: string }) {
  return (
    <>
      {speechParts(text).map((p, i) =>
        p.speech ? (
          <span key={i} className="speech">
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** The dialogue box: a name tag, the current page, the facts, and the write line. */
export function DialogueBox(props: {
  name: string;
  m: MomentView;
  story: YearStoryView | null;
  /** Set when this moment's story never arrived (D101). */
  untold: UntoldView | null;
  busy: boolean;
  onRetell: () => void;
  /** The speaker's portrait, standing on the box's top left in a scene. */
  portrait?: string | null;
  onChronicle: () => void;
  children: ReactNode;
}) {
  const { m, untold } = props;
  const missing = !props.busy && (Boolean(untold) || props.story?.source === 'plain');
  useEffect(() => {
    if (m.done) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        m.next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [m]);
  return (
    <section
      className={`dialogue ${props.portrait ? 'with-portrait' : ''}`}
      data-testid="dialogue"
      aria-live="polite"
    >
      {props.portrait && (
        <div className="speaker-portrait">
          <img src={props.portrait} alt="" data-testid="speaker-portrait" />
        </div>
      )}
      <span className="dialogue-tag" data-testid="dialogue-name">
        {props.name}
      </span>
      <button
        className="dialogue-chronicle"
        data-testid="open-chronicle"
        title="The Chronicle: everything that happened so far"
        onClick={props.onChronicle}
      >
        <Icon name="scroll" size={18} />
        <span>Chronicle</span>
      </button>
      <div
        className={`dialogue-body ${m.done ? '' : 'more'}`}
        onClick={m.done ? undefined : m.next}
      >
        {m.said && (
          <p className="dialogue-said" data-testid="dialogue-said">
            “{m.said.text}”
            {m.said.outcome && <b className={`outcome ${m.said.outcome}`}> {m.said.outcome}</b>}
          </p>
        )}
        <p className="dialogue-text" data-testid="dialogue-text">
          <Spoken text={m.pages[m.page] ?? ''} />
        </p>
        {m.done &&
          gainsOf(m.facts).length === 0 &&
          m.facts.map((f) => (
            <p key={f} className="dialogue-facts" data-testid="dialogue-facts">
              <Icon name="star" size={13} /> {f}
            </p>
          ))}
        {missing && m.done && (
          <>
            {untold?.facts && m.facts.length === 0 && (
              <p className="dialogue-facts" data-testid="untold-facts">
                <Icon name="star" size={13} /> {untold.facts}
              </p>
            )}
            <p className="dialogue-note" data-testid="untold">
              The story for this moment didn't arrive. Your result is saved.{' '}
              <button type="button" className="link" data-testid="retell" onClick={props.onRetell}>
                Try again
              </button>
            </p>
          </>
        )}
        {!m.done && (
          <button
            className="dialogue-next"
            data-testid="dialogue-next"
            aria-label="Next page"
            onClick={(e) => {
              e.stopPropagation();
              m.next();
            }}
          >
            {m.page + 1} / {m.pages.length} ▸
          </button>
        )}
      </div>
      {props.children}
    </section>
  );
}

/** One big choice: icon, a short label, and tags on the right. */
function Choice(props: {
  icon: string;
  label: ReactNode;
  tags: ReactNode;
  title?: string;
  testid?: string;
  className?: string;
  disabled: boolean;
  onClick: () => void;
  extra?: Record<string, string>;
}) {
  return (
    <button
      className={`big-choice ${props.className ?? ''}`}
      data-testid={props.testid}
      title={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
      {...props.extra}
    >
      <span className="choice-seal" aria-hidden="true">
        <Icon name={props.icon} size={22} />
      </span>
      <span className="big-choice-label">{props.label}</span>
      <span className="big-choice-tags">{props.tags}</span>
    </button>
  );
}

/** The chance of success or better, in percent. */
export function successChance(v: SceneOddsView): number {
  return (v.odds[3] ?? 0) + (v.odds[4] ?? 0);
}

/** The risk tag of a scene reply: SAFE for a certain act, otherwise the chance (red). */
function RiskTag({ v }: { v: SceneOddsView | undefined }) {
  if (!v) return null;
  if (v.certain) return <span className="ctag safe">SAFE</span>;
  return <span className="ctag risk">{successChance(v)}%</span>;
}

/** The scene's suggested replies as big buttons, and Walk away. */
export function SceneChoices(props: {
  suggestions: string[];
  hintOdds: Record<string, SceneOddsView>;
  info: CreationInfo;
  busy: boolean;
  onSay: (t: string) => void;
  onLeave: () => void;
}) {
  const statKey = (name: string | undefined) =>
    props.info.stats.find((s) => s.name === name)?.key ?? 'feather';
  return (
    <>
      {props.suggestions.map((t) => {
        const v = props.hintOdds[t];
        return (
          <Choice
            key={t}
            icon={statKey(v?.attribute)}
            label={t}
            title={v ? oddsLine(v) : undefined}
            testid="scene-suggestion"
            disabled={props.busy}
            onClick={() => props.onSay(t)}
            tags={
              v && (
                <>
                  <span className="ctag">{v.attribute.toUpperCase()}</span>
                  <RiskTag v={v} />
                </>
              )
            }
          />
        );
      })}
      <button
        className="link walk-away"
        data-testid="scene-leave"
        disabled={props.busy}
        onClick={props.onLeave}
      >
        Walk away
      </button>
    </>
  );
}

/** The details of a year option, for its hover. */
/** How much the year will hold (D46), as the short line under an option's name. */
const SIZE_LINE: Record<string, string> = {
  instant: 'Quick, plays itself',
  quiet: 'One moment',
  normal: 'A few moments',
  big: 'A whole story',
};

function yearOptionTitle(o: YearCardView['options'][number]): string {
  return [
    o.paths.join(', '),
    o.gains && `Gains: ${o.gains}${o.bonusPct > 0 ? ` (+${o.bonusPct}%)` : ''}`,
    o.risk ?? 'No real danger',
    SIZE_TEXT[o.size],
    o.wildcard
      ? 'A different road: something you have barely tried. A new path starts fast.'
      : o.reasons.length > 0 && `Suits you: ${o.reasons.join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** An icon for a year option, from its main path. */
const PATH_ICONS: Record<string, string> = {
  warrior: 'swords',
  mercenary: 'swords',
  scholar: 'book',
  arcane: 'book',
  craft: 'hammer',
  hearth: 'heart',
  healer: 'heart',
  wilds: 'compass',
  wanderer: 'map',
  shadow: 'perception',
  court: 'charisma',
  faith: 'cross',
  trade: 'coins',
};
export function pathIcon(paths: string[]): string {
  return PATH_ICONS[(paths[0] ?? '').toLowerCase()] ?? 'star';
}

/** This year's paths (D31) as big buttons: the main gain and SAFE or RISKY. */
export function YearChoices(props: {
  card: YearCardView;
  busy: boolean;
  reveal: boolean;
  onPick: (id: string) => void;
  onLater: () => void;
}) {
  const { card } = props;
  return (
    <div className="year-choices" data-testid="year-card">
      <div className="year-choices-head">
        <span>What will you do this year?</span>
        <button className="link" data-testid="yc-later" onClick={props.onLater}>
          Decide later
        </button>
      </div>
      {card.warning && (
        <p className="yc-warning" data-testid="yc-warning">
          {card.warning}
        </p>
      )}
      {card.options.map((o) => (
        <Choice
          key={o.id}
          className={`yc-option ${o.wildcard ? 'wild' : ''} ${o.lead ? 'lead' : ''}`}
          icon={o.lead ? 'scroll' : pathIcon(o.paths)}
          testid={`yc-${o.id}`}
          extra={{ 'data-size': o.size }}
          title={yearOptionTitle(o)}
          disabled={props.busy}
          onClick={() => props.onPick(o.id)}
          label={
            <>
              {o.name}
              <small className="yc-sub" data-testid="yc-sub">
                {o.wildcard && <span className="yc-sub-wild">A different road · </span>}
                {o.lead && <span className="yc-sub-follow">Follow-up · </span>}
                {SIZE_LINE[o.size] ?? ''}
              </small>
              {props.reveal && (
                <small className="yc-debug" data-testid="yc-debug">
                  {' '}
                  {o.id} · score {o.score ?? 'n/a'}
                </small>
              )}
            </>
          }
          tags={
            <>
              <RewardIcons rewards={o.rewards} />
              {o.gains && (
                <span className="ctag">{o.gains.split(',')[0]!.trim().toUpperCase()}</span>
              )}
              <span className={`ctag ${o.risky ? 'risk' : 'safe'}`}>
                {o.risky ? 'RISKY' : 'SAFE'}
              </span>
            </>
          }
        />
      ))}
    </div>
  );
}
