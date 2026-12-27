// TC-S01-090..093: batalha real no Showdown com o formato do save, semente e log JSON (replay).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleSession } from '../../server/session.js';
import { FormatPolicyEngine } from '@aventura/core/format/FormatPolicyEngine.js';
import { makeTeamText } from '@aventura/core/data/wild.js';
import { showdownAdapter } from '../helpers.js';

const policy = new FormatPolicyEngine({ adapter: await showdownAdapter() });
const P1 = makeTeamText([{ species: 'Torchic', level: 8 }]);
const P2 = makeTeamText([{ species: 'Zigzagoon', level: 4 }]);

/** joga até o fim sempre com o 1º golpe/troca válida; devolve { lines, choices, tier } */
function play({ format, seed, playerTeam = P1, opponentTeam = P2 }) {
  return new Promise((resolve, reject) => {
    const lines = []; const choices = [];
    let done = false;
    const session = new BattleSession((m) => {
      if (done) return;
      if (m.type === 'error') { done = true; session.destroy(); reject(new Error(m.message)); return; }
      lines.push(...m.lines);
      if (m.lines.some((l) => l.startsWith('|win|') || l === '|tie')) { done = true; session.destroy(); resolve({ lines, choices }); return; }
      const r = m.request;
      if (!r || r.wait) return;
      if (choices.length > 200) { done = true; session.destroy(); reject(new Error('batalha longa demais')); return; }
      let c;
      if (r.forceSwitch) c = `switch ${r.side.pokemon.findIndex((p) => !p.active && !p.condition.endsWith('fnt')) + 1}`;
      else c = `move ${(r.active[0].moves.findIndex((mv) => !mv.disabled) + 1) || 1}`;
      choices.push(c);
      session.choose(c);
    });
    session.start({ playerTeam, opponentTeam, format, seed });
  });
}

test('TC-S01-090 AG simula na Gen 9 sem Team Preview', async () => {
  const { simFormat } = policy.battleRules('gen9anythinggoes');
  const r = await play({ format: simFormat, seed: [1, 2, 3, 4] });
  assert.ok(r.lines.includes('|gen|9'));
  assert.ok(!r.lines.some((l) => l.startsWith('|teampreview')));
  assert.ok(r.lines.some((l) => l.startsWith('|win|')));
});

test('TC-S01-091 formato do save vira as regras da batalha (NatDex Ubers)', async () => {
  const { simFormat } = policy.battleRules('gen9nationaldexubers');
  const r = await play({ format: simFormat, seed: [5, 6, 7, 8] });
  assert.ok(r.lines.some((l) => l === '|tier|[Gen 9] National Dex Ubers'));
  assert.ok(!r.lines.some((l) => l.startsWith('|teampreview')));
});

test('TC-S01-092 mesma semente + mesmas escolhas => mesma batalha (replay)', async () => {
  const fmt = policy.battleRules('gen9anythinggoes').simFormat;
  const strip = (ls) => ls.filter((l) => !l.startsWith('|t:|'));
  const a = await play({ format: fmt, seed: [9, 9, 9, 9] });
  const b = await play({ format: fmt, seed: [9, 9, 9, 9] });
  assert.deepEqual(strip(b.lines), strip(a.lines));
  assert.deepEqual(b.choices, a.choices);
});

test('TC-S01-093 formato inválido não derruba a batalha (cai no padrão)', async () => {
  const r = await play({ format: 'gen9formatoquenaoexiste', seed: [1, 1, 1, 1] });
  assert.ok(r.lines.some((l) => l.startsWith('|win|')));
});
