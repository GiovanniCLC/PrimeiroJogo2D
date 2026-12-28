// App web: liga plataforma (input/áudio/DOM) aos pacotes headless e aos renderers.
import Phaser from 'phaser';
import { SCREEN_W, SCREEN_H } from '@aventura/core/constants.js';
import { registerServices } from '@aventura/core/services.js';
import { state } from '@aventura/core/state/index.js';
import { engine } from '@aventura/core/engine/index.js';
import { buildGameData, installGameData } from '@aventura/core/data/registry.js';
import { policy } from '@aventura/core/format/index.js';
import { transitionLock } from '@aventura/core/battle/transition-lock.js';
import { installRenderScale, applyRenderScale, resolveScale, getRenderScale } from '@aventura/overworld-2d/render-scale.js';
import Overworld from '@aventura/overworld-2d/Overworld.js';
import Battle from '@aventura/battle-3d/2d/BattleScene.js';
import Boot from './scenes/Boot.js';
import Title from './scenes/Title.js';
import Menu from './scenes/Menu.js';
import { input } from './input.js';
import { audio } from './audio.js';
import { initTouchUI } from './ui/touch.js';
import { discoverMods } from './mods.js';
import { previewMod } from './editor/preview.js';
import { initProfile } from './profile.js';
import { installGameSpeed, speedFromMessage } from './speed.js';

registerServices({ input, audio });
state.applySettings(); // agora com o áudio real registrado
// perfil no servidor (SavesDosJogadores): restaura saves perdidos / ?vincular=<id>; sem servidor, segue offline
const profile = await initProfile();
if (profile.restaurado || profile.vinculado) console.info('[perfil]', profile.vinculado ? 'aparelho vinculado ao perfil' : 'saves restaurados do servidor', profile.id);

// Dados: base-showdown -> vanilla -> mods (validados; mod inválido é ignorado com aviso)
const preview = previewMod(); // ?testar=<mapa> vindo do editor
const dataInfo = installGameData(buildGameData({ mods: [...discoverMods(), ...(preview ? [preview] : [])] }));
if (dataInfo.mods.length) console.info('[mods] ativos:', dataInfo.mods.map((m) => `${m.id}@${m.version}`).join(', '));
if (dataInfo.warnings.length) console.warn('[dados] avisos:\n' + dataInfo.warnings.join('\n'));

// ---------- resolução de render (ADR-0002) ----------
const screenEl = () => document.getElementById('screen');
function autoScale() {
  const r = screenEl()?.getBoundingClientRect();
  return resolveScale('auto', { width: r?.width || window.innerWidth, height: r?.height || window.innerHeight, dpr: window.devicePixelRatio || 1 });
}
const wantedScale = () => (state.settings.renderScale === 'auto' ? autoScale() : resolveScale(state.settings.renderScale));

// Layout/controles primeiro, para #screen já ter tamanho quando o Phaser medir o pai.
let game = null;
let relayoutTimer = null;
initTouchUI({
  onLayout: () => {
    if (!game) return;
    game.scale.getParentBounds();
    game.scale.refresh();
    if (state.settings.renderScale === 'auto') {
      clearTimeout(relayoutTimer);
      relayoutTimer = setTimeout(() => { if (wantedScale() !== getRenderScale()) applyRenderScale(game, wantedScale()); }, 200);
    }
  },
});

const k0 = wantedScale();
game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'screen',
  width: SCREEN_W * k0,
  height: SCREEN_H * k0,
  backgroundColor: '#000000',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  disableContextMenu: true,
  input: { keyboard: false, gamepad: false }, // entrada vem só de src/input.js
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Boot, Title, Overworld, Battle, Menu],
});
installRenderScale(game, k0);
state.onSettingsChange((key) => { if (key === 'renderScale') applyRenderScale(game, wantedScale()); });

game.events.on('prestep', () => input.poll());
game.events.on('poststep', () => input.endFrame());

// Velocidade pedida pelo RetroHub (iframe pai): 1x/2x/4x/8x/16x.
const gameSpeed = installGameSpeed(game, { before: () => input.poll(), after: () => input.endFrame() });
window.addEventListener('message', (e) => {
  const k = speedFromMessage(e, window.parent !== window ? window.parent : null);
  if (k) gameSpeed.set(k);
});

// útil para depurar no console do navegador / testes e2e
Object.assign(window, {
  game,
  __state: state,
  __engine: engine,
  __policy: policy,
  __lock: transitionLock,
  __renderScale: { get: getRenderScale, apply: (k) => applyRenderScale(game, k), auto: autoScale },
  __data: dataInfo,
  __speed: gameSpeed,
});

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
