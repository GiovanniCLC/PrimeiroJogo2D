// Estado do jogo + save/load (dono: Sistemas). API pública: docs/CONTRACT.md
import { SPECIES } from '../data/species.js';
import { makeMonData } from '../data/wild.js';
import { ITEMS } from '../data/items.js';
import { getMap } from '../maps/index.js';
import { audio } from '../audio.js';
import { BASE_HP } from './basehp.js';

export const SAVE_KEY = 'gba-base-save-v1';
const SETTINGS_KEY = 'gba-base-settings-v1';
const VERSION = 1;
const MAX_PARTY = 6;
const FALLBACK_START = { x: 14, y: 17 };

// ---------- armazenamento (localStorage com fallback em memória) ----------
const mem = new Map();
let lsOk = null; // null = ainda não testado
function ls() {
  if (lsOk === false) return null;
  try {
    const s = globalThis.localStorage;
    if (!s) { lsOk = false; return null; }
    if (lsOk === null) { s.setItem('__gba_t', '1'); s.removeItem('__gba_t'); lsOk = true; }
    return s;
  } catch { lsOk = false; return null; }
}
function rawGet(key) {
  try { const s = ls(); if (s) { const v = s.getItem(key); if (v != null) return v; } } catch { /* ignora */ }
  return mem.has(key) ? mem.get(key) : null;
}
/** true = gravado de fato no localStorage; false = só em memória. */
function rawSet(key, value) {
  mem.set(key, value);
  try { const s = ls(); if (s) { s.setItem(key, value); return true; } } catch { lsOk = false; }
  return false;
}
function rawDel(key) {
  mem.delete(key);
  try { ls()?.removeItem(key); } catch { /* ignora */ }
}

// ---------- utilidades ----------
export const expForLevel = (lv) => Math.max(1, lv) ** 3; // Medium Fast
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const toId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const sanitizeNick = (s) => String(s ?? '').replace(/[|,\[\]()@\r\n]/g, '').trim().slice(0, 18);

export function baseHpOf(species) {
  const sp = SPECIES[species];
  return sp?.baseStats?.hp ?? sp?.baseHp ?? BASE_HP[species] ?? null;
}
const hpFormula = (base, lv) => Math.floor(((2 * base + 31) * lv) / 100) + lv + 10; // IV 31, EV 0

/** HP máximo exato/estimado de um mon (maxHp conhecido ou calculado). null se impossível. */
export function maxHpOf(m) {
  if (m.maxHp != null) return m.maxHp;
  const b = baseHpOf(m.species);
  return b != null ? hpFormula(b, m.level) : null;
}
/** HP atual para exibição (hp null = cheio). */
export function curHpOf(m) {
  if (m.hp != null) return m.hp;
  return maxHpOf(m);
}

function estimateMaxHp(m, oldMax, oldLevel, newLevel) {
  const b = baseHpOf(m.species);
  if (b != null) return hpFormula(b, newLevel);
  const t = ((oldMax - oldLevel - 10) * 100) / Math.max(1, oldLevel);
  return Math.max(1, Math.floor((t * newLevel) / 100) + newLevel + 10);
}
function rescaleHp(m, oldLevel) {
  if (m.maxHp == null || oldLevel === m.level) return;
  const oldMax = m.maxHp;
  const newMax = estimateMaxHp(m, oldMax, oldLevel, m.level);
  m.maxHp = newMax;
  if (m.hp != null) m.hp = m.hp <= 0 ? 0 : clamp(Math.round((m.hp / Math.max(1, oldMax)) * newMax), 1, newMax);
}

function normalizeMon(raw) {
  const sp = SPECIES[raw?.species];
  const m = {
    species: String(raw?.species || 'Torchic'),
    level: clamp(Math.floor(raw?.level) || 5, 1, 100),
    exp: 0,
    hp: raw?.hp == null ? null : Math.max(0, Math.floor(raw.hp)),
    maxHp: raw?.maxHp == null ? null : Math.max(1, Math.floor(raw.maxHp)),
    moves: Array.isArray(raw?.moves) && raw.moves.length ? raw.moves.slice(0, 4).map(String) : [...(sp?.startMoves || ['Tackle'])].slice(0, 4),
    ability: raw?.ability ?? sp?.ability ?? '',
    status: raw?.status || null,
  };
  if (raw?.nickname) m.nickname = String(raw.nickname);
  m.exp = Math.max(Math.floor(raw?.exp) || 0, expForLevel(m.level));
  if (m.maxHp != null && m.hp != null) m.hp = Math.min(m.hp, m.maxHp);
  return m;
}

function newPlayerPos() {
  for (const id of ['casa_jogador', 'rota1', 'route1']) {
    const mp = getMap(id);
    if (mp) return { map: id, x: mp.start?.x ?? FALLBACK_START.x, y: mp.start?.y ?? FALLBACK_START.y, facing: 'down' };
  }
  return { map: 'route1', ...FALLBACK_START, facing: 'up' };
}

function parseCondition(cond) {
  const mm = /^\s*(\d+)(?:\/(\d+))?\s*([a-z]+)?/i.exec(String(cond ?? ''));
  if (!mm) return null;
  const hp = +mm[1];
  const max = mm[2] != null ? +mm[2] : null;
  const st = (mm[3] || '').toLowerCase();
  return { hp, max, status: st && st !== 'fnt' ? st : null, fainted: st === 'fnt' || hp === 0 };
}

const DEFAULT_SETTINGS = { volume: 0.7, muted: false, textSpeed: 1 }; // textSpeed: 0 lenta, 1 média, 2 rápida

export const state = {
  party: [], bag: {}, money: 0, flags: {},
  player: { map: 'route1', ...FALLBACK_START, facing: 'up' },
  lastHeal: { map: 'route1', ...FALLBACK_START },
  playerName: 'JOGADOR',
  playTime: 0, // segundos acumulados (use getPlayTime() para o valor vivo)
  _since: null,
  settings: { ...DEFAULT_SETTINGS },
  storageOk: true, // false se o último save só foi para a memória

  // ---- novo jogo / save ----
  newGame(starterSpecies = 'Torchic', playerName) {
    const mon = normalizeMon(makeMonData(starterSpecies, 5));
    mon.species = starterSpecies;
    mon.level = 5;
    mon.exp = Math.max(mon.exp, expForLevel(5));
    state.party = [mon];
    state.bag = { potion: 3 };
    state.money = 500;
    state.flags = {};
    state.player = newPlayerPos();
    state.lastHeal = { map: state.player.map, x: state.player.x, y: state.player.y };
    if (playerName != null) state.playerName = String(playerName).trim().slice(0, 7) || 'JOGADOR';
    state.playTime = 0;
    state._since = Date.now();
  },

  _snapshot() {
    return {
      v: VERSION, savedAt: Date.now(),
      party: state.party, bag: state.bag, money: state.money, flags: state.flags,
      player: state.player, lastHeal: state.lastHeal,
      playerName: state.playerName, playTime: Math.floor(state.getPlayTime()),
    };
  },
  /** Grava o jogo. Retorna true se foi para o localStorage, false se só em memória/erro. */
  save() {
    if (!state.party.length) return false;
    state.playTime = Math.floor(state.getPlayTime());
    state._since = Date.now();
    let json;
    try { json = JSON.stringify(state._snapshot()); } catch { return false; }
    state.storageOk = rawSet(SAVE_KEY, json);
    return state.storageOk;
  },
  _readSave() {
    try {
      const d = JSON.parse(rawGet(SAVE_KEY));
      if (!d || typeof d !== 'object' || !Array.isArray(d.party) || !d.party.length || d.v > VERSION) return null;
      return d;
    } catch { return null; }
  },
  load() {
    const d = state._readSave();
    if (!d) return false;
    state.party = d.party.slice(0, MAX_PARTY).map(normalizeMon);
    state.bag = {};
    for (const [k, v] of Object.entries(d.bag || {})) if (v > 0) state.bag[k] = Math.floor(v);
    state.money = Math.max(0, Math.floor(d.money) || 0);
    state.flags = d.flags && typeof d.flags === 'object' ? { ...d.flags } : {};
    const fb = newPlayerPos();
    const pl = d.player || {};
    state.player = { map: pl.map || fb.map, x: Number.isFinite(pl.x) ? pl.x : fb.x, y: Number.isFinite(pl.y) ? pl.y : fb.y, facing: pl.facing || 'down' };
    if (getMap(state.player.map) === undefined && getMap(fb.map)) state.player = fb;
    const lh = d.lastHeal || {};
    state.lastHeal = { map: lh.map || state.player.map, x: Number.isFinite(lh.x) ? lh.x : state.player.x, y: Number.isFinite(lh.y) ? lh.y : state.player.y };
    state.playerName = String(d.playerName || 'JOGADOR').slice(0, 7);
    state.playTime = Math.max(0, Math.floor(d.playTime) || 0);
    state._since = Date.now();
    return true;
  },
  hasSave() { return state._readSave() !== null; },
  /** Resumo do save para a tela de título (sem alterar o estado). */
  peekSave() {
    const d = state._readSave();
    if (!d) return null;
    return { name: String(d.playerName || 'JOGADOR'), playTime: Math.floor(d.playTime) || 0, map: d.player?.map, lead: d.party[0]?.species, level: d.party[0]?.level, count: d.party.length };
  },
  clear() { rawDel(SAVE_KEY); },

  getPlayTime() { return state.playTime + (state._since ? (Date.now() - state._since) / 1000 : 0); },
  mapName() { return getMap(state.player.map)?.name || state.player.map; },

  // ---- configurações (persistem separado do save) ----
  loadSettings() {
    try {
      const s = JSON.parse(rawGet(SETTINGS_KEY) || 'null');
      if (s && typeof s === 'object') {
        state.settings = {
          volume: clamp(Number.isFinite(s.volume) ? s.volume : DEFAULT_SETTINGS.volume, 0, 1),
          muted: !!s.muted,
          textSpeed: clamp(Math.round(s.textSpeed ?? 1), 0, 2),
        };
      }
    } catch { /* usa padrão */ }
  },
  applySettings() {
    try { audio.setVolume(state.settings.volume); audio.setMuted(state.settings.muted); } catch { /* áudio opcional */ }
  },
  setSetting(key, value) {
    if (!(key in DEFAULT_SETTINGS)) return;
    state.settings[key] = value;
    state.settings.volume = clamp(Math.round(state.settings.volume * 10) / 10, 0, 1);
    state.settings.textSpeed = clamp(Math.round(state.settings.textSpeed), 0, 2);
    state.applySettings();
    rawSet(SETTINGS_KEY, JSON.stringify(state.settings));
  },

  // ---- party ----
  healParty() {
    for (const m of state.party) { m.hp = null; m.status = null; }
  },
  addMon(data) {
    if (state.party.length >= MAX_PARTY) return false;
    const base = data?.moves ? data : { ...makeMonData(data?.species, data?.level), ...data };
    state.party.push(normalizeMon(base));
    return true;
  },

  // ---- Showdown ----
  toShowdownSet(m) {
    const nick = sanitizeNick(m.nickname);
    const lines = [nick && nick !== m.species ? `${nick} (${m.species})` : m.species];
    if (m.ability) lines.push(`Ability: ${m.ability}`);
    lines.push(`Level: ${m.level}`);
    for (const mv of m.moves || []) lines.push(`- ${mv}`);
    return lines.join('\n');
  },
  partyTeamText() { return state.party.map((m) => state.toShowdownSet(m)).join('\n\n'); },

  /** Copia hp/maxHp/status de `request.side.pokemon` (ordem do Showdown pode diferir da party). */
  syncFromRequest(sidePokemon) {
    if (!Array.isArray(sidePokemon)) return;
    const used = new Set();
    const nameOf = (m) => (sanitizeNick(m.nickname) || m.species).toLowerCase();
    for (const p of sidePokemon) {
      const ident = String(p?.ident ?? '');
      const name = (ident.includes(': ') ? ident.slice(ident.indexOf(': ') + 2) : ident).trim().toLowerCase();
      const details = String(p?.details ?? '');
      const dSpecies = details.split(',')[0].trim();
      const lm = /,\s*L(\d+)/.exec(details);
      const dLevel = lm ? +lm[1] : 100;
      const cond = parseCondition(p?.condition);
      if (!cond) continue;
      const free = state.party.map((m, i) => i).filter((i) => !used.has(i));
      let cands = free.filter((i) => nameOf(state.party[i]) === name);
      if (!cands.length) cands = free.filter((i) => toId(state.party[i].species) === toId(dSpecies));
      if (!cands.length) continue;
      if (cands.length > 1) {
        const score = (i) => {
          const m = state.party[i];
          return (m.level === dLevel ? 2 : 0) + (cond.max != null && m.maxHp === cond.max ? 1 : 0);
        };
        cands.sort((a, b) => score(b) - score(a) || a - b);
      }
      const idx = cands[0];
      used.add(idx);
      const m = state.party[idx];
      if (cond.max != null) m.maxHp = cond.max;
      m.hp = cond.fainted ? 0 : cond.hp;
      m.status = cond.fainted ? null : cond.status;
      // subiu de nível durante a batalha: o request ainda traz o HP do nível antigo
      if (dLevel < m.level && m.maxHp != null) {
        const oldMax = m.maxHp;
        const newMax = estimateMaxHp(m, oldMax, dLevel, m.level);
        if (m.hp > 0) m.hp = clamp(Math.round((m.hp / oldMax) * newMax), 1, newMax);
        m.maxHp = newMax;
      }
    }
  },

  gainExp(index, amount) {
    const m = state.party[index];
    const res = { leveledUp: false, newLevel: m ? m.level : 0, learned: [], replaced: [] };
    if (!m) return res;
    const startLevel = m.level;
    const cap = expForLevel(100);
    m.exp = Math.min(cap, Math.max(m.exp || 0, expForLevel(m.level)) + Math.max(0, Math.floor(amount) || 0));
    while (m.level < 100 && m.exp >= expForLevel(m.level + 1)) {
      m.level += 1;
      let mv = SPECIES[m.species]?.learnset?.[m.level];
      if (mv && !Array.isArray(mv)) mv = [mv];
      for (const name of mv || []) {
        if (m.moves.includes(name)) continue;
        if (m.moves.length < 4) m.moves.push(name);
        else { res.replaced.push({ learned: name, forgot: m.moves[0] }); m.moves.shift(); m.moves.push(name); }
        res.learned.push(name);
      }
    }
    res.leveledUp = m.level > startLevel;
    res.newLevel = m.level;
    if (res.leveledUp) rescaleHp(m, startLevel);
    return res;
  },

  // ---- bolsa ----
  addItem(id, n = 1) {
    state.bag[id] = (state.bag[id] || 0) + n;
    if (state.bag[id] <= 0) delete state.bag[id];
  },
  /** Usa item fora de batalha. Retorna { ok, reason?, healed?, target? }. Só consome se ok. */
  useItem(id, targetIndex) {
    if (!(state.bag[id] > 0)) return { ok: false, reason: 'Você não tem este item.' };
    const it = ITEMS[id];
    if (!it?.heal) return { ok: false, reason: 'Não pode ser usado agora.' };
    const hurt = (m) => m && m.hp != null && m.hp > 0 && (maxHpOf(m) ?? 0) > m.hp;
    let i = targetIndex;
    if (i == null) i = state.party.findIndex(hurt);
    const m = state.party[i];
    if (!m) return { ok: false, reason: 'Nenhum Pokémon precisa disso.' };
    if (m.hp === 0) return { ok: false, reason: 'Não surtiria efeito.' };
    if (!hurt(m)) return { ok: false, reason: 'Não surtiria efeito.' };
    const max = maxHpOf(m);
    const before = m.hp;
    m.hp = Math.min(max, before + it.heal);
    if (m.maxHp == null) m.maxHp = max;
    state.addItem(id, -1);
    return { ok: true, healed: m.hp - before, target: i };
  },
};

state.loadSettings();
state.applySettings();
if (typeof window !== 'undefined') window.__state = state; // QA/depuração
