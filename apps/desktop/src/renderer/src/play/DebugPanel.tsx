/**
 * The debug panel (D63): F9 in playtest builds. Sets the character's values
 * directly so any part of a life can be tested without playing up to it.
 * Every change goes through the engine as a logged action and marks the life.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DebugInfoView } from '../../../shared/api';
import { api } from '../ui';

type Action = Record<string, unknown> & { kind: string };

export function DebugPanel(props: {
  saveId: string;
  busy: boolean;
  reveal: boolean;
  setReveal: (on: boolean) => void;
  /** Performs a debug action and refreshes the play screen. Resolves to false if refused. */
  run: (action: Action) => Promise<boolean>;
  /** Bumped by the play screen after every change, so the panel re-reads the values. */
  version: number;
  onClose: () => void;
}) {
  const [info, setInfo] = useState<DebugInfoView | null>(null);
  const [age, setAge] = useState('');
  const [nums, setNums] = useState<Record<string, string>>({});
  const [flag, setFlag] = useState('');
  const [filter, setFilter] = useState('');
  const [minImportance, setMinImportance] = useState(1);
  const [cond, setCond] = useState({ name: '', kind: 'illness', severity: '2', years: '' });
  // The dialogue-box word caps (D83) are app settings, not part of the life.
  const [caps, setCaps] = useState({ normal: '', big: '' });
  const [capsNote, setCapsNote] = useState('');

  const load = useCallback(async () => {
    const i = await api.debugInfo(props.saveId);
    setInfo(i);
    setAge(String(i.age));
    setNums({
      health: String(i.health),
      maxHealth: String(i.maxHealth),
      money: String(i.money),
      monthsLeft: String(i.monthsLeft),
      bodyAge: String(i.body.age),
      strain: String(i.body.strain),
      renown: String(i.renown),
      repute: String(i.repute),
      ...Object.fromEntries(i.stats.map((s) => [`stat:${s.key}`, String(s.value)])),
      ...Object.fromEntries(i.paths.map((p) => [`path:${p.id}`, String(p.rank)])),
      ...Object.fromEntries(i.memberships.map((m) => [`member:${m.id}`, String(m.rank ?? '')])),
      ...Object.fromEntries(i.seeds.map((s) => [`seed:${s.id}`, String(s.points)])),
    });
  }, [props.saveId]);

  useEffect(() => {
    void load();
  }, [load, props.version]);

  useEffect(() => {
    void api
      .status()
      .then((st) => setCaps({ normal: String(st.wordCaps.normal), big: String(st.wordCaps.big) }));
  }, []);

  const saveCaps = async (next: { normal: number; big: number }) => {
    try {
      const st = await api.setWordCaps(next);
      setCaps({ normal: String(st.wordCaps.normal), big: String(st.wordCaps.big) });
      setCapsNote('Saved. The next AI text uses it.');
    } catch {
      setCapsNote('Use 0 (no cap) or a whole number up to 400.');
    }
  };

  const options = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (info?.options ?? []).filter(
      (o) =>
        !f ||
        o.name.toLowerCase().includes(f) ||
        o.id.includes(f) ||
        o.paths.some((p) => p.toLowerCase().includes(f)),
    );
  }, [info, filter]);

  if (!info) return null;
  const set = (values: Record<string, unknown>) => props.run({ kind: 'debug_set', set: values });
  const num = (key: string) => Number(nums[key]);
  const field = (key: string, label: string, width = 70) => (
    <label className="dbg-field">
      <span>{label}</span>
      <input
        style={{ width }}
        type="number"
        data-testid={`dbg-${key.replace(':', '-')}`}
        value={nums[key] ?? ''}
        onChange={(e) => setNums({ ...nums, [key]: e.target.value })}
      />
    </label>
  );
  const changed = (prefix: string) =>
    Object.fromEntries(
      Object.entries(nums)
        .filter(([k, v]) => k.startsWith(prefix) && v !== '')
        .map(([k, v]) => [k.slice(prefix.length), Number(v)]),
    );

  return (
    <aside className="dbg frame" data-testid="debug-panel">
      <div className="dbg-head">
        <strong>Debug</strong>
        <small className="quiet">
          F9 · {info.debugUsed ? 'this life is marked "debug used"' : 'changes mark this life'}
        </small>
        <button className="ghost" onClick={props.onClose}>
          Close
        </button>
      </div>
      <fieldset disabled={props.busy}>
        <section>
          <h4>AI text length</h4>
          <div className="dbg-row">
            {(['normal', 'big'] as const).map((k) => (
              <label key={k} className="dbg-field">
                <span>{k === 'normal' ? 'Normal moment' : 'Big moment'}</span>
                <input
                  style={{ width: 70 }}
                  type="number"
                  min={0}
                  max={400}
                  data-testid={`dbg-words-${k}`}
                  value={caps[k]}
                  onChange={(e) => setCaps({ ...caps, [k]: e.target.value })}
                />
              </label>
            ))}
            <button
              data-testid="dbg-set-words"
              onClick={() => void saveCaps({ normal: Number(caps.normal), big: Number(caps.big) })}
            >
              Set
            </button>
            <button className="ghost" onClick={() => void saveCaps({ normal: 60, big: 120 })}>
              Default
            </button>
          </div>
          <small className="quiet" data-testid="dbg-words-note">
            {capsNote ||
              'Most words per moment in the dialogue box. Big: big scenes, triumphs, disasters, twists. 0 = no cap. A setting, not part of this life.'}
          </small>
        </section>

        <section>
          <h4>Age</h4>
          <div className="dbg-row">
            <label className="dbg-field">
              <span>Age</span>
              <input
                style={{ width: 70 }}
                type="number"
                data-testid="dbg-age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </label>
            <button data-testid="dbg-set-age" onClick={() => void set({ age: Number(age) })}>
              Set age
            </button>
            {[1, 5, 10].map((n) => (
              <button key={n} className="ghost" onClick={() => void set({ age: info.age + n })}>
                +{n}
              </button>
            ))}
          </div>
          <small className="quiet">
            Skipped years pass quietly: no AI, no year cards, no scenes. You land on the new
            year&apos;s card.
          </small>
        </section>

        <section>
          <h4>Ageing</h4>
          <small className="quiet" data-testid="dbg-body">
            Body {info.body.condition}: ages {info.body.rate} years a year; {info.body.risk}% chance
            to die of age this year.
          </small>
          <div className="dbg-row">
            {field('bodyAge', 'Body age')}
            {field('strain', 'Strain')}
            <button
              data-testid="dbg-set-body"
              onClick={() => void set({ bodyAge: num('bodyAge'), strain: num('strain') })}
            >
              Set body
            </button>
            <button
              className="ghost"
              data-testid="dbg-make-old"
              onClick={() => void set({ bodyAge: info.age + 40 })}
            >
              Make frail (+40 body years)
            </button>
          </div>
          <small className="quiet">
            Death of age is rolled at each Age Up from body age plus strain. Quiet years move the
            body with the calendar, without rolls.
          </small>
        </section>

        <section>
          <h4>Body and purse</h4>
          <div className="dbg-row">
            {field('health', 'Health')}
            {field('maxHealth', 'Max')}
            {field('money', 'Gold', 90)}
            {field('monthsLeft', 'Months')}
          </div>
          <div className="dbg-row">
            <button
              onClick={() =>
                void set({
                  maxHealth: num('maxHealth'),
                  health: num('health'),
                  money: num('money'),
                  monthsLeft: num('monthsLeft'),
                })
              }
            >
              Apply
            </button>
            <button
              className="ghost"
              onClick={() => void set({ health: info.maxHealth, monthsLeft: info.monthsPerYear })}
            >
              Full health and months
            </button>
            <button
              className="danger"
              data-testid="dbg-kill"
              disabled={!info.alive}
              onClick={() => void set({ health: 0 })}
            >
              Kill character
            </button>
          </div>
        </section>

        <section>
          <h4>Attributes</h4>
          <div className="dbg-grid">{info.stats.map((s) => field(`stat:${s.key}`, s.name))}</div>
          <button onClick={() => void set({ stats: changed('stat:') })}>Apply attributes</button>
        </section>

        <section>
          <h4>Seed traits</h4>
          <div className="dbg-grid" data-testid="dbg-seeds">
            {info.seeds.map((s) => (
              <div key={s.id} title={s.last ? `Last counted: ${s.last}` : 'Not grown yet'}>
                <label className="dbg-field">
                  <input
                    type="checkbox"
                    data-testid={`dbg-seed-${s.id}`}
                    checked={s.has}
                    onChange={() =>
                      void set({
                        seeds: s.has
                          ? info.seeds.filter((x) => x.has && x.id !== s.id).map((x) => x.id)
                          : [...info.seeds.filter((x) => x.has).map((x) => x.id), s.id],
                      })
                    }
                  />
                  <span>{s.name}</span>
                </label>
                {field(`seed:${s.id}`, 'growth', 50)}
              </div>
            ))}
          </div>
          <button onClick={() => void set({ seedGrowth: changed('seed:') })}>Apply growth</button>
          <small className="quiet">
            Tick to give or take a seed (up to 4). Growth: times a seed&apos;s bonus counted on a
            risky beat. Nothing evolves yet.
          </small>
        </section>

        <section>
          <h4>Heard of</h4>
          <div className="dbg-list" data-testid="dbg-heard">
            {info.knowledge.map((k) => (
              <label key={k.id} className="dbg-field" title={k.id}>
                <input
                  type="checkbox"
                  data-testid={`dbg-heard-${k.id}`}
                  checked={k.heard || k.known}
                  disabled={k.known}
                  onChange={() =>
                    void set({
                      heard: k.heard
                        ? info.knowledge.filter((x) => x.heard && x.id !== k.id).map((x) => x.id)
                        : [...info.knowledge.filter((x) => x.heard).map((x) => x.id), k.id],
                    })
                  }
                />
                <span>{k.text}</span>
              </label>
            ))}
          </div>
          <small className="quiet">
            Tick a topic as if it came up in a scene without being learned (greyed: already known).
            A lead it points to can then be looked for in the write-your-own box.
          </small>
        </section>

        <section>
          <h4>Paths</h4>
          <div className="dbg-grid">
            {info.paths.map((p) => (
              <div key={p.id} title={`Card weight now: ${p.weight}`}>
                {field(`path:${p.id}`, `${p.name} (${p.weight})`, 56)}
              </div>
            ))}
          </div>
          <button onClick={() => void set({ paths: changed('path:') })}>Apply path ranks</button>
          <small className="quiet">Rank, with the card weight in brackets.</small>
        </section>

        <section>
          <h4>Standing{info.realmName ? ` in ${info.realmName}` : ''}</h4>
          <div className="dbg-row">
            <label className="dbg-field">
              <span>Social rank</span>
              <select
                value={info.socialRank}
                onChange={(e) => void set({ socialRank: e.target.value })}
              >
                {info.socialRanks.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            {field('renown', 'Renown')}
            {field('repute', 'Name (-100 to 100)')}
            <button onClick={() => void set({ renown: num('renown'), repute: num('repute') })}>
              Apply
            </button>
          </div>
          <div className="dbg-grid">
            {info.memberships.map((m) => field(`member:${m.id}`, m.name, 56))}
          </div>
          <button
            onClick={() =>
              void set({
                memberships: Object.fromEntries(
                  info.memberships.map((m) => {
                    const v = nums[`member:${m.id}`] ?? '';
                    return [m.id, v === '' || Number(v) < 1 ? null : Number(v)];
                  }),
                ),
              })
            }
          >
            Apply memberships
          </button>
          <small className="quiet">Membership rank; empty or 0 = not a member.</small>
        </section>

        <section>
          <h4>Place</h4>
          <select
            value={info.locationId ?? ''}
            data-testid="dbg-place"
            onChange={(e) => void set({ locationId: e.target.value })}
          >
            {info.places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.realm}: {p.name}
              </option>
            ))}
          </select>
        </section>

        <section>
          <h4>Flags</h4>
          <div className="dbg-chips">
            {info.flags.length === 0 && <small className="quiet">None.</small>}
            {info.flags.map((f) => (
              <button
                key={f}
                className="chip"
                title="Remove"
                onClick={() => void set({ removeFlags: [f] })}
              >
                {f} ✕
              </button>
            ))}
          </div>
          <div className="dbg-row">
            <input value={flag} placeholder="flag name" onChange={(e) => setFlag(e.target.value)} />
            <button
              disabled={!flag.trim()}
              onClick={() => void set({ addFlags: [flag.trim()] }).then(() => setFlag(''))}
            >
              Add flag
            </button>
          </div>
        </section>

        <section>
          <h4>Conditions</h4>
          <div className="dbg-chips">
            {info.conditions.length === 0 && <small className="quiet">None.</small>}
            {info.conditions.map((x) => (
              <button
                key={x.id}
                className="chip"
                title="Remove"
                onClick={() => void set({ removeConditionIds: [x.id] })}
              >
                {x.name} ({x.kind}
                {x.remainingYears ? `, ${x.remainingYears}y` : ''}) ✕
              </button>
            ))}
          </div>
          <div className="dbg-row">
            <input
              value={cond.name}
              placeholder="name"
              onChange={(e) => setCond({ ...cond, name: e.target.value })}
            />
            <select value={cond.kind} onChange={(e) => setCond({ ...cond, kind: e.target.value })}>
              {['wound', 'illness', 'curse', 'blessing', 'mark', 'other'].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input
              style={{ width: 50 }}
              type="number"
              title="Severity 1-5"
              value={cond.severity}
              onChange={(e) => setCond({ ...cond, severity: e.target.value })}
            />
            <input
              style={{ width: 60 }}
              type="number"
              placeholder="years"
              title="Years it lasts; empty = until removed"
              value={cond.years}
              onChange={(e) => setCond({ ...cond, years: e.target.value })}
            />
            <button
              disabled={!cond.name.trim()}
              onClick={() => {
                const slug = cond.name
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '_')
                  .replace(/^_|_$/g, '');
                void set({
                  addCondition: {
                    id: `cond_${slug || 'test'}`,
                    name: cond.name.trim(),
                    kind: cond.kind,
                    severity: Math.min(5, Math.max(1, Number(cond.severity) || 1)),
                    remainingYears: cond.years ? Math.max(1, Number(cond.years)) : null,
                    description: '',
                  },
                }).then((ok) => ok && setCond({ ...cond, name: '' }));
              }}
            >
              Add
            </button>
          </div>
          <small className="quiet">
            There are no traits in the game yet, so traits come with the systems that add them.
          </small>
        </section>

        <section>
          <h4>Play an option now</h4>
          <input
            value={filter}
            placeholder="search by name, id or path"
            data-testid="dbg-option-filter"
            onChange={(e) => setFilter(e.target.value)}
          />
          <ul className="dbg-options">
            {options.map((o) => (
              <li key={o.id}>
                <button
                  className="ghost"
                  data-testid={`dbg-force-${o.id}`}
                  onClick={() => void props.run({ kind: 'debug_force_option', optionId: o.id })}
                >
                  Play
                </button>
                <span>
                  {o.name}{' '}
                  <small className="quiet">
                    ({o.ages}, {o.paths.join(', ')})
                  </small>
                  {o.blocked && <small className="dbg-blocked"> normally: {o.blocked}</small>}
                </span>
              </li>
            ))}
          </ul>
          <small className="quiet">
            Starts that option&apos;s scene this year, ignoring its needs. Any open scene is
            dropped.
          </small>
        </section>

        <section>
          <h4>Event log</h4>
          <label className="dbg-field">
            <span>Show lines scoring at least</span>
            <select
              data-testid="dbg-log-min"
              value={minImportance}
              onChange={(e) => setMinImportance(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <ul className="dbg-log" data-testid="dbg-log">
            {info.events
              .filter((e) => e.importance >= minImportance)
              .map((e) => (
                <li key={e.seq} data-testid={`dbg-log-${e.seq}`}>
                  <b className="dbg-score">{e.importance}</b>
                  <span>
                    <small className="quiet">
                      {e.year}, age {e.age}, {e.kind}
                      {e.why.length > 0 && <> · {e.why.join(', ')}</>}
                    </small>
                    <br />
                    {e.summary}
                  </span>
                </li>
              ))}
          </ul>
          <small className="quiet">
            Newest first. Scores come from the importance rules in rules.yaml; the epitaph will pick
            a life&apos;s key moments from the highest.
          </small>
        </section>

        <section>
          <h4>Memories</h4>
          {info.memories.length === 0 ? (
            <small className="quiet">
              No memories yet: finished scenes and typed deeds leave one.
            </small>
          ) : (
            <ul className="dbg-log" data-testid="dbg-memories">
              {info.memories.map((m, i) => (
                <li key={i} data-testid={`dbg-memory-${i}`}>
                  <b className="dbg-score">{m.importance}</b>
                  <span>
                    <small className="quiet">
                      {m.year}, age {m.age}, {m.option} · {m.source}
                      {m.sent ? ' · sent' : ' · faded'}
                    </small>
                    <br />
                    {m.summary}
                    {m.facts.map((f, j) => (
                      <span key={j}>
                        <br />· {f}
                      </span>
                    ))}
                    {m.people.length > 0 && (
                      <>
                        <br />
                        <small className="quiet">People: {m.people.join(', ')}</small>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <small className="quiet">
            What the game remembers of each finished scene (D85), newest first. Hidden from the
            player. &quot;Sent&quot; ones go into the next scene&apos;s prompt; the rule is in
            rules.yaml (memory). Source: closer (the end narration), fallback (a cheap extra call)
            or plain (the engine&apos;s line, when the AI failed).
          </small>
        </section>

        <section>
          <h4>Story threads</h4>
          {info.threads.length === 0 ? (
            <small className="quiet">
              No threads yet: scenes and typed deeds can leave a promise, debt, mystery or grudge.
            </small>
          ) : (
            <ul className="dbg-log" data-testid="dbg-threads">
              {info.threads.map((t) => (
                <li key={t.id} data-testid={`dbg-thread-${t.id}`}>
                  <b className="dbg-score">{t.importance}</b>
                  <span>
                    <small className="quiet">
                      {t.id} · {t.kind} · year {t.year} · {t.status}
                      {t.status === 'open' &&
                        (t.yearsLeft === null ? ' · never fades' : ` · fades in ${t.yearsLeft}`)}
                      {t.sent ? ' · sent' : ''}
                    </small>
                    <br />
                    {t.text}
                    {t.person && (
                      <>
                        <br />
                        <small className="quiet">{t.person}</small>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button
            className="ghost"
            data-testid="dbg-clear-threads"
            disabled={info.threads.length === 0}
            onClick={() => void api.debugClearThreads(props.saveId).then(load)}
          >
            Clear threads
          </button>
          <small className="quiet">
            Open story threads (D91), newest first; the player sees them in the Journal.
            &quot;Sent&quot; ones go into scene and deed prompts. Numbers in rules.yaml (threads).
          </small>
        </section>

        <section>
          <label className="row check">
            <input
              type="checkbox"
              data-testid="dbg-reveal"
              checked={props.reveal}
              onChange={(e) => props.setReveal(e.target.checked)}
            />
            Reveal mode: show option ids and card scores on the year card
          </label>
        </section>
      </fieldset>
    </aside>
  );
}
