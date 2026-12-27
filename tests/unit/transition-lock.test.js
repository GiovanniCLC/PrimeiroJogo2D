// TC-S01-080
import test from 'node:test';
import assert from 'node:assert/strict';
import { TransitionLock } from '@aventura/core/battle/transition-lock.js';

test('TC-S01-080 trava 2D<->batalha impede transição dupla', () => {
  const l = new TransitionLock();
  assert.equal(l.acquire('overworld->battle'), true);
  assert.equal(l.acquire('overworld->battle'), false, 'segundo encontro no mesmo passo é ignorado');
  assert.equal(l.release('outro'), false, 'só o dono libera');
  assert.equal(l.release(), true);
  assert.equal(l.locked, false);
  assert.equal(l.acquire('x'), true);
  assert.equal(l.reset(), 'x');
});
