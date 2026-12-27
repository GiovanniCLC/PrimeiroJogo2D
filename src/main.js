import Phaser from 'phaser';
import { GBA_W, GBA_H } from './config.js';
import Boot from './scenes/Boot.js';
import Overworld from './scenes/Overworld.js';
import Battle from './scenes/Battle.js';
import Title from './scenes/Title.js';
import Menu from './scenes/Menu.js';
import { input } from './input.js';
import { initTouchUI } from './ui/touch.js';

// Layout/controles primeiro, para #screen já ter tamanho quando o Phaser medir o pai.
let game = null;
initTouchUI({ onLayout: () => { if (game) { game.scale.getParentBounds(); game.scale.refresh(); } } });

game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'screen',
  width: GBA_W,
  height: GBA_H,
  backgroundColor: '#000000',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  disableContextMenu: true,
  input: { keyboard: false, gamepad: false }, // entrada vem só de src/input.js
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Boot, Title, Overworld, Battle, Menu],
});

game.events.on('prestep', () => input.poll());
game.events.on('poststep', () => input.endFrame());
window.game = game; // útil para depurar no console do navegador

// Pausa quando a aba fica oculta; retoma ao voltar.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.loop.sleep();
  else game.loop.wake();
});

// PWA (só em produção; dev server não deve ter cache)
if ('serviceWorker' in navigator && import.meta.env.PROD && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
