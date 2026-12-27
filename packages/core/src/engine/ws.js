// Backend WebSocket: o simulador roda no servidor Node (server/server.js).
const TIMEOUT_MS = 1500;

export function wsCandidates(loc = globalThis.location) {
  const out = [];
  if (!loc) return out;
  const q = new URLSearchParams(loc.search).get('ws');
  if (q) out.push(q);
  const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  if (loc.host) out.push(`${proto}//${loc.host}/ws`);
  if (loc.hostname) out.push(`ws://${loc.hostname}:3001`);
  return [...new Set(out)];
}

function open(url) {
  return new Promise((resolve, reject) => {
    let ws;
    const timer = setTimeout(() => { try { ws?.close(); } catch { /* ok */ } reject(new Error('timeout')); }, TIMEOUT_MS);
    try { ws = new WebSocket(url); } catch (e) { clearTimeout(timer); return reject(e); }
    ws.onopen = () => { clearTimeout(timer); resolve(ws); };
    ws.onerror = () => { clearTimeout(timer); reject(new Error('falha ao conectar ' + url)); };
  });
}

export class WsEngine {
  constructor(candidates) {
    this.name = 'ws';
    this.canPass = true;
    this.candidates = candidates;
    this.url = null;
    this.ws = null;
    this.handlers = new Set();
  }

  async connect() {
    if (this.ws && this.ws.readyState === 1) return;
    const list = this.url ? [this.url, ...this.candidates.filter((c) => c !== this.url)] : this.candidates;
    let lastErr = new Error('sem candidatos de servidor');
    for (const url of list) {
      try {
        const ws = await open(url);
        ws.onmessage = (e) => {
          let msg;
          try { msg = JSON.parse(e.data); } catch { return; }
          this.handlers.forEach((h) => h(msg));
        };
        ws.onclose = () => { if (this.ws === ws) this.ws = null; };
        this.ws = ws;
        this.url = url;
        return;
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  onMessage(fn) {
    this.handlers.add(fn);
    return () => this.handlers.delete(fn);
  }

  send(obj) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj)); }

  startBattle(opts) {
    if (typeof opts === 'string' || (opts && !opts.playerTeam)) return this.send({ type: 'start', wild: opts }); // legado
    const { playerTeam, opponentTeam, playerHp, format, seed } = opts || {};
    this.send({ type: 'start', playerTeam, opponentTeam, playerHp, format, seed });
  }
  choose(choice) { this.send({ type: 'choose', choice }); }
  end() { this.send({ type: 'end' }); }
  healActive(amount) { this.send({ type: 'heal', amount }); return true; }
  passTurn() { this.send({ type: 'pass' }); return true; }
}
