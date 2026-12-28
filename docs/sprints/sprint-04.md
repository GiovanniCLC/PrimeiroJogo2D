# Sprint 4 — Estabilidade, seed da run e rota de teste

Branch: `sprint-01-refatoracao` · Versão: 0.5.0 · Data: 2026-12-27

## Roadmap (ordem aprovada pelo [PO])
| Sprint | Tema | Status |
|---|---|---|
| 1 | Base: pacotes, formato por save, JSON/mods, resolução, sprites locais | feita (0.2.0) |
| 2 | Telas que faltavam | feita (0.3.0) |
| 3 | Batalha 3D (WebGL próprio) | feita (0.4.0) |
| 4 | Estabilidade e acabamento + seed da run + rota de teste reprodutível | **feita (0.5.0)** |
| 5 | Conteúdo: mapas, treinadores, história, loja, mod de exemplo (agora feito pelo editor) | próxima (aguarda o [PO]) — versão 0.9.0 (a 0.8.0 foi o visual novo, US-025) |

## Histórias e aceite
| US | Título | BDD |
|---|---|---|
| US-017 | Seed da run: aleatória ou fixa | `tests/scrum/sprint-04/US-017-BDD.md` |
| US-018 | Rota padrão de teste automatizado | `tests/scrum/sprint-04/US-018-BDD.md` |
| US-019 | Acabamento: textos e 1ª batalha mais rápida | `tests/scrum/sprint-04/US-019-BDD.md` |
| US-020 | Falas num arquivo próprio (v0.5.1) | `tests/scrum/sprint-04/US-020-BDD.md` |
| US-021 | Editor visual de mapas/NPCs/falas/personagens (v0.6.0) | `tests/scrum/sprint-04/US-021-BDD.md` |
| US-022 | Tela admin de jogadores, como a do PokeRogue (v0.7.0) | `tests/scrum/sprint-04/US-022-BDD.md` |
| US-023 | Jogar com controle nativo; celular desligado por enquanto (v0.7.1) | `tests/scrum/sprint-04/US-023-BDD.md` |
| US-024 | Resoluções até 1920x1280 e escolha do visual dos Pokémon (gen1..gen5, 3D) (v0.7.3) | `tests/scrum/sprint-04/US-024-BDD.md` |
| US-025 | Mapa e personagens no estilo "vila aconchegante" (bordas automáticas, 16x32, Vila Aurora nova) (v0.8.0) | `tests/scrum/sprint-04/US-025-BDD.md` |
| US-026 | Velocidade do jogo pela barra do RetroHub (1x/2x/4x/8x/16x) (v0.8.1) | `tests/scrum/sprint-04/US-026-BDD.md` |
| US-027 | Gráficos com o dobro de detalhe: tiles 32x32 e personagens 32x64, mesma jogabilidade (v0.8.2) | `tests/scrum/sprint-04/US-027-BDD.md` |
| US-028 | Direção de arte: tela 480x270 pixel-perfect, 16x16/16x32, Y-sorting, sombras, luz do dia, arte externa com fallback (v0.8.3) | `tests/scrum/sprint-04/US-028-BDD.md` |

## Onde fica cada coisa
- `packages/core/src/run/seed.js` · `apps/web/src/ui/menus/seed.js` (Título > SEED)
- `packages/data-json/vanilla/maps/rota_teste.json` · `apps/web/src/testroute/{index,script}.js`
- `tests/e2e/golden/` · `docs/testing/ROTA-TESTE.md` (reprodução passo a passo)
