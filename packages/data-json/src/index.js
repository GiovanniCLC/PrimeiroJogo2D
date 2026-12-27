// Dados "vanilla" do jogo (JSON legível, sem criptografia) + snapshot base do Showdown + schemas.
// Precedência (ADR-0004): base-showdown -> vanilla -> mods/<nome>/override.json (aplicada em @aventura/core/data/registry.js).
// Mapa novo? Crie vanilla/maps/<id>.json, liste em vanilla/maps/index.json e importe abaixo (o teste de dados confere).
import baseSpecies from '../base-showdown/species.json' with { type: 'json' };
import species from '../vanilla/species.json' with { type: 'json' };
import items from '../vanilla/items.json' with { type: 'json' };
import encounters from '../vanilla/encounters.json' with { type: 'json' };
import tiles from '../vanilla/tiles.json' with { type: 'json' };
import mapIndex from '../vanilla/maps/index.json' with { type: 'json' };
import casa_jogador from '../vanilla/maps/casa_jogador.json' with { type: 'json' };
import vila_aurora from '../vanilla/maps/vila_aurora.json' with { type: 'json' };
import casa_vizinha from '../vanilla/maps/casa_vizinha.json' with { type: 'json' };
import lab from '../vanilla/maps/lab.json' with { type: 'json' };
import centro_cura from '../vanilla/maps/centro_cura.json' with { type: 'json' };
import rota1 from '../vanilla/maps/rota1.json' with { type: 'json' };
import bosque from '../vanilla/maps/bosque.json' with { type: 'json' };
import caverna from '../vanilla/maps/caverna.json' with { type: 'json' };
import rota_teste from '../vanilla/maps/rota_teste.json' with { type: 'json' };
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
  maps: Object.fromEntries([casa_jogador, vila_aurora, casa_vizinha, lab, centro_cura, rota1, bosque, caverna, rota_teste].map((m) => [m.id, strip(m)])),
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
  ...Object.fromEntries([casa_jogador, vila_aurora, casa_vizinha, lab, centro_cura, rota1, bosque, caverna, rota_teste].map((m) => [`vanilla/maps/${m.id}.json`, m])),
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
