// Registro de tiles. APPEND LIVRE (uma linha por tile, via Edit). Arte gera `tile_<texture>` 16x16 para cada um.
export const TILES = {
  '.': { texture: 'tile_floor', solid: false },
  '#': { texture: 'tile_tree', solid: true },
  'g': { texture: 'tile_tall', solid: false, encounter: true },
  '~': { texture: 'tile_water', solid: true },
  '=': { texture: 'tile_path', solid: false },
  'H': { texture: 'tile_house', solid: true },
  // exterior
  'D': { texture: 'tile_door', solid: false },        // porta de casa (warp)
  'F': { texture: 'tile_fence', solid: true },
  'f': { texture: 'tile_flowers', solid: false },
  'R': { texture: 'tile_roof', solid: true },         // telhado
  'B': { texture: 'tile_wall', solid: true },         // parede de prédio (exterior)
  'S': { texture: 'tile_sign', solid: true },         // placa
  'C': { texture: 'tile_cliff', solid: true },
  'r': { texture: 'tile_rock', solid: true },
  // interior
  'i': { texture: 'tile_indoor', solid: false },      // piso interno
  'w': { texture: 'tile_indoor_wall', solid: true },
  'c': { texture: 'tile_counter', solid: true },
  'm': { texture: 'tile_mat', solid: false },         // tapete de saída (warp)
  'T': { texture: 'tile_table', solid: true },
  'b': { texture: 'tile_bed', solid: true },
  'k': { texture: 'tile_bookshelf', solid: true },
  'p': { texture: 'tile_plant', solid: true },
  'h': { texture: 'tile_healer', solid: true },       // máquina de cura
  // caverna
  'x': { texture: 'tile_cave', solid: false },
  'X': { texture: 'tile_cave_wall', solid: true },
  'q': { texture: 'tile_cave_dust', solid: false, encounter: true },  // caverna: poeira/cascalho solto onde moram os selvagens (Level design)
};
