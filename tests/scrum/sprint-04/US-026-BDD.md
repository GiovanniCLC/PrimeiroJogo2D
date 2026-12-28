# US-026 — Velocidade do jogo pela barra do RetroHub

**História:** Como jogador abrindo o Aventura pelo RetroHub, quero botões 2x, 4x, 8x e 16x (e 1x para voltar)
para acelerar caminhadas, falas e batalhas.

**Critérios de aceite ([PO]):**
- O hub mostra a barra de velocidade também para os jogos web; o Aventura obedece.
- Só o iframe pai pode mudar a velocidade, e só para 1, 2, 4, 8 ou 16.
- Com 1x nada muda: a rota de teste e o golden continuam iguais.
- Se o jogo recarregar (ex.: trocar o visual dos Pokémon), o hub manda a velocidade de novo.

### TC-S04-096 — Mensagem de velocidade
- **Dado** o jogo dentro do iframe do hub
- **Quando** chega `{ type: 'retrohub:speed', speed }`
- **Então** só vale se vier do iframe pai e speed estiver em 1/2/4/8/16
- **Entrada:** speed 2, 3, 1e9; outra janela; jogo fora de iframe
- **Esperado:** 2 aceito; o resto ignorado
- **Automação:** tests/unit/game-speed.test.js

### TC-S04-097 — Passos por quadro
- **Dado** velocidade 4x
- **Quando** o Phaser chama `game.step(t, delta)`
- **Então** roda 3 passos extras de lógica (com leitura do controle) e o passo normal desenha uma vez
- **Esperado:** 1x e jogo pausado = só o passo normal
- **Automação:** tests/unit/game-speed.test.js

### TC-S04-098 — Barra no RetroHub
- **Dado** o RetroHub com o card "Jogo 2D (GBA Base)" aberto
- **Quando** clico em 2x/4x/8x/16x
- **Então** o botão fica marcado e o jogo acelera; ao recarregar o jogo, a velocidade volta a valer
- **Automação:** manual no navegador (o RetroHub não tem testes automatizados)
