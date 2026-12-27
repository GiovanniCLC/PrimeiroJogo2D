// Telas do menu Start (dono: Sistemas): Pokémon, Resumo, Bolsa, Jogador, Opções.
import { input } from '../../input.js';
import { state, expForLevel, maxHpOf, curHpOf } from '../../state/index.js';
import { ITEMS } from '../../data/items.js';
import {
  W, H, COL, TYPE_COLOR, TYPE_PT, STATUS_PT, typesOf, txt, panel, drawHpBar, drawTriangle, fmtTime, sfx,
  ListMenu, MsgBox, Repeater, monSprite,
} from './kit.js';

/** Base: container raiz + fundo + cabeçalho. */
class Screen {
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

export const monName = (m) => m.nickname || m.species;

// ---------------- POKÉMON ----------------
export class PartyScreen extends Screen {
  /** opts: { mode: 'browse' | 'use', itemId } ; ctx = { stack } */
  constructor(scene, ctx, opts = {}) {
    super(scene, opts.mode === 'use' ? 'USAR EM...' : 'POKÉMON');
    this.ctx = ctx; this.mode = opts.mode || 'browse'; this.itemId = opts.itemId;
    this.cursor = opts.cursor ?? 0; this.swapFrom = null; this.rep = new Repeater();
    this.rowsG = scene.add.graphics(); this.barsG = scene.add.graphics();
    this.add(this.rowsG, this.barsG);
    this.dyn = scene.add.container(0, 0); this.add(this.dyn);
    this.hint = txt(scene, 6, 148, '', { color: COL.white, backgroundColor: '#283048', padding: { x: 3, y: 1 } });
    this.add(this.hint);
    this.refresh();
  }
  onResume() { this.cursor = Math.min(this.cursor, state.party.length - 1); this.refresh(); }
  refresh() {
    const { scene } = this;
    this.dyn.removeAll(true);
    this.rowsG.clear(); this.barsG.clear();
    const rowH = 21; const y0 = 16;
    for (let i = 0; i < 6; i++) {
      const y = y0 + i * rowH; const m = state.party[i];
      const sel = i === this.cursor; const swp = i === this.swapFrom;
      const fill = !m ? 0xc8d8e0 : state.party[i].hp === 0 ? 0xf8d0d0 : swp ? 0xf8e8a0 : sel ? 0xd8ecff : 0xf8f8f8;
      this.rowsG.fillStyle(sel ? 0xe03030 : 0x283048).fillRoundedRect(4, y, 232, rowH - 2, 3);
      this.rowsG.fillStyle(fill).fillRoundedRect(5, y + 1, 230, rowH - 4, 2);
      if (!m) { this.dyn.add(txt(scene, 12, y + 5, '---', { color: COL.soft })); continue; }
      const max = maxHpOf(m); const cur = curHpOf(m);
      this.dyn.add(monSprite(scene, m.species, 20, y + 9, 16));
      this.dyn.add(txt(scene, 34, y + 1, monName(m).toUpperCase().slice(0, 11)));
      this.dyn.add(txt(scene, 120, y + 1, `Nv${m.level}`, { color: COL.blue }));
      this.dyn.add(txt(scene, 230, y + 1, max != null ? `${cur}/${max}` : '--/--').setOrigin(1, 0));
      drawHpBar(this.barsG, 50, y + 13, 120, cur ?? 0, max ?? 1);
      this.dyn.add(txt(scene, 34, y + 10, 'PS', { color: COL.red, fontSize: '7px' }));
      if (m.hp === 0) this.dyn.add(txt(scene, 230, y + 10, 'DESMAIADO', { color: COL.red, fontSize: '7px' }).setOrigin(1, 0));
      else if (m.status) this.dyn.add(txt(scene, 230, y + 10, STATUS_PT[m.status] || m.status.toUpperCase(), { color: COL.red, fontSize: '7px' }).setOrigin(1, 0));
    }
    this.hint.setText(this.swapFrom != null ? ' Trocar com qual?  B: cancelar ' : this.mode === 'use' ? ` Usar ${ITEMS[this.itemId]?.name ?? 'item'} em qual?  B: voltar ` : ' A: opções   B: voltar ');
  }
  update() {
    if (this.tickOverlays()) return;
    const n = state.party.length;
    let mv = 0;
    if (this.rep.fire('up')) mv = -1; else if (this.rep.fire('down')) mv = 1;
    if (mv) { this.cursor = (this.cursor + mv + n) % n; sfx('select'); this.refresh(); }
    if (input.justPressed('b')) {
      sfx('cancel');
      if (this.swapFrom != null) { this.swapFrom = null; this.refresh(); } else this.ctx.stack.pop();
      return;
    }
    if (!input.justPressed('a')) return;
    sfx('select');
    if (this.swapFrom != null) {
      if (this.swapFrom !== this.cursor) {
        const p = state.party; [p[this.swapFrom], p[this.cursor]] = [p[this.cursor], p[this.swapFrom]];
      }
      this.swapFrom = null; this.refresh(); return;
    }
    if (this.mode === 'use') this.applyItem();
    else this.openOptions();
  }
  applyItem() {
    const m = state.party[this.cursor];
    const r = state.useItem(this.itemId, this.cursor);
    this.refresh();
    const done = () => { if (!(state.bag[this.itemId] > 0)) this.ctx.stack.pop(); };
    if (r.ok) { sfx('heal'); this.msg.say(`${monName(m)} recuperou ${r.healed} PS!`, done); } else { sfx('bump'); this.msg.say(r.reason || 'Não surtiria efeito.'); }
  }
  openOptions() {
    const items = [{ label: 'RESUMO' }, { label: 'TROCAR', disabled: state.party.length < 2 }, { label: 'CANCELAR' }];
    this.modal = new ListMenu(this.scene, {
      x: 168, y: 100, w: 66, items, depth: 50,
      onSelect: (i) => {
        this.closeModal();
        if (i === 0) this.ctx.stack.push(new SummaryScreen(this.scene, this.ctx, this.cursor, (c) => { this.cursor = c; }));
        else if (i === 1) { this.swapFrom = this.cursor; this.refresh(); }
      },
      onCancel: () => this.closeModal(),
    });
  }
}

// ---------------- RESUMO ----------------
export class SummaryScreen extends Screen {
  constructor(scene, ctx, index, onIndex) {
    super(scene, 'RESUMO');
    this.ctx = ctx; this.index = index; this.onIndex = onIndex; this.rep = new Repeater();
    this.dyn = scene.add.container(0, 0); this.add(this.dyn);
    this.build();
  }
  build() {
    const { scene } = this; const m = state.party[this.index];
    this.dyn.removeAll(true);
    this.dyn.add(panel(scene, 4, 17, 80, 139));
    this.dyn.add(panel(scene, 88, 17, 148, 70));
    this.dyn.add(panel(scene, 88, 90, 148, 66));
    this.dyn.add(txt(scene, 200, 2, `${this.index + 1}/${state.party.length}`, { color: COL.white }));
    this.dyn.add(monSprite(scene, m.species, 44, 54, 52));
    this.dyn.add(txt(scene, 44, 88, monName(m).toUpperCase().slice(0, 11), { color: COL.ink }).setOrigin(0.5, 0));
    this.dyn.add(txt(scene, 44, 99, `Nv. ${m.level}`, { color: COL.blue }).setOrigin(0.5, 0));
    const g = scene.add.graphics(); this.dyn.add(g);
    const tps = typesOf(m.species).slice(0, 2);
    tps.forEach((t, i) => {
      const x = (tps.length === 1 ? 28 : 12) + i * 34;
      g.fillStyle(TYPE_COLOR[t] ?? 0xa8a878).fillRoundedRect(x, 113, 32, 11, 3);
      this.dyn.add(txt(scene, x + 16, 114, (TYPE_PT[t] || t).toUpperCase().slice(0, 7), { color: '#ffffff', fontSize: '7px' }).setOrigin(0.5, 0));
    });
    const status = m.hp === 0 ? 'DESMAIADO' : m.status ? (STATUS_PT[m.status] || m.status).toUpperCase() : 'SAUDÁVEL';
    this.dyn.add(txt(scene, 44, 132, status, { color: m.hp === 0 || m.status ? COL.red : COL.green }).setOrigin(0.5, 0));
    // direita-cima
    const max = maxHpOf(m); const cur = curHpOf(m);
    this.dyn.add(txt(scene, 96, 22, 'PS', { color: COL.red }));
    drawHpBar(g, 112, 26, 70, cur ?? 0, max ?? 1);
    this.dyn.add(txt(scene, 230, 22, max != null ? `${cur}/${max}` : '--/--').setOrigin(1, 0));
    const next = m.level >= 100 ? 0 : expForLevel(m.level + 1) - m.exp;
    this.dyn.add(txt(scene, 96, 36, `EXP         ${m.exp}`));
    this.dyn.add(txt(scene, 96, 48, `Próx. nível ${next}`));
    this.dyn.add(txt(scene, 96, 60, `Habilidade  ${m.ability || '—'}`));
    if (m.nickname) this.dyn.add(txt(scene, 96, 72, `Espécie     ${m.species}`, { color: COL.soft }));
    // golpes
    this.dyn.add(txt(scene, 96, 94, 'GOLPES', { color: COL.blue }));
    for (let i = 0; i < 4; i++) {
      const mv = m.moves[i];
      this.dyn.add(txt(scene, 100, 106 + i * 12, mv ? `• ${mv}` : '• —', { color: mv ? COL.ink : COL.soft }));
    }
    const arrows = scene.add.graphics(); this.dyn.add(arrows);
    if (state.party.length > 1) { drawTriangle(arrows, 44, 20, 'up', 3, 0x5878c8); drawTriangle(arrows, 44, 153, 'down', 3, 0x5878c8); }
  }
  update() {
    const n = state.party.length;
    let mv = 0;
    if (this.rep.fire('up') || this.rep.fire('left')) mv = -1; else if (this.rep.fire('down') || this.rep.fire('right')) mv = 1;
    if (mv && n > 1) { this.index = (this.index + mv + n) % n; this.onIndex?.(this.index); sfx('select'); this.build(); }
    if (input.justPressed('b') || input.justPressed('a')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}

// ---------------- BOLSA ----------------
export class BagScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'BOLSA');
    this.ctx = ctx;
    this.add(panel(scene, 4, 17, 84, 84));
    this.icon = scene.add.graphics(); this.add(this.icon);
    this.moneyTxt = txt(scene, 10, 86, ''); this.add(this.moneyTxt);
    this.add(panel(scene, 4, 104, 232, 52));
    this.desc = txt(scene, 12, 111, '', { wordWrap: { width: 216 }, lineSpacing: 3 }); this.add(this.desc);
    this.list = this.mountList(new ListMenu(scene, {
      x: 92, y: 17, w: 144, rows: 6, rowH: 13, items: this.entries(),
      onSelect: (i, it) => this.pick(it), onCancel: () => ctx.stack.pop(), onMove: () => this.showInfo(),
    }));
    this.showInfo();
  }
  entries() {
    const ids = Object.keys(state.bag).filter((id) => state.bag[id] > 0);
    if (!ids.length) return [{ label: '(vazia)', disabled: true, id: null }];
    return ids.map((id) => ({ id, label: (ITEMS[id]?.name ?? id).slice(0, 14), right: `x${state.bag[id]}` }));
  }
  onResume() { this.list.setItems(this.entries()); this.showInfo(); }
  showInfo() {
    const it = this.list.current;
    this.moneyTxt.setText(`Dinheiro $${state.money}`);
    this.desc.setText(it?.id ? (ITEMS[it.id]?.desc || '') : 'Nenhum item.');
    const g = this.icon; g.clear();
    const id = it?.id; if (!id) return;
    const ball = !!ITEMS[id]?.ball; const heal = !!ITEMS[id]?.heal;
    if (ball) {
      g.fillStyle(0xf8f8f8).fillCircle(46, 48, 14);
      g.fillStyle(0xe03030).beginPath().slice(46, 48, 14, Math.PI, Math.PI * 2, false).fillPath();
      g.fillStyle(0x283048).fillRect(32, 47, 28, 3).fillCircle(46, 48, 5);
      g.fillStyle(0xf8f8f8).fillCircle(46, 48, 3);
    } else if (heal) {
      g.fillStyle(0xa050d0).fillRoundedRect(36, 38, 20, 24, 5); g.fillStyle(0xe8e8e8).fillRect(42, 30, 8, 10);
      g.fillStyle(0xd09050).fillRect(41, 28, 10, 4); g.fillStyle(0xffffff, 0.4).fillRect(39, 42, 3, 14);
    } else { g.fillStyle(0x70a0e0).fillRoundedRect(34, 34, 24, 24, 5); g.fillStyle(0xffffff, 0.4).fillRect(38, 38, 4, 12); }
  }
  pick(it) {
    if (!it?.id) return;
    this.list.enabled = false;
    this.modal = new ListMenu(this.scene, {
      x: 170, y: 64, w: 64, items: [{ label: 'USAR' }, { label: 'CANCELAR' }], depth: 50,
      onSelect: (i) => {
        this.closeModal();
        if (i === 0) this.use(it); else this.list.enabled = true;
      },
      onCancel: () => { this.closeModal(); this.list.enabled = true; },
    });
  }
  use(it) {
    const def = ITEMS[it.id];
    if (!def?.heal) { sfx('bump'); this.msg.say('Isso não pode ser usado agora.', () => { this.list.enabled = true; }); return; }
    this.list.enabled = true;
    this.ctx.stack.push(new PartyScreen(this.scene, this.ctx, { mode: 'use', itemId: it.id }));
  }
  update() {
    if (this.tickOverlays()) return;
    this.list.update();
  }
}

// ---------------- JOGADOR ----------------
export class PlayerScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'JOGADOR');
    this.ctx = ctx;
    this.add(panel(scene, 14, 24, 212, 120));
    const rows = [
      ['NOME', state.playerName],
      ['DINHEIRO', `$${state.money}`],
      ['TEMPO DE JOGO', fmtTime(state.getPlayTime())],
      ['POKÉMON', `${state.party.length}`],
      ['LOCAL', state.mapName()],
    ];
    rows.forEach(([k, v], i) => {
      const y = 36 + i * 20;
      this.add(txt(scene, 28, y, k, { color: COL.blue }));
      const vt = this.add(txt(scene, 214, y, String(v), {}).setOrigin(1, 0));
      if (i === 2) this.timeTxt = vt;
      const g = scene.add.graphics(); g.fillStyle(0xb8c8e8).fillRect(26, y + 12, 188, 1); this.add(g);
    });
  }
  update() {
    this.timeTxt?.setText(fmtTime(state.getPlayTime()));
    if (input.justPressed('b') || input.justPressed('a')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}

// ---------------- OPÇÕES ----------------
const SPEEDS = ['LENTA', 'MÉDIA', 'RÁPIDA'];
export class OptionsScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'OPÇÕES');
    this.ctx = ctx; this.cursor = 0; this.rep = new Repeater();
    this.add(panel(scene, 8, 20, 224, 90));
    this.g = scene.add.graphics(); this.add(this.g);
    ['VOLUME', 'MUDO', 'VELOC. TEXTO', 'VOLTAR'].forEach((n, i) => this.add(txt(scene, 22, 30 + i * 20, n)));
    this.vals = [0, 1, 2].map((i) => { const t = txt(scene, 220, 30 + i * 20, '').setOrigin(1, 0); this.add(t); return t; });
    this.add(panel(scene, 8, 116, 224, 38));
    this.sample = txt(scene, 16, 124, 'Texto de exemplo: o Prof. Cedro diz olá!', { wordWrap: { width: 208 } });
    this.add(this.sample);
    this.redraw();
  }
  redraw() {
    const s = state.settings; const g = this.g; g.clear();
    drawTriangle(g, 16, 34 + this.cursor * 20, 'right', 3);
    const vol = Math.round(s.volume * 10);
    for (let i = 0; i < 10; i++) {
      g.fillStyle(i < vol ? 0x2848a0 : 0xc0c8d8).fillRect(130 + i * 7, 31, 5, 8);
    }
    this.vals[0].setText(`${vol * 10}%`).setX(228);
    this.vals[1].setText(s.muted ? '< SIM >' : '< NÃO >');
    this.vals[2].setText(`< ${SPEEDS[s.textSpeed]} >`);
  }
  update() {
    let mv = 0;
    if (this.rep.fire('up')) mv = -1; else if (this.rep.fire('down')) mv = 1;
    if (mv) { this.cursor = (this.cursor + mv + 4) % 4; sfx('select'); this.redraw(); }
    let d = 0;
    if (this.rep.fire('left')) d = -1; else if (this.rep.fire('right')) d = 1;
    const s = state.settings;
    if (d && this.cursor === 0) { state.setSetting('volume', s.volume + d * 0.1); sfx('select'); this.redraw(); }
    if (d && this.cursor === 1) { state.setSetting('muted', !s.muted); this.redraw(); }
    if (d && this.cursor === 2) { state.setSetting('textSpeed', (s.textSpeed + d + 3) % 3); sfx('select'); this.redraw(); }
    if (input.justPressed('a')) {
      if (this.cursor === 1) { state.setSetting('muted', !s.muted); this.redraw(); }
      else if (this.cursor === 3) { sfx('cancel'); this.ctx.stack.pop(); }
    }
    if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}
