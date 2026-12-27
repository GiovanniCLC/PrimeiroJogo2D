// TC-S02-020..021: desfazer a troca de formato (restaurar backup) e desfazer o desfazer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '@aventura/core/state/index.js';
import { _resetMemory } from '@aventura/core/state/storage.js';

test('TC-S02-020 restaurar o backup da troca volta formato e progresso', () => {
  _resetMemory();
  state.newGame('Torchic', 'UNDO', { slot: 'save-1' });
  state.money = 500;
  const ch = state.setFormat('gen9nationaldexubers', null);
  assert.ok(ch.ok);
  state.money = 9999; state.save();
  const u = state.undoableFormatChange();
  assert.equal(u.backupKey, ch.backupKey);
  const r = state.restoreBackup(u.backupKey);
  assert.ok(r.ok);
  assert.equal(state.format, 'gen9anythinggoes');
  assert.equal(state.money, 500);
  assert.ok(r.undoKey);
  assert.equal(state.undoableFormatChange(), null, 'não oferece desfazer de novo a mesma troca');
});

test('TC-S02-021 desfazer o desfazer', () => {
  _resetMemory();
  state.newGame('Torchic', 'UNDO', { slot: 'save-1' });
  state.setFormat('gen9nationaldexubers', null);
  state.money = 1234; state.save();
  const r = state.restoreBackup(state.undoableFormatChange().backupKey);
  const back = state.restoreBackup(r.undoKey);
  assert.ok(back.ok);
  assert.equal(state.format, 'gen9nationaldexubers');
  assert.equal(state.money, 1234);
});
