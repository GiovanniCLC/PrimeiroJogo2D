// Borda automática dos tiles (parte PURA, sem Phaser; usada pelo Overworld e pelo editor).
// Um tile com "autotile": "<grupo>" em tiles.json escolhe a textura <base>_n<máscara> conforme os vizinhos:
//   máscara = N1 + E2 + S4 + W8, bit ligado = vizinho do mesmo grupo (fora do mapa conta como igual,
//   para a floresta/água da borda do mapa continuar "para fora").
// "autotileSelf": true => o PRÓPRIO tile escolhe a borda olhando só vizinhos com a mesma letra (ex.: a ponte
// é do grupo da água, para a água não desenhar margem nela, mas o corrimão só vai nas bordas de fora da ponte).
// Tiles sem grupo podem ter variações decorativas <base>_v0.._v7 (ex.: grama com tufos/flores),
// escolhidas por posição: o mesmo mapa sempre sai igual.

export const MASK = Object.freeze({ N: 1, E: 2, S: 4, W: 8 });
const MAX_VARIANTS = 8;

/** máscara de vizinhos do tile (x,y) ou null se o tile não tem grupo */
export function maskAt(grid, x, y, tiles) {
  const c = grid[y]?.[x];
  const g = tiles[c]?.autotile;
  if (!g) return null;
  const self = !!tiles[c].autotileSelf;
  const same = (xx, yy) => {
    const row = grid[yy];
    if (!row || xx < 0 || xx >= row.length) return true;
    return self ? row[xx] === c : tiles[row[xx]]?.autotile === g;
  };
  return (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0);
}

/** número 0..1 estável por posição */
export function posHash(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Nome da textura para o tile (x,y). `has(nome)` diz se a textura existe (Phaser: textures.exists).
 * Ordem: <base>_n<máscara> (borda) -> <base>_v<k> (variação) -> <base>.
 */
export function textureFor(grid, x, y, tiles, has) {
  const def = tiles[grid[y]?.[x]];
  if (!def) return null;
  const base = def.texture;
  const m = maskAt(grid, x, y, tiles);
  if (m !== null) return has(`${base}_n${m}`) ? `${base}_n${m}` : base;
  let n = 0;
  while (n < MAX_VARIANTS && has(`${base}_v${n}`)) n++;
  if (!n) return base;
  if (n === 1) return `${base}_v0`; // só uma variação (ex.: arte externa com um quadro): sempre ela
  // a variação 0 (lisa) aparece mais: o chão não fica "poluído"
  const r = posHash(x, y);
  return `${base}_v${r < 0.45 ? 0 : 1 + Math.floor(((r - 0.45) / 0.55) * (n - 1))}`;
}
