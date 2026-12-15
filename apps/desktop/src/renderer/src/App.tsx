/**
 * The game window. Three screens: the title screen (saves, new life, AI
 * settings), character creation, and the chat-style play screen where each
 * year's story and the results of your choices appear as a running log.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EventLogEntry, GameState, SaveMeta } from '@hollow/shared';
import {
  KEY_PROVIDERS,
  type AiMode,
  type AppStatus,
  type CostSummary,
  type CreationInfo,
  type KeyProvider,
  type StatChoice,
  type YearOptionView,
  type YearStoryView,
} from '../../shared/api';

const api = window.hollow;

type Screen = 'title' | 'create' | 'play';

export function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [info, setInfo] = useState<CreationInfo | null>(null);
  const [saves, setSaves] = useState<SaveMeta[]>([]);
  const [saveId, setSaveId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  const refreshSaves = useCallback(async () => setSaves(await api.listSaves()), []);

  useEffect(() => {
    void api.status().then(setStatus);
    void api.creationInfo().then(setInfo);
    void refreshSaves();
  }, [refreshSaves]);

  const openSave = (id: string) => {
    setSaveId(id);
    setScreen('play');
  };

  return (
    <div className="shell">
      <header className="bar">
        <h1 onClick={() => setScreen('title')} style={{ cursor: 'pointer' }}>
          THE HOLLOW AGE
        </h1>
        <div className="bar-right">
          <span className="pill" title="Which AI writes the story">
            AI: {aiLabel(status?.ai.mode ?? 'mock')}
          </span>
          <button onClick={() => setShowSettings((v) => !v)}>Settings</button>
          {screen === 'play' && (
            <button
              onClick={() => {
                setScreen('title');
                void refreshSaves();
              }}
            >
              Main menu
            </button>
          )}
        </div>
      </header>

      {status && !status.lore.canon && (
        <div className="banner">
          <strong>Placeholder content.</strong> Settlement tables, age limits, capitals and NPCs are
          stand-ins until you write them.
        </div>
      )}
      {error && (
        <div className="banner bad" onClick={() => setError('')}>
          {error} <small>(click to dismiss)</small>
        </div>
      )}

      {showSettings && status && (
        <Settings status={status} onStatus={setStatus} onError={setError} />
      )}

      {screen === 'title' && (
        <Title
          saves={saves}
          onNew={() => setScreen('create')}
          onOpen={openSave}
          onDelete={async (id) => {
            await api.deleteSave(id);
            await refreshSaves();
          }}
        />
      )}
      {screen === 'create' && info && (
        <Create
          info={info}
          onCancel={() => setScreen('title')}
          onError={setError}
          onCreated={async (id) => {
            await refreshSaves();
            openSave(id);
          }}
        />
      )}
      {screen === 'play' && saveId && info && (
        <Play key={saveId} saveId={saveId} info={info} status={status} onError={setError} />
      )}
    </div>
  );
}

function aiLabel(mode: AiMode): string {
  return mode === 'mock'
    ? 'Mock (free, offline)'
    : (KEY_PROVIDERS.find((p) => p.id === mode)?.label ?? mode);
}

// --- Title -------------------------------------------------------------------

function Title(props: {
  saves: SaveMeta[];
  onNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <main className="center">
      <div className="panel narrow">
        <button className="primary big" onClick={props.onNew}>
          Begin a new life
        </button>
        <h2 style={{ marginTop: 22 }}>Continue</h2>
        {props.saves.length === 0 && <p className="quiet">No saved lives yet.</p>}
        <ul className="saves">
          {props.saves.map((s) => (
            <li key={s.saveId} className="row">
              <button className="grow" onClick={() => props.onOpen(s.saveId)}>
                {s.name} · year {s.currentYear}
                {s.endedAt ? ' · ended' : ''}
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (confirm !== s.saveId) return setConfirm(s.saveId);
                  setConfirm(null);
                  void props.onDelete(s.saveId);
                }}
              >
                {confirm === s.saveId ? 'Delete forever?' : 'Delete'}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

// --- Character creation -------------------------------------------------------

function Create(props: {
  info: CreationInfo;
  onCancel: () => void;
  onCreated: (saveId: string) => Promise<void>;
  onError: (m: string) => void;
}) {
  const { info } = props;
  const { min, max, points } = info.creation;
  const [name, setName] = useState('');
  const [realmId, setRealmId] = useState(info.realms[0]?.id ?? '');
  const [mode, setMode] = useState<'points' | 'roll'>('points');
  const even = Math.floor(points / info.stats.length);
  const [values, setValues] = useState<Record<string, number>>(() => {
    const v = Object.fromEntries(
      info.stats.map((s) => [s.key, Math.min(max, Math.max(min, even))]),
    );
    // Put any remainder on the first attributes so the total is exact.
    let left = points - Object.values(v).reduce((a, b) => a + b, 0);
    for (const s of info.stats) {
      if (left <= 0) break;
      const add = Math.min(left, max - v[s.key]!);
      v[s.key] = v[s.key]! + add;
      left -= add;
    }
    return v;
  });
  const [busy, setBusy] = useState(false);
  const spent = Object.values(values).reduce((a, b) => a + b, 0);
  const left = points - spent;
  const ready = name.trim().length > 0 && realmId && (mode === 'roll' || left === 0);

  const step = (key: string, d: number) =>
    setValues((v) => {
      const next = v[key]! + d;
      if (next < min || next > max || (d > 0 && left <= 0)) return v;
      return { ...v, [key]: next };
    });

  const start = async () => {
    setBusy(true);
    try {
      const stats: StatChoice = mode === 'roll' ? { mode: 'roll' } : { mode: 'points', values };
      const s = await api.createLife({ characterName: name.trim(), realmId, stats });
      await props.onCreated(s.meta.saveId);
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="scroll">
      <div className="panel">
        <h2>Name</h2>
        <input
          aria-label="Character name"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder="What will you be called?"
        />
      </div>

      <div className="panel">
        <h2>Realm of birth</h2>
        <div className="cards">
          {info.realms.map((r) => (
            <button
              key={r.id}
              className={`card ${realmId === r.id ? 'active' : ''}`}
              onClick={() => setRealmId(r.id)}
            >
              <b>{r.name}</b>
              <small>{r.type}</small>
              <small>Patron: {r.god}</small>
              <small className="quiet">{r.specialization}</small>
            </button>
          ))}
        </div>
        {info.settlementsPlaceholder && (
          <p className="quiet small">
            You are born in a village generated for this run. Its tables are placeholders.
          </p>
        )}
      </div>

      <div className="panel">
        <div className="row spread">
          <h2>Attributes</h2>
          <div className="row">
            <button className={mode === 'points' ? 'active' : ''} onClick={() => setMode('points')}>
              Choose
            </button>
            <button className={mode === 'roll' ? 'active' : ''} onClick={() => setMode('roll')}>
              Roll at birth
            </button>
          </div>
        </div>
        {mode === 'points' ? (
          <>
            <p className="quiet small">
              Spend exactly {points} points. Each attribute is {min} to {max} at birth.{' '}
              <b className={left === 0 ? 'ok' : 'bad'} data-testid="points-left">
                {left} left
              </b>
            </p>
            <div className="stats">
              {info.stats.map((s) => (
                <div key={s.key} className="stat">
                  <span>{s.name}</span>
                  <button aria-label={`Lower ${s.name}`} onClick={() => step(s.key, -1)}>
                    −
                  </button>
                  <b>{values[s.key]}</b>
                  <button aria-label={`Raise ${s.name}`} onClick={() => step(s.key, 1)}>
                    +
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="quiet small">
            The same {points} points are spread at random when you are born.
          </p>
        )}
      </div>

      <div className="row">
        <button onClick={props.onCancel}>Back</button>
        <button className="primary" disabled={!ready || busy} onClick={() => void start()}>
          Be born
        </button>
      </div>
    </main>
  );
}

// --- Play ------------------------------------------------------------------------

function Play(props: {
  saveId: string;
  info: CreationInfo;
  status: AppStatus | null;
  onError: (m: string) => void;
}) {
  const { saveId, info } = props;
  const [state, setState] = useState<GameState | null>(null);
  const [log, setLog] = useState<EventLogEntry[]>([]);
  const [options, setOptions] = useState<YearOptionView[]>([]);
  const [story, setStory] = useState<YearStoryView | null>(null);
  const [cost, setCost] = useState<CostSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [trainKey, setTrainKey] = useState('');
  const [travelKey, setTravelKey] = useState('');
  const [replay, setReplay] = useState('');
  const feedEnd = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const [s, l, o, c] = await Promise.all([
      api.load(saveId),
      api.eventLog(saveId),
      api.options(saveId),
      api.cost(saveId),
    ]);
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
  }, [log.length]);

  const act = async (action: Record<string, unknown>) => {
    setBusy(true);
    try {
      const r = await api.perform(saveId, { id: crypto.randomUUID(), ...action });
      if (r.outcome.result === 'rejected') props.onError(`Not possible: ${r.outcome.reason}`);
      if (action.kind === 'age_up' && r.outcome.result !== 'rejected') await narrate();
      else await refresh();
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

  if (!state) return <main className="center quiet">Loading…</main>;
  const c = state.character;
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const realmName = (id: string | null | undefined) =>
    info.realms.find((r) => r.id === id)?.name ?? '';
  const blood = info.bloodlines.find((b) => b.id === c.bloodlineId);
  const background = info.backgrounds.find((b) => b.id === c.backgroundId);
  const statName = (k: string) => info.stats.find((s) => s.key === k)?.name ?? k;
  const train =
    groups.train.find((o) => o.key === trainKey) ??
    groups.train.find((o) => !o.blocked) ??
    groups.train[0];
  const travel =
    groups.travel.find((o) => o.key === travelKey) ??
    groups.travel.find((o) => !o.blocked) ??
    groups.travel[0];

  return (
    <div className="play">
      <aside className="sheet">
        <div className="panel">
          <h2>{c.name}</h2>
          <dl className="kv">
            <dt>Age</dt>
            <dd data-testid="age">{c.age}</dd>
            <dt>Year</dt>
            <dd>{state.meta.currentYear}</dd>
            <dt>Health</dt>
            <dd>{c.health}</dd>
            <dt>Coin</dt>
            <dd data-testid="coin">{c.money}</dd>
            <dt>Bloodline</dt>
            <dd data-testid="bloodline" title={blood?.benefit}>
              {blood ? `${blood.name} (${blood.tier})` : 'none'}
            </dd>
            <dt>Background</dt>
            <dd data-testid="background" title={background?.benefit}>
              {background ? `${background.name} (${background.tier})` : 'none'}
            </dd>
            <dt>Living in</dt>
            <dd data-testid="location">
              {here ? `${here.name}, ${realmName(here.regionId)}` : 'unknown'}
            </dd>
            <dt>Status</dt>
            <dd className={c.alive ? 'ok' : 'bad'}>{c.alive ? 'alive' : 'dead'}</dd>
          </dl>
        </div>
        <div className="panel">
          <h2>Attributes</h2>
          <dl className="kv">
            {Object.entries(c.stats).map(([k, v]) => (
              <KV key={k} k={statName(k)} v={v.toLocaleString()} />
            ))}
          </dl>
        </div>
        {here && Object.keys(here.attributes).length > 0 && (
          <div className="panel">
            <h2>{here.name}</h2>
            <dl className="kv">
              {Object.entries(here.attributes).map(([k, v]) => (
                <KV key={k} k={k} v={String(v)} />
              ))}
            </dl>
          </div>
        )}
        <div className="panel quiet small">
          <div>
            AI: {aiLabel(props.status?.ai.mode ?? 'mock')} · {cost?.calls ?? 0} calls · $
            {(cost?.usd ?? 0).toFixed(4)} of ${(cost?.limitUsd ?? 0).toFixed(2)}
          </div>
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
          {replay && <div>{replay}</div>}
        </div>
      </aside>

      <section className="story">
        <div className="feed" data-testid="feed">
          {log.map((e) => (
            <Entry key={e.seq} e={e} />
          ))}
          {story?.source === 'plain' && (
            <div className="msg system">
              <small>The narrator is unavailable ({story.note}); showing the plain summary.</small>
              {story.story}
            </div>
          )}
          <div ref={feedEnd} />
        </div>

        <div className="choices">
          <div className="row spread">
            <span>
              <b data-testid="months">{state.meta.monthsLeft}</b> months left this year
            </span>
            <button
              className="primary"
              disabled={busy || !c.alive}
              onClick={() => void act({ kind: 'age_up' })}
            >
              Next year →
            </button>
          </div>
          <div className="row wrap">
            {[...groups.rest, ...groups.work].map((o) => (
              <OptionButton key={o.key} o={o} busy={busy} onPick={act} />
            ))}
          </div>
          {train && (
            <div className="row">
              <select
                aria-label="Attribute to train"
                value={train.key}
                onChange={(e) => setTrainKey(e.target.value)}
              >
                {groups.train.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
              <OptionButton o={train} busy={busy} onPick={act} text="Train" />
            </div>
          )}
          {travel && (
            <div className="row">
              <select
                aria-label="Destination"
                value={travel.key}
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
              <OptionButton o={travel} busy={busy} onPick={act} text="Travel" />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function OptionButton(props: {
  o: YearOptionView;
  busy: boolean;
  onPick: (a: Record<string, unknown>) => Promise<void>;
  text?: string;
}) {
  const { o } = props;
  return (
    <span className="option">
      <button
        disabled={props.busy || Boolean(o.blocked)}
        title={o.blocked ?? undefined}
        onClick={() => void props.onPick(o.action)}
      >
        {props.text ?? o.label} · {o.months} mo
      </button>
      {o.blocked && <small className="quiet">{o.blocked}</small>}
    </span>
  );
}

function Entry({ e }: { e: EventLogEntry }) {
  if (e.kind === 'year')
    return (
      <div className="divider">
        Year {e.year} · age {e.age}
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

// --- Settings ------------------------------------------------------------------

function Settings(props: {
  status: AppStatus;
  onStatus: (s: AppStatus) => void;
  onError: (m: string) => void;
}) {
  const { status } = props;
  const [keys, setKeys] = useState<Record<KeyProvider, string>>({
    anthropic: '',
    openai: '',
    deepseek: '',
  });
  const run = async (fn: () => Promise<AppStatus>) => {
    try {
      props.onStatus(await fn());
    } catch (err) {
      props.onError((err as Error).message);
    }
  };
  return (
    <div className="panel settings">
      <h2>AI</h2>
      <div className="row">
        <label htmlFor="ai-mode">Story written by</label>
        <select
          id="ai-mode"
          value={status.ai.mode}
          onChange={(e) => void run(() => api.setAiMode(e.target.value as AiMode))}
        >
          <option value="mock">Mock (free, offline)</option>
          {KEY_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id} disabled={!status.ai.keys[p.id]}>
              {p.label}
              {status.ai.keys[p.id] ? '' : ' (add a key first)'}
            </option>
          ))}
        </select>
      </div>
      {KEY_PROVIDERS.map((p) => (
        <div className="row" key={p.id}>
          <span className="keyname">{p.label}</span>
          <input
            type="password"
            aria-label={`${p.label} API key`}
            value={keys[p.id]}
            onChange={(e) => setKeys({ ...keys, [p.id]: e.target.value })}
            placeholder={status.ai.keys[p.id] ? 'Key saved' : 'Paste API key'}
          />
          <button
            disabled={!keys[p.id]}
            onClick={() =>
              void run(async () => {
                const s = await api.setApiKey(p.id, keys[p.id]);
                setKeys({ ...keys, [p.id]: '' });
                return s;
              })
            }
          >
            Save
          </button>
          {status.ai.keys[p.id] && (
            <button onClick={() => void run(() => api.setApiKey(p.id, null))}>Remove</button>
          )}
        </div>
      ))}
      <p className="quiet small">
        Keys are encrypted with Windows' own protection ({status.ai.keyStorage}) and never leave
        this computer except to the AI service you choose. Real AI calls cost money; each life has a
        cost limit.
      </p>
      <p className="quiet small">
        v{status.appVersion} {status.packaged ? '' : '(dev)'} · lore {status.lore.version} · data{' '}
        {status.dataDir}
      </p>
    </div>
  );
}
