// TC-S01-094: log JSON por batalha via Engine (backend local @pkmn/sim) + invariante de HP.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from '@aventura/core/engine/index.js';
import { state } from '@aventura/core/state/index.js';
import { _resetMemory } from '@aventura/core/state/storage.js';
import { policy } from '@aventura/core/format/index.js';
import { makeTeamText } from '@aventura/core/data/wild.js';
import { checkHp } from '@aventura/core/battle/invariants.js';

test('TC-S01-094 cada batalha gera um log JSON com formato, semente, escolhas e resultado', async () => {
  _resetMemory();
  state.newGame('Torchic', 'LOG', { seeds: { world: 1, battle: 2 } });
  await engine.connect(); // sem servidor no Node => backend local
  assert.equal(engine.mode, 'local');
  const rules = policy.battleRules(state.format);
  const seed = state.rng.battle.showdownSeed();
  let request = null; let won = false; let hpViolations = [];
  const off = engine.onMessage((m) => {
    if (m.type !== 'chunk') return;
    if (m.lines.some((l) => l.startsWith('|win|'))) won = true;
    if (m.request) {
      request = m.request;
      for (const p of m.request.side.pokemon) {
        const [cur, max] = p.condition.split(' ')[0].split('/').map(Number);
        hpViolations.push(...checkHp({ species: p.ident, hp: cur, maxHp: max ?? cur }));
      }
    }
  });
  engine.startBattle({
    playerTeam: state.partyTeamText(), opponentTeam: makeTeamText([{ species: 'Wurmple', level: 2 }]),
    format: rules.simFormat, seed, meta: { format: rules.format, kind: 'wild' },
  });
  for (let i = 0; i < 60 && !won; i++) {
    await new Promise((r) => setTimeout(r, 40));
    if (request && !request.wait && request.active) { const req = request; request = null; engine.choose(`move ${(req.active[0].moves.findIndex((mv) => mv.id === 'scratch') + 1) || 1}`); }
  }
  off();
  const log = engine.finishLog(won ? 'win' : 'lose');
  engine.end();
  assert.ok(won, 'batalha terminou');
  assert.equal(log.v, 1);
  assert.equal(log.format, 'gen9anythinggoes');
  assert.equal(log.simFormat, rules.simFormat);
  assert.deepEqual(log.seed, seed);
  assert.ok(log.choices.length >= 1 && log.choices.every((c) => /^move [1-4]$/.test(c.choice)));
  assert.ok(log.lines.some((l) => l.startsWith('|win|')));
  assert.equal(log.result, 'win');
  assert.ok(JSON.parse(JSON.stringify(log)), 'log é JSON puro');
  assert.deepEqual(hpViolations, [], 'HP sempre em [0, maxHP]');
  state.recordBattleLog(log);
  assert.equal(state.battleLogs().at(-1).id, log.id);
  assert.equal(engine.finishLog('win'), null, 'sem batalha aberta não reaproveita log antigo');
});
