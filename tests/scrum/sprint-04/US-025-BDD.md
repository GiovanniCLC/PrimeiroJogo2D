# US-025 — Mapa e personagens no estilo "vila aconchegante"

**História:** Como jogador, quero um mundo com cara de vila aconchegante (parecido com Stardew Valley: cores quentes,
casas de madeira, caminhos e rios que se ligam, personagens maiores), mantendo a jogabilidade de GBA.

**Critérios de aceite ([PO]):**
- Arte original, gerada por código (`npm run art`); nada copiado de outro jogo.
- Caminho, água, grama alta, floresta, telhado, parede, cerca, barranco e paredes internas ligam com os vizinhos.
- Personagens 16x32 com 4 direções e 3 quadros; folhas 16x16 antigas e do editor continuam funcionando.
- Vila Aurora redesenhada (rio com ponte, horta, plantação, praça); toda porta leva a um chão livre.
- Rota de teste e golden sem mudança.

### TC-S04-090 — Máscara de vizinhos
- **Dado** um cruzamento de caminhos
- **Quando** calculo a máscara de cada tile
- **Então** N=1, E=2, S=4, W=8; fora do mapa conta como igual; ponte é do grupo da água
- **Entrada:** `maskAt(['.=.', '===', '.=.'], …)`
- **Esperado:** 15 no centro, 10 nas pontas leste-oeste, null na grama
- **Automação:** tests/unit/autotile.test.js

### TC-S04-091 — Textura escolhida
- **Dado** uma rua leste-oeste e um gramado
- **Quando** o mapa é montado
- **Então** a rua usa `tile_path_n10`, o gramado alterna `tile_floor_v*` sempre igual, e sem variante cai na base
- **Automação:** tests/unit/autotile.test.js

### TC-S04-092 — Arte completa e atualizada
- **Dado** o gerador `tools/art/generate.mjs`
- **Quando** confiro com `tiles.json` e com os arquivos do disco
- **Então** todo tile tem textura, os grupos têm as 16 bordas, os animados têm `_1`, os personagens são 48x128 (16x32), e o disco bate com o gerador
- **Automação:** tests/unit/autotile.test.js

### TC-S04-093 — Portas e NPCs depois do redesenho
- **Dado** todos os mapas
- **Quando** confiro cada passagem e cada NPC
- **Então** a passagem leva a um tile livre de um mapa que existe, e nenhum NPC fica em tile sólido
- **Automação:** tests/unit/autotile.test.js

### TC-S04-094 — Editor com personagens 16x32
- **Dado** um PNG 48x128 (ou 48x64)
- **Quando** salvo o personagem no editor
- **Então** os quadros ficam 16x32 (ou 16x16)
- **Automação:** tests/unit/autotile.test.js, tests/unit/editor.test.js

### TC-S04-095 — Save antigo num lugar que virou sólido
- **Dado** um save parado num tile que agora é árvore ou casa
- **Quando** o mapa carrega
- **Então** o jogador aparece no tile livre mais próximo
- **Automação:** manual no navegador (Overworld.freeSpot); e2e cobre o caminho normal
