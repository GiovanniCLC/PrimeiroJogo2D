// Componentes reutilizáveis de menu (dono: Sistemas): painel, lista com cursor, barra de HP, caixa de mensagem, sprite de mon.
import { GBA_W, GBA_H } from '@aventura/core/constants.js';
import { input } from '../../input.js';
import { audio } from '../../audio.js';
import { SPECIES } from '@aventura/core/data/registry.js';
import { spriteSources, SPRITE_MANIFEST_KEY } from '@aventura/battle-3d/2d/sprites.js';
import { state } from '@aventura/core/state/index.js';

export const W = GBA_W;
export const H = GBA_H;
export const COL = { ink: '#383838', soft: '#787878', white: '#f8f8f8', blue: '#2848a0', red: '#c83028', gold: '#f8d038', green: '#30a038' };
const FONT = { fontFamily: 'monospace', fontStyle: 'bold', fontSize: '8px', color: COL.ink, padding: { top: 1, bottom: 1 } };

export const TYPE_COLOR = {
  Normal: 0xa8a878, Fire: 0xf08030, Water: 0x6890f0, Grass: 0x78c850, Electric: 0xf8d030, Ice: 0x98d8d8, Fighting: 0xc03028,
  Poison: 0xa040a0, Ground: 0xe0c068, Flying: 0xa890f0, Psychic: 0xf85888, Bug: 0xa8b820, Rock: 0xb8a038, Ghost: 0x705898,
  Dragon: 0x7038f8, Dark: 0x705848, Steel: 0xb8b8d0,
};
export const TYPE_PT = {
  Normal: 'Normal', Fire: 'Fogo', Water: 'Água', Grass: 'Planta', Electric: 'Elétrico', Ice: 'Gelo', Fighting: 'Lutador',
  Poison: 'Veneno', Ground: 'Terra', Flying: 'Voador', Psychic: 'Psíquico', Bug: 'Inseto', Rock: 'Pedra', Ghost: 'Fantasma',
  Dragon: 'Dragão', Dark: 'Sombrio', Steel: 'Aço',
};
const FALLBACK_TYPES = { Treecko: ['Grass'], Torchic: ['Fire'], Mudkip: ['Water'] };
export const typesOf = (species) => SPECIES[species]?.types || FALLBACK_TYPES[species] || ['Normal'];
export const STATUS_PT = { par: 'PAR', brn: 'QUE', psn: 'ENV', tox: 'ENV', slp: 'DOR', frz: 'CON' };

export function txt(scene, x, y, str, style = {}) {
  return scene.add.text(x, y, str, { ...FONT, ...style });
}
export function fmtTime(sec) {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}
export const sfx = (n) => { try { audio.sfx(n); } catch { /* áudio opcional */ } };

/** Painel estilo GBA (borda azul-escura, miolo branco). Retorna Graphics. */
export function panel(scene, x, y, w, h, { fill = 0xf8f8f8, border = 0x283048, line = 0x5878c8 } = {}) {
  const g = scene.add.graphics();
  g.fillStyle(border).fillRoundedRect(x, y, w, h, 3);
  g.fillStyle(fill).fillRoundedRect(x + 1, y + 1, w - 2, h - 2, 2);
  g.lineStyle(1, line).strokeRoundedRect(x + 2.5, y + 2.5, w - 5, h - 5, 2);
  return g;
}

/** Barra de HP (Graphics). Cor muda: verde > 50%, amarelo > 20%, vermelho. */
export function drawHpBar(g, x, y, w, hp, max, h = 3) {
  g.fillStyle(0x383838).fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle(0xd8d8d8).fillRect(x, y, w, h);
  if (!max) return;
  const frac = Math.max(0, Math.min(1, hp / max));
  const fw = hp > 0 ? Math.max(1, Math.round(w * frac)) : 0;
  const c = frac > 0.5 ? 0x30c050 : frac > 0.2 ? 0xe8c020 : 0xe03030;
  g.fillStyle(c).fillRect(x, y, fw, h);
  g.fillStyle(0xffffff, 0.35).fillRect(x, y, fw, 1);
}

export function drawTriangle(g, x, y, dir = 'right', s = 3, color = 0x283048) {
  g.fillStyle(color);
  if (dir === 'right') g.fillTriangle(x, y - s, x, y + s, x + s, y);
  else if (dir === 'down') g.fillTriangle(x - s, y, x + s, y, x, y + s);
  else if (dir === 'up') g.fillTriangle(x - s, y, x + s, y, x, y - s);
  else g.fillTriangle(x, y - s, x, y + s, x - s, y);
}

// ---------- repetição de direção (segurar) ----------
export class Repeater {
  constructor() { this.t = {}; }
  fire(btn) {
    if (input.justPressed(btn)) { this.t[btn] = 0; return true; }
    if (input.isDown(btn)) {
      this.t[btn] = (this.t[btn] ?? 0) + 1;
      return this.t[btn] > 16 && (this.t[btn] - 16) % 4 === 0;
    }
    this.t[btn] = 0;
    return false;
  }
}

/** Lista vertical com cursor. items: [{label, right?, disabled?}] */
export class ListMenu {
  constructor(scene, { x, y, w, items, rows, rowH = 12, withPanel = true, cursor = 0, onSelect, onCancel, onMove, labelColor, depth = 0 }) {
    this.scene = scene; this.items = items; this.rows = rows ?? items.length; this.rowH = rowH;
    this.x = x; this.y = y; this.w = w; this.cursor = cursor; this.top = 0;
    this.onSelect = onSelect; this.onCancel = onCancel; this.onMove = onMove;
    this.enabled = true; this.armed = false; this.rep = new Repeater();
    const h = this.rows * rowH + 8;
    this.root = scene.add.container(0, 0).setDepth(depth);
    if (withPanel) this.root.add(panel(scene, x, y, w, h));
    this.arrow = scene.add.graphics();
    this.more = scene.add.graphics();
    this.root.add([this.arrow, this.more]);
    this.labels = []; this.rights = [];
    for (let i = 0; i < this.rows; i++) {
      const l = txt(scene, x + 12, y + 4 + i * rowH + 1, '', labelColor ? { color: labelColor } : {});
      const r = txt(scene, x + w - 6, y + 4 + i * rowH + 1, '', {}).setOrigin(1, 0);
      this.labels.push(l); this.rights.push(r); this.root.add([l, r]);
    }
    this.clampCursor();
    this.redraw();
  }
  clampCursor() {
    const n = this.items.length;
    this.cursor = n ? Math.max(0, Math.min(n - 1, this.cursor)) : 0;
    if (this.cursor < this.top) this.top = this.cursor;
    if (this.cursor >= this.top + this.rows) this.top = this.cursor - this.rows + 1;
    this.top = Math.max(0, Math.min(this.top, Math.max(0, n - this.rows)));
  }
  setItems(items, keepCursor = true) {
    this.items = items;
    if (!keepCursor) { this.cursor = 0; this.top = 0; }
    this.clampCursor(); this.redraw();
  }
  get current() { return this.items[this.cursor]; }
  redraw() {
    for (let i = 0; i < this.rows; i++) {
      const it = this.items[this.top + i];
      this.labels[i].setText(it ? it.label : '').setColor(it?.disabled ? COL.soft : COL.ink);
      this.rights[i].setText(it?.right ?? '').setColor(it?.disabled ? COL.soft : COL.ink);
    }
    this.arrow.clear();
    if (this.items.length) drawTriangle(this.arrow, this.x + 6, this.y + 4 + (this.cursor - this.top) * this.rowH + 5, 'right', 3);
    this.more.clear();
    if (this.top > 0) drawTriangle(this.more, this.x + this.w - 8, this.y + 2, 'up', 2);
    if (this.top + this.rows < this.items.length) drawTriangle(this.more, this.x + this.w - 8, this.y + this.rows * this.rowH + 6, 'down', 2);
  }
  update() {
    if (!this.armed) { this.armed = true; return; } // ignora o frame de criação
    if (!this.enabled) return;
    const n = this.items.length;
    let moved = 0;
    if (this.rep.fire('up')) moved = -1;
    else if (this.rep.fire('down')) moved = 1;
    if (moved && n > 1) {
      this.cursor = (this.cursor + moved + n) % n;
      this.clampCursor(); this.redraw(); sfx('select'); this.onMove?.(this.cursor, this.current);
    }
    if (input.justPressed('a') && n) {
      if (this.current.disabled) { sfx('bump'); return; }
      sfx('select'); this.onSelect?.(this.cursor, this.current);
    } else if (input.justPressed('b') && this.onCancel) { sfx('cancel'); this.onCancel(); }
  }
  setVisible(v) { this.root.setVisible(v); return this; }
  destroy() { this.root.destroy(); }
}

/** Menu SIM/NÃO pequeno. cb(true|false). B = NÃO. */
export function yesNo(scene, cb, { x = 180, y = 70, depth = 50 } = {}) {
  const lm = new ListMenu(scene, {
    x, y, w: 52, rowH: 12, depth, items: [{ label: 'SIM' }, { label: 'NÃO' }], cursor: 0,
    onSelect: (i) => cb(i === 0), onCancel: () => cb(false),
  });
  return lm;
}

/** Caixa de mensagem na base com efeito máquina de escrever. A avança, B acelera. */
export class MsgBox {
  constructor(scene, { x = 2, y = 112, w = 236, h = 46, depth = 40 } = {}) {
    this.scene = scene; this.x = x; this.y = y; this.w = w; this.h = h;
    this.root = scene.add.container(0, 0).setDepth(depth).setVisible(false);
    this.root.add(panel(scene, x, y, w, h));
    this.text = txt(scene, x + 8, y + 7, '', { wordWrap: { width: w - 24 }, lineSpacing: 3 });
    this.arrow = scene.add.graphics();
    drawTriangle(this.arrow, x + w - 12, y + h - 9, 'down', 3);
    this.root.add([this.text, this.arrow]);
    this.pages = []; this.full = ''; this.count = 0; this.cb = null; this.active = false; this.armed = false; this.t = 0;
  }
  /** lines: string | string[]. Chama cb ao fim. */
  say(lines, cb, hold = false) {
    this.hold = hold;
    const list = Array.isArray(lines) ? lines : [lines];
    this.pages = [];
    for (const ln of list) {
      const wrapped = this.text.getWrappedText(ln);
      for (let i = 0; i < wrapped.length || i === 0; i += 3) this.pages.push(wrapped.slice(i, i + 3).join('\n'));
    }
    this.cb = cb; this.active = true; this.armed = false; this.root.setVisible(true);
    this.next();
  }
  next() {
    this.full = this.pages.shift() ?? '';
    this.count = 0; this.text.setText(''); this.arrow.setVisible(false);
  }
  get typing() { return this.count < this.full.length; }
  update() {
    if (!this.active) return;
    if (!this.armed) { this.armed = true; return; }
    this.t++;
    const speed = [0.5, 1, 3][state.settings.textSpeed] ?? 1;
    if (this.typing) {
      this.count = Math.min(this.full.length, this.count + speed * (input.isDown('b') ? 4 : 1));
      this.text.setText(this.full.slice(0, Math.floor(this.count)));
      if (input.justPressed('a')) { this.count = this.full.length; this.text.setText(this.full); }
      if (!this.typing) this.arrow.setVisible(!this.hold);
      return;
    }
    if (this.hold && !this.pages.length) { // pergunta: mantém a caixa e devolve o controle
      this.hold = false; this.active = false; this.arrow.setVisible(false);
      const cb = this.cb; this.cb = null; cb?.();
      return;
    }
    this.arrow.setVisible(this.pages.length > 0 || this.cb != null ? (this.t >> 3) % 2 === 0 : false);
    if (input.justPressed('a') || input.justPressed('b')) {
      sfx('select');
      if (this.pages.length) { this.next(); return; }
      this.active = false; this.root.setVisible(false);
      const cb = this.cb; this.cb = null; cb?.();
    }
  }
  hide() { this.active = false; this.root.setVisible(false); }
  destroy() { this.root.destroy(); }
}

// ---------- sprite de Pokémon (Showdown gen3 se carregar; senão placeholder por tipo) ----------
const failedSprites = new Set();
const monId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

/** Container size×size centrado em (x,y). Troca o placeholder pelo sprite real quando carregar. */
export function monSprite(scene, species, x, y, size = 32) {
  const c = scene.add.container(x, y);
  const t = typesOf(species);
  const g = scene.add.graphics();
  const col = TYPE_COLOR[t[0]] ?? 0xa8a878;
  const r = size / 2;
  g.fillStyle(0x000000, 0.18).fillEllipse(0, r * 0.8, size * 0.8, size * 0.22);
  g.fillStyle(col).fillCircle(0, 0, r * 0.78);
  g.fillStyle(0xffffff, 0.25).fillCircle(-r * 0.25, -r * 0.3, r * 0.3);
  g.fillStyle(0x202020).fillRect(-r * 0.35, -r * 0.1, Math.max(2, r * 0.18), Math.max(2, r * 0.3));
  g.fillRect(r * 0.2, -r * 0.1, Math.max(2, r * 0.18), Math.max(2, r * 0.3));
  c.add(g);
  c.placeholder = g;
  // offline-first (ADR-0003): sprite local listado no manifesto; remoto só se SPRITES ONLINE estiver ligado
  const src = spriteSources(species, false, { manifest: scene.cache.json.get(SPRITE_MANIFEST_KEY) || null, remote: state.settings.remoteSprites !== false })[0];
  if (!src) return c;
  const id = monId(species);
  const key = `sysmon_${id}`;
  const apply = () => {
    if (!c.scene || !scene.textures.exists(key)) return;
    const img = scene.add.image(0, 0, key);
    img.setScale(size / Math.max(img.width, img.height));
    g.setVisible(false); c.add(img);
  };
  if (scene.textures.exists(key)) apply();
  else if (!failedSprites.has(key)) {
    try {
      scene.load.setCORS?.('anonymous');
      scene.load.image(key, src.url);
      scene.load.once(`filecomplete-image-${key}`, apply);
      scene.load.on('loaderror', (f) => { if (f.key === key) failedSprites.add(key); });
      if (!scene.load.isLoading()) scene.load.start();
    } catch { failedSprites.add(key); }
  }
  return c;
}

// ---------- pilha de telas (usada por Menu e Title) ----------
/** Tela: objeto com update() e destroy(); opcionalmente setVisible(v). */
export class ScreenStack {
  constructor() { this.stack = []; }
  get top() { return this.stack[this.stack.length - 1]; }
  get size() { return this.stack.length; }
  push(screen) {
    this.top?.setVisible?.(false);
    this.stack.push(screen);
    return screen;
  }
  pop() {
    const s = this.stack.pop();
    s?.destroy();
    this.top?.setVisible?.(true);
    this.top?.onResume?.();
  }
  update() { this.top?.update(); }
  clear() { while (this.stack.length) this.stack.pop().destroy(); }
}

// ---------- tela base (menus do Start e do título) ----------
/** Base: container raiz + fundo + cabeçalho. */
export class Screen {
  constructor(scene, title) {
    this.scene = scene;
    this.root = scene.add.container(0, 0).setDepth(20);
    const g = scene.add.graphics();
    g.fillStyle(0x7fb0c8).fillRect(0, 0, W, H);
    g.fillStyle(0x6fa0b8);
    for (let y = 0; y < H; y += 8) g.fillRect(((y / 8) % 2) * 8, y, W, 4);
    g.fillStyle(0x283048).fillRect(0, 0, W, 13);
    g.fillStyle(0x5878c8).fillRect(0, 13, W, 1);
    this.root.add(g);
    this.root.add(txt(scene, 6, 2, title, { color: COL.white }));
    this.msg = new MsgBox(scene, { depth: 60 });
    this.modal = null;
  }
  add(...o) { this.root.add(o); return o[0]; }
  mountList(lm) { this.root.add(lm.root); return lm; }
  setVisible(v) { this.root.setVisible(v); if (!v) this.msg.hide(); }
  destroy() { this.modal?.destroy(); this.msg.destroy(); this.root.destroy(); }
  /** Retorna true se um modal/mensagem consumiu o frame. */
  tickOverlays() {
    if (this.msg.active) { this.msg.update(); return true; }
    if (this.modal) { this.modal.update(); return true; }
    return false;
  }
  closeModal() { this.modal?.destroy(); this.modal = null; }
}


/** selo de legalidade no formato ATUAL do save: '' | 'RESTRITO' | 'AJUSTAR' */
export function legalityTag(m, format = state.format) {
  const lg = m?.legality;
  if (!lg || lg.format !== format || lg.status === 'LEGAL') return '';
  return lg.status === 'RESTRICTED' ? 'RESTRITO' : 'AJUSTAR';
}
