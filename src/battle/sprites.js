// Sprites de Pokémon: Showdown gen3 (online) com fallback de placeholder desenhado.
import Phaser from 'phaser';
import { USE_SHOWDOWN_SPRITES } from '../config.js';
import { toId } from './protocol.js';

let chain = Promise.resolve(); // carrega um sprite por vez (evita corrida no loader)
let failures = 0;

function makePlaceholder(scene, key, species, back) {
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

/** Garante a textura do Pokémon e devolve a chave. */
export function ensureMonTexture(scene, species, back) {
  const id = toId(species);
  const key = `${back ? 'b' : 'f'}_${id}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  chain = chain.then(async () => {
    if (scene.textures.exists(key)) return;
    let ok = false;
    if (USE_SHOWDOWN_SPRITES && failures < 3) {
      ok = await tryLoad(scene, key, `https://play.pokemonshowdown.com/sprites/${back ? 'gen3-back' : 'gen3'}/${id}.png`);
      failures = ok ? 0 : failures + 1;
    }
    if (!ok && !scene.textures.exists(key)) makePlaceholder(scene, key, species, back);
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
