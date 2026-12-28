import Phaser from 'phaser';
import { TILE, GBA_W, GBA_H } from '@aventura/core/constants.js';
import { TILES } from '@aventura/core/data/registry.js';
import { SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { SPRITE_MANIFEST_KEY } from '@aventura/battle-3d/2d/sprites.js';
import { MODEL_MANIFEST_KEY } from '@aventura/battle-3d/2d/BattleScene.js';
import { isTestRoute, startTestRoute } from '../testroute/index.js';
import { previewParams, startPreview } from '../editor/preview.js';
import { parseCustomArt, staleGenerated } from '@aventura/overworld-2d/custom-art.js';

// Carrega a arte (public/assets/manifest.json): a gerada por código (`npm run art`, placeholders) e, POR CIMA,
// a arte externa de assets/custom/custom.json (PNG do Aseprite/itch.io em grade 16x16 / 16x32, ADR-0016).
// Registra texturas `tile_*` / `ui_*`, anims de personagens e texturas legadas player_*.
// O que faltar em tudo vira placeholder colorido em tempo de execução (fillMissingTiles / charFrame do Overworld).
const DIRS = ['down', 'up', 'left', 'right'];

export default class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    this.makeLoadingBar();
    this.load.setPath('assets/');
    this.load.json('art_manifest', 'manifest.json');
    this.load.json(SPRITE_MANIFEST_KEY, 'sprites/manifest.json'); // sprites 2D locais (offline-first)
    this.load.json(MODEL_MANIFEST_KEY, 'models/manifest.json');   // modelos .glb da batalha 3D
    this.load.once('filecomplete-json-art_manifest', () => {
      const m = this.cache.json.get('art_manifest');
      for (const a of m.atlases) this.load.atlas(a.key, a.png, a.json);
      for (const i of m.images) this.load.image(i.key, i.png);
    });
    this.load.json('custom_art', 'custom/custom.json');
    this.load.once('filecomplete-json-custom_art', () => {
      const { cuts, characters, warnings } = parseCustomArt(this.cache.json.get('custom_art'));
      for (const w of warnings) console.warn('[arte externa]', w);
      for (const png of new Set([...cuts, ...characters].map((c) => c.png))) this.load.image(`custom:${png}`, `custom/${png}`);
      this.customArt = { cuts, characters };
    });
    this.load.on('loaderror', (f) => console.warn('[Boot] falha ao carregar', f.key, f.url));
  }

  makeLoadingBar() {
    const w = 120, h = 8, x = (GBA_W - w) / 2, y = GBA_H / 2;
    this.add.rectangle(GBA_W / 2, GBA_H / 2, GBA_W, GBA_H, 0x101828);
    this.add.text(GBA_W / 2, y - 14, 'CARREGANDO', { fontFamily: 'monospace', fontSize: '8px', color: '#f8f8f8' }).setOrigin(0.5);
    const g = this.add.graphics();
    g.lineStyle(1, 0xf8f8f8).strokeRect(x - 2, y - 2, w + 4, h + 4);
    this.load.on('progress', (p) => {
      g.fillStyle(0xf0c040).fillRect(x, y, Math.floor(w * p), h);
      g.fillStyle(0xfff4a0).fillRect(x, y, Math.floor(w * p), 2);
    });
  }

  create() {
    const m = this.cache.json.get('art_manifest');
    if (m) {
      for (const a of m.atlases) if (a.explode) this.explodeAtlas(a.key);
      this.applyCustomArt();
      for (const a of m.atlases) if (a.character) this.makeAnims(a.key);
      for (const c of this.customArt?.characters || []) this.makeAnims(c.character);
      this.makeLegacyPlayer();
    }
    this.fillMissingTiles();
    // validação no boot: manifesto 3D inválido => ignora (tudo cai no sprite 2D), nunca trava
    const mm = this.cache.json.get(MODEL_MANIFEST_KEY);
    const errs = mm ? validate(mm, SCHEMAS.modelManifest) : [];
    if (errs.length) { console.warn('[Boot] models/manifest.json inválido; usando sprites 2D\n' + formatErrors(errs)); this.cache.json.remove(MODEL_MANIFEST_KEY); }
    // ?teste => rota de teste determinística (ADR-0010); senão, título
    if (isTestRoute()) startTestRoute(this);
    else if (previewParams()) startPreview(this);
    else this.scene.start('Title');
  }

  /** arte externa por cima da gerada: cada recorte vira a textura com aquele nome; personagem vira a folha inteira */
  applyCustomArt() {
    const art = this.customArt;
    if (!art) return;
    const src = (png) => (this.textures.exists(`custom:${png}`) ? this.textures.get(`custom:${png}`).getSourceImage() : null);
    // bordas/variações/animação GERADAS de uma família que você redesenhou saem: o jogo cai no seu quadro base
    for (const k of staleGenerated(art.cuts.map((c) => c.name), this.textures.getTextureKeys())) this.textures.remove(k);
    for (const c of art.cuts) {
      const img = src(c.png);
      if (!img || c.x + c.w > img.width || c.y + c.h > img.height) { console.warn('[arte externa] fora da imagem:', c.name, c.png); continue; }
      const cv = document.createElement('canvas'); cv.width = c.w; cv.height = c.h;
      cv.getContext('2d').drawImage(img, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
      if (this.textures.exists(c.name)) this.textures.remove(c.name);
      this.textures.addCanvas(c.name, cv);
    }
    for (const ch of art.characters) {
      const img = src(ch.png);
      if (!img || img.width < ch.frames.down_2.x + ch.frames.down_2.w || img.height < ch.frames.right_0.y + ch.frames.right_0.h) { console.warn('[arte externa] folha pequena demais:', ch.png); continue; }
      if (this.textures.exists(ch.character)) this.textures.remove(ch.character);
      const t = this.textures.addImage(ch.character, img);
      for (const [name, f] of Object.entries(ch.frames)) t.add(name, 0, f.x, f.y, f.w, f.h);
      for (const d of DIRS) for (const k of ['walk', 'idle']) if (this.anims.exists(`${ch.character}-${k}-${d}`)) this.anims.remove(`${ch.character}-${k}-${d}`);
    }
    if (art.cuts.length || art.characters.length) console.info(`[arte externa] ${art.cuts.length} recorte(s), ${art.characters.length} personagem(ns)`);
  }

  // copia cada frame do atlas para uma textura própria (nome do frame = chave da textura)
  explodeAtlas(atlasKey) {
    if (!this.textures.exists(atlasKey)) return;
    const tex = this.textures.get(atlasKey);
    const src = tex.getSourceImage();
    for (const name of tex.getFrameNames()) {
      if (this.textures.exists(name)) continue;
      const f = tex.get(name);
      const c = document.createElement('canvas');
      c.width = f.cutWidth; c.height = f.cutHeight;
      c.getContext('2d').drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      this.textures.addCanvas(name, c);
    }
  }

  makeAnims(key) {
    if (!this.textures.exists(key)) return;
    for (const d of DIRS) {
      const walk = `${key}-walk-${d}`;
      if (!this.anims.exists(walk)) {
        this.anims.create({
          key: walk,
          frames: [1, 0, 2, 0].map((n) => ({ key, frame: `${d}_${n}` })),
          frameRate: 8, repeat: -1,
        });
      }
      const idle = `${key}-idle-${d}`;
      if (!this.anims.exists(idle)) {
        this.anims.create({ key: idle, frames: [{ key, frame: `${d}_0` }], frameRate: 1 });
      }
    }
  }

  // Overworld antigo ainda usa player_up/down/left/right
  makeLegacyPlayer() {
    if (!this.textures.exists('player')) return;
    const tex = this.textures.get('player');
    const src = tex.getSourceImage();
    for (const d of DIRS) {
      const name = `player_${d}`;
      if (this.textures.exists(name)) continue;
      const f = tex.get(`${d}_0`);
      const c = document.createElement('canvas');
      c.width = f.cutWidth; c.height = f.cutHeight; // 16x16 antigo ou 16x32
      c.getContext('2d').drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      this.textures.addCanvas(name, c);
    }
  }

  // tile novo em tiles.js sem arte regenerada: placeholder em runtime
  fillMissingTiles() {
    for (const def of Object.values(TILES)) {
      const name = def.texture;
      if (!name || this.textures.exists(name)) continue;
      let h = 0;
      for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const c = document.createElement('canvas');
      const s = this.textures.exists('tile_floor') ? this.textures.get('tile_floor').get().width : TILE; // 16 ou 32 (ADR-0015)
      c.width = c.height = s;
      const x = c.getContext('2d');
      x.fillStyle = `hsl(${h % 360},50%,55%)`; x.fillRect(0, 0, s, s);
      x.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < s; i += 4) x.fillRect(i, i, 2, 2);
      x.strokeStyle = '#1f2a2e'; x.strokeRect(0.5, 0.5, s - 1, s - 1);
      this.textures.addCanvas(name, c);
      console.warn('[Boot] placeholder em runtime para', name);
    }
  }
}
