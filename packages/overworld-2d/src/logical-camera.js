// Parte PURA da resolução de render (sem Phaser): cálculo do fator k e câmera lógica.
// Testada em tests/unit/render-scale.test.js. Explicação completa: render-scale.js e ADR-0002.
import { SCREEN_W, SCREEN_H } from '@aventura/core/constants.js';

export const MIN_SCALE = 1;
export const MAX_SCALE = 4; // 4x = 1920x1080

export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

/**
 * Converte a configuração ('auto' | 1..8) no fator k.
 * Auto = pixels físicos disponíveis para a tela do jogo (tamanho CSS x devicePixelRatio) / 480x270,
 * arredondado para baixo (o layout de desktop já usa escala inteira em pixels físicos => 1:1).
 */
export function resolveScale(setting, { width = SCREEN_W, height = SCREEN_H, dpr = 1 } = {}) {
  if (setting !== 'auto' && Number.isFinite(Number(setting))) return clamp(Math.round(Number(setting)), MIN_SCALE, MAX_SCALE);
  const fit = Math.min(width / SCREEN_W, height / SCREEN_H) * (dpr || 1);
  return clamp(Math.floor(fit + 0.01), MIN_SCALE, MAX_SCALE);
}

/** Câmera "lógica": zoom k ancorado no canto, follow/limites em unidades lógicas. */
export function setupCamera(cam, k) {
  cam.setOrigin(0, 0);
  cam.setZoom(k);
  if (cam.__logicalCamera) return cam;
  cam.__logicalCamera = true;
  const basePreRender = cam.preRender;
  cam.preRender = function preRenderLogical() {
    const zx = this.zoomX || 1;
    const zy = this.zoomY || 1;
    const vw = this.width / zx; // largura visível em unidades lógicas (480 na tela cheia, 240 na janela das cenas antigas)
    const vh = this.height / zy;
    let sx = this.scrollX;
    let sy = this.scrollY;
    const follow = this._follow;
    if (follow && !this.panEffect.isRunning) {
      const fx = follow.x - this.followOffset.x;
      const fy = follow.y - this.followOffset.y;
      sx += (fx - vw / 2 - sx) * this.lerp.x;
      sy += (fy - vh / 2 - sy) * this.lerp.y;
    }
    if (this.useBounds) {
      const b = this._bounds;
      sx = clamp(sx, b.x, Math.max(b.x, b.x + b.width - vw));
      sy = clamp(sy, b.y, Math.max(b.y, b.y + b.height - vh));
    }
    if (this.roundPixels) { // pixel-perfect: a câmera só para em pixel LÓGICO inteiro (o grid da arte), nunca no meio
      sx = Math.round(sx);
      sy = Math.round(sy);
    }
    this.scrollX = sx;
    this.scrollY = sy;
    // o preRender original não deve refazer follow/limites (ele supõe origem central)
    const savedFollow = this._follow;
    const savedBounds = this.useBounds;
    const savedRound = this.roundPixels;
    this._follow = null;
    this.useBounds = false;
    this.roundPixels = false;
    try {
      basePreRender.call(this);
    } finally {
      this._follow = savedFollow;
      this.useBounds = savedBounds;
      this.roundPixels = savedRound;
    }
    this.renderRoundPixels = savedRound && Number.isInteger(zx) && Number.isInteger(zy);
    // worldView/midPoint corretos para culling e getWorldPoint (o original desloca por width*0.5)
    this.worldView.setTo(sx, sy, vw, vh);
    this.midPoint.set(sx + vw / 2, sy + vh / 2);
  };
  return cam;
}

