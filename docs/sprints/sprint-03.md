# Sprint 3 — Batalha 3D

Branch: `sprint-01-refatoracao` · Versão: 0.4.0 · Data: 2026-12-27

## Roadmap (ordem aprovada pelo [PO])
| Sprint | Tema | Status |
|---|---|---|
| 1 | Base: pacotes, formato por save, JSON/mods, resolução, sprites locais | feita (0.2.0) |
| 2 | Telas que faltavam: PC, ajustar, desfazer formato, 3 saves, rever batalhas, e2e automático | feita (0.3.0) |
| 3 | Batalha 3D (WebGL próprio, sem dependência nova), fallback 2D sempre | **feita (0.4.0)** |
| 4 | Estabilidade e acabamento: tudo o que já existe perfeitamente jogável | próxima |
| 5 | Conteúdo: mapas, treinadores, história, loja, mod de exemplo | depois |

## Histórias e aceite
| US | Título | BDD |
|---|---|---|
| US-016 | Batalha em palco 3D com Pokémon animados | `tests/scrum/sprint-03/US-016-BDD.md` |

## Onde fica cada coisa
- `packages/battle-3d/src/webgl/` — `math.js`, `gif.js` (decodificador), `glb.js` (leitor + gerador de teste), `stage3d.js` (palco).
- `packages/battle-3d/src/2d/view3d.js` — liga o palco à cena Phaser (textura, proxies, fallback).
- `packages/battle-3d/src/stage.js` — decide .glb > GIF animado > 2D.
- `tools/assets/import-local-models.mjs` (`npm run assets:models`), `tools/assets/make-test-glb.mjs`.
- QA no navegador: `window.__battle.view3d` (`.active`, `.stage.stats`, `.stage.mons`).
