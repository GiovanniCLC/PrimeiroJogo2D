// Telas do menu Start (dono: Sistemas): Pokémon, Resumo, Bolsa, Jogador, Opções.
import { input } from '../../input.js';
import { getPlayerId } from '../../profile.js';
import { state, expForLevel, maxHpOf, curHpOf, RENDER_SCALES } from '@aventura/core/state/index.js';
import { policy, ensurePolicyReady, FORMATS, getFormat } from '@aventura/core/format/index.js';
import { formatSeed } from '@aventura/core/run/seed.js';
import { getRenderScale as renderScaleNow, describeScale } from '@aventura/overworld-2d/render-scale.js';
import { ITEMS } from '@aventura/core/data/items.js';
import { SPRITE_STYLES, styleOf } from '@aventura/core/sprite-styles.js';
import {
  W, H, COL, TYPE_COLOR, TYPE_PT, STATUS_PT, typesOf, txt, panel, drawHpBar, drawTriangle, fmtTime, sfx,
  ListMenu, MsgBox, Repeater, monSprite, yesNo, Screen, legalityTag,
} from './kit.js';
import { runAdjust } from './adjust.js';
import { BattleLogScreen } from './battlelogs.js';
import { ControllerScreen } from './controller.js';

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
      const tag = legalityTag(m); // auditoria do formato do save (FormatPolicyEngine)
      if (tag) this.dyn.add(txt(scene, 150, y + 1, tag, { color: COL.red, fontSize: '7px' }));
      this.dyn.add(txt(scene, 230, y + 1, max != null ? `${cur}/${max}` : '--/--').setOrigin(1, 0));
      drawHpBar(this.barsG, 50, y + 13, 120, cur ?? 0, max ?? 1);
      this.dyn.add(txt(scene, 34, y + 10, 'PS', { color: COL.red, fontSize: '7px' }));
      if (m.hp === 0) this.dyn.add(txt(scene, 230, y + 10, 'DESMAIADO', { color: COL.red, fontSize: '7px' }).setOrigin(1, 0));
      else if (m.status) this.dyn.add(txt(scene, 230, y + 10, STATUS_PT[m.status] || m.status.toUpperCase(), { color: COL.red, fontSize: '7px' }).setOrigin(1, 0));
    }
    this.hint.setText(this.swapFrom != null ? ' Trocar com qual?  B: cancelar ' : this.mode === 'use' ? ` Usar ${ITEMS[this.itemId]?.name ?? 'item'} em qual?  B: voltar ` : ' A: opções   B: voltar ');
  }
  update() {
    if (this.busy || this.tickOverlays()) return;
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
    const items = [{ label: 'RESUMO', id: 'sum' }, { label: 'TROCAR', id: 'swap', disabled: state.party.length < 2 }];
    if (legalityTag(state.party[this.cursor]) === 'AJUSTAR') items.push({ label: 'AJUSTAR', id: 'adj' });
    items.push({ label: 'CANCELAR', id: 'x' });
    this.modal = new ListMenu(this.scene, {
      x: 168, y: 160 - items.length * 12 - 14, w: 66, items, depth: 50,
      onSelect: (i, it) => {
        this.closeModal();
        if (it.id === 'sum') this.ctx.stack.push(new SummaryScreen(this.scene, this.ctx, this.cursor, (c) => { this.cursor = c; }));
        else if (it.id === 'swap') { this.swapFrom = this.cursor; this.refresh(); }
        else if (it.id === 'adj') runAdjust(this, 'party', this.cursor, yesNo, () => this.refresh());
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
      ['SEED DA RUN', state.runSeed ? `${formatSeed(state.runSeed)} ${state.runSeedMode === 'fixed' ? '(FIXA)' : '(SORTEADA)'}` : '—'],
      ['ID DO JOGADOR', getPlayerId() ? getPlayerId().slice(0, 8).toUpperCase() : 'offline'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 29 + i * 16;
      this.add(txt(scene, 28, y, k, { color: COL.blue }));
      const vt = this.add(txt(scene, 214, y, String(v), {}).setOrigin(1, 0));
      if (i === 2) this.timeTxt = vt;
      const g = scene.add.graphics(); g.fillStyle(0xb8c8e8).fillRect(26, y + 12, 188, 1); this.add(g);
    });
    this.add(txt(scene, 120, 147, 'A: últimas batalhas   B: voltar', { color: COL.white, fontSize: '7px' }).setOrigin(0.5, 0));
  }
  update() {
    this.timeTxt?.setText(fmtTime(state.getPlayTime()));
    if (input.justPressed('a')) { sfx('select'); this.ctx.stack.push(new BattleLogScreen(this.scene, this.ctx)); return; }
    if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}

// ---------------- OPÇÕES ----------------
// Configurações globais (JSON em localStorage 'gba-base-settings-v1') + FORMATO, que vale SÓ para o save atual.
const SPEEDS = ['LENTA', 'MÉDIA', 'RÁPIDA'];
const ROWS = ['VOLUME', 'MUDO', 'VELOC. TEXTO', 'RESOLUÇÃO', 'POKÉMON', 'SPRITES ONLINE', 'BATALHA 3D', 'CONTROLE', 'FORMATO', 'VOLTAR'];
const R = { VOL: 0, MUTE: 1, SPEED: 2, RES: 3, STYLE: 4, SPRITES: 5, B3D: 6, PAD: 7, FORMAT: 8, BACK: 9 };
const ROW_H = 10;
const HINTS = [
  'Volume da música e dos efeitos.',
  'Silencia todo o som.',
  'Velocidade em que o texto aparece.',
  'De 480x270 até 1920x1080 (escala inteira). Mais alto = mais nítido.',
  'Visual dos Pokémon na batalha. ◄►: escolher. A: aplicar (reinicia o jogo).',
  'Baixa sprites do Showdown pela internet. Desligado: só sprites locais (offline).',
  'Palco 3D com Pokémon animados. Desligado (ou sem WebGL): batalha 2D clássica.',
  'Botões do controle. ◄►: XBOX (confirma embaixo) ou NINTENDO (confirma à direita). A: remapear.',
  'Regras SÓ deste save. A: aplicar (faz backup e audita a equipe e o PC).',
  'Volta ao menu.',
];
export class OptionsScreen extends Screen {
  constructor(scene, ctx) {
    super(scene, 'OPÇÕES');
    this.ctx = ctx; this.cursor = 0; this.rep = new Repeater();
    this.inGame = state.party.length > 0; // no título não há save carregado: formato desabilitado
    this.pendingFormat = state.format;
    this.pendingStyle = styleOf(state.settings.spriteStyle).id;
    this.add(panel(scene, 8, 17, 224, ROWS.length * ROW_H + 8));
    this.g = scene.add.graphics(); this.add(this.g);
    this.labels = ROWS.map((n, i) => this.add(txt(scene, 22, 22 + i * ROW_H, n)));
    this.vals = ROWS.map((_, i) => { const t = txt(scene, 226, 22 + i * ROW_H, '').setOrigin(1, 0); this.add(t); return t; });
    this.add(panel(scene, 8, 127, 224, 31));
    this.sample = txt(scene, 16, 131, '', { wordWrap: { width: 208 }, lineSpacing: 2 });
    this.add(this.sample);
    this.redraw();
  }
  scaleLabel() {
    const v = state.settings.renderScale;
    const k = renderScaleNow();
    return v === 'auto' ? `< AUTO ${describeScale(k)} >` : `< ${describeScale(v)} >`;
  }
  redraw() {
    const s = state.settings; const g = this.g; g.clear();
    drawTriangle(g, 16, 26 + this.cursor * ROW_H, 'right', 3);
    const vol = Math.round(s.volume * 10);
    for (let i = 0; i < 10; i++) g.fillStyle(i < vol ? 0x2848a0 : 0xc0c8d8).fillRect(118 + i * 7, 23, 5, 7);
    this.vals[R.VOL].setText(`${vol * 10}%`);
    this.vals[R.MUTE].setText(s.muted ? '< SIM >' : '< NÃO >');
    this.vals[R.SPEED].setText(`< ${SPEEDS[s.textSpeed]} >`);
    this.vals[R.RES].setText(this.scaleLabel());
    this.vals[R.STYLE].setText(`< ${styleOf(this.pendingStyle).label} >${this.pendingStyle !== styleOf(s.spriteStyle).id ? '*' : ''}`);
    this.vals[R.SPRITES].setText(s.remoteSprites ? '< SIM >' : '< NÃO >');
    this.vals[R.B3D].setText(s.battle3d ? '< SIM >' : '< NÃO >');
    this.vals[R.PAD].setText(input.padCustom ? 'PERSONALIZADO' : `< ${input.padLayout.toUpperCase()} >`);
    const f = getFormat(this.pendingFormat);
    this.vals[R.FORMAT].setText(this.inGame ? `< ${f?.short || this.pendingFormat} >${this.pendingFormat !== state.format ? '*' : ''}` : '(no jogo)');
    this.vals[R.FORMAT].setColor(this.inGame ? COL.ink : COL.soft);
    this.labels[R.FORMAT].setColor(this.inGame ? COL.ink : COL.soft);
    let hint = HINTS[this.cursor];
    if (this.cursor === R.FORMAT && this.inGame) {
      const undo = state.undoableFormatChange();
      const tail = this.pendingFormat !== state.format ? ' A: aplicar.' : undo ? ` A: desfazer a última troca (volta p/ ${getFormat(undo.from)?.short || undo.from}).` : '';
      hint = `${f?.desc || ''} Atual: ${getFormat(state.format)?.short || state.format}.${tail}`;
    }
    if (this.cursor === R.STYLE) {
      const st = styleOf(this.pendingStyle);
      const now = styleOf(s.spriteStyle);
      const anim = st.models ? ' Modelos 3D animados (precisa de BATALHA 3D).' : st.animated ? ' Animado com BATALHA 3D ligada.' : '';
      hint = st.id !== now.id ? `${st.label}.${anim} A: aplicar (reinicia o jogo).` : `Atual: ${now.label}.${anim} ◄►: trocar.`;
    }
    this.sample.setText(hint);
  }
  cycleStyle(d) {
    const i = SPRITE_STYLES.findIndex((x) => x.id === this.pendingStyle);
    this.pendingStyle = SPRITE_STYLES[(i + d + SPRITE_STYLES.length) % SPRITE_STYLES.length].id;
  }
  /** troca o visual dos Pokémon: pergunta e reinicia a página (texturas antigas ficam no cache do Phaser) */
  applyStyle() {
    const st = styleOf(this.pendingStyle);
    const warn = this.inGame ? ' O que não foi salvo será perdido.' : '';
    this.msg.say(`Usar o visual ${st.label}? O jogo vai reiniciar.${warn}`, () => {
      this.modal = yesNo(this.scene, (yes) => {
        this.closeModal();
        if (!yes) { this.msg.hide(); return; }
        state.setSetting('spriteStyle', st.id);
        sfx('item');
        this.busy = true;
        this.msg.say('Reiniciando...', null, true);
        setTimeout(() => window.location.reload(), 250);
      }, { x: 180, y: 66, depth: 70 });
    }, true);
  }
  onResume() { this.redraw(); }
  cycleFormat(d) {
    const i = FORMATS.findIndex((f) => f.id === this.pendingFormat);
    this.pendingFormat = FORMATS[(i + d + FORMATS.length) % FORMATS.length].id;
  }
  applyFormat() {
    const fmt = this.pendingFormat;
    const f = getFormat(fmt);
    this.msg.say(`Trocar o formato DESTE save para ${f.short}? Um backup será feito antes.`, () => {
      this.modal = yesNo(this.scene, (yes) => {
        this.closeModal();
        if (!yes) { this.msg.hide(); return; }
        this.busy = true;
        this.msg.say('Auditando equipe e PC...', null, true);
        ensurePolicyReady(fmt).catch((e) => console.warn('[Opções] validador indisponível', e)).then(() => {
          this.busy = false;
          const r = state.setFormat(fmt, policy);
          sfx(r.ok ? 'item' : 'bump');
          const sm = r.summary;
          const text = !r.ok ? `Não foi possível: ${r.reason}.`
            : sm ? `Formato: ${f.short}. LEGAL ${sm.LEGAL} · RESTRITO ${sm.RESTRICTED} · AJUSTAR ${sm.NEEDS_ADJUSTMENT}. Nada foi apagado; backup salvo.`
              : `Formato: ${f.short}.`;
          this.msg.say(text, () => this.redraw());
        });
      }, { x: 180, y: 66, depth: 70 });
    }, true);
  }
  undoFormat() {
    const u = state.undoableFormatChange();
    if (!u) return;
    const back = getFormat(u.from)?.short || u.from;
    this.msg.say(`Voltar o save para antes da troca (formato ${back})? O jogo volta ao ponto do backup; o estado atual também fica guardado.`, () => {
      this.modal = yesNo(this.scene, (yes) => {
        this.closeModal();
        if (!yes) { this.msg.hide(); return; }
        const r = state.restoreBackup(u.backupKey);
        sfx(r.ok ? 'item' : 'bump');
        this.pendingFormat = state.format;
        this.msg.say(r.ok ? `Pronto! Formato: ${getFormat(state.format)?.short || state.format}.${state.player.map ? ' Posição e equipe voltaram ao backup.' : ''}` : r.reason, () => {
          this.redraw();
          if (r.ok) this.scene.events.emit('save-restored');
        });
      }, { x: 180, y: 66, depth: 70 });
    }, true);
  }
  update() {
    if (this.tickOverlays() || this.busy) return;
    const n = ROWS.length;
    let mv = 0;
    if (this.rep.fire('up')) mv = -1; else if (this.rep.fire('down')) mv = 1;
    if (mv) { this.cursor = (this.cursor + mv + n) % n; sfx('select'); this.redraw(); }
    let d = 0;
    if (this.rep.fire('left')) d = -1; else if (this.rep.fire('right')) d = 1;
    const s = state.settings;
    if (d) {
      if (this.cursor === R.VOL) { state.setSetting('volume', s.volume + d * 0.1); sfx('select'); }
      else if (this.cursor === R.MUTE) state.setSetting('muted', !s.muted);
      else if (this.cursor === R.SPEED) { state.setSetting('textSpeed', (s.textSpeed + d + 3) % 3); sfx('select'); }
      else if (this.cursor === R.RES) {
        const i = RENDER_SCALES.indexOf(s.renderScale);
        state.setSetting('renderScale', RENDER_SCALES[(i + d + RENDER_SCALES.length) % RENDER_SCALES.length]); sfx('select');
      } else if (this.cursor === R.STYLE) { this.cycleStyle(d); sfx('select'); }
      else if (this.cursor === R.SPRITES) { state.setSetting('remoteSprites', !s.remoteSprites); sfx('select'); }
      else if (this.cursor === R.B3D) { state.setSetting('battle3d', !s.battle3d); sfx('select'); }
      else if (this.cursor === R.PAD && !input.padCustom) { input.setPadLayout(input.padLayout === 'xbox' ? 'nintendo' : 'xbox'); sfx('select'); }
      else if (this.cursor === R.FORMAT && this.inGame) { this.cycleFormat(d); sfx('select'); }
      this.redraw();
    }
    if (input.justPressed('a')) {
      if (this.cursor === R.MUTE) { state.setSetting('muted', !s.muted); this.redraw(); }
      else if (this.cursor === R.STYLE) {
        if (this.pendingStyle !== styleOf(s.spriteStyle).id) this.applyStyle(); else sfx('bump');
      } else if (this.cursor === R.SPRITES) { state.setSetting('remoteSprites', !s.remoteSprites); sfx('select'); this.redraw(); }
      else if (this.cursor === R.B3D) { state.setSetting('battle3d', !s.battle3d); sfx('select'); this.redraw(); }
      else if (this.cursor === R.PAD) { sfx('select'); this.ctx.stack.push(new ControllerScreen(this.scene, this.ctx)); }
      else if (this.cursor === R.FORMAT && this.inGame) {
        if (this.pendingFormat !== state.format) this.applyFormat();
        else if (state.undoableFormatChange()) this.undoFormat();
        else sfx('bump');
      } else if (this.cursor === R.BACK) { sfx('cancel'); this.ctx.stack.pop(); }
    }
    if (input.justPressed('b')) { sfx('cancel'); this.ctx.stack.pop(); }
  }
}
