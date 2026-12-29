# US-029 — Mapa do código (referência rápida)

**Como** desenvolvedor (ou o Claude), **quero** um mapa com cada arquivo, suas funções e dependências, **para** achar e editar código sem abrir tudo.

- Gerador: `tools/codemap.mjs` (sem dependências) → `docs/CODEMAP.md`
- Roda sozinho antes de `npm test` (pretest) e por `npm run codemap`

### TC-S04-112 — Extração por arquivo
- **Dado** um arquivo com exports, funções, classe e objeto com métodos
- **Quando** o codemap analisa o arquivo
- **Então** lista cada nome com a linha certa, a descrição do comentário de topo e os imports
- **Automação:** tests/unit/codemap.test.js

### TC-S04-113 — Mapa do projeto inteiro
- **Dado** o monorepo com pacotes `@aventura/*`
- **Quando** o mapa é gerado
- **Então** imports como `@aventura/core/state/index.js` viram o arquivo certo, cada arquivo mostra "usado por" e nada de node_modules/dist entra
- **Automação:** tests/unit/codemap.test.js
