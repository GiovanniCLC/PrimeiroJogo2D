# US-005 — Save JSON, PC Box, invariantes e migração

**História:** Como jogador, quero que meus saves antigos continuem abrindo e que nenhum Pokémon se perca.

**Critérios de aceite ([PO]):**
- Saves em JSON legível, não criptografado, por slot (`aventura-save-save-N`).
- `migrateSave(json)` leva v1 para v2 sem perder dados.
- Captura com party cheia vai para a PC Box.
- HP sempre em [0, maxHP].

## Casos (Dado/Quando/Então)

### TC-S01-030 — v1 → v2 sem perda
- **Dado** o save v1 de tests/fixtures/save-v1.json
- **Quando** migrateSave roda
- **Então** v=2, formato AG, Box vazia, RNGs criados, demais campos idênticos e schema válido
- **Entrada:** save-v1.json
- **Esperado:** schema save v2 ok
- **Automação:** tests/unit/migrate.test.js

### TC-S01-031 — Migração idempotente
- **Dado** um save já migrado
- **Quando** migrateSave roda de novo
- **Então** nada muda e a entrada não é alterada
- **Entrada:** save v2
- **Esperado:** igual
- **Automação:** tests/unit/migrate.test.js

### TC-S01-032 — Save do futuro recusado
- **Dado** um save v99
- **Quando** migrateSave roda
- **Então** SaveVersionError (o jogo não sobrescreve)
- **Entrada:** {v:99}
- **Esperado:** erro
- **Automação:** tests/unit/migrate.test.js

### TC-S01-041 — Party cheia → PC Box
- **Dado** party com 6
- **Quando** um Wurmple é capturado
- **Então** vai para a PC Box e persiste no save
- **Entrada:** addMon
- **Esperado:** box
- **Automação:** tests/unit/state.test.js

### TC-S01-042 — HP limitado ao salvar
- **Dado** hp 999/20 e -4/15
- **Quando** o jogo salva
- **Então** hp gravado 20 e 0; invariantes vazias
- **Entrada:** 2 Pokémon
- **Esperado:** 20, 0
- **Automação:** tests/unit/state.test.js

### TC-S01-043 — Save antigo abre no slot 1
- **Dado** só a chave antiga gba-base-save-v1
- **Quando** o jogo carrega o slot 1
- **Então** nome, apelido, status, dinheiro preservados e formato AG
- **Entrada:** save-v1.json
- **Esperado:** ANA, Brasa, par, 820
- **Automação:** tests/unit/state.test.js

### TC-S01-046 — Backups limitados
- **Dado** 5 backups seguidos
- **Quando** o jogo grava backups
- **Então** só os 3 mais novos ficam
- **Entrada:** 5 backups
- **Esperado:** ≤ 3
- **Automação:** tests/unit/state.test.js
