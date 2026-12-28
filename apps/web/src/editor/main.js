// Editor visual do Aventura GBA (ADR-0012): mapas, NPCs, placas, portas, encontros, falas e personagens.
// Abra com `npm start` (ou `npm run dev`) em http://localhost:3001/editor.html. Grava os MESMOS arquivos JSON
// de packages/data-json/vanilla/ pela API local (server/editor-api.js). Guia: docs/EDITOR.md.
import './editor.css';
import { SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { wrapText, pagesToText, pageWarnings } from './text.js';
import { PREVIEW_KEY } from './keys.js';
import { CharacterTab } from './chars.js';
import { AdminTab } from './admin.js';
import { textureFor } from '@aventura/overworld-2d/autotile.js';

const T = 16;
const DIRS = ['down', 'up', 'left', 'right'];
const DIR_PT = { down: 'baixo', up: 'cima', left: 'esquerda', right: 'direita' };
const DXY = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const TILE_PT = {
  '.': 'Chão', '#': 'Árvore', g: 'Grama alta', '~': 'Água', '=': 'Caminho', H: 'Casa', D: 'Porta', F: 'Cerca', f: 'Flores',
  R: 'Telhado', B: 'Parede', S: 'Placa', C: 'Barranco', r: 'Pedra', i: 'Piso interno', w: 'Parede interna', c: 'Balcão',
  m: 'Tapete saída', T: 'Mesa', b: 'Cama', k: 'Estante', p: 'Planta', h: 'Máq. de cura', x: 'Chão caverna', X: 'Parede caverna', q: 'Poeira',
  u: 'Terra arada', v: 'Plantação', Y: 'Arbusto', P: 'Ponte', o: 'Pedra caverna',
};
const MUSIC_PT = { title: 'título', town: 'cidade', route: 'rota', indoor: 'interior', battle: 'batalha', victory: 'vitória', cave: 'caverna' };
const ROLES = [['talk', 'Conversa'], ['healer', 'Cura os Pokémon'], ['item', 'Dá um item'], ['shop', 'Loja'], ['trainer', 'Treinador (batalha)']];

// ------------------------------------------------------------------ utilidades
const $ = (sel, root = document) => root.querySelector(sel);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const api = async (method, url, body) => {
  const r = await fetch(url, { method, headers: { 'x-editor': '1', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
};
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`não carregou ${src}`)); i.src = src; });
const field = (label, el, hint) => h('div', {}, h('label', {}, label), el, hint ? h('div', { class: 'hint' }, hint) : null);
const select = (options, value, onchange) => h('select', { onchange: (e) => onchange(e.target.value) },
  options.map(([v, t]) => h('option', { value: v, selected: String(v) === String(value) }, t)));
const num = (value, onchange, min = 0, max = 999) => h('input', { type: 'number', value, min, max, onchange: (e) => onchange(Math.max(min, Math.min(max, Math.floor(Number(e.target.value) || 0)))) });
const text = (value, onchange, attrs = {}) => h('input', { type: 'text', value: value ?? '', onchange: (e) => onchange(e.target.value.trim()), ...attrs });

// ------------------------------------------------------------------ estado
const S = {
  data: null, dialogs: null, encounters: null,
  mapId: null, map: null, enc: null, dirty: false,
  undo: [], redo: [],
  tool: 'pen', tile: '.', sel: null, zoom: 3, grid: true, hover: null,
  tiles: { img: null, atlas: null }, chars: {}, // key -> { img, frames }
};
const falas = () => { S.dialogs.mapas ||= {}; return (S.dialogs.mapas[S.mapId] ||= {}); };

// ------------------------------------------------------------------ layout
const root = $('#editor');
const views = {};
const status = h('div', { class: 'status' });
function shell() {
  const tabs = h('nav', { class: 'tabs' });
  const header = h('header', {}, h('h1', {}, 'Editor · Aventura GBA'), tabs, h('div', { class: 'grow' }),
    h('a', { href: 'index.html', target: '_blank', style: 'color:var(--soft)' }, 'abrir o jogo ↗'));
  const main = h('main');
  for (const [id, label] of [['mapas', 'Mapas e NPCs'], ['falas', 'Falas'], ['chars', 'Personagens'], ['admin', 'Admin']]) {
    views[id] = h('section', { class: 'view', id: `v-${id}` });
    main.append(views[id]);
    tabs.append(h('button', { 'data-tab': id, onclick: () => showTab(id) }, label));
  }
  root.append(header, main, status);
}
function showTab(id) {
  for (const [k, v] of Object.entries(views)) v.classList.toggle('on', k === id);
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
  if (id === 'falas') renderFalas();
  if (id === 'chars') charTab.render(views.chars);
  if (id === 'admin') adminTab.render(views.admin);
  if (id === 'mapas') draw();
}
const say = (msg, cls = '') => { status.replaceChildren(h('span', { class: cls }, msg)); };

// ------------------------------------------------------------------ dados
async function loadData() {
  const d = await api('GET', 'api/editor/data');
  S.data = d; S.dialogs = clone(d.dialogs); S.encounters = clone(d.encounters);
  await Promise.all(d.characters.map((c) => charArt(c)));
}
async function charArt(c, force) {
  if (S.chars[c.key] && !force) return S.chars[c.key];
  try {
    const bust = force ? `?t=${Date.now()}` : '';
    const [img, frames] = await Promise.all([loadImg(`assets/${c.png}${bust}`), fetch(`assets/${c.png.replace(/\.png$/, '.json')}${bust}`).then((r) => r.json())]);
    S.chars[c.key] = { img, frames: frames.frames };
  } catch { /* personagem recém-criado antes do build: chars.js registra direto */ }
  return S.chars[c.key];
}
const tileDef = (ch) => S.data.tiles[ch];
const isSolid = (ch) => !!tileDef(ch)?.solid;

function drawTile(ctx, ch, x, y, size = T, tex = null) {
  const def = tileDef(ch);
  const f = def && (S.tiles.atlas.frames[tex]?.frame || S.tiles.atlas.frames[def.texture]?.frame);
  const o = !f && def && S.tiles.objImg && (S.tiles.objAtlas.frames[tex]?.frame || S.tiles.objAtlas.frames[def.texture]?.frame);
  if (f) ctx.drawImage(S.tiles.img, f.x, f.y, f.w, f.h, x, y, size, size);
  else if (o) { // objeto alto (árvore): chão embaixo e o objeto inteiro reduzido ao quadrado
    const g = def.under && S.tiles.atlas.frames[def.under]?.frame;
    if (g) ctx.drawImage(S.tiles.img, g.x, g.y, g.w, g.h, x, y, size, size);
    ctx.drawImage(S.tiles.objImg, o.x, o.y, o.w, o.h, x, y, size, size);
  } else { ctx.fillStyle = '#f0f'; ctx.fillRect(x, y, size, size); }
}
/** fit=true: cabe inteiro no quadrado (miniaturas); senão, pés na base do tile e o resto sobe (16x32) */
function drawChar(ctx, key, facing, x, y, size = T, fit = false) {
  const c = S.chars[key];
  const f = c?.frames[`${facing}_0`]?.frame;
  if (f && fit && f.h > f.w) { const w = (size * f.w) / f.h; ctx.drawImage(c.img, f.x, f.y, f.w, f.h, x + (size - w) / 2, y, w, size); } else
  if (f) { const h = (size * f.h) / f.w; ctx.drawImage(c.img, f.x, f.y, f.w, f.h, x, y + size - h, size, h); }
  else { ctx.fillStyle = '#e44'; ctx.fillRect(x + 3, y + 3, size - 6, size - 6); }
}

// ------------------------------------------------------------------ aba MAPAS
let canvas; let ctx; let side; let panel; let palette; let toolbar;
function buildMapView() {
  const v = views.mapas;
  side = h('div', { class: 'side' });
  canvas = h('canvas');
  ctx = canvas.getContext('2d');
  toolbar = h('div', { class: 'toolbar' });
  palette = h('div', { class: 'palette' });
  const center = h('div', { class: 'center' }, toolbar, h('div', { class: 'canvasbox' }, canvas), palette);
  panel = h('div', { class: 'side right' });
  v.append(side, center, panel);
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(S.zoom + (e.deltaY < 0 ? 1 : -1)); } }, { passive: false });
}

function renderSide() {
  const list = h('div', { class: 'list' }, S.data.index.map((id) => h('button', { class: id === S.mapId ? 'on' : '', onclick: () => openMap(id) },
    S.data.maps[id]?.name || id, h('div', { class: 'hint' }, id))));
  side.replaceChildren(h('h3', {}, 'Mapas'), h('button', { class: 'primary', onclick: newMapDialog, style: 'width:100%' }, '+ Novo mapa'), list);
}

const TOOLS = [
  ['pen', '✏️ Pincel', 'B', 'Pinta o tile escolhido embaixo. Botão direito: pega o tile do mapa.'],
  ['rect', '▭ Retângulo', 'R', 'Arraste para preencher um retângulo.'],
  ['fill', '🪣 Balde', 'G', 'Preenche a área igual vizinha.'],
  ['select', '👆 Selecionar', 'V', 'Clique num NPC/placa/porta para editar; arraste para mover.'],
  ['npc', '🧍 NPC', 'N', 'Clique para colocar um personagem.'],
  ['sign', '🪧 Placa', 'P', 'Clique para colocar uma placa.'],
  ['warp', '🚪 Porta/saída', 'W', 'Clique para criar uma passagem para outro mapa.'],
  ['start', '🏁 Início', 'I', 'Onde o jogador aparece ao testar / entrar sem porta.'],
];
function renderToolbar() {
  toolbar.replaceChildren(
    ...TOOLS.map(([id, label, key, tip]) => h('button', { class: S.tool === id ? 'on' : '', title: `${tip} (${key})`, onclick: () => setTool(id) }, label)),
    h('span', { class: 'sep' }),
    h('button', { title: 'Desfazer (Ctrl+Z)', disabled: !S.undo.length, onclick: undo }, '↶'),
    h('button', { title: 'Refazer (Ctrl+Y)', disabled: !S.redo.length, onclick: redo }, '↷'),
    h('span', { class: 'sep' }),
    h('button', { title: 'Zoom (Ctrl+roda)', onclick: () => setZoom(S.zoom - 1) }, '−'),
    h('button', { onclick: () => setZoom(S.zoom + 1) }, '+'),
    h('button', { class: S.grid ? 'on' : '', onclick: () => { S.grid = !S.grid; renderToolbar(); draw(); } }, 'grade'),
    h('span', { class: 'grow' }),
    h('button', { onclick: testMap, title: 'Abre o jogo neste mapa (sem salvar)' }, '▶ Testar'),
    h('button', { class: 'primary', onclick: saveMap, title: 'Grava os arquivos (Ctrl+S)' }, S.dirty ? '💾 Salvar *' : '💾 Salvar'),
  );
}
function renderPalette() {
  palette.replaceChildren(...Object.keys(S.data.tiles).map((ch) => {
    const c = h('canvas', { width: T, height: T });
    drawTile(c.getContext('2d'), ch, 0, 0);
    const d = tileDef(ch);
    return h('button', { class: S.tile === ch ? 'on' : '', title: `'${ch}' ${d.texture}${d.solid ? ' · sólido' : ''}${d.encounter ? ' · encontros' : ''}`, onclick: () => { S.tile = ch; if (!['pen', 'rect', 'fill'].includes(S.tool)) S.tool = 'pen'; renderToolbar(); renderPalette(); } },
      c, TILE_PT[ch] || d.texture.replace('tile_', ''), d.solid ? ' ■' : d.encounter ? ' ✦' : '');
  }));
}
const setTool = (t) => { S.tool = t; renderToolbar(); };
const setZoom = (z) => { S.zoom = Math.max(1, Math.min(6, z)); draw(); };

function openMap(id, force) {
  if (!force && S.dirty && !confirm('Há mudanças não salvas neste mapa. Descartar?')) return;
  S.mapId = id; S.map = clone(S.data.maps[id]); delete S.map.$schema;
  S.enc = S.map.encounters && S.encounters[S.map.encounters] ? clone(S.encounters[S.map.encounters]) : null;
  S.dialogs.mapas ||= {};
  if (!force) S.dialogs.mapas[id] = clone(S.data.dialogs.mapas?.[id] || {}); // descarta falas não salvas deste mapa
  S.undo = []; S.redo = []; S.sel = null; S.dirty = false;
  renderSide(); renderToolbar(); renderPalette(); renderPanel(); draw();
  say(`${S.map.name} (${id}) · ${S.map.rows[0].length}x${S.map.rows.length}`);
}

// ---------- desfazer
const snap = () => JSON.stringify({ map: S.map, falas: S.dialogs.mapas[S.mapId] || {}, enc: S.enc });
function restore(s) { const o = JSON.parse(s); S.map = o.map; S.dialogs.mapas[S.mapId] = o.falas; S.enc = o.enc; }
function pushUndo() { S.undo.push(snap()); if (S.undo.length > 200) S.undo.shift(); S.redo = []; markDirty(); }
function undo() { if (!S.undo.length) return; S.redo.push(snap()); restore(S.undo.pop()); S.sel = null; markDirty(); renderPanel(); draw(); }
function redo() { if (!S.redo.length) return; S.undo.push(snap()); restore(S.redo.pop()); S.sel = null; markDirty(); renderPanel(); draw(); }
function markDirty() { S.dirty = true; renderToolbar(); }
/** muda algo vindo de um formulário: guarda o desfazer antes */
const edit = (fn, rerender = true) => { pushUndo(); fn(); if (rerender) renderPanel(); draw(); };

// ---------- grade
const W = () => S.map.rows[0].length;
const H = () => S.map.rows.length;
const inside = (x, y) => x >= 0 && y >= 0 && x < W() && y < H();
const tileAt = (x, y) => S.map.rows[y][x];
function setTile(x, y, ch) {
  if (!inside(x, y) || tileAt(x, y) === ch) return false;
  const r = S.map.rows[y];
  S.map.rows[y] = r.slice(0, x) + ch + r.slice(x + 1);
  return true;
}
/** tile de chão mais comum (usado ao apagar/mover uma placa) */
function groundTile() {
  const count = {};
  for (const r of S.map.rows) for (const c of r) if (!isSolid(c) && !tileDef(c)?.encounter && c !== 'D' && c !== 'm') count[c] = (count[c] || 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || '.';
}
function flood(x, y, ch) {
  const from = tileAt(x, y);
  if (from === ch) return;
  const st = [[x, y]];
  while (st.length) {
    const [cx, cy] = st.pop();
    if (!inside(cx, cy) || tileAt(cx, cy) !== from) continue;
    setTile(cx, cy, ch);
    st.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
}

// ---------- objetos
function objAt(x, y) {
  const m = S.map;
  const n = (m.npcs || []).findIndex((o) => o.x === x && o.y === y);
  if (n >= 0) return { kind: 'npc', i: n };
  const s = (m.signs || []).findIndex((o) => o.x === x && o.y === y);
  if (s >= 0) return { kind: 'sign', i: s };
  const w = (m.warps || []).findIndex((o) => o.x === x && o.y === y);
  if (w >= 0) return { kind: 'warp', i: w };
  return null;
}
const objOf = (sel) => sel && ({ npc: S.map.npcs, sign: S.map.signs, warp: S.map.warps }[sel.kind] || [])[sel.i];
function uniqueId(base) {
  const all = new Set(Object.values(S.data.maps).flatMap((m) => (m.npcs || []).map((n) => n.id)));
  (S.map.npcs || []).forEach((n) => all.add(n.id));
  let i = 1; while (all.has(`${base}${i}`)) i++;
  return `${base}${i}`;
}
function addNpc(x, y) {
  const id = uniqueId(`${S.mapId}_npc`);
  (S.map.npcs ||= []).push({ id, x, y, sprite: S.data.characters[0]?.key || 'npc_boy', facing: 'down' });
  (falas().npcs ||= {})[id] = { fala: ['Olá!'] };
  return { kind: 'npc', i: S.map.npcs.length - 1 };
}
function addSign(x, y) {
  setTile(x, y, 'S');
  (S.map.signs ||= []).push({ x, y });
  (falas().placas ||= {})[`${x},${y}`] = ['Placa nova.'];
  return { kind: 'sign', i: S.map.signs.length - 1 };
}
function addWarp(x, y) {
  const to = S.data.index.find((id) => id !== S.mapId) || S.mapId;
  const dest = S.data.maps[to];
  (S.map.warps ||= []).push({ x, y, to, tx: dest?.start?.x ?? 1, ty: dest?.start?.y ?? 1, facing: 'down' });
  return { kind: 'warp', i: S.map.warps.length - 1 };
}
function moveObj(sel, x, y) {
  const o = objOf(sel);
  if (!o || !inside(x, y) || (o.x === x && o.y === y) || objAt(x, y)) return false;
  if (sel.kind === 'sign') {
    const p = falas().placas || {};
    const txt = p[`${o.x},${o.y}`]; delete p[`${o.x},${o.y}`]; if (txt) p[`${x},${y}`] = txt;
    setTile(o.x, o.y, groundTile()); setTile(x, y, 'S');
  }
  o.x = x; o.y = y;
  return true;
}
function deleteSel() {
  const sel = S.sel; const o = objOf(sel);
  if (!o) return;
  edit(() => {
    if (sel.kind === 'npc') { delete falas().npcs?.[o.id]; S.map.npcs.splice(sel.i, 1); }
    if (sel.kind === 'sign') { delete falas().placas?.[`${o.x},${o.y}`]; setTile(o.x, o.y, groundTile()); S.map.signs.splice(sel.i, 1); }
    if (sel.kind === 'warp') S.map.warps.splice(sel.i, 1);
    S.sel = null;
  });
}

// ---------- mouse
let drag = null;
const cellOf = (e) => { const r = canvas.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left) / (T * S.zoom)), y: Math.floor((e.clientY - r.top) / (T * S.zoom)) }; };
function onDown(e) {
  const { x, y } = cellOf(e);
  if (!inside(x, y)) return;
  if (e.button === 2) { S.tile = tileAt(x, y); renderPalette(); say(`tile '${S.tile}' (${TILE_PT[S.tile] || ''}) escolhido`); return; }
  const t = S.tool;
  if (t === 'pen') { pushUndo(); setTile(x, y, S.tile); drag = { t }; }
  else if (t === 'rect') { pushUndo(); drag = { t, x0: x, y0: y, x1: x, y1: y }; }
  else if (t === 'fill') { pushUndo(); flood(x, y, S.tile); }
  else if (t === 'start') { pushUndo(); S.map.start = { x, y }; S.sel = null; renderPanel(); }
  else {
    const hit = objAt(x, y);
    if (hit) { S.sel = hit; drag = { t: 'move', undone: false }; }
    else if (t === 'npc') { pushUndo(); S.sel = addNpc(x, y); }
    else if (t === 'sign') { pushUndo(); S.sel = addSign(x, y); }
    else if (t === 'warp') { pushUndo(); S.sel = addWarp(x, y); }
    else S.sel = null;
    renderPanel();
  }
  draw();
}
function onMove(e) {
  const c = cellOf(e);
  S.hover = inside(c.x, c.y) ? c : null;
  if (S.hover) {
    const o = objAt(c.x, c.y); const ob = o && objOf(o);
    status.replaceChildren(h('span', {}, `(${c.x}, ${c.y})  tile '${tileAt(c.x, c.y)}' ${TILE_PT[tileAt(c.x, c.y)] || ''}${isSolid(tileAt(c.x, c.y)) ? ' · sólido' : ''}`),
      ob ? h('span', {}, o.kind === 'npc' ? `NPC ${ob.id}` : o.kind === 'warp' ? `porta → ${ob.to} (${ob.tx},${ob.ty})` : 'placa') : '');
  }
  if (!drag || !S.hover) { draw(); return; }
  if (drag.t === 'pen') setTile(c.x, c.y, S.tile);
  else if (drag.t === 'rect') Object.assign(drag, { x1: c.x, y1: c.y });
  else if (drag.t === 'move') {
    const o = objOf(S.sel);
    if (o && (o.x !== c.x || o.y !== c.y) && !objAt(c.x, c.y)) {
      if (!drag.undone) { pushUndo(); drag.undone = true; }
      moveObj(S.sel, c.x, c.y); renderPanel();
    }
  }
  draw();
}
function onUp() {
  if (drag?.t === 'rect') {
    const [xa, xb] = [Math.min(drag.x0, drag.x1), Math.max(drag.x0, drag.x1)];
    const [ya, yb] = [Math.min(drag.y0, drag.y1), Math.max(drag.y0, drag.y1)];
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) setTile(x, y, S.tile);
  }
  if (drag) { drag = null; renderPanel(); draw(); }
}

// ---------- desenho
function draw() {
  if (!S.map || !canvas) return;
  const w = W(); const hh = H();
  if (canvas.width !== w * T || canvas.height !== hh * T) { canvas.width = w * T; canvas.height = hh * T; }
  canvas.style.width = `${w * T * S.zoom}px`; canvas.style.height = `${hh * T * S.zoom}px`;
  ctx.imageSmoothingEnabled = false;
  const grid = S.map.rows;
  const has = (k) => !!S.tiles.atlas.frames[k];
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) drawTile(ctx, tileAt(x, y), x * T, y * T, T, textureFor(grid, x, y, S.data.tiles, has));
  if (drag?.t === 'rect') {
    ctx.fillStyle = 'rgba(240,192,64,.35)';
    ctx.fillRect(Math.min(drag.x0, drag.x1) * T, Math.min(drag.y0, drag.y1) * T, (Math.abs(drag.x1 - drag.x0) + 1) * T, (Math.abs(drag.y1 - drag.y0) + 1) * T);
  }
  // visão dos treinadores
  for (const n of S.map.npcs || []) {
    if (!n.trainer) continue;
    const [dx, dy] = DXY[n.facing || 'down'];
    ctx.fillStyle = 'rgba(255,60,60,.22)';
    for (let i = 1; i <= (n.trainer.sight ?? 4); i++) { const x = n.x + dx * i; const y = n.y + dy * i; if (!inside(x, y) || isSolid(tileAt(x, y))) break; ctx.fillRect(x * T, y * T, T, T); }
  }
  for (const wp of S.map.warps || []) {
    ctx.strokeStyle = '#b070ff'; ctx.lineWidth = 2; ctx.strokeRect(wp.x * T + 1, wp.y * T + 1, T - 2, T - 2);
    ctx.fillStyle = '#b070ff'; ctx.font = '9px monospace'; ctx.fillText('→', wp.x * T + 4, wp.y * T + 11);
  }
  for (const n of S.map.npcs || []) drawChar(ctx, n.sprite || 'npc_boy', n.facing || 'down', n.x * T, n.y * T);
  if (S.map.start) {
    ctx.strokeStyle = '#5ad07a'; ctx.lineWidth = 2; ctx.strokeRect(S.map.start.x * T + 2, S.map.start.y * T + 2, T - 4, T - 4);
    ctx.fillStyle = '#5ad07a'; ctx.font = 'bold 9px monospace'; ctx.fillText('P', S.map.start.x * T + 5, S.map.start.y * T + 11);
  }
  if (S.grid) {
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1 / S.zoom;
    ctx.beginPath();
    for (let x = 0; x <= w; x++) { ctx.moveTo(x * T, 0); ctx.lineTo(x * T, hh * T); }
    for (let y = 0; y <= hh; y++) { ctx.moveTo(0, y * T); ctx.lineTo(w * T, y * T); }
    ctx.stroke();
  }
  const o = objOf(S.sel);
  if (o) { ctx.strokeStyle = '#f0c040'; ctx.lineWidth = 2; ctx.strokeRect(o.x * T, o.y * T, T, T); }
  if (S.hover && !drag) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.strokeRect(S.hover.x * T + .5, S.hover.y * T + .5, T - 1, T - 1); }
}

// ---------- painel da direita
function dialogEditor(label, pages, onchange, { wrap = true, hint } = {}) {
  const preview = h('div');
  const show = (p) => {
    const warns = wrap ? pageWarnings(p) : [];
    preview.replaceChildren(...p.map((pg) => h('div', { class: 'gba' }, pg)), ...warns.map((w) => h('div', { class: 'warn' }, `⚠ ${w}`)));
  };
  const ta = h('textarea', { value: wrap ? pagesToText(pages) : (pages || []).join('\n\n'), placeholder: 'Escreva a fala. Linha em branco = página nova.' });
  ta.addEventListener('change', () => { const p = wrap ? wrapText(ta.value) : ta.value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean); onchange(p); show(p); });
  show(pages || []);
  return h('div', {}, h('label', {}, label), ta, h('div', { class: 'hint' }, hint || 'O editor quebra as linhas sozinho (28 letras, 2 linhas por página).'), preview);
}

function renderPanel() {
  if (!panel || !S.map) return;
  const o = objOf(S.sel);
  if (!o) return panel.replaceChildren(mapPanel());
  if (S.sel.kind === 'npc') return panel.replaceChildren(npcPanel(o));
  if (S.sel.kind === 'sign') return panel.replaceChildren(signPanel(o));
  if (S.sel.kind === 'warp') return panel.replaceChildren(warpPanel(o));
}

function charPicker(value, onchange) {
  const wrap = h('div', { class: 'row' });
  const prev = h('canvas', { width: T, height: T, style: 'width:48px;height:48px;image-rendering:pixelated;background:#0e0e1c;border-radius:6px' });
  const paint = (k) => { const c = prev.getContext('2d'); c.clearRect(0, 0, T, T); drawChar(c, k, 'down', 0, 0, T, true); };
  paint(value);
  wrap.append(prev, select(S.data.characters.map((c) => [c.key, `${c.key}${c.custom ? ' (criado)' : ''}`]), value, (k) => { paint(k); onchange(k); }));
  return wrap;
}

function npcPanel(n) {
  const f = (falas().npcs ||= {})[n.id] ||= {};
  const role = n.trainer ? 'trainer' : n.role || 'talk';
  const box = h('div', {}, h('h3', {}, '🧍 Personagem (NPC)'));
  box.append(field('Nome interno (id, único no jogo)', text(n.id, (v) => {
    const id = v.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!id || id === n.id) return renderPanel();
    if (Object.values(S.data.maps).some((m) => m.id !== S.mapId && (m.npcs || []).some((x) => x.id === id)) || S.map.npcs.some((x) => x !== n && x.id === id)) { alert(`Já existe um NPC "${id}".`); return renderPanel(); }
    edit(() => {
      const old = n.id; n.id = id;
      if (falas().npcs[old]) { falas().npcs[id] = falas().npcs[old]; delete falas().npcs[old]; }
      if (n.role === 'item' && n.flagDialog?.flag === old) n.flagDialog.flag = id;
      if (n.trainer) { n.trainer.id = id; }
    });
  })));
  box.append(field('Aparência', charPicker(n.sprite || 'npc_boy', (k) => edit(() => { n.sprite = k; }, false)), 'Crie novos na aba Personagens.'));
  box.append(field('Olhando para', select(DIRS.map((d) => [d, DIR_PT[d]]), n.facing || 'down', (v) => edit(() => { n.facing = v; }, false))));
  box.append(field('O que ele faz', select(ROLES, role, (v) => edit(() => setRole(n, v)))));
  if (role === 'item') {
    box.append(h('div', { class: 'row' },
      field('Item', select(Object.entries(S.data.items), n.item, (v) => edit(() => { n.item = v; }, false))),
      field('Quantidade', num(n.count ?? 1, (v) => edit(() => { n.count = Math.max(1, v); }, false), 1, 99))));
  }
  if (role === 'trainer') box.append(trainerFields(n));
  box.append(dialogEditor(role === 'trainer' ? 'Fala antes da batalha' : 'Fala', f.fala, (p) => edit(() => { f.fala = p.length ? p : ['...']; }, false)));
  const afterLabel = { trainer: 'Fala depois de vencido', item: 'Fala depois de entregar o item', talk: 'Fala depois de um evento (flag)', healer: 'Fala depois de um evento (flag)', shop: 'Fala depois de um evento (flag)' }[role];
  if (role === 'talk' || role === 'healer' || role === 'shop') {
    box.append(field('Flag do evento (opcional)', text(n.flagDialog?.flag, (v) => edit(() => { if (v) n.flagDialog = { flag: v }; else { delete n.flagDialog; delete f.depois; } })), 'Ex.: trainer_beto (depois de vencer o Beto), recebeu_pokedex...'));
  }
  if (n.flagDialog) box.append(dialogEditor(afterLabel, f.depois, (p) => edit(() => { if (p.length) f.depois = p; else delete f.depois; }, false)));
  box.append(h('h4', {}, 'Avançado'), h('div', { class: 'row' },
    field('Só aparece se a flag', text(n.showIf, (v) => edit(() => { if (v) n.showIf = v; else delete n.showIf; }, false), { size: 12 })),
    field('Some se a flag', text(n.hideIf, (v) => edit(() => { if (v) n.hideIf = v; else delete n.hideIf; }, false), { size: 12 }))));
  box.append(h('div', { class: 'row', style: 'margin-top:14px' },
    h('button', { onclick: () => { S.sel = null; renderPanel(); draw(); } }, 'Fechar'),
    h('button', { onclick: () => duplicateNpc(n) }, 'Duplicar'),
    h('button', { class: 'danger', onclick: deleteSel }, 'Excluir')));
  return box;
}
function setRole(n, role) {
  const f = falas().npcs[n.id] ||= {};
  delete n.role; delete n.item; delete n.count; delete n.trainer;
  if (n.flagDialog && (n.flagDialog.flag === n.id || n.flagDialog.flag?.startsWith('trainer_'))) { delete n.flagDialog; delete f.depois; }
  if (role === 'healer' || role === 'shop') n.role = role;
  if (role === 'item') { n.role = 'item'; n.item = Object.keys(S.data.items)[0]; n.flagDialog = { flag: n.id }; f.depois ||= ['Boa sorte na jornada!']; }
  if (role === 'trainer') {
    n.trainer = { id: n.id, name: 'Treinador', flag: `trainer_${n.id}`, reward: 200, sight: 4, party: [{ species: S.data.species[0], level: 5 }] };
    n.flagDialog = { flag: n.trainer.flag }; f.depois ||= ['Foi uma boa batalha!'];
    f.fala = f.fala?.length && f.fala[0] !== 'Olá!' ? f.fala : ['Ei, você! Vamos batalhar!'];
  }
}
function trainerFields(n) {
  const t = n.trainer;
  const party = h('div', { class: 'party' }, t.party.map((p, i) => h('div', { class: 'row' },
    select(S.data.species.map((s) => [s, s]), p.species, (v) => edit(() => { p.species = v; }, false)),
    h('span', { class: 'hint' }, 'Nv'), num(p.level, (v) => edit(() => { p.level = Math.max(1, v); }, false), 1, 100),
    h('button', { disabled: t.party.length <= 1, onclick: () => edit(() => t.party.splice(i, 1)) }, '✕'))));
  return h('div', {},
    h('div', { class: 'row' },
      field('Nome na batalha', text(t.name, (v) => edit(() => { t.name = v || 'Treinador'; }, false), { size: 12 })),
      field('Recompensa ($)', num(t.reward ?? 0, (v) => edit(() => { t.reward = v; }, false), 0, 99999))),
    field('Visão (tiles à frente)', num(t.sight ?? 4, (v) => edit(() => { t.sight = Math.max(1, Math.min(12, v)); }), 1, 12), 'A faixa vermelha no mapa mostra até onde ele vê.'),
    h('label', {}, 'Equipe (até 6)'), party,
    h('button', { disabled: t.party.length >= 6, onclick: () => edit(() => t.party.push({ species: S.data.species[0], level: t.party.at(-1)?.level || 5 })) }, '+ Pokémon'));
}
function duplicateNpc(n) {
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [n.x + dx, n.y + dy]).find(([x, y]) => inside(x, y) && !objAt(x, y) && !isSolid(tileAt(x, y)));
  if (!spot) return alert('Sem espaço livre ao lado.');
  edit(() => {
    const c = clone(n); c.id = uniqueId(`${S.mapId}_npc`); [c.x, c.y] = spot;
    if (c.trainer) { c.trainer.id = c.id; c.trainer.flag = `trainer_${c.id}`; c.flagDialog = { flag: c.trainer.flag }; }
    if (c.role === 'item') c.flagDialog = { flag: c.id };
    S.map.npcs.push(c);
    falas().npcs[c.id] = clone(falas().npcs[n.id] || { fala: ['Olá!'] });
    S.sel = { kind: 'npc', i: S.map.npcs.length - 1 };
  });
}
function signPanel(s) {
  const key = `${s.x},${s.y}`;
  return h('div', {}, h('h3', {}, '🪧 Placa'), h('div', { class: 'hint' }, `Posição (${s.x}, ${s.y}). Arraste no mapa para mover.`),
    dialogEditor('Texto da placa', (falas().placas || {})[key], (p) => edit(() => { (falas().placas ||= {})[key] = p.length ? p : ['...']; }, false)),
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', { onclick: () => { S.sel = null; renderPanel(); draw(); } }, 'Fechar'),
      h('button', { class: 'danger', onclick: deleteSel }, 'Excluir')));
}
function warpPanel(w) {
  const dest = S.data.maps[w.to];
  return h('div', {}, h('h3', {}, '🚪 Porta / saída'),
    h('div', { class: 'hint' }, `Ao pisar em (${w.x}, ${w.y}) o jogador vai para outro mapa.`),
    field('Vai para o mapa', select(S.data.index.map((id) => [id, `${S.data.maps[id]?.name || id} (${id})`]), w.to, (v) => edit(() => {
      w.to = v; const d = S.data.maps[v]; w.tx = d?.start?.x ?? 1; w.ty = d?.start?.y ?? 1;
    }))),
    h('div', { class: 'row' }, field('Chega em X', num(w.tx, (v) => edit(() => { w.tx = v; }, false))), field('Y', num(w.ty, (v) => edit(() => { w.ty = v; }, false))),
      field('Olhando para', select(DIRS.map((d) => [d, DIR_PT[d]]), w.facing || 'down', (v) => edit(() => { w.facing = v; }, false)))),
    h('div', { class: 'hint' }, dest ? `Destino ${dest.name}: ${dest.rows[0].length}x${dest.rows.length}. Dica: o ponto de chegada deve ser chão livre, ao lado da porta de volta (não em cima dela).` : 'Mapa de destino não existe.'),
    h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', { onclick: () => makeReturnWarp(w) }, '↩ Criar a volta no outro mapa'),
      h('button', { onclick: () => openMap(w.to) }, 'Abrir destino')),
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', { onclick: () => { S.sel = null; renderPanel(); draw(); } }, 'Fechar'),
      h('button', { class: 'danger', onclick: deleteSel }, 'Excluir')));
}
/** cria no mapa de destino uma porta que volta para cá (e salva aquele mapa) */
async function makeReturnWarp(w) {
  const dest = clone(S.data.maps[w.to]); delete dest.$schema;
  if (!dest) return;
  if ((dest.warps || []).some((x) => x.to === S.mapId)) { if (!confirm(`${w.to} já tem uma porta para cá. Criar outra mesmo assim?`)) return; }
  const tx = prompt(`No mapa ${w.to}, em que posição fica a porta de volta? (x,y)\nO jogador chega em (${w.tx},${w.ty}); a porta costuma ficar ao lado.`, `${w.tx},${w.ty + 1}`);
  if (!tx) return;
  const [x, y] = tx.split(',').map((v) => Number(v.trim()));
  if (!Number.isInteger(x) || !Number.isInteger(y)) return alert('Posição inválida.');
  const [dx, dy] = DXY[w.facing || 'down'];
  const back = { x, y, to: S.mapId, tx: w.x - dx, ty: w.y - dy, facing: { down: 'up', up: 'down', left: 'right', right: 'left' }[w.facing || 'down'] };
  if (!inside(back.tx, back.ty) || isSolid(tileAt(back.tx, back.ty))) { back.tx = w.x; back.ty = w.y + 1; }
  (dest.warps ||= []).push(back);
  try {
    const r = await api('POST', 'api/editor/map', { map: dest });
    S.data.maps[dest.id] = dest;
    report(r, `Porta de volta criada em ${w.to} (${x},${y}) → aqui (${back.tx},${back.ty}).`);
  } catch (e) { say(`Erro: ${e.message}`, 'bad'); }
}

function mapPanel() {
  const m = S.map;
  const box = h('div', {}, h('h3', {}, '🗺️ Mapa'));
  box.append(field('Nome', text(m.name, (v) => edit(() => { m.name = v || m.id; renderSide(); }, false))));
  box.append(h('div', { class: 'hint' }, `id: ${m.id} · ${W()} x ${H()} tiles`));
  box.append(field('Música', select(S.data.music.map((k) => [k, MUSIC_PT[k] || k]), m.music, (v) => edit(() => { m.music = v; }, false))));
  // tamanho
  let nw = W(); let nh = H(); let anchor = 'tl';
  box.append(h('h4', {}, 'Tamanho'), h('div', { class: 'row' },
    num(nw, (v) => { nw = v; }, 4, 120), 'x', num(nh, (v) => { nh = v; }, 4, 120),
    select([['tl', 'cresce p/ direita/baixo'], ['c', 'cresce p/ todos os lados'], ['br', 'cresce p/ esquerda/cima']], anchor, (v) => { anchor = v; }),
    h('button', { onclick: () => resize(nw, nh, anchor) }, 'Aplicar')));
  // encontros
  box.append(h('h4', {}, 'Encontros na grama'), encounterFields());
  box.append(field('Anotação (só para quem edita)', h('textarea', { value: m._comment || '', onchange: (e) => edit(() => { if (e.target.value.trim()) m._comment = e.target.value.trim(); else delete m._comment; }, false) })));
  box.append(h('h4', {}, 'Conferência'), checksBox());
  box.append(h('div', { class: 'hint', style: 'margin-top:10px' }, 'Atalhos: B pincel · R retângulo · G balde · V selecionar · N NPC · P placa · W porta · I início · Del apaga · Ctrl+Z/Y · Ctrl+S salva · botão direito pega o tile.'));
  return box;
}
function resize(nw, nh, anchor) {
  const ow = W(); const oh = H();
  if (nw === ow && nh === oh) return;
  const ox = anchor === 'tl' ? 0 : anchor === 'br' ? nw - ow : Math.floor((nw - ow) / 2);
  const oy = anchor === 'tl' ? 0 : anchor === 'br' ? nh - oh : Math.floor((nh - oh) / 2);
  const border = S.map.rows[0][0];
  const lost = [];
  edit(() => {
    const rows = [];
    for (let y = 0; y < nh; y++) {
      let r = '';
      for (let x = 0; x < nw; x++) { const sx = x - ox; const sy = y - oy; r += sx >= 0 && sy >= 0 && sx < ow && sy < oh ? S.map.rows[sy][sx] : border; }
      rows.push(r);
    }
    S.map.rows = rows;
    const shift = (o) => { o.x += ox; o.y += oy; return o.x >= 0 && o.y >= 0 && o.x < nw && o.y < nh; };
    const p = falas().placas || {}; const np = {};
    S.map.signs = (S.map.signs || []).filter((s) => { const k = `${s.x},${s.y}`; const ok = shift(s); if (ok && p[k]) np[`${s.x},${s.y}`] = p[k]; if (!ok) lost.push('placa'); return ok; });
    if (falas().placas) falas().placas = np;
    S.map.npcs = (S.map.npcs || []).filter((n) => { const ok = shift(n); if (!ok) { lost.push(`NPC ${n.id}`); delete falas().npcs?.[n.id]; } return ok; });
    S.map.warps = (S.map.warps || []).filter((w) => { const ok = shift(w); if (!ok) lost.push('porta'); return ok; });
    if (S.map.start && !shift(S.map.start)) S.map.start = { x: 1, y: 1 };
    S.sel = null;
  });
  if (ox || oy) say(`Mapa mudou de tamanho. Atenção: portas de OUTROS mapas que chegam aqui continuam com as posições antigas (deslocamento ${ox},${oy}).`, 'warn');
  if (lost.length) alert(`Saíram do mapa e foram apagados: ${lost.join(', ')}`);
}
function encounterFields() {
  const m = S.map;
  const box = h('div');
  const tables = Object.keys(S.encounters);
  const has = !!m.encounters;
  box.append(h('div', { class: 'row' },
    h('label', { style: 'margin:0' }, h('input', { type: 'checkbox', checked: has, onchange: (e) => edit(() => {
      if (e.target.checked) { m.encounters = S.encounters[m.id] ? m.id : m.id; S.enc = clone(S.encounters[m.encounters] || { rate: 0.15, entries: [{ species: S.data.species[0], min: 2, max: 4, weight: 100 }] }); }
      else { delete m.encounters; S.enc = null; }
    }) }), ' este mapa tem Pokémon selvagens')));
  if (!has) { box.append(h('div', { class: 'hint' }, 'Os encontros acontecem nos tiles de grama alta / poeira (✦).')); return box; }
  box.append(field('Tabela', select([...new Set([...tables, m.encounters])].map((k) => [k, k]), m.encounters, (v) => edit(() => { m.encounters = v; S.enc = clone(S.encounters[v]); })), 'Mapas podem dividir a mesma tabela.'));
  const e = S.enc ||= { rate: 0.15, entries: [] };
  box.append(field('Chance por passo na grama (%)', num(Math.round(e.rate * 100), (v) => edit(() => { e.rate = Math.max(1, Math.min(100, v)) / 100; }, false), 1, 100)));
  const total = e.entries.reduce((a, x) => a + x.weight, 0) || 1;
  box.append(h('label', {}, 'Pokémon (nível mín–máx, peso = chance relativa)'), ...e.entries.map((x, i) => h('div', { class: 'row', style: 'margin:3px 0' },
    select(S.data.species.map((s) => [s, s]), x.species, (v) => edit(() => { x.species = v; }, false)),
    num(x.min, (v) => edit(() => { x.min = Math.max(1, v); if (x.max < x.min) x.max = x.min; }), 1, 100), '–',
    num(x.max, (v) => edit(() => { x.max = Math.max(x.min, v); }), 1, 100),
    num(x.weight, (v) => edit(() => { x.weight = Math.max(1, v); }), 1, 999),
    h('span', { class: 'hint' }, `${Math.round((x.weight / total) * 100)}%`),
    h('button', { disabled: e.entries.length <= 1, onclick: () => edit(() => e.entries.splice(i, 1)) }, '✕'))));
  box.append(h('button', { onclick: () => edit(() => e.entries.push({ species: S.data.species[0], min: 2, max: 4, weight: 10 })) }, '+ Pokémon'));
  return box;
}

// ---------- conferência rápida (o servidor roda a completa ao salvar)
function quickChecks() {
  const m = S.map; const out = [];
  const errs = validate({ ...m }, SCHEMAS.map);
  if (errs.length) out.push(['bad', formatErrors(errs)]);
  const taken = new Map();
  const claim = (x, y, what) => { const k = `${x},${y}`; if (taken.has(k)) out.push(['bad', `${what} e ${taken.get(k)} no mesmo lugar (${k})`]); else taken.set(k, what); };
  if (!m.start && !testSpot()) out.push(['warn', 'sem ponto de início (🏁) e nenhuma porta chega aqui: coloque um início para poder testar']);
  if (m.start && (!inside(m.start.x, m.start.y) || isSolid(tileAt(m.start.x, m.start.y)))) out.push(['bad', 'o início está fora do mapa ou num tile sólido']);
  for (const n of m.npcs || []) {
    claim(n.x, n.y, `NPC ${n.id}`);
    if (isSolid(tileAt(n.x, n.y))) out.push(['bad', `NPC ${n.id} está num tile sólido`]);
    if (tileDef(tileAt(n.x, n.y))?.encounter) out.push(['bad', `NPC ${n.id} está na grama de encontros`]);
    const f = falas().npcs?.[n.id];
    if (!f?.fala?.length) out.push(['bad', `NPC ${n.id} sem fala`]);
    for (const w of pageWarnings(f?.fala)) out.push(['warn', `${n.id}: ${w}`]);
    if (n.flagDialog && !f?.depois?.length) out.push(['warn', `NPC ${n.id}: falta a fala "depois"`]);
  }
  for (const s of m.signs || []) {
    claim(s.x, s.y, 'placa');
    const t = falas().placas?.[`${s.x},${s.y}`];
    if (!t?.length) out.push(['bad', `placa (${s.x},${s.y}) sem texto`]);
    for (const w of pageWarnings(t)) out.push(['warn', `placa (${s.x},${s.y}): ${w}`]);
  }
  for (const w of m.warps || []) {
    claim(w.x, w.y, 'porta');
    const d = w.to === m.id ? m : S.data.maps[w.to];
    if (!d) out.push(['bad', `porta (${w.x},${w.y}) vai para mapa inexistente ${w.to}`]);
    else if (!d.rows[w.ty]?.[w.tx]) out.push(['bad', `porta (${w.x},${w.y}): chegada (${w.tx},${w.ty}) fora de ${w.to}`]);
    else if (isSolid(d.rows[w.ty][w.tx])) out.push(['bad', `porta (${w.x},${w.y}): chegada (${w.tx},${w.ty}) é sólida em ${w.to}`]);
  }
  m.rows.forEach((r, y) => [...r].forEach((c, x) => {
    if ((c === 'D' || c === 'm') && !(m.warps || []).some((w) => w.x === x && w.y === y)) out.push(['bad', `tile de porta/tapete em (${x},${y}) sem porta (🚪)`]);
    if (c === 'S' && !(m.signs || []).some((s) => s.x === x && s.y === y)) out.push(['bad', `tile de placa em (${x},${y}) sem texto (use 🪧)`]);
  }));
  return out;
}
function checksBox() {
  const list = quickChecks();
  if (!list.length) return h('div', { class: 'ok' }, '✔ nada de errado por aqui');
  return h('div', {}, list.slice(0, 30).map(([c, t]) => h('div', { class: c }, `${c === 'bad' ? '✖' : '⚠'} ${t}`)));
}

// ---------- salvar / testar / novo
function cleanMap() {
  const m = clone(S.map);
  for (const k of ['signs', 'npcs', 'warps']) if (Array.isArray(m[k]) && !m[k].length) delete m[k];
  return m;
}
async function saveMap() {
  if (!S.map) return;
  const bad = quickChecks().filter(([c]) => c === 'bad');
  if (bad.length && !confirm(`Há ${bad.length} problema(s) neste mapa:\n\n${bad.slice(0, 6).map(([, t]) => `• ${t}`).join('\n')}\n\nSalvar mesmo assim?`)) return;
  say('salvando...');
  try {
    const map = cleanMap();
    const r = await api('POST', 'api/editor/map', { map, falas: falas(), encontros: map.encounters ? S.enc : undefined });
    S.data.maps[map.id] = { $schema: '../../schemas/map.schema.json', ...map };
    if (!S.data.index.includes(map.id)) S.data.index.push(map.id);
    S.data.dialogs.mapas ||= {}; S.data.dialogs.mapas[map.id] = clone(falas());
    if (map.encounters && S.enc) { S.encounters[map.encounters] = clone(S.enc); S.data.encounters[map.encounters] = clone(S.enc); }
    S.dirty = false; renderToolbar(); renderSide();
    report(r, `${map.name} salvo.`);
  } catch (e) { say(`Erro ao salvar: ${e.message}`, 'bad'); alert(e.message); }
}
function report(r, msg) {
  const extra = r.rebuild ? ' O jogo (npm start) é atualizado em alguns segundos.' : '';
  if (r.ok) say(`✔ ${msg} Dados conferidos (check:data OK).${extra}`, 'ok');
  else { say(`⚠ ${msg} Mas a conferência achou problemas (veja o painel).`, 'warn'); panel.append(h('div', { class: 'msgs' }, r.report)); }
}
/** onde o Testar começa: o início (🏁) ou a chegada de uma porta de outro mapa que leva até aqui */
function testSpot() {
  const m = S.map;
  if (m.start) return m.start;
  for (const o of Object.values(S.data.maps)) for (const w of o.warps || []) if (w.to === m.id && o.id !== m.id && inside(w.tx, w.ty)) return { x: w.tx, y: w.ty };
  return null;
}
function testMap() {
  const map = cleanMap();
  for (const k of ['encounters', 'start', 'warps', 'signs', 'npcs', '_comment']) if (!(k in map)) map[k] = null; // null apaga no merge do mod
  const override = { maps: { [map.id]: map }, dialogs: { mapas: { [map.id]: falas() } } };
  if (map.encounters && S.enc) override.encounters = { [map.encounters]: S.enc };
  localStorage.setItem(PREVIEW_KEY, JSON.stringify({ override, at: Date.now() }));
  const at = testSpot() || { x: 1, y: 1 };
  window.open(`index.html?testar=${encodeURIComponent(map.id)}&x=${at.x}&y=${at.y}`, 'aventura-teste');
  say('Abrindo o jogo neste mapa (versão do editor, sem salvar). Save de teste separado: seus saves não mudam.');
}
function newMapDialog() {
  const d = h('dialog');
  let kind = 'out';
  const id = text('', () => {}, { placeholder: 'ex.: rota2', size: 14 });
  const name = text('', () => {}, { placeholder: 'ex.: Rota 2', size: 14 });
  const w = h('input', { type: 'number', value: 20, min: 6, max: 120 }); const hh = h('input', { type: 'number', value: 15, min: 6, max: 120 });
  d.append(h('h3', {}, 'Novo mapa'),
    field('Nome que aparece no jogo', name), field('Nome do arquivo (id)', id, 'letras minúsculas, números e _'),
    h('div', { class: 'row' }, field('Largura', w), field('Altura', hh)),
    field('Tipo', select([['out', 'Externo (árvores em volta, chão de grama)'], ['in', 'Interno (paredes, piso)'], ['cave', 'Caverna']], kind, (v) => { kind = v; })),
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', { onclick: () => d.close() }, 'Cancelar'),
      h('button', { class: 'primary', onclick: () => {
        const mid = id.value.trim().toLowerCase();
        if (!/^[a-z0-9_]+$/.test(mid)) return alert('id inválido');
        if (S.data.maps[mid]) return alert('Já existe um mapa com esse id.');
        const ww = Math.max(6, Math.min(120, Number(w.value) || 20)); const hgt = Math.max(6, Math.min(120, Number(hh.value) || 15));
        const [wall, floor, music] = { out: ['#', '.', 'route'], in: ['w', 'i', 'indoor'], cave: ['X', 'x', 'cave'] }[kind];
        const rows = [...Array(hgt)].map((_, y) => [...Array(ww)].map((__, x) => (x === 0 || y === 0 || x === ww - 1 || y === hgt - 1 ? wall : floor)).join(''));
        const map = { id: mid, name: name.value.trim() || mid, music, encounters: null, rows, start: { x: Math.floor(ww / 2), y: Math.floor(hgt / 2) }, warps: [], signs: [], npcs: [] };
        delete map.encounters;
        S.data.maps[mid] = map; S.data.index.push(mid);
        d.close(); openMap(mid, true); S.dirty = true; renderToolbar();
        say('Mapa novo criado no editor. Pinte, coloque uma porta (🚪) ligando a outro mapa e salve.', 'ok');
      } }, 'Criar')));
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
}

// ------------------------------------------------------------------ aba FALAS
function renderFalas() {
  const v = views.falas;
  const D = S.dialogs;
  const save = h('button', { class: 'primary', onclick: async () => {
    try { const r = await api('POST', 'api/editor/dialogs', { dialogs: D }); S.data.dialogs = clone(D); r.ok ? say('✔ Falas salvas e conferidas.', 'ok') : (say('⚠ Falas salvas, mas a conferência achou problemas:', 'warn'), v.prepend(h('div', { class: 'msgs card' }, r.report))); } catch (e) { alert(e.message); }
  } }, '💾 Salvar todas as falas');
  const filter = h('input', { type: 'search', placeholder: 'procurar texto ou NPC...', style: 'width:260px' });
  const list = h('div');
  const card = (title, items) => h('div', { class: 'card' }, h('h3', {}, title), items);
  const freeText = (group, key) => {
    const val = D[group][key];
    const isStr = typeof val === 'string';
    return h('div', { class: 'dlg', 'data-search': `${group}.${key} ${[].concat(val).join(' ')}`.toLowerCase() },
      dialogEditor(`${group}.${key}`, [].concat(val), (p) => { D[group][key] = isStr ? p.join(' ') : p; }, { wrap: false, hint: 'Linha em branco = página nova. A caixa quebra as linhas sozinha. Variáveis: {nome} {especie} {tipo} {item}' }), h('div'));
  };
  const build = () => {
    list.replaceChildren(
      card('História (abertura)', Object.keys(D.historia || {}).map((k) => freeText('historia', k))),
      card('Mensagens do mundo', Object.keys(D.mundo || {}).map((k) => freeText('mundo', k))),
      ...S.data.index.map((mid) => {
        const m = S.data.maps[mid]; const fm = (D.mapas ||= {})[mid] ||= {};
        const items = [];
        for (const n of m.npcs || []) {
          const f = (fm.npcs ||= {})[n.id] ||= {};
          const who = `${n.trainer ? `treinador ${n.trainer.name}` : n.role === 'healer' ? 'cura' : n.role === 'item' ? 'dá item' : n.role === 'shop' ? 'loja' : 'conversa'}`;
          items.push(h('div', { class: 'dlg', 'data-search': `${mid} ${n.id} ${[].concat(f.fala, f.depois).join(' ')}`.toLowerCase() },
            h('div', {}, dialogEditor(`${n.id} (${who}) — fala`, f.fala, (p) => { f.fala = p.length ? p : ['...']; }),
              n.flagDialog ? dialogEditor(`${n.id} — depois (${n.flagDialog.flag})`, f.depois, (p) => { if (p.length) f.depois = p; else delete f.depois; }) : null),
            h('div', { class: 'hint' }, `em (${n.x}, ${n.y})`)));
        }
        for (const s of m.signs || []) {
          const k = `${s.x},${s.y}`;
          items.push(h('div', { class: 'dlg', 'data-search': `${mid} placa ${[].concat((fm.placas ||= {})[k]).join(' ')}`.toLowerCase() },
            dialogEditor(`placa (${k})`, fm.placas[k], (p) => { fm.placas[k] = p.length ? p : ['...']; }), h('div')));
        }
        return items.length ? card(`${m.name} (${mid})`, items) : null;
      }));
    applyFilter();
  };
  const applyFilter = () => { const q = filter.value.trim().toLowerCase(); list.querySelectorAll('[data-search]').forEach((el) => { el.style.display = !q || el.dataset.search.includes(q) ? '' : 'none'; }); };
  filter.addEventListener('input', applyFilter);
  v.replaceChildren(h('div', { class: 'row', style: 'margin-bottom:12px' }, save, filter,
    h('span', { class: 'hint' }, 'Tudo aqui fica em packages/data-json/vanilla/dialogs.json. Falas de NPC/placa: o editor quebra as linhas sozinho.')), list);
  build();
}

// ------------------------------------------------------------------ teclado
window.addEventListener('keydown', (e) => {
  if (!views.mapas?.classList.contains('on') || !S.map) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); saveMap(); return; }
  if (typing) return;
  if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  const k = { b: 'pen', r: 'rect', g: 'fill', v: 'select', n: 'npc', p: 'sign', w: 'warp', i: 'start' }[e.key.toLowerCase()];
  if (k && !e.ctrlKey) setTool(k);
  if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel) deleteSel();
  if (e.key === 'Escape') { S.sel = null; renderPanel(); draw(); }
});
window.addEventListener('beforeunload', (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

// ------------------------------------------------------------------ início
const charTab = new CharacterTab({
  api, h, field, select, loadImg,
  get data() { return S.data; },
  onSaved: async (entry, dataUrl, frames) => {
    if (!S.data.characters.some((c) => c.key === entry.key)) S.data.characters.push(entry);
    S.chars[entry.key] = { img: await loadImg(dataUrl), frames };
    renderPanel(); draw();
  },
});

const adminTab = new AdminTab({ api, h, field, say, get data() { return S.data; } });

async function boot() {
  shell();
  say('carregando...');
  try {
    const [img, atlas] = await Promise.all([loadImg('assets/tiles.png'), fetch('assets/tiles.json').then((r) => r.json())]);
    // objetos altos (árvores 32x32, ADR-0016) ficam num atlas próprio; sem ele o editor continua funcionando
    const objs = await Promise.all([loadImg('assets/objects.png'), fetch('assets/objects.json').then((r) => r.json())]).catch(() => [null, { frames: {} }]);
    S.tiles = { img, atlas, objImg: objs[0], objAtlas: objs[1] };
    await loadData();
  } catch (e) {
    root.replaceChildren(h('div', { class: 'card', style: 'margin:40px auto' }, h('h3', { class: 'bad' }, 'Não consegui abrir o editor'),
      h('p', {}, e.message),
      h('p', { class: 'hint' }, 'O editor precisa do servidor do jogo rodando NESTE computador: rode `npm start` (ou `npm run dev`) e abra http://localhost:3001/editor.html.')));
    return;
  }
  buildMapView();
  showTab('mapas');
  openMap(S.data.index.includes('vila_aurora') ? 'vila_aurora' : S.data.index[0], true);
}
boot();
