/**
 * The main menu (D79): Dave's "Ashfall" video loops behind a menu on the left.
 * Continue opens the list of saved lives on the same side; New Game, Settings, Quit.
 * Mouse and keyboard (arrow keys, Enter, Escape) both work.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { SaveMeta } from '@hollow/shared';
import still from '../assets/menu-ashfall-still.jpg';
import video from '../assets/menu-ashfall.mp4';
import { menuItems, stepIndex, type MenuItem } from './titleMenu';

export function TitleScreen(props: {
  saves: SaveMeta[];
  aiLabel: string;
  onNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onSettings: () => void;
  onQuit: () => void;
}) {
  const [view, setView] = useState<'menu' | 'saves'>('menu');
  const [videoFailed, setVideoFailed] = useState(false);
  const items = menuItems(props.saves.length);

  // The last life was deleted: there is nothing left to continue.
  useEffect(() => {
    if (props.saves.length === 0) setView('menu');
  }, [props.saves.length]);

  return (
    <div className="title-screen" data-testid="title-screen">
      {/* The still shows while the video loads, and stays if it cannot play. */}
      <img className="title-bg" src={still} alt="" />
      {!videoFailed && (
        <video
          className="title-bg"
          data-testid="title-video"
          src={video}
          poster={still}
          autoPlay
          muted
          loop
          playsInline
          disablePictureInPicture
          onError={() => setVideoFailed(true)}
        />
      )}
      <div className="title-shade" />
      <div className={view === 'saves' ? 'title-side saves-open' : 'title-side'}>
        <TitleLogo />
        {view === 'menu' ? (
          <MainMenu
            items={items}
            onPick={(id) => {
              if (id === 'continue') setView('saves');
              else if (id === 'new') props.onNew();
              else if (id === 'settings') props.onSettings();
              else props.onQuit();
            }}
          />
        ) : (
          <SavesPanel
            saves={props.saves}
            onOpen={props.onOpen}
            onDelete={props.onDelete}
            onBack={() => setView('menu')}
          />
        )}
      </div>
      <span className="pill title-ai">AI: {props.aiLabel}</span>
    </div>
  );
}

function TitleLogo() {
  return (
    <h1 className="title-logo" aria-label="The Hollow Age">
      <span className="t-the">THE</span>
      <span className="t-big">HOLLOW</span>
      <span className="t-age">AGE</span>
      <span className="title-rule" aria-hidden="true" />
    </h1>
  );
}

/** Moves focus between the buttons of a list with the arrow keys. */
function useArrowFocus(count: number) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const focus = (i: number) => {
    setActive(i);
    refs.current[i]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    focus(stepIndex(active, e.key === 'ArrowDown' ? 1 : -1, count));
  };
  return { refs, active, setActive, focus, onKeyDown };
}

function MainMenu(props: { items: MenuItem[]; onPick: (id: MenuItem['id']) => void }) {
  const nav = useArrowFocus(props.items.length);
  const { focus } = nav;
  // Keyboard players can start at once: the first button has focus.
  useEffect(() => focus(0), []);
  return (
    <nav className="title-menu" aria-label="Main menu" onKeyDown={nav.onKeyDown}>
      {props.items.map((item, i) => (
        <button
          key={item.id}
          ref={(el) => {
            nav.refs.current[i] = el;
          }}
          className={i === nav.active ? 'active' : ''}
          onMouseEnter={() => nav.setActive(i)}
          onFocus={() => nav.setActive(i)}
          onClick={() => props.onPick(item.id)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

function SavesPanel(props: {
  saves: SaveMeta[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onBack: () => void;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  // One stop per life, then Back, for the arrow keys.
  const nav = useArrowFocus(props.saves.length + 1);
  const { focus } = nav;
  useEffect(() => focus(0), []);
  return (
    <section
      className="title-saves"
      data-testid="title-saves"
      aria-label="Saved lives"
      onKeyDown={(e) => {
        if (e.key === 'Escape') return props.onBack();
        nav.onKeyDown(e);
      }}
    >
      <h2>Your lives</h2>
      <ul>
        {props.saves.map((s, i) => (
          <li key={s.saveId} className={i === nav.active ? 'active' : ''}>
            <button
              className="title-save"
              ref={(el) => {
                nav.refs.current[i] = el;
              }}
              onMouseEnter={() => nav.setActive(i)}
              onFocus={() => nav.setActive(i)}
              onClick={() => props.onOpen(s.saveId)}
            >
              <span className="title-save-name">{s.name}</span>
              <small>
                year {s.currentYear}
                {s.endedAt ? ' · ended' : ''}
                {s.debugUsed && <span className="debug-mark"> · debug used</span>}
              </small>
            </button>
            <button
              className="danger small"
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
      <nav className="title-menu">
        <button
          ref={(el) => {
            nav.refs.current[props.saves.length] = el;
          }}
          className={nav.active === props.saves.length ? 'active' : ''}
          onMouseEnter={() => nav.setActive(props.saves.length)}
          onFocus={() => nav.setActive(props.saves.length)}
          onClick={props.onBack}
        >
          Back
        </button>
      </nav>
    </section>
  );
}
