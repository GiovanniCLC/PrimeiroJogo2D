// Liga o palco WebGL (webgl/stage3d.js) a uma cena Phaser de batalha (ADR-0009).
//   - o canvas 3D vira uma textura Phaser desenhada entre o fundo 2D (céu/colinas) e a UI;
//   - os sprites 2D dos Pokémon viram "proxies" que não desenham (willRender=false), mas continuam
//     recebendo todos os tweens antigos: o palco copia x/y/escala/alfa/flash deles a cada quadro;
//   - qualquer falha (sem WebGL, contexto perdido, GIF quebrado) devolve os sprites 2D: nunca trava.
import Phaser from 'phaser';
import { Stage3D } from '../webgl/stage3d.js';
import { decodeGif } from '../webgl/gif.js';
import { parseGlb } from '../webgl/glb.js';

const TEX_KEY = 'battle3d_canvas';
const gifCache = new Map(); // url -> Promise<gif decodificado|null> (vale entre batalhas)
const glbCache = new Map();

const hide = () => false;

export class Battle3DView {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ pos: Record<'p1'|'p2',{x:number,y:number}>, depth?: number, quality?: number, onFallback?: (on:boolean)=>void }} opts
   */
  constructor(scene, { pos, depth = 3, quality = 2, onFallback = null }) {
    this.scene = scene;
    this.onFallback = onFallback;
    this.pos = pos;
    this.stage = new Stage3D({ quality });
    this.canvas = this.stage.canvas;
    if (scene.textures.exists(TEX_KEY)) scene.textures.remove(TEX_KEY);
    this.texture = scene.textures.addImage(TEX_KEY, this.canvas);
    this.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.image = scene.add.image(0, 0, TEX_KEY).setOrigin(0).setDisplaySize(240, 160).setDepth(depth);
    this.proxies = { p1: null, p2: null };
    this.failed = false;
    this.token = { p1: 0, p2: 0 };
    this._lost = (e) => { e.preventDefault(); this.stage.markLost(); this.setFallback(true); };
    this._restored = () => { this.stage.restore(); this.setFallback(false); };
    this.canvas.addEventListener('webglcontextlost', this._lost, false);
    this.canvas.addEventListener('webglcontextrestored', this._restored, false);
  }

  get active() { return !this.failed && this.stage.active; }

  /** sprite 2D vira proxy do lado; carrega o visual 3D (GIF animado/.glb) se houver */
  async attach(side, sprite, visual) {
    const tok = ++this.token[side];
    this.proxies[side] = sprite;
    if (this.active) sprite.willRender = hide;
    const src = sprite.texture;
    this.stage.setStatic(side, src.key, src.getSourceImage()); // já aparece algo enquanto carrega
    try {
      if (visual?.kind === 'animated') {
        const gif = await load(gifCache, visual.url, (b) => decodeGif(b));
        if (gif && tok === this.token[side] && !this.stage.disposed) this.stage.setAnimated(side, visual.url, gif, visual.scale ? { scale: visual.scale } : undefined);
      } else if (visual?.kind === 'glb') {
        const model = await load(glbCache, visual.url, async (b) => withImages(parseGlb(b)));
        if (model && tok === this.token[side] && !this.stage.disposed) this.stage.setMesh(side, visual.url, model, { height: 56 * (visual.scale ?? 1) });
      }
    } catch (e) {
      console.warn('[3D] visual indisponível, usando sprite', e);
    }
  }

  detach(side, sprite) {
    if (sprite && this.proxies[side] !== sprite) return;
    this.token[side]++;
    this.proxies[side] = null;
    this.stage.clearMon(side);
  }

  setFallback(on) {
    for (const s of Object.values(this.proxies)) if (s) s.willRender = on ? Phaser.GameObjects.GameObject.prototype.willRender : hide;
    this.image?.setVisible(!on);
    try { this.onFallback?.(on); } catch (e) { console.error(e); }
  }

  /** resolução de render mudou no meio da batalha: redimensiona o palco e a textura */
  setQuality(q) {
    if (this.stage.disposed || !this.stage.setQuality(q)) return;
    if (this.scene.textures.exists(TEX_KEY)) this.scene.textures.remove(TEX_KEY);
    this.texture = this.scene.textures.addImage(TEX_KEY, this.canvas);
    this.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.image?.setTexture(TEX_KEY).setDisplaySize(240, 160);
  }

  intro() { this.stage.intro(); }
  shake() { this.stage.shake(); }
  focus(side) { this.stage.focus(side); }

  update(time) {
    if (!this.active) return;
    for (const side of ['p1', 'p2']) {
      const s = this.proxies[side];
      if (s && !s.scene) { this.detach(side); continue; }
      this.stage.syncProxy(side, s, this.pos[side]);
    }
    try {
      if (this.stage.render(time)) this.texture.source[0].update();
    } catch (e) {
      console.error('[3D] erro no render, voltando ao 2D', e);
      this.failed = true;
      this.setFallback(true);
    }
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this._lost, false);
    this.canvas.removeEventListener('webglcontextrestored', this._restored, false);
    this.onFallback = null; // a cena já está saindo
    this.setFallback(true);
    this.image?.destroy();
    this.stage.dispose();
    if (this.scene.textures.exists(TEX_KEY)) this.scene.textures.remove(TEX_KEY);
  }
}

function load(cache, url, parse) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => (b ? parse(b) : null)).catch((e) => { console.warn('[3D]', url, e); return null; }));
  }
  return cache.get(url);
}

async function withImages(model) {
  for (const p of model.primitives) {
    if (p.texture && typeof createImageBitmap === 'function') {
      p.image = await createImageBitmap(new Blob([p.texture.bytes], { type: p.texture.mime }));
    }
  }
  return model;
}

/** O navegador consegue o palco 3D? (usado para decidir antes de criar a cena) */
export function can3D() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    const ok = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch { return false; }
}
