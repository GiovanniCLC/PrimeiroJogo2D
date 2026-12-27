// TC-S04-070..074: controle nativo (Gamepad API) em apps/web/src/input.js, com navegador falso.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
const listeners = {};
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = { addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); }, removeEventListener() {} };
globalThis.document = { addEventListener() {}, hidden: false };
let pads = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { input } = await import('../../apps/web/src/input.js');

const pad = (o = {}) => ({ id: 'Teste', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), ...o });
const frame = () => { input.poll(); const r = { down: ['up', 'down', 'left', 'right', 'a', 'b', 'l', 'r', 'start', 'select'].filter((b) => input.isDown(b)) }; input.endFrame(); return r.down; };

test('TC-S04-070 controle padrão (Xbox): botões, direcional e analógico com zona morta', () => {
  const gp = pad(); pads = [gp];
  gp.buttons[0].pressed = true; gp.buttons[9].pressed = true; gp.buttons[12].pressed = true;
  assert.deepEqual(frame(), ['up', 'a', 'start']);
  gp.buttons.forEach((b) => { b.pressed = false; });
  gp.axes[0] = 0.3; assert.deepEqual(frame(), [], 'analógico pouco inclinado não anda');
  gp.axes[0] = 0.9; gp.axes[1] = -0.8; assert.deepEqual(frame(), ['up', 'right']);
  gp.axes[0] = 0; gp.axes[1] = 0; gp.buttons[7].value = 0.8; assert.deepEqual(frame(), ['r'], 'gatilho analógico conta como botão');
  gp.buttons[7].value = 0; assert.deepEqual(frame(), []);
});

test('TC-S04-071 layout NINTENDO troca confirmar/voltar e fica salvo', () => {
  const gp = pad(); pads = [gp];
  input.setPadLayout('nintendo');
  gp.buttons[1].pressed = true; assert.deepEqual(frame(), ['a'], 'botão da direita confirma');
  gp.buttons[1].pressed = false; gp.buttons[0].pressed = true; assert.deepEqual(frame(), ['b']);
  assert.equal(JSON.parse(store.get('aventura-controle-v1')).layout, 'nintendo');
  input.setPadLayout('xbox'); gp.buttons[0].pressed = false; frame();
});

test('TC-S04-072 controle genérico USB: direcional "hat" no eixo 9', () => {
  const axes = Array(10).fill(0); axes[9] = 1.2857; // solto
  const gp = pad({ mapping: '', axes }); pads = [gp];
  assert.deepEqual(frame(), []);
  gp.axes[9] = -1; assert.deepEqual(frame(), ['up']);
  gp.axes[9] = -0.4286; assert.deepEqual(frame(), ['right']);
  gp.axes[9] = 0.1429; assert.deepEqual(frame(), ['down']);
  gp.axes[9] = 1; assert.deepEqual(frame(), ['up', 'left'], 'diagonal');
  gp.axes[9] = 1.2857; frame();
});

test('TC-S04-073 remapear: liga a entrada nova, tira dos outros botões e volta ao padrão', () => {
  const gp = pad(); pads = [gp];
  input.bindPad('a', 'b2');
  assert.equal(input.padCustom, true);
  assert.deepEqual(input.padMap().a, ['b2']);
  assert.ok(!input.padMap().b.includes('b2'), 'X saiu do B');
  gp.buttons[2].pressed = true; assert.deepEqual(frame(), ['a']);
  gp.buttons[2].pressed = false; frame();
  input.bindPad('up', 'b3');
  assert.deepEqual(input.padMap().up, ['b3', 'a1-', 'h9'], 'direção mantém o analógico');
  input.resetPad();
  assert.equal(input.padCustom, false);
  assert.deepEqual(input.padMap().a, ['b0', 'b3']);
});

test('TC-S04-074 captura: padRaw lista o que está apertado; suspenso não aperta nada no jogo', () => {
  const gp = pad(); pads = [gp];
  gp.buttons[5].pressed = true; gp.axes[1] = 0.9;
  assert.deepEqual([...input.padRaw()].sort(), ['a1+', 'b5']);
  input.padSuspended = true; assert.deepEqual(frame(), []);
  input.padSuspended = false; assert.deepEqual(frame(), ['down', 'r']);
  gp.buttons[5].pressed = false; gp.axes[1] = 0; frame();
});
