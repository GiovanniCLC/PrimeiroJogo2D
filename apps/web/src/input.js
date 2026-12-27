// Entrada unificada: teclado + touch + Gamepad API. Dono: Mobile/Input.
// API: isDown / justPressed / justReleased / press / release / endFrame (+ poll, haptics).
import { audio } from './audio.js';

const BUTTONS = ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select', 'l', 'r'];

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Space: 'a', KeyX: 'b', Backspace: 'b', Enter: 'start', NumpadEnter: 'start',
  ShiftLeft: 'select', ShiftRight: 'select', KeyQ: 'l', KeyE: 'r',
};

// Fontes independentes (um botão fica "down" se qualquer fonte o segura).
const sources = { keyboard: new Set(), touch: new Set(), pad: new Set() };
const down = new Set();
let pressed = new Set();
let released = new Set();

function recompute(b) {
  const now = sources.keyboard.has(b) || sources.touch.has(b) || sources.pad.has(b);
  const was = down.has(b);
  if (now && !was) { down.add(b); pressed.add(b); }
  else if (!now && was) { down.delete(b); released.add(b); }
}

function setSource(src, b, on) {
  const set = sources[src];
  if (on === set.has(b)) return;
  if (on) set.add(b); else set.delete(b);
  recompute(b);
}

// ---------- haptics ----------
let hapticsOn = true;
try { if (localStorage.getItem('gba-haptics') === '0') hapticsOn = false; } catch (_) { /* sem storage */ }

// ---------- teclado ----------
const heldCodes = new Set();
const isGameKey = (e) => KEYMAP[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey;
window.addEventListener('keydown', (e) => {
  if (!isGameKey(e)) return;
  e.preventDefault();
  if (e.repeat) return;
  heldCodes.add(e.code);
  setSource('keyboard', KEYMAP[e.code], true);
}, { passive: false });
window.addEventListener('keyup', (e) => {
  const b = KEYMAP[e.code];
  if (!b) return;
  e.preventDefault();
  // teclas duplicadas (Shift L/R, Z/Espaço): só solta se nenhuma outra tecla do mesmo botão seguir ativa
  heldCodes.delete(e.code);
  setSource('keyboard', b, [...heldCodes].some((c) => KEYMAP[c] === b));
}, { passive: false });
function releaseKeyboard() { heldCodes.clear(); for (const b of [...sources.keyboard]) setSource('keyboard', b, false); }
window.addEventListener('blur', releaseKeyboard);
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseKeyboard(); releaseAll('touch'); releaseAll('pad'); } });

function releaseAll(src) { for (const b of [...sources[src]]) setSource(src, b, false); }

// ---------- 1º gesto → audio.unlock() ----------
for (const type of ['keydown', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'click']) {
  const fn = () => { window.removeEventListener(type, fn, true); try { audio.unlock(); } catch (_) { /* áudio opcional */ } };
  window.addEventListener(type, fn, true);
}

// ---------- gamepad ----------
const PAD_BUTTONS = { 0: 'a', 1: 'b', 2: 'b', 3: 'a', 4: 'l', 5: 'r', 6: 'l', 7: 'r', 8: 'select', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const AXIS = 0.5;
function poll() {
  if (typeof navigator.getGamepads !== 'function') return;
  let pads;
  try { pads = navigator.getGamepads(); } catch (_) { return; }
  const want = new Set();
  for (const gp of pads) {
    if (!gp || !gp.connected) continue;
    gp.buttons.forEach((btn, i) => { const b = PAD_BUTTONS[i]; if (b && (btn.pressed || btn.value > 0.6)) want.add(b); });
    const ax = gp.axes[0] || 0; const ay = gp.axes[1] || 0;
    if (ax < -AXIS) want.add('left'); else if (ax > AXIS) want.add('right');
    if (ay < -AXIS) want.add('up'); else if (ay > AXIS) want.add('down');
  }
  for (const b of BUTTONS) setSource('pad', b, want.has(b));
}

export const input = {
  isDown: (b) => down.has(b),
  justPressed: (b) => pressed.has(b),
  justReleased: (b) => released.has(b),
  // press/release = fonte "touch" (API do stub; usado pelo touch.js e por testes)
  press: (b) => setSource('touch', b, true),
  release: (b) => setSource('touch', b, false),
  endFrame() { pressed = new Set(); released = new Set(); },
  poll,
  get hapticsEnabled() { return hapticsOn; },
  setHapticsEnabled(v) {
    hapticsOn = !!v;
    try { localStorage.setItem('gba-haptics', hapticsOn ? '1' : '0'); } catch (_) { /* ignore */ }
  },
  haptic(ms = 8) { if (hapticsOn && navigator.vibrate) { try { navigator.vibrate(ms); } catch (_) { /* ignore */ } } },
};

window.__input = input;
