# US-019 — Acabamento: textos e primeira batalha mais rápida

**História:** Como jogador, quero textos corretos em português e a primeira batalha sem espera longa.

**Critérios de aceite ([PO]):**
- "de" + artigo vira contração ("Ataque do Zigzagoon selvagem", nunca "de o").
- O simulador é preparado em segundo plano enquanto o jogador anda (DEBT-008).
- O primeiro Start depois de carregar um save abre o menu.

## Casos (Dado/Quando/Então)

### TC-S04-001 — Contração "do/de"
- **Dado** eventos de boost e de erro de ataque do inimigo e do jogador
- **Quando** gero o texto
- **Então** sai "do Zigzagoon selvagem" / "de Torchic"
- **Entrada:** textFor(...)
- **Esperado:** nenhum "de o"
- **Automação:** tests/unit/polish.test.js

### TC-S04-002 — 1º Start depois do CONTINUAR
- **Dado** um save carregado pelo título
- **Quando** aperto Start uma vez com o mundo pronto
- **Então** o menu abre
- **Entrada:** vertical slice
- **Esperado:** cena Menu ativa
- **Automação:** e2e (tests/e2e/e2e.mjs)

### TC-S04-003 — Simulador aquecido
- **Dado** o motor sem conexão
- **Quando** chamo engine.warmup() duas vezes
- **Então** a mesma promessa conecta (ws ou local) sem rejeitar
- **Entrada:** engine.warmup()
- **Esperado:** modo 'ws' ou 'local'
- **Automação:** tests/unit/polish.test.js
