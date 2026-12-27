// Tela de Pokémon (troca voluntária/forçada) estilo GBA: 6 slots em 2 colunas.
import Phaser from 'phaser';
import { GBA_W as W } from '@aventura/core/constants.js';
import { input, audio } from '@aventura/core/services.js';
import { FONT, drawFrame, hpColor } from './ui.js';
import { STATUS_BADGE, STATUS_COLOR } from '@aventura/core/battle/protocol.js';

const SW = 117, SH = 42;
const pos = (i) => ({ x: 2 + (i % 2) * 119, y: 3 + Math.floor(i / 2) * 44 });

export class PartyScreen {
  /**
   * slots: [{ name, species, level, cur, max, status, fainted, active, reqIndex }]
   * onPick(slot) | onBack() ; forced => B não sai.
   */
  constructor(scene, slots, { forced, onPick, onBack, hint }) {
    this.scene = scene;
    this.slots = slots;
    this.forced = forced;
    this.onPick = onPick;
    this.onBack = onBack;
    this.index = Math.max(0, slots.findIndex((s) => !s.fainted && !s.active));
    this.objs = [];
    const add = (o) => { this.objs.push(o); return o; };
    add(scene.add.rectangle(0, 0, W, 160, 0x4868b0).setOrigin(0).setDepth(40));
    this.sel = add(scene.add.graphics().setDepth(41));
    slots.forEach((s, i) => this.drawSlot(s, pos(i), add));
    // caixa de dica
    const hb = add(scene.add.graphics().setDepth(41));
    drawFrame(hb, 0, 136, W, 24);
    this.hint = add(scene.add.text(8, 144, hint || 'Escolha um Pokémon.', { ...FONT }).setDepth(42));
    this.drawSel();
  }

  drawSlot(s, p, add) {
    const g = add(this.scene.add.graphics().setDepth(41));
    const body = s.fainted ? 0xd8a0a0 : s.active ? 0xa8d0f0 : 0xf8f8f8;
    g.fillStyle(0x384050).fillRoundedRect(p.x, p.y, SW, SH, 4);
    g.fillStyle(body).fillRoundedRect(p.x + 2, p.y + 2, SW - 4, SH - 4, 3);
    // "ícone" do mon
    let hash = 0;
    for (const ch of s.species) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    const col = Phaser.Display.Color.HSLToColor((hash % 360) / 360, 0.55, 0.55).color;
    g.fillStyle(col).fillCircle(p.x + 14, p.y + 21, 9).lineStyle(1, 0x384050).strokeCircle(p.x + 14, p.y + 21, 9);
    g.fillStyle(0x202020).fillRect(p.x + 11, p.y + 19, 2, 3).fillRect(p.x + 16, p.y + 19, 2, 3);
    const t = (x, y, str, st = {}) => add(this.scene.add.text(p.x + x, p.y + y, str, { ...FONT, ...st }).setDepth(42));
    t(28, 5, s.name.slice(0, 9));
    add(this.scene.add.text(p.x + SW - 6, p.y + 5, `Nv${s.level}`, FONT).setOrigin(1, 0).setDepth(42));
    const b = STATUS_BADGE[s.status];
    if (s.fainted) t(28, 29, 'DESMAIADO', { color: '#c03030' });
    else {
      if (b) {
        g.fillStyle(STATUS_COLOR[s.status]).fillRoundedRect(p.x + 28, p.y + 28, 19, 9, 2);
        t(37.5, 32.5, b, { color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
      } else t(28, 28, 'HP', { color: '#d86020', fontStyle: 'bold' });
      const r = s.max ? s.cur / s.max : 0;
      const bx = p.x + 50, bw = 58;
      g.fillStyle(0x384050).fillRect(bx - 1, p.y + 17, bw + 2, 7);
      g.fillStyle(0x707880).fillRect(bx, p.y + 18, bw, 5);
      g.fillStyle(hpColor(r)).fillRect(bx, p.y + 18, Math.max(1, Math.round(bw * r)), 5);
      add(this.scene.add.text(p.x + SW - 6, p.y + 28, `${s.cur}/${s.max}`, FONT).setOrigin(1, 0).setDepth(42));
    }
  }

  drawSel() {
    this.sel.clear();
    const p = pos(this.index);
    this.sel.lineStyle(2, 0xf8c030).strokeRoundedRect(p.x - 1, p.y - 1, SW + 2, SH + 2, 4);
    this.sel.lineStyle(1, 0xc83828).strokeRoundedRect(p.x - 2, p.y - 2, SW + 4, SH + 4, 5);
  }

  setHint(t) { this.hint.setText(t); }

  update() {
    if (this.dead) return;
    const n = this.slots.length;
    let i = this.index;
    if (input.justPressed('up')) i -= 2;
    else if (input.justPressed('down')) i += 2;
    else if (input.justPressed('left') && i % 2 === 1) i -= 1;
    else if (input.justPressed('right') && i % 2 === 0) i += 1;
    if (i !== this.index && i >= 0 && i < n) { this.index = i; this.drawSel(); }
    if (input.justPressed('a')) {
      const s = this.slots[this.index];
      if (s.fainted) { audio.sfx('cancel'); this.setHint(`${s.name} não tem energia para lutar!`); }
      else if (s.active) { audio.sfx('cancel'); this.setHint(`${s.name} já está em batalha!`); }
      else { audio.sfx('select'); this.onPick(s); }
    } else if (input.justPressed('b')) {
      if (this.forced) { audio.sfx('cancel'); this.setHint('Escolha um Pokémon para continuar!'); } else { audio.sfx('cancel'); this.onBack?.(); }
    }
  }

  destroy() { this.objs.forEach((o) => o.destroy()); this.objs = []; this.dead = true; }
}
