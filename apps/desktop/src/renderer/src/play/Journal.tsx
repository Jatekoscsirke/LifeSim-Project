/**
 * The Journal (D91): the promises, debts, mysteries and grudges a life has left open,
 * and how the closed ones ended. Dave's pick of the concepts (clean ledger, 2026-12-19):
 * built from the play screen's own pieces, the gold plate, outlined chips, arrow rows
 * like the year choices and diamond pips like the months.
 */
import { useEffect, useMemo, useState } from 'react';
import type { JournalThreadView, JournalView } from '../../../shared/api';
import { Icon } from '../icons';
import { api } from '../ui';
import { pickPortrait } from './art';
import { VILLAGER_ART } from './artFiles';

type Kind = JournalThreadView['kind'];
type Filter = 'all' | Kind | 'closed';

const KIND_ICON: Record<Kind, string> = {
  promise: 'heart',
  debt: 'coins',
  mystery: 'perception',
  grudge: 'dagger',
};
const KIND_NAME: Record<Kind, string> = {
  promise: 'Promise',
  debt: 'Debt',
  mystery: 'Mystery',
  grudge: 'Grudge',
};
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'promise', label: 'Promises' },
  { id: 'debt', label: 'Debts' },
  { id: 'mystery', label: 'Mysteries' },
  { id: 'grudge', label: 'Grudges' },
  { id: 'closed', label: 'Closed' },
];
const STATUS_NAME: Record<JournalThreadView['status'], string> = {
  open: 'Open',
  faded: 'Faded',
  kept: 'Kept',
  paid: 'Paid',
  solved: 'Solved',
  settled: 'Settled',
  broken: 'Broken',
};

/** Diamond pips like the months counter: one lit for each year left. */
function Pips(props: { left: number | null; of: number }) {
  if (props.left === null) return <span className="jr-chip dashed">Never fades</span>;
  return (
    <span className="jr-pips" aria-label={`${props.left} years left`}>
      {Array.from({ length: Math.max(props.of, props.left) }, (_, i) => (
        <i key={i} className={i < props.left! ? 'on' : ''} />
      ))}
    </span>
  );
}

function StatusChip(props: { status: JournalThreadView['status'] }) {
  const tone = props.status === 'broken' ? 'red' : props.status === 'faded' ? 'dim' : '';
  return <span className={`jr-chip ${tone}`}>{STATUS_NAME[props.status]}</span>;
}

export function Journal(props: { saveId: string; version: unknown; onClose: () => void }) {
  const { onClose, saveId } = props;
  const [view, setView] = useState<JournalView | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void api.journal(saveId).then((v) => live && setView(v));
    return () => {
      live = false;
    };
  }, [saveId, props.version]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const open = useMemo(
    () => (view?.open ?? []).filter((t) => filter === 'all' || t.kind === filter),
    [view, filter],
  );
  const closed = filter === 'all' || filter === 'closed' ? (view?.closed ?? []) : [];
  const shownOpen = filter === 'closed' ? [] : open;
  const shown = [...shownOpen, ...closed];
  const sel = shown.find((t) => t.id === picked) ?? shown[0] ?? null;
  const count = (f: Filter) =>
    f === 'all'
      ? (view?.open.length ?? 0)
      : f === 'closed'
        ? (view?.closed.length ?? 0)
        : (view?.open.filter((t) => t.kind === f).length ?? 0);

  const row = (t: JournalThreadView) => (
    <button
      key={t.id}
      className={`jr-row ${sel?.id === t.id ? 'sel' : ''} ${t.status === 'open' ? '' : 'done'}`}
      data-testid={`journal-row-${t.id}`}
      onClick={() => setPicked(t.id)}
    >
      <span className="jr-row-icon">
        <Icon name={KIND_ICON[t.kind]} size={22} />
      </span>
      <span className="jr-row-text">
        <span className="jr-row-line">{t.text}</span>
        <small>
          {t.status === 'open'
            ? t.person
              ? `${t.person.name}, ${t.person.role}`
              : `Year ${t.year}`
            : `Year ${t.closedYear ?? t.year}`}
        </small>
      </span>
      {t.status === 'open' ? (
        <Pips left={t.yearsLeft} of={view?.fadeYears ?? 5} />
      ) : (
        <StatusChip status={t.status} />
      )}
    </button>
  );

  const portrait =
    sel?.portraitKey && sel.person
      ? pickPortrait(VILLAGER_ART, `${saveId}:${sel.portraitKey}`)
      : null;

  return (
    <section className="journal" role="dialog" aria-label="Journal" data-testid="window-journal">
      <i className="jr-dia tl" />
      <i className="jr-dia tr" />
      <i className="jr-dia bl" />
      <i className="jr-dia br" />
      <div className="jr-plate">Journal</div>
      <header className="jr-bar">
        <span className="jr-count">
          {view ? `${view.open.length} of ${view.maxOpen} open` : ''}
        </span>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={`jr-tag ${filter === f.id ? 'on' : ''}`}
            data-testid={`journal-filter-${f.id}`}
            onClick={() => {
              setFilter(f.id);
              setPicked(null);
            }}
          >
            {f.id !== 'all' && f.id !== 'closed' && <Icon name={KIND_ICON[f.id]} size={14} />}
            {f.label} <b>{count(f.id)}</b>
          </button>
        ))}
        <button className="jr-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      {view && shown.length === 0 ? (
        <p className="jr-empty" data-testid="journal-empty">
          {filter === 'all' || filter === 'closed'
            ? 'Nothing owed, sworn or unanswered yet. Promises, debts, mysteries and grudges your scenes and deeds leave open are written here.'
            : `No open ${FILTERS.find((f) => f.id === filter)!.label.toLowerCase()}.`}
        </p>
      ) : (
        <div className="jr-body">
          <div className="jr-list">
            {shownOpen.length > 0 && <div className="jr-group">Open</div>}
            {shownOpen.map(row)}
            {closed.length > 0 && <div className="jr-group">Closed</div>}
            {closed.map(row)}
          </div>
          {sel && (
            <article className="jr-detail" data-testid="journal-detail">
              <div className="jr-who">
                <div className="jr-ring">
                  {portrait ? (
                    <img src={portrait} alt="" />
                  ) : (
                    <span className="jr-ring-icon">
                      <Icon name={KIND_ICON[sel.kind]} size={56} />
                    </span>
                  )}
                </div>
                <div>
                  <div className="jr-chips">
                    <span className="jr-chip">{KIND_NAME[sel.kind]}</span>
                    <StatusChip status={sel.status} />
                  </div>
                  <h2>{sel.person?.name ?? `A ${sel.kind}`}</h2>
                  {sel.person && <div className="jr-role">{sel.person.role}</div>}
                </div>
              </div>
              <p className="jr-line">{sel.text}</p>
              <div className="jr-facts">
                <div>
                  <small>{sel.kind === 'promise' ? 'Sworn' : 'Since'}</small>
                  <span>
                    Year {sel.year}, age {sel.age}
                  </span>
                </div>
                <div>
                  <small>From</small>
                  <span>{sel.from}</span>
                </div>
                {sel.status === 'open' ? (
                  <div>
                    <small>
                      {sel.yearsLeft === null
                        ? 'Never fades'
                        : `Fades in ${sel.yearsLeft} year${sel.yearsLeft === 1 ? '' : 's'}`}
                    </small>
                    {sel.yearsLeft !== null && (
                      <Pips left={sel.yearsLeft} of={view?.fadeYears ?? 5} />
                    )}
                  </div>
                ) : (
                  <div>
                    <small>{sel.status === 'faded' ? 'Faded' : 'Closed'}</small>
                    <span>Year {sel.closedYear ?? sel.year}</span>
                  </div>
                )}
              </div>
              {sel.remembered && (
                <div className="jr-mem">
                  <small>Remembered</small>
                  <p>{sel.remembered}</p>
                </div>
              )}
            </article>
          )}
        </div>
      )}
    </section>
  );
}
