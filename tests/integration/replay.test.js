// TC-S02-040..042: replay a partir do log JSON (Showdown travado + semente + escolhas + ações do jogo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleSession, SIM } from '../../server/session.js';
import { createBattleLog, logLines, logChoice, logAction, finishLog } from '@aventura/core/battle/log.js';
import { replayLog } from '@aventura/core/battle/replay.js';
import { logToTurns } from '@aventura/core/battle/replay-text.js';
import { makeTeamText } from '@aventura/core/data/wild.js';
import { policy } from '@aventura/core/format/index.js';

/** grava uma batalha como o jogo grava (Engine), usando poção e "passar turno" uma vez */
function record() {
  const playerTeam = makeTeamText([{ species: 'Torchic', level: 9 }]);
  const opponentTeam = makeTeamText([{ species: 'Poochyena', level: 7 }]);
  const log = createBattleLog({
    format: 'gen9anythinggoes', simFormat: policy.battleRules('gen9anythinggoes').simFormat,
    seed: [11, 22, 33, 44], playerTeam, opponentTeam, playerHp: [{ hp: 20, status: null }], kind: 'wild', engine: 'test',
  });
  return new Promise((resolve, reject) => {
    let healed = false; let passNext = false; let done = false;
    const s = new BattleSession((m) => {
      if (done) return;
      if (m.type === 'error') { done = true; reject(new Error(m.message)); return; }
      logLines(log, m.lines);
      if (m.lines.some((l) => l.startsWith('|win|'))) { done = true; s.destroy(); resolve(finishLog(log, m.lines.some((l) => l === '|win|Voce') ? 'win' : 'lose')); return; }
      const r = m.request;
      if (!r || r.wait) return;
      if (log.choices.length > 120) { done = true; s.destroy(); reject(new Error('longa demais')); return; }
      if (passNext) { passNext = false; if (s.passTurn()) { logAction(log, 'pass'); return; } }
      const me = r.side.pokemon[0];
      const [cur, max] = me.condition.split(' ')[0].split('/').map(Number);
      if (!healed && cur < max && cur > 0 && !r.forceSwitch) {
        healed = true;
        if (s.healActive(10)) { logAction(log, 'heal', { amount: 10 }); passNext = true; return; }
      }
      const c = r.forceSwitch ? 'switch 1' : `move ${(r.active[0].moves.findIndex((mv) => !mv.disabled) + 1) || 1}`;
      logChoice(log, c);
      s.choose(c);
    });
    s.start({ playerTeam, opponentTeam, playerHp: log.playerHp, format: log.simFormat, seed: log.seed });
  });
}

const original = await record();

test('TC-S02-040 replay bate com a batalha original', async () => {
  assert.ok(original.choices.some((c) => c.action === 'heal'), 'o log tem a poção');
  assert.ok(original.choices.some((c) => c.action === 'pass'), 'o log tem o turno passado');
  const r = await replayLog(original, SIM);
  assert.equal(r.matches, true, `1ª diferença na linha ${r.firstDiff}`);
  assert.equal(r.ended, true);
  assert.equal(r.used, original.choices.length);
});

test('TC-S02-041 log vira texto por turno', () => {
  const { turns, winner } = logToTurns(original);
  assert.ok(turns.length >= 2);
  assert.ok(turns[0].texts.some((t) => t.startsWith('Vai, Torchic')));
  assert.ok(turns.some((t) => t.texts.some((x) => x.includes('usou'))));
  assert.equal(winner, original.result === 'win' ? 'Voce' : winner);
  assert.ok(turns.at(-1).texts.some((t) => /Você (venceu|perdeu)/.test(t)));
});

test('TC-S02-042 log adulterado é detectado', async () => {
  const fake = JSON.parse(JSON.stringify(original));
  const i = fake.choices.findIndex((c) => c.choice === 'move 1');
  fake.choices[i] = { ...fake.choices[i], choice: 'move 2' };
  const r = await replayLog(fake, SIM);
  assert.equal(r.matches, false);
  assert.ok(r.firstDiff >= 0);
});
