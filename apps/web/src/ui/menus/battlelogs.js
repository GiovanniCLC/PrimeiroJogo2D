// Últimas batalhas (logs JSON) e "rever batalha" turno a turno. Dono: Sistemas.
import { input } from '../../input.js';
import { state } from '@aventura/core/state/index.js';
import { getFormat } from '@aventura/core/format/index.js';
import { logToTurns, RESULT_PT } from '@aventura/core/battle/replay-text.js';
import { COL, txt, panel, drawHpBar, sfx, ListMenu, Screen, Repeater, monSprite } from './kit.js';

const foeOf = (log) => {
  const first = String(log?.teams?.p2 || '').split('\n')[0] || '?';
  return first.replace(/\s*\(.*\)\s*/, '').replace(/@.*/, '').trim().slice(0, 12) || '?';
};
const when = (ms) => {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export class BattleLogScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'ÚLTIMAS BATALHAS');
    this.ctx = ctx;
    this.logs = state.battleLogs().filter((l) => !l.slot || l.slot === state.slot).reverse();
    const items = this.logs.length
      ? this.logs.map((l) => ({ label: `${(RESULT_PT[l.result] || '?').slice(0, 8)} ${foeOf(l)}`.slice(0, 20), right: when(l.startedAt).slice(0, 5) }))
      : [{ label: '(nenhuma ainda)', disabled: true }];
    this.list = this.mountList(new ListMenu(scene, {
      x: 4, y: 17, w: 232, rows: 6, rowH: 13, items,
      onSelect: (i) => ctx.stack.push(new ReplayViewer(scene, ctx, this.logs[i])),
      onCancel: () => ctx.stack.pop(), onMove: () => this.showInfo(),
    }));
    this.add(panel(scene, 4, 106, 232, 50));
    this.info = this.add(txt(scene, 12, 112, '', { lineSpacing: 2, wordWrap: { width: 216 } }));
    this.showInfo();
  }
  showInfo() {
    const l = this.logs[this.list.cursor];
    if (!l) { this.info.setText('Lute uma batalha e ela aparece aqui.\nA: rever   B: voltar'); return; }
    const f = getFormat(l.format)?.short || l.format || '?';
    const turns = (l.lines || []).filter((x) => x.startsWith('|turn|')).length;
    this.info.setText(`${when(l.startedAt)} · ${f} · ${turns} turnos · ${l.engine || '?'}\nSemente ${(l.seed || []).join(',') || '—'}\nA: rever turno a turno   B: voltar`);
  }
  update() { if (this.tickOverlays()) return; this.list.update(); }
}

export class ReplayViewer extends Screen {
  constructor(scene, ctx, log) {
    super(scene, 'REVER BATALHA');
    this.ctx = ctx; this.rep = new Repeater();
    const { turns } = logToTurns(log);
    this.turns = turns.length ? turns : [{ turn: 0, texts: ['(log vazio)'], hp: {} }];
    this.page = 0;
    this.add(panel(scene, 4, 17, 232, 52));
    this.add(panel(scene, 4, 72, 232, 84));
    this.dyn = scene.add.container(0, 0); this.add(this.dyn);
    this.body = this.add(txt(scene, 12, 78, '', { lineSpacing: 2, wordWrap: { width: 216 } }));
    this.footer = this.add(txt(scene, 120, 146, '', { color: COL.soft, fontSize: '7px' }).setOrigin(0.5, 0));
    this.draw();
  }
  draw() {
    const { scene } = this;
    const t = this.turns[this.page];
    this.dyn.removeAll(true);
    const g = scene.add.graphics(); this.dyn.add(g);
    const side = (key, x) => {
      const h = t.hp[key];
      if (!h) return;
      this.dyn.add(monSprite(scene, h.name, x + 14, 42, 24));
      this.dyn.add(txt(scene, x + 30, 24, h.name.toUpperCase().slice(0, 10), { fontSize: '7px' }));
      drawHpBar(g, x + 30, 36, 70, h.cur ?? 0, h.max || 1);
      this.dyn.add(txt(scene, x + 30, 42, key === 'p2' ? `${Math.round(((h.cur ?? 0) / (h.max || 1)) * 100)}%` : `${h.cur}/${h.max}`, { fontSize: '7px' }));
    };
    side('p1', 8); side('p2', 120);
    this.body.setText(t.texts.slice(0, 6).join('\n') || '...');
    this.footer.setText(`${t.turn ? `TURNO ${t.turn}` : 'INÍCIO'}  (${this.page + 1}/${this.turns.length})   ←→ turnos   B: voltar`);
  }
  update() {
    let d = 0;
    if (this.rep.fire('left') || this.rep.fire('up')) d = -1; else if (this.rep.fire('right') || this.rep.fire('down') || input.justPressed('a')) d = 1;
    if (d) {
      const n = this.page + d;
      if (n >= 0 && n < this.turns.length) { this.page = n; sfx('select'); this.draw(); }
    }
    if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}
