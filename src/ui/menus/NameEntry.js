// Entrada de nome por seleção de letras (D-pad/A/B) — funciona em touch. Dono: Sistemas.
import { input } from '../../input.js';
import { COL, Repeater, panel, sfx, txt } from './kit.js';

const UPPER = ['ABCDEFGHIJ', 'KLMNOPQRST', 'UVWXYZÇ-.!', '0123456789'];
const LOWER = ['abcdefghij', 'klmnopqrst', 'uvwxyzç-.!', '0123456789'];
const CTRL = ['aA', 'APAGAR', 'OK'];

export class NameEntry {
  constructor(scene, { maxLen = 7, initial = '', onDone, x = 10, y = 36 }) {
    this.scene = scene; this.maxLen = maxLen; this.name = initial.slice(0, maxLen); this.onDone = onDone;
    this.cx = 0; this.cy = 0; this.lower = false; this.rep = new Repeater(); this.armed = false;
    this.x = x; this.y = y;
    this.root = scene.add.container(0, 0).setDepth(30);
    this.root.add(txt(scene, 120, y - 22, 'QUAL É O SEU NOME?', { color: COL.white, backgroundColor: '#283048', padding: { x: 4, y: 2 } }).setOrigin(0.5, 0));
    this.root.add(panel(scene, x, y, 220, 90));
    this.slots = scene.add.graphics(); this.root.add(this.slots);
    this.nameTxts = [];
    for (let i = 0; i < maxLen; i++) {
      const t = txt(scene, 120 - maxLen * 8 + i * 16 + 8, y - 9, '', { color: COL.white, fontSize: '10px' }).setOrigin(0.5, 0);
      this.nameTxts.push(t); this.root.add(t);
    }
    this.cells = scene.add.container(0, 0); this.root.add(this.cells);
    this.cursorG = scene.add.graphics(); this.root.add(this.cursorG);
    this.hint = txt(scene, 120, y + 96, 'A: letra   B: apagar   START: OK', { color: COL.white, backgroundColor: '#283048', padding: { x: 3, y: 1 } }).setOrigin(0.5, 0);
    this.root.add(this.hint);
    this.build();
  }
  rows() { return this.lower ? LOWER : UPPER; }
  cellPos(cx, cy) { return cy < 4 ? { x: this.x + 12 + cx * 20, y: this.y + 8 + cy * 16, w: 16 } : { x: this.x + 14 + cx * 70, y: this.y + 8 + cy * 16, w: 62 }; }
  build() {
    const { scene } = this;
    this.cells.removeAll(true);
    this.rows().forEach((row, cy) => [...row].forEach((ch, cx) => {
      const p = this.cellPos(cx, cy);
      this.cells.add(txt(scene, p.x + 8, p.y + 2, ch).setOrigin(0.5, 0));
    }));
    CTRL.forEach((c, cx) => {
      const p = this.cellPos(cx, 4);
      this.cells.add(txt(scene, p.x + 31, p.y + 2, cx === 0 ? (this.lower ? 'MAIÚSC.' : 'minúsc.') : c, { color: COL.blue }).setOrigin(0.5, 0));
    });
    this.redraw();
  }
  redraw() {
    this.slots.clear();
    this.slots.fillStyle(0x283048).fillRoundedRect(120 - this.maxLen * 8 - 4, this.y - 10, this.maxLen * 16 + 8, 14, 3);
    for (let i = 0; i < this.maxLen; i++) this.slots.fillStyle(i === this.name.length ? 0xf8d038 : 0x7888b0).fillRect(120 - this.maxLen * 8 + i * 16 + 2, this.y + 1, 12, 1);
    this.nameTxts.forEach((t, i) => t.setText(this.name[i] ?? ''));
    const g = this.cursorG; g.clear();
    const p = this.cellPos(this.cx, this.cy);
    g.lineStyle(1, 0xe03030).strokeRoundedRect(p.x - 1, p.y - 1, p.w + 2, 14, 2);
  }
  press(ch) {
    if (this.name.length < this.maxLen) { this.name += ch; sfx('select'); } else sfx('bump');
    this.redraw();
  }
  finish() { sfx('select'); this.onDone?.(this.name.trim()); }
  update() {
    if (!this.armed) { this.armed = true; return; }
    let dx = 0; let dy = 0;
    if (this.rep.fire('left')) dx = -1; else if (this.rep.fire('right')) dx = 1;
    if (this.rep.fire('up')) dy = -1; else if (this.rep.fire('down')) dy = 1;
    if (dx || dy) {
      if (this.cy === 4 && dy === -1) this.cx = [1, 4, 8][this.cx];
      else if (this.cy === 3 && dy === 1) this.cx = Math.min(2, Math.floor(this.cx / 4));
      else if (this.cy === 4) this.cx = (this.cx + dx + 3) % 3;
      else this.cx = (this.cx + dx + 10) % 10;
      this.cy = (this.cy + dy + 5) % 5;
      if (this.cy === 4 && this.cx > 2) this.cx = 2;
      sfx('select'); this.redraw();
    }
    if (input.justPressed('b')) {
      if (this.name.length) { this.name = this.name.slice(0, -1); sfx('cancel'); this.redraw(); }
    } else if (input.justPressed('start')) this.finish();
    else if (input.justPressed('a')) {
      if (this.cy < 4) this.press(this.rows()[this.cy][this.cx]);
      else if (this.cx === 0) { this.lower = !this.lower; sfx('select'); this.build(); }
      else if (this.cx === 1) { this.name = this.name.slice(0, -1); sfx('cancel'); this.redraw(); }
      else this.finish();
    }
  }
  destroy() { this.root.destroy(); }
}
