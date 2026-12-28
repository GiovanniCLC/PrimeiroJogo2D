// Tela LÓGICA do jogo: 480x270 (16:9, ADR-0016). Um pixel lógico = um pixel da arte (tiles 16x16, personagens 16x32).
// A resolução de RENDER (1x..4x = 480x270..1920x1080, escala inteira) é aplicada por @aventura/overworld-2d/render-scale.js (ADR-0002).
export const SCREEN_W = 480;
export const SCREEN_H = 270;
// Layout ANTIGO (estilo GBA) das cenas de interface (título, batalha, menus): elas são desenhadas em 240x160 e
// mostradas numa JANELA no centro da tela, com o MESMO tamanho de pixel (sem esticar) até serem refeitas em 16:9.
export const GBA_W = 240;
export const GBA_H = 160;
export const UI_WINDOW = Object.freeze({ x: (SCREEN_W - GBA_W) / 2, y: Math.floor((SCREEN_H - GBA_H) / 2), w: GBA_W, h: GBA_H });
export const TILE = 16;
export const MAX_PARTY = 6;
