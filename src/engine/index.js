// Engine de batalha com 2 backends e a mesma API (ver docs/CONTRACT.md):
//   WsEngine    -> servidor Node com Showdown oficial (mesma origem em /ws, ?ws=, ou :3001)
//   LocalEngine -> @pkmn/sim rodando no navegador (funciona em hospedagem estática)
// Seleção automática: WS primeiro, local como fallback. `?engine=local|ws` força.
import { WsEngine, wsCandidates } from './ws.js';
import { LocalEngine } from './local.js';

const forced = (() => {
  try { return new URLSearchParams(globalThis.location?.search || '').get('engine'); } catch { return null; }
})();

class Engine {
  constructor() {
    this.backend = null;     // WsEngine | LocalEngine
    this.handlers = new Set();
    this.offBackend = null;
    this.connecting = null;
    // contadores de depuração/testes e2e (window.__engine)
    this.debug = { chunks: 0, requests: 0, chooses: 0, lastRequest: null, lastLines: [] };
    this.onMessage((m) => {
      if (m?.type !== 'chunk') return;
      this.debug.chunks++;
      this.debug.lastLines = m.lines || [];
      if (m.request) { this.debug.requests++; this.debug.lastRequest = m.request; }
    });
  }

  /** 'ws' | 'local' | null (antes do connect) */
  get mode() { return this.backend?.name || null; }
  get canPass() { return !!this.backend?.canPass; }

  connect() {
    if (this.backend && (this.backend.name === 'local' || this.backend.ws?.readyState === 1)) return Promise.resolve();
    this.connecting ||= this._connect().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  async _connect() {
    if (forced !== 'local') {
      const ws = this.backend?.name === 'ws' ? this.backend : new WsEngine(wsCandidates());
      try {
        await ws.connect();
        this._use(ws);
        return;
      } catch (e) {
        if (forced === 'ws') throw new Error('servidor offline');
      }
    }
    const local = this.backend?.name === 'local' ? this.backend : new LocalEngine();
    try {
      await local.connect();
    } catch (e) {
      throw new Error('não foi possível iniciar o simulador local: ' + (e?.message || e));
    }
    this._use(local);
  }

  _use(b) {
    if (this.backend !== b) {
      this.offBackend?.();
      this.backend = b;
      this.offBackend = b.onMessage((m) => this.handlers.forEach((h) => h(m)));
    }
  }

  onMessage(fn) {
    this.handlers.add(fn);
    return () => this.handlers.delete(fn);
  }

  startBattle(opts) { this.backend?.startBattle(opts); }
  choose(choice) {
    if (typeof choice === 'string' && /^(move [1-4]|switch [1-6])$/.test(choice)) { this.debug.chooses++; this.backend?.choose(choice); }
  }
  end() { this.backend?.end(); }
  healActive(amount) { return this.backend?.healActive(amount) ?? false; }
  passTurn() { return this.backend?.passTurn() ?? false; }
}

export const engine = new Engine();
if (typeof window !== 'undefined') window.__engine = engine;
