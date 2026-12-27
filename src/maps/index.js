// Registro de mapas (Level design). getMap(id) -> mapa. Mapas gerados no formato do contrato (docs/CONTRACT.md).
import casa_jogador from './casa_jogador.js';
import vila_aurora from './vila_aurora.js';
import casa_vizinha from './casa_vizinha.js';
import lab from './lab.js';
import centro_cura from './centro_cura.js';
import rota1 from './rota1.js';
import bosque from './bosque.js';
import caverna from './caverna.js';

export const MAPS = { casa_jogador, vila_aurora, casa_vizinha, lab, centro_cura, rota1, bosque, caverna };
export const getMap = (id) => MAPS[id];
