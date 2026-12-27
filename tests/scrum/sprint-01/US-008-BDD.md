# US-008 — Showdown travado e rastreabilidade

**História:** Como [SEC]/[QA], quero que a versão do Showdown não mude em silêncio.

**Critérios de aceite ([PO]):**
- `vendor/showdown.lock.json` fixa versão, URL e integrity dos pacotes.
- package.json sem `^` para o Showdown.
- Snapshot base-showdown gerado da versão travada.
- Todo caso BDD tem teste ou está marcado manual/e2e.

## Casos (Dado/Quando/Então)

### TC-S01-100 — Instalado = lock
- **Dado** pokemon-showdown e @pkmn/sim instalados
- **Quando** o teste compara com o lock
- **Então** versão, package.json e integrity batem
- **Entrada:** node_modules
- **Esperado:** iguais
- **Automação:** tests/regression/showdown-lock.test.js

### TC-S01-101 — Snapshot da versão travada
- **Dado** base-showdown/species.json
- **Quando** o teste lê _meta.version
- **Então** é a versão do lock
- **Entrada:** 0.11.11
- **Esperado:** 0.11.11
- **Automação:** tests/regression/showdown-lock.test.js

### TC-S01-105 — Rastreabilidade BDD
- **Dado** os arquivos tests/scrum/sprint-01/*.md
- **Quando** o teste coleta os IDs
- **Então** IDs únicos e cada um citado num teste (ou manual/e2e)
- **Entrada:** IDs TC-S01-*
- **Esperado:** nenhum faltando
- **Automação:** tests/regression/bdd-traceability.test.js
