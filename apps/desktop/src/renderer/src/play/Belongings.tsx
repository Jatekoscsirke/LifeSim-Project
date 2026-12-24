import type { YearCardView } from '../../../shared/api';
import { Ribbon, SectionTitle } from '../ui';

/** What the character carries and the places found (D46). Leads and knowledge are in the Journal (D98). */
export function Belongings(props: { profile: YearCardView['profile'] }) {
  const p = props.profile;
  return (
    <div className="scroll-area" data-testid="belongings">
      <Ribbon>Inventory &amp; Discoveries</Ribbon>
      <SectionTitle icon="bag">Carried</SectionTitle>
      {p.items.length === 0 ? (
        <p className="quiet small">Nothing worth carrying yet.</p>
      ) : (
        <ul className="belongings">
          {p.items.map((i) => (
            <li key={i.name}>
              <b>{i.name}</b>
              {i.rare && <span className="chip">rare</span>}
              {i.helps && (
                <small className="quiet">
                  {' '}
                  +{i.bonus} to {i.helps} rolls
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      <SectionTitle icon="pin">Places found</SectionTitle>
      {p.discoveries.length === 0 ? (
        <p className="quiet small">None yet.</p>
      ) : (
        <ul className="belongings">
          {p.discoveries.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
