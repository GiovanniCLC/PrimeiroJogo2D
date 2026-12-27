// Log JSON por batalha (replay/depuração). Legível por humanos e IAs; sem dados sensíveis.
// Com `seed` + times + `choices` dá para reproduzir a batalha no Showdown (mesma versão do lock).
export const BATTLE_LOG_VERSION = 1;

export function createBattleLog({ format, simFormat, seed, playerTeam, opponentTeam, kind = 'wild', engine = 'unknown' }) {
  return {
    v: BATTLE_LOG_VERSION,
    id: `b-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    startedAt: Date.now(),
    endedAt: null,
    kind, engine, format, simFormat, seed,
    teams: { p1: playerTeam, p2: opponentTeam },
    choices: [],   // [{ turn, choice }]
    lines: [],     // protocolo do Showdown (sem |request|)
    result: null,  // 'win' | 'lose' | 'run' | 'caught' | 'error'
    invariants: [], // violações detectadas (deve ficar vazio)
  };
}

const MAX_LINES = 4000;
export function logLines(log, lines) {
  if (!log) return;
  for (const l of lines) { if (log.lines.length < MAX_LINES) log.lines.push(l); }
}

export function logChoice(log, choice) {
  if (!log) return;
  const turnLine = [...log.lines].reverse().find((l) => l.startsWith('|turn|'));
  log.choices.push({ turn: turnLine ? Number(turnLine.split('|')[2]) : 0, choice });
}

export function finishLog(log, result) {
  if (!log || log.endedAt) return log;
  log.endedAt = Date.now();
  log.result = result;
  return log;
}
