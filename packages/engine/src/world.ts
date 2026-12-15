/**
 * Settlement generation (D20). Each run the engine rolls the player's home village
 * in the chosen realm, plus `perRealm` villages or towns in every realm, from the
 * rule tables in lore/tables/settlements.yaml. Capitals come from the lore (Dave
 * writes them). No AI is involved: the same seed always gives the same world.
 */
import {
  Rng,
  type Place,
  type Realm,
  type SettlementTables,
  type WeightedOption,
} from '@hollow/shared';

function weighted(rng: Rng, options: readonly WeightedOption[]): string {
  const total = options.reduce((sum, o) => sum + o.weight, 0);
  let r = rng.next() * total;
  for (const o of options) {
    r -= o.weight;
    if (r < 0) return o.key;
  }
  return options[options.length - 1]!.key;
}

function placeKind(size: string): Place['kind'] {
  return size === 'town' || size === 'village' || size === 'hamlet' ? size : 'other';
}

export interface GeneratedWorld {
  places: Record<string, Place>;
  homeId: string;
}

export function generateWorld(
  seed: string,
  realms: readonly Realm[],
  tables: SettlementTables,
  homeRealmId: string,
): GeneratedWorld {
  if (!realms.some((r) => r.id === homeRealmId)) throw new Error(`Unknown realm "${homeRealmId}"`);
  const rng = Rng.stream(seed, 'world', 'settlements');
  const places: Record<string, Place> = {};
  const usedNames = new Set<string>();

  const name = (): string => {
    for (let i = 0; i < 50; i++) {
      const n = `${rng.pick(tables.names.first)}${rng.pick(tables.names.last)}`;
      if (!usedNames.has(n)) {
        usedNames.add(n);
        return n;
      }
    }
    // The tables are too small for unique names; number them instead of looping forever.
    const n = `${rng.pick(tables.names.first)}${rng.pick(tables.names.last)} ${usedNames.size + 1}`;
    usedNames.add(n);
    return n;
  };

  const settlement = (id: string, realm: Realm, size: string): Place => ({
    id,
    name: name(),
    description: '',
    regionId: realm.id,
    origin: 'engine',
    isKeyLocation: false,
    state: 'intact',
    kind: placeKind(size),
    attributes: {
      size,
      terrain: weighted(rng, tables.terrains),
      trade: weighted(rng, tables.trades),
      danger: rng.int(tables.danger.min, tables.danger.max),
    },
  });

  let homeId = '';
  for (const realm of realms) {
    places[realm.capital.id] = {
      id: realm.capital.id,
      name: realm.capital.name,
      description: '',
      regionId: realm.id,
      origin: 'lore',
      isKeyLocation: true,
      state: 'intact',
      kind: 'capital',
      attributes: {},
    };
    const short = realm.id.slice('realm_'.length);
    if (realm.id === homeRealmId) {
      homeId = `gen_place_${short}_home`;
      places[homeId] = settlement(homeId, realm, tables.homeSize);
    }
    for (let i = 1; i <= tables.perRealm; i++) {
      const id = `gen_place_${short}_${i}`;
      places[id] = settlement(id, realm, weighted(rng, tables.sizes));
    }
  }
  return { places, homeId };
}
