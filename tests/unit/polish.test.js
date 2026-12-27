// TC-S04-001/003: acabamento da Sprint 4 — textos da batalha e pré-carregamento do simulador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { textFor } from '@aventura/core/battle/protocol.js';

const ctx = { label: (side, name) => (side === 'p1' ? name : side === 'p2' ? `O ${name} selvagem` : '') };

test('TC-S04-001 textos com "de" + artigo usam contração ("do Zigzagoon", nunca "de o")', () => {
  const down = textFor({ type: 'boost', side: 'p2', name: 'Zigzagoon', stat: 'atk', amount: 1, up: false }, ctx);
  assert.equal(down, 'Ataque do Zigzagoon selvagem diminuiu!');
  const mine = textFor({ type: 'boost', side: 'p1', name: 'Torchic', stat: 'def', amount: 2, up: true }, ctx);
  assert.match(mine, /^Defesa de Torchic aumentou bastante!$/);
  assert.equal(textFor({ type: 'note', kind: 'miss', side: 'p2', name: 'Zigzagoon' }, ctx), 'O ataque do Zigzagoon selvagem errou!');
  assert.equal(textFor({ type: 'note', kind: 'miss', side: 'p1', name: 'Torchic' }, ctx), 'O ataque de Torchic errou!');
  for (const t of [down, mine]) assert.doesNotMatch(t, /\bde o\b|\bde a\b/i);
});

test('TC-S04-003 engine.warmup prepara o simulador em segundo plano e não repete o trabalho', async () => {
  const { engine } = await import('@aventura/core/engine/index.js');
  const p1 = engine.warmup();
  assert.equal(engine.warmup(), p1, 'mesma promessa');
  const mode = await p1;
  assert.ok(mode === 'local' || mode === 'ws', `modo ${mode}`);
  assert.equal(engine.mode, mode);
});
