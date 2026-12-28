# Usando a sua própria arte no jogo

Toda a arte do mundo pode ser trocada por PNGs seus (Aseprite, LibreSprite, Piskel, Photoshop) ou por pacotes baixados
(ex.: itch.io, **com licença que permita usar**), **sem mexer no código**. A arte que vem com o jogo é gerada por código e serve
só de placeholder (ADR-0016).

O jogo procura cada quadro nesta ordem:
1. a **sua arte**, em `apps/web/public/assets/custom/`, descrita em `custom.json`;
2. a arte gerada por código (`npm run art`);
3. se faltar nas duas, um quadrado colorido de placeholder (o jogo nunca trava por falta de arte).

## Caminho mais fácil (5 passos)

1. Gere os modelos da arte atual:
   ```powershell
   npm run art:modelos
   ```
   Isso cria a pasta `arte-modelo/` (fora do git) com:
   - `tiles.png`: todos os tiles 16x16 numa grade de 16 colunas;
   - `objetos.png`: as árvores 32x32;
   - `personagem_<nome>.png`: um PNG 48x128 por personagem;
   - `custom.json`: já aponta cada quadro para a sua célula;
   - `grade-ampliada-tiles.png`: a mesma folha em 4x, só para consulta.
2. Abra os PNGs no Aseprite/LibreSprite e **redesenhe por cima**, sem mudar o tamanho da imagem nem a posição das células.
   Para saber qual quadro é qual, veja a lista de nomes abaixo ou o `custom.json`.
3. Copie a pasta inteira para `apps/web/public/assets/custom/` (substitui o `custom.json` vazio que está lá).
4. **Opcional, mas recomendado:** no `custom.json`, apague as linhas dos quadros que você **não** redesenhou.
   Esses voltam a usar a arte gerada, que é atualizada quando o jogo muda.
5. Rode `npm run build` (ou use `npm run dev`) e recarregue o jogo. No console do navegador (F12) aparece
   `[arte externa] N recorte(s), M personagem(ns)` e um aviso para cada erro no `custom.json`.

No RetroHub, reinicie o card do Aventura depois do build.

## Regras do pixel (para não ficar "misturado")

- **Tiles e itens: 16x16.** Personagens: **16x32.** Visão de cima em 3/4 (vê o topo e a frente das coisas).
- A tela tem 480x270 e é ampliada só em números inteiros (2x, 3x, 4x). Não desenhe em tamanho maior e reduza:
  **um pixel do seu desenho = um pixel do jogo.** Nada de pixels "pela metade" (mixels).
- Fundo **transparente** em objetos e personagens. O chão (grama, caminho, piso) é opaco.
- **Exporte sem suavização** (no Aseprite: `File > Export Sprite Sheet` ou `Save As .png`, escala 1x).
  Não use filtros de borrar nem antialiasing.
- **Paleta:** prefira cores quentes e sombras puxadas para o roxo/azul. Evite preto puro (#000000) e branco puro (#FFFFFF).
  Use um contorno escuro colorido (o jogo usa marrom #2b1d16).
- **Sombras de personagem não vão no PNG:** o jogo desenha uma sombra oval embaixo dos pés de todo mundo.
- **Luz do dia não vai no PNG:** o jogo escurece/esquenta a tela pela hora. Desenhe tudo "ao meio-dia".

## Formato do custom.json

```json
{ "sheets": [
  { "png": "chao.png", "grid": [16, 16], "frames": {
      "tile_floor": [0, 0],
      "tile_floor_v1": [1, 0],
      "tile_tree": { "cell": [0, 2], "size": [2, 2] }
  } },
  { "png": "heroi.png", "grid": [16, 32], "character": "player" }
] }
```

- `png`: nome do arquivo dentro de `assets/custom/` (pode ter subpasta, ex.: `npcs/vendedora.png`).
- `grid`: tamanho de UMA célula em pixels, `[largura, altura]`. Para tiles, `[16, 16]`.
- `frames`: `"nome_do_quadro": [coluna, linha]` (contando a partir de 0).
  - Para algo maior que uma célula: `{ "cell": [coluna, linha], "size": [largura em células, altura em células] }`.
  - Exemplo: uma árvore 32x32 numa grade 16x16 é `size: [2, 2]`.
- `character`: em vez de `frames`, transforma a folha inteira num personagem (veja abaixo).
- Pode ter quantas folhas quiser. Se o mesmo nome aparecer duas vezes, vale a última.

## Personagens (16x32)

Uma folha de **48x128**: 3 colunas x 4 linhas, cada quadro 16x32.

| | coluna 0 | coluna 1 | coluna 2 |
|---|---|---|---|
| linha 0 | baixo, parado | baixo, passo 1 | baixo, passo 2 |
| linha 1 | cima, parado | cima, passo 1 | cima, passo 2 |
| linha 2 | esquerda, parado | esquerda, passo 1 | esquerda, passo 2 |
| linha 3 | direita, parado | direita, passo 1 | direita, passo 2 |

- A caminhada toca: passo 1, parado, passo 2, parado (8 quadros por segundo). Parado = coluna 0.
- Os **pés** ficam na base do quadro, por volta da linha 30-31. A cabeça pode ocupar a parte de cima (o boneco "sobe" para o tile de cima).
- `"character"` usa estes nomes:

| nome | quem é |
|---|---|
| `player` | o jogador |
| `player_girl` | a jogadora |
| `npc_boy`, `npc_girl`, `npc_oldman`, `npc_trainer` | moradores e treinadores |
| `npc_nurse` | enfermeira (cura os Pokémon) |

- **Personagem novo**, dois jeitos:
  - **Pelo editor (mais fácil):** aba Personagens > importar PNG 48x128 (ver `docs/EDITOR.md`). Ele aparece na lista "Aparência" dos NPCs.
  - **Pela pasta custom:** use um nome novo (ex.: `"character": "npc_vendedora"`) e escreva `"sprite": "npc_vendedora"` no NPC dentro do
    JSON do mapa (`packages/data-json/vanilla/maps/<mapa>.json`). A lista do editor só mostra os personagens importados por ele.
- Se o mesmo personagem existir nos dois lugares, vale o da pasta `custom/`.

## Tiles e objetos: como o jogo monta o mapa

Cada letra do mapa vira um tile (`packages/data-json/vanilla/tiles.json`). Há dois tipos:

- **Chão:** desenhado direto no fundo (grama, caminho, água, barranco, paredes internas).
- **Objeto:** tem fundo transparente e é desenhado por cima do chão, **apoiado na base do tile** e **ordenado por Y** junto com os
  personagens. Quem está mais embaixo na tela aparece na frente.
  - Por isso a árvore pode ter 32 px de altura: a copa cobre o tile de cima, e o jogador passa "atrás" dela.
  - Um objeto pode ser mais largo ou mais alto que 16 px (use `size`). Ele fica centralizado no tile, com a base no chão.
  - Embaixo de cada objeto o jogo desenha um chão: o `ground` (letra) ou o `under` (textura) do tiles.json; o padrão é grama.

### Bordas automáticas (`_n0` a `_n15`)

Caminho, água, grama alta, telhado, casa, cerca, barranco, ponte e paredes "ligam" com os vizinhos iguais.
Para isso cada um tem **16 versões**, `<nome>_n<número>`. O número soma os lados que têm vizinho igual:

| lado | soma |
|---|---|
| em cima (Norte) | 1 |
| direita (Leste) | 2 |
| embaixo (Sul) | 4 |
| esquerda (Oeste) | 8 |

- `_n15` (1+2+4+8) = vizinho igual dos 4 lados: o "meio" do lago ou do caminho.
- `_n0` = sozinho, sem vizinho igual.
- `_n5` (1+4) = vizinho em cima e embaixo: caminho vertical, com bordas à esquerda e à direita.
- `_n10` (2+8) = caminho horizontal.
- `_n6` (2+4) = canto: tem vizinho à direita e embaixo, então a borda fica em cima e à esquerda.

Abra `grade-ampliada-tiles.png` dos modelos para ver os 16 lado a lado.

### Variações (`_v0`, `_v1`...)

O chão (`tile_floor`) e as árvores (`tile_tree`) têm variações. O jogo escolhe uma pela posição: sempre a mesma no mesmo lugar,
mas sem repetir em padrão. A `_v0` aparece em quase metade dos tiles, então deixe-a mais "lisa". As outras levam tufos, flores, pedrinhas.

### Animação (`_1`)

Água, grama alta e flores alternam entre o quadro normal e o `_1` a cada 0,48 s.
Ex.: `tile_water_n5` e `tile_water_n5_1`.

### Trocar só uma parte

Se você desenhar **qualquer** quadro de uma família (ex.: só `tile_floor`), as bordas, variações e animações **geradas** dessa
família que você NÃO desenhou deixam de ser usadas, e o jogo usa o seu quadro no lugar delas. Assim a arte nunca fica misturada.
Exemplos:
- Desenhou só `tile_path`: o caminho inteiro usa esse quadro, sem bordas. Desenhe os 16 `_n` para ter bordas.
- Desenhou `tile_water` e `tile_water_n0`..`tile_water_n15`, mas nenhum `_1`: a água fica parada.
- Desenhou `tile_floor` e `tile_floor_v0`..`tile_floor_v2`: o chão sorteia só entre as suas variações.

## Lista de todos os tiles

| letra | o que é | nome do quadro | tipo | quadros extras | animado |
|---|---|---|---|---|---|
| `.` | Chão (grama) | `tile_floor` | chão 16x16 | 8 variações `_v0`..`_v7` | — |
| `#` | Árvore | `tile_tree` | objeto 32x32 (atlas de objetos) | 4 variações `_v0`..`_v3`; chão embaixo: `tile_forest_floor` | — |
| `g` | Grama alta | `tile_tall` | chão 16x16 | 16 bordas `_n0`..`_n15`; frente: `tile_tall_over` | sim (`_1`) |
| `~` | Água | `tile_water` | chão 16x16 | 16 bordas `_n0`..`_n15` | sim (`_1`) |
| `=` | Caminho | `tile_path` | chão 16x16 | 16 bordas `_n0`..`_n15` | — |
| `H` | Casa (parede com janela) | `tile_house` | objeto 16x16 | 16 bordas `_n0`..`_n15` | — |
| `D` | Porta | `tile_door` | objeto 16x16 | 16 bordas `_n0`..`_n15` | — |
| `F` | Cerca | `tile_fence` | objeto 16x16 | 16 bordas `_n0`..`_n15` | — |
| `f` | Flores | `tile_flowers` | chão 16x16 | — | sim (`_1`) |
| `R` | Telhado | `tile_roof` | objeto 16x16 | 16 bordas `_n0`..`_n15` | — |
| `B` | Parede de casa | `tile_wall` | objeto 16x16 | 16 bordas `_n0`..`_n15` | — |
| `S` | Placa | `tile_sign` | objeto 16x16 | — | — |
| `C` | Barranco | `tile_cliff` | chão 16x16 | 16 bordas `_n0`..`_n15` | — |
| `r` | Pedra | `tile_rock` | objeto 16x16 | — | — |
| `i` | Piso interno | `tile_indoor` | chão 16x16 | — | — |
| `w` | Parede interna | `tile_indoor_wall` | chão 16x16 | 16 bordas `_n0`..`_n15` | — |
| `c` | Balcão | `tile_counter` | chão 16x16 | — | — |
| `m` | Tapete de saída | `tile_mat` | chão 16x16 | — | — |
| `T` | Mesa | `tile_table` | chão 16x16 | — | — |
| `b` | Cama | `tile_bed` | chão 16x16 | — | — |
| `k` | Estante | `tile_bookshelf` | objeto 16x16 | — | — |
| `p` | Planta | `tile_plant` | objeto 16x16 | — | — |
| `h` | Máquina de cura | `tile_healer` | objeto 16x16 | — | — |
| `x` | Chão de caverna | `tile_cave` | chão 16x16 | — | — |
| `X` | Parede de caverna | `tile_cave_wall` | chão 16x16 | 16 bordas `_n0`..`_n15` | — |
| `q` | Poeira de caverna | `tile_cave_dust` | chão 16x16 | — | — |
| `u` | Terra arada | `tile_soil` | chão 16x16 | — | — |
| `v` | Plantação | `tile_crops` | objeto 16x16 | — | — |
| `Y` | Arbusto | `tile_bush` | objeto 16x16 | — | — |
| `P` | Ponte | `tile_bridge` | chão 16x16 | 16 bordas `_n0`..`_n15` | — |
| `o` | Pedra de caverna | `tile_cave_rock` | objeto 16x16 | — | — |

Quadros que não são de letra, mas também podem ser trocados:
- `tile_tall_over`: a parte do capim que fica **na frente** dos pés de quem pisa na grama alta. É transparente, com só as pontas de baixo.
- `tile_forest_floor`: chão embaixo das árvores.
- Ícones da interface (`ui_arrow`, `ui_cursor`, `ui_ball`, `ui_panel`...). A interface ainda tem o layout antigo de 240x160 (DEBT-015).

**O que ainda não se troca por aqui:**
- os Pokémon da batalha, que vêm do Showdown (veja RESOLUÇÃO/POKÉMON nas Opções e `npm run assets:sprites`);
- o logotipo do título (`assets/title_logo.png`, que dá para substituir direto, mantendo o nome);
- as fontes.

## Criar um tile NOVO (letra nova)

A pasta `custom/` troca a aparência de tiles que já existem. Para um tile novo (ex.: um poço):
1. Em `packages/data-json/vanilla/tiles.json`, adicione uma letra livre:
   `"W": { "texture": "tile_poco", "solid": true, "layer": "object" }`.
   - `solid`: não dá para andar em cima.
   - `layer: "object"`: ordenado por Y, com fundo transparente.
   - `encounter: true`: aparecem Pokémon selvagens.
   - `autotile: "<grupo>"`: liga com vizinhos do mesmo grupo e usa os 16 `_n`.
2. No `custom.json`, ponha o quadro `tile_poco`.
3. Use a letra nos mapas (o editor mostra a letra nova na paleta).
4. Rode `npm run check:data` para conferir.

## Problemas comuns

| sintoma | causa provável |
|---|---|
| quadrado rosa ou colorido no mapa | o quadro não existe em lugar nenhum: confira o nome no `custom.json` |
| aviso `fora da imagem` no console | `[coluna, linha]` ou `size` passam da borda do PNG |
| aviso `folha pequena demais` | personagem com menos de 48x128 (numa grade 16x32) |
| aviso `"grid" precisa ser...` | escreva `"grid": [16, 16]` (dois números) |
| arte borrada | exportou em escala diferente de 1x ou com suavização |
| nada mudou | faltou `npm run build` / recarregar, ou o RetroHub não foi reiniciado |
| personagem "flutuando" | os pés não estão na base do quadro de 16x32 |
