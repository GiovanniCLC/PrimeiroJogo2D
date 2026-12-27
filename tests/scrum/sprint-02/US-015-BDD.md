# US-015 — Teste no navegador automático

**História:** Como QA, quero um teste no navegador que rode sozinho, para pegar quebras de jogabilidade sem testar à mão.

**Critérios de aceite ([PO]):**
- `npm run test:e2e` sobe um servidor próprio, abre o Chrome/Edge headless e joga: título → novo jogo → mundo → batalha → fuga, PC e resolução.
- Falha com código ≠ 0 e salva prints.

## Casos (Dado/Quando/Então)

### TC-S02-050 — Vertical slice automático
- **Dado** o build atual
- **Quando** rodo npm run test:e2e
- **Então** todas as etapas passam
- **Entrada:** navegador headless
- **Esperado:** código 0
- **Automação:** e2e (tests/e2e/e2e.mjs)
