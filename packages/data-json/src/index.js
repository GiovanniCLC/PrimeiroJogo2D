// Dados "vanilla" do jogo (JSON legível, sem criptografia) + snapshot base do Showdown + schemas.
// Precedência (ADR-0004): base-showdown -> vanilla -> mods/<nome>/override.json (aplicada em @aventura/core/data/registry.js).
// Mapa novo? Use o editor (/editor.html) ou crie vanilla/maps/<id>.json, liste em vanilla/maps/index.json e rode `npm run data:maps`.
import baseSpecies from '../base-showdown/species.json' with { type: 'json' };
import species from '../vanilla/species.json' with { type: 'json' };
import items from '../vanilla/items.json' with { type: 'json' };
import encounters from '../vanilla/encounters.json' with { type: 'json' };
import tiles from '../vanilla/tiles.json' with { type: 'json' };
import mapIndex from '../vanilla/maps/index.json' with { type: 'json' };
import { MAP_FILES } from './maps.generated.js';
import dialogs from '../vanilla/dialogs.json' with { type: 'json' };

import speciesSchema from '../schemas/species.schema.json' with { type: 'json' };
import itemsSchema from '../schemas/items.schema.json' with { type: 'json' };
import encountersSchema from '../schemas/encounters.schema.json' with { type: 'json' };
import tilesSchema from '../schemas/tiles.schema.json' with { type: 'json' };
import mapSchema from '../schemas/map.schema.json' with { type: 'json' };
import dialogsSchema from '../schemas/dialogs.schema.json' with { type: 'json' };
import saveSchema from '../schemas/save.schema.json' with { type: 'json' };
import modManifestSchema from '../schemas/mod-manifest.schema.json' with { type: 'json' };
import modOverrideSchema from '../schemas/mod-override.schema.json' with { type: 'json' };
import modelManifestSchema from '../schemas/model-manifest.schema.json' with { type: 'json' };

export const BASE_SHOWDOWN = { species: baseSpecies.species, meta: baseSpecies._meta };

const strip = ({ $schema, ...rest }) => rest; // eslint-disable-line no-unused-vars

export const VANILLA = {
  species: species.species,
  items: items.items,
  shopStock: items.shopStock,
  encounters: encounters.encounters,
  tiles: tiles.tiles,
  maps: Object.fromEntries(MAP_FILES.map((m) => [m.id, strip(m)])),
  mapIndex: mapIndex.maps,
  dialogs: strip(dialogs),
};

/** Arquivos crus (com $schema) para o validador de boot/testes. */
export const RAW_FILES = {
  'vanilla/species.json': species,
  'vanilla/items.json': items,
  'vanilla/encounters.json': encounters,
  'vanilla/tiles.json': tiles,
  'vanilla/dialogs.json': dialogs,
  ...Object.fromEntries(MAP_FILES.map((m) => [`vanilla/maps/${m.id}.json`, m])),
};

export const SCHEMAS = {
  species: speciesSchema,
  items: itemsSchema,
  encounters: encountersSchema,
  tiles: tilesSchema,
  map: mapSchema,
  dialogs: dialogsSchema,
  save: saveSchema,
  modManifest: modManifestSchema,
  modOverride: modOverrideSchema,
  modelManifest: modelManifestSchema,
};

export { validate, formatErrors } from './schema-lite.js';
