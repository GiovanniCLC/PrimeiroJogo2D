// Entrada unificada: teclado + controle (Gamepad API) + touch (desligado por enquanto, ver ui/touch.js). Dono: Mobile/Input.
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

// ---------- controle (Gamepad API) ----------
// Funciona com controles de Xbox/PlayStation/Switch e genéricos USB/Bluetooth. Cada botão do GBA aceita várias "ligações":
//   'b<i>' = botão i do controle; 'a<i>+' / 'a<i>-' = eixo i (analógico) para um lado; 'h<i>' = direcional "hat" (controles genéricos).
// Layout XBOX: confirmar no botão de baixo. NINTENDO: confirmar no da direita (como no GBA/Switch).
// O jogador pode remapear tudo em OPÇÕES > CONTROLE (salvo neste navegador).
const PAD_KEY = 'aventura-controle-v1';
export const PAD_LAYOUTS = ['xbox', 'nintendo'];
const COMMON = {
  up: ['b12', 'a1-', 'h9'], down: ['b13', 'a1+', 'h9'], left: ['b14', 'a0-', 'h9'], right: ['b15', 'a0+', 'h9'],
  l: ['b4', 'b6'], r: ['b5', 'b7'], select: ['b8'], start: ['b9'],
};
export function defaultPadMap(layout = 'xbox') {
  const face = layout === 'nintendo' ? { a: ['b1', 'b3'], b: ['b0', 'b2'] } : { a: ['b0', 'b3'], b: ['b1', 'b2'] };
  return JSON.parse(JSON.stringify({ ...COMMON, ...face }));
}
let padCfg = { layout: 'xbox', custom: null };
try { const j = JSON.parse(localStorage.getItem(PAD_KEY) || 'null'); if (j && PAD_LAYOUTS.includes(j.layout)) padCfg = { layout: j.layout, custom: j.custom || null }; } catch (_) { /* sem storage */ }
let padMap = padCfg.custom || defaultPadMap(padCfg.layout);
const savePadCfg = () => { try { localStorage.setItem(PAD_KEY, JSON.stringify(padCfg)); } catch (_) { /* ignore */ } };

const AXIS = 0.5; // zona morta do analógico
// hat de controle genérico (Chrome/Windows): um eixo com 8 posições; ~1.28 = solto
const HAT = [['up'], ['up', 'right'], ['right'], ['down', 'right'], ['down'], ['down', 'left'], ['left'], ['up', 'left']];
function hatDirs(v) {
  if (typeof v !== 'number' || v < -1.05 || v > 1.05) return [];
  return HAT[Math.round((v + 1) * 3.5) % 8];
}
function active(gp, bind, btn) {
  const k = bind[0]; const i = parseInt(bind.slice(1), 10);
  if (k === 'b') { const x = gp.buttons[i]; return !!x && (x.pressed || x.value > 0.6); }
  if (k === 'a') { const v = gp.axes[i] || 0; return bind.endsWith('-') ? v < -AXIS : v > AXIS; }
  if (k === 'h') return gp.mapping !== 'standard' && hatDirs(gp.axes[i]).includes(btn);
  return false;
}
const listPads = () => {
  if (typeof navigator.getGamepads !== 'function') return [];
  try { return [...navigator.getGamepads()].filter((g) => g && g.connected); } catch (_) { return []; }
};

let padSuspended = false; // tela de remapear: o controle não aperta botões do jogo enquanto captura
const padListeners = new Set();
const knownPads = new Map();
let audioChecked = false;
function notifyPads() {
  const now = new Map(listPads().map((g) => [g.index, g.id]));
  for (const [i, id] of now) if (!knownPads.has(i)) padListeners.forEach((fn) => fn({ type: 'conectado', id }));
  for (const [i, id] of knownPads) if (!now.has(i)) padListeners.forEach((fn) => fn({ type: 'desconectado', id }));
  knownPads.clear(); for (const [i, id] of now) knownPads.set(i, id);
}
window.addEventListener('gamepadconnected', notifyPads);
window.addEventListener('gamepaddisconnected', () => { notifyPads(); releaseAll('pad'); });

function poll() {
  const pads = listPads();
  if (pads.length !== knownPads.size) notifyPads();
  const want = new Set();
  if (!padSuspended) {
    for (const gp of pads) for (const b of BUTTONS) if ((padMap[b] || []).some((bind) => active(gp, bind, b))) want.add(b);
  }
  for (const b of BUTTONS) setSource('pad', b, want.has(b));
  // som: o navegador só libera o áudio com clique/tecla; tenta no 1º botão do controle e avisa se não deu
  if (want.size && !audioChecked) {
    audioChecked = true;
    try { audio.unlock(); } catch (_) { /* ignore */ }
    setTimeout(() => { if (audio.ctx?.state !== 'running') padListeners.forEach((fn) => fn({ type: 'som-bloqueado' })); }, 400);
  }
}

/** ligações ativas agora em qualquer controle (para a tela de remapear) */
function padRaw() {
  const out = new Set();
  for (const gp of listPads()) {
    gp.buttons.forEach((x, i) => { if (x.pressed || x.value > 0.6) out.add(`b${i}`); });
    gp.axes.forEach((v, i) => { if (gp.mapping !== 'standard' && i === 9) return; if (v < -0.7) out.add(`a${i}-`); else if (v > 0.7) out.add(`a${i}+`); });
  }
  return out;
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
  // controle
  get pads() { return listPads().map((g) => ({ id: g.id, standard: g.mapping === 'standard' })); },
  get padLayout() { return padCfg.layout; },
  get padCustom() { return !!padCfg.custom; },
  padMap: () => JSON.parse(JSON.stringify(padMap)),
  setPadLayout(l) { if (!PAD_LAYOUTS.includes(l)) return; padCfg.layout = l; if (!padCfg.custom) padMap = defaultPadMap(l); savePadCfg(); },
  /** liga um botão do GBA a uma entrada do controle (tira essa entrada dos outros botões; direções mantêm o analógico) */
  bindPad(btn, bind) {
    const m = padMap;
    for (const k of BUTTONS) m[k] = (m[k] || []).filter((x) => x !== bind);
    m[btn] = [bind, ...(['up', 'down', 'left', 'right'].includes(btn) ? m[btn].filter((x) => x[0] !== 'b') : [])];
    padCfg.custom = m; savePadCfg();
  },
  resetPad() { padCfg.custom = null; padMap = defaultPadMap(padCfg.layout); savePadCfg(); },
  padRaw,
  set padSuspended(v) { padSuspended = !!v; if (v) releaseAll('pad'); },
  get padSuspended() { return padSuspended; },
  onPad(fn) { padListeners.add(fn); return () => padListeners.delete(fn); },
  get hapticsEnabled() { return hapticsOn; },
  setHapticsEnabled(v) {
    hapticsOn = !!v;
    try { localStorage.setItem('gba-haptics', hapticsOn ? '1' : '0'); } catch (_) { /* ignore */ }
  },
  haptic(ms = 8) { if (hapticsOn && navigator.vibrate) { try { navigator.vibrate(ms); } catch (_) { /* ignore */ } } },
};

window.__input = input;
