# Sprint 2 — Telas que faltavam

Branch: `sprint-01-refatoracao` · Versão: 0.3.0 · Data: 2026-12-27

## Roadmap (ordem aprovada pelo [PO])
| Sprint | Tema | Status |
|---|---|---|
| 1 | Base: pacotes, formato por save, JSON/mods, resolução, sprites locais | feita (0.2.0) |
| 2 | Telas que faltavam: PC, ajustar, desfazer formato, 3 saves, rever batalhas, e2e automático | **feita (0.3.0)** |
| 3 | Batalha 3D (WebGL próprio, sem dependência nova), fallback 2D sempre | próxima |
| 4 | Estabilidade e acabamento: tudo o que já existe perfeitamente jogável | depois da 3 |
| 5 | Conteúdo: mapas, treinadores, história, loja, mod de exemplo | depois |

## Histórias e aceite
| US | Título | BDD |
|---|---|---|
| US-010 | PC Box: guardar e sacar | `tests/scrum/sprint-02/US-010-BDD.md` |
| US-011 | Ajustar Pokémon às regras do save | US-011 |
| US-012 | Desfazer a troca de formato | US-012 |
| US-013 | Três saves no título | US-013 |
| US-014 | Rever batalhas (replay) | US-014 |
| US-015 | Teste no navegador automático | US-015 |

## Onde fica cada coisa
- Menu Start: POKÉMON (AJUSTAR) · **PC** · BOLSA · JOGADOR (A: últimas batalhas) · SALVAR · OPÇÕES (FORMATO: A desfaz a última troca).
- Título: CONTINUAR → escolhe o save · NOVO JOGO → escolhe onde salvar.
- Código: `apps/web/src/ui/menus/{pc,adjust,slots,battlelogs}.js`, `packages/core/src/battle/{replay,replay-text}.js`,
  `state.{depositMon,withdrawMon,adjustMon,restoreBackup,undoableFormatChange,backupSlot,latestSlot,hasAnySave}`,
  `FormatPolicyEngine.suggestAdjustment`.

## Comandos novos
```
npm run replay -- <log.json> [--verbose]   # reexecuta logs de batalha e confere
npm run test:e2e                           # agora joga o vertical slice pelos botões (E2E_SLICE_ONLY=1 só ele)
```

## Pendente de decisão do [PO]
- AG com mecânica da Gen 9 (atual) ou Gen 3 (ADR-0006 / DEBT-004). Mantido Gen 9 até a decisão.
