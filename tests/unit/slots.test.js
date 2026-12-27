// TC-S02-030..031: três saves no título.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state, saveKey } from '@aventura/core/state/index.js';
import { _resetMemory, rawGet } from '@aventura/core/state/storage.js';

test('TC-S02-030 save mais recente', async () => {
  _resetMemory();
  assert.equal(state.hasAnySave(), false);
  state.newGame('Torchic', 'UM', { slot: 'save-1' }); state.save();
  await new Promise((r) => setTimeout(r, 5));
  state.newGame('Mudkip', 'TRES', { slot: 'save-3' }); state.save();
  assert.equal(state.hasAnySave(), true);
  assert.equal(state.latestSlot(), 'save-3');
  assert.equal(state.peekSave('save-1').name, 'UM');
});

test('TC-S02-031 sobrescrever guarda cópia', () => {
  _resetMemory();
  state.newGame('Torchic', 'ANTIGO', { slot: 'save-2' }); state.save();
  const key = state.backupSlot('save-2', 'overwrite-new-game');
  assert.ok(key);
  state.newGame('Mudkip', 'NOVO', { slot: 'save-2' }); state.save();
  assert.equal(JSON.parse(rawGet(saveKey('save-2'))).playerName, 'NOVO');
  const b = JSON.parse(rawGet(key));
  assert.equal(b.playerName, 'ANTIGO');
  assert.equal(b.reason, 'overwrite-new-game');
});
