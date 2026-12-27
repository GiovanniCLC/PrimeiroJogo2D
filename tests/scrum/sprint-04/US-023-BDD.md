# US-023 — Jogar com controle nativo (celular desligado por enquanto)

**História:** Como jogador no PC, quero jogar com o meu controle (Xbox, PlayStation, Switch ou genérico) sem configurar nada,
e poder trocar os botões se precisar.

**Critérios de aceite ([PO]):**
- Funciona sem configurar: direcional, analógico, A, B, L, R, Start e Select.
- Layout XBOX ou NINTENDO em OPÇÕES → CONTROLE; remapear cada botão; voltar ao padrão.
- Avisos de controle conectado/desconectado e de som bloqueado.
- Botões de toque desligados (só com `?touch=1`).

### TC-S04-070 — Controle padrão
- **Dado** um controle Xbox
- **Quando** aperto botões, o direcional, o analógico (pouco e muito inclinado) e o gatilho
- **Então** o jogo recebe os botões certos e o analógico pouco inclinado não anda
- **Entrada:** botões 0/9/12, eixos, botão 7 analógico
- **Esperado:** up+a+start; nada; up+right; r
- **Automação:** tests/unit/gamepad.test.js

### TC-S04-071 — Layout NINTENDO
- **Dado** o layout NINTENDO
- **Quando** aperto o botão da direita e depois o de baixo
- **Então** confirmar e voltar se invertem, e a escolha fica salva
- **Entrada:** setPadLayout('nintendo')
- **Esperado:** a; b; salvo em `aventura-controle-v1`
- **Automação:** tests/unit/gamepad.test.js

### TC-S04-072 — Controle genérico com "hat"
- **Dado** um controle sem mapeamento padrão
- **Quando** uso o direcional (eixo 9)
- **Então** as 8 direções funcionam e o direcional solto não anda
- **Entrada:** eixo 9 = 1.28 / -1 / -0.43 / 0.14 / 1
- **Esperado:** nada / up / right / down / up+left
- **Automação:** tests/unit/gamepad.test.js

### TC-S04-073 — Remapear
- **Dado** o mapeamento padrão
- **Quando** ligo A ao botão X e depois CIMA ao botão Y
- **Então** X vira A e sai do B; CIMA mantém o analógico; VOLTAR AO PADRÃO restaura tudo
- **Entrada:** bindPad, resetPad
- **Esperado:** como acima
- **Automação:** tests/unit/gamepad.test.js

### TC-S04-074 — Captura sem efeito no jogo
- **Dado** a tela de remapear capturando
- **Quando** aperto botões
- **Então** padRaw os lista e o jogo não recebe nada até a captura terminar
- **Entrada:** padSuspended
- **Esperado:** como acima
- **Automação:** tests/unit/gamepad.test.js

### TC-S04-075 — Fluxo no navegador (manual)
- **Dado** um controle conectado
- **Quando** abro o jogo e navego título → OPÇÕES → CONTROLE só com ele, troco o layout e remapeio um botão
- **Então** aparece o aviso de conectado; os botões de toque não aparecem; OPÇÕES mostra CONTROLE; o remapeamento vale na hora
- **Entrada:** roteiro acima
- **Esperado:** sem erros
- **Automação:** manual (feito em 2026-12-27 com um controle simulado; vale testar com o controle de verdade)
