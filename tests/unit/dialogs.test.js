// TC-S04-040..044: falas separadas em packages/data-json/vanilla/dialogs.json (ADR-0011).
import test from 'node:test';
import assert from 'node:assert/strict';
import { say, line, hasDialog, applyMapDialogs, DIALOGS } from '@aventura/core/data/dialogs.js';
import { MAPS, buildGameData } from '@aventura/core/data/registry.js';
import { RAW_FILES, SCHEMAS, validate } from '@aventura/data-json';

test('TC-S04-040 say/line: chave, variáveis e chave faltando', () => {
  assert.deepEqual(say('mundo.item_recebido', { item: 'Poção' }), ['Você recebeu Poção!']);
  assert.equal(line('historia.escolher_inicial', { especie: 'Torchic', tipo: 'Fogo' }), 'Escolher Torchic, o Pokémon de Fogo?');
  assert.deepEqual(say('nao.existe'), ['[nao.existe]'], 'nunca quebra o jogo');
  assert.deepEqual(say('mundo.item_recebido'), ['Você recebeu {item}!'], 'variável sem valor fica visível');
  assert.ok(hasDialog('historia.intro') && !hasDialog('historia.x'));
});

test('TC-S04-041 dialogs.json passa no schema e os mapas não têm mais falas', () => {
  assert.deepEqual(validate(RAW_FILES['vanilla/dialogs.json'], SCHEMAS.dialogs), []);
  for (const [file, m] of Object.entries(RAW_FILES)) {
    if (!file.startsWith('vanilla/maps/')) continue;
    for (const n of m.npcs || []) { assert.equal(n.dialog, undefined, `${file} ${n.id}`); assert.equal(n.flagDialog?.dialog, undefined, `${file} ${n.id}`); }
    for (const s of m.signs || []) assert.equal(s.text, undefined, `${file} placa`);
  }
});

test('TC-S04-042 no jogo, todo NPC e toda placa recebem a fala do dialogs.json', () => {
  for (const m of Object.values(MAPS)) {
    for (const n of m.npcs || []) {
      assert.ok(n.dialog?.length, `${m.id}.${n.id} sem fala`);
      if (n.flagDialog) assert.ok(n.flagDialog.dialog?.length, `${m.id}.${n.id} sem fala "depois"`);
    }
    for (const s of m.signs || []) assert.ok(s.text?.length, `${m.id} placa ${s.x},${s.y} sem texto`);
  }
  assert.deepEqual(MAPS.rota_teste.npcs.find((n) => n.id === 'teste_cura').dialog, DIALOGS.mapas.rota_teste.npcs.teste_cura.fala);
});

test('TC-S04-043 applyMapDialogs não altera os mapas originais', () => {
  const maps = { a: { id: 'a', npcs: [{ id: 'x', flagDialog: { flag: 'f' } }], signs: [{ x: 1, y: 2 }] } };
  const out = applyMapDialogs(maps, { a: { npcs: { x: { fala: ['oi'], depois: ['tchau'] } }, placas: { '1,2': ['placa'] } } });
  assert.deepEqual(out.a.npcs[0].dialog, ['oi']);
  assert.deepEqual(out.a.npcs[0].flagDialog, { flag: 'f', dialog: ['tchau'] });
  assert.deepEqual(out.a.signs[0].text, ['placa']);
  assert.equal(maps.a.npcs[0].dialog, undefined);
});

test('TC-S04-044 mod pode trocar uma fala só (override.dialogs)', () => {
  const mod = { manifest: { id: 'falas', version: '1.0.0', name: 'Falas', priority: 0 }, override: { dialogs: { mundo: { cura_pronto: ['Curado!'] }, mapas: { rota_teste: { npcs: { teste_menino: { fala: ['Fala nova.'] } } } } } } };
  const d = buildGameData({ mods: [mod] });
  assert.deepEqual(d.warnings, []);
  assert.deepEqual(d.dialogs.mundo.cura_pronto, ['Curado!']);
  assert.ok(d.dialogs.mundo.derrota.length, 'as outras falas continuam');
  assert.deepEqual(d.maps.rota_teste.npcs.find((n) => n.id === 'teste_menino').dialog, ['Fala nova.']);
});
