# US-010 — PC Box: guardar e sacar Pokémon

**História:** Como jogador, quero guardar e sacar Pokémon do PC, para montar minha equipe e não perder capturas.

**Critérios de aceite ([PO]):**
- Menu Start > PC mostra EQUIPE (esquerda) e CAIXA (direita); ←→ troca o lado.
- GUARDAR leva da equipe para a caixa; SACAR leva da caixa para a equipe (se houver vaga).
- Nunca fica sem Pokémon, nem só com desmaiados na equipe.
- Tudo é salvo no save do slot.

## Casos (Dado/Quando/Então)

### TC-S02-001 — Guardar e sacar
- **Dado** equipe com 2 Pokémon e caixa vazia
- **Quando** guardo o 2º e depois saco
- **Então** ele vai para a caixa e volta para o fim da equipe
- **Entrada:** party [Torchic, Zigzagoon]
- **Esperado:** box [Zigzagoon] → party [Torchic, Zigzagoon]
- **Automação:** tests/unit/pc-box.test.js

### TC-S02-002 — Não deixa a equipe vazia nem só com desmaiados
- **Dado** equipe com 1 Pokémon, ou com 1 saudável + 1 desmaiado
- **Quando** tento guardar o único / o saudável
- **Então** é recusado com mensagem
- **Entrada:** depositMon(0)
- **Esperado:** ok=false, nada muda
- **Automação:** tests/unit/pc-box.test.js

### TC-S02-003 — Sacar com equipe cheia é recusado
- **Dado** 6 na equipe e 1 na caixa
- **Quando** tento sacar
- **Então** recusa e a caixa continua com 1
- **Entrada:** withdrawMon(0)
- **Esperado:** ok=false
- **Automação:** tests/unit/pc-box.test.js

### TC-S02-004 — Caixa persiste no save
- **Dado** um Pokémon guardado
- **Quando** salvo e carrego o slot
- **Então** ele continua na caixa
- **Entrada:** save() + load()
- **Esperado:** box.length = 1
- **Automação:** tests/unit/pc-box.test.js

### TC-S02-005 — Tela do PC no navegador
- **Dado** o jogo aberto com 2 Pokémon
- **Quando** abro Start > PC, guardo um e saco de volta
- **Então** as listas atualizam e o save grava
- **Entrada:** teclado
- **Esperado:** equipe/caixa corretas
- **Automação:** e2e (tests/e2e/e2e.mjs)
