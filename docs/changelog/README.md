# Versionamento

O projeto usa **SemVer** (`MAJOR.MINOR.PATCH`). Antes da 1.0:
- **MINOR** (0.**7**.0) = sprint ou recurso novo;
- **PATCH** (0.7.**1**) = ajuste ou recurso pequeno.

## Onde a versão fica registrada
A cada versão, estes registros precisam bater:

| Onde | O quê |
|---|---|
| `package.json` → `version` | versão atual |
| `docs/changelog/VERSION.json` | `current`, `previous` e a lista `releases` |
| `docs/changelog/releases/vX.Y.Z.md` | o que mudou (notas da versão) |
| `docs/changelog/diffs/vA-to-vB.json` | arquivos adicionados, alterados e removidos |
| `docs/changelog/decisions/ADR-*.md` | decisões de arquitetura da versão |
| **tag git `vX.Y.Z`** | aponta para o commit da versão, também no GitHub |

## Branches
- `main`: sempre a versão mais nova que já passou nos testes.
- `sprint-01-refatoracao`: onde o trabalho é feito. Quando uma versão fecha (testes, check:data e e2e passando),
  a `main` avança para o mesmo commit, cria-se a tag `vX.Y.Z` e tudo é enviado (`git push origin main sprint-01-refatoracao --tags`).

## Tags existentes
| Tag | Commit | Resumo |
|---|---|---|
| v0.1.0 | 76f12f1 | base do jogo (Phaser + Showdown) |
| v0.2.0 | 79b8251 | Sprint 1: monorepo, dados JSON/mods, sprites gen3 locais |
| v0.3.0 | 2a447b3 | Sprint 2: PC, 3 saves, replay, e2e |
| v0.4.0 | 14eb316 | Sprint 3: batalha 3D |
| v0.5.0 | 7628609 | Sprint 4: seed da run, rota de teste |
| v0.5.1 | 4216c1e | falas em dialogs.json |
| v0.6.0 | cdc9b88 | editor visual |
| v0.7.0 | 7be815d | admin de jogadores |
| v0.7.1 | debf0a4 | controle nativo; celular desligado |
| v0.7.2 | 73c72fc | Pokémon nítidos na batalha 3D (palco na resolução real) |
| v0.7.3 | 3df95a6 | resoluções até 1920x1280; visual dos Pokémon (gen1..gen5, 3D) |
| v0.8.0 | fa2bd7d | mapa e personagens no estilo "vila aconchegante" (ADR-0014) |
| v0.8.1 | ba45d2a | velocidade 1x..16x pela barra do RetroHub |
| v0.8.2 | 71a94dc | gráficos com o dobro de detalhe: tiles 32x32, personagens 32x64 (ADR-0015) |
| v0.8.3 | 8d27aa1 | direção de arte: tela 480x270 pixel-perfect, 16x16/16x32, Y-sorting, sombras, luz do dia, arte externa (ADR-0016) |
| v0.8.4 | (este commit) | use a sua própria arte: guia docs/ARTE.md, `npm run art:modelos`, troca de família inteira |
