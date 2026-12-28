// US-028 / ADR-0016: tela 480x270, Y-sorting, luz do dia, arte externa com fallback, paleta sem preto/branco puros.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_W, SCREEN_H, GBA_W, GBA_H, UI_WINDOW, TILE } from '@aventura/core/constants.js';
import { MAX_SCALE } from '@aventura/overworld-2d/logical-camera.js';
import { setupCamera } from '@aventura/overworld-2d/logical-camera.js';
import { daylight, periodAt } from '@aventura/overworld-2d/daylight.js';
import { parseCustomArt } from '@aventura/overworld-2d/custom-art.js';
import { TILES } from '@aventura/core/data/registry.js';
import { build } from '../../tools/art/generate.mjs';

test('TC-S04-102 tela lógica 480x270 (16:9), escala inteira até 1920x1080; cenas antigas numa janela central', () => {
  assert.deepEqual([SCREEN_W, SCREEN_H, TILE], [480, 270, 16]);
  assert.equal(MAX_SCALE, 4);
  assert.deepEqual([SCREEN_W * MAX_SCALE, SCREEN_H * MAX_SCALE], [1920, 1080], 'escala máxima = Full HD exato');
  assert.deepEqual({ ...UI_WINDOW }, { x: 120, y: 55, w: GBA_W, h: GBA_H });
  assert.ok(Number.isInteger(UI_WINDOW.x) && Number.isInteger(UI_WINDOW.y), 'janela em pixel inteiro');
});

test('TC-S04-103 câmera pixel-perfect: rolagem para sempre em pixel lógico inteiro', () => {
  const rect = () => ({ setTo(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } });
  const cam = {
    width: 480 * 3, height: 270 * 3, scrollX: 0, scrollY: 0, zoomX: 1, zoomY: 1, originX: 0.5, originY: 0.5,
    _follow: { x: 300.4, y: 200.7 }, followOffset: { x: 0, y: 0 }, lerp: { x: 1, y: 1 }, panEffect: { isRunning: false },
    useBounds: false, _bounds: {}, roundPixels: true, worldView: rect(), midPoint: { set() {} },
    setOrigin(x, y) { this.originX = x; this.originY = y; return this; }, setZoom(z) { this.zoomX = this.zoomY = z; return this; }, preRender() {},
  };
  setupCamera(cam, 3);
  cam.preRender();
  assert.ok(Number.isInteger(cam.scrollX) && Number.isInteger(cam.scrollY), `${cam.scrollX},${cam.scrollY}`);
  assert.equal(cam.worldView.width, 480);
});

test('TC-S04-104 objetos (árvore, casa, cerca...) são desenhados à parte e ordenados por Y; capim alto cobre os pés', () => {
  for (const c of ['#', 'R', 'H', 'D', 'B', 'F', 'S', 'r', 'Y', 'v', 'o']) assert.equal(TILES[c].layer, 'object', `'${c}' é objeto`);
  for (const c of ['.', '=', '~', 'g', 'C', 'X', 'w']) assert.equal(TILES[c].layer, undefined, `'${c}' é chão`);
  assert.equal(TILES.g.over, 'tile_tall_over');
  const { tiles, objs } = build();
  // objetos sem fundo (o chão aparece embaixo): canto de cima transparente
  for (const k of ['tile_sign', 'tile_rock', 'tile_bush', 'tile_fence', 'tile_cave_rock', 'tile_tall_over']) assert.equal(tiles[k].get(0, 0)[3], 0, `${k} transparente`);
  assert.equal(objs.tile_tree.get(0, 0)[3], 0);
  assert.ok(objs.tile_tree.get(16, 28)[3] > 0, 'tronco na base');
});

test('TC-S04-105 luz do período: manhã, tarde, entardecer, noite; interiores e ?teste sem luz', () => {
  assert.equal(periodAt(8).id, 'manha');
  assert.equal(periodAt(14).id, 'tarde');
  assert.equal(periodAt(18).id, 'entardecer');
  assert.equal(periodAt(23).id, 'noite');
  assert.equal(periodAt(3).id, 'noite');
  assert.equal(daylight({ music: 'route' }, { hour: 22 }).alpha, 1);
  assert.equal(daylight({ music: 'route' }, { hour: 14 }).alpha, 0, 'tarde = cor original');
  assert.equal(daylight({ music: 'indoor' }, { hour: 22 }).alpha, 0, 'dentro de casa não escurece');
  assert.equal(daylight({ music: 'route' }, { hour: 22, force: 'dia' }).alpha, 0);
  assert.equal(daylight({ music: 'route' }, { hour: 14, force: 'noite' }).id, 'noite');
});

test('TC-S04-106 arte externa: custom.json vira recortes na grade 16x16 e folhas 16x32; erros viram aviso', () => {
  const { cuts, characters, warnings } = parseCustomArt({ sheets: [
    { png: 'chao.png', grid: [16, 16], frames: { tile_floor: [2, 1], tile_tree_v0: { cell: [0, 2], size: [2, 2] } } },
    { png: 'heroi.png', grid: [16, 32], character: 'player' },
    { png: '../fora.png', grid: [16, 16], frames: {} },
    { png: 'x.png', grid: [16], frames: {} },
    { png: 'y.png', grid: [16, 16], frames: { 'Nome Ruim': [0, 0] } },
  ] });
  assert.deepEqual(cuts, [
    { png: 'chao.png', name: 'tile_floor', x: 32, y: 16, w: 16, h: 16 },
    { png: 'chao.png', name: 'tile_tree_v0', x: 0, y: 32, w: 32, h: 32 },
  ]);
  assert.equal(characters[0].character, 'player');
  assert.deepEqual(characters[0].frames.left_2, { x: 32, y: 64, w: 16, h: 32 });
  assert.equal(warnings.length, 3);
  assert.deepEqual(parseCustomArt(null), { cuts: [], characters: [], warnings: [] });
});

test('TC-S04-107 paleta: nenhum pixel preto puro (#000000) ou branco puro (#FFFFFF) na arte gerada', () => {
  const { tiles, objs, chars } = build();
  const bad = [];
  const scan = (name, p) => {
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const [r, g, b, a] = p.get(x, y);
      if (a && ((r === 0 && g === 0 && b === 0) || (r === 255 && g === 255 && b === 255))) { bad.push(`${name}(${x},${y})`); return; }
    }
  };
  for (const [k, p] of Object.entries({ ...tiles, ...objs })) scan(k, p);
  for (const c of chars) scan(c.spec.key, c.sheet);
  assert.deepEqual(bad, []);
});
