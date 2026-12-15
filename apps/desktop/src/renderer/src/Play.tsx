/**
 * The play screen, laid out like Dave's mockup: logo and menu on the left, the
 * top bar, the chronicle with choice cards in the centre, the character panel on
 * the right, and the bottom bar with the Age Up button.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EventLogEntry, GameState } from '@hollow/shared';
import type {
  AppStatus,
  CostSummary,
  YearCardView,
  CreationInfo,
  YearOptionView,
  YearStoryView,
} from '../../shared/api';
import { aiLabel, api, Logo, Ribbon, SectionTitle } from './App';
import castle from './assets/castle.png';
import { Icon } from './icons';
import { PathsPanel, YearCard } from './YearCard';

type View = 'chronicle' | 'character' | 'log';
type Tab = 'actions' | 'travel';

/** Menu items from the mockup. Those without a view yet say when they arrive. */
const MENU: { id: View | null; icon: string; label: string; later?: string }[] = [
  { id: 'chronicle', icon: 'book', label: 'Chronicle' },
  { id: 'character', icon: 'person', label: 'Character' },
  { id: null, icon: 'bag', label: 'Inventory', later: 'Milestone 4' },
  { id: null, icon: 'compass', label: 'Skills & Magic', later: 'Milestone 3' },
  { id: null, icon: 'people', label: 'Relationships', later: 'Milestone 2c' },
  { id: null, icon: 'star', label: 'Discoveries', later: 'Milestone 5' },
  { id: null, icon: 'banner', label: 'Factions', later: 'Milestone 7' },
  { id: 'log', icon: 'scroll', label: 'Life Log' },
];

export function Play(props: {
  saveId: string;
  info: CreationInfo;
  status: AppStatus | null;
  onError: (m: string) => void;
  onSettings: () => void;
  onMenu: () => void;
}) {
  const { saveId, info } = props;
  const [state, setState] = useState<GameState | null>(null);
  const [log, setLog] = useState<EventLogEntry[]>([]);
  const [options, setOptions] = useState<YearOptionView[]>([]);
  const [story, setStory] = useState<YearStoryView | null>(null);
  const [cost, setCost] = useState<CostSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>('chronicle');
  const [tab, setTab] = useState<Tab | null>(null);
  const [trainKey, setTrainKey] = useState('');
  const [travelKey, setTravelKey] = useState('');
  const [replay, setReplay] = useState('');
  const [card, setCard] = useState<YearCardView | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const feedEnd = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const [s, l, o, c, yc] = await Promise.all([
      api.load(saveId),
      api.eventLog(saveId),
      api.options(saveId),
      api.cost(saveId),
      api.yearCard(saveId),
    ]);
    setCard(yc);
    setState(s);
    setLog(l);
    setOptions(o);
    setCost(c);
  }, [saveId]);

  const narrate = useCallback(async () => {
    setStory(await api.yearStory(saveId));
    await refresh();
  }, [saveId, refresh]);

  useEffect(() => {
    void narrate();
  }, [narrate]);

  useEffect(() => {
    feedEnd.current?.scrollIntoView({ block: 'end' });
  }, [log.length, view]);

  const act = async (action: Record<string, unknown>) => {
    setBusy(true);
    try {
      const r = await api.perform(saveId, { id: crypto.randomUUID(), ...action });
      if (r.outcome.result === 'rejected') props.onError(`Not possible: ${r.outcome.reason}`);
      if (action.kind === 'age_up' && r.outcome.result !== 'rejected') {
        await narrate();
        setCardOpen(Boolean(r.state.character.yearCard));
      } else await refresh();
      if (action.kind === 'year_pick' && r.outcome.result !== 'rejected') {
        setCardOpen(false);
        await api.pickStory(saveId);
        await refresh();
      }
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    const g = (name: YearOptionView['group']) => options.filter((o) => o.group === name);
    return { rest: g('rest'), work: g('work'), train: g('train'), travel: g('travel') };
  }, [options]);

  if (!state) return <main className="loading quiet">Loading…</main>;
  const c = state.character;
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const realmName = (id: string | null | undefined) =>
    info.realms.find((r) => r.id === id)?.name ?? '';
  const statName = (k: string) => info.stats.find((s) => s.key === k)?.name ?? k;
  const blood = info.bloodlines.find((b) => b.id === c.bloodlineId);
  const background = info.backgrounds.find((b) => b.id === c.backgroundId);
  const birthplace = c.birthplaceId ? state.places[c.birthplaceId] : undefined;
  const pick = (list: YearOptionView[], key: string) =>
    list.find((o) => o.key === key) ?? list.find((o) => !o.blocked) ?? list[0];
  const train = pick(groups.train, trainKey);
  const travel = pick(groups.travel, travelKey);
  const health = Math.max(0, Math.min(100, c.health));

  return (
    <div className="game">
      <div className="g-logo">
        <Logo />
      </div>

      <header className="g-top frame">
        <TopItem icon="compass" label="Age" value={<span data-testid="age">{c.age}</span>} />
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
              <b data-testid="months">{state.meta.monthsLeft}</b> / 12 Months
            </span>
          }
        />
        <button className="icon-button" aria-label="Settings" onClick={props.onSettings}>
          <Icon name="gear" size={22} />
        </button>
      </header>

      <nav className="g-nav">
        <ul className="menu">
          {MENU.map((m) => (
            <li key={m.label}>
              <button
                className={m.id && view === m.id ? 'active' : ''}
                disabled={!m.id}
                title={m.later ? `Arrives in ${m.later}` : undefined}
                onClick={() => m.id && setView(m.id)}
              >
                <Icon name={m.icon} size={22} />
                <span>{m.label}</span>
                {m.later && <small>later</small>}
              </button>
            </li>
          ))}
        </ul>
        <img src={castle} alt="" className="castle" />
        <div className="nav-foot">
          <button className="ghost" onClick={props.onMenu}>
            Main menu
          </button>
          <button
            className="link"
            onClick={() =>
              void api
                .verifyReplay(saveId)
                .then((r) =>
                  setReplay(r.ok ? `Replay OK (${r.actions} actions)` : 'Replay check FAILED'),
                )
            }
          >
            Check save integrity
          </button>
          {replay && <small>{replay}</small>}
        </div>
      </nav>

      <main className="g-main frame">
        {view === 'chronicle' && (
          <>
            <div className="ribbon-row">
              <Ribbon>
                Year {state.meta.currentYear} — {here?.name ?? 'Unknown'}
              </Ribbon>
              {card?.hasCard && !card.pickedId && !cardOpen && (
                <button
                  className="year-choice"
                  data-testid="open-year-card"
                  onClick={() => setCardOpen(true)}
                >
                  <Icon name="star" size={16} /> Choose this year&apos;s path
                </button>
              )}
            </div>
            <div className="feed" data-testid="feed">
              {feedItems(log).map((item) =>
                item.kind === 'pick' ? (
                  <div key={item.facts.seq} className="pick" data-testid="pick-story">
                    {item.story && <div className="msg scene">{item.story.summary}</div>}
                    <div className="pick-facts">
                      <Icon name="star" size={13} /> {item.facts.summary}
                    </div>
                  </div>
                ) : (
                  <Entry key={item.e.seq} e={item.e} />
                ),
              )}
              {story?.source === 'plain' && (
                <div className="msg system">
                  <small>
                    The narrator is unavailable ({story.note}); showing the plain summary.
                  </small>
                  {story.story}
                </div>
              )}
              <div ref={feedEnd} />
            </div>

            {tab && (
              <div className="tab-panel" data-testid={`panel-${tab}`}>
                <div className="tab-panel-head">
                  <span>{tab === 'actions' ? 'Actions' : 'Travel'}</span>
                  <button aria-label="Close" onClick={() => setTab(null)}>
                    ×
                  </button>
                </div>
                <div className="choices">
                  {tab === 'actions' && (
                    <>
                      {[...groups.rest, ...groups.work].map((o) => (
                        <ChoiceCard
                          key={o.key}
                          o={o}
                          icon={o.group === 'rest' ? 'rest' : 'hammer'}
                          testid={`option-${o.key}`}
                          busy={busy}
                          onPick={act}
                        />
                      ))}
                      {train && (
                        <ChoiceCard
                          o={train}
                          icon={train.key.split(':')[1] ?? 'strength'}
                          testid="option-train"
                          busy={busy}
                          onPick={act}
                          label={
                            <select
                              aria-label="Attribute to train"
                              value={train.key}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setTrainKey(e.target.value)}
                            >
                              {groups.train.map((o) => (
                                <option key={o.key} value={o.key}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          }
                        />
                      )}
                    </>
                  )}
                  {tab === 'travel' && travel && (
                    <ChoiceCard
                      o={travel}
                      icon="map"
                      testid="option-travel"
                      busy={busy}
                      onPick={act}
                      wide
                      label={
                        <select
                          aria-label="Destination"
                          value={travel.key}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setTravelKey(e.target.value)}
                        >
                          {groups.travel.map((o) => {
                            const p = state.places[(o.action.placeId as string) ?? ''];
                            return (
                              <option key={o.key} value={o.key}>
                                {p ? `${p.name} (${p.kind}, ${realmName(p.regionId)})` : o.label}
                              </option>
                            );
                          })}
                        </select>
                      }
                    />
                  )}
                </div>
              </div>
            )}
            <div className="write">
              <Icon name="pen" />
              <input
                disabled
                aria-label="Write your own action"
                placeholder="Write your own action… (arrives in 2b)"
              />
              <Icon name="send" />
            </div>
          </>
        )}

        {view === 'character' && (
          <div className="scroll-area">
            <Ribbon>{c.name}</Ribbon>
            <dl className="kv big">
              <dt>Born</dt>
              <dd>
                {c.birthYear}
                {birthplace ? ` in ${birthplace.name}, ${realmName(birthplace.regionId)}` : ''}
              </dd>
              <dt>Realm</dt>
              <dd>{realmName(c.realmId)}</dd>
              <dt>Bloodline</dt>
              <dd>
                {blood ? (
                  <>
                    <b>{blood.name}</b> ({blood.tier}). {blood.benefit}
                  </>
                ) : (
                  'none'
                )}
              </dd>
              <dt>Background</dt>
              <dd>
                {background ? (
                  <>
                    <b>{background.name}</b> ({background.tier}). {background.benefit}
                  </>
                ) : (
                  'none'
                )}
              </dd>
            </dl>
            {here && Object.keys(here.attributes).length > 0 && (
              <>
                <SectionTitle icon="pin">{here.name}</SectionTitle>
                <dl className="kv">
                  {Object.entries(here.attributes).map(([k, v]) => (
                    <KV key={k} k={k} v={String(v)} />
                  ))}
                </dl>
              </>
            )}
          </div>
        )}

        {view === 'log' && (
          <div className="scroll-area">
            <Ribbon>Life Log</Ribbon>
            <ul className="lifelog">
              {log
                .filter((e) => e.kind !== 'scene')
                .map((e) => (
                  <li key={e.seq}>
                    <small>
                      {e.year} · age {e.age}
                    </small>
                    {e.summary}
                  </li>
                ))}
            </ul>
          </div>
        )}
      </main>

      <aside className="g-side frame">
        <div className="who">
          <div>
            <h2>{c.name}</h2>
            <small data-testid="bloodline" title={blood?.benefit}>
              {blood ? `${blood.name} (${blood.tier})` : 'No bloodline'}
            </small>
            <small data-testid="background" title={background?.benefit}>
              {background ? `${background.name} (${background.tier})` : ''}
            </small>
          </div>
          <div className="portrait" title="Portraits arrive in Milestone 9">
            <Icon name="person" size={54} />
          </div>
        </div>

        <SectionTitle>Core Stats</SectionTitle>
        <dl className="stat-list">
          {Object.entries(c.stats).map(([k, v]) => (
            <div key={k}>
              <dt>
                <Icon name={k} size={16} /> {statName(k)}
              </dt>
              <dd>{v.toLocaleString()}</dd>
            </div>
          ))}
        </dl>

        <SectionTitle icon="compass">Paths &amp; Standing</SectionTitle>
        <PathsPanel card={card} />

        <SectionTitle>Current Conditions</SectionTitle>
        {c.conditions.length === 0 ? (
          <p className="quiet small">None.</p>
        ) : (
          <ul className="conditions">
            {c.conditions.map((x) => (
              <li key={x.id}>
                <b>{x.name}</b>
                {x.remainingYears !== null && <small> ({x.remainingYears} years)</small>}
              </li>
            ))}
          </ul>
        )}

        <SectionTitle icon="laurel">Active Ambitions</SectionTitle>
        <p className="quiet small">Ambitions arrive in Milestone 2e.</p>

        <p className="quiet tiny side-foot">
          AI: {aiLabel(props.status?.ai.mode ?? 'mock')} · {cost?.calls ?? 0} calls · $
          {(cost?.usd ?? 0).toFixed(4)} of ${(cost?.limitUsd ?? 0).toFixed(2)}
        </p>
      </aside>

      <footer className="g-bottom frame">
        <BottomTab
          icon="map"
          label="Travel"
          active={tab === 'travel'}
          onClick={() => {
            setView('chronicle');
            setTab(tab === 'travel' ? null : 'travel');
          }}
        />
        <BottomTab icon="people" label="Relationships" later="Milestone 2c" />
        <BottomTab
          icon="swords"
          label="Actions"
          active={tab === 'actions'}
          onClick={() => {
            setView('chronicle');
            setTab(tab === 'actions' ? null : 'actions');
          }}
        />
        <BottomTab icon="bag" label="Inventory" later="Milestone 4" />
        <BottomTab icon="compass" label="Skills" later="Milestone 3" />
      </footer>

      <button
        className="g-ageup"
        disabled={busy || !c.alive}
        onClick={() => void act({ kind: 'age_up' })}
      >
        <Icon name="hourglass" size={30} />
        <span>AGE UP</span>
      </button>

      {cardOpen && card?.hasCard && !card.pickedId && (
        <YearCard
          card={card}
          busy={busy}
          onPick={(optionId) => void act({ kind: 'year_pick', optionId })}
          onLater={() => setCardOpen(false)}
        />
      )}
    </div>
  );
}

function TopItem(props: { icon: string; label: string; value: React.ReactNode }) {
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

function BottomTab(props: {
  icon: string;
  label: string;
  active?: boolean;
  later?: string;
  onClick?: () => void;
}) {
  return (
    <button
      className={props.active ? 'active' : ''}
      disabled={Boolean(props.later)}
      title={props.later ? `Arrives in ${props.later}` : undefined}
      onClick={props.onClick}
    >
      <Icon name={props.icon} size={24} />
      <span>{props.label}</span>
    </button>
  );
}

function ChoiceCard(props: {
  o: YearOptionView;
  icon: string;
  testid: string;
  busy: boolean;
  onPick: (a: Record<string, unknown>) => Promise<void>;
  label?: React.ReactNode;
  wide?: boolean;
}) {
  const { o } = props;
  return (
    <div
      className={`choice ${o.blocked ? 'blocked' : ''} ${props.wide ? 'wide' : ''}`}
      title={o.blocked ?? undefined}
    >
      <Icon name={props.icon} size={30} />
      <div className="choice-body">
        {props.label ?? <span>{o.label}</span>}
        {o.blocked ? (
          <small className="quiet">{o.blocked}</small>
        ) : (
          <small className="quiet">
            <Icon name="hourglass" size={12} /> {o.months} month{o.months === 1 ? '' : 's'}
          </small>
        )}
      </div>
      <span className={`tag ${o.risk}`}>{o.risk === 'risky' ? 'RISKY' : 'SAFE'}</span>
      <button
        className="go"
        data-testid={props.testid}
        disabled={props.busy || Boolean(o.blocked)}
        onClick={() => void props.onPick(o.action)}
      >
        Do it
      </button>
    </div>
  );
}

type FeedItem =
  | { kind: 'entry'; e: EventLogEntry }
  | { kind: 'pick'; facts: EventLogEntry; story: EventLogEntry | undefined };

/** Groups each year pick with its narration, so the story comes first and the facts under it. */
function feedItems(log: EventLogEntry[]): FeedItem[] {
  const stories = new Map<string, EventLogEntry>();
  for (const e of log)
    if (e.kind === 'scene' && typeof e.data.pickActionId === 'string')
      stories.set(e.data.pickActionId, e);
  const out: FeedItem[] = [];
  for (const e of log) {
    if (e.kind === 'scene' && typeof e.data.pickActionId === 'string') continue;
    if (e.kind === 'action' && e.data.kind === 'year_pick' && e.actionId)
      out.push({ kind: 'pick', facts: e, story: stories.get(e.actionId) });
    else out.push({ kind: 'entry', e });
  }
  return out;
}

function Entry({ e }: { e: EventLogEntry }) {
  if (e.kind === 'year')
    return (
      <div className="divider">
        <span>
          Year {e.year} · age {e.age}
        </span>
      </div>
    );
  return <div className={`msg ${e.kind}`}>{e.summary}</div>;
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}
