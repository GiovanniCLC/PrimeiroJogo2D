# US-009 — Vertical slice jogável e cartão do RetroHub

**História:** Como jogador, quero abrir o jogo pelo RetroHub e jogar do título até uma batalha.

**Critérios de aceite ([PO]):**
- `npm start` na raiz serve o jogo em PORT/HOST (RetroHub: `set HOST=127.0.0.1&& set PORT=3001&& npm start`).
- Título → overworld → batalha → volta ao overworld, com save.
- `npm start` refaz o build se o código for mais novo que dist/.

## Casos (Dado/Quando/Então)

### TC-S01-110 — Vertical slice no navegador
- **Dado** o servidor em http://localhost:3001/
- **Quando** o jogador começa um NOVO JOGO, escolhe o inicial, anda na Rota 1, entra numa batalha selvagem e vence
- **Então** volta ao overworld com EXP, trava liberada, log gravado e save no formato do slot
- **Entrada:** teclado Z/setas/Enter
- **Esperado:** cena Overworld, battleLogs com result win
- **Automação:** e2e (manual no navegador do app; script antigo em tests/e2e/e2e.mjs)

### TC-S01-111 — Comando do RetroHub
- **Dado** a entrada jogo2d de E:\\RetroHub\\config\\jogos-web.json
- **Quando** o hub roda o comando no diretório do jogo
- **Então** o servidor escuta em 127.0.0.1:3001 e GET / devolve o index.html
- **Entrada:** HOST=127.0.0.1 PORT=3001
- **Esperado:** HTTP 200 em http://localhost:3001/
- **Automação:** manual
