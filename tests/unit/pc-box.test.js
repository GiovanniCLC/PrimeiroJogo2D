// TC-S02-001..004: PC Box (guardar/sacar) sem perder Pokémon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '@aventura/core/state/index.js';
import { _resetMemory } from '@aventura/core/state/storage.js';

const fresh = () => { _resetMemory(); state.newGame('Torchic', 'PC', { slot: 'save-1' }); };

test('TC-S02-001 guardar e sacar', () => {
  fresh();
  state.addMon({ species: 'Zigzagoon', level: 3 });
  assert.deepEqual(state.depositMon(1), { ok: true });
  assert.deepEqual(state.party.map((m) => m.species), ['Torchic']);
  assert.deepEqual(state.box.map((m) => m.species), ['Zigzagoon']);
  assert.deepEqual(state.withdrawMon(0), { ok: true });
  assert.deepEqual(state.party.map((m) => m.species), ['Torchic', 'Zigzagoon']);
  assert.equal(state.box.length, 0);
});

test('TC-S02-002 não deixa a equipe vazia nem só com desmaiados', () => {
  fresh();
  assert.equal(state.depositMon(0).ok, false);
  assert.equal(state.party.length, 1);
  state.addMon({ species: 'Zigzagoon', level: 3 });
  state.party[1].hp = 0;
  const r = state.depositMon(0); // sobraria só o desmaiado
  assert.equal(r.ok, false);
  assert.match(r.reason, /lutar/);
  assert.equal(state.depositMon(1).ok, true, 'guardar o desmaiado pode');
});

test('TC-S02-003 sacar com equipe cheia é recusado', () => {
  fresh();
  for (let i = 0; i < 5; i++) state.addMon({ species: 'Zigzagoon', level: 3 });
  assert.equal(state.addMon({ species: 'Wurmple', level: 3 }), 'box');
  assert.equal(state.withdrawMon(0).ok, false);
  assert.equal(state.box.length, 1);
});

test('TC-S02-004 caixa persiste no save', () => {
  fresh();
  state.addMon({ species: 'Zigzagoon', level: 3 });
  state.depositMon(1);
  state.save();
  state.newGame('Mudkip', 'OUTRO', { slot: 'save-2' });
  assert.ok(state.load('save-1'));
  assert.deepEqual(state.box.map((m) => m.species), ['Zigzagoon']);
});
