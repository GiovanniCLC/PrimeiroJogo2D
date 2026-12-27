// Regras de captura (estilo Gen 3) e fuga. Funções puras — fáceis de testar.

/** Valor "a" da fórmula de captura da Gen 3. ball: multiplicador (Poké Bola 1, Great 1.5, Ultra 2, Master 255). */
export function catchValue({ hp, maxHp, rate, ball = 1, status = null }) {
  const sb = status === 'slp' || status === 'frz' ? 2 : status ? 1.5 : 1;
  maxHp = Math.max(1, maxHp);
  hp = Math.max(1, Math.min(hp, maxHp));
  const a = Math.floor(((3 * maxHp - 2 * hp) * rate * ball) / (3 * maxHp));
  return Math.max(1, Math.floor(a * sb));
}

/** 4 testes de balanço. Retorna { shakes: 0..3, caught }. */
export function rollCatch(a, rng = Math.random) {
  if (a >= 255) return { shakes: 3, caught: true };
  const b = Math.floor(1048560 / Math.sqrt(Math.sqrt(16711680 / a)));
  let shakes = 0;
  for (let i = 0; i < 4; i++) {
    if (Math.floor(rng() * 65536) >= b) return { shakes, caught: false };
    if (i < 3) shakes++;
  }
  return { shakes: 3, caught: true };
}

export const SHAKE_TEXT = [
  'Ah! O Pokémon se soltou!',
  'Aff! Parecia que ia dar certo!',
  'Aargh! Quase consegui!',
  'Droga! Estava tão perto!',
];

/** Fuga de selvagem (Gen 3): attempts começa em 1. */
export function canEscape({ playerSpe, enemySpe, attempts = 1, rng = Math.random }) {
  if (playerSpe >= enemySpe) return true;
  const f = (Math.floor((playerSpe * 128) / Math.max(1, enemySpe)) + 30 * attempts) % 256;
  return Math.floor(rng() * 256) < f;
}

/** Estimativa de Velocidade do inimigo por nível (o protocolo não revela). */
export const guessSpeed = (level) => Math.floor(level * 1.4 + 6);
