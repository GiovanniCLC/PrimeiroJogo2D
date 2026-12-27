// Joga uma batalha completa contra a IA no simulador oficial (Node, sem navegador).
// Usa o protocolo novo ({ playerTeam, opponentTeam }) e o legado (nome de espécie).
import { BattleSession } from './session.js';
import { PARTY, WILD } from '@aventura/core/engine/teams.js';

function play(label, arg) {
  return new Promise((resolve, reject) => {
    let turns = 0;
    const sample = [];
    const session = new BattleSession((m) => {
      if (m.type === 'error') return fin(new Error(m.message));
      if (m.type !== 'chunk') return;
      if (sample.length < 12) sample.push(...m.lines);
      const win = m.lines.find((l) => l.startsWith('|win|'));
      if (win) return fin(null, `${label}: terminou (${win}) em ${turns} turnos`);
      const r = m.request;
      if (!r || r.wait) return;
      if (++turns > 300) return fin(new Error(label + ': passou de 300 turnos'));
      if (r.forceSwitch) {
        const i = r.side.pokemon.findIndex((p) => !p.active && !p.condition.endsWith('fnt'));
        session.choose(`switch ${i + 1}`);
      } else session.choose('move 1');
    });
    const timer = setTimeout(() => fin(new Error(label + ': timeout')), 20000);
    function fin(err, msg) {
      clearTimeout(timer);
      session.destroy();
      if (err) { console.log('FALHA -', err.message, '\n  ' + sample.join('\n  ')); reject(err); } else { console.log('OK -', msg); resolve(); }
    }
    session.start(arg);
  });
}

try {
  await play('novo protocolo', { playerTeam: PARTY, opponentTeam: WILD[process.argv[2] || 'Zigzagoon'] });
  await play('legado (string)', process.argv[2] || 'Zigzagoon');
  process.exit(0);
} catch { process.exit(1); }
