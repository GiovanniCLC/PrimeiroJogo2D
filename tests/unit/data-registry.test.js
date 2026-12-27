// TC-S01-060..064: dados JSON, schemas e precedência de mods.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildGameData, validateGameData, deepMerge } from '@aventura/core/data/registry.js';
import { VANILLA, BASE_SHOWDOWN, RAW_FILES, SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { ROOT } from '../helpers.js';

const schemaFor = (file) => (file.includes('/maps/') ? SCHEMAS.map : SCHEMAS[file.split('/').pop().replace('.json', '')]);

test('TC-S01-060 todo JSON vanilla passa no seu schema', () => {
  for (const [file, data] of Object.entries(RAW_FILES)) {
    const errs = validate(data, schemaFor(file));
    assert.equal(errs.length, 0, `${file}\n${formatErrors(errs)}`);
  }
  assert.deepEqual(validateGameData(buildGameData()), []);
});

test('TC-S01-061 índice de mapas bate com os arquivos e os imports', () => {
  const dir = path.join(ROOT, 'packages/data-json/vanilla/maps');
  const files = fs.readdirSync(dir).filter((f) => f !== 'index.json').map((f) => f.replace('.json', '')).sort();
  assert.deepEqual([...VANILLA.mapIndex].sort(), files);
  assert.deepEqual(Object.keys(VANILLA.maps).sort(), files);
});

test('TC-S01-062 precedência: base-showdown -> vanilla -> mod (por prioridade)', () => {
  const base = { species: { Torchic: { types: ['Fire'], abilities: ['Blaze', 'Speed Boost'], baseStats: { hp: 45 } } } };
  const vanilla = { ...VANILLA, species: { Torchic: { ability: 'Speed Boost', startMoves: ['Scratch'], learnset: { 1: 'Scratch' } } } };
  const m = (id, priority, override) => ({ manifest: { id, name: id, version: '1.0.0', priority }, override });
  const d = buildGameData({ base, vanilla, mods: [
    m('b', 2, { items: { potion: { heal: 99 } } }),
    m('a', 1, { items: { potion: { heal: 30, desc: 'mod a' } } }),
  ] });
  assert.deepEqual(d.species.Torchic.types, ['Fire'], 'tipo vem do base-showdown');
  assert.equal(d.species.Torchic.ability, 'Speed Boost', 'vanilla sobrescreve o base');
  assert.equal(d.items.potion.heal, 99, 'mod de prioridade maior aplica por último');
  assert.equal(d.items.potion.desc, 'mod a', 'merge profundo preserva campos de mods anteriores');
  assert.equal(d.items.potion.name, VANILLA.items.potion.name, 'campos não tocados continuam do vanilla');
  assert.deepEqual(d.applied.map((x) => x.id), ['a', 'b']);
});

test('TC-S01-063 mod inválido ou desligado é ignorado com aviso, sem derrubar o boot', () => {
  const d = buildGameData({ mods: [
    { manifest: { id: 'Ruim!', name: 'x', version: '1' }, override: { items: {} } },
    { manifest: { id: 'off', name: 'off', version: '1.0.0', enabled: false }, override: { items: { potion: { heal: 1 } } } },
    { manifest: { id: 'campo', name: 'c', version: '1.0.0' }, override: { naoexiste: 1 } },
  ] });
  assert.equal(d.applied.length, 0);
  assert.equal(d.warnings.length, 2);
  assert.equal(d.items.potion.heal, VANILLA.items.potion.heal);
});

test('TC-S01-064 null no override remove a chave; mod de exemplo do repo é válido', () => {
  assert.deepEqual(deepMerge({ a: 1, b: { c: 2, d: 3 } }, { b: { d: null } }), { a: 1, b: { c: 2 } });
  const dir = path.join(ROOT, 'mods/exemplo');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const override = JSON.parse(fs.readFileSync(path.join(dir, 'override.json'), 'utf8'));
  assert.equal(validate(manifest, SCHEMAS.modManifest).length, 0);
  assert.equal(validate(override, SCHEMAS.modOverride).length, 0);
  const d = buildGameData({ mods: [{ manifest: { ...manifest, enabled: true }, override }] });
  assert.equal(d.items.potion.heal, 25);
  assert.deepEqual(validateGameData(d), []);
  assert.ok(Object.keys(BASE_SHOWDOWN.species).length >= 386);
});
