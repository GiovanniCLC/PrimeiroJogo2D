// Replay de batalha a partir do log JSON (ADR-0005): mesma versão do Showdown + mesma semente +
// mesmas escolhas/ações => mesmas linhas do protocolo. Headless: o simulador chega por injeção.
import { BattleCore } from '../engine/core.js';

/** linhas comparáveis (sem carimbo de tempo, que muda a cada execução) */
export const comparable = (lines) => (lines || []).filter((l) => !l.startsWith('|t:|'));

/**
 * Reexecuta um log. `sim` = { BattleStream, getPlayerStreams, Teams, RandomPlayerAI, Dex? }.
 * Resolve com { lines, winner, ended, used, matches, firstDiff }.
 *   matches: as linhas geradas batem com as do log (até onde o log foi gravado)
 *   firstDiff: índice da 1ª linha diferente (ou -1)
 */
export function replayLog(log, sim, { timeoutMs = 20000 } = {}) {
  if (!log?.teams?.p1 || !log?.teams?.p2) return Promise.reject(new Error('log sem times'));
  const queue = (log.choices || []).slice();
  const lines = [];
  let used = 0;
  return new Promise((resolve, reject) => {
    let done = false;
    let core = null;
    const finish = (winner, ended) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      core?.destroy();
      const want = comparable(log.lines);
      const got = comparable(lines);
      let firstDiff = -1;
      for (let i = 0; i < want.length; i++) if (want[i] !== got[i]) { firstDiff = i; break; }
      resolve({ lines, winner, ended, used, matches: firstDiff === -1, firstDiff });
    };
    const timer = setTimeout(() => finish(null, false), timeoutMs);
    core = new BattleCore((m) => {
      if (done) return;
      if (m.type === 'error') { done = true; clearTimeout(timer); core?.destroy(); reject(new Error(m.message)); return; }
      lines.push(...(m.lines || []));
      const win = (m.lines || []).find((l) => l.startsWith('|win|') || l === '|tie');
      if (win) { finish(win === '|tie' ? 'tie' : win.split('|')[2], true); return; }
      const r = m.request;
      if (!r || r.wait) return;
      const next = queue.shift();
      if (!next) { finish(null, false); return; } // o jogo terminou fora do simulador (fuga/captura)
      used++;
      if (next.action === 'heal') core.healActive(next.amount);
      else if (next.action === 'pass') core.passTurn();
      else core.choose(next.choice);
    }, sim);
    core.start({
      playerTeam: log.teams.p1, opponentTeam: log.teams.p2,
      playerHp: Array.isArray(log.playerHp) ? log.playerHp : undefined,
      format: log.simFormat || undefined, seed: log.seed || undefined,
    });
  });
}
