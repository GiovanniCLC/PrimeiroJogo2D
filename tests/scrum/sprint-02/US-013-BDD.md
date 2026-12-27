# US-013 — Três saves no título

**História:** Como jogador, quero 3 saves separados, para ter jogos diferentes (cada um com seu formato).

**Critérios de aceite ([PO]):**
- CONTINUAR mostra SAVE 1-3 com nome, tempo, Pokémon líder, mapa e formato.
- NOVO JOGO pergunta onde salvar; slot ocupado pede confirmação e guarda cópia de segurança.
- O título mostra o save mais recente.

## Casos (Dado/Quando/Então)

### TC-S02-030 — Save mais recente
- **Dado** saves em save-1 e save-3 (o 3 mais novo)
- **Quando** pergunto latestSlot()
- **Então** é save-3
- **Entrada:** dois saves
- **Esperado:** 'save-3'
- **Automação:** tests/unit/slots.test.js

### TC-S02-031 — Sobrescrever guarda cópia
- **Dado** save-2 ocupado
- **Quando** backupSlot('save-2') antes do novo jogo
- **Então** existe um backup com o save antigo
- **Entrada:** backupSlot
- **Esperado:** backup com o nome antigo do jogador
- **Automação:** tests/unit/slots.test.js

### TC-S02-032 — Tela de slots no navegador
- **Dado** o título com saves
- **Quando** escolho CONTINUAR / NOVO JOGO
- **Então** aparecem os 3 cartões e o slot escolhido é usado
- **Entrada:** teclado
- **Esperado:** jogo carrega o slot certo
- **Automação:** e2e (tests/e2e/e2e.mjs)
