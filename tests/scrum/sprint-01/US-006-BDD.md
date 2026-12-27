# US-006 — Replay, RNG separado e trava de transição

**História:** Como QA, quero reproduzir qualquer batalha e garantir que não existem batalhas duplicadas.

**Critérios de aceite ([PO]):**
- RNG de mundo separado do de batalha.
- Log JSON por batalha (formato, semente, escolhas, linhas, resultado, invariantes).
- Mesma semente + mesmas escolhas = mesma batalha.
- Trava de transição 2D↔batalha.

## Casos (Dado/Quando/Então)

### TC-S01-020 — RNG determinístico
- **Dado** a semente 42
- **Quando** 50 números são sorteados duas vezes
- **Então** as sequências são iguais e em [0,1)
- **Entrada:** 42
- **Esperado:** iguais
- **Automação:** tests/unit/rng.test.js

### TC-S01-021 — Fluxos independentes
- **Dado** sementes mundo=111 e batalha=222
- **Quando** 100 rolagens de mundo acontecem
- **Então** a sequência de batalha não muda
- **Entrada:** 100 rolagens
- **Esperado:** igual
- **Automação:** tests/unit/rng.test.js

### TC-S01-080 — Trava de transição
- **Dado** uma batalha em andamento
- **Quando** outra transição é pedida
- **Então** é recusada até a liberação pelo dono
- **Entrada:** acquire ×2
- **Esperado:** true, false
- **Automação:** tests/unit/transition-lock.test.js

### TC-S01-092 — Replay determinístico
- **Dado** a semente [9,9,9,9] e a mesma estratégia
- **Quando** a batalha roda duas vezes
- **Então** linhas e escolhas idênticas (fora o carimbo de tempo)
- **Entrada:** 2 execuções
- **Esperado:** iguais
- **Automação:** tests/integration/battle-format.test.js

### TC-S01-094 — Log JSON por batalha
- **Dado** um save novo e o backend local
- **Quando** uma batalha é jogada até o fim
- **Então** o log tem v, formato, simFormat, semente, escolhas, |win|, resultado, é JSON puro e o HP nunca sai de [0,max]
- **Entrada:** Torchic × Wurmple
- **Esperado:** log completo
- **Automação:** tests/integration/engine-log.test.js
