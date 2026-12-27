// TC-S01-050..056: FormatPolicyEngine (com o Showdown travado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FormatPolicyEngine, LEGAL, RESTRICTED, NEEDS_ADJUSTMENT, AG_SIM_FORMAT } from '@aventura/core/format/FormatPolicyEngine.js';
import { FORMATS, DEFAULT_FORMAT } from '@aventura/core/format/formats.js';
import { showdownAdapter } from '../helpers.js';

const engine = new FormatPolicyEngine({ adapter: await showdownAdapter() });
const mon = (species, moves = ['Tackle'], extra = {}) => ({ species, level: 50, moves, ability: '', ...extra });

test('TC-S01-050 AG libera tudo, inclusive Mega Rayquaza', () => {
  assert.equal(DEFAULT_FORMAT, 'gen9anythinggoes');
  for (const sp of ['Rayquaza-Mega', 'Zigzagoon', 'Mewtwo', 'Arceus']) {
    assert.equal(engine.auditMon('gen9anythinggoes', mon(sp)).status, LEGAL, sp);
  }
});

test('TC-S01-051 NatDex Ubers proíbe Mega Rayquaza (RESTRICTED) e aceita Zigzagoon', () => {
  assert.equal(engine.auditMon('gen9nationaldexubers', mon('Rayquaza-Mega', ['Dragon Ascent'])).status, RESTRICTED);
  assert.equal(engine.auditMon('gen9nationaldexubers', mon('Zigzagoon', ['Tackle'], { ability: 'Pickup' })).status, LEGAL);
});

test('TC-S01-052 golpe impossível => NEEDS_ADJUSTMENT (espécie continua permitida)', () => {
  const r = engine.auditMon('gen9nationaldex', mon('Torchic', ['Hydro Pump'], { ability: 'Blaze' }));
  assert.equal(r.status, NEEDS_ADJUSTMENT);
  assert.ok(r.problems.length > 0);
});

test('TC-S01-053 spawns 2D filtram espécies proibidas e nunca ficam vazios', () => {
  const table = [{ species: 'Zigzagoon', min: 2, max: 3 }, { species: 'Mewtwo', min: 5, max: 5 }, { species: 'Pikachu', min: 3, max: 4 }];
  const r = engine.filterSpawns('gen9ou', table);
  assert.deepEqual(r.entries.map((e) => e.species), ['Pikachu']);
  assert.deepEqual(r.removed.sort(), ['Mewtwo', 'Zigzagoon']);
  const all = engine.filterSpawns('gen9ou', [{ species: 'Zigzagoon', min: 2, max: 3 }]);
  assert.equal(all.fallback, true);
  assert.equal(all.entries.length, 1, 'sem espécie válida: mantém a tabela original (sem softlock)');
  assert.equal(engine.filterSpawns('gen9anythinggoes', table).entries.length, 3);
});

test('TC-S01-054 time de NPC respeita o formato e mantém pelo menos 1 Pokémon', () => {
  const party = [{ species: 'Mewtwo', level: 50 }, { species: 'Pikachu', level: 10 }];
  assert.deepEqual(engine.adjustTrainerParty('gen9ou', party).party.map((p) => p.species), ['Pikachu']);
  assert.equal(engine.adjustTrainerParty('gen9ou', [{ species: 'Mewtwo', level: 50 }]).party.length, 1);
});

test('TC-S01-055 regras de batalha: id de simulação sem Team Preview', () => {
  assert.equal(engine.battleRules('gen9anythinggoes').simFormat, AG_SIM_FORMAT);
  assert.equal(engine.battleRules('gen9nationaldexubers').simFormat, 'gen9nationaldexubers@@@!Team Preview');
  assert.equal(engine.battleRules('gen3ou').simFormat, 'gen3ou', 'Gen 3 não tem Team Preview');
});

test('TC-S01-056 todo formato da lista existe na versão travada do Showdown', () => {
  for (const f of FORMATS) assert.ok(engine.adapter.formatExists(f.id), f.id);
});
