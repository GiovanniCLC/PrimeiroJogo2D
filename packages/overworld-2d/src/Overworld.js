import Phaser from 'phaser';
import { say } from '@aventura/core/data/dialogs.js';
import { SCREEN_W, SCREEN_H, TILE } from '@aventura/core/constants.js';
import { getMap, MAPS } from '@aventura/core/data/registry.js';
import { ENCOUNTERS, rollFromEntries } from '@aventura/core/data/encounters.js';
import { ITEMS } from '@aventura/core/data/items.js';
import { input, audio } from '@aventura/core/services.js';
import { state } from '@aventura/core/state/index.js';
import { policy } from '@aventura/core/format/index.js';
import { transitionLock } from '@aventura/core/battle/transition-lock.js';
import { engine } from '@aventura/core/engine/index.js';
import { TILES } from './tiles.js';
import { textureFor } from './autotile.js';
import { daylight } from './daylight.js';

const SHADOW_COLOR = 0x2a1e30; // roxo bem escuro (sombra com hue shift, nunca preto puro)
import { DialogBox } from './dialog.js';

const DIRS = {
  left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1],
};
const OPPOSITE = {
  left: 'right', right: 'left', up: 'down', down: 'up',
};
const WALK_MS = 190; // por tile
const RUN_MS = 95;
const TURN_MS = 110; // toque curto só vira
const NPC_WALK_MS = 150;
const TILE_ANIM_MS = 480;
const FADE_MS = 200;

// mapas extras (testes/QA) — registrados via window.__ow.registerMaps, nunca vão ao registro oficial
const EXTRA_MAPS = {};
const resolveMap = (id) => EXTRA_MAPS[id] || getMap(id);
// mapa de emergência quando o id salvo não existe (ex.: save antigo)
const fallbackMap = () => ['vila_aurora', 'rota1'].map(getMap).find(Boolean) || Object.values(MAPS)[0];

export default class Overworld extends Phaser.Scene {
  constructor() { super('Overworld'); }

  /** usa a tela 16:9 inteira (render-scale.js); as cenas antigas ficam numa janela 240x160 */
  static layout = 'wide';

  create() {
    // DEBT-008: prepara o simulador (servidor ou @pkmn/sim local) enquanto o jogador anda
    this.time.delayedCall(1500, () => engine.warmup());
    this.dlg = new DialogBox(this);
    this.chars = new Set();
    this.events.on('postupdate', () => this.syncShadows());
    this.npcs = [];
    this.mapObjs = [];
    this.animTiles = [];
    this.tileFrame = 0;
    this.tileClock = 0;
    this.moving = false;
    this.frozen = false;
    this.transitioning = false;
    this.turnTimer = 0;
    this.bumpUntil = 0;
    this.inPlace = false;
    this.lastDir = null;
    this.ignoreStartUntil = 0;
    this.pendingTrainer = null;

    this.cameras.main.setBackgroundColor('#000000');
    // luz do período do dia (MULTIPLY por cima do mundo, abaixo da interface)
    this.tint = this.add.rectangle(0, 0, SCREEN_W, SCREEN_H, 0xffffff).setOrigin(0, 0).setScrollFactor(0).setDepth(8000)
      .setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    this.time.addEvent({ delay: 60000, loop: true, callback: () => this.applyDaylight() });
    const p = state.player || {};
    let map = resolveMap(p.map);
    let { x, y } = p;
    if (!map) { map = fallbackMap(); x = map.start?.x ?? 1; y = map.start?.y ?? 1; }
    this.createPlayer();
    this.loadMap(map.id, x ?? map.start?.x ?? 1, y ?? map.start?.y ?? 1, p.facing || 'down');

    this.onResume = (sys, data) => this.handleResume(data);
    this.events.on('resume', this.onResume);
    this.events.once('shutdown', () => {
      this.events.off('resume', this.onResume);
      if (window.__ow?.scene === this) window.__ow.scene = null;
    });

    // ----- debug/QA -----
    window.__ow = {
      scene: this,
      maps: EXTRA_MAPS,
      state,
      audio,
      encounters: ENCOUNTERS,
      registerMaps: (m) => Object.assign(EXTRA_MAPS, m),
      warp: (mapId, x2, y2, facing) => this.loadMap(mapId, x2, y2, facing || this.player.facing),
    };
  }

  // ------------------------------------------------------------------ personagens
  charFrame(key, dir, n = 0) {
    if (this.textures.exists(key)) {
      const frame = `${dir}_${n}`;
      if (this.textures.get(key).has(frame)) return [key, frame];
    }
    const legacy = `${key}_${dir}`;
    if (this.textures.exists(legacy)) return [legacy, undefined];
    return [this.placeholderChar(key, dir), undefined];
  }

  placeholderChar(key, dir) {
    const name = `__ph_${key}_${dir}`;
    if (this.textures.exists(name)) return name;
    let hsh = 0;
    for (const c of key) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
    const body = Phaser.Display.Color.HSVToRGB((hsh % 360) / 360, 0.7, 0.85).color;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0x202020).fillRect(4, 14, 3, 2).fillRect(9, 14, 3, 2);
    g.fillStyle(body).fillRect(4, 8, 8, 6);
    g.fillStyle(0xf8c898).fillRect(4, 2, 8, 6);
    g.fillStyle(0x303030).fillRect(3, 0, 10, 3);
    g.fillStyle(0x202020);
    if (dir === 'down') g.fillRect(5, 5, 1, 2).fillRect(10, 5, 1, 2);
    if (dir === 'left') g.fillRect(4, 5, 1, 2);
    if (dir === 'right') g.fillRect(11, 5, 1, 2);
    g.generateTexture(name, TILE, TILE);
    g.destroy();
    return name;
  }

  makeChar(key, gx, gy, facing) {
    const ch = {
      key, gx, gy, facing, alt: false,
      sprite: this.add.sprite(gx * TILE + 8, gy * TILE + 8, '__DEFAULT'),
    };
    this.setPose(ch, facing, 0);
    ch.sprite.setDepth(ch.sprite.y);
    // sombra oval semitransparente embaixo dos pés (no chão, abaixo de todos os objetos); segue o sprite
    ch.shadow = this.add.ellipse(ch.sprite.x, ch.sprite.y + 6, 12, 4, SHADOW_COLOR, 0.32).setDepth(-50);
    ch.sprite.once('destroy', () => ch.shadow?.destroy());
    this.chars.add(ch);
    return ch;
  }

  /** depois de mover: sombras acompanham os pés (pixel inteiro) */
  syncShadows() {
    for (const ch of this.chars) {
      if (!ch.sprite.active) { this.chars.delete(ch); continue; }
      ch.shadow.setPosition(Math.round(ch.sprite.x), Math.round(ch.sprite.y) + 6).setVisible(ch.sprite.visible);
    }
  }

  setPose(ch, dir, n = 0) {
    ch.facing = dir;
    if (ch === this.player && state.player) state.player.facing = dir;
    const [tex, frame] = this.charFrame(ch.key, dir, n);
    ch.sprite.setTexture(tex, frame);
    // largura do quadro = 1 tile (16 antigo ou 32 com o dobro de detalhe); pés na base do tile, qualquer altura
    const w = ch.sprite.frame?.width || TILE;
    const h = ch.sprite.frame?.height || TILE;
    if (ch.sprite.scaleX !== TILE / w) ch.sprite.setScale(TILE / w);
    if (ch.sprite.originY !== 1 - w / 2 / h) ch.sprite.setOrigin(0.5, 1 - w / 2 / h);
  }

  playWalk(ch) {
    const anim = `${ch.key}-walk-${ch.facing}`;
    if (this.anims.exists(anim) && this.textures.exists(ch.key)) {
      ch.sprite.play(anim, true);
    } else {
      ch.alt = !ch.alt;
      this.setPose(ch, ch.facing, ch.alt ? 1 : 2);
    }
  }

  stopWalk(ch) {
    ch.sprite.anims?.stop();
    this.setPose(ch, ch.facing, 0);
  }

  createPlayer() {
    this.player = this.makeChar('player', 0, 0, 'down');
    this.player.sprite.setDepth(0);
  }

  // ------------------------------------------------------------------ mapas
  tileAt(x, y) {
    return this.grid[y]?.[x];
  }

  tileDef(c) {
    return TILES[c] || TILES['.'] || { solid: false };
  }

  /** pixels de arte por pixel do jogo: 1 (tiles 16x16) ou 2 (32x32, ADR-0015) */
  artScale() {
    const f = this.textures.exists('tile_floor') ? this.textures.get('tile_floor').get() : null;
    return f && f.width > TILE ? Math.round(f.width / TILE) : 1;
  }

  tileTexture(c) {
    const def = this.tileDef(c);
    if (this.textures.exists(def.texture)) return def.texture;
    const name = `__tile_${c}`;
    if (!this.textures.exists(name)) {
      let hsh = 0;
      for (const ch of def.texture || c) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
      const col = Phaser.Display.Color.HSVToRGB((hsh % 360) / 360, 0.45, def.solid ? 0.55 : 0.8).color;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      const s = TILE * this.artScale();
      g.fillStyle(col).fillRect(0, 0, s, s);
      g.lineStyle(1, 0x000000, 0.25).strokeRect(0.5, 0.5, s - 1, s - 1);
      g.generateTexture(name, s, s);
      g.destroy();
    }
    return name;
  }

  /** luz conforme a hora (?hora=manha|tarde|entardecer|noite|dia força; ?teste = sempre dia) */
  applyDaylight() {
    if (!this.map || !this.tint) return;
    const q = new URLSearchParams(window.location?.search || '');
    const force = q.has('teste') ? 'dia' : q.get('hora');
    const l = daylight(this.map, { force });
    this.daylight = l;
    this.tint.setFillStyle(l.tint).setVisible(l.alpha > 0);
  }

  /** textura do CHÃO de um tile-objeto (árvore, casa, cerca...): "under" ou o chão do mapa com variação por posição */
  groundTexture(def, x, y) {
    if (def.under && this.textures.exists(def.under)) return def.under;
    const g = def.ground || '.';
    const tiles = { ...TILES, [this.grid[y][x]]: TILES[g] || TILES['.'] };
    const t = textureFor(this.grid, x, y, tiles, (k) => this.textures.exists(k));
    return t && this.textures.exists(t) ? t : this.tileTexture(g);
  }

  clearMap() {
    this.rt?.destroy();
    this.rt = null;
    this.objects?.forEach((o) => o.destroy());
    this.objects = [];
    this.npcs.forEach((n) => { n.sprite.destroy(); });
    this.npcs = [];
    this.animTiles = [];
    this.bubble?.destroy();
    this.bubble = null;
  }

  /**
   * Imagem apoiada na base do tile (origem embaixo/centro), profundidade = linha do tile.
   * bias -0.5: atrás de quem está na mesma linha; +0.5: na frente (sobreposição do capim alto).
   */
  addObject(tex, tx, ty, bias) {
    const A = this.artScale();
    const img = this.add.image(tx * TILE + TILE / 2, (ty + 1) * TILE, tex).setOrigin(0.5, 1).setScale(1 / A);
    img.setDepth(ty * TILE + TILE / 2 + bias);
    this.objects.push(img);
    return img;
  }

  loadMap(id, x, y, facing = 'down') {
    const map = resolveMap(id) || fallbackMap();
    this.clearMap();
    this.map = map;
    this.grid = map.rows.map((r) => r.split(''));
    this.mh = this.grid.length;
    this.mw = this.grid[0].length;

    // assa o mapa inteiro em uma RenderTexture na resolução da arte (A px por pixel do jogo) e mostra em escala 1/A
    const A = this.artScale();
    this.tileArt = TILE * A;
    const rt = this.add.renderTexture(0, 0, this.mw * this.tileArt, this.mh * this.tileArt).setOrigin(0, 0).setDepth(-100).setScale(1 / A);
    rt.beginDraw();
    for (let ty = 0; ty < this.mh; ty++) {
      for (let tx = 0; tx < this.mw; tx++) {
        const c = this.grid[ty][tx];
        // borda automática / variação por posição (autotile.js); sem a arte, cai na textura base ou placeholder
        const auto = TILES[c] ? textureFor(this.grid, tx, ty, TILES, (k) => this.textures.exists(k)) : null;
        const tex = auto && this.textures.exists(auto) ? auto : this.tileTexture(c);
        const def = this.tileDef(c);
        // objeto (árvore, casa, cerca, placa...): chão no RenderTexture + imagem ordenada por Y (Y-sorting)
        if (def.layer === 'object') {
          rt.batchDraw(this.groundTexture(def, tx, ty), tx * this.tileArt, ty * this.tileArt);
          this.addObject(tex, tx, ty, -0.5);
          continue;
        }
        rt.batchDraw(tex, tx * this.tileArt, ty * this.tileArt);
        if (this.textures.exists(`${tex}_1`)) this.animTiles.push({ x: tx, y: ty, tex });
        // "<textura>_over": parte que fica NA FRENTE de quem está no tile (ex.: capim alto cobrindo as pernas)
        if (def.over && this.textures.exists(def.over)) this.addObject(def.over, tx, ty, 0.5);
      }
    }
    rt.endDraw();
    this.rt = rt;
    this.objects.sort((a, b) => a.depth - b.depth);

    // NPCs (respeita hideIf/showIf opcionais)
    for (const n of map.npcs || []) {
      if (n.hideIf && state.flags[n.hideIf]) continue;
      if (n.showIf && !state.flags[n.showIf]) continue;
      const ch = this.makeChar(n.sprite || 'npc_boy', n.x, n.y, n.facing || 'down');
      ch.def = n;
      this.npcs.push(ch);
    }

    // jogador (save antigo num lugar que virou árvore/casa depois de uma mudança no mapa => chão livre mais perto)
    ({ x, y } = this.freeSpot(x, y));
    const pl = this.player;
    pl.gx = x; pl.gy = y;
    pl.sprite.anims.stop();
    pl.sprite.setPosition(x * TILE + 8, y * TILE + 8);
    this.setPose(pl, facing, 0);
    pl.sprite.setDepth(pl.sprite.y);
    this.moving = false;
    this.turnTimer = 0;
    this.inPlace = false;

    // câmera: segue o jogador; mapas menores que a tela ficam centralizados.
    // Unidades LÓGICAS: com resolução de render k, render-scale.js faz follow/limites com zoom no canto (ADR-0002).
    const cam = this.cameras.main;
    const mwpx = this.mw * TILE;
    const mhpx = this.mh * TILE;
    const bx = mwpx < SCREEN_W ? -Math.floor((SCREEN_W - mwpx) / 2) : 0;
    const by = mhpx < SCREEN_H ? -Math.floor((SCREEN_H - mhpx) / 2) : 0;
    cam.setBounds(bx, by, Math.max(mwpx, SCREEN_W), Math.max(mhpx, SCREEN_H));
    cam.startFollow(pl.sprite, true, 1, 1);
    cam.centerOn(pl.sprite.x, pl.sprite.y);

    state.player.map = map.id;
    state.player.x = x;
    state.player.y = y;
    state.player.facing = facing;

    audio.playMusic(map.music);
    this.applyDaylight();
    this.showMapName(map.name);
  }

  showMapName(name) {
    if (!name) return;
    if (this.banner) { this.tweens.killTweensOf(this.banner); this.banner.destroy(); }
    const txt = this.add.text(0, 0, name, {
      fontFamily: 'monospace', fontSize: '8px', color: '#303030',
    });
    const w = txt.width + 14;
    const g = this.add.graphics();
    g.fillStyle(0x384868).fillRect(0, 0, w, 17);
    g.fillStyle(0xf8f8f8).fillRect(2, 2, w - 4, 13);
    txt.setPosition(7, 4);
    const c = this.add.container(2, -20, [g, txt]).setScrollFactor(0).setDepth(9000);
    this.banner = c;
    this.tweens.add({
      targets: c, y: 2, duration: 220, hold: 1400, yoyo: true, onComplete: () => c.destroy(),
    });
  }

  animateTiles(delta) {
    if (!this.animTiles.length) return;
    this.tileClock += delta;
    if (this.tileClock < TILE_ANIM_MS) return;
    this.tileClock = 0;
    this.tileFrame ^= 1;
    this.rt.beginDraw();
    for (const t of this.animTiles) {
      this.rt.batchDraw(this.tileFrame ? `${t.tex}_1` : t.tex, t.x * this.tileArt, t.y * this.tileArt);
    }
    this.rt.endDraw();
  }

  // ------------------------------------------------------------------ loop
  update(time, delta) {
    this.animateTiles(delta);
    const wasActive = this.dlg.active;
    this.dlg.update();
    if (wasActive || this.dlg.active) return;
    if (this.frozen || this.transitioning) return;

    if (this.moving) {
      this.advanceStep(delta);
      return;
    }
    this.handleIdle(time, delta);
  }

  readDir() {
    for (const d of ['up', 'down', 'left', 'right']) {
      if (input.justPressed(d)) this.lastDir = d;
    }
    if (this.lastDir && input.isDown(this.lastDir)) return this.lastDir;
    for (const d of ['up', 'down', 'left', 'right']) {
      if (input.isDown(d)) { this.lastDir = d; return d; }
    }
    this.lastDir = null;
    return null;
  }

  handleIdle(time, delta) {
    const pl = this.player;
    if (input.justPressed('a')) return this.interact();
    if (input.justPressed('start') && time > this.ignoreStartUntil) {
      audio.sfx('select');
      this.scene.launch('Menu');
      this.scene.pause();
      return;
    }
    const dir = this.readDir();
    if (!dir) {
      this.turnTimer = 0;
      if (this.inPlace) { this.inPlace = false; this.stopWalk(pl); }
      return;
    }
    if (dir !== pl.facing) {
      this.setPose(pl, dir, 0);
      this.turnTimer = TURN_MS;
      this.inPlace = false;
      return;
    }
    if (this.turnTimer > 0) {
      this.turnTimer -= delta;
      return;
    }
    this.tryMove(dir, 0);
  }

  /** (x,y) se der para ficar ali; senão o tile livre mais próximo (busca em largura) */
  freeSpot(x, y) {
    const ok = (xx, yy) => xx >= 0 && yy >= 0 && xx < this.mw && yy < this.mh && !this.tileDef(this.tileAt(xx, yy)).solid && !this.npcAt(xx, yy);
    if (ok(x, y)) return { x, y };
    const seen = new Set([`${x},${y}`]);
    const q = [[Math.max(0, Math.min(this.mw - 1, x)), Math.max(0, Math.min(this.mh - 1, y))]];
    while (q.length) {
      const [cx, cy] = q.shift();
      if (ok(cx, cy)) return { x: cx, y: cy };
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const k = `${cx + dx},${cy + dy}`;
        if (!seen.has(k) && cx + dx >= 0 && cy + dy >= 0 && cx + dx < this.mw && cy + dy < this.mh) { seen.add(k); q.push([cx + dx, cy + dy]); }
      }
    }
    return { x, y };
  }

  blocked(x, y) {
    if (x < 0 || y < 0 || x >= this.mw || y >= this.mh) return true;
    if (this.tileDef(this.tileAt(x, y)).solid) return true;
    return !!this.npcAt(x, y);
  }

  npcAt(x, y) {
    return this.npcs.find((n) => n.gx === x && n.gy === y);
  }

  tryMove(dir, carry) {
    const pl = this.player;
    const [dx, dy] = DIRS[dir];
    const nx = pl.gx + dx;
    const ny = pl.gy + dy;
    if (this.blocked(nx, ny)) {
      // bate na parede: anda no lugar + sfx
      if (!this.inPlace) {
        this.inPlace = true;
        this.playWalk(pl);
      }
      if (this.time.now > this.bumpUntil) {
        audio.sfx('bump');
        this.bumpUntil = this.time.now + 380;
      }
      return false;
    }
    this.inPlace = false;
    this.moving = true;
    this.step = {
      dir, fx: pl.sprite.x, fy: pl.sprite.y, tx: nx * TILE + 8, ty: ny * TILE + 8,
      el: carry, dur: input.isDown('b') ? RUN_MS : WALK_MS,
    };
    pl.gx = nx; pl.gy = ny;
    this.playWalk(pl);
    return true;
  }

  advanceStep(delta) {
    const s = this.step;
    const pl = this.player;
    s.el += delta;
    const t = Math.min(1, s.el / s.dur);
    // pixel-perfect: a posição desenhada é sempre um pixel inteiro da arte
    pl.sprite.x = Math.round(s.fx + (s.tx - s.fx) * t);
    pl.sprite.y = Math.round(s.fy + (s.ty - s.fy) * t);
    pl.sprite.setDepth(pl.sprite.y);
    if (t < 1) return;
    const leftover = s.el - s.dur;
    this.moving = false;
    state.player.x = pl.gx;
    state.player.y = pl.gy;
    state.player.facing = pl.facing;
    if (this.onStepEnd()) { this.stopWalk(pl); return; }
    const dir = this.readDir();
    if (dir && !input.isDown('start')) {
      if (dir !== pl.facing) this.setPose(pl, dir, 0); // andando: vira sem pausa
      if (this.tryMove(dir, Math.min(leftover, 40))) return;
    }
    this.stopWalk(pl);
  }

  // retorna true se um evento assumiu o controle
  onStepEnd() {
    const pl = this.player;
    const warp = (this.map.warps || []).find((w) => w.x === pl.gx && w.y === pl.gy);
    if (warp) { this.doWarp(warp); return true; }
    if (this.checkTrainers()) return true;
    const def = this.tileDef(this.tileAt(pl.gx, pl.gy));
    if (def.encounter && this.rollEncounter()) return true;
    return false;
  }

  // ------------------------------------------------------------------ interação
  interact() {
    const pl = this.player;
    const [dx, dy] = DIRS[pl.facing];
    const fx = pl.gx + dx;
    const fy = pl.gy + dy;
    let npc = this.npcAt(fx, fy);
    if (!npc && this.tileAt(fx, fy) === 'c') npc = this.npcAt(fx + dx, fy + dy); // fala por cima do balcão
    if (npc) return this.talkTo(npc);
    const sign = (this.map.signs || []).find((s) => s.x === fx && s.y === fy);
    if (sign) {
      audio.sfx('select');
      this.dlg.say(sign.text || say('mundo.sem_fala'));
    }
    return undefined;
  }

  talkTo(npc) {
    const d = npc.def;
    const pl = this.player;
    this.setPose(npc, OPPOSITE[pl.facing], 0);
    const flagged = d.flagDialog && state.flags[d.flagDialog.flag];
    const lines = (flagged ? d.flagDialog.dialog : d.dialog) || say('mundo.sem_fala'); // fala faltando no dialogs.json: não trava

    if (d.trainer) {
      if (state.flags[d.trainer.flag]) {
        this.dlg.say(d.flagDialog?.dialog || say('mundo.treinador_depois'));
      } else {
        this.dlg.say(d.dialog || say('mundo.sem_fala'), () => this.startTrainerBattle(npc));
      }
      return;
    }
    if (d.role === 'healer') {
      this.dlg.say(lines, () => this.doHeal());
      return;
    }
    if (d.role === 'item' && !state.flags[d.id] && !flagged) {
      this.dlg.say(lines, () => this.giveItem(d));
      return;
    }
    if (d.role === 'item' && state.flags[d.id] && !flagged) {
      this.dlg.say(say('mundo.item_ja_dado'));
      return;
    }
    this.dlg.say(lines);
  }

  giveItem(d) {
    state.flags[d.id] = true;
    state.addItem(d.item, 1);
    audio.sfx('item');
    const name = ITEMS[d.item]?.name || d.item;
    this.dlg.say(say('mundo.item_recebido', { item: name }), () => state.save());
  }

  doHeal() {
    state.healParty();
    state.lastHeal = { map: this.map.id, x: this.player.gx, y: this.player.gy };
    audio.sfx('heal');
    this.cameras.main.flash(500, 255, 255, 255);
    this.frozen = true;
    this.time.delayedCall(700, () => {
      this.frozen = false;
      this.dlg.say(say('mundo.cura_pronto'), () => state.save());
    });
  }

  // ------------------------------------------------------------------ warps
  doWarp(w) {
    this.transitioning = true;
    const c = this.tileAt(w.x, w.y);
    if (c === 'D' || c === 'm') audio.sfx('door');
    const cam = this.cameras.main;
    cam.fadeOut(FADE_MS, 0, 0, 0);
    this.time.delayedCall(FADE_MS + 40, () => {
      this.loadMap(w.to, w.tx, w.ty, w.facing || 'down');
      state.save();
      cam.fadeIn(FADE_MS, 0, 0, 0);
      this.time.delayedCall(FADE_MS, () => {
        this.transitioning = false;
        this.checkTrainers();
      });
    });
  }

  // ------------------------------------------------------------------ encontros
  hasHealthyMon() {
    return state.party.some((m) => m.hp == null || m.hp > 0);
  }

  /** Sorteia um selvagem da tabela JÁ filtrada pelo formato do save, usando o RNG de MUNDO. */
  pickWild(enc) {
    const { entries } = policy.filterSpawns(state.format, enc.entries);
    return rollFromEntries(entries, state.rng.world.fn);
  }

  rollEncounter() {
    const enc = this.map.encounters && ENCOUNTERS[this.map.encounters];
    if (!enc || !this.hasHealthyMon()) return false;
    if (state.rng.world.next() >= enc.rate) return false;
    this.startWild(this.pickWild(enc));
    return true;
  }

  debugEncounter() {
    const enc = this.map.encounters && ENCOUNTERS[this.map.encounters];
    this.startWild(enc ? this.pickWild(enc) : { species: 'Zigzagoon', level: 3 });
  }

  startWild(wild) {
    this.frozen = true;
    this.stopWalk(this.player);
    audio.sfx('encounter');
    const cam = this.cameras.main;
    cam.flash(120, 255, 255, 255);
    this.time.delayedCall(200, () => cam.flash(120, 255, 255, 255));
    this.time.delayedCall(440, () => this.launchBattle({ wild }));
  }

  /** Abre a batalha. A trava de transição impede batalha dupla (encontro + treinador no mesmo passo). */
  launchBattle(data) {
    if (!transitionLock.acquire('overworld->battle')) {
      console.warn('[Overworld] transição já em andamento; batalha ignorada', data);
      this.frozen = false;
      return false;
    }
    this.scene.launch('Battle', data);
    this.scene.pause();
    return true;
  }

  // ------------------------------------------------------------------ treinadores
  sightHit(npc) {
    const pl = this.player;
    const [dx, dy] = DIRS[npc.facing];
    const sight = npc.def.trainer.sight ?? 3;
    for (let i = 1; i <= sight; i++) {
      const x = npc.gx + dx * i;
      const y = npc.gy + dy * i;
      if (x < 0 || y < 0 || x >= this.mw || y >= this.mh) return 0;
      if (x === pl.gx && y === pl.gy) return i;
      if (this.tileDef(this.tileAt(x, y)).solid || this.npcAt(x, y)) return 0;
    }
    return 0;
  }

  checkTrainers() {
    if (this.frozen || this.dlg.active) return false;
    for (const npc of this.npcs) {
      const t = npc.def.trainer;
      if (!t || state.flags[t.flag]) continue;
      const dist = this.sightHit(npc);
      if (dist) {
        this.spotted(npc, dist);
        return true;
      }
    }
    return false;
  }

  spotted(npc, dist) {
    this.frozen = true;
    this.stopWalk(this.player);
    audio.sfx('select');
    this.bubble?.destroy();
    const top = npc.sprite.y - npc.sprite.displayHeight * npc.sprite.originY;
    this.bubble = this.add.text(npc.sprite.x, top - 1, '!', {
      fontFamily: 'monospace', fontSize: '10px', fontStyle: 'bold', color: '#d02020', backgroundColor: '#ffffff', padding: { x: 2, y: 0 },
    }).setOrigin(0.5, 1).setDepth(950);
    this.time.delayedCall(650, () => {
      this.bubble?.destroy();
      this.bubble = null;
      this.approach(npc, dist - 1, () => {
        this.setPose(this.player, OPPOSITE[npc.facing], 0);
        this.frozen = false;
        this.dlg.say(npc.def.dialog || say('mundo.sem_fala'), () => this.startTrainerBattle(npc));
      });
    });
  }

  approach(npc, steps, done) {
    if (steps <= 0) { done(); return; }
    const [dx, dy] = DIRS[npc.facing];
    npc.gx += dx; npc.gy += dy;
    this.playWalk(npc);
    this.tweens.add({
      targets: npc.sprite,
      x: npc.gx * TILE + 8,
      y: npc.gy * TILE + 8,
      duration: NPC_WALK_MS,
      onUpdate: () => { npc.sprite.setPosition(Math.round(npc.sprite.x), Math.round(npc.sprite.y)); npc.sprite.setDepth(npc.sprite.y); },
      onComplete: () => {
        if (steps - 1 <= 0) this.stopWalk(npc);
        this.approach(npc, steps - 1, done);
      },
    });
  }

  startTrainerBattle(npc) {
    this.pendingTrainer = npc;
    this.frozen = true;
    audio.sfx('encounter');
    const cam = this.cameras.main;
    cam.flash(120, 255, 255, 255);
    // time do NPC respeita o formato do save (espécies proibidas saem; sempre sobra pelo menos 1)
    const t = npc.def.trainer;
    const { party } = policy.adjustTrainerParty(state.format, t.party);
    this.time.delayedCall(260, () => this.launchBattle({ trainer: { ...t, party } }));
  }

  // ------------------------------------------------------------------ retorno de batalha/menu
  handleResume(data) {
    this.ignoreStartUntil = this.time.now + 250;
    if (data?.result) transitionLock.release(); // a batalha terminou: libera a trava 2D<->batalha
    const result = data?.result;
    if (!result) return; // voltou do Menu
    this.frozen = false;
    this.pendingTrainer = null;
    audio.playMusic(this.map.music);
    if (result === 'lose') {
      this.whiteOut();
      return;
    }
    state.save();
  }

  whiteOut() {
    state.healParty();
    this.transitioning = true;
    const cam = this.cameras.main;
    this.dlg.say(say('mundo.derrota'), () => {
      cam.fadeOut(FADE_MS, 0, 0, 0);
      this.time.delayedCall(FADE_MS + 40, () => {
        let h = state.lastHeal;
        let dest = h && resolveMap(h.map);
        if (!dest) { dest = fallbackMap(); h = { x: dest.start?.x ?? 1, y: dest.start?.y ?? 1 }; }
        this.loadMap(dest.id, h.x, h.y, 'up');
        state.save();
        cam.fadeIn(FADE_MS, 0, 0, 0);
        this.time.delayedCall(FADE_MS, () => {
          this.transitioning = false;
          this.dlg.say(say('mundo.derrota_curado'));
        });
      });
    });
  }
}
