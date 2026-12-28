import Phaser from 'phaser';
import { GBA_W as W } from '@aventura/core/constants.js';
import { engine } from '@aventura/core/engine/index.js';
import { input, audio } from '@aventura/core/services.js';
import { state } from '@aventura/core/state/index.js';
import { SPECIES } from '@aventura/core/data/registry.js';
import { ITEMS } from '@aventura/core/data/items.js';
import { makeWildSet, makeMonData } from '@aventura/core/data/wild.js';
import { parseLine, textFor, parseHp, nameOf, sideOf } from '@aventura/core/battle/protocol.js';
import { catchValue, rollCatch, SHAKE_TEXT, canEscape, guessSpeed } from '@aventura/core/battle/capture.js';
import { expYield, expProgress, applyExp } from '@aventura/core/battle/exp.js';
import { policy } from '@aventura/core/format/index.js';
import { transitionLock } from '@aventura/core/battle/transition-lock.js';
import { TextBox, Menu, MonBox, drawFrame, FONT } from './ui.js';
import { PartyScreen } from './party.js';
import { wipeIn, wipeOut } from './transition.js';
import { ensureMonTexture, ensureBallTexture, SPRITE_MANIFEST_KEY } from './sprites.js';
import { moveTypePt } from './moves.js';
import { BattleStage, detectWebGL, render3DQuality } from '../stage.js';
import { Battle3DView, can3D } from './view3d.js';

export const MODEL_MANIFEST_KEY = 'model_manifest';


// Posições (resolução GBA 240x160): base do sprite
const POS = { p2: { x: 176, y: 65 }, p1: { x: 58, y: 112 } };

/**
 * Cena de batalha (dono: Agente 4). Toda a lógica de combate vem do simulador (src/engine);
 * aqui interpretamos o protocolo (src/battle/protocol.js) e desenhamos. Entrada: { wild } | { trainer }.
 * QA: window.__battle = cena; window.__battleDebug = { forceCatch: true|false } ; data.debug idem.
 */
export default class Battle extends Phaser.Scene {
  constructor() { super('Battle'); }

  init(data) {
    data = data || {};
    this.data0 = data;
    this.trainer = data.trainer || null;
    this.wild = this.trainer ? null : (data.wild || { species: 'Zigzagoon', level: 4 });
    this.engine = engine;
    this.state = state;
    this.mons = { p1: null, p2: null };
    this.sprites = { p1: null, p2: null };
    this.trainerSprites = { p1: null, p2: null };
    this.inbox = [];
    this.waiters = [];
    this.pumping = false;
    this.request = null;
    this.pendingReq = null;
    this.menu = null;
    this.party = null;
    this.hp = [];               // HP rastreado por índice da party {cur,max,status}
    this.p1Idx = null;
    this.participants = new Set();
    this.endSeq = null;         // 'win' | 'lose' | 'tie'
    this.closing = false;
    this.itemBusy = false;
    this.introDone = false;
    this.p2Count = 0;
    this.runAttempts = 0;
    this.post = [];
    this.hitKind = 'hit';
    this.caughtInfo = null;
    this.leveled = new Set();
  }

  // ------------------------------------------------------------ criação
  create() {
    window.__battle = this;
    this.cameras.main.setBackgroundColor('#000000');
    this.view3d = this.make3D();
    this.buildBackground();
    ensureBallTexture(this);
    this.boxes = {
      p2: new MonBox(this, 6, 8, 104, 28, false),
      p1: new MonBox(this, 128, 68, 108, 42, true),
    };
    this.box = new TextBox(this);
    this.covers = [this.add.rectangle(0, 0, W, 160, 0x000000).setOrigin(0).setDepth(99)];
    // palco: decide glb x sprite 2D (fallback automático) e cuida de dispose/perda de contexto WebGL
    this.stage = new BattleStage({
      manifest: this.cache.json.get(MODEL_MANIFEST_KEY) || null,
      webgl: this.game.renderer?.type === Phaser.WEBGL && detectWebGL(),
      renderer3d: this.view3d, // null => tudo 2D (BATALHA 3D desligada, sem WebGL ou erro)
      style: state.settings.spriteStyle,
      spriteManifest: this.cache.json.get(SPRITE_MANIFEST_KEY) || null,
    }).attachCanvas(this.game.canvas);
    this.offStage = this.stage.on((type) => { if (type === 'contextrestored') this.refreshSprites(); });
    this.visuals = { p1: null, p2: null };
    this.events.once('shutdown', () => this.cleanup());
    audio.playMusic('battle');
    this.run().catch((e) => { console.error(e); this.fatal(String(e?.message || e)); });
  }

  /** palco 3D (ADR-0009): só com a opção ligada + renderer WebGL; qualquer erro => 2D */
  make3D() {
    if (state.settings.battle3d === false || this.game.renderer?.type !== Phaser.WEBGL || !can3D()) return null;
    try {
      // qualidade = resolução de render atual (canvas 240k x 160k). Não usar cameras.main.zoom aqui:
      // a câmera só vira "lógica" (zoom k) no primeiro PRE_RENDER, então no create() o zoom ainda é 1
      // e o palco 3D nascia com 240x160 pixels (modelos do 3DS borrados/pixelados).
      const view = new Battle3DView(this, { pos: POS, depth: 3, quality: render3DQuality(this.game), onFallback: (on) => this.platforms2d?.setVisible(on) });
      const onScale = () => view.setQuality(render3DQuality(this.game));
      this.game.events.on('renderscale', onScale);
      this.events.once('shutdown', () => this.game.events.off('renderscale', onScale));
      return view;
    } catch (e) {
      console.warn('[Battle] 3D indisponível, usando 2D', e);
      return null;
    }
  }

  cleanup() {
    this.off?.();
    this.offStage?.();
    this.stage?.dispose();
    this.stage = null;
    this.view3d = null; // o BattleStage já chamou view3d.dispose()
    if (!this.closing) { engine.finishLog('aborted'); transitionLock.release(); } // cena destruída sem close(): não deixa a trava presa
    this.menu?.destroy();
    this.party?.destroy();
    if (window.__battle === this) window.__battle = null;
  }

  update(time, dt) {
    this.view3d?.update(time);
    this.box?.update(dt);
    if (this.closing) return;
    if (this.party) this.party.update();
    else this.menu?.update();
  }

  buildBackground() {
    const bands = [0x78c8f0, 0x88d0f4, 0x98d8f8, 0xa8e0f8, 0xb8e8f8];
    bands.forEach((c, i) => this.add.rectangle(0, i * 14, W, 14, c).setOrigin(0));
    // colinas distantes
    const g = this.add.graphics();
    g.fillStyle(0x68b060).fillEllipse(30, 74, 120, 36).fillEllipse(200, 70, 150, 30);
    g.fillStyle(0x80c868).fillRect(0, 70, W, 42);
    for (let y = 72; y < 112; y += 6) g.fillStyle(y % 12 === 0 ? 0x78c060 : 0x88d070).fillRect(0, y, W, 3);
    // plataformas 2D: escondidas enquanto o palco 3D (que tem as suas) estiver ativo
    const p = this.add.graphics();
    p.fillStyle(0x508838).fillEllipse(POS.p2.x, POS.p2.y + 1, 100, 20);
    p.fillStyle(0xa8d878).fillEllipse(POS.p2.x, POS.p2.y - 1, 96, 17);
    p.fillStyle(0x508838).fillEllipse(POS.p1.x, POS.p1.y - 1, 136, 26);
    p.fillStyle(0xa8d878).fillEllipse(POS.p1.x, POS.p1.y - 3, 130, 22);
    p.setVisible(!this.view3d);
    this.platforms2d = p;
  }

  // ------------------------------------------------------------ utilidades
  say(text, opts) { return this.box.say(text, opts); }
  sleep(ms) { return new Promise((r) => this.time.delayedCall(ms, r)); }
  tw(cfg) { return new Promise((res) => this.tweens.add({ ...cfg, onComplete: res })); }
  get dbg() { return { ...(this.data0.debug || {}), ...(window.__battleDebug || {}) }; }
  get isTrainer() { return !!this.trainer; }

  label(side, name) {
    if (side === 'p1') return name;
    if (side == null) return '';
    return this.isTrainer ? `O ${name} inimigo` : `O ${name} selvagem`;
  }

  fatal(msg) {
    this.covers.forEach((c) => c.destroy());
    this.covers = [];
    this.say(`Erro: ${msg}`, { wait: true }).then(() => this.close('run'));
  }

  // chave estável por índice da party (nick/espécie + n-ésima ocorrência)
  partyKeys() {
    const cnt = {};
    return state.party.map((m) => {
      const n = (m.nickname || m.species).toLowerCase();
      cnt[n] = (cnt[n] || 0) + 1;
      return `${n}#${cnt[n]}`;
    });
  }

  /** posição no request.side.pokemon -> índice na party */
  reqToParty(pokemon) {
    const keys = this.partyKeys();
    const cnt = {};
    return pokemon.map((pk) => {
      const n = nameOf(pk.ident).toLowerCase();
      cnt[n] = (cnt[n] || 0) + 1;
      return keys.indexOf(`${n}#${cnt[n]}`);
    });
  }

  initHp(request) {
    const pokes = request.side.pokemon;
    const map = this.reqToParty(pokes);
    pokes.forEach((pk, j) => {
      const c = parseHp(pk.condition);
      if (map[j] >= 0) this.hp[map[j]] = { cur: c.cur, max: c.max, status: c.status };
    });
  }

  /** side.pokemon do último request com HP/status corrigidos pelos eventos da batalha. */
  finalSide() {
    if (!this.request?.side?.pokemon) return null;
    const side = JSON.parse(JSON.stringify(this.request.side.pokemon));
    const map = this.reqToParty(side);
    side.forEach((pk, j) => {
      const h = this.hp[map[j]];
      if (!h) return;
      pk.condition = h.cur <= 0 ? '0 fnt' : `${h.cur}/${h.max}${h.status ? ` ${h.status}` : ''}`;
    });
    return side;
  }

  // ------------------------------------------------------------ início
  async run() {
    // O time precisa ter alguém de pé; se o líder estiver desmaiado, passa o 1º vivo para a frente.
    const alive = state.party.findIndex((m) => m.hp !== 0);
    if (alive < 0 || !state.party.length) {
      this.covers.forEach((c) => c.destroy());
      await this.say('Você não tem Pokémon que possam lutar!', { wait: true });
      return this.close('lose');
    }
    if (alive > 0) [state.party[0], state.party[alive]] = [state.party[alive], state.party[0]];

    const oppSets = this.trainer
      ? this.trainer.party.map((m) => makeWildSet(m.species, m.level)).join('\n\n')
      : makeWildSet(this.wild.species, this.wild.level);
    // regras de batalha = formato DO SAVE; semente vem do RNG de BATALHA (separado do de mundo) => replay
    const rules = policy.battleRules(state.format);
    const seed = state.rng.battle.showdownSeed();
    const playerHp = state.party.map((m) => (m.hp == null && !m.status ? null : { hp: m.hp ?? undefined, status: m.status || undefined }));

    const cover = this.covers.pop();
    this.view3d?.intro(); // câmera gira até a posição de batalha enquanto a cortina abre
    const wiping = (async () => { cover.destroy(); await wipeIn(this); })();

    try {
      await engine.connect();
    } catch (e) {
      await wiping;
      return this.fatal(e?.message || 'sem conexão com o simulador');
    }
    this.off = engine.onMessage((m) => this.onMessage(m));
    await wiping;
    engine.startBattle({
      playerTeam: state.partyTeamText(), opponentTeam: oppSets, playerHp,
      format: rules.simFormat, seed, meta: { format: rules.format, kind: this.isTrainer ? 'trainer' : 'wild' },
    });
  }

  // ------------------------------------------------------------ fila de mensagens do engine
  onMessage(m) {
    if (this.closing) return;
    if (m.type === 'error') {
      this.say(String(m.message || 'Erro no simulador.'), { hold: 900 }).then(() => {
        if (this.request && !this.endSeq && !this.menu && !this.party) this.openMain();
      });
      return;
    }
    if (m.type !== 'chunk') return;
    this.inbox.push(m);
    this.pump();
  }

  nextChunk(timeout = 2000) {
    return new Promise((res) => {
      const w = () => { clearTimeout(t); res(true); };
      const t = setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); res(false); }, timeout);
      this.waiters.push(w);
    });
  }

  async pump() {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while (this.inbox.length && !this.closing) {
        const m = this.inbox.shift();
        if (m.request) {
          this.request = m.request;
          this.pendingReq = m.request;
          if (!this.hp.length && m.request.side?.pokemon) this.initHp(m.request);
        }
        let lines = m.lines || [];
        if (!this.introDone) lines = this.reorderIntro(lines);
        for (const line of lines) {
          await this.handleLine(line);
          if (this.closing) return;
        }
        const ws = this.waiters.splice(0);
        ws.forEach((w) => w());
        if (this.endSeq) { await this.endBattle(); return; }
        this.afterChunk();
      }
    } finally {
      this.pumping = false;
    }
  }

  // No GBA o inimigo aparece antes do jogador: p2 primeiro.
  reorderIntro(lines) {
    const i1 = lines.findIndex((l) => l.startsWith('|switch|p1a'));
    const i2 = lines.findIndex((l) => l.startsWith('|switch|p2a'));
    if (i1 >= 0 && i2 >= 0 && i1 < i2) {
      const out = [...lines];
      [out[i1], out[i2]] = [out[i2], out[i1]];
      return out;
    }
    return lines;
  }

  afterChunk() {
    const req = this.pendingReq;
    if (!req || req.wait || this.itemBusy || this.menu || this.party) return;
    this.pendingReq = null;
    if (req.forceSwitch) this.openParty(true);
    else if (req.active) this.openMain();
  }

  // ------------------------------------------------------------ sprites
  /** Recarrega os sprites atuais (ex.: depois de recuperar o contexto WebGL). */
  refreshSprites() {
    for (const side of ['p1', 'p2']) {
      const s = this.sprites[side];
      const sp = this.visuals?.[side]?.species;
      if (!s || !sp) continue;
      ensureMonTexture(this, sp, side === 'p1').then((key) => { if (s.scene) s.setTexture(key); });
    }
  }

  async showMon(side, species, mode = 'slide') {
    // glb só quando houver modelo + renderer 3D; senão (Sprint 1: sempre) sprite 2D
    const visual = (await this.stage?.resolveVisual(species, side)) || { kind: 'sprite2d', species };
    if (this.visuals) this.visuals[side] = visual;
    const key = await ensureMonTexture(this, species, side === 'p1');
    if (this.closing) return;
    this.sprites[side]?.destroy();
    const s = this.add.image(POS[side].x, POS[side].y, key).setOrigin(0.5, 1).setDepth(4);
    this.sprites[side] = s;
    this.view3d?.attach(side, s, visual); // vira proxy do palco 3D (os tweens abaixo continuam valendo)
    if (mode === 'slide') {
      s.x += side === 'p2' ? 130 : -130;
      await this.tw({ targets: s, x: POS[side].x, duration: 480, ease: 'Cubic.easeOut' });
    } else {
      s.setScale(0.15).setAlpha(0.3).setTintFill(0xffffff);
      await this.tw({ targets: s, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
      s.clearTint();
    }
  }

  async hideMon(side) {
    const s = this.sprites[side];
    if (!s) return;
    await this.tw({ targets: s, alpha: 0, scale: 0.2, duration: 220 });
    s.destroy();
    if (this.sprites[side] === s) this.sprites[side] = null;
  }

  trainerSprite(side) {
    const tex = side === 'p2' ? 'npc_trainer' : 'player';
    const frame = side === 'p2' ? 'down_0' : 'up_0';
    if (!this.textures.exists(tex) || !this.textures.get(tex).has(frame)) return null;
    const s = this.add.image(POS[side].x, POS[side].y, tex, frame).setOrigin(0.5, 1).setDepth(4);
    s.setScale(Math.max(1, Math.round(64 / (s.height || 16)))); // ~64px de altura: 16x16 => 4x, 16x32 => 2x
    s.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.trainerSprites[side] = s;
    return s;
  }

  async slideTrainer(side, inward) {
    let s = this.trainerSprites[side];
    const off = side === 'p2' ? 150 : -150;
    if (inward) {
      s = this.trainerSprite(side);
      if (!s) return;
      s.x += off;
      await this.tw({ targets: s, x: POS[side].x, duration: 480, ease: 'Cubic.easeOut' });
    } else if (s) {
      await this.tw({ targets: s, x: POS[side].x + off, duration: 380, ease: 'Cubic.easeIn' });
      s.destroy();
      this.trainerSprites[side] = null;
    }
  }

  async hitFx(side) {
    const s = this.sprites[side];
    if (!s) return;
    const x0 = POS[side].x;
    this.view3d?.shake();
    this.tweens.add({ targets: s, x: x0 + 3, yoyo: true, repeat: 5, duration: 40 });
    await this.tw({ targets: s, alpha: 0.1, yoyo: true, repeat: 4, duration: 55 });
    s.setAlpha(1).setX(x0);
  }

  async lunge(side) {
    const s = this.sprites[side];
    if (!s) return;
    this.view3d?.focus(side);
    const dx = side === 'p1' ? 14 : -14;
    const dy = side === 'p1' ? -6 : 6;
    await this.tw({ targets: s, x: POS[side].x + dx, y: POS[side].y + dy, yoyo: true, duration: 110, ease: 'Quad.easeOut' });
  }

  // ------------------------------------------------------------ protocolo
  async flushPost() {
    const msgs = this.post.splice(0);
    for (const t of msgs) await this.say(t, { hold: 500 });
  }

  async handleLine(line) {
    const ev = parseLine(line);
    if (!ev) return;
    const ctx = { label: (s, n) => this.label(s, n) };
    switch (ev.type) {
      case 'switch': return this.onSwitch(ev);
      case 'move': {
        await this.flushPost();
        this.hitKind = 'hit';
        const t = textFor(ev, ctx);
        if (t) await this.say(t, { hold: 350 });
        if (!ev.from) await this.lunge(ev.side);
        return undefined;
      }
      case 'hp': return this.onHp(ev, ctx);
      case 'status': {
        const mon = this.mons[ev.side];
        if (mon) { mon.status = ev.status; this.trackStatus(ev.side, ev.status); this.boxes[ev.side].setStatus(ev.status); }
        audio.sfx('hit');
        await this.say(textFor(ev, ctx), { hold: 500 });
        return undefined;
      }
      case 'curestatus': {
        const mon = this.mons[ev.side];
        if (mon) { mon.status = null; this.trackStatus(ev.side, null); this.boxes[ev.side].setStatus(null); }
        await this.say(textFor(ev, ctx), { hold: 500 });
        return undefined;
      }
      case 'note':
        if (ev.kind === 'supereffective') { this.hitKind = 'superhit'; this.post.push(textFor(ev, ctx)); }
        else if (ev.kind === 'resisted') { this.hitKind = 'resisted'; this.post.push(textFor(ev, ctx)); }
        else if (ev.kind === 'crit') this.post.push(textFor(ev, ctx));
        else { const t = textFor(ev, ctx); if (t) await this.say(t, { hold: 500 }); }
        return undefined;
      case 'faint': return this.onFaint(ev, ctx);
      case 'win':
        this.endSeq = ev.winner === 'Voce' ? 'win' : 'lose';
        return undefined;
      case 'tie': this.endSeq = 'tie'; return undefined;
      default: {
        const t = textFor(ev, ctx);
        if (t) await this.say(t, { hold: 500 });
        return undefined;
      }
    }
  }

  trackStatus(side, status) {
    if (side === 'p1' && this.hp[this.p1Idx]) this.hp[this.p1Idx].status = status;
  }

  async onSwitch(ev) {
    const side = ev.side;
    const prev = this.mons[side];
    const first = !prev;
    const mon = { species: ev.species, name: ev.name, level: ev.level, cur: ev.cur, max: ev.max, status: ev.status };
    if (side === 'p1') {
      const pokes = this.request?.side?.pokemon || [];
      const map = this.reqToParty(pokes);
      const pos = Math.max(0, pokes.findIndex((p) => p.active));
      this.p1Idx = map[pos] >= 0 ? map[pos] : 0;
      const sm = state.party[this.p1Idx];
      if (sm) mon.level = sm.level;
      mon.idx = this.p1Idx;
      if (this.mons.p2) this.participants.add(this.p1Idx);
    } else {
      this.participants = new Set(this.p1Idx != null ? [this.p1Idx] : []);
    }

    // saída do anterior
    if (!first && prev.cur > 0) {
      if (side === 'p1' && !ev.drag) {
        await this.say(`Volte, ${prev.name}!`, { hold: 400 });
        this.boxes.p1.hide();
        await this.hideMon('p1');
      } else if (side === 'p2' && this.isTrainer) {
        this.boxes.p2.hide();
        await this.hideMon('p2');
      }
    }
    this.mons[side] = mon;

    if (side === 'p2') {
      this.p2Count++;
      if (first) this.slideTrainer('p1', true);
      if (this.isTrainer) {
        if (first) {
          const tn = this.trainer.name;
          this.slideTrainer('p2', true);
          audio.sfx('encounter');
          await this.say(`TREINADOR ${tn} quer batalhar!`, { hold: 1000 });
        }
        const sliding = first ? this.slideTrainer('p2', false) : Promise.resolve();
        await Promise.all([sliding, this.say(`${this.trainer.name} mandou ${mon.name}!`, { hold: 700 }), this.showMon('p2', mon.species, first ? 'pop' : 'pop')]);
      } else {
        await Promise.all([this.say(`Um ${mon.name} selvagem apareceu!`, { hold: 800 }), this.showMon('p2', mon.species, 'slide')]);
        audio.sfx('encounter');
      }
      this.boxes.p2.setMon({ name: mon.name, level: mon.level, cur: mon.cur, max: mon.max, status: mon.status });
      this.boxes.p2.slideIn(-120);
    } else {
      const out = first ? this.slideTrainer('p1', false) : Promise.resolve();
      await Promise.all([out, this.say(ev.drag ? `${mon.name} foi puxado para a batalha!` : `Vai, ${mon.name}!`, { hold: 600 }), this.showMon('p1', mon.species, 'pop')]);
      this.syncP1Box();
      this.boxes.p1.slideIn(130);
      this.introDone = true;
    }
  }

  syncP1Box() {
    const mon = this.mons.p1;
    const sm = state.party[mon.idx];
    this.boxes.p1.setMon({ name: mon.name, level: mon.level, cur: mon.cur, max: mon.max, status: mon.status, expFrac: expProgress(sm) });
  }

  async onHp(ev, ctx) {
    const mon = this.mons[ev.side];
    if (!mon) return;
    mon.cur = ev.cur; if (ev.cur > 0) mon.max = ev.max || mon.max; // '0 fnt' não traz o máximo
    if (ev.side === 'p1' && this.hp[this.p1Idx]) { this.hp[this.p1Idx].cur = ev.cur; this.hp[this.p1Idx].max = mon.max; }
    if (ev.status !== undefined && ev.side === 'p1' && ev.cur > 0 && this.hp[this.p1Idx]) this.hp[this.p1Idx].status = ev.status;
    const box = this.boxes[ev.side];
    const jobs = [];
    if (!ev.heal) {
      audio.sfx(ev.from ? 'hit' : this.hitKind);
      jobs.push(this.hitFx(ev.side));
    } else audio.sfx('heal');
    jobs.push(box.animateHp(ev.cur, mon.max));
    await Promise.all(jobs);
    const t = textFor(ev, ctx);
    if (t) await this.say(t, { hold: 450 });
    if (!ev.heal && !ev.from) { this.hitKind = 'hit'; await this.flushPost(); }
    else if (!ev.heal) await this.flushPost();
  }

  async onFaint(ev, ctx) {
    const mon = this.mons[ev.side];
    if (mon) mon.cur = 0;
    if (ev.side === 'p1' && this.hp[this.p1Idx]) { this.hp[this.p1Idx].cur = 0; this.hp[this.p1Idx].status = null; }
    await this.flushPost();
    audio.sfx('faint');
    const s = this.sprites[ev.side];
    const anim = s ? this.tw({ targets: s, y: s.y + 36, alpha: 0, duration: 520, ease: 'Quad.easeIn' }) : Promise.resolve();
    await Promise.all([this.say(textFor(ev, ctx), { hold: 700 }), anim]);
    this.boxes[ev.side].hide();
    s?.destroy();
    if (this.sprites[ev.side] === s) this.sprites[ev.side] = null;
    if (ev.side === 'p2') await this.giveExp(mon);
  }

  // ------------------------------------------------------------ EXP / level-up
  async giveExp(foe) {
    if (!foe) return;
    const parts = [...this.participants].filter((i) => state.party[i] && (this.hp[i]?.cur ?? 1) > 0);
    if (!parts.length) return;
    const total = expYield(foe.species, foe.level, this.isTrainer);
    const each = Math.max(1, Math.floor(total / parts.length));
    for (const idx of parts) {
      const mon = state.party[idx];
      const nm = mon.nickname || mon.species;
      const active = idx === this.p1Idx && this.boxes.p1.visible;
      await this.say(`${nm} ganhou ${each} pontos de EXP!`, { hold: 900 });
      const r = applyExp(idx, each);
      if (!r) continue;
      if (r.leveled) this.leveled.add(idx);
      if (active) {
        if (r.leveled) {
          await this.boxes.p1.animateExp(1);
          audio.sfx('levelup');
          this.boxes.p1.setLevel(r.newLevel);
          this.mons.p1.level = r.newLevel;
          this.boxes.p1.setExp(0);
        }
        await this.boxes.p1.animateExp(expProgress(mon), r.leveled ? 0 : null);
      } else if (r.leveled) audio.sfx('levelup');
      if (r.leveled) await this.say(`${nm} subiu para o nível ${r.newLevel}!`, { wait: true });
      for (const l of r.learned) {
        await this.say(l.forgot ? `${nm} esqueceu ${l.forgot} e aprendeu ${l.move}!` : `${nm} aprendeu ${l.move}!`, { wait: true });
      }
    }
  }

  // ------------------------------------------------------------ fim
  async endBattle() {
    const res = this.endSeq;
    this.closeMenus();
    if (res === 'win') {
      audio.playMusic('victory');
      if (this.isTrainer) {
        await this.say(`Você venceu o TREINADOR ${this.trainer.name}!`, { wait: true });
        const reward = this.trainer.reward || 0;
        if (reward > 0) {
          state.money += reward;
          await this.say(`Você ganhou $${reward} pela vitória!`, { wait: true });
        }
        if (this.trainer.flag) state.flags[this.trainer.flag] = true;
      } else {
        await this.sleep(300);
      }
      return this.close('win');
    }
    await this.say('Você ficou sem Pokémon que possam lutar...', { wait: true });
    return this.close('lose');
  }

  async close(result) {
    if (this.closing) return;
    this.closing = true;
    this.closeMenus();
    this.off?.();
    try {
      const side = this.finalSide();
      if (side) state.syncFromRequest(side);
      const log = engine.finishLog(result);
      if (log) { log.invariants = state.checkInvariants(); state.recordBattleLog(log); }
      state.save();
    } catch (e) { console.error('sync/save falhou', e); }
    try { engine.end(); } catch { /* ok */ }
    await wipeOut(this);
    // a trava 2D<->batalha é liberada pelo Overworld ao receber o resume com result
    this.scene.resume('Overworld', { result });
    this.scene.stop();
  }

  // ------------------------------------------------------------ menus
  closeMenus() {
    this.menu?.destroy(); this.menu = null;
    this.party?.destroy(); this.party = null;
  }

  openMain() {
    this.closeMenus();
    if (this.closing || this.endSeq) return;
    const mon = this.mons.p1;
    this.box.show(`O que\n${mon?.name ?? ''} fará?`);
    this.menu = new Menu(this, {
      items: [{ label: 'LUTAR', id: 'fight' }, { label: 'BOLSA', id: 'bag' }, { label: 'POKÉMON', id: 'switch' }, { label: 'FUGIR', id: 'run' }],
      cols: 2, x: 126, y: 123, cellW: 58, cellH: 16,
      panel: { x: 118, y: 112, w: 122, h: 48 },
      onSelect: (it) => {
        if (it.id === 'fight') this.openFight();
        else if (it.id === 'bag') this.openBag();
        else if (it.id === 'switch') this.openParty(false);
        else this.runAway();
      },
    });
  }

  notice(text, then) {
    this.closeMenus();
    this.say(text, { hold: 700 }).then(() => (then ? then() : this.openMain()));
  }

  openFight() {
    this.closeMenus();
    const moves = this.request?.active?.[0]?.moves || [];
    if (!moves.length) return this.openMain();
    const info = this.add.text(172, 122, '', { ...FONT, lineSpacing: 6 }).setDepth(33);
    const frame = this.add.graphics().setDepth(30);
    drawFrame(frame, 164, 112, 76, 48);
    this.menu = new Menu(this, {
      items: moves.map((mv) => ({ label: mv.move.slice(0, 12), disabled: mv.disabled || mv.pp === 0 })),
      cols: 2, x: 4, y: 123, cellW: 80, cellH: 16,
      panel: { x: 0, y: 112, w: 164, h: 48 },
      extras: [info, frame],
      onSelect: (_, i) => this.choose(`move ${i + 1}`),
      onBack: () => this.openMain(),
      onMove: (i) => {
        const mv = moves[i];
        const low = mv.maxpp && mv.pp / mv.maxpp <= 0.25;
        info.setText(`TIPO/${moveTypePt(mv.move)}\nPP ${mv.pp ?? '--'}/${mv.maxpp ?? '--'}`).setColor(low ? '#c03030' : '#202020');
      },
    });
    this.menu.onDisabled = () => { audio.sfx('cancel'); info.setText('Sem PP\nrestante!'); };
    this.menu.onMove(0);
  }

  openBag() {
    this.closeMenus();
    const ids = Object.keys(state.bag).filter((id) => state.bag[id] > 0 && ITEMS[id]);
    if (!ids.length) return this.notice('A bolsa está vazia!');
    const items = ids.map((id) => ({ label: `${ITEMS[id].name}`.slice(0, 14).padEnd(15) + `x${state.bag[id]}`, id }));
    items.push({ label: 'VOLTAR', back: true });
    const desc = this.add.text(140, 123, '', { ...FONT, lineSpacing: 5, wordWrap: { width: 92 } }).setDepth(33);
    const frame = this.add.graphics().setDepth(30);
    drawFrame(frame, 130, 112, 110, 48);
    this.menu = new Menu(this, {
      items, cols: 1, x: 4, y: 120, cellW: 0, cellH: 12, rows: 3,
      panel: { x: 0, y: 112, w: 134, h: 48 },
      extras: [desc, frame],
      onSelect: (it) => (it.back ? this.openMain() : this.useItem(it.id)),
      onBack: () => this.openMain(),
      onMove: (i, it) => desc.setText(it.back ? 'Voltar ao menu.' : ITEMS[it.id].desc || ''),
    });
  }

  openParty(forced) {
    this.closeMenus();
    const pokes = this.request?.side?.pokemon;
    if (!pokes) return this.openMain();
    const map = this.reqToParty(pokes);
    const slots = [];
    state.party.forEach((m, i) => {
      const j = map.indexOf(i);
      if (j < 0) return;
      const h = this.hp[i] || parseHp(pokes[j].condition);
      slots.push({
        name: m.nickname || m.species, species: m.species, level: m.level,
        cur: h.cur, max: h.max, status: h.status, fainted: h.cur <= 0, active: !!pokes[j].active && h.cur > 0, reqIndex: j,
      });
    });
    const trapped = !forced && this.request?.active?.[0]?.trapped;
    this.box.clear();
    this.party = new PartyScreen(this, slots, {
      forced,
      hint: forced ? 'Escolha o próximo Pokémon.' : 'Escolha um Pokémon.',
      onPick: (s) => {
        if (trapped) { this.party.setHint(`${this.mons.p1.name} não pode sair!`); audio.sfx('cancel'); return; }
        this.closeMenus();
        this.choose(`switch ${s.reqIndex + 1}`);
      },
      onBack: () => this.openMain(),
    });
  }

  choose(choice) {
    this.closeMenus();
    this.box.clear();
    this.pendingReq = null;
    engine.choose(choice);
  }

  // ------------------------------------------------------------ itens
  async useItem(id) {
    const it = ITEMS[id];
    if (it.heal) {
      const h = this.hp[this.p1Idx];
      if (!h || h.cur >= h.max) return this.notice('Não surtiria efeito.');
      return this.useHeal(id, it);
    }
    if (it.ball) {
      if (this.isTrainer) return this.notice('Não dá para roubar o Pokémon de outro treinador!');
      return this.useBall(id, it);
    }
    return this.notice('Isso não pode ser usado agora.');
  }

  /** Passa o turno após usar um item (o inimigo age). Sem suporte do engine, o item sai de graça. */
  passOrReopen() {
    if (engine.canPass && typeof engine.passTurn === 'function' && engine.passTurn()) {
      this.pendingReq = null;
      this.itemBusy = false;
      return;
    }
    this.itemBusy = false;
    this.openMain();
  }

  async useHeal(id, it) {
    this.closeMenus();
    this.itemBusy = true;
    const mon = this.mons.p1;
    await this.say(`Você usou ${it.name} em ${mon.name}!`, { hold: 450 });
    audio.sfx('item');
    const wait = this.nextChunk(2500);
    const ok = typeof engine.healActive === 'function' && engine.healActive(it.heal);
    if (!ok) {
      this.itemBusy = false;
      return this.notice('Não surtiu efeito.');
    }
    state.addItem(id, -1); // o state.useItem do contrato curaria a party fora da batalha: só consumimos o item
    await wait;
    this.passOrReopen();
  }

  async useBall(id, it) {
    this.closeMenus();
    this.itemBusy = true;
    state.addItem(id, -1);
    const foe = this.mons.p2;
    const sp = SPECIES[foe.species];
    const rate = sp?.catchRate ?? 45;
    const a = catchValue({ hp: foe.cur, maxHp: foe.max, rate, ball: it.ball, status: foe.status });
    let res = rollCatch(a, state.rng.battle.fn);
    const d = this.dbg;
    if (d.forceCatch === true) res = { caught: true, shakes: 3 };
    else if (d.forceCatch === false) res = { caught: false, shakes: d.shakes ?? 1 };
    this.lastCatch = { a, ...res };

    await this.say(`Você usou ${it.name}!`, { hold: 400 });
    await this.throwBall(res);
    if (res.caught) {
      audio.sfx('caught');
      audio.playMusic('victory');
      await this.say(`Tudo certo! ${foe.name} foi capturado!`, { wait: true });
      const data = makeMonData(foe.species, foe.level);
      const where = state.addMon(data); // party cheia => PC Box (nunca solta o Pokémon)
      if (where === 'box') await this.say(`Sua equipe está cheia! ${foe.name} foi enviado para o PC.`, { wait: true });
      this.itemBusy = false;
      return this.close('caught');
    }
    await this.say(SHAKE_TEXT[res.shakes], { hold: 700 });
    this.passOrReopen();
    return undefined;
  }

  async throwBall(res) {
    const target = this.sprites.p2;
    const tx = POS.p2.x, ty = POS.p2.y - 44;
    const ball = this.add.image(50, 84, 'bt_ball').setDepth(8);
    const t = { v: 0 };
    audio.sfx('ball');
    await this.tw({
      targets: t, v: 1, duration: 520, ease: 'Linear',
      onUpdate: () => { ball.setPosition(50 + (tx - 50) * t.v, 84 + (ty - 84) * t.v - Math.sin(Math.PI * t.v) * 42); ball.angle = t.v * 540; },
    });
    // inimigo é sugado
    if (target) {
      target.setTintFill(0xffffff);
      await this.tw({ targets: target, scale: 0.05, alpha: 0.2, y: ty + 6, duration: 320, ease: 'Quad.easeIn' });
      target.setVisible(false);
    }
    const ground = POS.p2.y - 7;
    await this.tw({ targets: ball, y: ground, angle: 0, duration: 380, ease: 'Bounce.easeOut' });
    for (let i = 0; i < res.shakes; i++) {
      await this.sleep(380);
      audio.sfx('ball');
      await this.tw({ targets: ball, angle: -22, duration: 120, yoyo: true, ease: 'Sine.easeInOut' });
      await this.tw({ targets: ball, angle: 22, duration: 120, yoyo: true, ease: 'Sine.easeInOut' });
    }
    await this.sleep(450);
    if (res.caught) {
      // estrelinhas e bola "apagada"
      for (let i = 0; i < 6; i++) {
        const st = this.add.star(ball.x, ball.y, 4, 1, 3, 0xf8e038).setDepth(9);
        this.tweens.add({ targets: st, x: ball.x + Math.cos(i * 1.05) * 18, y: ball.y + Math.sin(i * 1.05) * 18, alpha: 0, duration: 520, onComplete: () => st.destroy() });
      }
      ball.setTint(0x808080);
      await this.sleep(500);
      ball.destroy();
    } else {
      ball.destroy();
      if (target) {
        target.setVisible(true).clearTint().setScale(1).setAlpha(1).setPosition(POS.p2.x, POS.p2.y);
        target.setScale(0.2).setAlpha(0.4);
        await this.tw({ targets: target, scale: 1, alpha: 1, duration: 260 });
      }
    }
  }

  // ------------------------------------------------------------ fugir
  async runAway() {
    this.closeMenus();
    if (this.isTrainer) return this.notice('Não dá para fugir de uma batalha de treinador!');
    this.runAttempts++;
    const pokes = this.request?.side?.pokemon || [];
    const act = pokes.find((p) => p.active);
    const playerSpe = act?.stats?.spe ?? 10;
    const ok = this.dbg.forceRun ?? canEscape({ playerSpe, enemySpe: guessSpeed(this.mons.p2?.level ?? 5), attempts: this.runAttempts, rng: state.rng.battle.fn });
    if (ok) {
      this.itemBusy = true;
      await this.say('Você escapou em segurança!', { hold: 600 });
      return this.close('run');
    }
    this.itemBusy = true;
    await this.say('Não conseguiu escapar!', { hold: 600 });
    this.passOrReopen();
    return undefined;
  }
}
