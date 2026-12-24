/**
 * The Journal (D91): the promises, debts, mysteries and grudges a life has left open,
 * and how the closed ones ended. Dave's pick of the concepts (clean ledger, 2026-12-19):
 * built from the play screen's own pieces, the gold plate, outlined chips, arrow rows
 * like the year choices and diamond pips like the months. Leads and knowledge moved here
 * from the inventory (D98, Dave): three sections, threads, leads and knowledge.
 */
import { useEffect, useMemo, useState } from 'react';
import type {
  JournalKnowledgeView,
  JournalLeadView,
  JournalThreadView,
  JournalView,
} from '../../../shared/api';
import { Icon } from '../icons';
import { api } from '../ui';
import { pickPortrait } from './art';
import { VILLAGER_ART } from './artFiles';

type Kind = JournalThreadView['kind'];
type Filter = 'all' | Kind | 'closed';
type Section = 'threads' | 'leads' | 'knowledge';
type Lore = JournalKnowledgeView['kind'];

const LORE_ICON: Record<Lore, string> = {
  lore: 'book',
  politics: 'banner',
  rumour: 'feather',
  opportunity: 'star',
  secret: 'perception',
};
const LORE_NAME: Record<Lore, string> = {
  lore: 'Lore',
  politics: 'Politics',
  rumour: 'Rumour',
  opportunity: 'Opportunity',
  secret: 'Secret',
};
const LORE_TITLE: Record<Lore, string> = {
  lore: 'Lore',
  politics: 'Politics',
  rumour: 'A rumour',
  opportunity: 'An opportunity',
  secret: 'A secret',
};
const LORE_FILTERS: { id: 'all' | Lore; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'lore', label: 'Lore' },
  { id: 'politics', label: 'Politics' },
  { id: 'rumour', label: 'Rumours' },
  { id: 'opportunity', label: 'Opportunities' },
  { id: 'secret', label: 'Secrets' },
];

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
  const [section, setSection] = useState<Section>('threads');
  const [filter, setFilter] = useState<Filter>('all');
  const [loreFilter, setLoreFilter] = useState<'all' | Lore>('all');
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

  const goTo = (to: Section) => {
    setSection(to);
    setPicked(null);
  };
  const leads = view?.leads ?? [];
  const lore = (view?.knowledge ?? []).filter((k) => loreFilter === 'all' || k.kind === loreFilter);
  const lead = leads.find((l) => l.id === picked) ?? leads[0] ?? null;
  const fact = lore.find((k) => k.id === picked) ?? lore[0] ?? null;

  return (
    <section className="journal" role="dialog" aria-label="Journal" data-testid="window-journal">
      <i className="jr-dia tl" />
      <i className="jr-dia tr" />
      <i className="jr-dia bl" />
      <i className="jr-dia br" />
      <div className="jr-plate">Journal</div>
      <header className="jr-head">
        <nav className="jr-secs">
          {(
            [
              ['threads', 'Threads', view ? `${view.open.length}/${view.maxOpen}` : ''],
              ['leads', 'Leads', view ? `${leads.length}/${view.maxLeads}` : ''],
              ['knowledge', 'Knowledge', view ? `${view.knowledge.length}` : ''],
            ] as const
          ).map(([id, label, n]) => (
            <button
              key={id}
              className={`jr-sec ${section === id ? 'on' : ''}`}
              data-testid={`journal-section-${id}`}
              onClick={() => goTo(id)}
            >
              {label} <b>{n}</b>
            </button>
          ))}
          <button className="jr-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </nav>
        <div className="jr-bar">
          {section === 'threads' &&
            FILTERS.map((f) => (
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
          {section === 'leads' && (
            <span className="jr-hint">
              Each lead waits on your year card as a follow-up. A lead not followed for{' '}
              {view?.leadFadeYears ?? 5} years fades.
            </span>
          )}
          {section === 'knowledge' &&
            LORE_FILTERS.filter(
              (f) => f.id === 'all' || (view?.knowledge ?? []).some((k) => k.kind === f.id),
            ).map((f) => (
              <button
                key={f.id}
                className={`jr-tag ${loreFilter === f.id ? 'on' : ''}`}
                data-testid={`journal-lore-${f.id}`}
                onClick={() => {
                  setLoreFilter(f.id);
                  setPicked(null);
                }}
              >
                {f.id !== 'all' && <Icon name={LORE_ICON[f.id]} size={14} />}
                {f.label}{' '}
                <b>
                  {(view?.knowledge ?? []).filter((k) => f.id === 'all' || k.kind === f.id).length}
                </b>
              </button>
            ))}
        </div>
      </header>

      {section === 'threads' &&
        (view && shown.length === 0 ? (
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
        ))}

      {section === 'leads' &&
        (view && leads.length === 0 ? (
          <p className="jr-empty" data-testid="journal-empty">
            No leads to follow. Scenes can open them, and each one waits on your year card.
          </p>
        ) : (
          <div className="jr-body">
            <div className="jr-list">
              {leads.map((l: JournalLeadView) => (
                <button
                  key={l.id}
                  className={`jr-row ${lead?.id === l.id ? 'sel' : ''}`}
                  data-testid={`journal-lead-${l.id}`}
                  onClick={() => setPicked(l.id)}
                >
                  <span className="jr-row-icon">
                    <Icon name="compass" size={22} />
                  </span>
                  <span className="jr-row-text">
                    <span className="jr-row-line">{l.name}</span>
                    <small>
                      Next: {l.next} · step {l.step} of {l.steps}
                    </small>
                  </span>
                  <Pips left={l.yearsLeft} of={view?.leadFadeYears ?? 5} />
                </button>
              ))}
            </div>
            {lead && (
              <article className="jr-detail" data-testid="journal-detail">
                <div className="jr-who">
                  <div className="jr-ring">
                    <span className="jr-ring-icon">
                      <Icon name="compass" size={56} />
                    </span>
                  </div>
                  <div>
                    <div className="jr-chips">
                      <span className="jr-chip">Lead</span>
                      <span className="jr-chip">
                        Step {lead.step} of {lead.steps}
                      </span>
                    </div>
                    <h2>{lead.name}</h2>
                  </div>
                </div>
                <p className="jr-line">Next: {lead.next}</p>
                <div className="jr-facts">
                  <div>
                    <small>Since</small>
                    <span>Year {lead.opened}</span>
                  </div>
                  <div>
                    <small>Played from</small>
                    <span>The year card</span>
                  </div>
                  <div>
                    <small>
                      Fades in {lead.yearsLeft} year{lead.yearsLeft === 1 ? '' : 's'}
                    </small>
                    <Pips left={lead.yearsLeft} of={view?.leadFadeYears ?? 5} />
                  </div>
                </div>
              </article>
            )}
          </div>
        ))}

      {section === 'knowledge' &&
        (view && view.knowledge.length === 0 ? (
          <p className="jr-empty" data-testid="journal-empty">
            Nothing learned yet. Lore, rumours and secrets your scenes teach are written here, and
            they are never forgotten.
          </p>
        ) : (
          <div className="jr-body">
            <div className="jr-list">
              {lore.map((k: JournalKnowledgeView) => (
                <button
                  key={k.id}
                  className={`jr-row ${fact?.id === k.id ? 'sel' : ''}`}
                  data-testid={`journal-lore-row-${k.id}`}
                  onClick={() => setPicked(k.id)}
                >
                  <span className="jr-row-icon">
                    <Icon name={LORE_ICON[k.kind]} size={22} />
                  </span>
                  <span className="jr-row-text">
                    <span className="jr-row-line">{k.text}</span>
                    {k.lead && <small>Opens a lead: {k.lead}</small>}
                  </span>
                  <span className="jr-chip">{LORE_NAME[k.kind]}</span>
                </button>
              ))}
            </div>
            {fact && (
              <article className="jr-detail" data-testid="journal-detail">
                <div className="jr-who">
                  <div className="jr-ring">
                    <span className="jr-ring-icon">
                      <Icon name={LORE_ICON[fact.kind]} size={56} />
                    </span>
                  </div>
                  <div>
                    <div className="jr-chips">
                      <span className="jr-chip">{LORE_NAME[fact.kind]}</span>
                      <span className="jr-chip dashed">Never fades</span>
                    </div>
                    <h2>{LORE_TITLE[fact.kind]}</h2>
                  </div>
                </div>
                <p className="jr-line">{fact.text}</p>
                {fact.lead && (
                  <div className="jr-facts">
                    <div>
                      <small>Opens a lead</small>
                      <span>{fact.lead}</span>
                    </div>
                  </div>
                )}
              </article>
            )}
          </div>
        ))}
    </section>
  );
}
