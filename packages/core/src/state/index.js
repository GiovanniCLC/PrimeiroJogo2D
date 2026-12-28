// Estado do jogo + save/load. Headless (sem DOM): roda no navegador e no Node (testes).
// API pública: docs/CONTRACT.md. Saves: JSON legível, por slot (save-1..save-3), formato POR SAVE (padrão AG).
import { SPECIES, BASE_STATS, getMap } from '../data/registry.js';
import { makeMonData } from '../data/wild.js';
import { ITEMS } from '../data/items.js';
import { audio } from '../services.js';
import { MAX_PARTY } from '../constants.js';
import { Rng, randomSeed } from '../rng.js';
import { deriveSeeds, parseSeed, randomRunSeed, DEFAULT_TEST_SEED } from '../run/seed.js';
import { DEFAULT_FORMAT, isKnownFormat } from '../format/formats.js';
import { checkSave, clampHp } from '../battle/invariants.js';
import { rawGet, rawSet, rawDel, rawKeys } from './storage.js';
import { migrateSave, SAVE_VERSION } from './migrate.js';
import { normSpriteStyle, DEFAULT_SPRITE_STYLE } from '../sprite-styles.js';

export const LEGACY_SAVE_KEY = 'gba-base-save-v1';
export const SAVE_PREFIX = 'aventura-save-';
export const BACKUP_PREFIX = 'aventura-backup-';
export const BATTLE_LOGS_KEY = 'aventura-battlelogs-v1';
export const SLOTS = ['save-1', 'save-2', 'save-3'];
/** slot isolado da rota de teste (?teste): nunca aparece no título nem toca nos saves do jogador */
export const TEST_SLOT = 'save-9';
export const saveKey = (slot) => SAVE_PREFIX + slot;
/** compat: chave do slot padrão */
export const SAVE_KEY = saveKey('save-1');
const SETTINGS_KEY = 'gba-base-settings-v1';
const MAX_BACKUPS_PER_SLOT = 3;
const MAX_BATTLE_LOGS = 10;
const FALLBACK_START = { x: 14, y: 17 };

// ---------- utilidades ----------
export const expForLevel = (lv) => Math.max(1, lv) ** 3; // Medium Fast
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const toId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const sanitizeNick = (s) => String(s ?? '').replace(/[|,\[\]()@\r\n]/g, '').trim().slice(0, 18);

export function baseHpOf(species) {
  const sp = SPECIES[species];
  return sp?.baseStats?.hp ?? sp?.baseHp ?? BASE_STATS[species]?.hp ?? null;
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
  if (raw?.legality && typeof raw.legality === 'object') m.legality = { ...raw.legality };
  m.exp = Math.max(Math.floor(raw?.exp) || 0, expForLevel(m.level));
  if (m.maxHp != null && m.hp != null) m.hp = Math.min(m.hp, m.maxHp);
  return m;
}

function newPlayerPos() {
  for (const id of ['casa_jogador', 'vila_aurora', 'rota1']) {
    const mp = getMap(id);
    if (mp) return { map: id, x: mp.start?.x ?? FALLBACK_START.x, y: mp.start?.y ?? FALLBACK_START.y, facing: 'down' };
  }
  return { map: 'rota1', ...FALLBACK_START, facing: 'up' };
}

function parseCondition(cond) {
  const mm = /^\s*(\d+)(?:\/(\d+))?\s*([a-z]+)?/i.exec(String(cond ?? ''));
  if (!mm) return null;
  const hp = +mm[1];
  const max = mm[2] != null ? +mm[2] : null;
  const st = (mm[3] || '').toLowerCase();
  return { hp, max, status: st && st !== 'fnt' ? st : null, fainted: st === 'fnt' || hp === 0 };
}

// seedMode: 'random' | 'fixed' e seed (1..99999999): como o NOVO JOGO sorteia a run (ADR-0010)
// textSpeed: 0 lenta, 1 média, 2 rápida · renderScale: 'auto' | 1..4 (480x270 .. 1920x1080) (ADR-0002/0016) · remoteSprites: busca sprites no CDN do Showdown (ADR-0003) · battle3d: palco WebGL na batalha (ADR-0009) · spriteStyle: visual dos Pokémon (sprite-styles.js)
export const RENDER_SCALES = ['auto', 1, 2, 3, 4];
const DEFAULT_SETTINGS = { volume: 0.7, muted: false, textSpeed: 1, renderScale: 'auto', remoteSprites: true, battle3d: true, spriteStyle: DEFAULT_SPRITE_STYLE, seedMode: 'random', seed: DEFAULT_TEST_SEED };
const settingsListeners = new Set();
const normScale = (v) => (RENDER_SCALES.includes(v) ? v : RENDER_SCALES.includes(Number(v)) ? Number(v) : Number(v) > 4 ? 4 : 'auto'); // 5..8 antigos (240x160) => 4 = 1920x1080

function rngState(r) { return r.state >>> 0; }

/** chave de backup única (dois backups no mesmo milissegundo não se sobrescrevem) */
function newBackupKey(slot) {
  let t = Date.now();
  while (rawGet(`${BACKUP_PREFIX}${slot}-${t}`) != null) t++;
  return `${BACKUP_PREFIX}${slot}-${t}`;
}

/** golpes que o mon poderia ter pelo jogo (aprendidos até o nível atual, do mais novo ao mais velho) */
function learnCandidates(m) {
  const sp = SPECIES[m.species];
  const out = [];
  const ls = sp?.learnset || {};
  for (const lv of Object.keys(ls).map(Number).filter((l) => l <= m.level).sort((a, b) => b - a)) {
    for (const mv of [].concat(ls[lv])) if (!out.includes(mv)) out.push(mv);
  }
  for (const mv of sp?.startMoves || []) if (!out.includes(mv)) out.push(mv);
  return out;
}

export const state = {
  party: [], box: [], bag: {}, money: 0, flags: {},
  slot: 'save-1',
  format: DEFAULT_FORMAT,       // formato DESTE save (FormatPolicyEngine)
  formatHistory: [],
  rng: { world: new Rng(randomSeed()), battle: new Rng(randomSeed()) }, // fluxos separados (ADR-0005)
  runSeed: null,      // seed da run (ADR-0010); null em saves antigos
  runSeedMode: null,  // 'fixed' | 'random' (como a run foi criada)
  player: { map: 'rota1', ...FALLBACK_START, facing: 'up' },
  lastHeal: { map: 'rota1', ...FALLBACK_START },
  playerName: 'JOGADOR',
  playTime: 0, // segundos acumulados (use getPlayTime() para o valor vivo)
  _since: null,
  settings: { ...DEFAULT_SETTINGS },
  storageOk: true, // false se o último save só foi para a memória

  // ---- novo jogo / save ----
  /**
   * Novo jogo. A run inteira sai de UMA seed (runSeed): sem ela, sorteia uma (e guarda, para repetir depois).
   * `seeds` ({world, battle}) é o modo antigo/avançado e tem prioridade.
   */
  newGame(starterSpecies = 'Torchic', playerName, { slot = state.slot, format = DEFAULT_FORMAT, seeds, runSeed, runSeedMode } = {}) {
    const mon = normalizeMon(makeMonData(starterSpecies, 5));
    mon.species = starterSpecies;
    mon.level = 5;
    mon.exp = Math.max(mon.exp, expForLevel(5));
    state.party = [mon];
    state.box = [];
    state.slot = slot;
    state.format = isKnownFormat(format) ? format : DEFAULT_FORMAT;
    state.formatHistory = [];
    const rs = parseSeed(runSeed) ?? randomRunSeed();
    state.runSeed = seeds ? null : rs;
    state.runSeedMode = seeds ? null : (runSeedMode || (runSeed != null ? 'fixed' : 'random'));
    const derived = deriveSeeds(rs);
    state.rng = { world: new Rng(seeds?.world ?? derived.world), battle: new Rng(seeds?.battle ?? derived.battle) };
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
      v: SAVE_VERSION, slot: state.slot, savedAt: Date.now(),
      format: state.format, formatHistory: state.formatHistory,
      party: state.party, box: state.box, bag: state.bag, money: state.money, flags: state.flags,
      player: state.player, lastHeal: state.lastHeal,
      playerName: state.playerName, playTime: Math.floor(state.getPlayTime()),
      rng: { world: rngState(state.rng.world), battle: rngState(state.rng.battle) },
      ...(state.runSeed ? { runSeed: state.runSeed, runSeedMode: state.runSeedMode } : {}),
    };
  },
  /** Grava o jogo. Retorna true se foi para o localStorage, false se só em memória/erro. */
  save() {
    if (!state.party.length) return false;
    state.playTime = Math.floor(state.getPlayTime());
    state._since = Date.now();
    state.party.forEach(clampHp); state.box.forEach(clampHp); // invariante: HP em [0, maxHP]
    let json;
    try { json = JSON.stringify(state._snapshot(), null, 1); } catch { return false; }
    state.storageOk = rawSet(saveKey(state.slot), json);
    return state.storageOk;
  },
  /** Lê e migra o save de um slot (sem alterar o estado). O slot 1 importa o save antigo (gba-base-save-v1). */
  _readSave(slot = state.slot) {
    try {
      let txt = rawGet(saveKey(slot));
      if (txt == null && slot === 'save-1') txt = rawGet(LEGACY_SAVE_KEY);
      if (txt == null) return null;
      const { save } = migrateSave(txt, { slot });
      if (!Array.isArray(save.party) || !save.party.length) return null;
      return save;
    } catch { return null; }
  },
  load(slot = state.slot) {
    const d = state._readSave(slot);
    if (!d) return false;
    state._apply(d, slot);
    return true;
  },
  /** aplica um save já migrado ao estado (usado por load e restoreBackup) */
  _apply(d, slot = state.slot) {
    state.slot = slot;
    state.format = isKnownFormat(d.format) ? d.format : DEFAULT_FORMAT;
    state.formatHistory = Array.isArray(d.formatHistory) ? d.formatHistory.slice(-20) : [];
    state.rng = { world: new Rng(d.rng?.world || randomSeed()), battle: new Rng(d.rng?.battle || randomSeed()) };
    state.runSeed = parseSeed(d.runSeed);
    state.runSeedMode = state.runSeed ? (d.runSeedMode === 'fixed' ? 'fixed' : 'random') : null;
    // party além de 6 (save editado à mão) vai para a PC Box em vez de sumir
    const all = d.party.map(normalizeMon);
    state.party = all.slice(0, MAX_PARTY);
    state.box = [...all.slice(MAX_PARTY), ...(d.box || []).map(normalizeMon)];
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
  },
  /** algum slot tem save? */
  hasAnySave() { return SLOTS.some((s) => state.hasSave(s)); },
  /** slot com o save mais recente (ou null) */
  latestSlot() {
    let best = null; let bestAt = -1;
    for (const s of SLOTS) {
      const d = state._readSave(s);
      if (d && (d.savedAt || 0) > bestAt) { best = s; bestAt = d.savedAt || 0; }
    }
    return best;
  },
  hasSave(slot = state.slot) { return state._readSave(slot) !== null; },
  /** Resumo do save para a tela de título (sem alterar o estado). */
  peekSave(slot = state.slot) {
    const d = state._readSave(slot);
    if (!d) return null;
    return { slot, savedAt: d.savedAt || 0, format: d.format, name: String(d.playerName || 'JOGADOR'), playTime: Math.floor(d.playTime) || 0, map: d.player?.map, lead: d.party[0]?.species, level: d.party[0]?.level, count: d.party.length, box: d.box?.length || 0, runSeed: d.runSeed || null, runSeedMode: d.runSeedMode || null };
  },
  clear(slot = state.slot) { rawDel(saveKey(slot)); if (slot === 'save-1') rawDel(LEGACY_SAVE_KEY); },
  /** violações de invariantes do estado atual (vazia = ok) */
  checkInvariants() { return checkSave(state._snapshot()); },

  // ---- formato por save (FormatPolicyEngine) ----
  /**
   * Troca o formato SÓ deste save. Faz backup automático, audita Party + PC Box e marca cada mon
   * com legality = { format, status, problems }. Nunca remove nada.
   * @returns {{ ok, from, to, backupKey, summary, audit }}
   */
  setFormat(formatId, policy) {
    if (!isKnownFormat(formatId)) return { ok: false, reason: 'formato desconhecido' };
    const from = state.format;
    const backupKey = state.backup('format-change');
    const audit = policy ? policy.auditCollection(formatId, { party: state.party, box: state.box }) : null;
    if (audit) {
      audit.party.forEach((r, i) => { state.party[i].legality = { format: r.format, status: r.status, problems: r.problems.slice(0, 5) }; });
      audit.box.forEach((r, i) => { state.box[i].legality = { format: r.format, status: r.status, problems: r.problems.slice(0, 5) }; });
    }
    state.format = formatId;
    state.formatHistory.push({ from, to: formatId, at: Date.now(), backupKey });
    if (state.formatHistory.length > 20) state.formatHistory.shift();
    if (state.party.length) state.save();
    return { ok: true, from, to: formatId, backupKey, summary: audit?.summary || null, audit };
  },
  /** Grava uma cópia do save atual em aventura-backup-<slot>-<data> (mantém as 3 mais novas). */
  backup(reason = 'manual') {
    if (!state.party.length) return null;
    const key = newBackupKey(state.slot);
    try { rawSet(key, JSON.stringify({ reason, ...state._snapshot() }, null, 1)); } catch { return null; }
    const old = rawKeys(`${BACKUP_PREFIX}${state.slot}-`);
    for (const k of old.slice(0, Math.max(0, old.length - MAX_BACKUPS_PER_SLOT))) rawDel(k);
    return key;
  },
  /** copia o save gravado de um slot para um backup (antes de sobrescrever com NOVO JOGO) */
  backupSlot(slot, reason = 'manual') {
    const txt = rawGet(saveKey(slot)) ?? (slot === 'save-1' ? rawGet(LEGACY_SAVE_KEY) : null);
    if (txt == null) return null;
    const key = newBackupKey(slot);
    let body = txt;
    try { body = JSON.stringify({ reason, ...JSON.parse(txt) }, null, 1); } catch { /* guarda como está */ }
    rawSet(key, body); // false = só em memória (sem localStorage), mas o backup existe na sessão
    const old = rawKeys(`${BACKUP_PREFIX}${slot}-`);
    for (const k of old.slice(0, Math.max(0, old.length - MAX_BACKUPS_PER_SLOT))) rawDel(k);
    return key;
  },
  listBackups(slot = state.slot) { return rawKeys(`${BACKUP_PREFIX}${slot}-`); },
  /** backup feito na última troca de formato, se ainda existir (para "DESFAZER") */
  undoableFormatChange() {
    const last = state.formatHistory[state.formatHistory.length - 1];
    if (!last?.backupKey || last.restoredFrom || rawGet(last.backupKey) == null) return null; // só a troca mais recente
    return last;
  },
  /**
   * Volta o save para um backup. Antes, guarda o estado atual em outro backup (dá para desfazer o desfazer).
   * @returns {{ ok, reason?, undoKey?, format? }}
   */
  restoreBackup(key) {
    const txt = rawGet(key);
    if (txt == null) return { ok: false, reason: 'Backup não encontrado.' };
    let d;
    try { d = migrateSave(txt, { slot: state.slot }).save; } catch { return { ok: false, reason: 'Backup corrompido.' }; }
    if (!Array.isArray(d.party) || !d.party.length) return { ok: false, reason: 'Backup vazio.' };
    const from = state.format;
    const history = state.formatHistory.slice();
    const undoKey = state.backup('before-restore');
    state._apply(d, state.slot);
    // o histórico continua crescendo (não volta junto com o backup)
    state.formatHistory = [...history, { from, to: state.format, at: Date.now(), restoredFrom: key, backupKey: undoKey }].slice(-20);
    state.save();
    return { ok: true, undoKey, format: state.format };
  },

  // ---- logs de batalha (replay) ----
  recordBattleLog(log) {
    if (!log) return;
    let list = [];
    try { list = JSON.parse(rawGet(BATTLE_LOGS_KEY) || '[]'); } catch { list = []; }
    list.push({ slot: state.slot, ...log });
    rawSet(BATTLE_LOGS_KEY, JSON.stringify(list.slice(-MAX_BATTLE_LOGS)));
  },
  battleLogs() { try { return JSON.parse(rawGet(BATTLE_LOGS_KEY) || '[]'); } catch { return []; } },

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
          renderScale: normScale(s.renderScale ?? 'auto'),
          remoteSprites: s.remoteSprites !== false,
          battle3d: s.battle3d !== false,
          spriteStyle: normSpriteStyle(s.spriteStyle),
          seedMode: s.seedMode === 'fixed' ? 'fixed' : 'random',
          seed: parseSeed(s.seed) ?? DEFAULT_TEST_SEED,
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
    state.settings.renderScale = normScale(state.settings.renderScale);
    state.settings.remoteSprites = !!state.settings.remoteSprites;
    state.settings.battle3d = !!state.settings.battle3d;
    state.settings.spriteStyle = normSpriteStyle(state.settings.spriteStyle);
    state.settings.seedMode = state.settings.seedMode === 'fixed' ? 'fixed' : 'random';
    state.settings.seed = parseSeed(state.settings.seed) ?? DEFAULT_TEST_SEED;
    state.applySettings();
    rawSet(SETTINGS_KEY, JSON.stringify(state.settings));
    settingsListeners.forEach((fn) => { try { fn(key, state.settings[key], state.settings); } catch (e) { console.error(e); } });
  },
  /** avisa quando uma configuração muda (ex.: resolução de render). Retorna função para cancelar. */
  onSettingsChange(fn) { settingsListeners.add(fn); return () => settingsListeners.delete(fn); },

  // ---- PC Box ----
  /** party -> PC. Nunca deixa o jogador sem um Pokémon capaz de lutar. */
  depositMon(index) {
    const m = state.party[index];
    if (!m) return { ok: false, reason: 'Nada aqui.' };
    const rest = state.party.filter((_, i) => i !== index);
    if (!rest.length) return { ok: false, reason: 'Você precisa ficar com pelo menos um Pokémon.' };
    if (!rest.some((x) => x.hp !== 0)) return { ok: false, reason: 'Fique com pelo menos um Pokémon que possa lutar.' };
    state.party.splice(index, 1);
    state.box.push(m);
    return { ok: true };
  },
  /** PC -> party (se houver vaga). */
  withdrawMon(index) {
    const m = state.box[index];
    if (!m) return { ok: false, reason: 'Nada aqui.' };
    if (state.party.length >= MAX_PARTY) return { ok: false, reason: 'Sua equipe está cheia.' };
    state.box.splice(index, 1);
    state.party.push(m);
    return { ok: true };
  },
  /**
   * Ajusta um mon NEEDS_ADJUSTMENT ao formato do save (troca golpes/habilidade inválidos).
   * Faz backup antes; nunca muda a espécie nem remove o mon.
   * @returns {{ ok, status, changes, problems, backupKey?, reason? }}
   */
  adjustMon(where, index, policy) {
    const list = where === 'box' ? state.box : state.party;
    const m = list[index];
    if (!m) return { ok: false, reason: 'Nada aqui.', changes: [] };
    if (!policy?.suggestAdjustment) return { ok: false, reason: 'Validador indisponível.', changes: [] };
    const sug = policy.suggestAdjustment(state.format, m, learnCandidates(m));
    if (sug.status === 'RESTRICTED') return { ok: false, status: sug.status, reason: `${m.species} não é permitido neste formato.`, changes: [], problems: sug.problems };
    let backupKey = null;
    if (sug.changes.length) {
      backupKey = state.backup('adjust');
      m.moves = sug.moves.slice(0, 4);
      m.ability = sug.ability;
    }
    m.legality = { format: state.format, status: sug.status, problems: sug.problems.slice(0, 5) };
    state.save();
    return { ok: sug.status === 'LEGAL', status: sug.status, changes: sug.changes, problems: sug.problems, backupKey };
  },

  // ---- party ----
  healParty() {
    for (const m of state.party) { m.hp = null; m.status = null; }
  },
  /** Adiciona um mon: party se houver vaga, senão PC Box. Retorna 'party' | 'box' (nunca descarta). */
  addMon(data) {
    const base = data?.moves ? data : { ...makeMonData(data?.species, data?.level), ...data };
    const mon = normalizeMon(base);
    if (state.party.length < MAX_PARTY) { state.party.push(mon); return 'party'; }
    state.box.push(mon);
    return 'box';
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
