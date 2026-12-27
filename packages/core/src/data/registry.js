// Registro único de dados do jogo. Aplica a precedência (ADR-0004):
//   1. base-showdown (snapshot gerado da versão travada do Showdown)
//   2. data-json/vanilla
//   3. mods/<nome>/override.json   (ordem: priority crescente, depois id)
// Os objetos exportados são MUTADOS no lugar por installGameData(), então quem importou continua válido.
import { BASE_SHOWDOWN, VANILLA, SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { DIALOGS, applyMapDialogs } from './dialogs.js';

export const SPECIES = {};
export const ITEMS = {};
export const ENCOUNTERS = {};
export const TILES = {};
export const MAPS = {};
export const SHOP_STOCK = [];
export const BASE_STATS = {}; // { [species]: { hp, atk, ... } } vindo do base-showdown
export const DATA_INFO = { mods: [], warnings: [], base: BASE_SHOWDOWN.meta };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Merge profundo: objetos se fundem, arrays/valores substituem, `null` remove a chave. */
export function deepMerge(target, patch) {
  if (!isObj(patch)) return patch;
  const out = isObj(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = isObj(v) ? deepMerge(out[k], v) : v;
  }
  return out;
}

/**
 * Monta os dados finais. `mods` = [{ manifest, override }] (já lidos do disco/bundle).
 * Mods inválidos são IGNORADOS com aviso (nunca derrubam o boot).
 */
export function buildGameData({ base = BASE_SHOWDOWN, vanilla = VANILLA, mods = [] } = {}) {
  const warnings = [];
  // 1+2: base-showdown só preenche o que o vanilla não define (tipos/stats/habilidade)
  const species = {};
  for (const [name, sp] of Object.entries(vanilla.species)) {
    const b = base.species?.[name];
    species[name] = { ...(b ? { types: b.types, ability: b.abilities?.[0] } : {}), ...sp };
  }
  let data = {
    species,
    items: vanilla.items,
    shopStock: vanilla.shopStock,
    encounters: vanilla.encounters,
    tiles: vanilla.tiles,
    maps: vanilla.maps,
    dialogs: vanilla.dialogs || {},
  };
  const applied = [];
  const ordered = [...mods].sort((a, b) => (a.manifest?.priority ?? 0) - (b.manifest?.priority ?? 0) || String(a.manifest?.id).localeCompare(String(b.manifest?.id)));
  for (const mod of ordered) {
    const id = mod.manifest?.id ?? '?';
    const e1 = validate(mod.manifest, SCHEMAS.modManifest);
    if (e1.length) { warnings.push(`mod ${id}: manifest inválido\n${formatErrors(e1)}`); continue; }
    if (mod.manifest.enabled === false) continue;
    const e2 = validate(mod.override || {}, SCHEMAS.modOverride);
    if (e2.length) { warnings.push(`mod ${id}: override inválido\n${formatErrors(e2)}`); continue; }
    data = deepMerge(data, mod.override || {});
    applied.push({ id, version: mod.manifest.version });
  }
  const baseStats = {};
  for (const [name, b] of Object.entries(base.species || {})) baseStats[name] = b.baseStats;
  // falas ficam em dialogs.json (mods podem trocar qualquer uma); aqui entram nos mapas
  data = { ...data, maps: applyMapDialogs(data.maps, data.dialogs?.mapas) };
  return { ...data, baseStats, applied, warnings };
}

/** Valida os dados finais (boot). Retorna lista de avisos legíveis. */
export function validateGameData(d) {
  const out = [];
  const check = (label, value, schema) => { const e = validate(value, schema); if (e.length) out.push(`${label}\n${formatErrors(e)}`); };
  check('species', { species: d.species }, SCHEMAS.species);
  check('items', { items: d.items, shopStock: d.shopStock }, SCHEMAS.items);
  check('encounters', { encounters: d.encounters }, SCHEMAS.encounters);
  check('tiles', { tiles: d.tiles }, SCHEMAS.tiles);
  if (d.dialogs) check('dialogs', d.dialogs, SCHEMAS.dialogs);
  for (const [id, m] of Object.entries(d.maps)) check(`map ${id}`, m, SCHEMAS.map);
  // integridade referencial
  for (const [key, area] of Object.entries(d.encounters)) for (const e of area.entries) if (!d.species[e.species]) out.push(`encontro ${key}: espécie desconhecida ${e.species}`);
  for (const m of Object.values(d.maps)) {
    for (const w of m.warps || []) if (!d.maps[w.to]) out.push(`map ${m.id}: warp para mapa inexistente ${w.to}`);
    if (m.encounters && !d.encounters[m.encounters]) out.push(`map ${m.id}: tabela de encontro inexistente ${m.encounters}`);
    for (const r of m.rows) for (const ch of r) if (!d.tiles[ch]) { out.push(`map ${m.id}: tile desconhecido '${ch}'`); break; }
  }
  return out;
}

const replaceAll = (obj, src) => { for (const k of Object.keys(obj)) delete obj[k]; Object.assign(obj, src); };

export function installGameData(d) {
  replaceAll(SPECIES, d.species);
  replaceAll(ITEMS, d.items);
  replaceAll(ENCOUNTERS, d.encounters);
  replaceAll(TILES, d.tiles);
  replaceAll(MAPS, d.maps);
  replaceAll(DIALOGS, d.dialogs || {});
  replaceAll(BASE_STATS, d.baseStats);
  SHOP_STOCK.length = 0; SHOP_STOCK.push(...(d.shopStock || []));
  DATA_INFO.mods = d.applied || [];
  DATA_INFO.warnings = [...(d.warnings || []), ...validateGameData(d)];
  return DATA_INFO;
}

export const getMap = (id) => MAPS[id];

// vanilla instalado por padrão (testes headless e boot antes dos mods)
installGameData(buildGameData());
