/**
 * Milestone 1 screen: a foundation check, not the game UI. It proves the
 * window, the IPC bridge, the save database, the engine, the lore and the AI
 * adapter work together in a real install. The chat-style game UI is Milestone 2.
 */
import { useCallback, useEffect, useState } from 'react';
import type { EventLogEntry, GameState, SaveMeta } from '@hollow/shared';
import type { AppStatus, CostSummary, OmenResult } from '../../shared/api';

const api = window.hollow;

export function App() {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [saves, setSaves] = useState<SaveMeta[]>([]);
  const [state, setState] = useState<GameState | null>(null);
  const [log, setLog] = useState<EventLogEntry[]>([]);
  const [cost, setCost] = useState<CostSummary | null>(null);
  const [message, setMessage] = useState<string>('');
  const [omen, setOmen] = useState<OmenResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState('Ilse');
  const [keyInput, setKeyInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const refreshSaves = useCallback(async () => setSaves(await api.listSaves()), []);

  const open = useCallback(async (saveId: string) => {
    const [s, l, c] = await Promise.all([api.load(saveId), api.eventLog(saveId), api.cost(saveId)]);
    setState(s);
    setLog(l);
    setCost(c);
    setOmen(null);
    setConfirmDelete(false);
  }, []);

  useEffect(() => {
    void api.status().then(setStatus);
    void refreshSaves();
  }, [refreshSaves]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setMessage(`Error: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const createLife = () =>
    run(async () => {
      const s = await api.createLife({ name: `Life of ${newName}`, characterName: newName });
      await refreshSaves();
      await open(s.meta.saveId);
      setMessage(`${newName} is born.`);
    });

  const act = (action: Record<string, unknown>) =>
    run(async () => {
      if (!state) return;
      const r = await api.perform(state.meta.saveId, { id: crypto.randomUUID(), ...action });
      setMessage(
        r.outcome.result === 'rejected'
          ? `Not possible: ${r.outcome.reason}`
          : r.outcome.plainSummary,
      );
      await open(state.meta.saveId);
      await refreshSaves();
    });

  const askOmen = () =>
    run(async () => {
      if (!state) return;
      setOmen(await api.omen(state.meta.saveId));
      setCost(await api.cost(state.meta.saveId));
    });

  const verify = () =>
    run(async () => {
      if (!state) return;
      const r = await api.verifyReplay(state.meta.saveId);
      setMessage(
        r.ok
          ? `Replay check passed: ${r.actions} actions reproduce this save exactly.`
          : 'Replay check FAILED.',
      );
    });

  const removeSave = () =>
    run(async () => {
      if (!state) return;
      if (!confirmDelete) {
        setConfirmDelete(true);
        return;
      }
      setConfirmDelete(false);
      await api.deleteSave(state.meta.saveId);
      setState(null);
      setLog([]);
      await refreshSaves();
    });

  const saveKey = (key: string | null) =>
    run(async () => {
      setStatus(await api.setAnthropicKey(key));
      setKeyInput('');
    });

  const c = state?.character;

  return (
    <div className="app">
      <aside className="side">
        <div>
          <h1>THE HOLLOW AGE</h1>
          <small style={{ color: 'var(--quiet)' }}>Milestone 1 foundation check</small>
        </div>

        <section>
          <h2>New life</h2>
          <div className="row">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Character name"
            />
            <button className="primary" disabled={busy || !newName.trim()} onClick={createLife}>
              Create
            </button>
          </div>
        </section>

        <section>
          <h2>Saves</h2>
          {saves.length === 0 && <small style={{ color: 'var(--quiet)' }}>No saves yet.</small>}
          <ul className="saves">
            {saves.map((s) => (
              <li key={s.saveId}>
                <button
                  className={state?.meta.saveId === s.saveId ? 'active' : ''}
                  onClick={() => void open(s.saveId)}
                >
                  {s.name} · year {s.currentYear}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>AI</h2>
          <dl className="kv">
            <dt>Mode</dt>
            <dd>
              {status?.ai.mode === 'anthropic'
                ? 'Claude (real API, costs money)'
                : 'Mock (free, offline)'}
            </dd>
            <dt>Claude key</dt>
            <dd>{status?.ai.anthropicKeySet ? 'set' : 'not set'}</dd>
            <dt>Key storage</dt>
            <dd>{status?.ai.keyStorage}</dd>
          </dl>
          <div className="row" style={{ marginTop: 8 }}>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Anthropic API key"
            />
            <button disabled={busy || !keyInput} onClick={() => saveKey(keyInput)}>
              Save key
            </button>
            {status?.ai.anthropicKeySet && (
              <button disabled={busy} onClick={() => saveKey(null)}>
                Remove key
              </button>
            )}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <select
              value={status?.ai.mode ?? 'mock'}
              disabled={busy}
              onChange={(e) =>
                void run(async () =>
                  setStatus(await api.setAiMode(e.target.value as 'mock' | 'anthropic')),
                )
              }
            >
              <option value="mock">Mock AI</option>
              <option value="anthropic" disabled={!status?.ai.anthropicKeySet}>
                Claude
              </option>
            </select>
          </div>
        </section>

        <section>
          <h2>System</h2>
          {status && (
            <dl className="kv">
              <dt>App</dt>
              <dd>
                v{status.appVersion} {status.packaged ? '' : '(dev)'}
              </dd>
              <dt>Lore</dt>
              <dd>
                {status.lore.title} v{status.lore.version}, {status.lore.entries} entries
              </dd>
              <dt>Database</dt>
              <dd>schema v{status.dbVersion}</dd>
              <dt>Data folder</dt>
              <dd>{status.dataDir}</dd>
            </dl>
          )}
        </section>
      </aside>

      <main className="main">
        {status && !status.lore.canon && (
          <div className="banner">
            <strong>Placeholder lore.</strong> Nothing here is canon yet. Real lore arrives before
            Milestone 2's playtest.
          </div>
        )}

        {!state || !c ? (
          <div className="panel">Create a life or open a save to begin.</div>
        ) : (
          <>
            <div className="panel topbar">
              <div>
                <span>Name </span>
                <b>{c.name}</b>
              </div>
              <div>
                <span>Age </span>
                <b>{c.age}</b>
              </div>
              <div>
                <span>Year </span>
                <b>{state.meta.currentYear}</b>
              </div>
              <div>
                <span>Health </span>
                <b>{c.health}</b>
              </div>
              <div>
                <span>Money </span>
                <b>{c.money}</b>
              </div>
              <div>
                <span>Months left </span>
                <b>{state.meta.monthsLeft}</b>
              </div>
              <div>
                <span>Status </span>
                <b className={c.alive ? 'ok' : 'bad'}>{c.alive ? 'alive' : 'dead'}</b>
              </div>
            </div>

            <div className="panel">
              <h2>Actions (test set; the real categories arrive in Milestone 2)</h2>
              <div className="row">
                <button disabled={busy || !c.alive} onClick={() => act({ kind: 'rest' })}>
                  Rest (1 month)
                </button>
                {Object.keys(c.stats).map((stat) => (
                  <button
                    key={stat}
                    disabled={busy || !c.alive}
                    onClick={() => act({ kind: 'train_stat', stat })}
                  >
                    Train {stat} (3 months)
                  </button>
                ))}
                <button
                  className="primary"
                  disabled={busy || !c.alive}
                  onClick={() => act({ kind: 'age_up' })}
                >
                  Age up
                </button>
              </div>
              {message && <p style={{ marginBottom: 0 }}>{message}</p>}
            </div>

            <div className="grid2">
              <div className="panel">
                <h2>Stats</h2>
                <dl className="kv">
                  {Object.entries(c.stats).map(([k, v]) => (
                    <FragmentKV key={k} k={k} v={String(v)} />
                  ))}
                  {Object.entries(c.affinities).map(([k, v]) => (
                    <FragmentKV key={k} k={`${k} affinity`} v={String(v)} />
                  ))}
                </dl>
              </div>
              <div className="panel">
                <h2>AI check</h2>
                <button disabled={busy} onClick={askOmen}>
                  Ask for an omen
                </button>
                {omen && (
                  <p>
                    {omen.ok ? (
                      <>
                        “{omen.omen}”{' '}
                        <small style={{ color: 'var(--quiet)' }}>
                          ({omen.mood},{' '}
                          {omen.source === 'recorded'
                            ? 'replayed from the log'
                            : `${status?.ai.mode} AI`}
                          )
                        </small>
                      </>
                    ) : (
                      <span className="bad">
                        AI unavailable ({omen.reason}): {omen.detail}
                      </span>
                    )}
                  </p>
                )}
                {cost && (
                  <dl className="kv" style={{ marginTop: 10 }}>
                    <dt>AI calls</dt>
                    <dd>{cost.calls}</dd>
                    <dt>Cost so far</dt>
                    <dd>
                      ${cost.usd.toFixed(4)} of ${cost.limitUsd.toFixed(2)} limit
                    </dd>
                  </dl>
                )}
              </div>
            </div>

            <div className="panel">
              <h2>Life log</h2>
              <div className="feed">
                {[...log].reverse().map((e) => (
                  <div className="msg" key={e.seq}>
                    <small>
                      Year {e.year}, age {e.age}
                    </small>
                    {e.summary}
                  </div>
                ))}
              </div>
            </div>

            <div className="row">
              <button disabled={busy} onClick={verify}>
                Verify replay
              </button>
              <button disabled={busy} onClick={removeSave}>
                {confirmDelete ? 'Click again to delete forever' : 'Delete this save'}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function FragmentKV({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}
