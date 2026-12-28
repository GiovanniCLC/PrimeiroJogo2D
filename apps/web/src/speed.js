// Velocidade do jogo pedida pelo RetroHub (barra 1x/2x/4x/8x/16x). ADR: release v0.8.1, US-026.
// O hub (outra página, iframe pai) manda postMessage({ type: 'retrohub:speed', speed }).
// Acelerar = rodar k passos de lógica por quadro e desenhar uma vez só: tweens, timers, andar e
// animações aceleram juntos, sem mudar a física de nenhum trecho. Com 1x nada muda (golden igual).

export const GAME_SPEEDS = [1, 2, 4, 8, 16];

/** Velocidade válida de uma mensagem, ou null. Só aceita do iframe pai e só os valores da barra. */
export function speedFromMessage(event, parent) {
  if (!event || !parent || event.source !== parent) return null;
  const d = event.data;
  if (!d || typeof d !== 'object' || d.type !== 'retrohub:speed') return null;
  const k = Number(d.speed);
  return GAME_SPEEDS.includes(k) ? k : null;
}

/**
 * Envolve game.step: antes do passo normal roda (k-1) passos extras de lógica (sem desenhar).
 * hooks.before/after = o que o jogo faz em volta de cada passo (ler controle / fechar o quadro).
 */
export function installGameSpeed(game, { before = () => {}, after = () => {} } = {}) {
  let k = 1;
  const step = game.step.bind(game);
  game.step = (time, delta) => {
    if (k > 1 && !game.isPaused && !game.pendingDestroy) {
      for (let i = k - 1; i >= 1; i--) {
        before();
        game.scene.update(time - i * delta, delta);
        after();
      }
    }
    return step(time, delta);
  };
  return {
    get: () => k,
    set(v) { if (GAME_SPEEDS.includes(v)) k = v; return k; },
  };
}
