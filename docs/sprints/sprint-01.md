# Sprint 1 — Fundação (refatoração em pacotes)

Branch: `sprint-01-refatoracao` · Versão: 0.2.0 · Data: 2026-12-27

## Objetivo [PO]
Reorganizar o jogo nos pacotes do Prompt Mestre **sem perder o que já funciona** (título → mundo → batalha),
e já deixar prontos: formato por save (padrão AG), dados em JSON + mods, replay/invariantes e opção de resolução.

## Histórias e aceite
| US | Título | Aceite (resumo) | BDD |
|---|---|---|---|
| US-001 | Resolução de render | AUTO/1x–6x em Opções, salvo no settings; caixa de diálogo e banner fixos na tela; texto nítido | `tests/scrum/sprint-01/US-001-BDD.md` |
| US-002 | Monorepo + core headless | `packages/core` não importa Phaser nem DOM; apps/web só junta pacotes | US-002 |
| US-003 | JSON + mods | base-showdown → vanilla → mods/override, validado no boot; mod inválido é ignorado com aviso | US-003 |
| US-004 | Formato por save | padrão `gen9anythinggoes`; troca só no save atual; backup + auditoria LEGAL/RESTRITO/AJUSTAR; nada apagado | US-004 |
| US-005 | Save/PC/invariantes | HP em [0,maxHP]; party cheia → PC; `migrateSave` v1→v2 | US-005 |
| US-006 | Replay/RNG/trava | RNG do mundo ≠ RNG da batalha; mesmo seed = mesma batalha; log JSON; trava 2D↔3D | US-006 |
| US-007 | 3D com fallback | `.glb` ausente/sem WebGL/contexto perdido → sprite 2D; `dispose()` idempotente | US-007 |
| US-008 | Showdown travado | `vendor/showdown.lock.json` bate com o instalado; todo TC rastreável | US-008 |
| US-009 | Vertical slice + RetroHub | jogo jogável; `npm start` honra PORT/HOST | US-009 |

## Equipe (tags)
[PO] escopo e aceite · [GD] regras de formato/AG · [ARCH] monorepo e ADRs · [DEV-CORE] core, formato, save, RNG ·
[DEV-2D] overworld e câmera/resolução · [DEV-3D] BattleStage/fallback · [ASSET] dados JSON, sprites, mods ·
[QA] testes e BDD · [DEVOPS] scripts, build, lock · [SEC] validação de formato/seed no servidor, mods sem código.

## Árvore
```
apps/web/            index.html, public/, src/main.js, mods.js, scenes/(Boot,Title,Menu), ui/
packages/core/       src/{engine,battle,format,showdown,state,data}, rng.js, services.js, constants.js
packages/overworld-2d/ src/Overworld.js, dialog.js, tiles.js, logical-camera.js, render-scale.js
packages/battle-3d/  src/stage.js (3D + fallback), src/2d/ (BattleScene e UI de batalha)
packages/data-json/  base-showdown/, vanilla/(maps,*.json), schemas/, src/
mods/                exemplo/ (manifest.json + override.json, desligado)
server/              server.js (estático + WS), session.js, test-battle.js
vendor/              showdown.lock.json
tests/               unit/ integration/ regression/ e2e/ scrum/sprint-01/ fixtures/
docs/                changelog/{VERSION.json,releases,diffs,decisions}, sprints/, CONTRACT.md, TEAM.md
tools/data/          extract-showdown.mjs, validate.mjs
```

## Fluxo
`Boot` (carrega assets + manifests) → `Title` (novo jogo/continuar; carrega o validador do formato) →
`Overworld` (RNG do mundo, spawns filtrados pelo formato) → trava de transição → `Battle`
(regras do formato, seed do RNG de batalha, log JSON, BattleStage escolhe 3D ou sprite) → fim: log salvo,
invariantes checados, save → volta ao `Overworld` e solta a trava.

## Comandos
```
npm install
npm start              # builda se preciso e sobe tudo em http://localhost:3001 (PORT/HOST)
npm run dev            # servidor + vite com hot reload (5173)
npm run build
npm test               # unit + integration + regression
npm run test:battle    # batalha completa no Showdown (Node)
npm run check:data     # valida JSON + mods
npm run check:lock     # confere vendor/showdown.lock.json
npm run test:e2e       # navegador headless (Chrome/Edge)
```

## Fora da Sprint 1 (vai para o DEBT.md)
Renderer 3D de verdade (DEBT-001), escolha de slot na tela (DEBT-002), sprites locais (DEBT-003, precisa de aprovação),
UI de AJUSTAR e do PC (DEBT-005), e2e automático completo (DEBT-006), player de replay (DEBT-007).

## Proposta da Sprint 2 (aguarda aprovação)
1. [DEV-CORE][DEV-2D] Tela do PC Box + tela de ajuste para mons "AJUSTAR" (com desfazer pelo backup).
2. [DEV-CORE] Seleção de slot (3 saves) no título.
3. [DEV-3D] Primeiro renderer 3D (three.js) atrás do `BattleStage`, com 1–2 modelos de teste e fallback mantido.
4. [QA] Player de replay a partir do log JSON + e2e automatizado no CI local.
5. [ASSET] Se aprovado, baixar e travar sprites gen3 em `apps/web/public/assets/sprites` (offline de verdade).
6. [GD][PO] Decidir se AG usa mecânica Gen 9 (hoje) ou Gen 3.
