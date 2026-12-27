# US-011 — Ajustar Pokémon às regras do save

**História:** Como jogador, quero corrigir pelo jogo um Pokémon marcado "AJUSTAR", para usá-lo no formato que escolhi.

**Critérios de aceite ([PO]):**
- Opção AJUSTAR na tela POKÉMON e no PC (só para quem está "AJUSTAR").
- Troca só golpes/habilidade inválidos; espécie e nível ficam.
- Backup antes; mostra o que mudou.
- RESTRITO não é alterado (a espécie é proibida; o jogador decide).

## Casos (Dado/Quando/Então)

### TC-S02-010 — Proposta de ajuste
- **Dado** Torchic com Levitate e Hydro Pump no Gen 3 OU
- **Quando** peço a proposta
- **Então** a habilidade vira Blaze e os golpes inválidos são trocados por golpes do jogo
- **Entrada:** suggestAdjustment('gen3ou', mon, candidatos)
- **Esperado:** status LEGAL, nenhum golpe inválido
- **Automação:** tests/unit/adjust.test.js

### TC-S02-011 — Ajustar aplica, faz backup e marca LEGAL
- **Dado** save em Gen 3 OU com esse Torchic
- **Quando** state.adjustMon('party', 0, policy)
- **Então** backup novo, legality LEGAL, espécie e nível iguais
- **Entrada:** adjustMon
- **Esperado:** ok, backupKey existe
- **Automação:** tests/unit/adjust.test.js

### TC-S02-012 — RESTRITO não muda
- **Dado** Mewtwo num formato que o proíbe
- **Quando** tento ajustar
- **Então** recusa sem mexer no mon
- **Entrada:** adjustMon
- **Esperado:** ok=false, status RESTRICTED
- **Automação:** tests/unit/adjust.test.js
