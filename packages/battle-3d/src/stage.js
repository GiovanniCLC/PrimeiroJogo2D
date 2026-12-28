// BattleStage: decide COMO cada Pokémon aparece na batalha e cuida do ciclo de vida do palco 3D.
//   - modelo .glb listado no manifesto (assets/models/manifest.json) + arquivo presente + WebGL + renderer 3D
//       => { kind: 'glb' }
//   - senão, GIF animado listado em manifest.animated (front/back) + WebGL + renderer 3D
//       => { kind: 'animated', url }   (Sprint 3, ADR-0009)
//   - qualquer coisa faltando => { kind: 'sprite2d', reason } (fallback AUTOMÁTICO, nunca erro)
//   - dispose(): solta listeners/recursos (chamado no shutdown da cena)
//   - perda de contexto WebGL: marca `contextLost`, impede o 3D até o 'webglcontextrestored'
//     e avisa quem estiver ouvindo (a cena recarrega os sprites).
//   - estilo visual (Opções > POKÉMON, core/sprite-styles.js): '3d' usa .glb/modelos do 3DS como acima;
//     'gen5' usa o GIF animado de assets/sprites/gen5[-back]/; gen1..gen4 ficam no sprite parado.
// Sprint 3: o renderer 3D é WebGL próprio (webgl/stage3d.js), ligado pela cena quando "BATALHA 3D" está ativa.
// Headless o suficiente para testes Node: canvas/fetch são injetados.

export const FALLBACK_REASONS = Object.freeze({
  NOT_IN_MANIFEST: 'not-in-manifest',
  FILE_MISSING: 'file-missing',
  NO_WEBGL: 'no-webgl',
  CONTEXT_LOST: 'context-lost',
  NO_RENDERER: 'renderer-unavailable',
  DISPOSED: 'disposed',
});

import { styleOf } from '@aventura/core/sprite-styles.js';

const toId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export class BattleStage {
  /**
   * @param {object} opts
   * @param {{models: Record<string,{glb:string}>}|null} [opts.manifest]
   * @param {(url:string)=>Promise<boolean>} [opts.exists]  checa se o .glb existe (padrão: fetch HEAD)
   * @param {boolean} [opts.webgl]                         há WebGL disponível?
   * @param {object|null} [opts.renderer3d]                renderer 3D (Sprint 2); null = só 2D
   * @param {string} [opts.basePath]                       prefixo dos arquivos (padrão 'assets/models/')
   * @param {string} [opts.style]                          estilo visual (padrão '3d')
   * @param {{sets: Record<string,string[]>}|null} [opts.spriteManifest] manifesto dos sprites 2D (estilo gen5 animado)
   */
  constructor({ manifest = null, exists = defaultExists, webgl = false, renderer3d = null, basePath = 'assets/models/', style = '3d', spriteManifest = null } = {}) {
    this.style = styleOf(style);
    this.spriteManifest = spriteManifest;
    this.manifest = manifest && typeof manifest === 'object' ? manifest : { models: {} };
    this.exists = exists;
    this.webgl = webgl;
    this.renderer3d = renderer3d;
    this.basePath = basePath;
    this.contextLost = false;
    this.disposed = false;
    this.canvas = null;
    this.listeners = new Set();
    this.existsCache = new Map();
    this.stats = { glb: 0, animated: 0, sprite2d: 0, contextLost: 0, contextRestored: 0 };
    this._onLost = (e) => { e?.preventDefault?.(); this.contextLost = true; this.stats.contextLost++; this.emit('contextlost'); };
    this._onRestored = () => { this.contextLost = false; this.stats.contextRestored++; this.renderer3d?.restore?.(); this.emit('contextrestored'); };
  }

  /** Liga a recuperação de contexto ao canvas WebGL (o do Phaser, ou o do renderer 3D). */
  attachCanvas(canvas) {
    if (!canvas?.addEventListener || this.disposed) return this;
    this.detachCanvas();
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', this._onLost, false);
    canvas.addEventListener('webglcontextrestored', this._onRestored, false);
    return this;
  }

  detachCanvas() {
    if (!this.canvas) return;
    this.canvas.removeEventListener('webglcontextlost', this._onLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored, false);
    this.canvas = null;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type) { this.listeners.forEach((fn) => { try { fn(type, this); } catch (e) { console.error(e); } }); }

  /** Decide a representação de um Pokémon. Sempre resolve (nunca rejeita). */
  async resolveVisual(species, side = 'p2') {
    const id = toId(species);
    const fallback = (reason) => { this.stats.sprite2d++; return { kind: 'sprite2d', species, side, reason }; };
    if (this.disposed) return fallback(FALLBACK_REASONS.DISPOSED);
    if (!this.style.models) {
      // estilos 2D: só o gen5 tem animação (GIF de assets/sprites/gen5[-back]/)
      const set = side === 'p1' ? `${this.style.set}-back` : this.style.set;
      if (!this.style.animated || !this.spriteManifest?.sets?.[set]?.includes(id)) return fallback(FALLBACK_REASONS.NOT_IN_MANIFEST);
      if (!this.webgl) return fallback(FALLBACK_REASONS.NO_WEBGL);
      if (this.contextLost) return fallback(FALLBACK_REASONS.CONTEXT_LOST);
      if (!this.renderer3d) return fallback(FALLBACK_REASONS.NO_RENDERER);
      this.stats.animated = (this.stats.animated || 0) + 1;
      return { kind: 'animated', species, side, url: `assets/sprites/${set}/${id}.${this.style.ext}`, scale: this.style.animatedScale };
    }
    const entry = this.manifest.models?.[id];
    if (!entry?.glb) {
      const dir = side === 'p1' ? 'back' : 'front';
      if (!this.manifest.animated?.[dir]?.includes(id)) return fallback(FALLBACK_REASONS.NOT_IN_MANIFEST);
      if (!this.webgl) return fallback(FALLBACK_REASONS.NO_WEBGL);
      if (this.contextLost) return fallback(FALLBACK_REASONS.CONTEXT_LOST);
      if (!this.renderer3d) return fallback(FALLBACK_REASONS.NO_RENDERER);
      this.stats.animated = (this.stats.animated || 0) + 1;
      return { kind: 'animated', species, side, url: `${this.basePath}ani/${dir}/${id}.gif` };
    }
    const url = this.basePath + entry.glb;
    let ok = this.existsCache.get(url);
    if (ok === undefined) {
      try { ok = !!(await this.exists(url)); } catch { ok = false; }
      this.existsCache.set(url, ok);
    }
    if (!ok) return fallback(FALLBACK_REASONS.FILE_MISSING);
    if (!this.webgl) return fallback(FALLBACK_REASONS.NO_WEBGL);
    if (this.contextLost) return fallback(FALLBACK_REASONS.CONTEXT_LOST);
    if (!this.renderer3d) return fallback(FALLBACK_REASONS.NO_RENDERER);
    this.stats.glb++;
    return { kind: 'glb', species, side, url, scale: entry.scale ?? 1, yOffset: entry.yOffset ?? 0 };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.detachCanvas();
    try { this.renderer3d?.dispose?.(); } catch (e) { console.error(e); }
    this.renderer3d = null;
    this.listeners.clear();
    this.existsCache.clear();
  }
}

async function defaultExists(url) {
  if (typeof fetch !== 'function') return false;
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    return r.ok;
  } catch { return false; }
}

/** true se o navegador consegue criar um contexto WebGL (sem manter o contexto). */
export function detectWebGL(doc = globalThis.document) {
  try {
    const c = doc?.createElement?.('canvas');
    return !!(c && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

/**
 * Pixels físicos por pixel lógico do palco 3D = escala atual do canvas do jogo (240k x 160k), 1..8.
 * Lê o tamanho do canvas, não o zoom da câmera: no create() da cena a câmera ainda tem zoom 1
 * (vira lógica só no primeiro PRE_RENDER) e o palco nascia com 240x160 pixels.
 */
export function render3DQuality(game, logicalWidth = 240) {
  return Math.max(1, Math.min(8, Math.round((game?.scale?.width || logicalWidth) / logicalWidth) || 1));
}
