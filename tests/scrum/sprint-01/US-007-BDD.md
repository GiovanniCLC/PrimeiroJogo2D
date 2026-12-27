# US-007 — Batalha 3D com fallback para sprite 2D

**História:** Como jogador, quero que a batalha funcione mesmo sem modelos 3D ou sem WebGL.

**Critérios de aceite ([PO]):**
- `packages/battle-3d` decide glb × sprite 2D por Pokémon.
- Faltou .glb, WebGL ou renderer: sprite 2D automático, sem erro.
- `dispose()` e recuperação de perda de contexto WebGL.

## Casos (Dado/Quando/Então)

### TC-S01-070 — Sem modelo no manifesto
- **Dado** manifesto sem Zigzagoon
- **Quando** a batalha pede o visual
- **Então** sprite2d (not-in-manifest)
- **Entrada:** Zigzagoon
- **Esperado:** sprite2d
- **Automação:** tests/unit/battle-stage.test.js

### TC-S01-071 — .glb faltando
- **Dado** manifesto com torchic.glb e arquivo ausente (ou erro de rede)
- **Quando** a batalha pede o visual
- **Então** sprite2d (file-missing), sem exceção
- **Entrada:** Torchic
- **Esperado:** sprite2d
- **Automação:** tests/unit/battle-stage.test.js

### TC-S01-072 — Contexto WebGL perdido e recuperado
- **Dado** palco com modelo, WebGL e renderer
- **Quando** o canvas perde e recupera o contexto e depois o palco é descartado
- **Então** 2D enquanto perdido, glb depois de restaurar, listeners removidos no dispose
- **Entrada:** eventos webglcontextlost/restored
- **Esperado:** contextlost → contextrestored
- **Automação:** tests/unit/battle-stage.test.js

### TC-S01-073 — Manifesto de modelos do app
- **Dado** apps/web/public/assets/models/manifest.json
- **Quando** é validado
- **Então** passa no schema (Sprint 1: vazio)
- **Entrada:** manifest.json
- **Esperado:** válido
- **Automação:** tests/unit/battle-stage.test.js

### TC-S01-074 — Nome de sprite do repositório local
- **Dado** um arquivo do repositório de sprites do Showdown (ex.: `scastform-orainy-b-grfe.png`)
- **Quando** o importador lê o nome
- **Então** sai o id do Showdown, se é costas/shiny e a preferência de jogo (R/S > E > FR/LG)
- **Entrada:** `spikachu-grfe.png`, `scastform-orainy-b-grfe.png`, `smr_mime-gf-s.png`
- **Esperado:** `pikachu` frente; `castform-rainy` costas; `mrmime` shiny (ignorado)
- **Automação:** tests/unit/local-sprites.test.js

### TC-S01-075 — Sprites locais cobrem todas as espécies do jogo
- **Dado** `apps/web/public/assets/sprites/manifest.json` gerado por `npm run assets:sprites`
- **Quando** comparo com as espécies dos dados do jogo
- **Então** toda espécie tem sprite de frente e de costas, e o arquivo existe
- **Entrada:** manifest + SPECIES
- **Esperado:** nenhuma espécie faltando; `spriteSources` devolve primeiro a URL local
- **Automação:** tests/unit/local-sprites.test.js
