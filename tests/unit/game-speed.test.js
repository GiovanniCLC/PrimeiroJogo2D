// US-026: velocidade do jogo pedida pelo RetroHub (apps/web/src/speed.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { speedFromMessage, installGameSpeed, GAME_SPEEDS } from '../../apps/web/src/speed.js';

test('TC-S04-096 mensagem de velocidade: só do iframe pai, só 1/2/4/8/16', () => {
  const parent = {};
  const msg = (data, source = parent) => ({ source, data });
  assert.deepEqual(GAME_SPEEDS, [1, 2, 4, 8, 16]);
  for (const k of GAME_SPEEDS) assert.equal(speedFromMessage(msg({ type: 'retrohub:speed', speed: k }), parent), k);
  assert.equal(speedFromMessage(msg({ type: 'retrohub:speed', speed: 3 }), parent), null, 'valor fora da barra');
  assert.equal(speedFromMessage(msg({ type: 'retrohub:speed', speed: 1e9 }), parent), null);
  assert.equal(speedFromMessage(msg({ type: 'outra', speed: 2 }), parent), null);
  assert.equal(speedFromMessage(msg({ type: 'retrohub:speed', speed: 2 }, {}), parent), null, 'outra janela');
  assert.equal(speedFromMessage(msg({ type: 'retrohub:speed', speed: 2 }), null), null, 'jogo fora de iframe');
  assert.equal(speedFromMessage(msg('retrohub:speed'), parent), null);
});

test('TC-S04-097 velocidade k = k passos de lógica por quadro, um desenho só; 1x não muda nada', () => {
  const calls = [];
  const game = {
    isPaused: false, pendingDestroy: false,
    scene: { update: (t, d) => calls.push(['update', t, d]) },
    step(t, d) { calls.push(['step', t, d]); },
  };
  let polls = 0, ends = 0;
  const speed = installGameSpeed(game, { before: () => polls++, after: () => ends++ });
  game.step(1000, 16);
  assert.deepEqual(calls, [['step', 1000, 16]], '1x = só o passo normal');
  assert.equal(speed.set(4), 4);
  assert.equal(speed.set(5), 4, 'valor inválido é ignorado');
  calls.length = 0;
  game.step(2000, 16);
  assert.deepEqual(calls, [['update', 1952, 16], ['update', 1968, 16], ['update', 1984, 16], ['step', 2000, 16]]);
  assert.equal(polls, 3); assert.equal(ends, 3);
  game.isPaused = true; calls.length = 0;
  game.step(3000, 16);
  assert.deepEqual(calls, [['step', 3000, 16]], 'pausado: nada extra');
});
