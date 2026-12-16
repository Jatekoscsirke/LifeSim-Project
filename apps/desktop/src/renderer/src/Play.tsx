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
  SceneOddsView,
  SceneView,
  YearOptionView,
  YearStoryView,
} from '../../shared/api';
import { aiLabel, api, Logo, Ribbon, SectionTitle } from './App';
import castle from './assets/castle.png';
import { Icon } from './icons';
import { PathsPanel, YearCard } from './YearCard';

type View = 'chronicle' | 'character' | 'inventory' | 'log';
type Tab = 'actions' | 'travel';

/** Menu items from the mockup. Those without a view yet say when they arrive. */
const MENU: { id: View | null; icon: string; label: string; later?: string }[] = [
  { id: 'chronicle', icon: 'book', label: 'Chronicle' },
  { id: 'character', icon: 'person', label: 'Character' },
  { id: 'inventory', icon: 'bag', label: 'Inventory' },
  { id: null, icon: 'compass', label: 'Skills & Magic', later: 'Milestone 3' },
  { id: null, icon: 'people', label: 'Relationships', later: 'Milestone 2.5' },
  { id: 'inventory', icon: 'star', label: 'Discoveries' },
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
  const [scene, setScene] = useState<SceneView | null>(null);
  const [reply, setReply] = useState('');
  /** The odds card for the reply about to be rolled, and the id that roll will use (D44). */
  const [odds, setOdds] = useState<{ id: string; view: SceneOddsView } | null>(null);
  const [hintOdds, setHintOdds] = useState<Record<string, SceneOddsView>>({});
  const [ageWarn, setAgeWarn] = useState<string | null>(null);
  const feedEnd = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const [s, l, o, c, yc, sc] = await Promise.all([
      api.load(saveId),
      api.eventLog(saveId),
      api.options(saveId),
      api.cost(saveId),
      api.yearCard(saveId),
      api.scene(saveId),
    ]);
    setCard(yc);
    setScene(sc);
    setState(s);
    setLog(l);
    setOptions(o);
    setCost(c);
  }, [saveId]);

  const narrate = useCallback(async () => {
    setStory(await api.yearStory(saveId));
    // A scene left open when the game was closed gets its opening narrated now.
    await api.sceneOpen(saveId);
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
        setReply('');
        await api.sceneOpen(saveId);
        await refresh();
      }
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** Rolls a reply: the engine rolls with the reading already made, and the story moves on. */
  const roll = async (id: string, words: string) => {
    setBusy(true);
    try {
      const v = await api.sceneReply(saveId, id, words);
      setReply('');
      setOdds(null);
      if (v?.note) props.onError(`The narrator is unavailable (${v.note}); playing on plain text.`);
      await refresh();
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  /**
   * One reply in the year's scene. The AI reads it against the whole character and
   * the odds card shows every modifier before anything is rolled (D44). Impossible
   * replies and "roll at once" go straight on; the story refuses the impossible for free.
   */
  const say = async (text: string) => {
    const words = text.trim();
    if (!words || busy) return;
    const id = crypto.randomUUID();
    if (props.status?.rollAtOnce) return roll(id, words);
    setBusy(true);
    let view: SceneOddsView | null = null;
    try {
      view = await api.sceneOdds(saveId, id, words);
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
    if (!view) return;
    // Impossible replies are refused in the story, and certain acts just happen: no card.
    if (!view.possible || view.certain) return roll(id, words);
    setOdds({ id, view });
  };
  const rethink = () => {
    if (odds) setReply(odds.view.text);
    setOdds(null);
  };
  // Free, offline odds for the suggested replies, shown on hover.
  const suggestionKey = scene?.open ? scene.suggestions.join('|') : '';
  useEffect(() => {
    if (!suggestionKey) return setHintOdds({});
    let live = true;
    void api.suggestionOdds(saveId, suggestionKey.split('|')).then((list) => {
      if (live) setHintOdds(Object.fromEntries(list.map((o) => [o.text, o])));
    });
    return () => {
      live = false;
    };
  }, [saveId, suggestionKey]);
  const leaveScene = async () => {
    setBusy(true);
    try {
      await api.sceneLeave(saveId, crypto.randomUUID());
      await refresh();
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  /** Age Up, with a warning first when this year's choice or scene is unfinished (fix 5). */
  const ageUp = () => {
    if (state?.character.scene)
      setAgeWarn(
        "Your scene this year isn't finished. If you age up now, it ends as if you walked away.",
      );
    else if (card?.hasCard && !card.pickedId)
      setAgeWarn("You haven't chosen this year's path. If you age up now, the choice is lost.");
    else void act({ kind: 'age_up' });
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
                item.kind === 'facts' ? (
                  <div key={item.e.seq} className="pick-facts" data-testid="pick-facts">
                    <Icon name="star" size={13} /> {item.text}
                  </div>
                ) : item.kind === 'reply' ? (
                  <div key={item.e.seq} className="msg player" data-testid="scene-reply">
                    <span>{String(item.e.data.text ?? '')}</span>
                    {typeof item.e.data.outcome === 'string' && (
                      <small className={`outcome ${item.e.data.outcome}`}>
                        {item.e.data.outcome}
                        {typeof item.e.data.check === 'string' && <> · {item.e.data.check}</>}
                        {typeof item.e.data.roll === 'string' && <> · {item.e.data.roll}</>}
                      </small>
                    )}
                    {Array.isArray(item.e.data.mods) && item.e.data.mods.length > 0 && (
                      <small className="mods" data-testid="reply-mods">
                        {(item.e.data.mods as { label: string; value: number }[])
                          .map((m) => `${m.label} ${signed(m.value)}`)
                          .join(' · ')}
                      </small>
                    )}
                  </div>
                ) : (
                  <Entry key={item.e.seq} e={item.e} count={item.count} />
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
            {scene?.open && (
              <div className="scene-bar" data-testid="scene-bar">
                <span>
                  <b>{scene.optionName}</b> · {scene.beatLabel}
                  {scene.foe && <> · against {scene.foe}</>}
                  <small>
                    {' '}
                    ({scene.beat} of {scene.beats})
                  </small>
                </span>
                {odds && (
                  <OddsCard
                    view={odds.view}
                    busy={busy}
                    onRoll={() => void roll(odds.id, odds.view.text)}
                    onRethink={rethink}
                  />
                )}
                <div className="suggestions" hidden={Boolean(odds)}>
                  {scene.suggestions.map((t) => (
                    <button
                      key={t}
                      className="suggestion"
                      data-testid="scene-suggestion"
                      disabled={busy}
                      title={hintOdds[t] ? oddsLine(hintOdds[t]) : undefined}
                      onClick={() => void say(t)}
                    >
                      {t}
                    </button>
                  ))}
                  <button
                    className="link"
                    data-testid="scene-leave"
                    disabled={busy}
                    onClick={() => void leaveScene()}
                  >
                    Walk away
                  </button>
                </div>
              </div>
            )}
            <form
              className={`write ${scene?.open ? 'live' : ''}`}
              onSubmit={(e) => {
                e.preventDefault();
                void say(reply);
              }}
            >
              <Icon name="pen" />
              <input
                disabled={!scene?.open || busy || Boolean(odds)}
                aria-label="Write your own action"
                data-testid="scene-input"
                maxLength={600}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={
                  scene?.open
                    ? 'What do you do? Say it in your own words…'
                    : "Choose this year's path to start its scene"
                }
              />
              <button
                type="submit"
                className="icon-button"
                aria-label="Send"
                data-testid="scene-send"
                disabled={!scene?.open || busy || Boolean(odds) || !reply.trim()}
              >
                <Icon name="send" />
              </button>
            </form>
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

        {view === 'inventory' && card && <Belongings profile={card.profile} />}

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
        <BottomTab icon="people" label="Relationships" later="Milestone 2.5" />
        <BottomTab
          icon="swords"
          label="Actions"
          active={tab === 'actions'}
          onClick={() => {
            setView('chronicle');
            setTab(tab === 'actions' ? null : 'actions');
          }}
        />
        <BottomTab
          icon="bag"
          label="Inventory"
          active={view === 'inventory'}
          onClick={() => setView(view === 'inventory' ? 'chronicle' : 'inventory')}
        />
        <BottomTab icon="compass" label="Skills" later="Milestone 3" />
      </footer>

      <button className="g-ageup" disabled={busy || !c.alive} data-testid="age-up" onClick={ageUp}>
        <Icon name="hourglass" size={30} />
        <span>AGE UP</span>
      </button>

      {ageWarn && (
        <div className="yc-backdrop" role="dialog" aria-modal="true">
          <div className="frame warn-box" data-testid="age-warning">
            <p>{ageWarn}</p>
            <div className="warn-actions">
              <button
                className="primary"
                data-testid="age-warning-back"
                onClick={() => {
                  setAgeWarn(null);
                  if (card?.hasCard && !card.pickedId && !state.character.scene) setCardOpen(true);
                }}
              >
                Go back
              </button>
              <button
                className="ghost"
                data-testid="age-warning-confirm"
                onClick={() => {
                  setAgeWarn(null);
                  void act({ kind: 'age_up' });
                }}
              >
                Age up anyway
              </button>
            </div>
          </div>
        </div>
      )}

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
  | { kind: 'entry'; e: EventLogEntry; count?: number }
  | { kind: 'reply'; e: EventLogEntry }
  | { kind: 'facts'; e: EventLogEntry; text: string };

/**
 * The story feed: scene narration as story, the player's replies as their own
 * lines with the result, and the year's facts under a star. Beat-by-beat engine
 * lines are hidden, since the narration already tells them.
 */
function feedItems(log: EventLogEntry[]): FeedItem[] {
  const out: FeedItem[] = [];
  // The scene's closing facts are logged before the closing narration; show them after it.
  let held: FeedItem | null = null;
  for (const e of log) {
    if (e.kind === 'scene' && e.data.job === 'scene_reply') out.push({ kind: 'reply', e });
    else if (e.kind === 'action' && e.data.kind === 'year_pick')
      out.push({ kind: 'facts', e, text: e.summary });
    else if (
      e.kind === 'action' &&
      (e.data.kind === 'scene_reply' || e.data.kind === 'scene_leave')
    ) {
      const i = e.summary.indexOf('This year:');
      if (i >= 0) held = { kind: 'facts', e, text: e.summary.slice(i) };
    } else {
      // The same action line again and again ("You train agility...") shows once, with a count.
      const last = out.at(-1);
      if (
        e.kind === 'action' &&
        last?.kind === 'entry' &&
        last.e.kind === 'action' &&
        last.e.summary === e.summary
      ) {
        last.count = (last.count ?? 1) + 1;
        continue;
      }
      out.push({ kind: 'entry', e });
      if (held && e.kind === 'scene' && e.data.beat === 'end') {
        out.push(held);
        held = null;
      }
    }
  }
  if (held) out.push(held);
  return out;
}

function Entry({ e, count }: { e: EventLogEntry; count?: number }) {
  if (e.kind === 'year')
    return (
      <div className="divider">
        <span>
          Year {e.year} · age {e.age}
        </span>
      </div>
    );
  const text = typeof e.data.text === 'string' ? e.data.text : e.summary;
  return (
    <div className={`msg ${e.kind}`}>
      {text}
      {count && count > 1 ? <span className="times"> ×{count}</span> : null}
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}

const OUTCOME_NAMES = ['Disaster', 'Failure', 'Mixed', 'Success', 'Triumph'];

function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0';
}

/** One line for a hover: the chances in short form. */
function oddsLine(v: SceneOddsView): string {
  const head = `${v.attribute}, ${v.boldness} \u00b7 d20 ${signed(v.bonus)} vs ${v.target}`;
  const chances = v.odds.map((p, i) => `${OUTCOME_NAMES[i]} ${p}%`).join(' \u00b7 ');
  return `${head}\n${chances}${v.estimate ? '\n(estimate; your exact odds show when you choose it)' : ''}`;
}

/** The odds card (D44): every modifier, the target and the chances, then Roll or Rethink. */
function OddsCard(props: {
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

/** What the character carries, knows, has found and can follow up (D46). */
function Belongings(props: { profile: YearCardView['profile'] }) {
  const p = props.profile;
  return (
    <div className="scroll-area" data-testid="belongings">
      <Ribbon>Inventory &amp; Discoveries</Ribbon>
      <SectionTitle icon="bag">Carried</SectionTitle>
      {p.items.length === 0 ? (
        <p className="quiet small">Nothing worth carrying yet.</p>
      ) : (
        <ul className="belongings">
          {p.items.map((i) => (
            <li key={i.name}>
              <b>{i.name}</b>
              {i.rare && <span className="chip">rare</span>}
              {i.helps && (
                <small className="quiet">
                  {' '}
                  +{i.rare ? 2 : 1} to {i.helps} rolls
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      <SectionTitle icon="compass">Leads</SectionTitle>
      {p.leads.length === 0 ? (
        <p className="quiet small">No leads to follow. Scenes can open them.</p>
      ) : (
        <ul className="belongings">
          {p.leads.map((l) => (
            <li key={l.name}>
              <b>{l.name}</b>: {l.next}
              <small className="quiet">
                {' '}
                ({l.yearsLeft} year{l.yearsLeft === 1 ? '' : 's'} before it fades)
              </small>
            </li>
          ))}
        </ul>
      )}
      <SectionTitle icon="pin">Places found</SectionTitle>
      {p.discoveries.length === 0 ? (
        <p className="quiet small">None yet.</p>
      ) : (
        <ul className="belongings">
          {p.discoveries.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <SectionTitle icon="book">Knowledge</SectionTitle>
      {p.knowledge.length === 0 ? (
        <p className="quiet small">Nothing learned yet.</p>
      ) : (
        <ul className="belongings">
          {p.knowledge.map((k) => (
            <li key={k.text}>
              <span className="chip">{k.kind}</span> {k.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
