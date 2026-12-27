// Log de batalha -> páginas de texto por turno (para o "rever batalha" do menu). Headless.
import { parseLine, textFor } from './protocol.js';

/**
 * @returns {{ turns: Array<{ turn:number, texts:string[], hp:{ p1?:{name,cur,max}, p2?:{name,cur,max} } }>, winner: string|null }}
 */
export function logToTurns(log) {
  const trainer = log?.kind === 'trainer';
  const label = (side, name) => (side === 'p2' ? (trainer ? `O ${name} inimigo` : `O ${name} selvagem`) : name);
  const ctx = { label };
  const hp = {};
  const turns = [];
  let cur = { turn: 0, texts: [], hp: {} };
  let winner = null;
  const push = () => { cur.hp = JSON.parse(JSON.stringify(hp)); if (cur.texts.length || cur.turn === 0) turns.push(cur); };
  for (const line of log?.lines || []) {
    if (line.startsWith('|turn|')) { push(); cur = { turn: Number(line.split('|')[2]) || turns.length, texts: [], hp: {} }; continue; }
    const ev = parseLine(line);
    if (!ev) continue;
    if (ev.type === 'switch') {
      hp[ev.side] = { name: ev.name, cur: ev.cur, max: ev.max };
      cur.texts.push(ev.side === 'p1' ? `Vai, ${ev.name}!` : `${label('p2', ev.name)} apareceu!`);
      continue;
    }
    if (ev.type === 'hp' && hp[ev.side]) { hp[ev.side].cur = ev.cur; if (ev.max) hp[ev.side].max = ev.max; }
    if (ev.type === 'faint' && hp[ev.side]) hp[ev.side].cur = 0;
    if (ev.type === 'win') { winner = ev.winner; cur.texts.push(ev.winner === 'Voce' ? 'Você venceu!' : 'Você perdeu...'); continue; }
    if (ev.type === 'tie') { winner = 'tie'; cur.texts.push('Empate!'); continue; }
    const t = textFor(ev, ctx);
    if (t) cur.texts.push(t);
  }
  push();
  return { turns, winner };
}

export const RESULT_PT = { win: 'VITÓRIA', lose: 'DERROTA', run: 'FUGA', caught: 'CAPTURA', aborted: 'INTERROMPIDA', error: 'ERRO' };
