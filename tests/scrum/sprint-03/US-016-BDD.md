# US-016 — Batalha em palco 3D com Pokémon animados

**História:** Como jogador, quero que a batalha tenha um palco 3D com câmera viva e Pokémon animados, para a luta parecer mais moderna, sem perder o jeito GBA.

**Critérios de aceite ([PO]):**
- Chão e plataformas em perspectiva; a câmera entra girando e balança de leve; treme quando alguém leva dano.
- Pokémon usam os GIFs animados locais do Showdown (frente para o inimigo, costas para o jogador), 100% offline.
- Todas as animações da batalha 2D (entrada, ataque, dano, desmaio, bola) continuam iguais no 3D.
- Sem WebGL, contexto perdido ou erro: volta sozinho para o 2D, sem travar a batalha.
- Sem dependência nova (WebGL próprio — ADR-0009).

## Casos (Dado/Quando/Então)

### TC-S03-001 — GIF animado real vira quadros
- **Dado** o GIF do Torchic importado da pasta local do Showdown
- **Quando** decodifico
- **Então** recebo todos os quadros em RGBA com fundo transparente
- **Entrada:** tests/fixtures/models/torchic.gif
- **Esperado:** 33x61, mais de 10 quadros, alfa só 0/255, quadros diferentes entre si
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-002 — Regras do formato GIF
- **Dado** um GIF mínimo com 3 quadros (transparência e descarte)
- **Quando** decodifico
- **Então** as cores, a transparência, o descarte e os delays seguem a especificação
- **Entrada:** GIF gerado no teste; arquivo que não é GIF
- **Esperado:** pixels esperados; delay 0 vira 100ms; erro "não é um GIF"
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-003 — Importador cobre todas as espécies do jogo
- **Dado** `npm run assets:models` rodado
- **Quando** leio o manifesto de modelos
- **Então** toda espécie do jogo tem GIF de frente e de costas, e shiny/fêmea/Gigantamax ficam de fora
- **Entrada:** apps/web/public/assets/models/manifest.json
- **Esperado:** manifesto válido no schema; arquivos existem
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-004 — Modelo .glb
- **Dado** o modelo de teste gerado (Poké Bola low-poly)
- **Quando** leio o .glb
- **Então** recebo as malhas com cor, normais e caixa com o pé no chão
- **Entrada:** tests/fixtures/models/bola.glb (tools/assets/make-test-glb.mjs)
- **Esperado:** 3 malhas, altura 2, ida-e-volta igual; arquivo inválido falha claro
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-005 — Palco alinhado com a batalha 2D
- **Dado** a câmera base do palco
- **Quando** projeto as âncoras de cada lado
- **Então** elas caem exatamente nos pontos da batalha 2D (POS)
- **Entrada:** computeLayout()
- **Esperado:** erro < 0,01px; inimigo mais longe da câmera
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-006 — Animações antigas valem no 3D
- **Dado** um sprite 2D (proxy) com posição, escala, alfa e flash alterados por tween
- **Quando** o palco lê o proxy
- **Então** o billboard 3D anda, encolhe, some e pisca igual
- **Entrada:** billboardFromProxy()
- **Esperado:** deslocamentos proporcionais; invisível/destruído = não desenha
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-007 — Escolha do visual com fallback
- **Dado** manifestos com .glb e GIFs
- **Quando** a batalha pede o visual de cada Pokémon
- **Então** .glb > GIF animado > sprite 2D, e sem WebGL/renderer cai no 2D com o motivo
- **Entrada:** BattleStage.resolveVisual
- **Esperado:** kind/url/reason corretos
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-008 — Opção BATALHA 3D
- **Dado** as configurações padrão
- **Quando** alterno BATALHA 3D nas Opções
- **Então** o valor é salvo como booleano (padrão ligado)
- **Entrada:** state.setSetting('battle3d', ...)
- **Esperado:** true → false → true
- **Automação:** tests/unit/battle3d.test.js

### TC-S03-010 — Palco 3D no navegador + perda de contexto
- **Dado** um novo jogo no Chrome com WebGL
- **Quando** abro uma batalha selvagem e depois forço perda e recuperação do contexto WebGL
- **Então** a batalha usa o palco 3D com Pokémon animado; sem contexto mostra os sprites 2D; ao recuperar volta ao 3D
- **Entrada:** E2E_SLICE_ONLY=1 node tests/e2e/e2e.mjs
- **Esperado:** "BATALHA 3D ativa" e "contexto WebGL perdido → sprites 2D; recuperado → 3D"
- **Automação:** e2e (tests/e2e/e2e.mjs)

### TC-S03-011 — Revisão visual
- **Dado** a batalha 3D em 1x, AUTO e no celular
- **Quando** jogo uma batalha inteira (entrada, ataque, dano, captura, desmaio)
- **Então** nada fica fora do lugar e o texto/HP continuam legíveis por cima do palco
- **Entrada:** jogo real
- **Esperado:** sem cortes ou sobreposição feia
- **Automação:** manual ([QA])
