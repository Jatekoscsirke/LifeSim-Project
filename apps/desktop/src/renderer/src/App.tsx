/**
 * The game window, styled after Dave's mockup (decision D28): crimson and gold,
 * ornate frames, a left menu, the story in the centre, the character on the right.
 * Screens: title (saves), new life, and play. Settings open as an overlay.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { SaveMeta } from '@hollow/shared';
import {
  KEY_PROVIDERS,
  type AiMode,
  type AppStatus,
  type CreationInfo,
  type KeyProvider,
  type StatChoice,
} from '../../shared/api';
import castle from './assets/castle.png';
import { Icon } from './icons';
import { Play } from './Play';

export const api = window.hollow;

type Screen = 'title' | 'create' | 'play';

export function aiLabel(mode: AiMode): string {
  return mode === 'mock'
    ? 'Mock (free, offline)'
    : (KEY_PROVIDERS.find((p) => p.id === mode)?.label ?? mode);
}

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
  const toTitle = () => {
    setScreen('title');
    void refreshSaves();
  };

  return (
    <div className="app">
      {status && !status.lore.canon && (
        <div className="notice">
          <strong>Placeholder content.</strong> Settlement tables, age limits, capitals and NPCs are
          stand-ins until you write them.
        </div>
      )}
      {error && (
        <div className="notice bad" onClick={() => setError('')}>
          {error} <small>(click to dismiss)</small>
        </div>
      )}

      {screen === 'play' && saveId && info ? (
        <Play
          key={saveId}
          saveId={saveId}
          info={info}
          status={status}
          onError={setError}
          onSettings={() => setShowSettings(true)}
          onMenu={toTitle}
        />
      ) : (
        <div className="frontpage">
          <aside className="front-art frame">
            <Logo />
            <img src={castle} alt="" className="castle" />
          </aside>
          <main className="front-main">
            <div className="row spread">
              <span className="pill">AI: {aiLabel(status?.ai.mode ?? 'mock')}</span>
              <button className="ghost" onClick={() => setShowSettings(true)}>
                <Icon name="gear" /> Settings
              </button>
            </div>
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
          </main>
        </div>
      )}

      {showSettings && status && (
        <div className="overlay" onClick={() => setShowSettings(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <Settings
              status={status}
              onStatus={setStatus}
              onError={setError}
              onClose={() => setShowSettings(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function Logo() {
  return (
    <div className="logo">
      <small>THE</small>
      <span>HOLLOW AGE</span>
    </div>
  );
}

export function Ribbon({ children }: { children: ReactNode }) {
  return (
    <div className="ribbon">
      <Icon name="star" size={16} />
      <span>{children}</span>
    </div>
  );
}

export function SectionTitle({ icon = 'star', children }: { icon?: string; children: ReactNode }) {
  return (
    <h3 className="section-title">
      <Icon name={icon} size={14} /> {children}
    </h3>
  );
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
    <section className="frame panel narrow">
      <Ribbon>Choose your fate</Ribbon>
      <button className="primary big" onClick={props.onNew}>
        Begin a new life
      </button>
      <SectionTitle>Continue</SectionTitle>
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
    </section>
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
  const [values, setValues] = useState<Record<string, number>>(() => {
    const even = Math.floor(points / info.stats.length);
    const v = Object.fromEntries(
      info.stats.map((s) => [s.key, Math.min(max, Math.max(min, even))]),
    );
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
  const left = points - Object.values(values).reduce((a, b) => a + b, 0);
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
    <section className="frame panel create">
      <Ribbon>A new life</Ribbon>
      <SectionTitle>Name</SectionTitle>
      <input
        aria-label="Character name"
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
        placeholder="What will you be called?"
      />

      <SectionTitle>Realm of birth</SectionTitle>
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

      <div className="row spread">
        <SectionTitle>Attributes</SectionTitle>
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
                <Icon name={s.key} size={16} />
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
      <p className="quiet small">Your bloodline and background are decided at birth.</p>

      <div className="row spread">
        <button onClick={props.onCancel}>Back</button>
        <button className="primary" disabled={!ready || busy} onClick={() => void start()}>
          Be born
        </button>
      </div>
    </section>
  );
}

// --- Settings ------------------------------------------------------------------

const SERVICE_NAMES: Record<string, string> = {
  anthropic: 'Claude',
  openai: 'ChatGPT',
  deepseek: 'DeepSeek',
};

/** One model per AI function, from the listed models of services with a key (D30). */
function AiModels(props: { status: AppStatus; run: (fn: () => Promise<AppStatus>) => void }) {
  const { status, run } = props;
  if (status.ai.mode === 'mock')
    return (
      <p className="quiet small" data-testid="ai-models-off">
        AI models: choose a service above to pick a model for each part of the game.
      </p>
    );
  const price = (c: { input: number; output: number }) => '$' + c.input + ' / $' + c.output;
  return (
    <div className="ai-models" data-testid="ai-models">
      <div className="keyname">AI models</div>
      <p className="quiet small">
        Each part of the game can use its own model. Prices are per million tokens (in / out). By
        default everything uses the cheapest model of the service above.
      </p>
      {status.ai.models.map((f) => {
        const value = f.chosen ? f.provider + '|' + f.model : '';
        const cheapest = f.choices.find((c) => c.provider === status.ai.mode);
        return (
          <div className="row ai-model-row" key={f.job}>
            <span className="ai-model-name">
              {f.name}
              <span className="quiet small"> {f.about}</span>
            </span>
            <select
              aria-label={'Model for ' + f.name}
              data-testid={'model-' + f.job}
              value={value}
              onChange={(e) => {
                const v = e.target.value;
                const [provider, model] = v.split('|');
                run(() =>
                  api.setModel(
                    f.job,
                    v ? { provider: provider as KeyProvider, model: model! } : null,
                  ),
                );
              }}
            >
              <option value="">
                Default: {cheapest ? cheapest.name + ' (' + price(cheapest) + ')' : 'cheapest'}
              </option>
              {f.choices.map((c) => (
                <option key={c.provider + '|' + c.model} value={c.provider + '|' + c.model}>
                  {SERVICE_NAMES[c.provider] ?? c.provider}: {c.name} ({price(c)})
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}

function Settings(props: {
  status: AppStatus;
  onStatus: (s: AppStatus) => void;
  onError: (m: string) => void;
  onClose: () => void;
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
    <section className="frame panel settings">
      <div className="row spread">
        <Ribbon>Settings</Ribbon>
        <button className="ghost" onClick={props.onClose}>
          Close
        </button>
      </div>
      <div className="row">
        <label htmlFor="ai-mode" className="keyname">
          Story written by
        </label>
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
      <AiModels status={status} run={run} />
      <label className="row check" data-testid="roll-at-once">
        <input
          type="checkbox"
          checked={status.rollAtOnce}
          onChange={(e) => {
            const on = e.target.checked;
            void run(() => api.setRollAtOnce(on));
          }}
        />
        <span>
          Always roll at once. Skips the odds card before each reply; your reply still shows every
          modifier afterwards.
        </span>
      </label>
      <p className="quiet small">
        AI: {aiLabel(status.ai.mode)}. Keys are encrypted with Windows' own protection (
        {status.ai.keyStorage}) and never leave this computer except to the AI service you choose.
        Real AI calls cost money; each life has a cost limit.
      </p>
      <p className="quiet small">
        v{status.appVersion} {status.packaged ? '' : '(dev)'} · lore {status.lore.version} · data{' '}
        {status.dataDir}
      </p>
    </section>
  );
}
