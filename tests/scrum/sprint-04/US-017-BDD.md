# US-017 — Seed da run: aleatória ou fixa

**História:** Como jogador (ou testador), quero escolher no menu inicial se a run é sorteada ou usa uma seed fixa, para poder repetir exatamente a mesma aventura.

**Critérios de aceite ([PO]):**
- Título > SEED: MODO ALEATÓRIA/FIXA e seed de 8 dígitos editável pelo direcional.
- Uma seed gera os dois fluxos de RNG (mundo e batalha); mesma seed + mesmas ações = mesma run.
- A seed de toda run (inclusive a sorteada) fica no save e aparece em JOGADOR e no cartão do save.
- `?seed=N` na URL tem prioridade. Saves antigos sem seed continuam abrindo.

## Casos (Dado/Quando/Então)

### TC-S04-010 — Ler seeds
- **Dado** entradas numéricas, texto, vazias e fora do limite
- **Quando** chamo parseSeed
- **Então** recebo uma seed 1..99999999 (texto vira hash estável) ou null
- **Entrada:** '12345', 42, '0', '123456789', 'pokemon', '', null
- **Esperado:** 12345, 42, 1, 23456789, hash, null, null
- **Automação:** tests/unit/seed.test.js

### TC-S04-011 — Fluxos derivados
- **Dado** uma seed
- **Quando** derivo os fluxos
- **Então** mesma seed = mesmos fluxos; seeds vizinhas = fluxos diferentes; mundo ≠ batalha
- **Entrada:** deriveSeeds(7), deriveSeeds(8)
- **Esperado:** como acima
- **Automação:** tests/unit/seed.test.js

### TC-S04-012 — NOVO JOGO com seed fixa
- **Dado** dois novos jogos com a seed 555
- **Quando** sorteio números nos dois fluxos
- **Então** os números são iguais; a seed vai para o save (válido no schema) e volta no load/peek
- **Entrada:** state.newGame(..., { runSeed: 555 })
- **Esperado:** sequências iguais; runSeed 555/556 persistida
- **Automação:** tests/unit/seed.test.js

### TC-S04-013 — Seed sorteada também é registrada
- **Dado** um NOVO JOGO sem seed
- **Quando** repito com a seed que ficou no estado
- **Então** a run se repete
- **Entrada:** newGame sem runSeed
- **Esperado:** runSeedMode 'random', mesmo 1º número
- **Automação:** tests/unit/seed.test.js

### TC-S04-014 — Configuração SEED salva e saneada
- **Dado** valores válidos e inválidos para seedMode/seed
- **Quando** salvo a configuração
- **Então** fica 'fixed'/'random' e uma seed válida (padrão 20261227)
- **Entrada:** setSetting('seedMode'|'seed', ...)
- **Esperado:** valores saneados
- **Automação:** tests/unit/seed.test.js

### TC-S04-030 — Menu SEED pelos botões
- **Dado** o título sem saves
- **Quando** vou em SEED, mudo para FIXA, subo o último dígito e começo um NOVO JOGO
- **Então** a configuração fica FIXA 20261228 e o save novo usa essa seed
- **Entrada:** vertical slice (botões virtuais)
- **Esperado:** settings {fixed, 20261228}; state.runSeed 20261228
- **Automação:** e2e (tests/e2e/e2e.mjs)
