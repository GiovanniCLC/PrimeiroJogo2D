# US-028 — Tela 16:9 pixel-perfect, Y-sorting, luz do dia e arte externa

**História:** Como dono do projeto, quero uma direção de arte coesa: tela 480x270 com escala inteira, pixel-perfect, tiles 16x16 e
personagens 16x32 em visão 3/4, objetos ordenados por Y, sombras, luz por período do dia, paleta quente sem preto/branco puros,
e um carregador de spritesheets externos (Aseprite, itch.io) que troque a arte gerada por código sem mexer na lógica.

**Decisão do [PO]:** 480x270 (16:9); voltar a 16x16 / 16x32; primeiro o tilemap base (ADR-0016).

**Critérios de aceite:**
- Canvas 480k x 270k, k inteiro de 1 a 4; câmera e personagens em pixel inteiro; sem suavização.
- Árvores, casas, cercas, placas e pedras ordenados por Y com os personagens; capim alto cobre os pés.
- Sombra oval sob os personagens; luz de manhã/tarde/entardecer/noite (não em interiores).
- `assets/custom/custom.json` substitui qualquer quadro; o que faltar usa a arte gerada; o que faltar nela vira placeholder.
- Cenas antigas (título, batalha, menus) continuam jogáveis numa janela central com o mesmo pixel.

Os casos de arte completa (TC-S04-092) e do render (TC-S04-076, TC-S04-077) foram atualizados para 16x16 / 480x270.

### TC-S04-102 — Tela 480x270 com escala inteira
- **Dado** as constantes da tela
- **Quando** confiro a resolução lógica e a máxima
- **Então** a tela é 480x270, o tile 16, a escala máxima 4 (1920x1080) e a janela das cenas antigas fica em pixel inteiro no centro
- **Esperado:** `UI_WINDOW = {x:120, y:55, w:240, h:160}`
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-103 — Câmera pixel-perfect
- **Dado** a câmera lógica em 3x seguindo um ponto fracionado (300,4; 200,7)
- **Quando** ela calcula a rolagem
- **Então** a rolagem é inteira e a área visível tem 480 de largura
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-104 — Objetos ordenados por Y
- **Dado** tiles.json e a arte gerada
- **Quando** confiro as camadas
- **Então** árvore, telhado, paredes/porta de casa, cerca, placa, pedra, arbusto, plantação e pedra da caverna são `object`; chão, caminho, água, capim, penhasco e paredes não
- **E** os objetos não têm fundo, a árvore tem 32 px de altura com o tronco na base e o capim alto tem a sobreposição `tile_tall_over`
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-105 — Luz do período do dia
- **Dado** um mapa externo e um interior
- **Quando** a hora muda
- **Então** 8h = manhã, 14h = tarde (sem filtro), 18h = entardecer, 23h e 3h = noite; o interior e `?teste` ficam sem filtro; `?hora=` força um período
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-106 — Arte externa com fallback
- **Dado** um custom.json com tiles na grade 16x16, uma árvore 2x2 células, um personagem 16x32 e três entradas inválidas
- **Quando** o jogo lê o arquivo
- **Então** os recortes e os 12 quadros do personagem saem certos, e as entradas inválidas viram 3 avisos (sem travar)
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-107 — Paleta sem preto e branco puros
- **Dado** toda a arte gerada (tiles, objetos e personagens)
- **Quando** procuro pixels #000000 ou #FFFFFF
- **Então** não há nenhum
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-108 — Visual no navegador
- **Dado** `?seed=1&engine=local` na Vila Aurora em 2x (960x540)
- **Quando** olho o mapa, abro um diálogo e o menu, e forço `?hora=noite`
- **Então** as copas se sobrepõem em camadas, os personagens têm sombra, o diálogo fica no rodapé, o menu numa janela central sem esticar, e a noite fica azulada
- **Automação:** manual no navegador (conferido em 2026-12-28); o e2e cobre andar, portas e batalhas na tela nova

## v0.8.4 — guia de arte própria (docs/ARTE.md)

### TC-S04-109 — Arte externa substitui a família inteira
- **Dado** arte externa só para `tile_floor`, `tile_floor_v1` e `tile_water`
- **Quando** o Boot aplica a arte
- **Então** as variações, bordas e animações GERADAS dessas famílias que não foram desenhadas saem (`tile_floor_v0`, `tile_floor_v2`, `tile_water_1`, `tile_water_n3`, `tile_water_n3_1`), e o jogo usa os quadros do usuário
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-110 — Uma única variação
- **Dado** só `tile_tree_v0` existe
- **Quando** o mapa escolhe a textura das árvores
- **Então** todas usam `tile_tree_v0` (antes pedia `_v1`, que não existe, e caía na arte gerada)
- **Automação:** tests/unit/pipeline-16x9.test.js

### TC-S04-111 — Modelos para redesenhar
- **Dado** `npm run art:modelos`
- **Quando** o custom.json exportado é lido
- **Então** não há avisos, todo quadro tem recorte igual ao da arte atual e os 7 personagens estão lá
- **E** (manual, 2026-12-28) copiando a pasta para `assets/custom/`, o jogo carrega 272 recortes e 7 personagens e fica idêntico
- **Automação:** tests/unit/pipeline-16x9.test.js
