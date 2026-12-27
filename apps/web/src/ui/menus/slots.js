// Escolha de slot (3 saves) no título: CONTINUAR (carregar) ou NOVO JOGO (onde gravar). Dono: Sistemas.
import { input } from '../../input.js';
import { state, SLOTS } from '@aventura/core/state/index.js';
import { getFormat } from '@aventura/core/format/index.js';
import { getMap } from '@aventura/core/data/registry.js';
import { COL, txt, panel, sfx, Screen, Repeater, monSprite, yesNo, fmtTime, drawTriangle } from './kit.js';
import { formatSeed } from '@aventura/core/run/seed.js';

export class SlotScreen extends Screen {
  /** mode: 'load' | 'new'; onPick(slot) */
  constructor(scene, ctx, { mode = 'load', onPick } = {}) {
    super(scene, mode === 'new' ? 'NOVO JOGO: ONDE SALVAR?' : 'CONTINUAR: ESCOLHA O SAVE');
    this.ctx = ctx; this.mode = mode; this.onPick = onPick; this.rep = new Repeater(); this.armed = false;
    const latest = state.latestSlot();
    this.cursor = Math.max(0, SLOTS.indexOf(mode === 'load' ? latest : SLOTS.find((s) => !state.hasSave(s)) || 'save-1'));
    this.sel = scene.add.graphics(); this.add(this.sel);
    this.cards = scene.add.container(0, 0); this.add(this.cards);
    this.hint = this.add(txt(scene, 120, 148, 'A: escolher   B: voltar', { color: COL.white, fontSize: '7px' }).setOrigin(0.5, 0));
    this.build();
  }
  build() {
    const { scene } = this;
    this.cards.removeAll(true);
    SLOTS.forEach((slot, i) => {
      const y = 17 + i * 43;
      this.cards.add(panel(scene, 6, y, 228, 40));
      this.cards.add(txt(scene, 14, y + 4, `SAVE ${i + 1}`, { color: COL.blue }));
      const pk = state.peekSave(slot);
      if (!pk) { this.cards.add(txt(scene, 14, y + 20, '(vazio)', { color: COL.soft })); return; }
      if (pk.lead) this.cards.add(monSprite(scene, pk.lead, 212, y + 20, 26));
      this.cards.add(txt(scene, 70, y + 4, `${pk.name}   ${fmtTime(pk.playTime)}`));
      this.cards.add(txt(scene, 14, y + 16, `${pk.lead || '?'} Nv${pk.level ?? '?'} · ${pk.count} na equipe · ${pk.box} no PC`, { fontSize: '7px' }));
      this.cards.add(txt(scene, 14, y + 27, `${getMap(pk.map)?.name || pk.map || '?'} · ${getFormat(pk.format)?.short || pk.format}${pk.runSeed ? ` · seed ${formatSeed(pk.runSeed)}` : ''}`, { color: COL.soft, fontSize: '7px' }));
    });
    this.sel.clear();
    this.sel.lineStyle(2, 0xe03030).strokeRoundedRect(5, 16 + this.cursor * 43, 230, 42, 4);
    drawTriangle(this.sel, 3, 37 + this.cursor * 43, 'right', 3, 0xe03030);
  }
  pick() {
    const slot = SLOTS[this.cursor];
    const has = state.hasSave(slot);
    if (this.mode === 'load') {
      if (!has) { sfx('bump'); return; }
      sfx('select'); this.onPick(slot); return;
    }
    if (!has) { sfx('select'); this.onPick(slot); return; }
    this.msg.say(`O SAVE ${this.cursor + 1} já tem um jogo. Começar por cima? (uma cópia de segurança fica guardada)`, () => {
      this.modal = yesNo(this.scene, (yes) => {
        this.closeModal();
        this.msg.hide();
        if (!yes) return;
        state.backupSlot(slot, 'overwrite-new-game');
        this.onPick(slot);
      }, { x: 180, y: 66, depth: 70 });
    }, true);
  }
  update() {
    if (this.tickOverlays()) return;
    if (!this.armed) { this.armed = true; return; }
    let d = 0;
    if (this.rep.fire('up')) d = -1; else if (this.rep.fire('down')) d = 1;
    if (d) { this.cursor = (this.cursor + d + SLOTS.length) % SLOTS.length; sfx('select'); this.build(); }
    if (input.justPressed('a')) this.pick();
    else if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}
