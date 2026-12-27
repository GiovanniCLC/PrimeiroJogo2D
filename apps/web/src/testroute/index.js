// ROTA DE TESTE (ADR-0010): abre o jogo direto numa run determinística, para testes automáticos.
//
//   http://127.0.0.1:3001/?teste                      seed padrão (20261227), motor automático
//   http://127.0.0.1:3001/?teste&seed=42&engine=local seed e motor fixos (o e2e usa engine=local)
//   ...&auto=1                                        roda o roteiro padrão sozinho (dá para assistir)
//   ...&3d=0                                          batalha 2D
//
// Isolamento: usa o slot TEST_SLOT (save-9), que o título não mostra; não grava configurações.
// API no navegador: window.__testRoute = { seed, engine, status, trace, run(script?), result }.
// O "trace" (posições, batalhas com hash do protocolo, estado final e RNG) é o que o e2e compara
// com o golden em tests/e2e/golden/. Mesma seed + mesmo motor + mesmo roteiro => mesmo trace.
import { input } from '../input.js';
import { state, TEST_SLOT } from '@aventura/core/state/index.js';
import { engine } from '@aventura/core/engine/index.js';
import { loadSim } from '@aventura/core/engine/local.js';
import { comparable } from '@aventura/core/battle/replay.js';
import { parseSeed, formatSeed, DEFAULT_TEST_SEED } from '@aventura/core/run/seed.js';
import { getMap } from '@aventura/core/data/registry.js';
import { DEFAULT_SCRIPT, ROUTE_VERSION } from './script.js';

export const TEST_MAP = 'rota_teste';
export const TEST_STARTER = 'Torchic';
export const TEST_NAME = 'TESTE';
const DIR = { U: 'up', D: 'down', L: 'left', R: 'right' };
const MAX_SETTLE_MS = 180000;

/** a URL pede a rota de teste? (?teste, ?teste=1 ou ?rota=teste) */
export function isTestRoute(search = globalThis.location?.search || '') {
  const q = new URLSearchParams(search);
  return q.has('teste') || q.get('rota') === 'teste';
}

export function testRouteConfig(search = globalThis.location?.search || '') {
  const q = new URLSearchParams(search);
  return {
    seed: parseSeed(q.get('seed')) ?? DEFAULT_TEST_SEED,
    auto: q.get('auto') === '1',
    battle3d: q.get('3d') !== '0',
  };
}

/** FNV-1a de 32 bits em hexadecimal (hash curto e estável do protocolo da batalha) */
export function fnv(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

/** Cria a run de teste e abre o mundo. Chamado pelo Boot no lugar do título. */
export function startTestRoute(scene, search) {
  const cfg = testRouteConfig(search);
  const map = getMap(TEST_MAP);
  // só em memória: não mexe nas configurações salvas do jogador
  Object.assign(state.settings, { textSpeed: 2, battle3d: cfg.battle3d, renderScale: state.settings.renderScale });
  state.newGame(TEST_STARTER, TEST_NAME, { slot: TEST_SLOT, runSeed: cfg.seed, runSeedMode: 'fixed' });
  state.player = { map: TEST_MAP, x: map.start.x, y: map.start.y, facing: 'up' };
  state.lastHeal = { map: TEST_MAP, x: map.start.x, y: map.start.y };
  state.save();
  const api = new TestRouteRunner(scene.game, cfg);
  window.__testRoute = api;
  scene.scene.start('Overworld');
  if (cfg.auto) scene.game.events.once('poststep', () => api.run().catch((e) => console.error('[rota de teste]', e)));
  return api;
}

class WhiteoutStop extends Error {}

export class TestRouteRunner {
  constructor(game, cfg) {
    this.game = game;
    this.seed = cfg.seed;
    this.status = 'pronto'; // pronto | rodando | ok | erro
    this.trace = null;
    this.result = null;
    this.battle = null;
  }

  get ow() { return this.game.scene.getScene('Overworld'); }
  active(k) { return this.game.scene.isActive(k); }
  frame() { return new Promise((r) => this.game.events.once('poststep', r)); }
  async frames(n) { for (let i = 0; i < n; i++) await this.frame(); }

  /** mundo parado esperando o jogador (sem batalha, menu, diálogo, passo ou transição) */
  idle() {
    const ow = this.ow;
    return this.active('Overworld') && !this.active('Battle') && !this.active('Menu')
      && !ow.moving && !ow.frozen && !ow.transitioning && !ow.dlg?.active;
  }

  pos() { const p = this.ow.player; return { x: p.gx, y: p.gy, facing: p.facing }; }

  async tap(b, hold = 2) { input.press(b); await this.frames(hold); input.release(b); await this.frame(); }

  /** observa batalhas (início/fim) para o trace */
  watch() {
    const b = this.active('Battle') ? globalThis.__battle : null;
    if (b && !this.battle) {
      this.battle = b;
      const d = b.data0 || {};
      this.events.push({ type: 'battle', kind: d.trainer ? 'trainer' : 'wild', foe: d.trainer ? { name: d.trainer.name, party: d.trainer.party } : d.wild, at: { x: state.player.x, y: state.player.y }, step: this.steps });
    } else if (!b && this.battle) {
      this.battle = null;
      const log = engine.lastLog;
      const ev = this.events.findLast((e) => e.type === 'battle');
      if (ev && log) Object.assign(ev, { result: log.result, engine: log.engine, seed: log.seed, turns: log.lines.filter((l) => l.startsWith('|turn|')).length, choices: log.choices.length, protocol: fnv(comparable(log.lines).join('\n')) });
    }
  }

  /**
   * Regra FIXA de batalha (determinística): LUTAR -> golpe de maior poder base (empate: o primeiro).
   * Navega pelo menu com o direcional, como um jogador. Devolve true se apertou algo.
   */
  async battleTurn(b) {
    const m = b.menu;
    if (!m || m.dead) return false;
    if (m.items[0]?.label === 'LUTAR') { await this.navigate(m, 0); await this.tap('a'); return true; }
    const moves = b.request?.active?.[0]?.moves || [];
    if (moves.length && m.items.length === moves.length && m.onBack) {
      const power = (mv) => (mv.disabled || mv.pp === 0 ? -1 : (this.dex?.moves.get(mv.move)?.basePower ?? 0));
      let best = 0;
      moves.forEach((mv, i) => { if (power(mv) > power(moves[best])) best = i; });
      await this.navigate(m, best);
      await this.tap('a');
      return true;
    }
    return false;
  }

  async navigate(m, target) {
    for (let guard = 0; m.index !== target && !m.dead && guard < 8; guard++) {
      const c = m.cols; const [r0, c0] = [Math.floor(m.index / c), m.index % c]; const [r1, c1] = [Math.floor(target / c), target % c];
      await this.tap(r1 > r0 ? 'down' : r1 < r0 ? 'up' : c1 > c0 ? 'right' : 'left');
    }
  }

  /** resolve o que aparecer (diálogo, batalha) até o mundo voltar a esperar o jogador */
  async settle() {
    const t0 = performance.now();
    await this.frames(2);
    while (!this.idle()) {
      if (performance.now() - t0 > MAX_SETTLE_MS) throw new Error('rota de teste: travou esperando o mundo voltar');
      this.watch();
      const b = this.active('Battle') ? globalThis.__battle : null;
      if (b && await this.battleTurn(b)) await this.frames(4);
      else if (b || this.ow.dlg?.active) { await this.tap('a'); await this.frames(4); } else await this.frame();
    }
    this.watch();
  }

  async face(letter) {
    const dir = DIR[letter];
    if (this.ow.player.facing !== dir) await this.tap(dir, 1);
    await this.frames(2);
    if (this.ow.player.facing !== dir) throw new Error(`rota de teste: não virou para ${dir}`);
  }

  async step(letter) {
    await this.face(letter);
    const p0 = this.pos();
    input.press(DIR[letter]);
    let n = 0;
    while (this.pos().x === p0.x && this.pos().y === p0.y) {
      await this.frame();
      if (++n > 90) { input.release(DIR[letter]); throw new Error(`rota de teste: passo ${letter} bloqueado em (${p0.x},${p0.y})`); }
    }
    input.release(DIR[letter]); // soltou assim que o passo começou: anda exatamente 1 tile
    while (this.ow.moving) await this.frame();
    this.steps++;
    await this.settle(); // encontro, treinador, etc.
    this.checkWhiteout();
  }

  /** perdeu uma batalha => o jogo leva ao último ponto de cura: a run termina aqui (fim normal, no trace) */
  checkWhiteout() {
    const last = this.events.findLast((e) => e.type === 'battle');
    if (last?.result === 'lose' && !last.whiteout) { last.whiteout = true; throw new WhiteoutStop(); }
  }

  async exec(cmd) {
    if (cmd.walk) { for (const tok of cmd.walk.trim().split(/\s+/)) for (let i = 0; i < Number(tok.slice(1) || 1); i++) await this.step(tok[0]); }
    else if (cmd.face) await this.face(cmd.face);
    else if (cmd.press) { await this.tap(cmd.press); await this.settle(); this.checkWhiteout(); }
    else if (cmd.save) state.save();
    if (cmd.mark) this.events.push({ type: 'mark', name: cmd.mark, ...this.pos(), step: this.steps });
  }

  snapshot() {
    return {
      runSeed: state.runSeed,
      rng: { world: state.rng.world.state >>> 0, battle: state.rng.battle.state >>> 0 },
      player: { ...state.player },
      party: state.party.map((m) => ({ species: m.species, level: m.level, exp: m.exp, hp: m.hp, status: m.status || null, moves: m.moves })),
      box: state.box.map((m) => ({ species: m.species, level: m.level })),
      bag: { ...state.bag }, money: state.money,
      flags: Object.keys(state.flags).filter((k) => state.flags[k]).sort(),
    };
  }

  /** roda o roteiro e devolve o trace (também fica em window.__testRoute.result) */
  async run(script = DEFAULT_SCRIPT) {
    if (this.status === 'rodando') throw new Error('já está rodando');
    this.status = 'rodando'; this.events = []; this.steps = 0;
    this.dex = (await loadSim()).Dex; // poder base dos golpes (regra fixa de batalha)
    const t0 = performance.now();
    try {
      while (!this.active('Overworld') || !this.ow.player) await this.frame();
      await this.settle();
      let ended = 'roteiro';
      try { for (const cmd of script) await this.exec(cmd); } catch (e) {
        if (!(e instanceof WhiteoutStop)) throw e;
        ended = 'whiteout';
        this.events.push({ type: 'mark', name: 'whiteout', ...this.pos(), step: this.steps });
      }
      await engine.warmup();
      this.trace = {
        route: TEST_MAP, routeVersion: ROUTE_VERSION, seed: this.seed, seedText: formatSeed(this.seed),
        engine: engine.mode, ended, steps: this.steps, events: this.events, final: this.snapshot(),
      };
      this.status = 'ok';
      this.result = { ok: true, ms: Math.round(performance.now() - t0), trace: this.trace };
    } catch (e) {
      this.status = 'erro';
      this.result = { ok: false, error: String(e?.message || e), events: this.events, at: this.ow?.player ? this.pos() : null };
    }
    console.log('[rota de teste]', JSON.stringify(this.result));
    return this.result;
  }
}
