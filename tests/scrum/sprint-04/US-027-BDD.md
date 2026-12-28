# US-027 — Gráficos com o dobro de detalhe

**História:** Como jogador, quero gráficos bem mais bonitos, com pelo menos a quantidade de pixels do Stardew Valley,
sem perder a jogabilidade de GBA.

**Decisão do [PO]:** arte com o dobro de detalhe (tiles 32x32, personagens 32x64) mostrada na mesma área de mundo (ADR-0015).

**Critérios de aceite:**
- Toda a arte do mundo e dos personagens refeita em 32x32 / 32x64, original e gerada por código.
- Lógica, mapas, câmera, colisão e rota de teste iguais (golden sem mudança).
- Folhas antigas (16x16, 16x32) e tiles 16x16 continuam funcionando.

Os casos de arte completa (TC-S04-092) e do editor (TC-S04-094), do US-025, foram atualizados para 32x32 / 96x256.

### TC-S04-099 — Ponte com corrimão só por fora
- **Dado** uma ponte de 2 colunas sobre o rio
- **Quando** calculo as bordas
- **Então** a coluna oeste tem corrimão a oeste, a leste tem a leste, e a água trata a ponte como água (sem margem)
- **Automação:** tests/unit/autotile.test.js

### TC-S04-100 — Escala da arte no jogo
- **Dado** tiles 32x32 e personagens 32x64
- **Quando** o Overworld monta o mapa
- **Então** `artScale()` = 2, o mapa aparece com escala 1/2, o personagem com escala 0,5 e origem 0,75 (pés na base do tile); com tiles 16x16 tudo volta a 1
- **Entrada:** `?teste&seed=1&engine=local`, `loadMap('vila_aurora', 6, 8)`
- **Esperado:** `[2, 0.5, 0.75]`
- **Automação:** manual no navegador (conferido em 2026-12-28); o e2e cobre andar, portas e batalhas com a arte nova

### TC-S04-101 — Pedra da caverna
- **Dado** o mapa da caverna
- **Quando** confiro os tiles
- **Então** as pedras são `o` (chão de caverna), não `r` (grama)
- **Automação:** tests/unit/autotile.test.js
