# Equipe de desenvolvimento (8 agentes + produtor)

| # | Papel | Responsabilidade | Entrega principal |
|---|---|---|---|
| 1 | Engine / Infra / QA automatizado | Servidor Node (estático + WebSocket na mesma porta), motor de batalha com 2 backends (servidor Showdown e @pkmn/sim no navegador), HP persistente, scripts, testes e2e | `npm start`, `src/engine`, `tests/` |
| 2 | Mobile / Input / UI shell | Controles touch estilo GBA (D-pad, A, B, L, R, Start, Select), layout retrato/paisagem, tela cheia, PWA, gamepad, teclado | `src/input.js`, `src/ui/touch.js`, `index.html` |
| 3 | Gameplay do mundo | Overworld: NPCs, diálogos, warps entre mapas, placas, treinadores com linha de visão, cura | `Overworld.js`, `dialog.js`, `src/world/` |
| 4 | Gameplay de batalha | Batalha: bolsa, captura, treinadores, EXP/level-up, animações, troca | `Battle.js`, `src/battle/` |
| 5 | Sistemas / Menus | Estado do jogo, save/load, tela de título, escolha do inicial, menu Start (Pokémon, Bolsa, Salvar, Opções) | `src/state/`, `Title.js`, `Menu.js` |
| 6 | Arte (pixel art) | Tileset, sprites de personagens animados, UI, ícones — gerados por script, originais | `Boot.js`, `public/assets/`, `tools/art/` |
| 7 | Áudio | Músicas chiptune e efeitos sonoros sintetizados com WebAudio | `src/audio.js` |
| 8 | Level design / Roteiro | Mapas, encontros, espécies, itens, falas em PT-BR | `src/maps/`, `src/data/` |
| — | Produtor (Claude) | Contrato, integração, QA final em desktop e mobile, entrega | `docs/` |

## Tags do Prompt Mestre (a partir da Sprint 1)
| Tag | Papel | Onde atua |
|---|---|---|
| [PO] | Dono do produto: escopo, aceite, aprovação de sprint | `docs/sprints/` |
| [GD] | Game design: formatos, AG, regras de spawn/NPC | `packages/core/src/format/` |
| [ARCH] | Arquitetura e ADRs | `docs/changelog/decisions/` |
| [DEV-CORE] | Motor headless: engine, save, RNG, formato | `packages/core/` |
| [DEV-2D] | Overworld, câmera e escala de render | `packages/overworld-2d/`, `apps/web/` |
| [DEV-3D] | Batalha 3D e fallback 2D | `packages/battle-3d/` |
| [ASSET] | Dados JSON, sprites, modelos, mods | `packages/data-json/`, `apps/web/public/assets/`, `mods/` |
| [QA] | Testes, BDD, regressão | `tests/` |
| [DEVOPS] | Build, scripts, lock do Showdown | `package.json`, `scripts/`, `vendor/` |
| [SEC] | Validação de entradas (formato, seed, mods) | `server/`, `packages/core/src/engine/core.js` |
