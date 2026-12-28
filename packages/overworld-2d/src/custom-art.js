// Arte EXTERNA (parte PURA, ADR-0016). Quem desenha no Aseprite/LibreSprite ou baixa um pacote do itch.io
// coloca o PNG em apps/web/public/assets/custom/ e descreve a grade em custom/custom.json:
//
// { "sheets": [
//   { "png": "arvores.png", "grid": [16, 16], "frames": {
//       "tile_floor": [0, 0],                         // célula (coluna, linha) de 16x16
//       "tile_tree": { "cell": [1, 0], "size": [2, 2] } // 2x2 células = 32x32 (objeto alto)
//   } },
//   { "png": "heroi.png", "grid": [16, 32], "character": "player" } // 3 colunas (parado, passo 1, passo 2)
// ] }                                                              // x 4 linhas (baixo, cima, esquerda, direita)
//
// Cada nome substitui a arte gerada por código (que vira só placeholder). O que não estiver aqui continua com a
// arte gerada; o que não existir em lugar nenhum vira um placeholder colorido em tempo de execução.

const DIRS = ['down', 'up', 'left', 'right'];
const isPair = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 0);

const FAMILY = /^(.*?)(?:_(?:n|v)\d+)?(?:_1)?$/;
/** nome base de um quadro: tile_path_n5_1 -> tile_path; tile_floor_v3 -> tile_floor; tile_water_1 -> tile_water */
export const familyOf = (name) => name.match(FAMILY)[1];

/**
 * Quadros GERADOS que devem sair quando a arte externa troca a base da família: se você desenhou `tile_floor`
 * (ou qualquer quadro da família) e não desenhou `tile_floor_v3`, a variação gerada some e o jogo usa o seu quadro.
 * Vale para bordas (_n0.._n15), variações (_v0.._v7) e 2º quadro de animação (_1).
 */
export function staleGenerated(customNames, existingNames) {
  const mine = new Set(customNames);
  const families = new Set([...mine].map(familyOf));
  return existingNames.filter((n) => !mine.has(n) && n !== familyOf(n) && families.has(familyOf(n)));
}

/**
 * Converte custom.json em recortes: [{ png, name, x, y, w, h }] para tiles/objetos e
 * [{ png, character, frames: { down_0: {x,y,w,h}, ... } }] para personagens. Erros viram avisos (nunca trava o jogo).
 */
export function parseCustomArt(json) {
  const cuts = [];
  const characters = [];
  const warnings = [];
  const sheets = Array.isArray(json?.sheets) ? json.sheets : [];
  sheets.forEach((sh, i) => {
    const where = `custom.json sheets[${i}]`;
    if (!sh || typeof sh.png !== 'string' || !/^[\w./-]+\.png$/i.test(sh.png) || sh.png.includes('..')) { warnings.push(`${where}: "png" inválido`); return; }
    if (!isPair(sh.grid) || sh.grid[0] < 1 || sh.grid[1] < 1) { warnings.push(`${where}: "grid" precisa ser [largura, altura] em pixels`); return; }
    const [gw, gh] = sh.grid;
    if (sh.character) {
      if (!/^[a-z0-9_]+$/.test(sh.character)) { warnings.push(`${where}: "character" inválido`); return; }
      const frames = {};
      DIRS.forEach((d, row) => [0, 1, 2].forEach((col) => { frames[`${d}_${col}`] = { x: col * gw, y: row * gh, w: gw, h: gh }; }));
      characters.push({ png: sh.png, character: sh.character, frames });
      return;
    }
    for (const [name, spec] of Object.entries(sh.frames || {})) {
      if (!/^[a-z0-9_]+$/.test(name)) { warnings.push(`${where}: nome "${name}" inválido`); continue; }
      const cell = isPair(spec) ? spec : spec?.cell;
      const size = spec?.size ?? [1, 1];
      if (!isPair(cell) || !isPair(size) || size[0] < 1 || size[1] < 1) { warnings.push(`${where}: "${name}" precisa de [coluna, linha] ou { cell, size }`); continue; }
      cuts.push({ png: sh.png, name, x: cell[0] * gw, y: cell[1] * gh, w: size[0] * gw, h: size[1] * gh });
    }
  });
  return { cuts, characters, warnings };
}
