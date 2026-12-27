// TC-S01-020, TC-S01-021
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '@aventura/core/rng.js';

test('TC-S01-020 RNG é determinístico pela semente', () => {
  const a = new Rng(42); const b = new Rng(42);
  const sa = Array.from({ length: 50 }, () => a.next());
  const sb = Array.from({ length: 50 }, () => b.next());
  assert.deepEqual(sa, sb);
  assert.ok(sa.every((x) => x >= 0 && x < 1));
  const seed = new Rng(7).showdownSeed();
  assert.equal(seed.length, 4);
  assert.ok(seed.every((n) => Number.isInteger(n) && n >= 0 && n < 0x10000));
});

test('TC-S01-021 RNG de mundo e de batalha são independentes', async () => {
  const { state } = await import('@aventura/core/state/index.js');
  state.newGame('Torchic', 'A', { seeds: { world: 111, battle: 222 } });
  const battleSeq1 = [state.rng.battle.next(), state.rng.battle.next()];
  state.newGame('Torchic', 'A', { seeds: { world: 111, battle: 222 } });
  for (let i = 0; i < 100; i++) state.rng.world.next(); // muitos encontros rolados
  const battleSeq2 = [state.rng.battle.next(), state.rng.battle.next()];
  assert.deepEqual(battleSeq1, battleSeq2, 'rolar o mundo não pode mudar o fluxo de batalha');
});
