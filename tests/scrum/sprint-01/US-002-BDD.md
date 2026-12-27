# US-002 — Monorepo com motor headless

**História:** Como mantenedor (humano ou IA), quero o motor separado da apresentação, para testar regras sem navegador e trocar renderers sem mexer na lógica.

**Critérios de aceite ([PO]):**
- Pastas `packages/core`, `packages/overworld-2d`, `packages/battle-3d`, `packages/data-json`, `mods/*`, `apps/web`.
- `packages/core` sem DOM/Canvas/Phaser/Three.js.
- Renderers e core não importam do app.
- Nenhum `// TODO` sem item no DEBT.md.

## Casos (Dado/Quando/Então)

### TC-S01-102 — Core headless
- **Dado** o código de packages/core/src
- **Quando** o teste varre os imports e usos
- **Então** não há phaser, three, document, window.*, canvas nem dependência de renderer
- **Entrada:** packages/core/src/**/*.js
- **Esperado:** nenhuma violação
- **Automação:** tests/regression/architecture.test.js

### TC-S01-103 — Pacotes não dependem do app
- **Dado** os pacotes em packages/*
- **Quando** o teste procura imports de apps/web
- **Então** nenhum pacote importa o app
- **Entrada:** packages/**
- **Esperado:** nenhuma violação
- **Automação:** tests/regression/architecture.test.js

### TC-S01-104 — Sem TODO silencioso
- **Dado** o código de apps, packages, server, scripts e tools
- **Quando** o teste procura TODO/FIXME/XXX
- **Então** cada um cita um DEBT-NNN existente em DEBT.md
- **Entrada:** código-fonte
- **Esperado:** nenhum TODO órfão
- **Automação:** tests/regression/architecture.test.js
