/** Character creation: name, starting realm and attributes (points or roll, D19, D24). */
import { useState } from 'react';
import type { CreationInfo, StatChoice } from '../../../shared/api';
import { Icon } from '../icons';
import { api, Ribbon, SectionTitle } from '../ui';

export function NewLife(props: {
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
