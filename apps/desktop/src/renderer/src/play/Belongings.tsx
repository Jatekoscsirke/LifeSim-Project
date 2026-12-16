import type { YearCardView } from '../../../shared/api';
import { Ribbon, SectionTitle } from '../ui';

/** What the character carries, knows, has found and can follow up (D46). */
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
                  +{i.rare ? 2 : 1} to {i.helps} rolls
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      <SectionTitle icon="compass">Leads</SectionTitle>
      {p.leads.length === 0 ? (
        <p className="quiet small">No leads to follow. Scenes can open them.</p>
      ) : (
        <ul className="belongings">
          {p.leads.map((l) => (
            <li key={l.name}>
              <b>{l.name}</b>: {l.next}
              <small className="quiet">
                {' '}
                ({l.yearsLeft} year{l.yearsLeft === 1 ? '' : 's'} before it fades)
              </small>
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
      <SectionTitle icon="book">Knowledge</SectionTitle>
      {p.knowledge.length === 0 ? (
        <p className="quiet small">Nothing learned yet.</p>
      ) : (
        <ul className="belongings">
          {p.knowledge.map((k) => (
            <li key={k.text}>
              <span className="chip">{k.kind}</span> {k.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
