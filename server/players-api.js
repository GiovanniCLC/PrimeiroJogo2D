// Perfis de jogador no servidor (ADR-0013), no mesmo esquema do PokeRogue local (SavesDosJogadores).
// Cada navegador ganha um ID; os saves dele (localStorage do jogo) são copiados para
// SavesDosJogadores/<id>.json, com 1 backup (<id>.backup.json). Assim o progresso sobrevive se o navegador
// for limpo e o admin (aba Admin do editor) consegue buscar, ver e vincular jogadores.
//
// Rotas do jogo (qualquer aparelho da rede, precisa saber o ID): GET /api/jogadores/novo,
// GET/PUT /api/jogadores/<id>. As de admin ficam em editor-api.js (só localhost).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const MAX_BODY = 4 * 1024 * 1024;
/** chaves do localStorage que pertencem ao jogo (o resto do navegador nunca é enviado) */
export const GAME_KEY = /^(aventura-save-save-[1-8]|aventura-backup-save-[1-8]-\d+|gba-base-save-v1|gba-base-settings-v1|aventura-battlelogs-v1)$/; // save-9 = teste, fica de fora

let DIR;
export function setPlayersDir(dir) { DIR = dir; }
setPlayersDir(process.env.JOGADORES_DIR ? path.resolve(process.env.JOGADORES_DIR)
  : process.env.DIST_DIR ? path.join(os.tmpdir(), 'aventura-jogadores-teste') // e2e: nunca suja a pasta real
    : path.join(ROOT, 'SavesDosJogadores'));
export const playersDir = () => DIR;

const fail = (status, msg) => Object.assign(new Error(msg), { status });
const fileOf = (id) => path.join(DIR, `${id}.json`);
const backupOf = (id) => path.join(DIR, `${id}.backup.json`);
const checkId = (id) => { if (!ID_RE.test(id || '')) throw fail(400, 'identificação inválida'); return id; };
function writeAtomic(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}
export function readProfile(id, backup = false) {
  const f = backup ? backupOf(checkId(id)) : fileOf(checkId(id));
  if (!fs.existsSync(f)) return null;
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

/** grava os dados que o jogo mandou (só chaves do jogo, só strings) e guarda a versão anterior como backup */
export function putProfile(id, body, { device = '' } = {}) {
  checkId(id);
  const dados = body?.dados;
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw fail(400, "campo 'dados' inválido");
  const clean = {};
  for (const [k, v] of Object.entries(dados)) {
    if (!GAME_KEY.test(k)) continue; // ignora qualquer coisa que não seja do jogo
    if (typeof v !== 'string') throw fail(400, `valor de ${k} não é texto`);
    clean[k] = v;
  }
  const now = new Date().toISOString();
  const old = readProfile(id);
  if (old) writeAtomic(backupOf(id), JSON.stringify(old, null, 1));
  const perfil = {
    id, criadoEm: old?.criadoEm || now, atualizadoEm: now,
    apelido: old?.apelido || '', // definido pelo admin
    aparelho: String(device).slice(0, 200),
    dados: clean,
  };
  writeAtomic(fileOf(id), JSON.stringify(perfil, null, 1));
  return { ok: true, atualizadoEm: now };
}

// ------------------------------------------------------------------ admin (usado por editor-api.js)
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

/** resumo legível de um perfil: saves, equipe, Pokédex (espécies que o jogador tem) */
export function summarize(p) {
  const saves = Object.entries(p.dados || {}).filter(([k]) => /^aventura-save-save-\d$/.test(k) || k === 'gba-base-save-v1')
    .map(([k, v]) => ({ key: k, d: parse(v) })).filter((s) => s.d && Array.isArray(s.d.party))
    .map(({ key, d }) => ({
      slot: d.slot || (key === 'gba-base-save-v1' ? 'save-1' : key.replace('aventura-save-', '')),
      nome: String(d.playerName || 'JOGADOR'), formato: d.format, tempo: Math.floor(d.playTime) || 0, salvoEm: d.savedAt || 0,
      mapa: d.player?.map, dinheiro: d.money ?? 0, seed: d.runSeed ?? null, modoSeed: d.runSeedMode ?? null,
      equipe: d.party.map((m) => ({ especie: m.species, nivel: m.level, apelido: m.nickname || null })),
      caixa: (d.box || []).map((m) => ({ especie: m.species, nivel: m.level })),
      bolsa: d.bag || {}, flags: Object.keys(d.flags || {}).filter((f) => d.flags[f]),
    }));
  const dex = {};
  for (const s of saves) for (const m of [...s.equipe, ...s.caixa]) (dex[m.especie] ||= new Set()).add(s.slot);
  const backups = Object.keys(p.dados || {}).filter((k) => k.startsWith('aventura-backup-')).length;
  const logs = parse(p.dados?.['aventura-battlelogs-v1'] || '[]');
  return {
    id: p.id, apelido: p.apelido || '', criadoEm: p.criadoEm, atualizadoEm: p.atualizadoEm, aparelho: p.aparelho || '',
    nomes: [...new Set(saves.map((s) => s.nome))], saves,
    pokedex: Object.keys(dex).sort().map((e) => ({ especie: e, saves: [...dex[e]].sort() })),
    backupsNoJogo: backups, batalhasGravadas: Array.isArray(logs) ? logs.length : 0,
    temBackup: fs.existsSync(backupOf(p.id)),
    tempoTotal: saves.reduce((a, s) => a + s.tempo, 0),
  };
}

export function listProfiles() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => /^[A-Za-z0-9-]{8,64}\.json$/.test(f))
    .map((f) => parse(fs.readFileSync(path.join(DIR, f), 'utf8'))).filter((p) => p?.id);
}

/** busca por apelido, nome no jogo ou começo do ID (vazio = todos), do mais recente para o mais antigo */
export function searchProfiles(q = '') {
  const s = String(q).trim().toLowerCase();
  return listProfiles().map(summarize)
    .filter((p) => !s || p.id.toLowerCase().startsWith(s) || p.apelido.toLowerCase().includes(s) || p.nomes.some((n) => n.toLowerCase().includes(s)))
    .sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)))
    .map(({ saves, pokedex, ...rest }) => ({ ...rest, saves: saves.length, pokedex: pokedex.length, equipe: saves[0]?.equipe || [] }));
}

export function setNickname(id, apelido) {
  const p = readProfile(id);
  if (!p) throw fail(404, 'jogador não encontrado');
  p.apelido = String(apelido || '').trim().slice(0, 32);
  writeAtomic(fileOf(id), JSON.stringify(p, null, 1));
  return { ok: true };
}

/** troca o perfil atual pelo backup (o atual vira o backup: dá para desfazer) */
export function restoreBackup(id) {
  const cur = readProfile(id); const bak = readProfile(id, true);
  if (!cur || !bak) throw fail(404, 'não há backup deste jogador');
  writeAtomic(fileOf(id), JSON.stringify({ ...bak, atualizadoEm: new Date().toISOString(), apelido: cur.apelido }, null, 1));
  writeAtomic(backupOf(id), JSON.stringify(cur, null, 1));
  return { ok: true };
}

/** "apagar" = mover para SavesDosJogadores/_lixeira (nada some de verdade) */
export function trashProfile(id) {
  if (!readProfile(id)) throw fail(404, 'jogador não encontrado');
  const bin = path.join(DIR, '_lixeira'); fs.mkdirSync(bin, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.renameSync(fileOf(id), path.join(bin, `${id}.${stamp}.json`));
  if (fs.existsSync(backupOf(id))) fs.renameSync(backupOf(id), path.join(bin, `${id}.${stamp}.backup.json`));
  return { ok: true, lixeira: path.relative(ROOT, bin) };
}

// ------------------------------------------------------------------ rotas do jogo
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(fail(413, 'save grande demais')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(fail(400, 'JSON inválido')); } });
    req.on('error', reject);
  });
}

export function handlePlayers(req, res) {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/api/jogadores/')) return false;
  const send = (status, obj) => res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(obj));
  if (process.env.JOGADORES === '0') { send(404, { error: 'perfis desligados' }); return true; }
  const name = decodeURIComponent(url.pathname.slice('/api/jogadores/'.length));
  (async () => {
    if (name === 'novo' && req.method === 'GET') return send(200, { id: randomUUID() });
    // perfil que ainda não existe: 200 com existe:false (evita erro 404 no console de todo jogador novo)
    if (req.method === 'GET') { const p = readProfile(name); return send(200, p ? { ...p, existe: true } : { id: name, existe: false, dados: {} }); }
    if (req.method === 'PUT') return send(200, putProfile(name, await readBody(req), { device: req.headers['user-agent'] }));
    send(405, { error: 'método não permitido' });
  })().catch((e) => { if (!e.status) console.error('[jogadores]', e); send(e.status || 500, { error: e.message }); });
  return true;
}
