// Validador de dados do jogo. Uso: npm run check:data  (node tools/data/validate.mjs)
//   1. schemas JSON + integridade (registry.validateGameData), com os mods de mods/*/ aplicados
//   2. regras de conteúdo: tipos/habilidades/learnsets conferidos contra o Dex Gen 3 do Showdown travado,
//      mapas (warps, alcance, encontros), falas, itens.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { buildGameData, installGameData, TILES, MAPS, SPECIES } from '@aventura/core/data/registry.js';
import { DIALOGS } from '@aventura/core/data/dialogs.js';
import { ENCOUNTERS, rollEncounter } from '@aventura/core/data/encounters.js';
import { ITEMS, priceOf } from '@aventura/core/data/items.js';
import { makeWildSet, makeMonData } from '@aventura/core/data/wild.js';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const { Dex, Teams } = require('pokemon-showdown');
const dex = Dex.forGen(3);

/** mods do disco, no mesmo formato que o app monta com import.meta.glob */
export function readModsFromDisk(dir = path.join(root, 'mods')) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => {
    const mf = path.join(dir, d.name, 'manifest.json');
    if (!fs.existsSync(mf)) return [];
    const manifest = JSON.parse(fs.readFileSync(mf, 'utf8'));
    const of = path.join(dir, d.name, manifest.override || 'override.json');
    return [{ manifest, override: fs.existsSync(of) ? JSON.parse(fs.readFileSync(of, 'utf8')) : {} }];
  });
}
const info = installGameData(buildGameData({ mods: readModsFromDisk() }));
console.log(`[dados] mods ativos: ${info.mods.map((m) => m.id).join(', ') || '(nenhum)'}`);

const errors = [...info.warnings];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

const MAX_COLS = 28;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// personagens: os do manifest de arte (inclui os criados no editor), menos os do jogador
const ART = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../apps/web/public/assets/manifest.json'), 'utf8'));
const SPRITES = new Set(ART.atlases.filter((a) => a.character && !a.key.startsWith('player')).map((a) => a.key));
const toId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// ----------------------------------------------------------------- falas
function checkText(where, lines) {
  if (!Array.isArray(lines) || !lines.length) { err(`${where}: fala vazia/inválida`); return; }
  lines.forEach((s, i) => {
    if (typeof s !== 'string' || !s.length) { err(`${where}[${i}]: não é string`); return; }
    const parts = s.split('\n');
    if (parts.length > 2) err(`${where}[${i}]: mais de 2 linhas`);
    for (const p of parts) if ([...p].length > MAX_COLS) err(`${where}[${i}]: "${p}" tem ${[...p].length} chars (> ${MAX_COLS})`);
  });
}

// ----------------------------------------------------------------- dados
let nMoves = 0;
const moveOk = (name) => { const m = dex.moves.get(name); return m.exists && m.gen <= 3 && !m.isNonstandard; };
for (const [name, sp] of Object.entries(SPECIES)) {
  const s = dex.species.get(name);
  if (!s.exists || s.gen > 3) { err(`espécie ${name}: não existe na Gen 3`); continue; }
  if (s.name !== name) err(`espécie ${name}: nome canônico é ${s.name}`);
  if (JSON.stringify(sp.types) !== JSON.stringify(s.types)) err(`espécie ${name}: tipos ${sp.types} != Dex ${s.types}`);
  if (!Number.isInteger(sp.baseExp) || sp.baseExp <= 0) err(`espécie ${name}: baseExp inválido`);
  if (!Number.isInteger(sp.catchRate) || sp.catchRate < 3 || sp.catchRate > 255) err(`espécie ${name}: catchRate fora de 3-255`);
  if (!Object.values(s.abilities).includes(sp.ability)) err(`espécie ${name}: ability ${sp.ability} inválida (${Object.values(s.abilities)})`);
  const nDistinct = new Set(Object.values(sp.learnset || {})).size;
  if (!Array.isArray(sp.startMoves) || sp.startMoves.length !== Math.min(4, nDistinct)) err(`espécie ${name}: startMoves deve ter ${Math.min(4, nDistinct)} golpes (4, ou todos se a espécie aprende menos)`);
  const ls = dex.species.getLearnsetData(s.id).learnset || {};
  const can = (mv) => { const id = dex.moves.get(mv).id; return (ls[id] || []).some((x) => x.startsWith('3')); };
  const all = [...(sp.startMoves || []), ...Object.values(sp.learnset || {})];
  for (const mv of all) {
    nMoves++;
    if (!moveOk(mv)) err(`espécie ${name}: golpe "${mv}" não existe na Gen 3`);
    else if (!can(mv)) err(`espécie ${name}: não aprende "${mv}" na Gen 3`);
  }
  if (new Set(sp.startMoves).size !== sp.startMoves.length) err(`espécie ${name}: startMoves repetidos`);
  for (const [lv, mv] of Object.entries(sp.learnset || {})) {
    const L = Number(lv);
    if (!Number.isInteger(L) || L < 1 || L > 50) err(`espécie ${name}: nível ${lv} fora de 1-50 (${mv})`);
    const lvIds = (ls[dex.moves.get(mv).id] || []).filter((x) => x.startsWith('3L')).map((x) => Number(x.slice(2)));
    if (!lvIds.length) err(`espécie ${name}: "${mv}" não é aprendido por nível na Gen 3`);
  }
  if (sp.evolvesTo && !SPECIES[sp.evolvesTo]) err(`espécie ${name}: evolvesTo ${sp.evolvesTo} não existe em SPECIES`);
  if (sp.evolvesTo && !s.evos.includes(sp.evolvesTo)) err(`espécie ${name}: evolução ${sp.evolvesTo} não confere com o Dex`);
}
if (Object.keys(SPECIES).length < 25) err(`apenas ${Object.keys(SPECIES).length} espécies (mínimo 25)`);

// itens
for (const [id, it] of Object.entries(ITEMS)) {
  if (!it.name || !it.desc) err(`item ${id}: sem name/desc`);
  if (!['heal', 'ball'].includes(it.type)) err(`item ${id}: type inválido`);
  if (it.type === 'heal' && !(it.heal > 0)) err(`item ${id}: heal inválido`);
  if (it.type === 'ball' && !(it.ball > 0)) err(`item ${id}: ball inválido`);
  if (!(it.price > 0)) err(`item ${id}: price inválido`);
  if (priceOf(id) !== it.price) err(`item ${id}: preço diferente`);
}

// encontros
for (const [key, area] of Object.entries(ENCOUNTERS)) {
  if (!(area.rate > 0 && area.rate <= 1)) err(`encontros ${key}: rate inválido`);
  for (const e of area.entries) {
    if (!SPECIES[e.species]) err(`encontros ${key}: espécie ${e.species} não existe`);
    if (!(e.min >= 1 && e.max >= e.min && e.max <= 50) || !(e.weight > 0)) err(`encontros ${key}: faixa/peso inválido em ${e.species}`);
  }
  for (let i = 0; i < 200; i++) { const r = rollEncounter(key); if (!r || !SPECIES[r.species]) { err(`encontros ${key}: rollEncounter falhou`); break; } }
}
const range = (k) => { const e = ENCOUNTERS[k].entries; return [Math.min(...e.map((x) => x.min)), Math.max(...e.map((x) => x.max))]; };
const EXPECT = { rota1: [2, 5], bosque: [4, 8], caverna: [6, 10] };
for (const [k, [a, b]] of Object.entries(EXPECT)) {
  if (!ENCOUNTERS[k]) { err(`encontros: falta ${k}`); continue; }
  const [lo, hi] = range(k);
  if (lo < a || hi > b) err(`encontros ${k}: níveis ${lo}-${hi} fora do esperado ${a}-${b}`);
}

// sets do Showdown (Teams.import) para cada espécie em vários níveis
function checkSet(sp, lv, where) {
  const txt = makeWildSet(sp, lv);
  let sets;
  try { sets = Teams.import(txt); } catch (e) { err(`${where}: Teams.import falhou (${e.message})`); return; }
  if (!sets || sets.length !== 1) { err(`${where}: import não gerou 1 set`); return; }
  const s = sets[0];
  if (toId(s.species) !== toId(sp)) err(`${where}: species ${s.species}`);
  if (s.level !== lv) err(`${where}: level ${s.level} != ${lv}`);
  const m = makeMonData(sp, lv);
  if (!m.moves.length || m.moves.length > 4) err(`${where}: ${m.moves.length} golpes`);
  if (s.moves.length !== m.moves.length) err(`${where}: golpes do import != makeMonData`);
  for (const mv of m.moves) if (!moveOk(mv)) err(`${where}: golpe ${mv} inválido`);
  if (!dex.species.get(sp).exists) err(`${where}: espécie inexistente`);
  if (toId(s.ability) !== toId(m.ability) || !Object.values(dex.species.get(sp).abilities).includes(s.ability)) err(`${where}: ability ${s.ability}`);
}
for (const sp of Object.keys(SPECIES)) for (const lv of [2, 5, 10, 30, 50]) checkSet(sp, lv, `set ${sp}@${lv}`);

// ----------------------------------------------------------------- mapas
const usedItems = new Set();
const usedFlags = new Set();
const mapInfo = {};
const ids = Object.keys(MAPS);
for (const id of ['casa_jogador', 'vila_aurora', 'lab', 'centro_cura', 'rota1', 'bosque', 'caverna']) if (!MAPS[id]) err(`mapa obrigatório ausente: ${id}`);

const walkableTile = (m, x, y) => { const t = TILES[m.rows[y]?.[x]]; return !!t && !t.solid; };
const inMap = (m, x, y) => y >= 0 && y < m.rows.length && x >= 0 && x < m.rows[0].length;

for (const id of ids) {
  const m = MAPS[id];
  const W = m.rows[0].length, H = m.rows.length;
  if (m.id !== id) err(`${id}: id do mapa é ${m.id}`);
  if (!['town', 'route', 'indoor', 'cave'].includes(m.music)) err(`${id}: music inválida ${m.music}`);
  m.rows.forEach((r, y) => {
    if (r.length !== W) err(`${id}: linha ${y} tem ${r.length} chars (esperado ${W})`);
    for (let x = 0; x < r.length; x++) if (!TILES[r[x]]) err(`${id}: char '${r[x]}' inválido em (${x},${y})`);
  });
  const occ = new Map(); // "x,y" -> descrição
  const claim = (x, y, what) => {
    if (!inMap(m, x, y)) { err(`${id}: ${what} fora do mapa (${x},${y})`); return; }
    const k = `${x},${y}`;
    if (occ.has(k)) err(`${id}: ${what} sobrepõe ${occ.get(k)} em (${x},${y})`);
    occ.set(k, what);
  };
  // grama/encontros
  const hasEnc = m.rows.some((r) => [...r].some((c) => TILES[c]?.encounter));
  if (hasEnc && !(m.encounters && ENCOUNTERS[m.encounters])) err(`${id}: tem tiles de encontro mas encounters='${m.encounters}' não existe`);
  if (!hasEnc && m.encounters) warn(`${id}: encounters definido mas sem tiles de encontro`);
  if (m.encounters && !ENCOUNTERS[m.encounters]) err(`${id}: encounters '${m.encounters}' inexistente`);
  if (m.start) {
    if (!inMap(m, m.start.x, m.start.y) || !walkableTile(m, m.start.x, m.start.y)) err(`${id}: start não andável`);
  }
  // warps
  const warpSet = new Set();
  for (const w of m.warps || []) {
    claim(w.x, w.y, `warp->${w.to}`);
    warpSet.add(`${w.x},${w.y}`);
    if (inMap(m, w.x, w.y) && !walkableTile(m, w.x, w.y)) err(`${id}: warp (${w.x},${w.y}) em tile sólido '${m.rows[w.y][w.x]}'`);
    if (!DIRS[w.facing]) err(`${id}: warp (${w.x},${w.y}) facing inválido`);
    const dst = MAPS[w.to];
    if (!dst) { err(`${id}: warp (${w.x},${w.y}) -> mapa inexistente ${w.to}`); continue; }
    if (!inMap(dst, w.tx, w.ty)) { err(`${id}: warp (${w.x},${w.y}) pouso (${w.tx},${w.ty}) fora de ${w.to}`); continue; }
    if (!walkableTile(dst, w.tx, w.ty)) err(`${id}: warp (${w.x},${w.y}) pousa em tile sólido de ${w.to} (${w.tx},${w.ty})`);
    if ((dst.warps || []).some((v) => v.x === w.tx && v.y === w.ty)) err(`${id}: warp (${w.x},${w.y}) pousa em cima de um warp de ${w.to}`);
    // warp de volta: algum warp de dst -> id adjacente ao pouso, cujo pouso é adjacente a este warp
    const back = (dst.warps || []).find((v) => v.to === id && Math.abs(v.x - w.tx) + Math.abs(v.y - w.ty) === 1 && Math.abs(v.tx - w.x) + Math.abs(v.ty - w.y) === 1);
    if (!back) err(`${id}: warp (${w.x},${w.y}) -> ${w.to} sem warp de volta recíproco`);
    else {
      // direção coerente: o facing do pouso deve olhar "para dentro" (oposto à direção do warp de volta)
      const [dx, dy] = DIRS[w.facing]; const bx = back.x - w.tx, by = back.y - w.ty;
      if (dx * bx + dy * by > 0) err(`${id}: warp (${w.x},${w.y}) pousa olhando para o warp de volta (facing ${w.facing})`);
    }
  }
  // tiles de porta/tapete precisam de warp
  m.rows.forEach((r, y) => [...r].forEach((c, x) => { if ((c === 'D' || c === 'm') && !warpSet.has(`${x},${y}`)) err(`${id}: tile '${c}' em (${x},${y}) sem warp`); }));
  // placas
  const signSet = new Set();
  for (const s of m.signs || []) {
    claim(s.x, s.y, 'placa');
    signSet.add(`${s.x},${s.y}`);
    if (inMap(m, s.x, s.y) && m.rows[s.y][s.x] !== 'S') err(`${id}: placa (${s.x},${s.y}) não está num tile 'S' (${m.rows[s.y][s.x]})`);
    checkText(`${id}.placa(${s.x},${s.y})`, s.text);
  }
  m.rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S' && !signSet.has(`${x},${y}`)) err(`${id}: tile 'S' em (${x},${y}) sem placa`); }));
  // npcs
  const npcIds = new Set();
  for (const n of m.npcs || []) {
    claim(n.x, n.y, `npc ${n.id}`);
    if (npcIds.has(n.id)) err(`${id}: npc id duplicado ${n.id}`);
    npcIds.add(n.id);
    if (inMap(m, n.x, n.y) && !walkableTile(m, n.x, n.y)) err(`${id}: npc ${n.id} em tile sólido '${m.rows[n.y][n.x]}'`);
    if (inMap(m, n.x, n.y) && TILES[m.rows[n.y][n.x]]?.encounter) err(`${id}: npc ${n.id} em tile de encontro`);
    if (!SPRITES.has(n.sprite)) err(`${id}: npc ${n.id} sprite ${n.sprite} desconhecido`);
    if (!DIRS[n.facing]) err(`${id}: npc ${n.id} facing inválido`);
    checkText(`${id}.${n.id}.dialog`, n.dialog);
    if (n.flagDialog) { if (!n.flagDialog.flag) err(`${id}: ${n.id} flagDialog sem flag`); checkText(`${id}.${n.id}.flagDialog`, n.flagDialog.dialog); }
    if (n.role && !['healer', 'shop', 'item'].includes(n.role)) err(`${id}: npc ${n.id} role inválido`);
    if (n.role === 'item') {
      if (!ITEMS[n.item]) err(`${id}: npc ${n.id} item ${n.item} inexistente`);
      if (n.count != null && !(n.count >= 1)) err(`${id}: npc ${n.id} count inválido`);
      usedItems.add(n.item);
      if (!n.flagDialog || n.flagDialog.flag !== n.id) err(`${id}: npc ${n.id} (item) deveria ter flagDialog.flag === id`);
    }
    if (n.trainer) {
      const t = n.trainer;
      if (!t.id || !t.name || !t.flag || !(t.reward >= 0) || !(t.sight >= 1)) err(`${id}: treinador ${n.id} com campos faltando`);
      if (!t.party?.length || t.party.length > 6) err(`${id}: treinador ${n.id} party inválida`);
      for (const p of t.party || []) { if (!SPECIES[p.species]) err(`${id}: treinador ${n.id} espécie ${p.species} inexistente`); else checkSet(p.species, p.level, `treinador ${n.id} ${p.species}@${p.level}`); }
      if (!n.flagDialog || n.flagDialog.flag !== t.flag) warn(`${id}: treinador ${n.id} sem flagDialog com a flag ${t.flag}`);
      if (usedFlags.has(t.flag)) err(`flag de treinador duplicada ${t.flag}`);
      usedFlags.add(t.flag);
      // linha de visão: ao menos 2 tiles andáveis à frente
      const [dx, dy] = DIRS[n.facing]; let open = 0;
      for (let i = 1; i <= t.sight; i++) { const x = n.x + dx * i, y = n.y + dy * i; if (!inMap(m, x, y) || !walkableTile(m, x, y)) break; open++; }
      if (open < 2) err(`${id}: treinador ${n.id} tem só ${open} tiles de linha de visão livres`);
    }
  }
  mapInfo[id] = { W, H, occ, warpSet, signSet };
}
const allNpcIds = Object.values(MAPS).flatMap((m) => (m.npcs || []).map((n) => n.id));
if (new Set(allNpcIds).size !== allNpcIds.length) err('ids de NPC duplicados entre mapas (as flags são globais)');

// ----------------------------------------------------------------- dialogs.json (ADR-0011)
{
  const D = DIALOGS;
  // falas do mundo: a caixa quebra/pagina sozinha; só não podem ser vazias
  for (const [k, v] of Object.entries(D.mundo || {})) for (const l of Array.isArray(v) ? v : [v]) if (typeof l !== 'string' || !l.trim()) err(`dialogs.mundo.${k}: fala vazia`);
  for (const k of ['treinador_depois', 'item_ja_dado', 'item_recebido', 'cura_pronto', 'derrota', 'derrota_curado', 'sem_fala']) if (!D.mundo?.[k]) err(`dialogs.mundo.${k}: fala usada pelo jogo e faltando`);
  for (const k of ['intro', 'nome_escolhido', 'escolher_inicial', 'inicial_escolhido']) if (!D.historia?.[k]) err(`dialogs.historia.${k}: fala usada pelo jogo e faltando`);
  // fala "órfã": aponta para mapa/NPC/placa que não existe (erro de digitação some em silêncio no jogo)
  for (const [mid, d] of Object.entries(D.mapas || {})) {
    const m = MAPS[mid];
    if (!m) { err(`dialogs.mapas.${mid}: mapa inexistente`); continue; }
    const ids = new Set((m.npcs || []).map((n) => n.id));
    for (const nid of Object.keys(d.npcs || {})) {
      if (!ids.has(nid)) err(`dialogs.mapas.${mid}.npcs.${nid}: NPC inexistente`);
      else if (d.npcs[nid].depois && !m.npcs.find((n) => n.id === nid).flagDialog) warn(`dialogs.mapas.${mid}.npcs.${nid}.depois: NPC sem flagDialog (a fala "depois" nunca aparece)`);
    }
    const signs = new Set((m.signs || []).map((p) => `${p.x},${p.y}`));
    for (const pos of Object.keys(d.placas || {})) if (!signs.has(pos)) err(`dialogs.mapas.${mid}.placas.${pos}: placa inexistente`);
  }
}

// ----------------------------------------------------------------- alcançabilidade global (BFS entre mapas)
const startMap = ids.find((i) => MAPS[i].start);
const seen = new Set();
const key = (m, x, y) => `${m}:${x},${y}`;
if (!startMap) err('nenhum mapa com start');
else {
  // pontos de partida: o start do jogo + mapas com start próprio e SEM nenhum warp chegando
  // (mapas de entrada isolada, ex.: rota_teste, aberta só pela URL ?teste — ADR-0010)
  const inbound = new Set(ids.flatMap((i) => (MAPS[i].warps || []).map((w) => w.to)));
  const entries = [startMap, ...ids.filter((i) => i !== startMap && MAPS[i].start && !inbound.has(i))];
  const q = entries.map((i) => [i, MAPS[i].start.x, MAPS[i].start.y]);
  for (const [i, x, y] of q) seen.add(key(i, x, y));
  while (q.length) {
    const [mid, x, y] = q.shift();
    const m = MAPS[mid], info = mapInfo[mid];
    if (info.warpSet.has(`${x},${y}`)) continue; // pisar num warp teleporta (não expande)
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(m, nx, ny) || !walkableTile(m, nx, ny)) continue;
      if (info.occ.has(`${nx},${ny}`) && !info.warpSet.has(`${nx},${ny}`)) continue; // NPC/placa bloqueia
      const k = key(mid, nx, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      const w = (m.warps || []).find((v) => v.x === nx && v.y === ny);
      if (w) { const kk = key(w.to, w.tx, w.ty); if (!seen.has(kk) && MAPS[w.to]) { seen.add(kk); q.push([w.to, w.tx, w.ty]); } }
      else q.push([mid, nx, ny]);
    }
  }
  for (const id of ids) {
    const m = MAPS[id];
    if (![...seen].some((k) => k.startsWith(id + ':'))) err(`mapa ${id} inalcançável a partir do start`);
    for (const w of m.warps || []) if (!seen.has(key(id, w.x, w.y))) err(`${id}: warp (${w.x},${w.y}) inalcançável`);
    const adjReach = (x, y) => Object.values(DIRS).some(([dx, dy]) => seen.has(key(id, x + dx, y + dy)));
    for (const n of m.npcs || []) if (!adjReach(n.x, n.y)) err(`${id}: npc ${n.id} (${n.x},${n.y}) inalcançável`);
    for (const s of m.signs || []) if (!adjReach(s.x, s.y)) err(`${id}: placa (${s.x},${s.y}) inalcançável`);
    // grama alcançável (há encontros de verdade)
    if (m.encounters) { let c = 0; m.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (TILES[ch]?.encounter && seen.has(key(id, x, y))) c++; })); if (c < 10) err(`${id}: só ${c} tiles de encontro alcançáveis`); }
  }
}

// ----------------------------------------------------------------- resumo
console.log('=== Resumo ===');
for (const id of ids) {
  const m = MAPS[id], i = mapInfo[id];
  const reach = [...seen].filter((k) => k.startsWith(id + ':')).length;
  console.log(`mapa ${id.padEnd(13)} ${String(i.W).padStart(2)}x${String(i.H).padEnd(2)} warps ${(m.warps || []).length} npcs ${(m.npcs || []).length} (treinadores ${(m.npcs || []).filter((n) => n.trainer).length}) placas ${(m.signs || []).length} andáveis alcançáveis ${reach} enc:${m.encounters || '-'}`);
}
console.log(`espécies: ${Object.keys(SPECIES).length} | golpes checados: ${nMoves} | itens: ${Object.keys(ITEMS).length} (usados em NPCs: ${[...usedItems].join(', ') || '-'})`);
for (const k of Object.keys(ENCOUNTERS)) { const [a, b] = range(k); console.log(`encontros ${k}: ${ENCOUNTERS[k].entries.length} espécies, níveis ${a}-${b}, rate ${ENCOUNTERS[k].rate}`); }
if (warns.length) { console.log(`\n${warns.length} aviso(s):`); warns.forEach((w) => console.log('  ! ' + w)); }
if (errors.length) { console.log(`\n${errors.length} ERRO(S):`); errors.forEach((e) => console.log('  X ' + e)); process.exit(1); }
console.log('\nOK: sem erros.');
