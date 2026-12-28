// Resolução de RENDER independente da resolução LÓGICA (240x160). ADR-0002.
//
// Como funciona:
//   - o canvas do Phaser passa a ter 240k x 160k pixels (k = 1..8, ou "auto");
//   - toda câmera recebe zoom k com ORIGEM (0,0). Com a origem no canto, a matriz da câmera vira
//     uma escala pura S(k): um objeto em (x,y) lógico cai em (k*x, k*y) no canvas. Por isso objetos
//     com setScrollFactor(0) (diálogo, banner de mapa, menus) e cenas sem follow continuam no lugar;
//   - o Phaser calcula follow/limites/worldView supondo origem no centro (Camera.preRender usa
//     originX = width*0.5; BaseCamera.clampX usa (displayWidth - width)/2). Então o preRender de cada
//     câmera é envolvido: fazemos follow + limites em coordenadas LÓGICAS e corrigimos o worldView;
//   - textos são rasterizados com setResolution(k) (fábrica scene.add.text envolvida + varredura
//     dos textos existentes quando k muda), então ficam nítidos em vez de 8px esticados.
//   - Sprites/tiles continuam pixel art (pixelArt:true => filtro NEAREST); gráficos vetoriais
//     (molduras, barras de HP) ficam nítidos porque são desenhados já na escala do canvas.
import Phaser from 'phaser';
import { GBA_W, GBA_H } from '@aventura/core/constants.js';
import { MIN_SCALE, MAX_SCALE, clamp, resolveScale, setupCamera } from './logical-camera.js';

export { MIN_SCALE, MAX_SCALE, resolveScale, setupCamera };

let current = 1;
export const getRenderScale = () => current;

/** Envolve scene.add.text para todo texto nascer com resolução k. Idempotente. */
export function installTextResolution() {
  const F = Phaser.GameObjects.GameObjectFactory.prototype;
  if (F.__renderScaleText) return;
  const orig = F.text;
  F.text = function text(...args) {
    const t = orig.apply(this, args);
    if (t && current !== 1) t.setResolution(current);
    return t;
  };
  F.__renderScaleText = true;
}

function walkTexts(list, k) {
  for (const obj of list) {
    if (obj instanceof Phaser.GameObjects.Text) {
      if (obj.style.resolution !== k) obj.setResolution(k);
    } else if (obj.list && Array.isArray(obj.list)) {
      walkTexts(obj.list, k); // Container
    }
  }
}

/** Aplica k a uma cena já criada (câmeras + textos existentes). */
export function applyToScene(scene, k = current) {
  const cams = scene?.cameras?.cameras;
  if (!cams) return;
  for (const cam of cams) setupCamera(cam, k);
  if (scene.children?.list) walkTexts(scene.children.list, k);
}

/** Troca a resolução em tempo de execução (não reinicia cenas nem perde estado). */
export function applyRenderScale(game, k) {
  k = clamp(Math.round(k) || 1, MIN_SCALE, MAX_SCALE);
  const changed = k !== current;
  current = k;
  if (game.scale.width !== GBA_W * k || game.scale.height !== GBA_H * k) {
    game.scale.setGameSize(GBA_W * k, GBA_H * k);
  }
  for (const scene of game.scene.scenes) {
    if (scene.sys.settings.status >= Phaser.Scenes.CREATING && scene.sys.settings.status < Phaser.Scenes.SHUTDOWN) {
      for (const cam of scene.cameras.cameras) {
        if (cam.x === 0 && cam.y === 0) cam.setSize(GBA_W * k, GBA_H * k);
      }
      applyToScene(scene, k);
    }
  }
  if (changed) game.events.emit('renderscale', k);
  return k;
}

/**
 * Liga o sistema no jogo. Antes de cada render, toda câmera de cena ativa que ainda não é
 * "lógica" (cena nova, reiniciada, câmera adicionada depois) é convertida. Custa só uma
 * checagem por câmera por frame e não depende da ordem de boot/criação das cenas.
 * Textos novos já nascem com a resolução certa (fábrica envolvida).
 */
export function installRenderScale(game, k) {
  installTextResolution();
  current = clamp(Math.round(k) || 1, MIN_SCALE, MAX_SCALE);
  const ensure = () => {
    for (const scene of game.scene.scenes) {
      const st = scene.sys.settings.status;
      if (st < Phaser.Scenes.LOADING || st >= Phaser.Scenes.SHUTDOWN) continue;
      for (const cam of scene.cameras.cameras) {
        if (!cam.__logicalCamera || cam.zoomX !== current || cam.zoomY !== current) setupCamera(cam, current);
      }
    }
  };
  game.events.on(Phaser.Core.Events.PRE_RENDER, ensure);
  return current;
}

/** Tamanho físico em que um k cabe: útil para o rótulo "AUTO (3x)" nas opções. */
export const describeScale = (k) => `${GBA_W * k}x${GBA_H * k}`;
