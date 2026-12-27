// OPÇÕES > CONTROLE: mostra o controle conectado e deixa remapear cada botão do GBA. Dono: Mobile/Input.
// Captura: escolha a linha, aperte A e depois o botão do controle (5 s para desistir; B/X do teclado cancela).
import { input } from '../../input.js';
import { W, COL, txt, panel, drawTriangle, sfx, Repeater, Screen } from './kit.js';

const ROWS = [
  ['up', 'CIMA'], ['down', 'BAIXO'], ['left', 'ESQUERDA'], ['right', 'DIREITA'],
  ['a', 'A (confirmar)'], ['b', 'B (voltar)'], ['l', 'L'], ['r', 'R'], ['start', 'START (menu)'], ['select', 'SELECT'],
  ['reset', 'VOLTAR AO PADRÃO'], ['back', 'VOLTAR'],
];
const ROW_H = 8;
const CAPTURE_FRAMES = 300; // ~5 s

// nome amigável de uma ligação (controle padrão: nomes de Xbox; genérico: número)
const STD = ['A/×', 'B/○', 'X/□', 'Y/△', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'];
export function bindLabel(b, standard = true) {
  if (!b) return '—';
  const i = parseInt(b.slice(1), 10);
  if (b[0] === 'b') return standard && STD[i] ? STD[i] : `Botão ${i}`;
  if (b[0] === 'a') return i <= 1 ? `Analóg. ${i === 0 ? (b.endsWith('-') ? '←' : '→') : (b.endsWith('-') ? '↑' : '↓')}` : `Eixo ${i}${b.slice(-1)}`;
  if (b[0] === 'h') return 'Direcional';
  return b;
}

export class ControllerScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'CONTROLE');
    this.ctx = ctx; this.cursor = 0; this.rep = new Repeater(); this.capture = null;
    this.add(panel(scene, 8, 17, W - 16, 20));
    this.status = this.add(txt(scene, 14, 22, '', { fontSize: '7px' }));
    this.add(panel(scene, 8, 38, W - 16, ROWS.length * ROW_H + 8));
    this.g = scene.add.graphics(); this.add(this.g);
    this.labels = ROWS.map(([, n], i) => this.add(txt(scene, 22, 42 + i * ROW_H, n, { fontSize: '7px' })));
    this.vals = ROWS.map((_, i) => { const t = txt(scene, W - 14, 42 + i * ROW_H, '', { fontSize: '7px' }).setOrigin(1, 0); this.add(t); return t; });
    this.hint = this.add(txt(scene, W / 2, 146, '', { color: COL.white, fontSize: '7px' }).setOrigin(0.5, 0));
    this.redraw();
  }
  destroy() { input.padSuspended = false; super.destroy(); }
  redraw() {
    const pads = input.pads; const std = pads[0]?.standard ?? true; const map = input.padMap();
    this.status.setText(pads.length
      ? `${pads[0].id.replace(/\s*\(.*$/, '').slice(0, 40)}${pads.length > 1 ? ` (+${pads.length - 1})` : ''}`
      : 'Nenhum controle. Conecte e aperte um botão nele.');
    this.status.setColor(pads.length ? COL.ink : COL.red);
    const g = this.g; g.clear();
    drawTriangle(g, 16, 45 + this.cursor * ROW_H, 'right', 3);
    ROWS.forEach(([id], i) => {
      let v = '';
      if (map[id]) v = map[id].filter((x) => x[0] !== 'h').slice(0, 2).map((x) => bindLabel(x, std)).join(' / ') || bindLabel(map[id][0], std);
      if (id === 'reset') v = input.padCustom ? 'personalizado' : `padrão ${input.padLayout.toUpperCase()}`;
      if (this.capture && this.capture.row === i) v = `aperte... ${Math.ceil((CAPTURE_FRAMES - this.capture.t) / 60)}`;
      this.vals[i].setText(v).setColor(this.capture?.row === i ? COL.red : COL.ink);
    });
    this.hint.setText(this.capture ? 'Aperte o botão no controle (B no teclado cancela)' : 'A: trocar o botão   B: voltar');
  }
  startCapture() {
    if (!input.pads.length) { sfx('bump'); return; }
    input.padSuspended = true; // o controle para de apertar coisas no jogo enquanto escolhe
    this.capture = { row: this.cursor, t: 0, base: null };
    sfx('select');
  }
  update() {
    if (this.tickOverlays()) return;
    if (this.capture) {
      const c = this.capture; c.t++;
      const raw = input.padRaw();
      // espera soltar o que já estava apertado (ex.: o próprio A do controle) antes de aceitar
      if (!c.base) c.base = new Set(raw);
      for (const x of [...c.base]) if (!raw.has(x)) c.base.delete(x);
      const fresh = [...raw].find((x) => !c.base.has(x));
      if (fresh) { input.bindPad(ROWS[c.row][0], fresh); sfx('item'); this.endCapture(); return; }
      if (c.t >= CAPTURE_FRAMES || input.justPressed('b')) { sfx('cancel'); this.endCapture(); return; }
      if (c.t % 30 === 0) this.redraw();
      return;
    }
    if (this.frame++ % 60 === 0) this.redraw(); // controle conectado/desconectado
    const n = ROWS.length;
    let mv = 0;
    if (this.rep.fire('up')) mv = -1; else if (this.rep.fire('down')) mv = 1;
    if (mv) { this.cursor = (this.cursor + mv + n) % n; sfx('select'); this.redraw(); }
    if (input.justPressed('a')) {
      const id = ROWS[this.cursor][0];
      if (id === 'back') { sfx('cancel'); this.ctx.stack.pop(); return; }
      if (id === 'reset') { input.resetPad(); sfx('item'); this.redraw(); return; }
      this.startCapture(); this.redraw();
    }
    if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
  frame = 0;
  endCapture() {
    this.capture = null;
    // só devolve o controle ao jogo depois que tudo for solto (senão o botão recém-ligado "aperta" algo)
    const wait = () => { if (input.padRaw().size) setTimeout(wait, 50); else input.padSuspended = false; };
    wait();
    this.redraw();
  }
}
