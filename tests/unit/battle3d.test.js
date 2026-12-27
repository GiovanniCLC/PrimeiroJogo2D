// TC-S03-001..008: batalha 3D (ADR-0009) — partes sem navegador: GIF, .glb, geometria do palco,
// decisão de visual, importador de modelos e configuração "BATALHA 3D".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';
import { decodeGif, opaqueBounds } from '@aventura/battle-3d/webgl/gif.js';
import { parseGlb, buildGlb, sphere } from '@aventura/battle-3d/webgl/glb.js';
import { computeLayout, billboardFromProxy, DEFAULT_LAYOUT, ANIMATED_SCALE } from '@aventura/battle-3d/webgl/stage3d.js';
import { project } from '@aventura/battle-3d/webgl/math.js';
import { BattleStage, FALLBACK_REASONS as R } from '@aventura/battle-3d/stage.js';
import { parseModelName } from '../../tools/assets/import-local-models.mjs';
import { SCHEMAS, validate } from '@aventura/data-json';
import { SPECIES } from '@aventura/core/data/registry.js';
import { state } from '@aventura/core/state/index.js';

const fixture = (f) => fs.readFileSync(path.join(ROOT, 'tests/fixtures/models', f));

/** GIF mínimo "sem compressão" (CLEAR antes de cada pixel => códigos de 3 bits sempre) */
function tinyGif(frames, { w = 2, h = 2, palette = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [0, 0, 0]] } = {}) {
  const out = [...Buffer.from('GIF89a'), w, 0, h, 0, 0x81, 0, 0];
  palette.forEach((c) => out.push(...c));
  for (const f of frames) {
    out.push(0x21, 0xf9, 4, ((f.disposal || 0) << 2) | (f.transparent != null ? 1 : 0), f.delay ?? 5, 0, f.transparent ?? 0, 0);
    out.push(0x2c, 0, 0, 0, 0, w, 0, h, 0, 0, 2);
    const codes = [];
    for (const px of f.pixels) codes.push(4, px);
    codes.push(5);
    const bytes = []; let acc = 0; let bits = 0;
    for (const c of codes) { acc |= c << bits; bits += 3; while (bits >= 8) { bytes.push(acc & 255); acc >>= 8; bits -= 8; } }
    if (bits) bytes.push(acc & 255);
    out.push(bytes.length, ...bytes, 0);
  }
  out.push(0x3b);
  return Uint8Array.from(out);
}

test('TC-S03-001 decodifica o GIF animado real (Torchic) em quadros RGBA', () => {
  const g = decodeGif(fixture('torchic.gif'));
  assert.equal(g.width, 33);
  assert.equal(g.height, 61);
  assert.ok(g.frames.length > 10, `${g.frames.length} quadros`);
  for (const f of g.frames) { assert.equal(f.rgba.length, 33 * 61 * 4); assert.ok(f.delay >= 20); }
  const alphas = new Set(); for (let i = 3; i < g.frames[0].rgba.length; i += 4) alphas.add(g.frames[0].rgba[i]);
  assert.deepEqual([...alphas].sort((a, b) => a - b), [0, 255], 'fundo transparente + pixels opacos');
  assert.notDeepEqual(g.frames[0].rgba, g.frames[Math.floor(g.frames.length / 2)].rgba, 'é animado');
  const bb = opaqueBounds(g);
  assert.ok(bb.w > 0 && bb.h > 0 && bb.w <= 33 && bb.h <= 61);
});

test('TC-S03-002 decodificador: paleta, transparência, descarte e delays; entrada inválida falha claro', () => {
  const g = decodeGif(tinyGif([
    { pixels: [0, 1, 2, 3], delay: 5 },
    { pixels: [3, 3, 1, 3], transparent: 3, disposal: 2, delay: 0 },
    { pixels: [2, 3, 3, 3], transparent: 3 },
  ]));
  assert.equal(g.frames.length, 3);
  const px = (f, i) => [...g.frames[f].rgba.subarray(i * 4, i * 4 + 4)];
  assert.deepEqual(px(0, 0), [255, 0, 0, 255]);
  assert.deepEqual(px(0, 3), [0, 0, 0, 255]);
  assert.deepEqual(px(1, 0), [255, 0, 0, 255], 'transparente mantém o quadro anterior');
  assert.deepEqual(px(1, 2), [0, 255, 0, 255]);
  assert.deepEqual(px(2, 0), [0, 0, 255, 255]);
  assert.deepEqual(px(2, 1), [0, 0, 0, 0], 'descarte 2 limpou o quadro anterior');
  assert.equal(g.frames[0].delay, 50);
  assert.equal(g.frames[1].delay, 100, 'delay 0 vira 100ms, como nos navegadores');
  assert.throws(() => decodeGif(Buffer.from('PNG nope')), /não é um GIF/);
});

test('TC-S03-003 importador: nomes de modelo e manifesto com GIF de frente e costas para TODA espécie do jogo', () => {
  assert.deepEqual(parseModelName('smudkip.gif'), { id: 'mudkip', back: false });
  assert.deepEqual(parseModelName('smudkip-b.gif'), { id: 'mudkip', back: true });
  assert.deepEqual(parseModelName('sdeoxys-oattack-b.gif'), { id: 'deoxys-attack', back: true });
  for (const f of ['smudkip-s.gif', 'smudkip-b-s.gif', 'spikachu-f.gif', 'scharizard-g.gif', 'scharizard-b-g.gif', 'smudkip.png']) assert.equal(parseModelName(f), null, f);
  const mm = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/public/assets/models/manifest.json'), 'utf8'));
  assert.deepEqual(validate(mm, SCHEMAS.modelManifest), []);
  const ids = Object.keys(SPECIES).map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const side of ['front', 'back']) {
    for (const id of ids) {
      assert.ok(mm.animated[side].includes(id), `${side}/${id} no manifesto`);
      assert.ok(fs.existsSync(path.join(ROOT, `apps/web/public/assets/models/ani/${side}/${id}.gif`)), `${side}/${id}.gif existe`);
    }
  }
});

test('TC-S03-004 .glb: lê o modelo de teste (3 malhas, cores, caixa) e faz ida-e-volta', () => {
  const m = parseGlb(fixture('bola.glb'));
  assert.equal(m.primitives.length, 3);
  assert.ok(Math.abs(m.min[1]) < 1e-6, 'pé no chão (translation do nó aplicada)');
  assert.ok(Math.abs(m.size[1] - 2) < 1e-6);
  assert.deepEqual(m.primitives[0].color.map((c) => +c.toFixed(2)), [0.88, 0.16, 0.16, 1]);
  for (const p of m.primitives) { assert.equal(p.positions.length, p.normals.length); assert.ok(p.indices.length % 3 === 0); }
  const s = sphere(0.5, 6, 4);
  const back = parseGlb(buildGlb([{ ...s, color: [0, 0, 1, 1] }]));
  assert.deepEqual([...back.primitives[0].indices], [...s.indices]);
  assert.throws(() => parseGlb(new Uint8Array(20)), /não é \.glb/);
});

test('TC-S03-005 palco: na câmera base cada lado cai exatamente onde a cena 2D desenha (POS)', () => {
  const L = computeLayout();
  for (const side of ['p1', 'p2']) {
    const [x, y] = project(L.vp, L.sides[side].anchor, DEFAULT_LAYOUT.width, DEFAULT_LAYOUT.height);
    const [ex, ey] = DEFAULT_LAYOUT.anchors[side];
    assert.ok(Math.abs(x - ex) < 0.01 && Math.abs(y - ey) < 0.01, `${side}: ${x},${y}`);
  }
  assert.ok(L.sides.p2.anchor[2] < L.sides.p1.anchor[2], 'inimigo mais longe da câmera');
  assert.ok(L.sides.p2.wpp > L.sides.p1.wpp, 'mais longe => mais mundo por pixel');
  assert.ok(ANIMATED_SCALE > 0 && ANIMATED_SCALE <= 1);
});

test('TC-S03-006 proxy 2D -> billboard: tweens antigos (posição, escala, alfa, flash, invisível) valem no 3D', () => {
  const L = computeLayout(); const base = { x: 176, y: 65 };
  const d = billboardFromProxy({ x: 186, y: 59, scaleX: 0.5, scaleY: 0.5, alpha: 0.4, visible: true, isTinted: true, tintFill: true }, base, 'p2', L);
  assert.ok(Math.abs(d.offsetRight - 10 * L.sides.p2.wpp) < 1e-9);
  assert.ok(Math.abs(d.offsetUp - 6 * L.sides.p2.wpp) < 1e-9, 'y menor na tela = mais alto no mundo');
  assert.equal(d.sx, 0.5); assert.equal(d.alpha, 0.4); assert.equal(d.flash, 1);
  assert.equal(billboardFromProxy({ x: 0, y: 0, visible: false }, base, 'p2', L), null, 'setVisible(false) some no 3D');
  assert.equal(billboardFromProxy(null, base, 'p2', L), null);
  assert.equal(billboardFromProxy({ x: 176, y: 65, active: false }, base, 'p2', L), null, 'sprite destruído');
});

test('TC-S03-007 BattleStage: GIF animado só com WebGL + renderer; .glb tem prioridade; senão 2D', async () => {
  const manifest = { models: { rayquaza: { glb: 'rayquaza.glb' } }, animated: { front: ['mudkip', 'rayquaza'], back: ['torchic'] } };
  const full = new BattleStage({ manifest, exists: async () => true, webgl: true, renderer3d: {} });
  assert.deepEqual(await full.resolveVisual('Mudkip', 'p2'), { kind: 'animated', species: 'Mudkip', side: 'p2', url: 'assets/models/ani/front/mudkip.gif' });
  assert.equal((await full.resolveVisual('Torchic', 'p1')).url, 'assets/models/ani/back/torchic.gif');
  assert.equal((await full.resolveVisual('Torchic', 'p2')).reason, R.NOT_IN_MANIFEST, 'sem GIF de frente');
  assert.equal((await full.resolveVisual('Rayquaza', 'p2')).kind, 'glb');
  assert.equal((await new BattleStage({ manifest, webgl: false, renderer3d: {} }).resolveVisual('Mudkip')).reason, R.NO_WEBGL);
  assert.equal((await new BattleStage({ manifest, webgl: true, renderer3d: null }).resolveVisual('Mudkip')).reason, R.NO_RENDERER);
  assert.equal(full.stats.animated, 2);
});

test('TC-S03-008 opção BATALHA 3D: padrão ligada, alterna e é salva como booleano', () => {
  assert.equal(state.settings.battle3d, true);
  state.setSetting('battle3d', 0);
  assert.equal(state.settings.battle3d, false);
  state.setSetting('battle3d', 'sim');
  assert.equal(state.settings.battle3d, true);
});
