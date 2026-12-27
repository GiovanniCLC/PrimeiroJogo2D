// Título, novo jogo (intro com Prof. Cedro, nome, inicial) e continuar. Dono: Sistemas.
import Phaser from 'phaser';
import { input } from '../input.js';
import { audio } from '../audio.js';
import { state } from '@aventura/core/state/index.js';
import { ensurePolicyReady } from '@aventura/core/format/index.js';
import { W, H, COL, TYPE_COLOR, TYPE_PT, typesOf, ListMenu, MsgBox, ScreenStack, Repeater, monSprite, panel, txt, yesNo, sfx, fmtTime } from '../ui/menus/kit.js';
import { OptionsScreen } from '../ui/menus/screens.js';
import { SlotScreen } from '../ui/menus/slots.js';
import { getFormat } from '@aventura/core/format/index.js';
import { NameEntry } from '../ui/menus/NameEntry.js';
import { SeedScreen, nextRunSeed } from '../ui/menus/seed.js';
import { formatSeed } from '@aventura/core/run/seed.js';

const STARTERS = [
  { species: 'Treecko', pt: 'Planta', desc: 'Ágil e calmo.\nGosta de florestas.' },
  { species: 'Torchic', pt: 'Fogo', desc: 'Pequeno e corajoso.\nAquece as mãos.' },
  { species: 'Mudkip', pt: 'Água', desc: 'Alegre e forte.\nAdora lama fresca.' },
];

const INTRO = [
  'Olá! Seja bem-vindo ao mundo dos Pokémon!',
  'Eu sou o Prof. Cedro. Estudo as criaturas que vivem em Vila Aurora.',
  'Antes de começar, me diga: qual é o seu nome?',
];

/** Fundo comum: céu em degradê, aurora boreal animada, estrelas e colinas. */
function drawBackdrop(scene) {
  const g = scene.add.graphics().setDepth(0);
  const top = [0x08, 0x10, 0x30]; const bot = [0x58, 0x98, 0xc8];
  for (let y = 0; y < 120; y += 4) {
    const t = y / 120; const c = top.map((v, i) => Math.round(v + (bot[i] - v) * t * t));
    g.fillStyle((c[0] << 16) | (c[1] << 8) | c[2]).fillRect(0, y, W, 4);
  }
  g.fillStyle(0x1f5c3a).fillRect(0, 118, W, 42);
  for (let x = 0; x < W; x += 2) { const hy = 112 + Math.sin(x / 22) * 5 + Math.sin(x / 9) * 2; g.fillStyle(0x2a7a48).fillRect(x, hy, 2, 14); }
  g.fillStyle(0x16452c).fillRect(0, 138, W, 22);
  const stars = scene.add.graphics().setDepth(1);
  const rnd = new Phaser.Math.RandomDataGenerator(['aurora']);
  for (let i = 0; i < 40; i++) stars.fillStyle(0xffffff, 0.4 + rnd.frac() * 0.6).fillRect(rnd.between(0, W), rnd.between(0, 70), 1, 1);
  scene.tweens.add({ targets: stars, alpha: 0.35, duration: 1400, yoyo: true, repeat: -1 });
  return scene.add.graphics().setDepth(2); // camada da aurora (redesenhada no update)
}
function drawAurora(g, t) {
  g.clear();
  const bands = [[0x40ffa0, 26], [0x8060ff, 38], [0x40d0ff, 50]];
  bands.forEach(([c, base], k) => {
    for (let a = 0; a < 3; a++) {
      g.lineStyle(5 - a, c, 0.1 + a * 0.05).beginPath();
      for (let x = 0; x <= W; x += 6) {
        const y = base + Math.sin(x / 30 + t / 900 + k) * 8 + Math.sin(x / 11 - t / 600) * 2 + a;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokePath();
    }
  });
}

/** Menu inicial (NOVO JOGO / CONTINUAR / OPÇÕES). */
class TitleMenu {
  constructor(scene, ctx) {
    this.scene = scene; this.ctx = ctx;
    this.root = scene.add.container(0, 0).setDepth(20);
    this.build();
  }
  build() {
    const { scene } = this;
    const keep = this.list?.current?.id; // ao voltar de SEED/OPÇÕES o cursor fica onde estava
    this.list?.destroy(); this.info?.destroy();
    const has = state.hasAnySave();
    const items = [{ label: 'NOVO JOGO', id: 'new' }];
    if (has) items.push({ label: 'CONTINUAR', id: 'cont' });
    items.push({ label: 'SEED', id: 'seed' });
    items.push({ label: 'OPÇÕES', id: 'opt' });
    const h = items.length * 13 + 8;
    const at = items.findIndex((it) => it.id === keep);
    this.list = new ListMenu(scene, {
      x: 80, y: 148 - h - 2 > 90 ? 148 - h - 2 : 90, w: 80, rowH: 13, items, cursor: at >= 0 ? at : has ? 1 : 0, depth: 20,
      onSelect: (i, it) => this.choose(it.id),
    });
    this.root.add(this.list.root);
    const latest = has ? state.latestSlot() : null;
    const pk = latest ? state.peekSave(latest) : null;
    const seedTag = state.settings.seedMode === 'fixed' ? `seed fixa ${formatSeed(state.settings.seed)}` : 'seed aleatória';
    this.info = txt(scene, 120, 150, pk ? `${pk.name}  ${fmtTime(pk.playTime)}h  ${pk.count} Pokémon · ${getFormat(pk.format)?.short || pk.format} · ${seedTag}` : `Aventura de bolso · ${seedTag}`, { color: COL.white, fontSize: '7px' }).setOrigin(0.5, 0).setDepth(20);
  }
  onResume() { this.build(); }
  setVisible(v) { this.root.setVisible(v); this.info.setVisible(v); }
  choose(id) {
    const { scene, ctx } = this;
    if (id === 'new') {
      // sem nenhum save: vai direto para o SAVE 1; senão pergunta onde gravar
      if (!state.hasAnySave()) { ctx.stack.push(new Intro(scene, ctx, 'save-1')); return; }
      ctx.stack.push(new SlotScreen(scene, ctx, { mode: 'new', onPick: (slot) => { ctx.stack.pop(); ctx.stack.push(new Intro(scene, ctx, slot)); } }));
    } else if (id === 'opt') ctx.stack.push(new OptionsScreen(scene, ctx));
    else if (id === 'seed') ctx.stack.push(new SeedScreen(scene, ctx));
    else {
      ctx.stack.push(new SlotScreen(scene, ctx, {
        mode: 'load',
        onPick: (slot) => { if (state.load(slot)) ctx.start(); else { sfx('bump'); } },
      }));
    }
  }
  update() {
    if (input.justPressed('start') && this.list.armed) this.list.onSelect(this.list.cursor, this.list.current);
    this.list.update();
  }
  destroy() { this.list.destroy(); this.info.destroy(); this.root.destroy(); }
}

/** Sequência de novo jogo: diálogo → nome → inicial → confirmação. */
class Intro {
  constructor(scene, ctx, slot = 'save-1') {
    this.scene = scene; this.ctx = ctx; this.modal = null; this.name = ''; this.slot = slot;
    this.root = scene.add.container(0, 0).setDepth(25);
    const g = scene.add.graphics();
    g.fillStyle(0xe8dcc0).fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 0 : 16; x < W; x += 32) g.fillStyle(0xd8c8a8).fillRect(x, y, 16, 16);
    g.fillStyle(0x7a5a3a).fillRect(0, 0, W, 22); g.fillStyle(0x5a3a22).fillRect(0, 22, W, 2);
    for (let x = 6; x < W; x += 28) g.fillStyle(0x3a6aa0).fillRect(x, 4, 14, 14);
    this.root.add(g);
    this.prof = this.makeProf(120, 88);
    this.msg = new MsgBox(scene, { depth: 40 });
    this.say(INTRO, () => this.askName());
  }
  makeProf(x, y) {
    const { scene } = this;
    if (scene.textures.exists('npc_oldman')) {
      try { const im = scene.add.image(x, y, 'npc_oldman', 'down_0').setScale(5); this.root.add(im); return im; } catch { /* usa desenho */ }
    }
    const g = scene.add.graphics(); this.root.add(g);
    g.fillStyle(0x000000, 0.2).fillEllipse(x, y + 34, 44, 10);
    g.fillStyle(0xf4f4f4).fillRoundedRect(x - 18, y - 2, 36, 36, 4); // jaleco
    g.fillStyle(0x4868a8).fillRect(x - 5, y - 2, 10, 16);
    g.fillStyle(0xf0c8a0).fillCircle(x, y - 14, 13);
    g.fillStyle(0xb8b8c0).fillRoundedRect(x - 14, y - 28, 28, 11, 5).fillRect(x - 15, y - 20, 4, 9).fillRect(x + 11, y - 20, 4, 9);
    g.fillStyle(0x202020).fillRect(x - 7, y - 14, 3, 3).fillRect(x + 4, y - 14, 3, 3);
    g.lineStyle(1, 0x404040).strokeRect(x - 9, y - 16, 7, 6).strokeRect(x + 2, y - 16, 7, 6);
    g.fillStyle(0xa0605a).fillRect(x - 3, y - 6, 6, 1);
    return g;
  }
  say(lines, cb) { this.msg.say(lines, cb); }
  askName() {
    this.modal = new NameEntry(this.scene, {
      onDone: (n) => {
        this.name = n || 'JOGADOR'; this.modal.destroy(); this.modal = null;
        this.say([`${this.name}! Que nome bonito!`, 'Veja: tenho três Pokémon aqui na mesa. Escolha um para ser o seu parceiro!'], () => this.pickStarter());
      },
    });
    this.prof.setVisible?.(false);
  }
  pickStarter() {
    this.prof.setVisible?.(false);
    this.modal = new StarterPick(this.scene, (sp) => this.confirm(sp));
  }
  confirm(sp) {
    const pk = this.modal; pk.enabled = false;
    this.msg.say(`Escolher ${sp.species}, o Pokémon de ${sp.pt}?`, () => {
      const yn = yesNo(this.scene, (yes) => {
        yn.destroy(); this.modal = pk;
        if (!yes) { this.msg.hide(); pk.enabled = true; return; }
        pk.destroy(); this.modal = null; this.prof.setVisible?.(true);
        this.say([`Ótima escolha! ${sp.species} vai ser um ótimo parceiro.`, `Agora vá, ${this.name}! A aventura em Vila Aurora espera por você!`], () => this.finish(sp));
      }, { x: 180, y: 66, depth: 70 });
      this.modal = yn;
    }, true);
  }
  finish(sp) {
    state.newGame(sp.species, this.name, { slot: this.slot, ...nextRunSeed() }); // seed: Título > SEED (ou ?seed=N)
    state.save();
    this.ctx.start();
  }
  setVisible(v) { this.root.setVisible(v); }
  update() { if (this.msg.active) this.msg.update(); else this.modal?.update(); }
  destroy() { this.msg.destroy(); this.modal?.destroy?.(); this.root.destroy(); }
}

/** Três cartões com o inicial; esquerda/direita escolhe, A confirma. */
class StarterPick {
  constructor(scene, onPick) {
    this.scene = scene; this.onPick = onPick; this.cursor = 1; this.enabled = true; this.armed = false; this.rep = new Repeater();
    this.root = scene.add.container(0, 0).setDepth(30);
    this.root.add(txt(scene, 120, 3, 'ESCOLHA O SEU PARCEIRO', { color: COL.white, backgroundColor: '#283048', padding: { x: 4, y: 2 } }).setOrigin(0.5, 0));
    this.sel = scene.add.graphics(); this.root.add(this.sel);
    this.sprites = [];
    STARTERS.forEach((s, i) => {
      const x = 6 + i * 78;
      this.root.add(panel(scene, x, 18, 72, 100));
      const sp = monSprite(scene, s.species, x + 36, 58, 44); this.sprites.push(sp); this.root.add(sp);
      this.root.add(txt(scene, x + 36, 84, s.species.toUpperCase(), { color: COL.ink }).setOrigin(0.5, 0));
      const t = typesOf(s.species)[0];
      const g = scene.add.graphics(); g.fillStyle(TYPE_COLOR[t] ?? 0xa8a878).fillRoundedRect(x + 18, 95, 36, 11, 3); this.root.add(g);
      this.root.add(txt(scene, x + 36, 96, (TYPE_PT[t] || s.pt).toUpperCase(), { color: '#ffffff', fontSize: '7px' }).setOrigin(0.5, 0));
    });
    this.descTxt = txt(scene, 120, 126, '', { color: COL.white, align: 'center', backgroundColor: '#283048', padding: { x: 4, y: 2 } }).setOrigin(0.5, 0);
    this.root.add(this.descTxt);
    this.redraw();
  }
  redraw() {
    this.sel.clear();
    const x = 6 + this.cursor * 78;
    this.sel.lineStyle(2, 0xf8d038).strokeRoundedRect(x - 1, 17, 74, 102, 3);
    this.descTxt.setText(STARTERS[this.cursor].desc);
    this.sprites.forEach((s, i) => { this.scene.tweens.killTweensOf(s); s.y = 58; if (i === this.cursor) this.scene.tweens.add({ targets: s, y: 54, duration: 350, yoyo: true, repeat: -1 }); });
  }
  update() {
    if (!this.armed) { this.armed = true; return; }
    if (!this.enabled) return;
    let d = 0;
    if (this.rep.fire('left')) d = -1; else if (this.rep.fire('right')) d = 1;
    if (d) { this.cursor = (this.cursor + d + 3) % 3; sfx('select'); this.redraw(); }
    if (input.justPressed('a')) { sfx('select'); this.onPick(STARTERS[this.cursor]); }
  }
  destroy() { this.sprites.forEach((s) => this.scene.tweens.killTweensOf(s)); this.root.destroy(); }
}

export default class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    this.starting = false;
    state.applySettings();
    try { audio.playMusic('title'); } catch { /* áudio opcional */ }
    this.aurora = drawBackdrop(this);
    this.buildLogo();
    this.stack = new ScreenStack();
    const ctx = { stack: this.stack, start: () => this.startGame() };
    this.stack.push(new TitleMenu(this, ctx));
    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.events.once('shutdown', () => this.stack.clear());
  }

  buildLogo() {
    if (this.textures.exists('title_logo')) {
      this.add.image(W / 2, 44, 'title_logo').setDepth(10);
      return;
    }
    const title = this.add.text(W / 2, 28, 'AURORA', { fontFamily: 'monospace', fontStyle: 'bold', fontSize: '30px', color: '#f8e068', stroke: '#283048', strokeThickness: 5 }).setOrigin(0.5).setDepth(10);
    title.setShadow(0, 3, '#101830', 0, true, true);
    const sub = this.add.text(W / 2, 55, 'AVENTURA DE BOLSO', { fontFamily: 'monospace', fontSize: '8px', color: '#ffffff', stroke: '#283048', strokeThickness: 3 }).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: title, y: 31, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: sub, alpha: 0.6, duration: 900, yoyo: true, repeat: -1 });
  }

  startGame() {
    if (this.starting) return;
    this.starting = true;
    // formato do save diferente de AG precisa do validador do Showdown (local, offline) antes dos spawns
    const ready = ensurePolicyReady(state.format).catch((e) => console.warn('[Title] formato sem validador:', e));
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => ready.then(() => this.scene.start('Overworld')));
  }

  update(time) {
    drawAurora(this.aurora, time);
    if (!this.starting) this.stack.update();
  }
}
