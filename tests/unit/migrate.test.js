// TC-S01-030..032
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { migrateSave, SAVE_VERSION, SaveVersionError } from '@aventura/core/state/migrate.js';
import { SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { ROOT } from '../helpers.js';

const V1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/save-v1.json'), 'utf8'));

test('TC-S01-030 migrateSave leva v1 para v2 sem perder dados', () => {
  const { save, migrated, from } = migrateSave(V1, { seed: () => 5 });
  assert.equal(from, 1); assert.equal(migrated, true); assert.equal(save.v, SAVE_VERSION);
  assert.equal(save.format, 'gen9anythinggoes');
  assert.deepEqual(save.box, []);
  assert.deepEqual(save.rng, { world: 5, battle: 5 });
  assert.deepEqual(save.party, V1.party);
  assert.deepEqual(save.bag, V1.bag);
  assert.deepEqual(save.flags, V1.flags);
  assert.equal(save.money, V1.money);
  const errs = validate(save, SCHEMAS.save);
  assert.equal(errs.length, 0, formatErrors(errs));
});

test('TC-S01-031 migrateSave é idempotente e não altera a entrada', () => {
  const copy = structuredClone(V1);
  const once = migrateSave(V1, { seed: () => 9 }).save;
  const twice = migrateSave(once).save;
  assert.deepEqual(twice, once);
  assert.deepEqual(V1, copy);
});

test('TC-S01-032 save de versão futura é recusado (nunca sobrescrito)', () => {
  assert.throws(() => migrateSave({ v: 99, party: [] }), SaveVersionError);
});
