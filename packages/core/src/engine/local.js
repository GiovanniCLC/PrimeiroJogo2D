// Backend LOCAL: roda o simulador (@pkmn/sim) dentro do navegador (ou do Node, nos testes).
import { BattleCore } from './core.js';

let simPromise = null;
/** Carrega o @pkmn/sim (chunk separado). Também usado pelo FormatPolicyEngine no navegador. */
export function loadSim() {
  // import dinâmico => o simulador vira um chunk separado (code-splitting)
  simPromise ||= import('@pkmn/sim').then((m) => ({
    BattleStream: m.BattleStreams.BattleStream,
    getPlayerStreams: m.BattleStreams.getPlayerStreams,
    Teams: m.Teams,
    RandomPlayerAI: m.RandomPlayerAI,
    Dex: m.Dex,
    TeamValidator: m.TeamValidator,
  }));
  return simPromise;
}

export class LocalEngine {
  constructor() {
    this.name = 'local';
    this.canPass = true;
    this.handlers = new Set();
    this.core = null;
    this.sim = null;
  }

  async connect() {
    this.sim = await loadSim();
  }

  onMessage(fn) {
    this.handlers.add(fn);
    return () => this.handlers.delete(fn);
  }

  emit(msg) { this.handlers.forEach((h) => h(msg)); }

  startBattle(opts) {
    this.core?.destroy();
    const core = new BattleCore((m) => { if (this.core === core) this.emit(m); }, this.sim);
    this.core = core;
    core.start(opts);
  }

  choose(choice) { this.core?.choose(choice); }
  end() { this.core?.destroy(); this.core = null; }
  healActive(amount) { return this.core?.healActive(amount) ?? false; }
  passTurn() { return this.core?.passTurn() ?? false; }
}
