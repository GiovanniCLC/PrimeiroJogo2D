# DEBT.md — dívida técnica registrada

Regra do projeto: nada de `// TODO` silencioso. Todo TODO no código cita um item daqui (`DEBT-NNN`),
e o teste `tests/regression/architecture.test.js` (TC-S01-104) falha se aparecer um TODO órfão.

| ID | Área | Descrição | Impacto | Sprint sugerida |
|---|---|---|---|---|
| DEBT-001 | [DEV-3D] | Não há renderer 3D: Three.js não está instalado e `packages/battle-3d` sempre cai no sprite 2D (o contrato `BattleStage`, o `dispose()` e a recuperação de contexto WebGL já existem e têm teste). | Batalha continua 2D | 2 |
| DEBT-002 | [DEV-2D] | O core suporta `save-1..save-3`, mas a tela de título só usa `save-1` (sem seletor de slot). | Formato "por save" só aparece de verdade com mais de um slot | 2 |
| DEBT-003 | [ASSET] | ~~Sprites fora do repositório~~ **Resolvido:** o dono do projeto pediu para usar a cópia local do repositório de sprites do Showdown; `npm run assets:sprites` copia 419 sprites gen3 (frente e costas) para `apps/web/public/assets/sprites/`. Falta: shiny e formas fêmea alternativas. | — | resolvido |
| DEBT-004 | [GD] | AG agora simula com mecânicas da Gen 9 (antes `gen3customgame`). Movesets/learnsets dos dados continuam os da Gen 3; balanceamento não foi revisado. | Dano/efeitos diferentes da Gen 3 | 2 |
| DEBT-005 | [DEV-2D] | Mons `NEEDS_ADJUSTMENT`/`RESTRICTED` só são marcados (selo na tela POKÉMON). Falta tela para corrigir golpes e uma UI de PC Box (ver/sacar). | Jogador não corrige pelo jogo | 2 |
| DEBT-006 | [QA] | E2E automatizado: `tests/e2e/e2e.mjs` (playwright-core) é o script antigo; não cobre resolução/formato e não roda em CI. Na Sprint 1 o vertical slice foi verificado no navegador manualmente (TC-S01-005, TC-S01-110). | Regressão visual depende de teste manual | 2 |
| DEBT-007 | [QA] | Logs de batalha são gravados (`aventura-battlelogs-v1`, últimos 10), mas não existe "player" de replay no app nem ferramenta CLI que reexecute um log. | Replay só via teste | 3 |
| DEBT-008 | [DEVOPS] | O chunk do `@pkmn/sim` tem ~6,6 MB (aviso de `eval` do próprio pacote). Falta pré-carregar em segundo plano e/ou dividir. | Primeira batalha offline demora a abrir em rede lenta | 3 |
| DEBT-009 | [DEV-2D] | Mapas de QA (`tests/fixtures/testmaps.js`) ainda são JS e só entram via `window.__ow.registerMaps`. | Baixo | 3 |
| DEBT-010 | [SEC] | O servidor aceita qualquer formato que exista no Showdown travado (não só a lista `FORMATS`). Formato inválido cai no padrão (TC-S01-093). | Baixo (servidor local) | 3 |
| DEBT-011 | [ASSET] | Mods só sobrescrevem dados (`override.json`). Sprites/modelos vindos de mods ainda não são suportados. | Baixo | 3 |
