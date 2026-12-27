# US-004 — Formato global por save (padrão AG)

**História:** Como jogador, quero escolher as regras (formato) de cada save, para jogar um save em AG e outro em NatDex Ubers.

**Critérios de aceite ([PO]):**
- Todo save novo começa em Anything Goes (tudo liberado, inclusive Mega Rayquaza).
- Menu > OPÇÕES > FORMATO troca o formato só do save atual.
- A troca vale para spawns 2D, times de NPC, regras de batalha e auditoria da Party/PC Box (LEGAL, RESTRICTED, NEEDS_ADJUSTMENT).
- Backup automático antes da troca e nenhum dado apagado.

## Casos (Dado/Quando/Então)

### TC-S01-040 — Save novo em AG
- **Dado** um novo jogo
- **Quando** o jogo é salvo
- **Então** o JSON tem format = gen9anythinggoes
- **Entrada:** newGame
- **Esperado:** gen9anythinggoes
- **Automação:** tests/unit/state.test.js

### TC-S01-044 — Formato isolado por save
- **Dado** save-1 e save-2 em AG
- **Quando** o save-2 troca para gen9nationaldexubers
- **Então** só o save-2 muda; o save-1 continua em AG
- **Entrada:** save-1, save-2
- **Esperado:** save-1 AG, save-2 NatDex Ubers
- **Automação:** tests/unit/state.test.js

### TC-S01-045 — Troca audita, faz backup e não apaga
- **Dado** party de 6 (com Zigzagoon) + 1 na PC Box
- **Quando** o formato vira gen9ou
- **Então** backup com o estado anterior, todo mon marcado, Zigzagoon RESTRICTED e nada removido
- **Entrada:** 7 Pokémon
- **Esperado:** 7 marcados, backup em aventura-backup-save-1-*
- **Automação:** tests/unit/state.test.js

### TC-S01-050 — AG libera tudo
- **Dado** Rayquaza-Mega, Zigzagoon, Mewtwo, Arceus
- **Quando** são auditados em AG
- **Então** todos LEGAL
- **Entrada:** 4 espécies
- **Esperado:** LEGAL ×4
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-051 — NatDex Ubers proíbe Mega Rayquaza
- **Dado** Rayquaza-Mega e Zigzagoon
- **Quando** são auditados em gen9nationaldexubers
- **Então** Rayquaza-Mega RESTRICTED, Zigzagoon LEGAL
- **Entrada:** 2 sets
- **Esperado:** RESTRICTED, LEGAL
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-052 — Golpe impossível pede ajuste
- **Dado** Torchic com Hydro Pump
- **Quando** é auditado em gen9nationaldex
- **Então** NEEDS_ADJUSTMENT com o problema listado
- **Entrada:** 1 set
- **Esperado:** NEEDS_ADJUSTMENT
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-053 — Spawns 2D por formato
- **Dado** tabela com Zigzagoon, Mewtwo, Pikachu
- **Quando** o formato é gen9ou
- **Então** só Pikachu pode aparecer; tabela só com proibidos mantém a original (sem softlock)
- **Entrada:** 3 entradas
- **Esperado:** [Pikachu]
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-054 — Times de NPC por formato
- **Dado** treinador com Mewtwo e Pikachu
- **Quando** o formato é gen9ou
- **Então** o time vira [Pikachu]; time só com proibidos mantém 1
- **Entrada:** 2 Pokémon
- **Esperado:** [Pikachu]
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-055 — Regras de batalha por formato
- **Dado** os formatos AG, NatDex Ubers e Gen 3 OU
- **Quando** o motor pede as regras
- **Então** ids de simulação sem Team Preview
- **Entrada:** 3 formatos
- **Esperado:** gen9customgame@@@!Team Preview,HP Percentage Mod; gen9nationaldexubers@@@!Team Preview; gen3ou
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-056 — Lista de formatos existe no Showdown travado
- **Dado** a lista FORMATS
- **Quando** cada id é procurado no Dex
- **Então** todos existem
- **Entrada:** 6 formatos
- **Esperado:** 6 existem
- **Automação:** tests/unit/format-policy.test.js

### TC-S01-090 — Batalha AG na Gen 9
- **Dado** um time Torchic × Zigzagoon
- **Quando** a batalha roda no simulador oficial em AG
- **Então** gen 9, sem teampreview, com vencedor
- **Entrada:** semente [1,2,3,4]
- **Esperado:** |gen|9 e |win|
- **Automação:** tests/integration/battle-format.test.js

### TC-S01-091 — Batalha nas regras do save
- **Dado** o save em NatDex Ubers
- **Quando** a batalha começa
- **Então** o simulador usa [Gen 9] National Dex Ubers sem Team Preview
- **Entrada:** semente [5,6,7,8]
- **Esperado:** |tier|[Gen 9] National Dex Ubers
- **Automação:** tests/integration/battle-format.test.js

### TC-S01-093 — Formato desconhecido não derruba
- **Dado** um formato inexistente enviado ao servidor
- **Quando** a batalha começa
- **Então** o servidor usa o formato padrão e a batalha termina
- **Entrada:** gen9formatoquenaoexiste
- **Esperado:** |win|
- **Automação:** tests/integration/battle-format.test.js
