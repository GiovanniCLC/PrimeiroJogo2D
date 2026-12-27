// Resolução nativa do Game Boy Advance
export const GBA_W = 240;
export const GBA_H = 160;
export const TILE = 16;

// Servidor com o simulador do Showdown (npm run server)
export const SERVER_URL = new URLSearchParams(location.search).get('ws') || `ws://${location.hostname}:3001`;

// Tenta baixar sprites Gen 3 do play.pokemonshowdown.com em tempo de execução.
// Se falhar (offline/CORS), usa um sprite genérico desenhado por código.
export const USE_SHOWDOWN_SPRITES = true;
