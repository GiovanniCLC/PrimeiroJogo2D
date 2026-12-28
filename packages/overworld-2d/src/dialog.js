// DialogBox estilo GBA — dono: Overworld. API do contrato: say(), choice(), active, update().
import { GBA_W, SCREEN_W, SCREEN_H } from '@aventura/core/constants.js';
import { input, audio } from '@aventura/core/services.js';
import { state } from '@aventura/core/state/index.js';

// caixa de 240 de largura no rodapé da tela 16:9, centralizada (ADR-0016; a interface 16:9 completa vem depois)
const W = GBA_W;
const OX = (SCREEN_W - GBA_W) / 2;
const BOX_Y = SCREEN_H - 48 - 4;
const BOX_H = 48;
const TEXT_X = OX + 13;
const TEXT_Y = BOX_Y + 9;
const WRAP_PX = 212;
const LINES_PER_PAGE = 2;
const CPS_BY_SPEED = [22, 42, 90]; // caracteres por segundo (Opções: lenta, média, rápida)
const DEPTH = 10000; // acima da luz do dia (8000) e do banner do mapa (9000)
const FONT = { fontFamily: 'monospace', fontSize: '8px', color: '#303030', lineSpacing: 6 };

export class DialogBox {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.mode = null; // 'say' | 'choice'
    this.pages = [];
    this.page = '';
    this.shown = 0;
    this.acc = 0;
    this.cb = null;
    this.options = [];
    this.sel = 0;
    this.build();
  }

  build() {
    const s = this.scene;
    const g = s.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    // moldura da caixa
    g.fillStyle(0x384868).fillRect(OX + 1, BOX_Y + 1, W - 2, BOX_H - 2);
    g.fillStyle(0xf8f8f8).fillRect(OX + 3, BOX_Y + 3, W - 6, BOX_H - 6);
    g.lineStyle(1, 0xa0a8c8).strokeRect(OX + 4.5, BOX_Y + 4.5, W - 9, BOX_H - 9);
    this.frame = g;
    this.text = s.add.text(TEXT_X, TEXT_Y, '', FONT).setScrollFactor(0).setDepth(DEPTH + 1);
    this.measure = s.add.text(0, 0, '', { ...FONT, wordWrap: { width: WRAP_PX, useAdvancedWrap: true } }).setVisible(false);
    if (s.textures.exists('ui_arrow')) {
      this.arrow = s.add.image(OX + W - 14, BOX_Y + BOX_H - 12, 'ui_arrow');
    } else {
      this.arrow = s.add.text(OX + W - 17, BOX_Y + BOX_H - 17, 'v', { ...FONT, color: '#d03030' });
    }
    this.arrow.setScrollFactor(0).setDepth(DEPTH + 1).setVisible(false);
    s.tweens.add({ targets: this.arrow, alpha: { from: 1, to: 0.15 }, duration: 380, yoyo: true, repeat: -1 });

    // caixa de escolha
    this.cbox = s.add.graphics().setScrollFactor(0).setDepth(DEPTH + 2).setVisible(false);
    this.ctext = s.add.text(0, 0, '', { ...FONT, lineSpacing: 5 }).setScrollFactor(0).setDepth(DEPTH + 3).setVisible(false);
    this.cursor = s.add.text(0, 0, '>', { ...FONT, color: '#d03030' }).setScrollFactor(0).setDepth(DEPTH + 3).setVisible(false);
    this.setBoxVisible(false);
  }

  setBoxVisible(v) {
    this.frame.setVisible(v);
    this.text.setVisible(v);
    if (!v) this.arrow.setVisible(false);
  }

  wrap(str) {
    // quebra em linhas que cabem na caixa (respeita '\n' explícito)
    return this.measure.getWrappedText(str);
  }

  say(lines, cb) {
    const arr = Array.isArray(lines) ? lines : [lines];
    this.pages = [];
    for (const str of arr) {
      const wrapped = this.wrap(String(str));
      for (let i = 0; i < wrapped.length; i += LINES_PER_PAGE) {
        this.pages.push(wrapped.slice(i, i + LINES_PER_PAGE).join('\n'));
      }
    }
    if (!this.pages.length) this.pages.push('');
    this.cb = cb || null;
    this.mode = 'say';
    this.active = true;
    this.hideChoice();
    this.setBoxVisible(true);
    this.nextPage();
  }

  nextPage() {
    this.page = this.pages.shift();
    this.shown = 0;
    this.acc = 0;
    this.text.setText('');
    this.arrow.setVisible(false);
  }

  choice(options, cb) {
    this.options = options;
    this.cb = cb || null;
    this.sel = 0;
    this.mode = 'choice';
    this.active = true;
    const longest = Math.max(...options.map((o) => o.length));
    const w = Math.max(30, longest * 5 + 20);
    const h = options.length * 13 + 8;
    const x = OX + W - w - 2;
    const y = BOX_Y - h - 1;
    this.cbox.clear();
    this.cbox.fillStyle(0x384868).fillRect(x, y, w, h);
    this.cbox.fillStyle(0xf8f8f8).fillRect(x + 2, y + 2, w - 4, h - 4);
    this.cbox.setVisible(true);
    this.ctext.setPosition(x + 12, y + 6).setText(options.join('\n')).setVisible(true);
    this.cursorBase = { x: x + 5, y: y + 6 };
    this.updateCursor();
    this.cursor.setVisible(true);
  }

  updateCursor() {
    this.cursor.setPosition(this.cursorBase.x, this.cursorBase.y + this.sel * 13);
  }

  hideChoice() {
    this.cbox.setVisible(false);
    this.ctext.setVisible(false);
    this.cursor.setVisible(false);
  }

  update() {
    if (!this.active) return;
    if (this.mode === 'choice') return this.updateChoice();
    const full = this.page.length;
    if (this.shown < full) {
      const fast = input.isDown('b') ? 3 : 1;
      this.acc += (this.scene.game.loop.delta / 1000) * CPS_BY_SPEED[state.settings?.textSpeed ?? 1] * fast;
      const n = Math.min(full, Math.floor(this.acc));
      if (n > this.shown) {
        const ch = this.page[n - 1];
        if (ch !== ' ' && ch !== '\n' && n % 3 === 0) audio.sfx('text');
        this.shown = n;
        this.text.setText(this.page.slice(0, n));
      }
      if (input.justPressed('a') && this.shown < full) { // A completa a página
        this.shown = full;
        this.text.setText(this.page);
      }
      return;
    }
    this.arrow.setVisible(true);
    if (input.justPressed('a') || input.justPressed('b')) {
      if (this.pages.length) {
        this.nextPage();
        return;
      }
      this.finish();
    }
  }

  updateChoice() {
    const n = this.options.length;
    if (input.justPressed('up')) { this.sel = (this.sel + n - 1) % n; audio.sfx('select'); this.updateCursor(); }
    else if (input.justPressed('down')) { this.sel = (this.sel + 1) % n; audio.sfx('select'); this.updateCursor(); }
    else if (input.justPressed('a')) { audio.sfx('select'); this.resolveChoice(this.sel); }
    else if (input.justPressed('b')) { audio.sfx('cancel'); this.resolveChoice(n - 1); }
  }

  resolveChoice(i) {
    const cb = this.cb;
    this.cb = null;
    this.active = false;
    this.mode = null;
    this.hideChoice();
    cb?.(i);
    if (!this.active) this.setBoxVisible(false);
  }

  finish() {
    const cb = this.cb;
    this.cb = null;
    this.active = false;
    this.mode = null;
    cb?.(); // pode encadear say()/choice(): então a caixa continua visível
    if (!this.active) this.setBoxVisible(false);
  }
}

export default DialogBox;
