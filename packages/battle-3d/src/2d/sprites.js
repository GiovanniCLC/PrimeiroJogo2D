// Sprites 2D de Pokémon — política OFFLINE-FIRST (ADR-0003):
//   1. local: assets/sprites/<set>/<id>.png, se listado em assets/sprites/manifest.json (sem rede)
//   2. remoto (opcional, Opções > SPRITES ONLINE): CDN do Showdown, set fixado em vendor/showdown.lock.json
//   3. placeholder desenhado por código (sempre funciona; o jogo nunca trava esperando rede)
import Phaser from 'phaser';
import { state } from '@aventura/core/state/index.js';
import { toId } from '@aventura/core/battle/protocol.js';
import { spriteChain, normSpriteStyle } from '@aventura/core/sprite-styles.js';

export const SPRITE_SETS = { front: 'gen3', back: 'gen3-back' };
export const REMOTE_BASE = 'https://play.pokemonshowdown.com/sprites/';
export const SPRITE_MANIFEST_KEY = 'sprite_manifest';

let chain = Promise.resolve(); // carrega um sprite por vez (evita corrida no loader)
let failures = 0;

/**
 * URLs candidatas, em ordem, para (espécie, costas?). `manifest` = JSON local de sprites (ou null).
 * `style` = estilo visual (Opções > POKÉMON); padrão gen3 (ícones dos menus continuam GBA).
 * Ordem: local -> remoto; espécie fora da geração do estilo cai no gen3 (sprite-styles.js).
 */
export function spriteSources(species, back, { manifest = null, remote = true, style = 'gen3' } = {}) {
  return spriteChain(toId(species), back, { style, manifest, remote, remoteBase: REMOTE_BASE });
}

export function makePlaceholder(scene, key, species, back) {
  let hash = 0;
  for (const ch of species) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const color = Phaser.Display.Color.HSLToColor((hash % 360) / 360, 0.55, 0.55).color;
  const dark = Phaser.Display.Color.HSLToColor((hash % 360) / 360, 0.55, 0.35).color;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.2).fillEllipse(32, 58, 44, 8);
  g.fillStyle(dark).fillEllipse(32, 38, 46, 38);
  g.fillStyle(color).fillEllipse(32, 36, 42, 36);
  g.fillStyle(color).fillCircle(32, 17, 12);
  g.fillStyle(dark).fillTriangle(22, 9, 27, 3, 30, 10).fillTriangle(42, 9, 37, 3, 34, 10);
  g.fillStyle(0x202020);
  if (!back) g.fillRect(26, 14, 3, 4).fillRect(35, 14, 3, 4);
  g.generateTexture(key, 64, 64);
  g.destroy();
}

function tryLoad(scene, key, url) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (ok) => { if (done) return; done = true; scene.load.off('loaderror', onErr); resolve(ok); };
    const onErr = (f) => { if (f.key === key) fin(false); };
    scene.load.on('loaderror', onErr);
    scene.load.once(`filecomplete-image-${key}`, () => fin(true));
    scene.load.image(key, url);
    scene.load.start();
    scene.time.delayedCall(3500, () => fin(false));
  });
}

/** Garante a textura do Pokémon e devolve { key, source: 'local'|'remote'|'placeholder' }. */
export function ensureMonTexture(scene, species, back) {
  const id = toId(species);
  const style = normSpriteStyle(state.settings.spriteStyle);
  const key = `${back ? 'b' : 'f'}_${style}_${id}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  chain = chain.then(async () => {
    if (scene.textures.exists(key)) return;
    const manifest = scene.cache.json.get(SPRITE_MANIFEST_KEY) || null;
    const remote = state.settings.remoteSprites !== false && failures < 3;
    for (const src of spriteSources(species, back, { manifest, remote, style })) {
      const ok = await tryLoad(scene, key, src.url);
      if (src.kind === 'remote') failures = ok ? 0 : failures + 1;
      if (ok) return;
    }
    if (!scene.textures.exists(key)) makePlaceholder(scene, key, species, back);
  });
  return chain.then(() => key);
}

export function ensureBallTexture(scene) {
  if (scene.textures.exists('bt_ball')) return;
  const g = scene.add.graphics();
  g.fillStyle(0x202020).fillCircle(7, 7, 7);
  g.fillStyle(0xe03030).slice(7, 7, 6, Math.PI, 0, false).fillPath();
  g.fillStyle(0xf8f8f8).slice(7, 7, 6, 0, Math.PI, false).fillPath();
  g.fillStyle(0x202020).fillRect(1, 6, 12, 2);
  g.fillStyle(0xf8f8f8).fillCircle(7, 7, 2.2).lineStyle(1, 0x202020).strokeCircle(7, 7, 2.2);
  g.generateTexture('bt_ball', 14, 14);
  g.destroy();
}
