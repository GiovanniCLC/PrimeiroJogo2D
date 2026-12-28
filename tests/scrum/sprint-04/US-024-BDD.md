# US-024 — Resoluções até 1920x1280 e escolha do visual dos Pokémon

**História:** Como jogador, quero escolher a resolução (do 240x160 original até 1920 de largura) e o visual
dos Pokémon na batalha (como no Showdown: gen1, gen2, gen3, gen4, gen5 ou 3D), para deixar a batalha do jeito que gosto
sem mudar a jogabilidade de GBA.

**Critérios de aceite ([PO]):**
- OPÇÕES → RESOLUÇÃO mostra o tamanho em pixels: AUTO, 240x160 … 1440x960, 1680x1120, 1920x1280.
- O palco 3D usa a resolução escolhida (Pokémon nítidos), inclusive se ela mudar no meio da batalha.
- OPÇÕES → POKÉMON: ◄► escolhe o visual; **A** pergunta "O jogo vai reiniciar" (com aviso de perder o que não foi salvo);
  SIM salva a escolha e recarrega a página; NÃO não muda nada.
- Espécie que não existe na geração escolhida usa o sprite gen3. Padrão = 3D (o visual que já existia).

### TC-S04-076 — Palco 3D na resolução de render
- **Dado** o canvas do jogo com 720, 1440 ou 1920 pixels de largura
- **Quando** a batalha cria o palco 3D
- **Então** a qualidade do palco é 3, 6 ou 8 (teto 8)
- **Entrada:** `render3DQuality({ scale: { width } })`
- **Esperado:** 3 / 6 / 8
- **Automação:** tests/unit/battle-stage.test.js

### TC-S04-077 — Resoluções 1x a 8x
- **Dado** a configuração de resolução
- **Quando** escolho 1..8 ou AUTO numa tela 4K
- **Então** o fator fica entre 1 e 8
- **Entrada:** `resolveScale(k)`, `resolveScale('auto', {3840x2160, dpr 2})`
- **Esperado:** k; 8
- **Automação:** tests/unit/render-scale.test.js

### TC-S04-080 — Importador escolhe o jogo certo de cada geração
- **Dado** arquivos do repositório de sprites (`s<nome>-g<jogos>.png|gif`)
- **Quando** o importador compara versões
- **Então** prefere Yellow (gen1), Crystal (gen2), Platinum (gen4) e o GIF animado (gen5)
- **Entrada:** nomes de arquivo de exemplo
- **Esperado:** notas menores para os preferidos
- **Automação:** tests/unit/local-sprites.test.js

### TC-S04-081 — Fallback para gen3
- **Dado** o estilo GEN 1
- **Quando** a batalha pede o Torchic (não existe na gen1)
- **Então** usa `assets/sprites/gen3/torchic.png`; local sempre antes do remoto
- **Entrada:** `spriteChain('torchic', false, { style: 'gen1' })`
- **Esperado:** só o gen3 local
- **Automação:** tests/unit/local-sprites.test.js

### TC-S04-082 — Todo estilo tem sprite para as espécies do jogo
- **Dado** o manifesto local
- **Quando** confiro cada estilo × espécie × frente/costas
- **Então** o 1º candidato existe em disco
- **Esperado:** nenhuma falta; gen4/gen5 completos
- **Automação:** tests/unit/local-sprites.test.js

### TC-S04-083 — Palco 3D por estilo
- **Dado** o estilo GEN 5, GEN 4 ou 3D
- **Quando** o palco decide o visual
- **Então** GEN 5 anima o GIF de `gen5[-back]`, GEN 4 fica parado, 3D continua com os modelos do 3DS; sem WebGL fica parado
- **Automação:** tests/unit/local-sprites.test.js

### TC-S04-084 — Aplicar o visual reinicia o jogo
- **Dado** OPÇÕES → POKÉMON com outro visual escolhido (marcado com `*`)
- **Quando** aperto A e respondo SIM
- **Então** a escolha é salva e a página recarrega; a batalha seguinte usa o novo visual
- **Entrada:** GEN 5 → A → SIM
- **Esperado:** `settings.spriteStyle = 'gen5'`, navegação do tipo reload, texturas `f_gen5_*` animadas
- **Automação:** manual no navegador (verificado em 2026-12-28); e2e cobre o padrão 3D
