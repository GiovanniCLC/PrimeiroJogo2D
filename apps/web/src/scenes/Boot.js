import Phaser from 'phaser';
import { TILE, GBA_W, GBA_H } from '@aventura/core/constants.js';
import { TILES } from '@aventura/core/data/registry.js';
import { SCHEMAS, validate, formatErrors } from '@aventura/data-json';
import { SPRITE_MANIFEST_KEY } from '@aventura/battle-3d/2d/sprites.js';
import { MODEL_MANIFEST_KEY } from '@aventura/battle-3d/2d/BattleScene.js';
import { isTestRoute, startTestRoute } from '../testroute/index.js';
import { previewParams, startPreview } from '../editor/preview.js';

// Carrega a arte gerada por `python3 tools/art/generate.py` (public/assets/manifest.json),
// registra texturas `tile_*` / `ui_*`, anims de personagens e texturas legadas player_*.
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
      for (const a of m.atlases) if (a.character) this.makeAnims(a.key);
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
