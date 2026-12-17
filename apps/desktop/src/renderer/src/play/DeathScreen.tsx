/** The death screen (D70): the headstone, the epitaph, the key moments and the facts of a life. */
import { useEffect, useState } from 'react';
import type { DeathView } from '../../../shared/api';
import { api } from '../ui';

export function DeathScreen(props: {
  saveId: string;
  onLog: () => void;
  onMenu: () => void;
  onError: (m: string) => void;
}) {
  const [view, setView] = useState<DeathView | null>(null);
  const { saveId, onError } = props;
  useEffect(() => {
    api
      .deathView(saveId)
      .then(setView)
      .catch((e: unknown) => onError(String(e)));
  }, [saveId, onError]);

  return (
    <div className="yc-backdrop death-backdrop" role="dialog" aria-modal="true" aria-label="Death">
      <div className="yc frame death" data-testid="death-screen">
        {!view ? (
          <p className="quiet">The chronicler writes…</p>
        ) : (
          <>
            <header className="headstone" data-testid="headstone">
              <small>Here lies</small>
              <h1>
                {view.name}
                {view.epithet && <span className="epithet"> {view.epithet}</span>}
              </h1>
              <p className="dates">
                {view.born} – {view.died}
              </p>
              <p className="cause">
                {view.causeText}, aged {view.age}
                {view.place ? `, in ${view.place}` : ''}.
              </p>
              {view.lastWords && <p className="last-words">“{view.lastWords}”</p>}
            </header>

            <p className="chronicle-text" data-testid="epitaph">
              {view.chronicle}
            </p>

            <div className="death-cols">
              <section>
                <h3>Key moments</h3>
                {view.keyMoments.length === 0 ? (
                  <p className="quiet small">Nothing the chronicles kept.</p>
                ) : (
                  <ul className="moments" data-testid="key-moments">
                    {view.keyMoments.map((m, i) => (
                      <li key={i}>
                        <b>Age {m.age}</b> {m.text}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h3>The life</h3>
                <dl className="death-facts">
                  {view.facts.map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <h3>What they never knew</h3>
                <ul className="moments" data-testid="never-knew">
                  {view.neverKnew.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="row death-buttons">
              <button className="ghost" data-testid="death-log" onClick={props.onLog}>
                Read the life log
              </button>
              <button className="primary" data-testid="death-menu" onClick={props.onMenu}>
                Main menu
              </button>
            </div>
            {view.source === 'plain' && (
              <small className="quiet">Written without the AI. It will try again next time.</small>
            )}
          </>
        )}
      </div>
    </div>
  );
}
