// Seed da RUN (ADR-0010): um único número que gera os dois fluxos de RNG do jogo (mundo e batalha).
// Mesma seed + mesmo motor (ws ou local) + mesmas entradas => mesma run (encontros, batalhas, capturas).
// Headless: sem DOM. Usado pelo título (SEED: ALEATÓRIA/FIXA), pela rota de teste e pelos testes.

export const SEED_MIN = 1;
export const SEED_MAX = 99999999; // 8 dígitos: cabe na tela e dá para digitar com o direcional
export const SEED_DIGITS = 8;
/** seed padrão da rota de teste e da documentação (data da Sprint 4) */
export const DEFAULT_TEST_SEED = 20261227;

const clampSeed = (n) => {
  const v = Math.floor(Math.abs(Number(n))) % (SEED_MAX + 1);
  return v < SEED_MIN ? SEED_MIN : v;
};

/**
 * Converte qualquer entrada em seed válida (1..99999999).
 *   número/string só com dígitos => o próprio número (mod 10^8; 0 vira 1)
 *   outro texto (ex.: "pokemon")  => hash FNV-1a estável
 *   vazio/null                    => null
 */
export function parseSeed(input) {
  if (input == null) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? clampSeed(input) : null;
  const s = String(input).trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return clampSeed(Number(s.slice(-SEED_DIGITS)));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return clampSeed(h);
}

/** seed aleatória de 8 dígitos (para mostrar ao jogador e poder repetir a run depois) */
export function randomRunSeed(rnd = Math.random) {
  return SEED_MIN + Math.floor(rnd() * SEED_MAX);
}

/** "00001234" */
export const formatSeed = (seed) => String(clampSeed(seed)).padStart(SEED_DIGITS, '0');

/** splitmix32: espalha bem sementes próximas (1, 2, 3...) */
function splitmix32(x) {
  let z = (x + 0x9e3779b9) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}

/** seed da run -> sementes dos fluxos { world, battle } (independentes, nunca 0) */
export function deriveSeeds(runSeed) {
  const s = clampSeed(runSeed);
  const world = splitmix32(s ^ 0x57304c44) || 1;  // "W0LD"
  const battle = splitmix32(s ^ 0x42415454) || 1; // "BATT"
  return { world, battle };
}
