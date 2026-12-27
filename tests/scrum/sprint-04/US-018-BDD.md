# US-018 — Rota padrão de teste automatizado

**História:** Como [QA], quero uma rota fixa que abre por URL e um roteiro padrão, para provar automaticamente que o jogo é reproduzível e detectar qualquer mudança de comportamento.

**Critérios de aceite ([PO]):**
- `?teste` abre a Rota de Teste numa run isolada (slot save-9), com seed padrão 20261227 ou `&seed=N`.
- A rota cobre: placa, conversa, item, cura, treinador com visão, grama com encontros.
- O roteiro padrão gera um trace (posições, batalhas com hash do protocolo, estado final e RNG).
- Mesma seed = mesmo trace; 2D x 3D não muda nada; o trace bate com o golden versionado.
- Guia de reprodução em `docs/testing/ROTA-TESTE.md`.

## Casos (Dado/Quando/Então)

### TC-S04-020 — Roteiro cabe no mapa
- **Dado** o mapa rota_teste e o roteiro padrão
- **Quando** simulo os passos sem navegador
- **Então** nenhum passo bate em parede/NPC e todo A fala com alguém
- **Entrada:** DEFAULT_SCRIPT + rota_teste.json
- **Esperado:** sem colisões; grama ≥ 20 tiles
- **Automação:** tests/unit/seed.test.js

### TC-S04-021 — Mesma seed, mesmo trace
- **Dado** dois navegadores limpos com `?teste&seed=20261227&engine=local`
- **Quando** rodo o roteiro padrão nos dois
- **Então** os traces são idênticos
- **Entrada:** npm run test:rota
- **Esperado:** "mesma seed => trace idêntico"
- **Automação:** e2e (tests/e2e/e2e.mjs --only=rota)

### TC-S04-022 — 3D não muda a lógica
- **Dado** a mesma seed com `&3d=0`
- **Quando** rodo o roteiro
- **Então** o trace é idêntico ao da batalha 3D
- **Entrada:** npm run test:rota
- **Esperado:** "batalha 2D x 3D não muda a run"
- **Automação:** e2e (tests/e2e/e2e.mjs --only=rota)

### TC-S04-023 — Seed diferente, run diferente
- **Dado** a seed 42
- **Quando** rodo o roteiro
- **Então** o estado final do RNG é diferente
- **Entrada:** npm run test:rota
- **Esperado:** "seed diferente => run diferente"
- **Automação:** e2e (tests/e2e/e2e.mjs --only=rota)

### TC-S04-024 — Golden
- **Dado** `tests/e2e/golden/rota-teste.seed-20261227.local.json`
- **Quando** rodo o roteiro
- **Então** o trace é igual ao golden (diferença mostra o 1º campo que mudou)
- **Entrada:** npm run test:rota (regravar: `-- --update`)
- **Esperado:** "trace igual ao golden"
- **Automação:** e2e (tests/e2e/e2e.mjs --only=rota)
