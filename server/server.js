// Servidor único: serve dist/ (estático) E WebSocket (/ws) na MESMA porta.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { BattleSession } from './session.js';
import { handleEditor } from './editor-api.js';
import { handlePlayers, playersDir } from './players-api.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(ROOT, 'dist'); // DIST_DIR: usado nos testes
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0'; // use 127.0.0.1 para aceitar só conexões locais

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8', '.map': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
};

const server = http.createServer((req, res) => {
  if (handlePlayers(req, res)) return; // /api/jogadores/* (perfis: saves copiados para SavesDosJogadores)
  if (handleEditor(req, res)) return; // /api/editor/* (só localhost)
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (rel.includes('\0')) { res.writeHead(400).end(); return; }
  let file = path.join(DIST, path.normalize(rel));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) { res.writeHead(403).end(); return; }
  try { if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); } catch { /* segue */ }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      if (!fs.existsSync(path.join(DIST, 'index.html'))) {
        res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }).end('dist/ não existe. Rode: npm run build');
      } else {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Não encontrado');
      }
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const immutable = file.includes(path.sep + 'assets' + path.sep);
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'content-length': st.size,
      'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  });
});

// WebSocket em /ws (e na raiz, por compatibilidade com clientes antigos que usavam ws://host:3001)
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
server.on('upgrade', (req, socket, head) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p !== '/ws' && p !== '/') { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

wss.on('connection', (ws) => {
  const session = new BattleSession((msg) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'start': session.start(msg.playerTeam ? msg : msg.wild); break;
      case 'choose': session.choose(msg.choice); break;
      case 'heal': session.healActive(msg.amount); break;
      case 'pass': session.passTurn(); break;
      case 'end':
      case 'run': session.destroy(); break;
    }
  });

  ws.on('close', () => session.destroy());
  ws.on('error', () => session.destroy());
});

function lanUrls() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family === 'IPv4' && !i.internal) out.push(`http://${i.address}:${PORT}`);
    }
  }
  return out;
}

server.listen(PORT, HOST, () => {
  const hasDist = fs.existsSync(path.join(DIST, 'index.html'));
  console.log(`[server] Showdown sim + site em http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}  (WebSocket em /ws)`);
  if (process.env.EDITOR !== '0') console.log(`[server] Editor de mapas/falas/personagens: http://localhost:${PORT}/editor.html  (só neste computador)`);
  if (process.env.JOGADORES !== '0') console.log(`[server] Perfis dos jogadores em: ${playersDir()}`);
  if (!hasDist) console.log('[server] Aviso: dist/ não encontrado — rode "npm run build" (ou use "npm start").');
  if (HOST === '0.0.0.0' || HOST === '::') {
    const urls = lanUrls();
    if (urls.length) {
      console.log('[server] No celular (mesma rede Wi-Fi), abra:');
      urls.forEach((u) => console.log('           ' + u));
    }
  }
});

server.on('error', (e) => { console.error('[server] erro:', e.message); process.exit(1); });
