// TC-S01-001..004: resolução de render (ADR-0002). Lógica pura, sem Phaser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveScale, setupCamera } from '@aventura/overworld-2d/logical-camera.js';

test('TC-S01-001 TC-S04-077 AUTO = pixels físicos da tela / 480x270 (escala inteira), de 1x a 4x', () => {
  assert.equal(resolveScale('auto', { width: 1920, height: 1080, dpr: 1 }), 4);
  assert.equal(resolveScale('auto', { width: 1440, height: 900, dpr: 1 }), 3, '1440/480 = 3; 900/270 = 3,3');
  assert.equal(resolveScale('auto', { width: 720, height: 405, dpr: 2 }), 3);
  assert.equal(resolveScale('auto', { width: 100, height: 80, dpr: 1 }), 1, 'nunca abaixo de 1x');
  assert.equal(resolveScale('auto', { width: 3840, height: 2160, dpr: 2 }), 4, 'nunca acima de 4x (1920x1080)');
});

test('TC-S01-002 TC-S04-077 valores fixos 1..4 (480x270 a 1920x1080) são respeitados e saneados', () => {
  for (let k = 1; k <= 4; k++) assert.equal(resolveScale(k), k);
  assert.equal(resolveScale('3'), 3);
  assert.equal(resolveScale(8), 4);
  assert.equal(resolveScale(0), 1);
});

// câmera falsa com os campos que o Phaser usa; o preRender "original" só registra a chamada
function fakeCam(width, height) {
  const rect = () => ({ x: 0, y: 0, width: 0, height: 0, setTo(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } });
  return {
    width, height, scrollX: 0, scrollY: 0, zoomX: 1, zoomY: 1, originX: 0.5, originY: 0.5,
    _follow: null, followOffset: { x: 0, y: 0 }, lerp: { x: 1, y: 1 }, panEffect: { isRunning: false },
    useBounds: false, _bounds: { x: 0, y: 0, width: 0, height: 0 }, roundPixels: true,
    worldView: rect(), midPoint: { set(x, y) { this.x = x; this.y = y; } }, baseCalls: 0,
    setOrigin(x, y) { this.originX = x; this.originY = y; return this; },
    setZoom(z) { this.zoomX = this.zoomY = z; return this; },
    preRender() { this.baseCalls++; this.sawFollow = this._follow; this.sawBounds = this.useBounds; },
  };
}

test('TC-S01-003 câmera lógica: zoom no canto, follow centraliza em unidades lógicas', () => {
  for (const k of [1, 2, 4, 6]) {
    const cam = setupCamera(fakeCam(240 * k, 160 * k), k);
    assert.equal(cam.originX, 0); assert.equal(cam.zoomX, k);
    cam._follow = { x: 400, y: 300 };
    cam.preRender();
    assert.equal(cam.scrollX, 400 - 120, `k=${k}`);
    assert.equal(cam.scrollY, 300 - 80, `k=${k}`);
    assert.deepEqual([cam.worldView.x, cam.worldView.y, cam.worldView.width, cam.worldView.height], [280, 220, 240, 160]);
    assert.equal(cam.sawFollow, null, 'o preRender do Phaser não refaz o follow (origem central)');
    assert.equal(cam._follow.x, 400, 'follow restaurado depois');
  }
});

test('TC-S01-004 limites (mapa menor que a tela) usam a área lógica, não a do canvas', () => {
  const k = 3;
  const cam = setupCamera(fakeCam(240 * k, 160 * k), k);
  // mapa de 12x9 tiles (192x144) centralizado como no Overworld
  cam.useBounds = true; cam._bounds = { x: -24, y: -8, width: 240, height: 160 };
  cam._follow = { x: 150, y: 40 };
  cam.preRender();
  assert.equal(cam.scrollX, -24); assert.equal(cam.scrollY, -8);
  // mapa grande: limita na borda direita/inferior
  cam._bounds = { x: 0, y: 0, width: 512, height: 640 };
  cam._follow = { x: 2000, y: 2000 };
  cam.preRender();
  assert.equal(cam.scrollX, 512 - 240); assert.equal(cam.scrollY, 640 - 160);
});
