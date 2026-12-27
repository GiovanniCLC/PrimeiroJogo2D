// PC Box: guardar e sacar Pokémon (equipe <-> caixa) e ajustar os marcados com "AJUSTAR". Dono: Sistemas.
import { input } from '../../input.js';
import { state, maxHpOf, curHpOf } from '@aventura/core/state/index.js';
import { getFormat } from '@aventura/core/format/index.js';
import { COL, txt, panel, drawHpBar, sfx, ListMenu, monSprite, yesNo, Screen, legalityTag } from './kit.js';
import { runAdjust } from './adjust.js';

const ROWS = 6;
const label = (m) => `${(m.nickname || m.species).toUpperCase().slice(0, 9)}`;

export class PCScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'PC — CAIXA DE POKÉMON');
    this.ctx = ctx; this.side = 'party'; this.busy = false;
    this.add(txt(scene, 8, 16, 'EQUIPE', { color: COL.white, fontSize: '7px' }));
    this.boxTitle = this.add(txt(scene, 126, 16, '', { color: COL.white, fontSize: '7px' }));
    const common = { rows: ROWS, rowH: 12, depth: 20 };
    this.left = this.mountList(new ListMenu(scene, {
      ...common, x: 4, y: 24, w: 114, items: [],
      onSelect: () => this.openActions(), onCancel: () => ctx.stack.pop(), onMove: () => this.showInfo(),
    }));
    this.right = this.mountList(new ListMenu(scene, {
      ...common, x: 122, y: 24, w: 114, items: [],
      onSelect: () => this.openActions(), onCancel: () => ctx.stack.pop(), onMove: () => this.showInfo(),
    }));
    this.add(panel(scene, 4, 106, 232, 50));
    this.info = scene.add.container(0, 0); this.add(this.info);
    this.hint = this.add(txt(scene, 120, 144, '', { color: COL.soft, fontSize: '7px' }).setOrigin(0.5, 0));
    this.refresh();
  }
  get list() { return this.side === 'party' ? this.left : this.right; }
  get source() { return this.side === 'party' ? state.party : state.box; }
  items(arr) {
    if (!arr.length) return [{ label: '(vazia)', disabled: true }];
    return arr.map((m) => ({ label: label(m), right: legalityTag(m) ? '!' : `Nv${m.level}` }));
  }
  refresh() {
    this.left.setItems(this.items(state.party));
    this.right.setItems(this.items(state.box));
    this.boxTitle.setText(`CAIXA (${state.box.length})`);
    this.left.enabled = this.side === 'party'; this.right.enabled = this.side === 'box';
    this.left.arrow.setVisible(this.side === 'party'); this.right.arrow.setVisible(this.side === 'box');
    this.showInfo();
  }
  showInfo() {
    const { scene } = this;
    this.info.removeAll(true);
    const m = this.source[this.list.cursor];
    const f = getFormat(state.format);
    this.hint.setText('A: opções   ←→: equipe/caixa   B: sair');
    if (!m) { this.info.add(txt(scene, 12, 114, this.side === 'box' ? 'A caixa está vazia.' : '—', { color: COL.soft })); return; }
    this.info.add(monSprite(scene, m.species, 26, 124, 30));
    this.info.add(txt(scene, 46, 110, `${(m.nickname || m.species).toUpperCase()}  Nv${m.level}`));
    const max = maxHpOf(m); const cur = curHpOf(m);
    const g = scene.add.graphics(); this.info.add(g);
    drawHpBar(g, 46, 124, 80, cur ?? 0, max ?? 1);
    this.info.add(txt(scene, 130, 120, max != null ? `${cur}/${max}` : '--/--', { fontSize: '7px' }));
    const tag = legalityTag(m);
    this.info.add(txt(scene, 46, 131, tag ? `${tag} em ${f?.short || state.format}` : `LEGAL em ${f?.short || state.format}`, { color: tag ? COL.red : COL.green, fontSize: '7px' }));
  }
  openActions() {
    const m = this.source[this.list.cursor];
    if (!m) return;
    const items = [];
    if (this.side === 'party') items.push({ label: 'GUARDAR', id: 'dep' });
    else items.push({ label: 'SACAR', id: 'wd', disabled: state.party.length >= 6 });
    if (legalityTag(m) === 'AJUSTAR') items.push({ label: 'AJUSTAR', id: 'adj' });
    items.push({ label: 'CANCELAR', id: 'x' });
    this.list.enabled = false;
    this.modal = new ListMenu(this.scene, {
      x: 160, y: 60, w: 74, items, depth: 50,
      onSelect: (i, it) => { this.closeModal(); this.act(it.id); },
      onCancel: () => { this.closeModal(); this.refresh(); },
    });
  }
  act(id) {
    const i = this.list.cursor;
    if (id === 'dep' || id === 'wd') {
      const r = id === 'dep' ? state.depositMon(i) : state.withdrawMon(i);
      if (!r.ok) { sfx('bump'); this.msg.say(r.reason, () => this.refresh()); return; }
      sfx('select');
      state.save();
      this.refresh();
      return;
    }
    if (id === 'adj') { runAdjust(this, this.side === 'box' ? 'box' : 'party', i, yesNo, () => this.refresh()); return; }
    this.refresh();
  }
  update() {
    if (this.busy) return;
    if (this.tickOverlays()) return;
    let d = 0;
    if (input.justPressed('left')) d = -1; else if (input.justPressed('right')) d = 1;
    if (d) {
      const next = d < 0 ? 'party' : 'box';
      if (next !== this.side) { this.side = next; sfx('select'); this.refresh(); }
      return;
    }
    this.list.update();
  }
}
