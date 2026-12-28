// TC-S01-070..073: smoke do palco de batalha 3D — fallback automático para sprite 2D.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleStage, FALLBACK_REASONS as R, render3DQuality } from '@aventura/battle-3d/stage.js';
import { SCHEMAS, validate } from '@aventura/data-json';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';

const manifest = { version: 1, models: { torchic: { glb: 'torchic.glb' } } };

test('TC-S01-070 sem .glb no manifesto => sprite 2D', async () => {
  const st = new BattleStage({ manifest: { models: {} }, webgl: true, renderer3d: {} });
  const v = await st.resolveVisual('Zigzagoon');
  assert.equal(v.kind, 'sprite2d'); assert.equal(v.reason, R.NOT_IN_MANIFEST);
});

test('TC-S01-071 .glb listado mas arquivo faltando => sprite 2D (sem erro)', async () => {
  const st = new BattleStage({ manifest, exists: async () => false, webgl: true, renderer3d: {} });
  assert.equal((await st.resolveVisual('Torchic')).reason, R.FILE_MISSING);
  const boom = new BattleStage({ manifest, exists: async () => { throw new Error('rede'); }, webgl: true, renderer3d: {} });
  assert.equal((await boom.resolveVisual('Torchic')).kind, 'sprite2d');
});

test('TC-S01-072 glb só com arquivo + WebGL + renderer; perda de contexto cai no 2D e volta', async () => {
  const st = new BattleStage({ manifest, exists: async () => true, webgl: false });
  assert.equal((await st.resolveVisual('Torchic')).reason, R.NO_WEBGL);
  const renderer = { restored: 0, disposed: 0, restore() { this.restored++; }, dispose() { this.disposed++; } };
  const ok = new BattleStage({ manifest, exists: async () => true, webgl: true, renderer3d: renderer });
  assert.equal((await ok.resolveVisual('Torchic')).kind, 'glb');
  // canvas falso com eventos de contexto WebGL
  const handlers = {};
  const canvas = { addEventListener: (t, f) => { handlers[t] = f; }, removeEventListener: (t) => { delete handlers[t]; } };
  const events = [];
  ok.attachCanvas(canvas).on((t) => events.push(t));
  let prevented = false;
  handlers.webglcontextlost({ preventDefault: () => { prevented = true; } });
  assert.ok(prevented, 'preventDefault permite restaurar o contexto');
  assert.equal((await ok.resolveVisual('Torchic')).reason, R.CONTEXT_LOST);
  handlers.webglcontextrestored();
  assert.equal(renderer.restored, 1);
  assert.equal((await ok.resolveVisual('Torchic')).kind, 'glb');
  assert.deepEqual(events, ['contextlost', 'contextrestored']);
  ok.dispose();
  assert.equal(renderer.disposed, 1);
  assert.deepEqual(Object.keys(handlers), [], 'dispose remove os listeners');
  assert.equal((await ok.resolveVisual('Torchic')).reason, R.DISPOSED);
  ok.dispose(); // idempotente
});

test('TC-S01-073 manifesto de modelos do app é válido (Sprint 1: vazio => tudo 2D)', () => {
  const file = path.join(ROOT, 'apps/web/public/assets/models/manifest.json');
  const mm = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(validate(mm, SCHEMAS.modelManifest).length, 0);
});

test('TC-S04-076 palco 3D usa a resolução de render do canvas (não o zoom da câmera, que no create() ainda é 1)', () => {
  assert.equal(render3DQuality({ scale: { width: 240 } }), 1);
  assert.equal(render3DQuality({ scale: { width: 720 } }), 3);
  assert.equal(render3DQuality({ scale: { width: 1440 } }), 6);
  assert.equal(render3DQuality({ scale: { width: 1920 } }), 8); // 1920x1280
  assert.equal(render3DQuality({ scale: { width: 2400 } }), 8); // teto
  assert.equal(render3DQuality(null), 1);
});
