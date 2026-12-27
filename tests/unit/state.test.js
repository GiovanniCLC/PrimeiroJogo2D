// TC-S01-040..046: save por slot, formato por save, PC Box, invariantes, backup.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { state, LEGACY_SAVE_KEY, saveKey } from '@aventura/core/state/index.js';
import { rawSet, rawGet, _resetMemory } from '@aventura/core/state/storage.js';
import { policy } from '@aventura/core/format/index.js';
import { ROOT, showdownAdapter } from '../helpers.js';

const fresh = (slot = 'save-1') => { _resetMemory(); state.newGame('Torchic', 'TESTE', { slot }); };

test('TC-S01-040 todo save novo começa em AG', () => {
  fresh();
  assert.equal(state.format, 'gen9anythinggoes');
  state.save();
  assert.equal(JSON.parse(rawGet(saveKey('save-1'))).format, 'gen9anythinggoes');
});

test('TC-S01-041 captura com party cheia vai para a PC Box (nunca solta)', () => {
  fresh();
  for (let i = 0; i < 5; i++) assert.equal(state.addMon({ species: 'Zigzagoon', level: 3 }), 'party');
  assert.equal(state.party.length, 6);
  assert.equal(state.addMon({ species: 'Wurmple', level: 3 }), 'box');
  assert.equal(state.party.length, 6);
  assert.equal(state.box.length, 1);
  assert.equal(state.box[0].species, 'Wurmple');
  state.save();
  assert.ok(state.load('save-1'));
  assert.equal(state.box.length, 1, 'PC Box persiste no save');
});

test('TC-S01-042 HP sempre em [0, maxHP] ao salvar', () => {
  fresh();
  state.party[0].maxHp = 20; state.party[0].hp = 999;
  state.addMon({ species: 'Zigzagoon', level: 3 });
  state.party[1].maxHp = 15; state.party[1].hp = -4;
  state.save();
  const d = JSON.parse(rawGet(saveKey('save-1')));
  assert.equal(d.party[0].hp, 20);
  assert.equal(d.party[1].hp, 0);
  assert.deepEqual(state.checkInvariants(), []);
});

test('TC-S01-043 save antigo (gba-base-save-v1) abre no slot 1 com todos os dados', () => {
  _resetMemory();
  const v1 = fs.readFileSync(path.join(ROOT, 'tests/fixtures/save-v1.json'), 'utf8');
  rawSet(LEGACY_SAVE_KEY, v1);
  assert.ok(state.hasSave('save-1'));
  assert.ok(state.load('save-1'));
  assert.equal(state.playerName, 'ANA');
  assert.equal(state.party[0].nickname, 'Brasa');
  assert.equal(state.party[1].status, 'par');
  assert.equal(state.money, 820);
  assert.equal(state.format, 'gen9anythinggoes');
});

test('TC-S01-044 trocar formato vale só para aquele save (save-1 AG, save-2 NatDex Ubers)', async () => {
  policy.setAdapter(await showdownAdapter());
  _resetMemory();
  state.newGame('Torchic', 'UM', { slot: 'save-1' }); state.save();
  state.newGame('Mudkip', 'DOIS', { slot: 'save-2' }); state.save();
  const r = state.setFormat('gen9nationaldexubers', policy);
  assert.equal(r.ok, true);
  assert.equal(state.peekSave('save-2').format, 'gen9nationaldexubers');
  assert.equal(state.peekSave('save-1').format, 'gen9anythinggoes');
  assert.ok(state.load('save-1'));
  assert.equal(state.format, 'gen9anythinggoes');
});

test('TC-S01-045 troca de formato faz backup, audita Party+Box e não apaga nada', async () => {
  policy.setAdapter(await showdownAdapter());
  fresh();
  state.addMon({ species: 'Zigzagoon', level: 3 });
  for (let i = 0; i < 5; i++) state.addMon({ species: 'Wurmple', level: 3 }); // 1 vai para a Box
  state.save();
  const before = { party: state.party.length, box: state.box.length };
  const r = state.setFormat('gen9ou', policy);
  assert.ok(r.backupKey && rawGet(r.backupKey), 'backup gravado');
  assert.equal(JSON.parse(rawGet(r.backupKey)).format, 'gen9anythinggoes', 'backup guarda o estado anterior');
  assert.deepEqual({ party: state.party.length, box: state.box.length }, before, 'nada removido');
  for (const m of [...state.party, ...state.box]) {
    assert.equal(m.legality.format, 'gen9ou');
    assert.ok(['LEGAL', 'RESTRICTED', 'NEEDS_ADJUSTMENT'].includes(m.legality.status));
  }
  const zig = state.party.find((m) => m.species === 'Zigzagoon');
  assert.equal(zig.legality.status, 'RESTRICTED', 'Zigzagoon não existe na Gen 9');
  assert.equal(r.summary.LEGAL + r.summary.RESTRICTED + r.summary.NEEDS_ADJUSTMENT, before.party + before.box);
  assert.equal(state.formatHistory.at(-1).from, 'gen9anythinggoes');
});

test('TC-S01-046 backups ficam limitados aos 3 mais novos por slot', () => {
  fresh();
  for (let i = 0; i < 5; i++) { state.backup('t'); }
  assert.ok(state.listBackups().length <= 3);
});
