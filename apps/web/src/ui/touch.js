// UI shell: layout (retrato/paisagem/desktop), controles touch estilo GBA, tela cheia e mudo. Dono: Mobile/Input.
import './touch.css';
import { input } from '../input.js';
import { audio } from '../audio.js';
import { SCREEN_W as GBA_W, SCREEN_H as GBA_H } from '@aventura/core/constants.js'; // tela 16:9 (ADR-0016)

const ASPECT = GBA_W / GBA_H; // 16:9
// Celular/tablet: DESLIGADO por enquanto (decisão do PO, 2026-12-27; DEBT-013). O código fica pronto:
// para ligar de novo, troque para true (ou abra com ?touch=1 para testar).
export const MOBILE_ENABLED = false;
const SVG = {
  fs: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  fsExit: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  on: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
};

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

export function initTouchUI({ onLayout } = {}) {
  const app = document.getElementById('app');
  const screenEl = document.getElementById('screen');
  const params = new URLSearchParams(location.search);

  // ---------- DOM ----------
  const touch = el('div'); touch.id = 'touch';
  const inner = el('div', 'inner'); touch.appendChild(inner);
  const dpad = el('div', 'ctl dpad', '<i class="arm up"></i><i class="arm down"></i><i class="arm left"></i><i class="arm right"></i><i class="mid"></i>');
  dpad.dataset.btn = 'dpad';
  const mk = (cls, btn, label, aria) => { const e = el('div', `ctl ${cls}`, label); e.dataset.btn = btn; e.setAttribute('aria-label', aria); return e; };
  const els = {
    l: mk('shoulder l', 'l', 'L', 'L'), r: mk('shoulder r', 'r', 'R', 'R'),
    a: mk('face a', 'a', 'A', 'A'), b: mk('face b', 'b', 'B', 'B'),
    select: mk('pill select', 'select', 'SELECT', 'Select'), start: mk('pill start', 'start', 'START', 'Start'),
  };
  inner.append(els.l, els.r, dpad, els.b, els.a, els.select, els.start);
  app.appendChild(touch);

  const util = el('div'); util.id = 'util';
  const fsBtn = el('button', '', SVG.fs); fsBtn.type = 'button'; fsBtn.title = 'Tela cheia'; fsBtn.setAttribute('aria-label', 'Tela cheia');
  const muteBtn = el('button', '', SVG.on); muteBtn.type = 'button'; muteBtn.title = 'Som'; muteBtn.setAttribute('aria-label', 'Ligar/desligar som');
  util.append(fsBtn, muteBtn);
  app.appendChild(util);

  // ---------- tela cheia / mudo ----------
  const root = document.documentElement;
  const reqFs = root.requestFullscreen || root.webkitRequestFullscreen;
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!reqFs) {
    fsBtn.hidden = true;
    let dismissed = false;
    try { dismissed = localStorage.getItem('gba-ios-hint') === '1'; } catch (_) { /* ignore */ }
    if (isIOS && !isStandalone && !dismissed) {
      const hint = el('div', '', 'Dica: toque em Compartilhar › “Adicionar à Tela de Início” para jogar em tela cheia.'); hint.id = 'hint';
      hint.addEventListener('click', () => { hint.hidden = true; try { localStorage.setItem('gba-ios-hint', '1'); } catch (_) { /* ignore */ } });
      app.appendChild(hint);
      setTimeout(() => { hint.hidden = true; }, 12000);
    }
  } else if (isStandalone) { fsBtn.hidden = true; }
  fsBtn.addEventListener('click', () => {
    if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { try { const p = reqFs.call(root, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ } }
  });
  const syncFs = () => { fsBtn.innerHTML = fsElement() ? SVG.fsExit : SVG.fs; };
  document.addEventListener('fullscreenchange', syncFs); document.addEventListener('webkitfullscreenchange', syncFs);

  let muted = false;
  try { muted = localStorage.getItem('gba-muted') === '1'; } catch (_) { /* ignore */ }
  const applyMute = () => { try { audio.setMuted(muted); } catch (_) { /* ignore */ } muteBtn.innerHTML = muted ? SVG.off : SVG.on; muteBtn.setAttribute('aria-pressed', String(muted)); };
  if (muted) applyMute();
  muteBtn.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('gba-muted', muted ? '1' : '0'); } catch (_) { /* ignore */ } applyMute(); });

  // ---------- layout ----------
  const touchAllowed = MOBILE_ENABLED || params.get('touch') === '1';
  let touchUI = touchAllowed && (MOBILE_ENABLED ? window.matchMedia('(pointer: coarse)').matches : true);
  const probe = el('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  app.appendChild(probe);

  function layout() {
    const W = app.clientWidth, H = app.clientHeight;
    const cs = getComputedStyle(probe);
    const sat = parseFloat(cs.paddingTop) || 0, sar = parseFloat(cs.paddingRight) || 0, sab = parseFloat(cs.paddingBottom) || 0, sal = parseFloat(cs.paddingLeft) || 0;
    const portrait = H >= W;
    const mode = !touchUI ? 'desktop' : portrait ? 'portrait' : 'landscape';
    app.classList.toggle('touch-ui', touchUI);
    for (const m of ['desktop', 'portrait', 'landscape']) app.classList.toggle(`mode-${m}`, m === mode);
    let sw, sh, sx, sy, u = 1, ctop = 0, cpad = 0;
    if (mode === 'desktop') {
      const dpr = window.devicePixelRatio || 1;
      const fit = Math.min(W / GBA_W, H / GBA_H);
      let s = Math.floor(fit * dpr) / dpr; // escala inteira em pixels físicos (pixel perfect)
      if (s < 1) s = fit;
      sw = GBA_W * s; sh = GBA_H * s; sx = (W - sw) / 2; sy = (H - sh) / 2;
    } else if (mode === 'portrait') {
      const availW = W - sal - sar, top = sat + 10;
      const minCtl = 330 * Math.min(1, W / 390) + sab; // espaço mínimo p/ os controles
      sh = Math.max(60, Math.min(availW / ASPECT, H - top - minCtl - 10));
      sw = sh * ASPECT; sx = (W - sw) / 2; sy = top;
      ctop = sy + sh + 14;
      const areaH = H - ctop - sab;
      u = Math.min(W / 390, areaH / 360);
      cpad = Math.max(0, (areaH - 360 * u) * 0.4);
    } else {
      sh = Math.min(H - sat - sab, (W - sal - sar) / ASPECT);
      sh = Math.max(60, sh); sw = sh * ASPECT; sx = (W - sw) / 2; sy = (H - sh) / 2;
      u = Math.max(0.6, Math.min(1.5, H / 390));
    }
    const st = app.style;
    st.setProperty('--sx', `${sx}px`); st.setProperty('--sy', `${sy}px`); st.setProperty('--sw', `${sw}px`); st.setProperty('--sh', `${sh}px`);
    st.setProperty('--u', `${u}px`); st.setProperty('--ctop', `${ctop}px`); st.setProperty('--cpad', `${cpad}px`);
    if (onLayout) onLayout({ mode, sx, sy, sw, sh });
  }
  const enableTouchUI = () => { if (touchAllowed && !touchUI) { touchUI = true; layout(); } };
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') enableTouchUI(); }, { capture: true, passive: true });
  window.addEventListener('touchstart', enableTouchUI, { capture: true, passive: true });
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(app);
  layout();

  // ---------- avisos do controle ----------
  const toast = el('div'); toast.id = 'padtoast'; toast.hidden = true; app.appendChild(toast);
  let toastTimer = null;
  const showToast = (msg, ms = 3500) => { toast.textContent = msg; toast.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, ms); };
  const padName = (id) => String(id || 'controle').replace(/\s*\(.*$/, '').slice(0, 40) || 'controle';
  input.onPad((e) => {
    if (e.type === 'conectado') showToast(`🎮 Controle conectado: ${padName(e.id)}`);
    else if (e.type === 'desconectado') showToast('🎮 Controle desconectado');
    else if (e.type === 'som-bloqueado') showToast('🔇 Clique uma vez na janela do jogo para ligar o som (o navegador exige).', 6000);
  });
  window.__padToast = showToast;

  // ---------- ponteiros (multi-touch) ----------
  const pointers = new Map(); // id -> { dpad: bool, btn: string|null }
  const held = new Set();
  const DIRS = ['up', 'down', 'left', 'right'];

  function dpadDir(x, y) {
    const r = dpad.getBoundingClientRect();
    const half = r.width / 2;
    const dx = (x - (r.left + half)) / half, dy = (y - (r.top + r.height / 2)) / half;
    if (Math.hypot(dx, dy) < 0.16 || Math.hypot(dx, dy) > 3.2) return null;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }

  function resolve(st, x, y) {
    if (!st.dpad) {
      const t = document.elementFromPoint(x, y);
      const c = t && t.closest ? t.closest('[data-btn]') : null;
      if (c && c.dataset.btn === 'dpad') st.dpad = true;
      else return c ? c.dataset.btn : null;
    }
    return dpadDir(x, y);
  }

  function sync() {
    const want = new Set();
    for (const st of pointers.values()) if (st.btn) want.add(st.btn);
    let fresh = false;
    for (const b of want) if (!held.has(b)) { fresh = true; input.press(b); }
    for (const b of [...held]) if (!want.has(b)) input.release(b);
    held.clear(); for (const b of want) held.add(b);
    if (fresh) input.haptic(8);
    for (const [name, e] of Object.entries(els)) e.classList.toggle('on', held.has(name));
    for (const d of DIRS) dpad.querySelector(`.${d}`).classList.toggle('on', held.has(d));
  }

  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const st = { dpad: false, btn: null };
    pointers.set(e.pointerId, st);
    try { e.target.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    st.btn = resolve(st, e.clientX, e.clientY);
    sync();
  };
  const onMove = (e) => {
    const st = pointers.get(e.pointerId);
    if (!st) return;
    e.preventDefault();
    st.btn = resolve(st, e.clientX, e.clientY);
    sync();
  };
  const onUp = (e) => { if (pointers.delete(e.pointerId)) { e.preventDefault(); sync(); } };
  touch.addEventListener('pointerdown', onDown);
  touch.addEventListener('pointermove', onMove);
  touch.addEventListener('pointerup', onUp);
  touch.addEventListener('pointercancel', onUp);
  touch.addEventListener('lostpointercapture', onUp);
  const reset = () => { pointers.clear(); sync(); };
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  // ---------- anti zoom / menu / seleção ----------
  const stop = (e) => e.preventDefault();
  document.addEventListener('contextmenu', stop);
  document.addEventListener('selectstart', stop);
  document.addEventListener('dragstart', stop);
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop);
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.cancelable) e.preventDefault(); }, { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastEnd < 350 && e.cancelable) e.preventDefault(); lastEnd = n; }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

  return { layout, screenEl };
}
