// TC-S02-010..012: ajuste de Pokémon "AJUSTAR" ao formato do save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '@aventura/core/state/index.js';
import { _resetMemory } from '@aventura/core/state/storage.js';
import { FormatPolicyEngine, LEGAL, RESTRICTED } from '@aventura/core/format/FormatPolicyEngine.js';
import { showdownAdapter } from '../helpers.js';

const policy = new FormatPolicyEngine({ adapter: await showdownAdapter() });
const bad = () => ({ species: 'Torchic', level: 10, ability: 'Levitate', moves: ['Scratch', 'Hydro Pump', 'Ember'] });

test('TC-S02-010 proposta de ajuste troca só o inválido', () => {
  const s = policy.suggestAdjustment('gen3ou', bad(), ['Peck', 'Ember', 'Focus Energy', 'Growl']);
  assert.equal(s.status, LEGAL);
  assert.equal(s.ability, 'Blaze');
  assert.ok(!s.moves.includes('Hydro Pump'));
  assert.ok(s.moves.includes('Scratch') && s.moves.includes('Ember'), 'golpes válidos ficam');
  assert.equal(s.moves.length, 3);
  assert.deepEqual(policy.auditMon('gen3ou', { ...bad(), ability: s.ability, moves: s.moves }).problems, []);
});

test('TC-S02-011 ajustar aplica, faz backup e marca LEGAL', () => {
  _resetMemory();
  state.newGame('Torchic', 'AJ', { slot: 'save-1' });
  Object.assign(state.party[0], bad());
  state.format = 'gen3ou';
  const before = state.listBackups().length;
  const r = state.adjustMon('party', 0, policy);
  assert.equal(r.ok, true);
  assert.ok(r.backupKey);
  assert.equal(state.listBackups().length, before + 1);
  const m = state.party[0];
  assert.equal(m.species, 'Torchic'); assert.equal(m.level, 10);
  assert.equal(m.legality.status, LEGAL);
  assert.equal(m.legality.format, 'gen3ou');
});

test('TC-S02-012 RESTRITO não muda', () => {
  _resetMemory();
  state.newGame('Torchic', 'AJ', { slot: 'save-1' });
  state.addMon({ species: 'Mewtwo', level: 70 });
  state.format = 'gen9ou';
  const moves = [...state.party[1].moves];
  const r = state.adjustMon('party', 1, policy);
  assert.equal(r.ok, false);
  assert.equal(r.status, RESTRICTED);
  assert.deepEqual(state.party[1].moves, moves);
});
