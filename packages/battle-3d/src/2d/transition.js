// Transições de entrada/saída da batalha: tarjas horizontais (estilo GBA).
import { GBA_W as W, GBA_H as H } from '@aventura/core/constants.js';

const N = 10;

function strips(scene) {
  const h = H / N;
  return Array.from({ length: N }, (_, i) => scene.add.rectangle(0, i * h, W, h + 1, 0x000000).setOrigin(0).setDepth(100));
}

/** Cena começa coberta; as tarjas saem para os lados alternadamente. */
export function wipeIn(scene, dur = 520) {
  const bars = strips(scene);
  return new Promise((res) => {
    bars.forEach((b, i) => scene.tweens.add({
      targets: b, x: i % 2 ? W : -W, duration: dur, delay: i * 25, ease: 'Quad.easeIn',
      onComplete: () => { b.destroy(); if (i === N - 1) res(); },
    }));
  });
}

/** Tarjas entram dos lados e cobrem a tela. */
export function wipeOut(scene, dur = 420) {
  const bars = strips(scene);
  bars.forEach((b, i) => b.setX(i % 2 ? W : -W));
  return new Promise((res) => {
    bars.forEach((b, i) => scene.tweens.add({
      targets: b, x: 0, duration: dur, delay: i * 25, ease: 'Quad.easeOut',
      onComplete: () => { if (i === N - 1) res(); },
    }));
  });
}

export function flash(scene, times = 2, color = 0xffffff) {
  const r = scene.add.rectangle(0, 0, W, H, color).setOrigin(0).setDepth(99).setAlpha(0);
  return new Promise((res) => scene.tweens.add({
    targets: r, alpha: 0.9, yoyo: true, repeat: times - 1, duration: 90,
    onComplete: () => { r.destroy(); res(); },
  }));
}
