/** The left menu from the mockup, the castle art, and the save integrity check. */
import { useState } from 'react';
import castle from '../assets/castle.png';
import { Icon } from '../icons';
import { api } from '../ui';

export type View = 'chronicle' | 'character' | 'inventory' | 'log';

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

export function SideNav(props: {
  saveId: string;
  view: View;
  setView: (v: View) => void;
  onMenu: () => void;
}) {
  const { saveId, view, setView } = props;
  const [replay, setReplay] = useState('');
  return (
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
                setReplay(
                  !r.ok
                    ? 'Replay check FAILED'
                    : r.skipped > 0 && r.since
                      ? `Replay OK since the update of ${new Date(r.since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} (${r.actions} actions; ${r.skipped} earlier not rechecked)`
                      : `Replay OK (${r.actions} actions)`,
                ),
              )
          }
        >
          Check save integrity
        </button>
        {replay && <small>{replay}</small>}
      </div>
    </nav>
  );
}
