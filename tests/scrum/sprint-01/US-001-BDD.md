# US-001 — Escolher a resolução de render

**História:** Como jogador, quero escolher a resolução do jogo nas Opções, para que textos e menus fiquem nítidos na minha tela.

**Critérios de aceite ([PO]):**
- Opções > RESOLUÇÃO oferece AUTO e 1x a 6x.
- AUTO = tamanho da tela × devicePixelRatio, em escala inteira.
- A troca vale na hora, sem reiniciar a cena e sem perder o progresso.
- A escolha fica salva em JSON (localStorage `gba-base-settings-v1`, campo `renderScale`).
- Objetos fixos na tela (diálogo, banner do mapa, menus) e cenas sem câmera seguindo ficam no lugar certo em qualquer escala.

## Casos (Dado/Quando/Então)

### TC-S01-001 — AUTO calcula k pelo tamanho físico
- **Dado** a área do jogo mede W×H CSS com devicePixelRatio d
- **Quando** o jogo calcula a escala AUTO
- **Então** k = floor(min(W/240, H/160) × d), limitado a [1, 6]
- **Entrada:** 960×640 d=1; 720×480 d=2; 390×260 d=3; 100×80 d=1; 3840×2160 d=2
- **Esperado:** 4; 6; 4; 1; 6
- **Automação:** tests/unit/render-scale.test.js

### TC-S01-002 — Valores fixos são respeitados
- **Dado** a configuração renderScale tem um valor fixo
- **Quando** o jogo resolve a escala
- **Então** usa o valor, saneado para [1, 6]
- **Entrada:** 1..6, "3", 9, 0
- **Esperado:** 1..6, 3, 6, 1
- **Automação:** tests/unit/render-scale.test.js

### TC-S01-003 — Câmera que segue o jogador continua centrada
- **Dado** uma câmera com zoom k e origem no canto seguindo um alvo em (400,300)
- **Quando** o frame é renderizado
- **Então** scroll = (280, 220) em unidades lógicas e worldView = 240×160, para k = 1, 2, 4, 6
- **Entrada:** alvo (400,300)
- **Esperado:** scroll (280,220), worldView (280,220,240,160)
- **Automação:** tests/unit/render-scale.test.js

### TC-S01-004 — Limites de mapa usam a área lógica
- **Dado** um mapa menor que a tela (centralizado) ou maior que ela
- **Quando** a câmera tenta passar da borda
- **Então** o scroll fica preso nos limites lógicos
- **Entrada:** bounds (-24,-8,240,160) e (0,0,512,640)
- **Esperado:** (-24,-8); (272,480)
- **Automação:** tests/unit/render-scale.test.js

### TC-S01-005 — Verificação visual no navegador
- **Dado** o jogo aberto em http://localhost:3001/ numa tela grande
- **Quando** o jogador troca RESOLUÇÃO entre AUTO, 1x, 2x e 4x com o menu aberto sobre o mapa
- **Então** o canvas passa a ter 240k×160k pixels, o texto fica nítido, a caixa de diálogo e o banner "Rota 1" continuam colados na tela, a batalha mantém as caixas de HP no lugar e a opção persiste ao recarregar
- **Entrada:** Opções > RESOLUÇÃO
- **Esperado:** canvas 960×640 em 4x; 480×320 em 2x; layout idêntico ao 1x
- **Automação:** e2e (navegador, Sprint 1 verificado manualmente; script em DEBT-006)
