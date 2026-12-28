// API do editor visual (/editor.html). ADR-0012.
// Segurança: só aceita pedidos DESTA máquina (loopback) com o cabeçalho `x-editor: 1` (um site de fora não
// consegue mandar esse cabeçalho sem CORS, e o servidor não responde CORS). Só grava numa lista fixa de
// arquivos/pastas de dados. Desligue com EDITOR=0.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { writeMapsModule } from '../tools/data/maps-module.mjs';
import { searchProfiles, readProfile, summarize, setNickname, restoreBackup, trashProfile } from './players-api.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let VAN; let ASSETS; let DATA_ROOT;
let P;
/** pasta raiz dos dados (os testes apontam para uma cópia temporária) */
export function setDataRoot(root = ROOT) {
  DATA_ROOT = root;
  VAN = path.join(root, 'packages/data-json/vanilla');
  ASSETS = path.join(root, 'apps/web/public/assets');
  P = {
  index: path.join(VAN, 'maps/index.json'),
  map: (id) => path.join(VAN, 'maps', `${id}.json`),
  dialogs: path.join(VAN, 'dialogs.json'),
  encounters: path.join(VAN, 'encounters.json'),
  tiles: path.join(VAN, 'tiles.json'),
  items: path.join(VAN, 'items.json'),
  species: path.join(VAN, 'species.json'),
  manifest: path.join(ASSETS, 'manifest.json'),
  charPng: (id) => path.join(ASSETS, 'characters', `${id}.png`),
  charJson: (id) => path.join(ASSETS, 'characters', `${id}.json`),
  };
}
setDataRoot(process.env.EDITOR_DATA_ROOT ? path.resolve(process.env.EDITOR_DATA_ROOT) : ROOT); // EDITOR_DATA_ROOT: testes usam uma cópia
const ID = /^[a-z0-9_]{1,32}$/;
const MAX_BODY = 2 * 1024 * 1024;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
const fail = (status, msg) => Object.assign(new Error(msg), { status });

export function isAllowed(req) {
  if (process.env.EDITOR === '0') return false;
  return LOOPBACK.has(req.socket?.remoteAddress) && req.headers['x-editor'] === '1';
}

/** personagens disponíveis para NPCs (manifest, character:true, sem os do jogador) */
export function characterList(manifest) {
  return manifest.atlases.filter((a) => a.character && !a.key.startsWith('player')).map((a) => ({ key: a.key, png: a.png, custom: !!a.custom, base: a.base || null }));
}

export function loadAll() {
  const index = readJson(P.index).maps;
  const maps = Object.fromEntries(index.map((id) => [id, readJson(P.map(id))]));
  const manifest = readJson(P.manifest);
  return {
    index, maps,
    dialogs: readJson(P.dialogs),
    encounters: readJson(P.encounters).encounters,
    tiles: readJson(P.tiles).tiles,
    items: Object.fromEntries(Object.entries(readJson(P.items).items).map(([k, v]) => [k, v.name || k])),
    species: Object.keys(readJson(P.species).species),
    characters: characterList(manifest),
    music: SCHEMAS.map.properties.music.enum,
  };
}

/** grava um mapa (+ falas e encontros dele). Puro o bastante para teste: recebe o objeto do pedido. */
export function saveMap({ map, falas, encontros }) {
  if (!map || !ID.test(map.id || '')) throw fail(400, 'id do mapa inválido (use letras minúsculas, números e _)');
  const clean = { $schema: '../../schemas/map.schema.json', ...map };
  const errs = validate(clean, SCHEMAS.map);
  if (errs.length) throw fail(400, `mapa inválido:\n${formatErrors(errs)}`);
  const w = clean.rows[0].length;
  if (clean.rows.some((r) => r.length !== w)) throw fail(400, 'todas as linhas do mapa precisam ter o mesmo tamanho');
  writeJson(P.map(clean.id), clean);
  const idx = readJson(P.index);
  let novo = false;
  if (!idx.maps.includes(clean.id)) { idx.maps.push(clean.id); writeJson(P.index, idx); novo = true; }
  if (falas !== undefined) {
    const d = readJson(P.dialogs);
    d.mapas ||= {};
    const empty = !falas || (!Object.keys(falas.npcs || {}).length && !Object.keys(falas.placas || {}).length);
    if (empty) delete d.mapas[clean.id]; else d.mapas[clean.id] = falas;
    const e2 = validate(d, SCHEMAS.dialogs);
    if (e2.length) throw fail(400, `falas inválidas:\n${formatErrors(e2)}`);
    writeJson(P.dialogs, d);
  }
  if (encontros !== undefined) {
    const e = readJson(P.encounters);
    const key = clean.encounters;
    if (key && encontros) e.encounters[key] = encontros;
    const e3 = validate(e, SCHEMAS.encounters);
    if (e3.length) throw fail(400, `encontros inválidos:\n${formatErrors(e3)}`);
    writeJson(P.encounters, e);
  }
  writeMapsModule(DATA_ROOT);
  return { novo };
}

export function saveDialogs({ dialogs }) {
  const d = { $schema: '../schemas/dialogs.schema.json', ...dialogs };
  const errs = validate(d, SCHEMAS.dialogs);
  if (errs.length) throw fail(400, `falas inválidas:\n${formatErrors(errs)}`);
  writeJson(P.dialogs, d);
  return {};
}

/** confere um PNG em base64: assinatura e tamanho 96x256 (32x64), 48x128 (16x32) ou o antigo 48x64 (16x16) */
export function checkCharacterPng(b64) {
  const buf = Buffer.from(String(b64 || ''), 'base64');
  if (buf.length < 33 || buf.length > 64 * 1024) throw fail(400, 'PNG vazio ou grande demais');
  if (buf.readUInt32BE(0) !== 0x89504e47 || buf.toString('ascii', 12, 16) !== 'IHDR') throw fail(400, 'não é um PNG');
  const w = buf.readUInt32BE(16); const h = buf.readUInt32BE(20);
  if (!((w === 48 && (h === 64 || h === 128)) || (w === 96 && h === 256))) throw fail(400, `o personagem precisa ter 96x256 px (32x64 por quadro), 48x128 (16x32) ou 48x64 (16x16) (veio ${w}x${h})`);
  return buf;
}

/** quadros de uma folha 3 colunas (parado, passo 1, passo 2) x 4 linhas (baixo, cima, esquerda, direita) */
export function characterFrames(fh = 32, fw = 16) {
  const frames = {};
  ['down', 'up', 'left', 'right'].forEach((d, row) => [0, 1, 2].forEach((col) => {
    frames[`${d}_${col}`] = { frame: { x: col * fw, y: row * fh, w: fw, h: fh }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: fw, h: fh }, sourceSize: { w: fw, h: fh } };
  }));
  return { frames };
}

export function saveCharacter({ id, base, png }) {
  if (!ID.test(id || '') || id.startsWith('player')) throw fail(400, 'nome do personagem inválido');
  const manifest = readJson(P.manifest);
  const baseEntry = manifest.atlases.find((a) => a.key === base && a.character);
  if (!baseEntry) throw fail(400, `personagem base desconhecido: ${base}`);
  const existing = manifest.atlases.find((a) => a.key === id);
  if (existing && !existing.custom) throw fail(400, `${id} é um personagem do jogo; escolha outro nome`);
  const buf = checkCharacterPng(png);
  const frames = characterFrames(buf.readUInt32BE(20) / 4, buf.readUInt32BE(16) / 3);
  frames.meta = { app: 'editor', image: `${id}.png`, base };
  fs.writeFileSync(P.charPng(id), buf);
  writeJson(P.charJson(id), frames);
  if (!existing) {
    manifest.atlases.push({ key: id, png: `characters/${id}.png`, json: `characters/${id}.json`, character: true, custom: true, base });
    writeJson(P.manifest, manifest);
  }
  return { novo: !existing };
}

/** roda `npm run check:data` e devolve o relatório (texto) */
export function runCheck() {
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(ROOT, 'tools/data/validate.mjs')], { cwd: ROOT, timeout: 60000 }, (err, stdout, stderr) => {
      const out = `${stdout}${stderr}`;
      const lines = out.split('\n').filter((l) => /^\s+[X!]|ERRO|AVISO|OK: sem erros/.test(l));
      resolve({ ok: !err, report: lines.join('\n').trim() || out.trim().split('\n').slice(-8).join('\n') });
    });
  });
}

// build automático depois de salvar (para `npm start` mostrar a mudança sem reiniciar)
let buildTimer = null; let building = false; let again = false;
export function scheduleRebuild() {
  if (process.env.EDITOR_REBUILD === '0' || process.env.DIST_DIR) return false;
  clearTimeout(buildTimer);
  buildTimer = setTimeout(function run() {
    if (building) { again = true; return; }
    building = true;
    const p = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'ignore' });
    p.on('exit', () => { building = false; console.log('[editor] build atualizado'); if (again) { again = false; run(); } });
  }, 800);
  return true;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(fail(413, 'pedido grande demais')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(fail(400, 'JSON inválido')); } });
    req.on('error', reject);
  });
}

const ROUTES = {
  'GET /api/editor/data': async () => loadAll(),
  'POST /api/editor/map': async (b) => ({ ...saveMap(b), ...(await runCheck()), rebuild: scheduleRebuild() }),
  'POST /api/editor/dialogs': async (b) => ({ ...saveDialogs(b), ...(await runCheck()), rebuild: scheduleRebuild() }),
  'POST /api/editor/character': async (b) => ({ ...saveCharacter(b), rebuild: scheduleRebuild() }),
  'GET /api/editor/check': async () => runCheck(),
  // Admin (ADR-0013): jogadores — buscar, painel, apelido, backup, lixeira, baixar
  'GET /api/editor/admin/busca': async (_, q) => ({ jogadores: searchProfiles(q.get('q') || '') }),
  'GET /api/editor/admin/jogador': async (_, q) => { const p = readProfile(q.get('id')); if (!p) throw fail(404, 'jogador não encontrado'); return summarize(p); },
  'GET /api/editor/admin/baixar': async (_, q) => { const p = readProfile(q.get('id')); if (!p) throw fail(404, 'jogador não encontrado'); return p; },
  'GET /api/editor/admin/enderecos': async () => {
    const port = Number(process.env.PORT || 3001); const host = process.env.HOST || '0.0.0.0';
    const lan = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i.address}:${port}`);
    return { local: `http://localhost:${port}`, rede: host === '0.0.0.0' || host === '::' ? lan : [], soLocal: !(host === '0.0.0.0' || host === '::') };
  },
  'POST /api/editor/admin/apelido': async (b) => setNickname(b.id, b.apelido),
  'POST /api/editor/admin/restaurar': async (b) => restoreBackup(b.id),
  'POST /api/editor/admin/apagar': async (b) => trashProfile(b.id),
};

/** devolve true se o pedido era do editor (respondido aqui) */
export function handleEditor(req, res) {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/api/editor/')) return false;
  const send = (status, obj) => res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(obj));
  if (!isAllowed(req)) { send(403, { error: 'editor só funciona no próprio computador (localhost)' }); return true; }
  const route = ROUTES[`${req.method} ${url.pathname}`];
  if (!route) { send(404, { error: 'rota do editor desconhecida' }); return true; }
  (req.method === 'POST' ? readBody(req) : Promise.resolve({}))
    .then((b) => route(b, url.searchParams))
    .then((r) => send(200, r))
    .catch((e) => { if (!e.status) console.error('[editor]', e); send(e.status || 500, { error: e.message }); });
  return true;
}
