/** Character creation: name, starting realm, attributes (points or roll, D19, D24) and seed traits (D73). */
import { AttributeTip } from '../AttributeTip';
import { useState } from 'react';
import type {
  CreationInfo,
  SeedAnswerView,
  SeedChoice,
  SeedOmenView,
  SeedQuestionView,
  StatChoice,
} from '../../../shared/api';
import { Icon } from '../icons';
import { api, Ribbon, SectionTitle } from '../ui';

export function NewLife(props: {
  info: CreationInfo;
  onCancel: () => void;
  onCreated: (saveId: string) => Promise<void>;
  onError: (m: string) => void;
  /** Playtest builds show which legend "Describe it" aimed at (D73). */
  debug?: boolean;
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
  // Seed traits (D73): pick them, roll them, or describe the life and let fate choose.
  const want = info.seeds.pick;
  const [seedMode, setSeedMode] = useState<'pick' | 'roll' | 'describe' | 'questions'>('pick');
  // "Answer questions": the seer asks, broad first and specific at the end, then reads fate.
  const [answers, setAnswers] = useState<SeedAnswerView[]>([]);
  const [question, setQuestion] = useState<SeedQuestionView | null>(null);
  const [answer, setAnswer] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [wish, setWish] = useState('');
  const [fate, setFate] = useState<SeedOmenView | null>(null);
  const [reading, setReading] = useState(false);
  const legendName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);
  const seedName = (id: string) => info.seeds.list.find((s) => s.id === id)?.name ?? id;
  const seedsReady =
    seedMode === 'roll' ||
    (seedMode === 'pick' && picked.length === want) ||
    ((seedMode === 'describe' || seedMode === 'questions') && fate !== null);
  const left = points - Object.values(values).reduce((a, b) => a + b, 0);
  const ready = name.trim().length > 0 && realmId && (mode === 'roll' || left === 0) && seedsReady;

  const toggleSeed = (id: string) =>
    setPicked((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : p.length >= want ? p : [...p, id],
    );

  const readFate = async () => {
    setReading(true);
    try {
      setFate(await api.describeSeeds(wish.trim()));
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setReading(false);
    }
  };

  const ask = async (so: SeedAnswerView[], last = false) => {
    setReading(true);
    try {
      if (last) {
        setQuestion(null);
        setFate(await api.answerSeeds(so));
      } else setQuestion(await api.seedQuestion(so));
    } catch (err) {
      props.onError((err as Error).message);
    } finally {
      setReading(false);
    }
  };
  const startQuestions = () => {
    setAnswers([]);
    setAnswer('');
    setFate(null);
    void ask([]);
  };
  const sendAnswer = () => {
    if (!question || !answer.trim()) return;
    const so = [...answers, { question: question.question, answer: answer.trim() }];
    setAnswers(so);
    setAnswer('');
    void ask(so, so.length >= question.total);
  };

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
      const seeds: SeedChoice =
        seedMode === 'roll'
          ? { mode: 'roll' }
          : (seedMode === 'describe' || seedMode === 'questions') && fate
            ? { mode: 'pick', ids: fate.seeds, omen: fate.omen }
            : { mode: 'pick', ids: picked };
      const s = await api.createLife({ characterName: name.trim(), realmId, stats, seeds });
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
                <AttributeTip
                  guide={info.attributeGuide}
                  statKey={s.key}
                  value={values[s.key] ?? 0}
                >
                  <Icon name={s.key} size={16} />
                  <span>{s.name}</span>
                </AttributeTip>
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
      <div className="row spread">
        <SectionTitle>Nature</SectionTitle>
        <div className="row">
          {(['pick', 'roll', 'describe', 'questions'] as const).map((m) => (
            <button
              key={m}
              className={seedMode === m ? 'active' : ''}
              onClick={() => {
                if (m !== seedMode) setFate(null);
                setSeedMode(m);
              }}
              data-testid={`seed-mode-${m}`}
            >
              {m === 'pick'
                ? 'Choose'
                : m === 'roll'
                  ? 'Roll at birth'
                  : m === 'describe'
                    ? 'Describe it'
                    : 'Answer questions'}
            </button>
          ))}
        </div>
      </div>
      {seedMode === 'pick' && (
        <>
          <p className="quiet small">
            Choose {want} seeds: small traits you are born with that can grow as you live.{' '}
            <b className={picked.length === want ? 'ok' : 'bad'} data-testid="seeds-left">
              {want - picked.length} left
            </b>
          </p>
          <div className="cards seeds">
            {info.seeds.list.map((s) => (
              <button
                key={s.id}
                className={`card ${picked.includes(s.id) ? 'active' : ''}`}
                onClick={() => toggleSeed(s.id)}
                data-testid={`seed-${s.id}`}
              >
                <b>{s.name}</b>
                <small>{s.about}</small>
                <small className="ok">{s.upside}</small>
                <small className="quiet">{s.downside}</small>
              </button>
            ))}
          </div>
        </>
      )}
      {seedMode === 'roll' && (
        <p className="quiet small">You are born with {want} seeds chosen at random.</p>
      )}
      {seedMode === 'describe' && (
        <>
          <p className="quiet small">
            What do you want from this life, and how do you want to play it? Fate chooses your
            seeds.
          </p>
          <textarea
            aria-label="Describe your life"
            value={wish}
            maxLength={600}
            rows={3}
            onChange={(e) => setWish(e.target.value)}
            placeholder="I want to roam the world and bow to no one..."
          />
          <div className="row">
            <button
              disabled={!wish.trim() || reading}
              onClick={() => void readFate()}
              data-testid="read-fate"
            >
              {fate ? 'Ask again' : 'Read my fate'}
            </button>
            {fate && (
              <button
                onClick={() => {
                  setPicked(fate.seeds);
                  setFate(null);
                  setSeedMode('pick');
                }}
              >
                Change
              </button>
            )}
          </div>
        </>
      )}
      {seedMode === 'questions' && (
        <>
          <p className="quiet small">
            A seer asks you a few questions before you are born, broad at first and sharper at the
            end. Your answers choose your seeds.
          </p>
          {question && !fate && (
            <div className="omen" data-testid="seed-question">
              <p className="small quiet">
                Question {question.n} of {question.total}
              </p>
              <p>
                <i>{question.question}</i>
              </p>
              <textarea
                aria-label="Your answer"
                value={answer}
                maxLength={400}
                rows={2}
                onChange={(e) => setAnswer(e.target.value)}
              />
            </div>
          )}
          <div className="row">
            {!question && !fate && (
              <button disabled={reading} onClick={startQuestions} data-testid="questions-begin">
                Begin
              </button>
            )}
            {question && !fate && (
              <button
                disabled={!answer.trim() || reading}
                onClick={sendAnswer}
                data-testid="questions-next"
              >
                {question.n >= question.total ? 'Read my fate' : 'Next'}
              </button>
            )}
            {fate && (
              <button disabled={reading} onClick={() => void ask(answers, true)}>
                Ask again
              </button>
            )}
            {(question || fate) && (
              <button disabled={reading} onClick={startQuestions}>
                Start over
              </button>
            )}
            {fate && (
              <button
                onClick={() => {
                  setPicked(fate.seeds);
                  setFate(null);
                  setSeedMode('pick');
                }}
              >
                Change
              </button>
            )}
          </div>
        </>
      )}
      {(seedMode === 'describe' || seedMode === 'questions') && (
        <>
          {fate && (
            <div className="omen" data-testid="omen">
              <p>
                <i>{fate.omen}</i>
              </p>
              <p className="small">
                Your nature: <b>{fate.seeds.map(seedName).join(' and ')}</b>
              </p>
              {props.debug && (
                <p className="small quiet" data-testid="omen-debug">
                  Debug: aimed at <b>{fate.aim ? legendName(fate.aim) : 'none'}</b>
                  {fate.source === 'plain' ? ' (no AI, first legend)' : ''}. These seeds can reach:{' '}
                  {fate.reachable.length ? fate.reachable.map(legendName).join(', ') : 'none'}.
                </p>
              )}
            </div>
          )}
        </>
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
