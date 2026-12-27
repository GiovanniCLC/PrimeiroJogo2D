// Componentes de UI estilo GBA: caixa de texto (máquina de escrever), menus em grade, caixas de HP.
import Phaser from 'phaser';
import { GBA_W as W } from '@aventura/core/constants.js';
import { input, audio } from '@aventura/core/services.js';
import { STATUS_BADGE, STATUS_COLOR } from '@aventura/core/battle/protocol.js';

export const FONT = { fontFamily: 'monospace', fontSize: '8px', color: '#202020' };
export const INK = '#202020';

export function drawFrame(g, x, y, w, h, accent = 0xd8603c) {
  g.fillStyle(0x384050).fillRect(x, y, w, h);
  g.fillStyle(0xf8f8f8).fillRect(x + 2, y + 2, w - 4, h - 4);
  g.lineStyle(1, accent).strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
}

export const hpColor = (r) => (r > 0.5 ? 0x48c048 : r > 0.2 ? 0xf8c030 : 0xe03830);

// ---------------------------------------------------------------- TextBox
export class TextBox {
  constructor(scene) {
    this.scene = scene;
    this.g = scene.add.graphics().setDepth(20);
    drawFrame(this.g, 0, 112, W, 48);
    this.text = scene.add.text(11, 122, '', { ...FONT, lineSpacing: 7 }).setDepth(21);
    this.meter = scene.add.text(0, 0, '', { ...FONT, wordWrap: { width: W - 28 } }).setVisible(false);
    this.arrow = scene.add.graphics().setDepth(21).setVisible(false);
    this.arrow.fillStyle(0xd8603c).fillTriangle(0, 0, 7, 0, 3.5, 4);
    this.arrow.setPosition(W - 16, 147);
    this.state = 'idle';
    this.blink = 0;
  }

  /** Mostra texto fixo (sem efeito, sem espera). */
  show(text) {
    this.cancel();
    this.text.setText(text);
  }

  clear() { this.cancel(); this.text.setText(''); }

  cancel() {
    this.state = 'idle';
    this.arrow.setVisible(false);
    const r = this.resolve; this.resolve = null;
    r?.(false);
  }

  /**
   * Digita `text`. wait=true: espera A/B (seta piscando). wait=false: avança sozinho após `hold` ms (A/B encurta).
   * Textos com mais de 2 linhas viram várias páginas (sempre aguardam A).
   */
  say(text, { wait = false, hold = 650 } = {}) {
    this.cancel();
    const lines = this.meter.getWrappedText(text);
    this.pages = [];
    for (let i = 0; i < lines.length; i += 2) this.pages.push(lines.slice(i, i + 2).join('\n'));
    if (!this.pages.length) this.pages = [''];
    this.pageIdx = 0;
    this.wait = wait;
    this.hold = hold;
    this.startPage();
    return new Promise((res) => { this.resolve = res; });
  }

  startPage() {
    this.full = this.pages[this.pageIdx];
    this.shown = 0;
    this.text.setText('');
    this.arrow.setVisible(false);
    this.state = 'typing';
  }

  finish() {
    this.state = 'idle';
    this.arrow.setVisible(false);
    const r = this.resolve; this.resolve = null;
    r?.(true);
  }

  update(dt) {
    if (this.state === 'idle') return;
    const press = input.justPressed('a') || input.justPressed('b');
    const fast = input.isDown('a') || input.isDown('b');
    if (this.state === 'typing') {
      this.shown += dt * (fast ? 0.3 : 0.05);
      if (press) this.shown = this.full.length;
      const n = Math.min(this.full.length, Math.floor(this.shown));
      this.text.setText(this.full.slice(0, n));
      if (n >= this.full.length) {
        const last = this.pageIdx === this.pages.length - 1;
        this.timer = this.hold;
        this.state = !last || this.wait ? 'wait' : 'hold';
        this.blink = 0;
      }
    } else if (this.state === 'hold') {
      this.timer -= dt;
      if (this.timer <= 0 || press) this.finish();
    } else if (this.state === 'wait') {
      this.blink += dt;
      this.arrow.setVisible(Math.floor(this.blink / 350) % 2 === 0);
      if (press) {
        audio.sfx('select');
        if (this.pageIdx < this.pages.length - 1) { this.pageIdx++; this.startPage(); } else this.finish();
      }
    }
  }
}

// ---------------------------------------------------------------- Menu em grade
export class Menu {
  /**
   * items: [{label, disabled?, color?}], cols, x/y (1º texto), cellW/cellH, panel {x,y,w,h}, rows (linhas visíveis, p/ rolagem).
   * Callbacks: onSelect(item, i), onBack(), onMove(i).
   */
  constructor(scene, o) {
    this.scene = scene;
    Object.assign(this, { items: o.items, cols: o.cols || 1, x: o.x, y: o.y, cellW: o.cellW || 0, cellH: o.cellH || 12,
      onSelect: o.onSelect, onBack: o.onBack, onMove: o.onMove, rows: o.rows || Math.ceil(o.items.length / (o.cols || 1)) });
    this.index = o.index || 0;
    this.scroll = 0;
    this.objs = [...(o.extras || [])];
    const d = o.depth || 30;
    if (o.panel) {
      const g = scene.add.graphics().setDepth(d);
      drawFrame(g, o.panel.x, o.panel.y, o.panel.w, o.panel.h);
      this.objs.push(g);
    }
    this.texts = this.items.map((it) => {
      const t = scene.add.text(0, 0, it.label, { ...FONT, color: it.color || (it.disabled ? '#989898' : INK) }).setDepth(d + 1);
      this.objs.push(t);
      return t;
    });
    this.cursor = scene.add.graphics().setDepth(d + 2);
    this.cursor.fillStyle(0xc83828).fillTriangle(0, 0, 0, 7, 4, 3.5);
    this.objs.push(this.cursor);
    this.more = scene.add.graphics().setDepth(d + 2);
    this.objs.push(this.more);
    this.layout();
  }

  layout() {
    const per = this.cols;
    const first = this.scroll * per;
    this.texts.forEach((t, i) => {
      const vis = i >= first && i < first + this.rows * per;
      t.setVisible(vis);
      if (vis) t.setPosition(this.x + ((i - first) % per) * this.cellW + 8, this.y + Math.floor((i - first) / per) * this.cellH);
    });
    const t = this.texts[this.index];
    this.cursor.setPosition(t.x - 8, t.y + 1);
    this.more.clear();
    const total = Math.ceil(this.items.length / per);
    if (total > this.rows) {
      const cx = this.x + this.cols * this.cellW + 2;
      this.more.fillStyle(0x384050);
      if (this.scroll > 0) this.more.fillTriangle(cx, this.y + 4, cx + 6, this.y + 4, cx + 3, this.y);
      if (this.scroll + this.rows < total) { const by = this.y + this.rows * this.cellH - 2; this.more.fillTriangle(cx, by, cx + 6, by, cx + 3, by + 4); }
    }
    this.onMove?.(this.index, this.items[this.index]);
  }

  destroy() { this.objs.forEach((o) => o.destroy()); this.objs = []; this.dead = true; }

  update() {
    if (this.dead) return;
    let i = this.index;
    const c = this.cols;
    if (input.justPressed('up')) i -= c;
    else if (input.justPressed('down')) i += c;
    else if (input.justPressed('left') && i % c > 0) i -= 1;
    else if (input.justPressed('right') && i % c < c - 1) i += 1;
    if (i !== this.index && i >= 0 && i < this.items.length) {
      this.index = i;
      const row = Math.floor(i / c);
      if (row < this.scroll) this.scroll = row;
      if (row >= this.scroll + this.rows) this.scroll = row - this.rows + 1;
      this.layout();
    }
    if (input.justPressed('a')) {
      const it = this.items[this.index];
      if (it.disabled) { this.onDisabled?.(it, this.index); return; }
      audio.sfx('select');
      this.onSelect?.(it, this.index);
    } else if (input.justPressed('b') && this.onBack) {
      audio.sfx('cancel');
      this.onBack();
    }
  }
}

// ---------------------------------------------------------------- Caixa de HP
export class MonBox {
  /** player=true: mostra números de HP e barra de EXP. */
  constructor(scene, x, y, w, h, player) {
    this.scene = scene;
    this.player = player;
    this.w = w;
    this.barW = w - 44;
    const c = this.c = scene.add.container(x, y).setDepth(6);
    this.homeX = x;
    const g = scene.add.graphics();
    g.fillStyle(0x384050).fillRoundedRect(0, 0, w, h, 4);
    g.fillStyle(0xf8f0d8).fillRoundedRect(2, 2, w - 4, h - 4, 3);
    g.fillStyle(0xe8d8a8).fillRect(4, 12, w - 8, 1);
    this.name = scene.add.text(6, 3, '', FONT);
    this.lvl = scene.add.text(w - 6, 3, '', FONT).setOrigin(1, 0);
    this.hpLabel = scene.add.text(6, 15, 'HP', { ...FONT, color: '#d86020', fontStyle: 'bold' });
    this.badge = scene.add.graphics();
    this.badgeText = scene.add.text(0, 0, '', { ...FONT, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    const bx = 26;
    this.barBg = scene.add.rectangle(bx - 1, 19.5, this.barW + 2, 6, 0x384050).setOrigin(0, 0.5);
    this.barBack = scene.add.rectangle(bx, 19.5, this.barW, 4, 0x707880).setOrigin(0, 0.5);
    this.bar = scene.add.rectangle(bx, 19.5, this.barW, 4, 0x48c048).setOrigin(0, 0.5);
    this.nums = scene.add.text(w - 6, 23, '', FONT).setOrigin(1, 0);
    c.add([g, this.name, this.lvl, this.hpLabel, this.badge, this.badgeText, this.barBg, this.barBack, this.bar, this.nums]);
    if (player) {
      this.xpLabel = scene.add.text(6, h - 12, 'EXP', { ...FONT, color: '#3070d0', fontStyle: 'bold', fontSize: '6px' });
      this.xpBg = scene.add.rectangle(bx - 1, h - 7, this.barW + 2, 4, 0x384050).setOrigin(0, 0.5);
      this.xpBack = scene.add.rectangle(bx, h - 7, this.barW, 2, 0x707880).setOrigin(0, 0.5);
      this.xp = scene.add.rectangle(bx, h - 7, this.barW, 2, 0x40a0f0).setOrigin(0, 0.5);
      c.add([this.xpLabel, this.xpBg, this.xpBack, this.xp]);
    }
    c.setVisible(false);
    this.ratio = 1;
    this.cur = 0; this.max = 1;
  }

  setMon({ name, level, cur, max, status, expFrac }) {
    this.name.setText(String(name).slice(0, 10));
    this.setLevel(level);
    this.cur = cur; this.max = max;
    this.setBar(max ? cur / max : 0);
    this.setStatus(status);
    if (this.player) { this.nums.setText(`${cur}/${max}`); this.setExp(expFrac ?? 0); }
    this.c.setVisible(true);
  }

  setLevel(lv) { this.lvl.setText(`Nv${lv}`); }

  setBar(r) {
    r = Phaser.Math.Clamp(r, 0, 1);
    this.ratio = r;
    this.bar.setScale(r, 1).setFillStyle(hpColor(r)).setVisible(r > 0);
  }

  setStatus(status) {
    this.badge.clear();
    const b = STATUS_BADGE[status];
    this.badgeText.setText(b || '');
    this.hpLabel.setVisible(!b);
    if (b) {
      this.badge.fillStyle(0x384050).fillRoundedRect(4, 13, 21, 11, 2);
      this.badge.fillStyle(STATUS_COLOR[status]).fillRoundedRect(5, 14, 19, 9, 2);
      this.badgeText.setPosition(14.5, 18.5);
    }
  }

  setExp(f) { this.xp?.setScale(Phaser.Math.Clamp(f, 0, 1), 1).setVisible(f > 0.001); }

  /** Anima o HP até `cur`. Resolve ao terminar. */
  animateHp(cur, max = this.max) {
    this.max = max;
    const from = this.cur;
    this.cur = cur;
    const delta = Math.abs(cur - from);
    if (!delta) return Promise.resolve();
    const dur = Phaser.Math.Clamp((delta / max) * 1400, 300, 1300);
    const proxy = { v: from };
    this.scene.tweens.killTweensOf(this.proxy);
    this.proxy = proxy;
    return new Promise((res) => {
      this.scene.tweens.add({
        targets: proxy, v: cur, duration: dur, ease: 'Linear',
        onUpdate: () => {
          this.setBar(proxy.v / max);
          if (this.player) this.nums.setText(`${Math.ceil(proxy.v)}/${max}`);
        },
        onComplete: () => { this.setBar(cur / max); if (this.player) this.nums.setText(`${cur}/${max}`); res(); },
      });
    });
  }

  animateExp(to, from = null) {
    if (!this.xp) return Promise.resolve();
    const start = from ?? this.xp.scaleX;
    const proxy = { v: start };
    return new Promise((res) => {
      this.scene.tweens.add({
        targets: proxy, v: to, duration: Math.max(200, Math.abs(to - start) * 1200), ease: 'Linear',
        onUpdate: () => this.setExp(proxy.v),
        onComplete: () => { this.setExp(to); res(); },
      });
    });
  }

  slideIn(fromDx) {
    this.c.setVisible(true).setX(this.homeX + fromDx);
    return new Promise((res) => this.scene.tweens.add({ targets: this.c, x: this.homeX, duration: 350, ease: 'Cubic.easeOut', onComplete: res }));
  }
  hide() { this.c.setVisible(false); }
  get visible() { return this.c.visible; }
}
