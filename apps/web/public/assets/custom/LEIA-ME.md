# Arte externa (substitui a arte gerada por código)

**Guia completo: `docs/ARTE.md`.** Atalho: `npm run art:modelos` exporta a arte atual como modelos prontos para redesenhar.

Coloque aqui PNGs desenhados no Aseprite/LibreSprite ou baixados (ex.: itch.io, com licença que permita) e descreva a grade em `custom.json`.
Recarregue o jogo: o que estiver listado aqui substitui a arte gerada por código, e o resto continua igual.

## Regras do pixel (ADR-0016)
- Tiles e itens: grade de **16x16**. Objetos altos (árvore, casa, poste) ocupam várias células: `{ "cell": [col, linha], "size": [largura, altura] }`, apoiados na base do tile.
- Personagens: **16x32**, 3 colunas (parado, passo 1, passo 2) x 4 linhas (baixo, cima, esquerda, direita).
- Fundo transparente. Nada de pixels em meia escala: tudo no mesmo tamanho de pixel.

## Exemplo
```json
{ "sheets": [
  { "png": "chao.png", "grid": [16, 16], "frames": { "tile_floor": [0, 0], "tile_floor_v1": [1, 0], "tile_rock": [2, 0] } },
  { "png": "arvore.png", "grid": [16, 16], "frames": { "tile_tree_v0": { "cell": [0, 0], "size": [2, 2] } } },
  { "png": "heroi.png", "grid": [16, 32], "character": "player" }
] }
```
Os nomes (`tile_floor`, `tile_tree_v0`...) são os de `apps/web/public/assets/tiles.json`. A lista completa está em `docs/ARTE.md`.
