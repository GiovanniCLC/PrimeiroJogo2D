// Título > SEED (ADR-0010): como o NOVO JOGO sorteia a run.
//   MODO  < ALEATÓRIA | FIXA >   (←→)
//   SEED  [2 0 2 6 1 2 2 7]      (←→ escolhe o dígito, ↑↓ muda; só no modo FIXA)
// Fica salvo nas configurações (vale para os próximos NOVO JOGO). A seed de cada run aparece em
// JOGADOR e no cartão do save, para repetir a mesma run depois.
import { input } from '../../input.js';
import { state } from '@aventura/core/state/index.js';
import { SEED_DIGITS, formatSeed, parseSeed, randomRunSeed } from '@aventura/core/run/seed.js';
import { COL, txt, panel, sfx, Screen, Repeater, drawTriangle } from './kit.js';

const ROWS = ['MODO', 'SEED', 'SORTEAR', 'VOLTAR'];
const R = { MODE: 0, SEED: 1, ROLL: 2, BACK: 3 };
const HINTS = [
  'ALEATÓRIA: cada NOVO JOGO sorteia uma seed nova. FIXA: sempre a mesma seed (mesmos encontros e batalhas).',
  '←→ escolhe o dígito, ↑↓ muda. Mesma seed + mesmas ações = mesma run.',
  'A: sorteia uma seed nova para o modo FIXA.',
  'Volta ao título.',
];

/** seed que o próximo NOVO JOGO vai usar ({runSeed, runSeedMode}); a URL ?seed=N tem prioridade */
export function nextRunSeed(search = globalThis.location?.search || '') {
  const q = parseSeed(new URLSearchParams(search).get('seed'));
  if (q) return { runSeed: q, runSeedMode: 'fixed' };
  const s = state.settings;
  if (s.seedMode === 'fixed') return { runSeed: s.seed, runSeedMode: 'fixed' };
  return { runSeed: randomRunSeed(), runSeedMode: 'random' };
}

export class SeedScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'SEED DA RUN');
    this.ctx = ctx; this.cursor = 0; this.digit = SEED_DIGITS - 1; this.rep = new Repeater(); this.armed = false;
    this.add(panel(scene, 8, 17, 224, ROWS.length * 16 + 8));
    this.g = scene.add.graphics(); this.add(this.g);
    this.labels = ROWS.map((n, i) => this.add(txt(scene, 22, 23 + i * 16, n)));
    this.val = [0, 1].map((i) => this.add(txt(scene, 226, 23 + i * 16, '').setOrigin(1, 0)));
    this.digits = [...Array(SEED_DIGITS)].map((_, i) => this.add(txt(scene, 146 + i * 10, 39, '0')));
    this.add(panel(scene, 8, 98, 224, 46));
    this.hint = this.add(txt(scene, 16, 103, '', { wordWrap: { width: 208 }, lineSpacing: 2 }));
    this.add(txt(scene, 120, 148, 'B: voltar (fica salvo)', { color: COL.white, fontSize: '7px' }).setOrigin(0.5, 0));
    this.redraw();
  }
  get fixed() { return state.settings.seedMode === 'fixed'; }
  redraw() {
    const g = this.g; g.clear();
    drawTriangle(g, 16, 27 + this.cursor * 16, 'right', 3);
    this.val[0].setText(this.fixed ? '< FIXA >' : '< ALEATÓRIA >');
    this.val[1].setText('');
    const str = formatSeed(state.settings.seed);
    this.digits.forEach((t, i) => { t.setText(str[i]); t.setColor(this.fixed ? COL.ink : COL.soft); });
    for (const i of [R.SEED, R.ROLL]) this.labels[i].setColor(this.fixed ? COL.ink : COL.soft);
    if (this.cursor === R.SEED && this.fixed) {
      const x = 146 + this.digit * 10;
      g.fillStyle(0xf8d038).fillRect(x - 1, 49, 8, 2);
      drawTriangle(g, x + 3, 36, 'up', 2); drawTriangle(g, x + 3, 53, 'down', 2);
    }
    let hint = HINTS[this.cursor];
    if (!this.fixed && (this.cursor === R.SEED || this.cursor === R.ROLL)) hint = 'Mude o MODO para FIXA para escolher a seed.';
    this.hint.setText(hint);
  }
  setSeedDigit(d) {
    const str = formatSeed(state.settings.seed).split('');
    str[this.digit] = String((Number(str[this.digit]) + d + 10) % 10);
    state.setSetting('seed', parseSeed(str.join('')));
  }
  update() {
    if (this.tickOverlays()) return;
    if (!this.armed) { this.armed = true; return; } // não reaproveita o A que abriu a tela
    const onSeed = this.cursor === R.SEED && this.fixed;
    // cada botão é lido UMA vez por quadro (o Repeater conta quadros: ler duas vezes dobra a repetição)
    const up = this.rep.fire('up'); const down = this.rep.fire('down');
    const left = this.rep.fire('left'); const right = this.rep.fire('right');
    if (onSeed && (up || down)) { this.setSeedDigit(up ? 1 : -1); sfx('select'); this.redraw(); return; }
    const mv = up ? -1 : down ? 1 : 0;
    if (mv) { this.cursor = (this.cursor + mv + ROWS.length) % ROWS.length; sfx('select'); this.redraw(); }
    const d = left ? -1 : right ? 1 : 0;
    if (d) {
      if (this.cursor === R.MODE) { state.setSetting('seedMode', this.fixed ? 'random' : 'fixed'); sfx('select'); }
      else if (onSeed) { this.digit = (this.digit + d + SEED_DIGITS) % SEED_DIGITS; sfx('select'); }
      this.redraw();
    }
    if (input.justPressed('a')) {
      if (this.cursor === R.MODE) { state.setSetting('seedMode', this.fixed ? 'random' : 'fixed'); sfx('select'); this.redraw(); }
      else if (this.cursor === R.ROLL && this.fixed) { state.setSetting('seed', randomRunSeed()); sfx('select'); this.redraw(); }
      else if (this.cursor === R.BACK) { sfx('cancel'); this.ctx.stack.pop(); }
      else sfx('bump');
    }
    if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}
