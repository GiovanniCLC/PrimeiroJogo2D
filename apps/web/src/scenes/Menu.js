// Menu Start estilo GBA (cena overlay). Dono: Sistemas. Fecha com Start/B e retoma o Overworld.
import Phaser from 'phaser';
import { input } from '../input.js';
import { state } from '@aventura/core/state/index.js';
import { ListMenu, MsgBox, ScreenStack, panel, txt, yesNo, sfx } from '../ui/menus/kit.js';
import { PartyScreen, BagScreen, PlayerScreen, OptionsScreen } from '../ui/menus/screens.js';
import { PCScreen } from '../ui/menus/pc.js';

const ENTRIES = [
  ['POKÉMON', 'Veja e organize seus Pokémon.'],
  ['PC', 'Guarde e saque Pokémon da caixa.'],
  ['BOLSA', 'Seus itens. Use poções aqui.'],
  ['JOGADOR', 'Seu cartão de treinador.'],
  ['SALVAR', 'Grava o seu progresso.'],
  ['OPÇÕES', 'Som, texto, resolução e formato do save.'],
  ['FECHAR', 'Volta ao jogo.'],
];

/** Tela raiz: painel à direita sobre o mapa. */
class MainScreen {
  constructor(scene, ctx) {
    this.scene = scene; this.ctx = ctx;
    this.root = scene.add.container(0, 0).setDepth(20);
    this.hintPanel = panel(scene, 2, 126, 236, 32);
    this.hint = txt(scene, 10, 134, '', { wordWrap: { width: 220 } });
    this.root.add([this.hintPanel, this.hint]);
    this.list = new ListMenu(scene, {
      x: 148, y: 4, w: 90, rowH: 13, items: ENTRIES.map(([label]) => ({ label })), depth: 20,
      onSelect: (i) => this.choose(i), onCancel: () => ctx.close(), onMove: (i) => this.showHint(i),
    });
    this.root.add(this.list.root);
    this.msg = new MsgBox(scene, { depth: 60 });
    this.modal = null;
    this.showHint(0);
  }
  showHint(i) { this.hint.setText(ENTRIES[i][1]); }
  onResume() { this.list.enabled = true; this.showHint(this.list.cursor); }
  setVisible(v) { this.root.setVisible(v); if (!v) this.msg.hide(); }
  choose(i) {
    const { scene, ctx } = this;
    if (i === 0) ctx.stack.push(new PartyScreen(scene, ctx));
    else if (i === 1) ctx.stack.push(new PCScreen(scene, ctx));
    else if (i === 2) ctx.stack.push(new BagScreen(scene, ctx));
    else if (i === 3) ctx.stack.push(new PlayerScreen(scene, ctx));
    else if (i === 4) this.askSave();
    else if (i === 5) ctx.stack.push(new OptionsScreen(scene, ctx));
    else ctx.close();
  }
  askSave() {
    this.list.enabled = false;
    this.msg.say('Deseja salvar o jogo?', () => {
      this.modal = yesNo(this.scene, (yes) => {
        this.modal.destroy(); this.modal = null;
        if (!yes) { this.msg.hide(); this.list.enabled = true; return; }
        const persisted = state.save();
        sfx('item');
        const text = persisted ? `${state.playerName} salvou o jogo!` : 'Sem acesso ao armazenamento do navegador. O progresso vale só enquanto a página estiver aberta.';
        this.msg.say(text, () => { this.list.enabled = true; });
      }, { x: 180, y: 66, depth: 70 });
    }, true);
  }
  update() {
    if (this.msg.active) { this.msg.update(); return; }
    if (this.modal) { this.modal.update(); return; }
    this.list.update();
  }
  destroy() { this.modal?.destroy(); this.msg.destroy(); this.root.destroy(); }
}

export default class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    this.closing = false;
    this.armed = undefined;
    this.stack = new ScreenStack();
    const ctx = { stack: this.stack, close: () => this.close() };
    this.stack.push(new MainScreen(this, ctx));
    this.restored = false;
    this.events.on('save-restored', () => { this.restored = true; }); // backup restaurado: mapa/posição podem ter mudado
    this.events.once('shutdown', () => { this.stack.clear(); this.events.off('save-restored'); });
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    if (this.restored) { this.scene.start('Overworld'); return; } // recria o mundo a partir do save restaurado
    this.scene.resume('Overworld');
    this.scene.stop();
  }

  update() {
    if (this.closing) return;
    if (this.armed === undefined) { this.armed = true; return; } // ignora o frame em que o menu abriu (Start ainda "pressionado")
    if (input.justPressed('start')) { this.close(); return; }
    this.stack.update();
  }
}
