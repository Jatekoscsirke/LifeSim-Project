/** The title screen: start a new life or continue a saved one. */
import { useState } from 'react';
import type { SaveMeta } from '@hollow/shared';
import { Ribbon, SectionTitle } from '../ui';

export function TitleScreen(props: {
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
              {s.debugUsed && <span className="debug-mark"> · debug used</span>}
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
