/** The Character view: birth, realm, bloodline, background, seed traits and the current place. */
import type { GameState } from '@hollow/shared';
import type { CreationInfo } from '../../../shared/api';
import { Ribbon, SectionTitle } from '../ui';

export function CharacterView(props: {
  state: GameState;
  info: CreationInfo;
  realmName: (id: string | null | undefined) => string;
}) {
  const { state, info, realmName } = props;
  const c = state.character;
  const here = c.locationId ? state.places[c.locationId] : undefined;
  const birthplace = c.birthplaceId ? state.places[c.birthplaceId] : undefined;
  const blood = info.bloodlines.find((b) => b.id === c.bloodlineId);
  const background = info.backgrounds.find((b) => b.id === c.backgroundId);
  return (
    <div className="scroll-area">
      <Ribbon>{c.name}</Ribbon>
      <dl className="kv big">
        <dt>Born</dt>
        <dd>
          {c.birthYear}
          {birthplace ? ` in ${birthplace.name}, ${realmName(birthplace.regionId)}` : ''}
        </dd>
        <dt>Realm</dt>
        <dd>{realmName(c.realmId)}</dd>
        <dt>Bloodline</dt>
        <dd>
          {blood ? (
            <>
              <b>{blood.name}</b> ({blood.tier}). {blood.benefit}
            </>
          ) : (
            'none'
          )}
        </dd>
        <dt>Background</dt>
        <dd>
          {background ? (
            <>
              <b>{background.name}</b> ({background.tier}). {background.benefit}
            </>
          ) : (
            'none'
          )}
        </dd>
        <dt>Nature</dt>
        <dd data-testid="nature">
          {c.seeds.length === 0
            ? 'none'
            : c.seeds.map((id) => {
                const s = info.seeds.list.find((x) => x.id === id);
                return (
                  <div key={id}>
                    <b>{s?.name ?? id}</b>. {s?.upside} {s?.downside}
                  </div>
                );
              })}
          {c.omen && (
            <div className="quiet">
              <i>The omen at your cradle: {c.omen}</i>
            </div>
          )}
        </dd>
      </dl>
      {here && Object.keys(here.attributes).length > 0 && (
        <>
          <SectionTitle icon="pin">{here.name}</SectionTitle>
          <dl className="kv">
            {Object.entries(here.attributes).map(([k, v]) => (
              <KV key={k} k={k} v={String(v)} />
            ))}
          </dl>
        </>
      )}
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}
