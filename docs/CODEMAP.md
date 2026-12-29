# Mapa do código: gba-base

> Gerado por `tools/codemap.mjs`. **Não edite à mão**: rode o gerador de novo depois de criar/renomear/mover arquivos ou funções.
> 142 arquivos de código, 16244 linhas. Formato: `nome:linha`. "usa" = imports internos; "usado por" = quem importa este arquivo.

**Projeto:** Aventura GBA: overworld 2D + batalhas (Pokémon Showdown). Monorepo offline-first.

## Pacotes do workspace

- `@aventura/battle-3d` → `packages/battle-3d/` (exports: ./*→./src/*)
- `@aventura/core` → `packages/core/` (exports: ./*→./src/*)
- `@aventura/data-json` → `packages/data-json/` (exports: .→./src/index.js, ./*→./*)
- `@aventura/overworld-2d` → `packages/overworld-2d/` (exports: ./*→./src/*)
- `@aventura/web` → `apps/web/` (exports: )

## Comandos (npm run ...)

- `dev`: `concurrently -n server,client -c blue,green "npm:server" "npm:client"`
- `client`: `vite --host`
- `server`: `node server/server.js`
- `start`: `node scripts/start.js`
- `build`: `vite build`
- `preview`: `vite preview --host`
- `pretest`: `node tools/codemap.mjs`
- `test`: `node --test "tests/unit/**/*.test.js" "tests/integration/**/*.test.js" "tests/regression/**/*.test.js"`
- `test:unit`: `node --test "tests/unit/**/*.test.js"`
- `test:integration`: `node --test "tests/integration/**/*.test.js"`
- `test:regression`: `node --test "tests/regression/**/*.test.js"`
- `test:battle`: `node server/test-battle.js`
- `test:e2e`: `node tests/e2e/e2e.mjs`
- `check:data`: `node tools/data/validate.mjs`
- `check:lock`: `node --test tests/regression/showdown-lock.test.js`
- `data:extract`: `node tools/data/extract-showdown.mjs`
- `art`: `node tools/art/generate.mjs`
- `art:modelos`: `node tools/art/generate.mjs --modelos`
- `assets:sprites`: `node tools/assets/import-local-sprites.mjs`
- `replay`: `node tools/battle/replay.mjs`
- `assets:models`: `node tools/assets/import-local-models.mjs`
- `test:rota`: `node tests/e2e/e2e.mjs --only=rota`
- `data:maps`: `node tools/data/maps-module.mjs`
- `editor`: `node scripts/start.js`
- `codemap`: `node tools/codemap.mjs`

## Pastas

| pasta | arquivos | linhas |
|---|---|---|
| `apps/web/` | 2 | 45 |
| `apps/web/public/` | 1 | 50 |
| `apps/web/src/` | 31 | 4932 |
| `packages/battle-3d/src/` | 12 | 2650 |
| `packages/core/src/` | 30 | 2189 |
| `packages/data-json/src/` | 3 | 139 |
| `packages/overworld-2d/src/` | 8 | 1275 |
| `scripts/` | 1 | 42 |
| `server/` | 5 | 546 |
| `tests/e2e/` | 1 | 382 |
| `tests/fixtures/` | 1 | 44 |
| `tests/` | 1 | 16 |
| `tests/integration/` | 4 | 333 |
| `tests/regression/` | 3 | 122 |
| `tests/unit/` | 25 | 1591 |
| `tools/art/` | 1 | 94 |
| `tools/art/lib/` | 3 | 794 |
| `tools/assets/` | 3 | 180 |
| `tools/battle/` | 1 | 24 |
| `tools/` | 1 | 338 |
| `tools/data/` | 4 | 424 |
| `./` | 1 | 34 |

## Arquivos de dados

- `apps/web/public/assets/characters/`: npc_boy.json (3KB), npc_girl.json (3KB), npc_nurse.json (3KB), npc_oldman.json (3KB), npc_trainer.json (3KB), player.json (3KB), player_girl.json (3KB)
- `apps/web/public/assets/custom/`: custom.json (1KB)
- `apps/web/public/assets/`: manifest.json (2KB), objects.json (1KB), tiles.json (70KB), ui.json (1KB)
- `apps/web/public/assets/models/`: manifest.json (1KB)
- `apps/web/public/assets/sprites/`: manifest.json (17KB)
- `docs/changelog/`: VERSION.json (3KB)
- `docs/changelog/diffs/`: v0.1.0-to-v0.2.0.json (13KB), v0.2.0-to-v0.3.0.json (2KB), v0.3.0-to-v0.4.0.json (1KB), v0.4.0-to-v0.5.0.json (1KB), v0.5.0-to-v0.5.1.json (1KB), v0.5.1-to-v0.6.0.json (1KB), v0.6.0-to-v0.7.0.json (1KB), v0.7.0-to-v0.7.1.json (1KB), v0.7.1-to-v0.7.2.json (1KB), v0.7.2-to-v0.7.3.json (2KB), v0.7.3-to-v0.8.0.json (2KB), v0.8.0-to-v0.8.1.json (1KB), v0.8.1-to-v0.8.2.json (2KB), v0.8.2-to-v0.8.3.json (2KB), v0.8.3-to-v0.8.4.json (1KB)
- `mods/exemplo/`: manifest.json (1KB), override.json (1KB)
- `packages/data-json/base-showdown/`: species.json (87KB)
- `packages/data-json/schemas/`: dialogs.schema.json (2KB), encounters.schema.json (1KB), items.schema.json (1KB), map.schema.json (5KB), mod-manifest.schema.json (1KB), mod-override.schema.json (1KB), model-manifest.schema.json (1KB), save.schema.json (5KB), species.schema.json (2KB), tiles.schema.json (2KB)
- `packages/data-json/vanilla/`: dialogs.json (10KB), encounters.json (3KB), items.json (1KB), species.json (18KB), tiles.json (3KB)
- `packages/data-json/vanilla/maps/`: bosque.json (4KB), casa_jogador.json (1KB), casa_vizinha.json (1KB), caverna.json (2KB), centro_cura.json (1KB), index.json (1KB), lab.json (1KB), rota1.json (3KB), rota_teste.json (2KB), vila_aurora.json (3KB)
- `tests/e2e/golden/`: rota-teste.seed-20261227.local.json (3KB)
- `tests/fixtures/`: save-v1.json (1KB)

## Arquivos

### apps/web/

- **`apps/web/editor.html`** (14) — página "Editor — Aventura GBA"
- **`apps/web/index.html`** (31) — página "Aventura GBA"

### apps/web/public/

- **`apps/web/public/sw.js`** (50) — Service worker simples do "Aventura GBA". - HTML/navegação: network-first (cai no cache se offline)
  - funções: put:22

### apps/web/src/

- **`apps/web/src/audio.js`** (217) — Áudio do jogo: motor chiptune 100% sintetizado em WebAudio (sem arquivos). API pública (contrato): unlock, playMusic, stopMusic, sfx, setVolume, setMuted, muted (+ getVolume).
  - exporta: audio:216
  - funções: clamp01:13, level:14, buildGraph:17
  - classe AudioEngine:40 — muted:64, getVolume:66, currentTrack:67, _save:69, _applyGain:72, unlock:80, playMusic:102, stopMusic:109, sfx:114, setVolume:135, setMuted:141, _startTrack:148, _tick:161, _startTimer:172, _stopTimer:175, _onVisibility:178, _names:190, _trackInfo:191, _offline:192, _render:198, _renderSfx:206
  - usa: `apps/web/src/audio/synth.js`, `apps/web/src/audio/tracks.js`, `apps/web/src/audio/player.js`, `apps/web/src/audio/sfx.js`
  - usado por: `apps/web/src/input.js`, `apps/web/src/main.js`, `apps/web/src/scenes/Title.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/touch.js`
- **`apps/web/src/audio/player.js`** (84) — Agendador de música com lookahead. Funciona em AudioContext real e OfflineAudioContext.
  - exporta: MusicPlayer:6
  - classe MusicPlayer:6 — start:23, pump:32, _scheduleStep:46, fadeOut:70
  - usa: `apps/web/src/audio/synth.js`
  - usado por: `apps/web/src/audio.js`
- **`apps/web/src/audio/sfx.js`** (115) — Efeitos sonoros sintetizados. Cada função: (E, t) => duração em segundos (até o fim do release). Polifonia por efeito limitada a ~4 vozes; volumes somam abaixo de ~0.7 de pico.
  - exporta: SFX:10, SFX_NAMES:111, SFX_COOLDOWN:114
  - funções: f:5, P:6, done:8
  - objeto SFX:10 — select:11, cancel:14, bump:17, step:21, door:24, text:28, hit:31, superhit:35, resisted:41, faint:45, heal:50, encounter:59, levelup:72, ball:86, caught:91, item:103
  - usa: `apps/web/src/audio/synth.js`
  - usado por: `apps/web/src/audio.js`
- **`apps/web/src/audio/synth.js`** (171) — Primitivas de síntese WebAudio (pulse via PeriodicWave, triangle, noise, bateria). Tudo recebe um "E" = { ctx, out, kit, set } (set = Set opcional para rastrear fontes ativas).
  - exporta: mtof:4, note:8, getKit:27, adsr:45, tone:68, noise:107, kick:135, snare:138, hat:142, tom:145, drum:148, limiterCurve:160
  - funções: makePulse:14
  - usado por: `apps/web/src/audio.js`, `apps/web/src/audio/player.js`, `apps/web/src/audio/sfx.js`
- **`apps/web/src/audio/tracks.js`** (350) — Músicas ORIGINAIS em formato de dados + compilador para eventos por passo. 1 passo = semicolcheia (16 passos por compasso 4/4). Notação da melodia (lead):
  - exporta: compileTrack:72, TRACK_DEFS:331, TRACK_NAMES:341, getTrack:344
  - funções: tokens:45, parseChord:57
  - usado por: `apps/web/src/audio.js`
- **`apps/web/src/editor/admin.js`** (164) — Aba "Admin" do editor (ADR-0013), no mesmo esquema da tela admin do PokeRogue: Buscar -> lista de jogadores (apelido, nome no jogo ou começo do ID) -> painel do jogador
  - exporta: AdminTab:12
  - funções: fmtDate:6, fmtTime:7, spriteId:8, short:9
  - classe AdminTab:12 — render:15, searchBox:25, linkBox:50, linkCard:69, open:80, sprite:84, renderPlayer:91, panel:103, download:125, stats:133, dex:153
  - usado por: `apps/web/src/editor/main.js`
- **`apps/web/src/editor/chars.js`** (188) — Aba "Personagens" do editor: cria um personagem novo trocando as cores de um que já existe (sem precisar desenhar), ou importando um PNG 96x256 (3 quadros x 4 direções de 32x64, o tamanho do jogo); 48x128 (16x32) e 48...
  - exporta: paletteOf:9, recolor:20, hsl:32, isSkin:41, CharacterTab:58
  - funções: hex:5, unhex:6, hueShift:43
  - classe CharacterTab:58 — render:61, load:97, useImage:104, importPng:116, current:131, paint:136, drawWalk:142, renderSwatches:152, randomize:161, save:174
  - usado por: `apps/web/src/editor/main.js`, `tests/unit/editor.test.js`
- **`apps/web/src/editor/keys.js`** (3) — Chave do localStorage usada pelo botão "Testar" do editor (lida pelo jogo em preview.js).
  - exporta: PREVIEW_KEY:2
  - usado por: `apps/web/src/editor/main.js`, `apps/web/src/editor/preview.js`
- **`apps/web/src/editor/main.js`** (827) — Editor visual do Aventura GBA (ADR-0012): mapas, NPCs, placas, portas, encontros, falas e personagens. Abra com `npm start` (ou `npm run dev`) em http://localhost:3001/editor.html. Grava os MESMOS arquivos JSON
  - funções: $:26, h:27, clone:39, api:40, loadImg:46, field:47, select:48, num:50, text:51, falas:61, shell:67, showTab:79, say:87, loadData:90, charArt:95, tileDef:104, isSolid:105, drawTile:107, drawChar:119, buildMapView:129, renderSide:146, renderToolbar:162, renderPalette:177, setTool:186, setZoom:187, openMap:189, snap:201, restore:202, pushUndo:203, undo:204, redo:205, markDirty:206, edit:208, W:211, H:212, inside:213, tileAt:214, setTile:215, groundTile:222, flood:227, objAt:240, objOf:250, uniqueId:251, addNpc:257, addSign:263, addWarp:269, moveObj:275, deleteSel:286, cellOf:299, onDown:300, onMove:320, onUp:340, draw:350, dialogEditor:392, renderPanel:404, charPicker:413, npcPanel:422, setRole:461, trainerFields:473, duplicateNpc:487, signPanel:499, warpPanel:507, makeReturnWarp:525, mapPanel:544, resize:563, encounterFields:590, quickChecks:617, checksBox:653, cleanMap:660, saveMap:665, report:681, testSpot:687, testMap:693, newMapDialog:703, renderFalas:733, boot:807
  - usa: `packages/data-json/src/index.js`, `apps/web/src/editor/text.js`, `apps/web/src/editor/keys.js`, `apps/web/src/editor/chars.js`, `apps/web/src/editor/admin.js`, `packages/overworld-2d/src/autotile.js`
- **`apps/web/src/editor/preview.js`** (40) — "Testar" do editor (ADR-0012): o editor grava o mapa que está sendo editado em localStorage e abre o jogo com ?testar=<mapa>. Aqui ele entra como um mod temporário (por cima de tudo) e o jogo começa
  - exporta: PREVIEW_KEY:9, previewParams:11, previewMod:19, startPreview:28
  - usa: `packages/core/src/state/index.js`, `packages/core/src/data/registry.js`, `apps/web/src/editor/keys.js`
  - usado por: `apps/web/src/main.js`, `apps/web/src/scenes/Boot.js`
- **`apps/web/src/editor/text.js`** (42) — Texto das falas no editor: o usuário escreve livre; o editor quebra em páginas de 2 linhas x 28 letras (formato da caixa de diálogo do mundo). Linha em branco = página nova forçada.
  - exporta: COLS:3, LINES:4, wrapText:7, pagesToText:30, pageWarnings:33
  - usado por: `apps/web/src/editor/main.js`, `tests/unit/editor.test.js`
- **`apps/web/src/input.js`** (181) — Entrada unificada: teclado + controle (Gamepad API) + touch (desligado por enquanto, ver ui/touch.js). Dono: Mobile/Input. API: isDown / justPressed / justReleased / press / release / endFrame (+ poll, haptics).
  - exporta: PAD_LAYOUTS:73, defaultPadMap:78, input:145
  - funções: recompute:19, setSource:26, isGameKey:39, releaseKeyboard:55, releaseAll:59, savePadCfg:85, hatDirs:90, active:94, listPads:101, notifyPads:110, poll:119, padRaw:136
  - objeto input:145 — isDown:146, justPressed:147, justReleased:148, press:150, release:151, endFrame:152, pads:155, padLayout:156, padCustom:157, padMap:158, setPadLayout:159, bindPad:161, resetPad:167, padSuspended:169, onPad:171, hapticsEnabled:172, setHapticsEnabled:173, haptic:177
  - usa: `apps/web/src/audio.js`
  - usado por: `apps/web/src/main.js`, `apps/web/src/scenes/Menu.js`, `apps/web/src/scenes/Title.js`, `apps/web/src/testroute/index.js`, `apps/web/src/ui/menus/NameEntry.js`, `apps/web/src/ui/menus/battlelogs.js`, `apps/web/src/ui/menus/controller.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/pc.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/seed.js`, `apps/web/src/ui/menus/slots.js` … +2
- **`apps/web/src/main.js`** (111) — App web: liga plataforma (input/áudio/DOM) aos pacotes headless e aos renderers.
  - funções: screenEl:37, autoScale:38, wantedScale:42
  - usa: `packages/core/src/constants.js`, `packages/core/src/services.js`, `packages/core/src/state/index.js`, `packages/core/src/engine/index.js`, `packages/core/src/data/registry.js`, `packages/core/src/format/index.js`, `packages/core/src/battle/transition-lock.js`, `packages/overworld-2d/src/render-scale.js`, `packages/overworld-2d/src/Overworld.js`, `packages/battle-3d/src/2d/BattleScene.js`, `apps/web/src/scenes/Boot.js`, `apps/web/src/scenes/Title.js`, `apps/web/src/scenes/Menu.js`, `apps/web/src/input.js`, `apps/web/src/audio.js`, `apps/web/src/ui/touch.js`, `apps/web/src/mods.js`, `apps/web/src/editor/preview.js`, `apps/web/src/profile.js`, `apps/web/src/speed.js`
  - libs: phaser
- **`apps/web/src/mods.js`** (13) — Descobre os mods em <raiz>/mods/*/ (empacotados no build => funcionam offline). Cada mod: manifest.json (obrigatório) + override.json (opcional). Validação em @aventura/core/data/registry.js.
  - exporta: discoverMods:6
  - usado por: `apps/web/src/main.js`
- **`apps/web/src/profile.js`** (93) — Perfil do jogador no servidor (ADR-0013). Cada navegador ganha um ID; depois de cada save, os dados do jogo no localStorage são copiados para o servidor (SavesDosJogadores/<id>.json). Se o navegador perder
  - exporta: PLAYER_ID_KEY:8, getPlayerId:16, isProfileOnline:17, uploadSoon:43, uploadNow:48, initProfile:58
  - funções: ls:15, req:19, gameData:28, hasLocalSaves:34, replaceLocal:35
  - usa: `packages/core/src/state/index.js`
  - usado por: `apps/web/src/main.js`, `apps/web/src/ui/menus/screens.js`, `tests/unit/profile.test.js`
- **`apps/web/src/scenes/Boot.js`** (168)
  - exporta: Boot:17
  - classe Boot:17 — preload:20, makeLoadingBar:41, create:53, applyCustomArt:74, explodeAtlas:100, makeAnims:114, makeLegacyPlayer:133, fillMissingTiles:149
  - usa: `packages/core/src/constants.js`, `packages/core/src/data/registry.js`, `packages/data-json/src/index.js`, `packages/battle-3d/src/2d/sprites.js`, `packages/battle-3d/src/2d/BattleScene.js`, `apps/web/src/testroute/index.js`, `apps/web/src/editor/preview.js`, `packages/overworld-2d/src/custom-art.js`
  - libs: phaser
  - usado por: `apps/web/src/main.js`
- **`apps/web/src/scenes/Menu.js`** (99) — Menu Start estilo GBA (cena overlay). Dono: Sistemas. Fecha com Start/B e retoma o Overworld.
  - exporta: Menu:70
  - classe MainScreen:20 — showHint:36, onResume:37, setVisible:38, choose:39, askSave:49, update:62, destroy:67
  - classe Menu:70 — create:73, close:84, update:92
  - usa: `apps/web/src/input.js`, `packages/core/src/state/index.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/pc.js`
  - libs: phaser
  - usado por: `apps/web/src/main.js`
- **`apps/web/src/scenes/Title.js`** (255) — Título, novo jogo (intro com Prof. Cedro, nome, inicial) e continuar. Dono: Sistemas.
  - exporta: Title:213
  - funções: drawBackdrop:24, drawAurora:40
  - classe TitleMenu:56 — build:62, onResume:83, setVisible:84, choose:85, update:100, destroy:104
  - classe Intro:108 — makeProf:122, say:138, askName:139, pickStarter:148, confirm:152, finish:164, setVisible:169, update:170, destroy:171
  - classe StarterPick:175 — redraw:195, update:202, destroy:210
  - classe Title:213 — create:216, buildLogo:229, startGame:241, update:250
  - usa: `apps/web/src/input.js`, `apps/web/src/audio.js`, `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/slots.js`, `apps/web/src/ui/menus/NameEntry.js`, `apps/web/src/ui/menus/seed.js`, `packages/core/src/data/dialogs.js`, `packages/core/src/run/seed.js`
  - libs: phaser
  - usado por: `apps/web/src/main.js`
- **`apps/web/src/speed.js`** (39) — Velocidade do jogo pedida pelo RetroHub (barra 1x/2x/4x/8x/16x). ADR: release v0.8.1, US-026. O hub (outra página, iframe pai) manda postMessage({ type: 'retrohub:speed', speed }).
  - exporta: GAME_SPEEDS:6, speedFromMessage:9, installGameSpeed:21
  - usado por: `apps/web/src/main.js`, `tests/unit/game-speed.test.js`
- **`apps/web/src/testroute/index.js`** (229) — ROTA DE TESTE (ADR-0010): abre o jogo direto numa run determinística, para testes automáticos. http://127.0.0.1:3001/?teste seed padrão (20261227), motor automático
  - exporta: TEST_MAP:21, TEST_STARTER:22, TEST_NAME:23, isTestRoute:28, testRouteConfig:33, fnv:43, startTestRoute:50, TestRouteRunner:68
  - classe TestRouteRunner:68 — ow:78, active:79, frame:80, frames:81, idle:84, pos:90, tap:92, watch:95, battleTurn:113, navigate:129, settle:137, face:150, step:157, checkWhiteout:174, exec:179, snapshot:187, run:200
  - usa: `apps/web/src/input.js`, `packages/core/src/state/index.js`, `packages/core/src/engine/index.js`, `packages/core/src/engine/local.js`, `packages/core/src/battle/replay.js`, `packages/core/src/run/seed.js`, `packages/core/src/data/registry.js`, `apps/web/src/testroute/script.js`
  - usado por: `apps/web/src/scenes/Boot.js`
- **`apps/web/src/testroute/script.js`** (21) — Roteiro PADRÃO da rota de teste (ADR-0010, docs/testing/ROTA-TESTE.md). Mapa: packages/data-json/vanilla/maps/rota_teste.json — início (3,8) olhando para cima.
  - exporta: ROUTE_VERSION:7, DEFAULT_SCRIPT:9
  - usado por: `apps/web/src/testroute/index.js`, `tests/unit/seed.test.js`
- **`apps/web/src/ui/menus/NameEntry.js`** (84) — Entrada de nome por seleção de letras (D-pad/A/B) — funciona em touch. Dono: Sistemas.
  - exporta: NameEntry:9
  - classe NameEntry:9 — rows:29, cellPos:30, build:31, redraw:44, press:53, finish:57, update:58, destroy:82
  - usa: `apps/web/src/input.js`, `apps/web/src/ui/menus/kit.js`
  - usado por: `apps/web/src/scenes/Title.js`
- **`apps/web/src/ui/menus/adjust.js`** (38) — Ajuste de um Pokémon "AJUSTAR" ao formato do save (usado pelas telas POKÉMON e PC).
  - exporta: runAdjust:10
  - usa: `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `apps/web/src/ui/menus/kit.js`
  - usado por: `apps/web/src/ui/menus/pc.js`, `apps/web/src/ui/menus/screens.js`
- **`apps/web/src/ui/menus/battlelogs.js`** (86) — Últimas batalhas (logs JSON) e "rever batalha" turno a turno. Dono: Sistemas.
  - exporta: BattleLogScreen:18, ReplayViewer:45
  - funções: foeOf:8, when:12
  - classe BattleLogScreen:18 — showInfo:35, update:42
  - classe ReplayViewer:45 — draw:59, update:76
  - usa: `apps/web/src/input.js`, `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `packages/core/src/battle/replay-text.js`, `apps/web/src/ui/menus/kit.js`
  - usado por: `apps/web/src/ui/menus/screens.js`
- **`apps/web/src/ui/menus/controller.js`** (98) — OPÇÕES > CONTROLE: mostra o controle conectado e deixa remapear cada botão do GBA. Dono: Mobile/Input. Captura: escolha a linha, aperte A e depois o botão do controle (5 s para desistir; B/X do teclado cancela).
  - exporta: bindLabel:16, ControllerScreen:25
  - classe ControllerScreen:25 — destroy:38, redraw:39, startCapture:56, update:62, endCapture:90
  - usa: `apps/web/src/input.js`, `apps/web/src/ui/menus/kit.js`
  - usado por: `apps/web/src/ui/menus/screens.js`
- **`apps/web/src/ui/menus/kit.js`** (316) — Componentes reutilizáveis de menu (dono: Sistemas): painel, lista com cursor, barra de HP, caixa de mensagem, sprite de mon.
  - exporta: W:9, H:10, COL:11, TYPE_COLOR:14, TYPE_PT:19, typesOf:25, STATUS_PT:26, txt:28, fmtTime:31, sfx:37, panel:40, drawHpBar:49, drawTriangle:60, Repeater:69, ListMenu:83, yesNo:150, MsgBox:159, monSprite:221, ScreenStack:260, Screen:281, legalityTag:311
  - funções: monId:218
  - classe Repeater:69 — fire:71
  - classe ListMenu:83 — clampCursor:104, setItems:111, current:116, redraw:117, update:129, setVisible:145, destroy:146
  - classe MsgBox:159 — say:171, next:182, typing:186, update:187, hide:212, destroy:213
  - classe ScreenStack:260 — top:262, size:263, push:264, pop:269, update:275, clear:276
  - classe Screen:281 — add:296, mountList:297, setVisible:298, destroy:299, tickOverlays:301, closeModal:306
  - usa: `packages/core/src/constants.js`, `apps/web/src/input.js`, `apps/web/src/audio.js`, `packages/core/src/data/registry.js`, `packages/battle-3d/src/2d/sprites.js`, `packages/core/src/state/index.js`
  - usado por: `apps/web/src/scenes/Menu.js`, `apps/web/src/scenes/Title.js`, `apps/web/src/ui/menus/NameEntry.js`, `apps/web/src/ui/menus/adjust.js`, `apps/web/src/ui/menus/battlelogs.js`, `apps/web/src/ui/menus/controller.js`, `apps/web/src/ui/menus/pc.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/seed.js`, `apps/web/src/ui/menus/slots.js`
- **`apps/web/src/ui/menus/pc.js`** (102) — PC Box: guardar e sacar Pokémon (equipe <-> caixa) e ajustar os marcados com "AJUSTAR". Dono: Sistemas.
  - exporta: PCScreen:11
  - funções: label:9
  - classe PCScreen:11 — list:31, source:32, items:33, refresh:37, showInfo:45, openActions:61, act:76, update:89
  - usa: `apps/web/src/input.js`, `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/adjust.js`
  - usado por: `apps/web/src/scenes/Menu.js`
- **`apps/web/src/ui/menus/screens.js`** (430) — Telas do menu Start (dono: Sistemas): Pokémon, Resumo, Bolsa, Jogador, Opções.
  - exporta: monName:18, PartyScreen:21, SummaryScreen:108, BagScreen:163, PlayerScreen:226, OptionsScreen:274
  - classe PartyScreen:21 — onResume:34, refresh:35, update:61, applyItem:83, openOptions:90
  - classe SummaryScreen:108 — build:115, update:153
  - classe BagScreen:163 — entries:178, onResume:183, showInfo:184, pick:201, use:213, update:219
  - classe PlayerScreen:226 — update:249
  - classe OptionsScreen:274 — scaleLabel:290, redraw:295, cycleStyle:326, applyStyle:331, onResume:346, cycleFormat:347, applyFormat:351, undoFormat:373, update:391
  - usa: `apps/web/src/input.js`, `apps/web/src/profile.js`, `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `packages/core/src/run/seed.js`, `packages/overworld-2d/src/render-scale.js`, `packages/core/src/data/items.js`, `packages/core/src/sprite-styles.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/adjust.js`, `apps/web/src/ui/menus/battlelogs.js`, `apps/web/src/ui/menus/controller.js`
  - usado por: `apps/web/src/scenes/Menu.js`, `apps/web/src/scenes/Title.js`
- **`apps/web/src/ui/menus/seed.js`** (91) — Título > SEED (ADR-0010): como o NOVO JOGO sorteia a run. MODO < ALEATÓRIA | FIXA > (←→)
  - exporta: nextRunSeed:21, SeedScreen:29
  - classe SeedScreen:29 — fixed:43, redraw:44, setSeedDigit:61, update:66
  - usa: `apps/web/src/input.js`, `packages/core/src/state/index.js`, `packages/core/src/run/seed.js`, `apps/web/src/ui/menus/kit.js`
  - usado por: `apps/web/src/scenes/Title.js`
- **`apps/web/src/ui/menus/slots.js`** (67) — Escolha de slot (3 saves) no título: CONTINUAR (carregar) ou NOVO JOGO (onde gravar). Dono: Sistemas.
  - exporta: SlotScreen:9
  - classe SlotScreen:9 — build:21, pick:39, update:57
  - usa: `apps/web/src/input.js`, `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `packages/core/src/data/registry.js`, `apps/web/src/ui/menus/kit.js`, `packages/core/src/run/seed.js`
  - usado por: `apps/web/src/scenes/Title.js`
- **`apps/web/src/ui/touch.js`** (210) — UI shell: layout (retrato/paisagem/desktop), controles touch estilo GBA, tela cheia e mudo. Dono: Mobile/Input.
  - exporta: MOBILE_ENABLED:10, initTouchUI:20
  - funções: el:18
  - usa: `apps/web/src/input.js`, `apps/web/src/audio.js`, `packages/core/src/constants.js`
  - usado por: `apps/web/src/main.js`

### packages/battle-3d/src/

- **`packages/battle-3d/src/2d/BattleScene.js`** (880)
  - exporta: MODEL_MANIFEST_KEY:22, Battle:33
  - classe Battle:33 — init:36, create:69, make3D:97, cleanup:114, update:126, buildBackground:134, say:153, sleep:154, tw:155, dbg:156, isTrainer:157, label:159, fatal:165, partyKeys:172, reqToParty:182, initHp:192, finalSide:202, run:215, onMessage:252, nextChunk:265, pump:273, reorderIntro:301, afterChunk:312, refreshSprites:322, showMon:331, hideMon:351, trainerSprite:359, slideTrainer:370, hitFx:385, lunge:395, flushPost:405, handleLine:410, trackStatus:457, onSwitch:461, syncP1Box:519, onHp:525, onFaint:545, giveExp:561, endBattle:593, close:615, closeMenus:635, openMain:640, notice:658, openFight:663, openBag:687, openParty:706, choose:735, useItem:743, passOrReopen:758, useHeal:768, useBall:785, throwBall:816, runAway:861
  - usa: `packages/core/src/constants.js`, `packages/core/src/engine/index.js`, `packages/core/src/services.js`, `packages/core/src/state/index.js`, `packages/core/src/data/registry.js`, `packages/core/src/data/items.js`, `packages/core/src/data/wild.js`, `packages/core/src/battle/protocol.js`, `packages/core/src/battle/capture.js`, `packages/core/src/battle/exp.js`, `packages/core/src/format/index.js`, `packages/core/src/battle/transition-lock.js`, `packages/battle-3d/src/2d/ui.js`, `packages/battle-3d/src/2d/party.js`, `packages/battle-3d/src/2d/transition.js`, `packages/battle-3d/src/2d/sprites.js`, `packages/battle-3d/src/2d/moves.js`, `packages/battle-3d/src/stage.js`, `packages/battle-3d/src/2d/view3d.js`
  - libs: phaser
  - usado por: `apps/web/src/main.js`, `apps/web/src/scenes/Boot.js`
- **`packages/battle-3d/src/2d/moves.js`** (43) — Tipos de golpe (o request do Showdown não informa o tipo) — tabela compacta Gen 3.
  - exporta: TYPE_PT:34, moveType:41, moveTypePt:42
  - usa: `packages/core/src/battle/protocol.js`
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/battle-3d/src/2d/party.js`** (95) — Tela de Pokémon (troca voluntária/forçada) estilo GBA: 6 slots em 2 colunas.
  - exporta: PartyScreen:11
  - funções: pos:9
  - classe PartyScreen:11 — drawSlot:35, drawSel:65, setHint:72, update:74, destroy:93
  - usa: `packages/core/src/constants.js`, `packages/core/src/services.js`, `packages/battle-3d/src/2d/ui.js`, `packages/core/src/battle/protocol.js`
  - libs: phaser
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/battle-3d/src/2d/sprites.js`** (87) — Sprites 2D de Pokémon — política OFFLINE-FIRST (ADR-0003): 1. local: assets/sprites/<set>/<id>.png, se listado em assets/sprites/manifest.json (sem rede)
  - exporta: SPRITE_SETS:10, REMOTE_BASE:11, SPRITE_MANIFEST_KEY:12, spriteSources:22, makePlaceholder:26, ensureMonTexture:57, ensureBallTexture:76
  - funções: tryLoad:43
  - usa: `packages/core/src/state/index.js`, `packages/core/src/battle/protocol.js`, `packages/core/src/sprite-styles.js`
  - libs: phaser
  - usado por: `apps/web/src/scenes/Boot.js`, `apps/web/src/ui/menus/kit.js`, `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/battle-3d/src/2d/transition.js`** (41) — Transições de entrada/saída da batalha: tarjas horizontais (estilo GBA).
  - exporta: wipeIn:12, wipeOut:23, flash:34
  - funções: strips:6
  - usa: `packages/core/src/constants.js`
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/battle-3d/src/2d/ui.js`** (303) — Componentes de UI estilo GBA: caixa de texto (máquina de escrever), menus em grade, caixas de HP.
  - exporta: FONT:7, INK:8, drawFrame:10, hpColor:16, TextBox:19, Menu:110, MonBox:192
  - classe TextBox:19 — show:34, clear:39, cancel:41, say:52, startPage:65, finish:73, update:80
  - classe Menu:110 — layout:141, destroy:162, update:164
  - classe MonBox:192 — setMon:228, setLevel:238, setBar:240, setStatus:246, setExp:258, animateHp:261, animateExp:283, slideIn:296, hide:300, visible:301
  - usa: `packages/core/src/constants.js`, `packages/core/src/services.js`, `packages/core/src/battle/protocol.js`
  - libs: phaser
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`, `packages/battle-3d/src/2d/party.js`
- **`packages/battle-3d/src/2d/view3d.js`** (142) — Liga o palco WebGL (webgl/stage3d.js) a uma cena Phaser de batalha (ADR-0009). - o canvas 3D vira uma textura Phaser desenhada entre o fundo 2D (céu/colinas) e a UI;
  - exporta: Battle3DView:17, can3D:133
  - funções: hide:15, load:116, withImages:123
  - classe Battle3DView:17 — active:41, attach:44, detach:63, setFallback:70, setQuality:77, intro:85, shake:86, focus:87, update:89, dispose:105
  - usa: `packages/battle-3d/src/webgl/stage3d.js`, `packages/battle-3d/src/webgl/gif.js`, `packages/battle-3d/src/webgl/glb.js`
  - libs: phaser
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/battle-3d/src/stage.js`** (151) — BattleStage: decide COMO cada Pokémon aparece na batalha e cuida do ciclo de vida do palco 3D. - modelo .glb listado no manifesto (assets/models/manifest.json) + arquivo presente + WebGL + renderer 3D
  - exporta: FALLBACK_REASONS:15, BattleStage:28, detectWebGL:136, render3DQuality:148
  - funções: toId:26, defaultExists:127
  - classe BattleStage:28 — attachCanvas:58, detachCanvas:67, on:74, emit:75, resolveVisual:78, dispose:116
  - usa: `packages/core/src/sprite-styles.js`
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`, `tests/unit/battle-stage.test.js`, `tests/unit/battle3d.test.js`, `tests/unit/local-sprites.test.js`
- **`packages/battle-3d/src/webgl/gif.js`** (138) — Decodificador de GIF animado (GIF87a/89a) puro JS: devolve os quadros já compostos em RGBA. Sem DOM: roda no navegador e no Node (testes). Usado para os "modelos" animados do Showdown.
  - exporta: decodeGif:9, opaqueBounds:129
  - funções: interlaceRows:87, lzw:93
  - usado por: `packages/battle-3d/src/2d/view3d.js`, `tests/unit/battle3d.test.js`
- **`packages/battle-3d/src/webgl/glb.js`** (187) — Leitor mínimo de .glb (glTF 2.0 binário) para o palco 3D. Sem DOM (a textura embutida vira { mime, bytes } e quem roda no navegador cria a imagem). Suporta: malhas trianguladas,
  - exporta: parseGlb:14, buildGlb:125, sphere:170
  - funções: nodeMatrix:108
  - usa: `packages/battle-3d/src/webgl/math.js`
  - usado por: `packages/battle-3d/src/2d/view3d.js`, `tests/unit/battle3d.test.js`, `tools/assets/make-test-glb.mjs`
- **`packages/battle-3d/src/webgl/math.js`** (97) — Matemática 3D mínima (matrizes 4x4 em coluna, como o WebGL espera). Sem dependências.
  - exporta: v3:2, perspective:13, lookAt:19, mul:31, transform:39, invert:49, project:75, unprojectToGround:82, easeOutCubic:95, easeInOutSine:96
  - objeto v3:2 — add:3, sub:4, scale:5, dot:6, cross:7, len:8, norm:9, lerp:10
  - usado por: `packages/battle-3d/src/webgl/glb.js`, `packages/battle-3d/src/webgl/stage3d.js`, `tests/unit/battle3d.test.js`
- **`packages/battle-3d/src/webgl/stage3d.js`** (486) — Palco 3D da batalha em WebGL puro (sem dependências — ADR-0009). Desenha num canvas próprio (fora da tela) que a cena Phaser mostra como textura:
  - exporta: ANIMATED_SCALE:48, DEFAULT_LAYOUT:52, computeLayout:63, billboardFromProxy:79, Stage3D:92, discMesh:462
  - funções: rgb:50, shader:394, program:400, bindAttr:411, uploadMesh:419, texParams:431, texFromRGBA:437, texFromImage:445, radialRGBA:453, translateScale:471, modelMatrix:475
  - classe Stage3D:92 — active:114, setQuality:117, initGL:127, restore:143, markLost:149, setStatic:153, setAnimated:162, setMesh:180, clearMon:187, freeMon:190, uploadMon:201, syncProxy:212, intro:222, shake:223, focus:224, cameraAt:226, render:260, drawMesh:302, drawQuad:322, drawShadow:341, drawMon:355, screenOf:379, dispose:385
  - usa: `packages/battle-3d/src/webgl/math.js`
  - usado por: `packages/battle-3d/src/2d/view3d.js`, `tests/unit/battle3d.test.js`

### packages/core/src/

- **`packages/core/src/battle/capture.js`** (40) — Regras de captura (estilo Gen 3) e fuga. Funções puras — fáceis de testar.
  - exporta: catchValue:4, rollCatch:13, SHAKE_TEXT:24, canEscape:32, guessSpeed:39
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/core/src/battle/exp.js`** (45) — EXP e level-up.
  - exporta: expYield:6, expProgress:12, applyExp:24
  - usa: `packages/core/src/data/registry.js`, `packages/core/src/state/index.js`
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`
- **`packages/core/src/battle/invariants.js`** (33) — Invariantes do jogo (checados nos testes e em tempo de execução, nunca silenciosos).
  - exporta: checkHp:5, clampHp:18, checkSave:25
  - usa: `packages/core/src/constants.js`
  - usado por: `packages/core/src/state/index.js`, `tests/integration/engine-log.test.js`
- **`packages/core/src/battle/log.js`** (49) — Log JSON por batalha (replay/depuração). Legível por humanos e IAs; sem dados sensíveis. Com `seed` + times + `choices` dá para reproduzir a batalha no Showdown (mesma versão do lock).
  - exporta: BATTLE_LOG_VERSION:3, createBattleLog:5, logLines:22, logChoice:32, logAction:38, finishLog:43
  - funções: currentTurn:27
  - usado por: `packages/core/src/engine/index.js`, `tests/integration/replay.test.js`
- **`packages/core/src/battle/protocol.js`** (126) — Parser do protocolo do Showdown -> eventos normalizados + textos em PT-BR. Protocolo: https://github.com/smogon/pokemon-showdown/blob/master/sim/SIM-PROTOCOL.md
  - exporta: sideOf:4, nameOf:5, toId:6, parseHp:9, parseDetails:16, parseLine:28, STATUS_BADGE:65, STATUS_COLOR:66, _deL:90, textFor:92
  - funções: fromTag:22, low:87, deL:89
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`, `packages/battle-3d/src/2d/moves.js`, `packages/battle-3d/src/2d/party.js`, `packages/battle-3d/src/2d/sprites.js`, `packages/battle-3d/src/2d/ui.js`, `packages/core/src/battle/replay-text.js`, `tests/unit/local-sprites.test.js`, `tests/unit/polish.test.js`, `tools/assets/import-local-sprites.mjs`
- **`packages/core/src/battle/replay-text.js`** (37) — Log de batalha -> páginas de texto por turno (para o "rever batalha" do menu). Headless.
  - exporta: logToTurns:7, RESULT_PT:36
  - usa: `packages/core/src/battle/protocol.js`
  - usado por: `apps/web/src/ui/menus/battlelogs.js`, `tests/integration/replay.test.js`, `tools/battle/replay.mjs`
- **`packages/core/src/battle/replay.js`** (56) — Replay de batalha a partir do log JSON (ADR-0005): mesma versão do Showdown + mesma semente + mesmas escolhas/ações => mesmas linhas do protocolo. Headless: o simulador chega por injeção.
  - exporta: comparable:6, replayLog:14
  - usa: `packages/core/src/engine/core.js`
  - usado por: `apps/web/src/testroute/index.js`, `tests/integration/replay.test.js`, `tools/battle/replay.mjs`
- **`packages/core/src/battle/transition-lock.js`** (26) — Trava de transição 2D <-> batalha. Garante que só UMA transição acontece por vez (evita batalha dupla, softlock e salvar no meio da troca de cena). ADR-0005.
  - exporta: TransitionLock:3, transitionLock:25
  - classe TransitionLock:3 — locked:5, reset:22
  - usado por: `apps/web/src/main.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/overworld-2d/src/Overworld.js`, `tests/unit/transition-lock.test.js`
- **`packages/core/src/constants.js`** (12) — Tela LÓGICA do jogo: 480x270 (16:9, ADR-0016). Um pixel lógico = um pixel da arte (tiles 16x16, personagens 16x32). A resolução de RENDER (1x..4x = 480x270..1920x1080, escala inteira) é aplicada por @aventura/overworl...
  - exporta: SCREEN_W:3, SCREEN_H:4, GBA_W:7, GBA_H:8, UI_WINDOW:9, TILE:10, MAX_PARTY:11
  - usado por: `apps/web/src/main.js`, `apps/web/src/scenes/Boot.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/touch.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/battle-3d/src/2d/party.js`, `packages/battle-3d/src/2d/transition.js`, `packages/battle-3d/src/2d/ui.js`, `packages/core/src/battle/invariants.js`, `packages/core/src/state/index.js`, `packages/overworld-2d/src/Overworld.js`, `packages/overworld-2d/src/dialog.js` … +3
- **`packages/core/src/data/dialogs.js`** (47) — Falas do jogo (vêm de packages/data-json/vanilla/dialogs.json, + mods). Headless. say('mundo.cura_pronto') -> ['Prontinho! ...', 'Volte sempre ...']
  - exporta: DIALOGS:6, say:12, line:19, hasDialog:22, applyMapDialogs:28
  - funções: get:8, fill:9
  - usado por: `apps/web/src/scenes/Title.js`, `packages/core/src/data/registry.js`, `packages/overworld-2d/src/Overworld.js`, `tests/unit/dialogs.test.js`, `tools/data/validate.mjs`
- **`packages/core/src/data/encounters.js`** (25) — Encontros selvagens: dados em @aventura/data-json/vanilla/encounters.json (via registro com mods).
  - exporta: ENCOUNTERS:4, rollFromEntries:11, rollEncounter:21
  - usa: `packages/core/src/data/registry.js`
  - usado por: `packages/overworld-2d/src/Overworld.js`, `tools/data/validate.mjs`
- **`packages/core/src/data/items.js`** (7) — Itens: dados em @aventura/data-json/vanilla/items.json (via registro com mods).
  - exporta: ITEMS:4, SHOP_STOCK:4, priceOf:6
  - usa: `packages/core/src/data/registry.js`
  - usado por: `apps/web/src/ui/menus/screens.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/core/src/state/index.js`, `packages/overworld-2d/src/Overworld.js`, `tools/data/validate.mjs`
- **`packages/core/src/data/registry.js`** (111) — Registro único de dados do jogo. Aplica a precedência (ADR-0004): 1. base-showdown (snapshot gerado da versão travada do Showdown)
  - exporta: SPECIES:9, ITEMS:10, ENCOUNTERS:11, TILES:12, MAPS:13, SHOP_STOCK:14, BASE_STATS:15, DATA_INFO:16, deepMerge:21, buildGameData:35, validateGameData:72, installGameData:93, getMap:107
  - funções: isObj:18, replaceAll:91
  - usa: `packages/data-json/src/index.js`, `packages/core/src/data/dialogs.js`
  - usado por: `apps/web/src/editor/preview.js`, `apps/web/src/main.js`, `apps/web/src/scenes/Boot.js`, `apps/web/src/testroute/index.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/slots.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/core/src/battle/exp.js`, `packages/core/src/data/encounters.js`, `packages/core/src/data/items.js`, `packages/core/src/data/wild.js`, `packages/core/src/state/index.js` … +12
- **`packages/core/src/data/wild.js`** (33) — Pokémon selvagens / dados de party (Level design).
  - exporta: movesAtLevel:5, expForLevel:15, makeMonData:18, makeWildSet:24, makeTeamText:30
  - usa: `packages/core/src/data/registry.js`
  - usado por: `packages/battle-3d/src/2d/BattleScene.js`, `packages/core/src/state/index.js`, `tests/integration/battle-format.test.js`, `tests/integration/engine-log.test.js`, `tests/integration/replay.test.js`, `tools/data/validate.mjs`
- **`packages/core/src/engine/core.js`** (203) — Núcleo isomórfico da batalha (roda em Node E no navegador). Recebe o simulador por injeção: { BattleStream, getPlayerStreams, Teams, RandomPlayerAI }
  - exporta: CHOICE_RE:10, BattleCore:17
  - classe BattleCore:17 — battle:31, start:35, applyHp:88, choose:109, healActive:116, passTurn:136, drain:150, pump:154, schedule:180, destroy:191
  - usa: `packages/core/src/engine/teams.js`
  - usado por: `packages/core/src/battle/replay.js`, `packages/core/src/engine/local.js`, `server/session.js`
- **`packages/core/src/engine/index.js`** (124) — Engine de batalha com 2 backends e a mesma API (ver docs/CONTRACT.md): WsEngine -> servidor Node com Showdown oficial (mesma origem em /ws, ?ws=, ou :3001)
  - exporta: engine:123
  - funções: forced:9
  - classe Engine:13 — mode:33, canPass:34, warmup:40, connect:45, _connect:51, _use:71, onMessage:79, startBattle:85, choose:96, finishLog:104, end:110, healActive:111, passTurn:116
  - usa: `packages/core/src/engine/ws.js`, `packages/core/src/engine/local.js`, `packages/core/src/battle/log.js`
  - usado por: `apps/web/src/main.js`, `apps/web/src/testroute/index.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/overworld-2d/src/Overworld.js`, `tests/integration/engine-log.test.js`, `tests/unit/polish.test.js`
- **`packages/core/src/engine/local.js`** (51) — Backend LOCAL: roda o simulador (@pkmn/sim) dentro do navegador (ou do Node, nos testes).
  - exporta: loadSim:6, LocalEngine:19
  - classe LocalEngine:19 — connect:28, onMessage:32, emit:37, startBattle:39, choose:46, end:47, healActive:48, passTurn:49
  - usa: `packages/core/src/engine/core.js`
  - libs: @pkmn/sim
  - usado por: `apps/web/src/testroute/index.js`, `packages/core/src/engine/index.js`, `packages/core/src/format/index.js`, `tests/integration/engine.test.js`
- **`packages/core/src/engine/teams.js`** (69) — Times no formato de import do Showdown (o mesmo do Teambuilder). Formato padrão (legado, quando o cliente não envia `format`). O jogo novo manda o formato do save (FormatPolicyEngine).
  - exporta: FORMAT:3, PARTY:5, WILD:32
  - usado por: `packages/core/src/engine/core.js`, `server/test-battle.js`, `tests/integration/engine.test.js`
- **`packages/core/src/engine/ws.js`** (73) — Backend WebSocket: o simulador roda no servidor Node (server/server.js).
  - exporta: wsCandidates:4, WsEngine:25
  - funções: open:15
  - classe WsEngine:25 — connect:35, onMessage:56, send:61, startBattle:63, choose:68, end:69, healActive:70, passTurn:71
  - usado por: `packages/core/src/engine/index.js`
- **`packages/core/src/format/FormatPolicyEngine.js`** (151) — FormatPolicyEngine: aplica o formato DO SAVE a tudo que depende dele (ADR-0006): - spawns 2D (filterSpawns), times/movesets de NPCs (adjustTrainerParty),
  - exporta: LEGAL:8, RESTRICTED:9, NEEDS_ADJUSTMENT:10, AG_SIM_FORMAT:12, FormatPolicyEngine:23
  - funções: toSet:14, isRestriction:145
  - classe FormatPolicyEngine:23 — setAdapter:31, isUnrestricted:33, canEvaluate:36, speciesStatus:38, auditMon:56, suggestAdjustment:73, auditCollection:112, filterSpawns:119, adjustTrainerParty:128, battleRules:134
  - usa: `packages/core/src/format/formats.js`, `packages/core/src/showdown/adapter.js`
  - usado por: `packages/core/src/format/index.js`, `tests/integration/battle-format.test.js`, `tests/unit/adjust.test.js`, `tests/unit/format-policy.test.js`
- **`packages/core/src/format/formats.js`** (16) — Formatos que o jogador pode escolher POR SAVE (Menu > Opções > FORMATO). ADR-0006. `id` = id do formato no Showdown. AG é o padrão de todo save novo.
  - exporta: DEFAULT_FORMAT:3, FORMATS:5, getFormat:14, isKnownFormat:15
  - usado por: `packages/core/src/format/FormatPolicyEngine.js`, `packages/core/src/format/index.js`, `packages/core/src/state/index.js`, `packages/core/src/state/migrate.js`, `tests/unit/format-policy.test.js`
- **`packages/core/src/format/index.js`** (27) — Instância única do FormatPolicyEngine usada pelo jogo + carregamento preguiçoso do adapter.
  - exporta: policy:6, ensurePolicyReady:15, * de ./FormatPolicyEngine.js:25, * de ./formats.js:26
  - usa: `packages/core/src/format/FormatPolicyEngine.js`, `packages/core/src/showdown/adapter.js`, `packages/core/src/engine/local.js`, `packages/core/src/format/formats.js`
  - usado por: `apps/web/src/main.js`, `apps/web/src/scenes/Title.js`, `apps/web/src/ui/menus/adjust.js`, `apps/web/src/ui/menus/battlelogs.js`, `apps/web/src/ui/menus/pc.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/slots.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/overworld-2d/src/Overworld.js`, `tests/integration/engine-log.test.js`, `tests/integration/replay.test.js`, `tests/unit/state.test.js`
- **`packages/core/src/rng.js`** (23) — RNG determinístico e serializável (mulberry32). O jogo usa DOIS fluxos independentes (ADR-0005): world -> encontros/spawns/decisões do overworld
  - exporta: Rng:6, randomSeed:22
  - classe Rng:6 — next:9, int:15, showdownSeed:17, fn:19
  - usado por: `packages/core/src/state/index.js`, `packages/core/src/state/migrate.js`, `tests/unit/rng.test.js`
- **`packages/core/src/run/seed.js`** (56) — Seed da RUN (ADR-0010): um único número que gera os dois fluxos de RNG do jogo (mundo e batalha). Mesma seed + mesmo motor (ws ou local) + mesmas entradas => mesma run (encontros, batalhas, capturas).
  - exporta: SEED_MIN:5, SEED_MAX:6, SEED_DIGITS:7, DEFAULT_TEST_SEED:9, parseSeed:22, randomRunSeed:34, formatSeed:39, deriveSeeds:50
  - funções: clampSeed:11, splitmix32:42
  - usado por: `apps/web/src/scenes/Title.js`, `apps/web/src/testroute/index.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/seed.js`, `apps/web/src/ui/menus/slots.js`, `packages/core/src/state/index.js`, `tests/unit/seed.test.js`
- **`packages/core/src/services.js`** (24) — Serviços de plataforma (input, áudio) injetados pelo app (apps/web/src/main.js). O core e os renderers importam os proxies abaixo e nunca tocam em DOM/WebAudio diretamente.
  - exporta: registerServices:6, input:22, audio:23
  - funções: proxy:8, noop:21
  - usado por: `apps/web/src/main.js`, `packages/battle-3d/src/2d/BattleScene.js`, `packages/battle-3d/src/2d/party.js`, `packages/battle-3d/src/2d/ui.js`, `packages/core/src/state/index.js`, `packages/overworld-2d/src/Overworld.js`, `packages/overworld-2d/src/dialog.js`
- **`packages/core/src/showdown/adapter.js`** (51) — Adapter do Showdown: isola a API do simulador (pokemon-showdown no Node, @pkmn/sim no navegador). Recebe o módulo por injeção => o core continua headless e testável.
  - exporta: createShowdownAdapter:7
  - usado por: `packages/core/src/format/FormatPolicyEngine.js`, `packages/core/src/format/index.js`, `tests/helpers.js`
- **`packages/core/src/sprite-styles.js`** (45) — Estilos visuais dos Pokémon na batalha (Opções > POKÉMON). Parte PURA, sem Phaser: testada no Node. Cada estilo aponta para um set de sprites do repositório do Showdown (assets/sprites/<set>/<id>.<ext>):
  - exporta: SPRITE_STYLES:9, SPRITE_STYLE_IDS:18, DEFAULT_SPRITE_STYLE:19, FALLBACK_SET:20, normSpriteStyle:22, styleOf:23, setFor:26, spriteChain:36
  - usado por: `apps/web/src/ui/menus/screens.js`, `packages/battle-3d/src/2d/sprites.js`, `packages/battle-3d/src/stage.js`, `packages/core/src/state/index.js`, `tests/unit/local-sprites.test.js`
- **`packages/core/src/state/index.js`** (549) — Estado do jogo + save/load. Headless (sem DOM): roda no navegador e no Node (testes). API pública: docs/CONTRACT.md. Saves: JSON legível, por slot (save-1..save-3), formato POR SAVE (padrão AG).
  - exporta: LEGACY_SAVE_KEY:16, SAVE_PREFIX:17, BACKUP_PREFIX:18, BATTLE_LOGS_KEY:19, SLOTS:20, TEST_SLOT:22, saveKey:23, SAVE_KEY:25, expForLevel:32, baseHpOf:37, maxHpOf:44, curHpOf:50, RENDER_SCALES:107, state:133
  - funções: clamp:33, toId:34, sanitizeNick:35, hpFormula:41, estimateMaxHp:55, rescaleHp:61, normalizeMon:69, newPlayerPos:88, parseCondition:96, normScale:110, rngState:112, newBackupKey:115, learnCandidates:122
  - objeto state:133 — newGame:154, _snapshot:179, save:191, _readSave:202, load:212, _apply:219, hasAnySave:245, latestSlot:247, hasSave:255, peekSave:257, clear:262, checkInvariants:264, setFormat:272, backup:288, backupSlot:297, listBackups:308, undoableFormatChange:310, restoreBackup:319, recordBattleLog:336, battleLogs:343, getPlayTime:345, mapName:346, loadSettings:349, applySettings:367, setSetting:370, onSettingsChange:386, depositMon:390, withdrawMon:401, adjustMon:414, healParty:433, addMon:437, toShowdownSet:446, partyTeamText:454, syncFromRequest:457, gainExp:497, addItem:522, useItem:527
  - usa: `packages/core/src/data/registry.js`, `packages/core/src/data/wild.js`, `packages/core/src/data/items.js`, `packages/core/src/services.js`, `packages/core/src/constants.js`, `packages/core/src/rng.js`, `packages/core/src/run/seed.js`, `packages/core/src/format/formats.js`, `packages/core/src/battle/invariants.js`, `packages/core/src/state/storage.js`, `packages/core/src/state/migrate.js`, `packages/core/src/sprite-styles.js`
  - usado por: `apps/web/src/editor/preview.js`, `apps/web/src/main.js`, `apps/web/src/profile.js`, `apps/web/src/scenes/Menu.js`, `apps/web/src/scenes/Title.js`, `apps/web/src/testroute/index.js`, `apps/web/src/ui/menus/adjust.js`, `apps/web/src/ui/menus/battlelogs.js`, `apps/web/src/ui/menus/kit.js`, `apps/web/src/ui/menus/pc.js`, `apps/web/src/ui/menus/screens.js`, `apps/web/src/ui/menus/seed.js` … +15
- **`packages/core/src/state/migrate.js`** (44) — migrateSave(json): leva qualquer save antigo para a versão atual SEM apagar dados. v1 (gba-base-save-v1): { v:1, party, bag, money, flags, player, lastHeal, playerName, playTime }
  - exporta: SAVE_VERSION:7, SaveVersionError:9, migrateSave:16
  - usa: `packages/core/src/format/formats.js`, `packages/core/src/rng.js`
  - usado por: `packages/core/src/state/index.js`, `tests/unit/migrate.test.js`
- **`packages/core/src/state/storage.js`** (36) — Armazenamento chave/valor: localStorage quando existe, memória como fallback (Node/modo privado). Saves são JSON LEGÍVEL e NÃO criptografado (requisito do projeto).
  - exporta: rawGet:15, rawSet:20, rawDel:25, rawKeys:29, _resetMemory:35
  - funções: ls:5
  - usado por: `packages/core/src/state/index.js`, `tests/integration/engine-log.test.js`, `tests/unit/adjust.test.js`, `tests/unit/pc-box.test.js`, `tests/unit/restore.test.js`, `tests/unit/seed.test.js`, `tests/unit/slots.test.js`, `tests/unit/state.test.js`

### packages/data-json/src/

- **`packages/data-json/src/index.js`** (63) — Dados "vanilla" do jogo (JSON legível, sem criptografia) + snapshot base do Showdown + schemas. Precedência (ADR-0004): base-showdown -> vanilla -> mods/<nome>/override.json (aplicada em @aventura/core/data/registry.js).
  - exporta: BASE_SHOWDOWN:24, VANILLA:28, RAW_FILES:40, SCHEMAS:49, validate:62, formatErrors:62
  - funções: strip:26
  - usa: `packages/data-json/src/maps.generated.js`, `packages/data-json/src/schema-lite.js`
  - usado por: `apps/web/src/editor/main.js`, `apps/web/src/scenes/Boot.js`, `packages/core/src/data/registry.js`, `server/editor-api.js`, `tests/unit/battle-stage.test.js`, `tests/unit/battle3d.test.js`, `tests/unit/data-registry.test.js`, `tests/unit/dialogs.test.js`, `tests/unit/migrate.test.js`, `tests/unit/seed.test.js`
- **`packages/data-json/src/maps.generated.js`** (14) — GERADO por tools/data/maps-module.mjs (npm run data:maps / editor). Não edite à mão: a lista vem de packages/data-json/vanilla/maps/index.json.
  - exporta: MAP_FILES:13
  - usado por: `packages/data-json/src/index.js`
- **`packages/data-json/src/schema-lite.js`** (62) — Validador de JSON Schema (subconjunto) sem dependências — roda no navegador, no Node e offline. Suporta: type, enum, const, required, properties, additionalProperties (bool|schema), patternProperties,
  - exporta: validate:13, formatErrors:61
  - funções: typeOf:5, typeOk:6
  - usado por: `packages/data-json/src/index.js`

### packages/overworld-2d/src/

- **`packages/overworld-2d/src/Overworld.js`** (758)
  - exporta: Overworld:38
  - funções: resolveMap:34, fallbackMap:36
  - classe Overworld:38 — create:44, charFrame:97, placeholderChar:107, makeChar:127, syncShadows:142, setPose:149, playWalk:161, stopWalk:171, createPlayer:176, tileAt:182, tileDef:186, artScale:191, tileTexture:196, applyDaylight:215, groundTexture:225, clearMap:233, addObject:249, loadMap:257, showMapName:335, animateTiles:353, update:367, readDir:381, handleIdle:393, freeSpot:422, blocked:438, npcAt:444, tryMove:448, advanceStep:476, onStepEnd:501, interact:512, talkTo:528, giveItem:558, doHeal:566, doWarp:579, hasHealthyMon:597, pickWild:602, rollEncounter:607, debugEncounter:615, startWild:620, launchBattle:631, sightHit:643, checkTrainers:657, spotted:671, approach:691, startTrainerBattle:709, handleResume:722, whiteOut:737
  - usa: `packages/core/src/data/dialogs.js`, `packages/core/src/constants.js`, `packages/core/src/data/registry.js`, `packages/core/src/data/encounters.js`, `packages/core/src/data/items.js`, `packages/core/src/services.js`, `packages/core/src/state/index.js`, `packages/core/src/format/index.js`, `packages/core/src/battle/transition-lock.js`, `packages/core/src/engine/index.js`, `packages/overworld-2d/src/tiles.js`, `packages/overworld-2d/src/autotile.js`, `packages/overworld-2d/src/daylight.js`, `packages/overworld-2d/src/dialog.js`
  - libs: phaser
  - usado por: `apps/web/src/main.js`
- **`packages/overworld-2d/src/autotile.js`** (52) — Borda automática dos tiles (parte PURA, sem Phaser; usada pelo Overworld e pelo editor). Um tile com "autotile": "<grupo>" em tiles.json escolhe a textura <base>_n<máscara> conforme os vizinhos:
  - exporta: MASK:10, maskAt:14, posHash:28, textureFor:38
  - usado por: `apps/web/src/editor/main.js`, `packages/overworld-2d/src/Overworld.js`, `tests/unit/autotile.test.js`, `tests/unit/pipeline-16x9.test.js`
- **`packages/overworld-2d/src/custom-art.js`** (64) — Arte EXTERNA (parte PURA, ADR-0016). Quem desenha no Aseprite/LibreSprite ou baixa um pacote do itch.io coloca o PNG em apps/web/public/assets/custom/ e descreve a grade em custom/custom.json:
  - exporta: familyOf:20, staleGenerated:27, parseCustomArt:37
  - funções: isPair:16
  - usado por: `apps/web/src/scenes/Boot.js`, `tests/unit/pipeline-16x9.test.js`
- **`packages/overworld-2d/src/daylight.js`** (31) — Luz do período do dia (parte PURA, ADR-0016). O Overworld pinta um retângulo em modo MULTIPLY por cima do mundo (abaixo da interface): manhã levemente quente, tarde neutra, entardecer dourado, noite azulada.
  - exporta: PERIODS:5, periodAt:13, isIndoor:20, daylight:26
  - usado por: `packages/overworld-2d/src/Overworld.js`, `tests/unit/pipeline-16x9.test.js`
- **`packages/overworld-2d/src/dialog.js`** (186) — DialogBox estilo GBA — dono: Overworld. API do contrato: say(), choice(), active, update().
  - exporta: DialogBox:19, default(DialogBox):185
  - classe DialogBox:19 — build:34, setBoxVisible:59, wrap:65, say:70, nextPage:88, choice:96, updateCursor:117, hideChoice:121, update:127, updateChoice:157, resolveChoice:165, finish:175
  - usa: `packages/core/src/constants.js`, `packages/core/src/services.js`, `packages/core/src/state/index.js`
  - usado por: `packages/overworld-2d/src/Overworld.js`
- **`packages/overworld-2d/src/logical-camera.js`** (75) — Parte PURA da resolução de render (sem Phaser): cálculo do fator k e câmera lógica. Testada em tests/unit/render-scale.test.js. Explicação completa: render-scale.js e ADR-0002.
  - exporta: MIN_SCALE:5, MAX_SCALE:6, clamp:8, resolveScale:15, setupCamera:22
  - usa: `packages/core/src/constants.js`
  - usado por: `packages/overworld-2d/src/render-scale.js`, `tests/unit/pipeline-16x9.test.js`, `tests/unit/render-scale.test.js`
- **`packages/overworld-2d/src/render-scale.js`** (106) — Resolução de RENDER independente da resolução LÓGICA (480x270, ADR-0016). ADR-0002. Como funciona:
  - exporta: MIN_SCALE:21, MAX_SCALE:21, resolveScale:21, setupCamera:21, getRenderScale:24, installTextResolution:27, applyToScene:59, applyRenderScale:67, installRenderScale:87, describeScale:105
  - funções: walkTexts:39, isWide:49, placeCamera:51
  - usa: `packages/core/src/constants.js`, `packages/overworld-2d/src/logical-camera.js`
  - libs: phaser
  - usado por: `apps/web/src/main.js`, `apps/web/src/ui/menus/screens.js`
- **`packages/overworld-2d/src/tiles.js`** (3) — Tiles: dados em @aventura/data-json/vanilla/tiles.json (podem ser sobrescritos por mods).
  - exporta: TILES:2
  - usa: `packages/core/src/data/registry.js`
  - usado por: `packages/overworld-2d/src/Overworld.js`

### scripts/

- **`scripts/start.js`** (42) — `npm start`: faz o build quando dist/ não existe OU está desatualizado (algum arquivo de apps/, packages/, mods/ ou vite.config.js mais novo que dist/index.html) e sobe o servidor
  - funções: newestMtime:12, needsBuild:24
  - libs: node:fs, node:path, node:child_process, node:url

### server/

- **`server/editor-api.js`** (217) — API do editor visual (/editor.html). ADR-0012. Segurança: só aceita pedidos DESTA máquina (loopback) com o cabeçalho `x-editor: 1` (um site de fora não
  - exporta: ROOT:14, setDataRoot:18, isAllowed:44, characterList:50, loadAll:54, saveMap:71, saveDialogs:103, checkCharacterPng:112, characterFrames:122, saveCharacter:130, runCheck:150, scheduleRebuild:162, handleEditor:204
  - funções: readJson:40, writeJson:41, fail:42, readBody:174
  - usa: `packages/data-json/src/index.js`, `tools/data/maps-module.mjs`, `server/players-api.js`
  - libs: node:fs, node:os, node:path, node:child_process, node:url
  - usado por: `server/server.js`, `tests/unit/autotile.test.js`, `tests/unit/editor.test.js`
- **`server/players-api.js`** (163) — Perfis de jogador no servidor (ADR-0013), no mesmo esquema do PokeRogue local (SavesDosJogadores). Cada navegador ganha um ID; os saves dele (localStorage do jogo) são copiados para
  - exporta: ID_RE:15, GAME_KEY:18, setPlayersDir:21, playersDir:25, readProfile:37, putProfile:44, summarize:71, listProfiles:96, searchProfiles:103, setNickname:111, restoreBackup:120, trashProfile:129, handlePlayers:148
  - funções: fail:27, fileOf:28, backupOf:29, checkId:30, writeAtomic:31, parse:68, readBody:139
  - libs: node:fs, node:os, node:path, node:crypto, node:url
  - usado por: `server/editor-api.js`, `server/server.js`, `tests/unit/players.test.js`
- **`server/server.js`** (112) — Servidor único: serve dist/ (estático) E WebSocket (/ws) na MESMA porta.
  - funções: lanUrls:86
  - usa: `server/session.js`, `server/editor-api.js`, `server/players-api.js`
  - libs: node:http, node:fs, node:os, node:path, node:url, ws
- **`server/session.js`** (15)
  - exporta: SIM:9, BattleSession:12
  - usa: `packages/core/src/engine/core.js`
  - libs: node:module, pokemon-showdown
  - usado por: `server/server.js`, `server/test-battle.js`, `tests/integration/battle-format.test.js`, `tests/integration/engine.test.js`, `tests/integration/replay.test.js`, `tools/battle/replay.mjs`
- **`server/test-battle.js`** (39) — Joga uma batalha completa contra a IA no simulador oficial (Node, sem navegador). Usa o protocolo novo ({ playerTeam, opponentTeam }) e o legado (nome de espécie).
  - funções: play:6
  - usa: `server/session.js`, `packages/core/src/engine/teams.js`

### tests/e2e/

- **`tests/e2e/e2e.mjs`** (382) — E2E com playwright-core (sem baixar browsers): usa o Chrome do sistema. CHROME_PATH=/usr/bin/google-chrome node tests/e2e.mjs
  - funções: ONLY:17, log:47, warn:48, sleep:49, tapBtn:51, scenario:90, verticalSlice:193, goldenFile:305, firstDiff:308, runRoute:315, rotaTeste:331
  - libs: playwright-core, node:child_process, node:http, node:net, node:fs, node:path, node:os, node:url

### tests/fixtures/

- **`tests/fixtures/testmaps.js`** (44) — Mapas de TESTE privados (QA do Overworld). NÃO entram no registro; registrados só via window.__ow.registerMaps.
  - exporta: test_a:2, test_b:28, TESTMAPS:43

### tests/

- **`tests/helpers.js`** (16) — Utilidades compartilhadas pelos testes (Node, sem navegador).
  - exporta: ROOT:6, require:7, PS:9, showdownAdapter:11
  - usa: `packages/core/src/showdown/adapter.js`
  - libs: node:module, node:path, node:url, pokemon-showdown
  - usado por: `tests/integration/battle-format.test.js`, `tests/regression/architecture.test.js`, `tests/regression/bdd-traceability.test.js`, `tests/regression/showdown-lock.test.js`, `tests/unit/adjust.test.js`, `tests/unit/autotile.test.js`, `tests/unit/battle-stage.test.js`, `tests/unit/battle3d.test.js`, `tests/unit/data-registry.test.js`, `tests/unit/format-policy.test.js`, `tests/unit/local-sprites.test.js`, `tests/unit/migrate.test.js` … +1

### tests/integration/

- **`tests/integration/battle-format.test.js`** (64) — TC-S01-090..093: batalha real no Showdown com o formato do save, semente e log JSON (replay).
  - funções: play:14
  - usa: `server/session.js`, `packages/core/src/format/FormatPolicyEngine.js`, `packages/core/src/data/wild.js`, `tests/helpers.js`
  - libs: node:test, node:assert
- **`tests/integration/engine-log.test.js`** (55) — TC-S01-094: log JSON por batalha via Engine (backend local @pkmn/sim) + invariante de HP.
  - usa: `packages/core/src/engine/index.js`, `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`, `packages/core/src/format/index.js`, `packages/core/src/data/wild.js`, `packages/core/src/battle/invariants.js`
  - libs: node:test, node:assert
- **`tests/integration/engine.test.js`** (142) — Testes do motor de batalha, em Node: Showdown oficial (BattleSession) e LocalEngine (@pkmn/sim). - protocolo (chunk com lines + request), HP persistente, status, cura, passTurn, validação.
  - funções: test:9, showdownBackend:15, localBackend:20, waiter:27, hasReq:41, cond:42, suite:44
  - usa: `server/session.js`, `packages/core/src/engine/local.js`, `packages/core/src/engine/teams.js`
  - libs: node:assert
- **`tests/integration/replay.test.js`** (72) — TC-S02-040..042: replay a partir do log JSON (Showdown travado + semente + escolhas + ações do jogo).
  - funções: record:12
  - usa: `server/session.js`, `packages/core/src/battle/log.js`, `packages/core/src/battle/replay.js`, `packages/core/src/battle/replay-text.js`, `packages/core/src/data/wild.js`, `packages/core/src/format/index.js`
  - libs: node:test, node:assert

### tests/regression/

- **`tests/regression/architecture.test.js`** (57) — TC-S01-102..104: regras de arquitetura (ADR-0001). Acumulativo: não enfraquecer sem [PO]+[QA].
  - funções: files:8, rel:16
  - usa: `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/regression/bdd-traceability.test.js`** (36) — TC-S01-105: todo caso BDD (de todas as sprints) tem teste automatizado OU está marcado como manual/e2e.
  - funções: walk:8
  - usa: `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/regression/showdown-lock.test.js`** (29) — TC-S01-100..101: vendor/showdown.lock.json x o que está instalado (sem drift silencioso).
  - usa: `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path

### tests/unit/

- **`tests/unit/adjust.test.js`** (49) — TC-S02-010..012: ajuste de Pokémon "AJUSTAR" ao formato do save.
  - funções: bad:10
  - usa: `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`, `packages/core/src/format/FormatPolicyEngine.js`, `tests/helpers.js`
  - libs: node:test, node:assert
- **`tests/unit/autotile.test.js`** (96) — US-025: mapa e personagens no estilo "vila aconchegante" — bordas automáticas, arte gerada, portas.
  - usa: `tests/helpers.js`, `packages/overworld-2d/src/autotile.js`, `packages/core/src/data/registry.js`, `tools/art/generate.mjs`, `server/editor-api.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/battle-stage.test.js`** (64) — TC-S01-070..073: smoke do palco de batalha 3D — fallback automático para sprite 2D.
  - usa: `packages/battle-3d/src/stage.js`, `packages/data-json/src/index.js`, `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/battle3d.test.js`** (142) — TC-S03-001..008: batalha 3D (ADR-0009) — partes sem navegador: GIF, .glb, geometria do palco, decisão de visual, importador de modelos e configuração "BATALHA 3D".
  - funções: fixture:18, tinyGif:21
  - usa: `tests/helpers.js`, `packages/battle-3d/src/webgl/gif.js`, `packages/battle-3d/src/webgl/glb.js`, `packages/battle-3d/src/webgl/stage3d.js`, `packages/battle-3d/src/webgl/math.js`, `packages/battle-3d/src/stage.js`, `tools/assets/import-local-models.mjs`, `packages/data-json/src/index.js`, `packages/core/src/data/registry.js`, `packages/core/src/state/index.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/codemap.test.js`** (47) — Mapa do código (tools/codemap.mjs): referência rápida de arquivos, funções e dependências.
  - usa: `tools/codemap.mjs`
  - libs: node:test, node:assert, node:path, node:url
- **`tests/unit/data-registry.test.js`** (66) — TC-S01-060..064: dados JSON, schemas e precedência de mods.
  - funções: schemaFor:10
  - usa: `packages/core/src/data/registry.js`, `packages/data-json/src/index.js`, `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/dialogs.test.js`** (53) — TC-S04-040..044: falas separadas em packages/data-json/vanilla/dialogs.json (ADR-0011).
  - usa: `packages/core/src/data/dialogs.js`, `packages/core/src/data/registry.js`, `packages/data-json/src/index.js`
  - libs: node:test, node:assert
- **`tests/unit/editor.test.js`** (114) — TC-S04-050..056: editor visual (server/editor-api.js + apps/web/src/editor/text.js). ADR-0012. Tudo roda numa CÓPIA temporária dos dados: os arquivos do projeto não mudam.
  - funções: copy:17, read:21, png:24
  - usa: `server/editor-api.js`, `apps/web/src/editor/text.js`, `tools/data/maps-module.mjs`, `apps/web/src/editor/chars.js`
  - libs: node:test, node:assert, node:fs, node:os, node:path, node:zlib, node:url, \.\.\
- **`tests/unit/format-policy.test.js`** (55) — TC-S01-050..056: FormatPolicyEngine (com o Showdown travado).
  - funções: mon:9
  - usa: `packages/core/src/format/FormatPolicyEngine.js`, `packages/core/src/format/formats.js`, `tests/helpers.js`
  - libs: node:test, node:assert
- **`tests/unit/game-speed.test.js`** (40) — US-026: velocidade do jogo pedida pelo RetroHub (apps/web/src/speed.js).
  - usa: `apps/web/src/speed.js`
  - libs: node:test, node:assert
- **`tests/unit/gamepad.test.js`** (71) — TC-S04-070..074: controle nativo (Gamepad API) em apps/web/src/input.js, com navegador falso.
  - funções: pad:14, frame:15
  - usa: `apps/web/src/input.js`
  - libs: node:test, node:assert
- **`tests/unit/local-sprites.test.js`** (86) — TC-S01-074..075: sprites gen3 importados da cópia local do repositório de sprites do Showdown.
  - usa: `tests/helpers.js`, `tools/assets/import-local-sprites.mjs`, `packages/core/src/data/registry.js`, `packages/core/src/battle/protocol.js`, `packages/core/src/sprite-styles.js`, `packages/battle-3d/src/stage.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/migrate.test.js`** (37) — TC-S01-030..032
  - usa: `packages/core/src/state/migrate.js`, `packages/data-json/src/index.js`, `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/pc-box.test.js`** (49) — TC-S02-001..004: PC Box (guardar/sacar) sem perder Pokémon.
  - funções: fresh:7
  - usa: `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`
  - libs: node:test, node:assert
- **`tests/unit/pipeline-16x9.test.js`** (121) — US-028 / ADR-0016: tela 480x270, Y-sorting, luz do dia, arte externa com fallback, paleta sem preto/branco puros.
  - usa: `packages/core/src/constants.js`, `packages/overworld-2d/src/logical-camera.js`, `packages/overworld-2d/src/daylight.js`, `packages/overworld-2d/src/custom-art.js`, `packages/core/src/data/registry.js`, `tools/art/generate.mjs`, `packages/overworld-2d/src/autotile.js`
  - libs: node:test, node:assert
- **`tests/unit/players.test.js`** (82) — TC-S04-060..065: perfis de jogador (server/players-api.js) e Admin. ADR-0013. Roda numa pasta temporária.
  - funções: save:13
  - usa: `server/players-api.js`
  - libs: node:test, node:assert, node:fs, node:os, node:path
- **`tests/unit/polish.test.js`** (26) — TC-S04-001/003: acabamento da Sprint 4 — textos da batalha e pré-carregamento do simulador.
  - usa: `packages/core/src/battle/protocol.js`, `packages/core/src/engine/index.js`
  - libs: node:test, node:assert
- **`tests/unit/profile.test.js`** (36) — TC-S04-066..067: sincronização do perfil no jogo (apps/web/src/profile.js), com localStorage e fetch falsos.
  - usa: `apps/web/src/profile.js`
  - libs: node:test, node:assert
- **`tests/unit/render-scale.test.js`** (63) — TC-S01-001..004: resolução de render (ADR-0002). Lógica pura, sem Phaser.
  - funções: fakeCam:22
  - usa: `packages/overworld-2d/src/logical-camera.js`
  - libs: node:test, node:assert
- **`tests/unit/restore.test.js`** (35) — TC-S02-020..021: desfazer a troca de formato (restaurar backup) e desfazer o desfazer.
  - usa: `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`
  - libs: node:test, node:assert
- **`tests/unit/rng.test.js`** (26) — TC-S01-020, TC-S01-021
  - usa: `packages/core/src/rng.js`, `packages/core/src/state/index.js`
  - libs: node:test, node:assert
- **`tests/unit/seed.test.js`** (91) — TC-S04-010..014 (seed da run) e TC-S04-020 (roteiro x mapa da rota de teste). ADR-0010.
  - usa: `packages/core/src/run/seed.js`, `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`, `packages/data-json/src/index.js`, `packages/core/src/data/registry.js`, `apps/web/src/testroute/script.js`
  - libs: node:test, node:assert
- **`tests/unit/slots.test.js`** (29) — TC-S02-030..031: três saves no título.
  - usa: `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`
  - libs: node:test, node:assert
- **`tests/unit/state.test.js`** (97) — TC-S01-040..046: save por slot, formato por save, PC Box, invariantes, backup.
  - funções: fresh:11
  - usa: `packages/core/src/state/index.js`, `packages/core/src/state/storage.js`, `packages/core/src/format/index.js`, `tests/helpers.js`
  - libs: node:test, node:assert, node:fs, node:path
- **`tests/unit/transition-lock.test.js`** (16) — TC-S01-080
  - usa: `packages/core/src/battle/transition-lock.js`
  - libs: node:test, node:assert

### tools/art/

- **`tools/art/generate.mjs`** (94) — Gera a arte PLACEHOLDER do mundo (ADR-0016): tiles 16x16 com bordas automáticas, objetos altos (árvores 32x32) e personagens 16x32. Arte externa em assets/custom/ (custom.json) substitui qualquer quadro sem mudar o có...
  - exporta: build:25, modelManifest:38
  - funções: scaleUp:19, exportModels:54, main:65
  - usa: `tools/art/lib/png.mjs`, `tools/art/lib/tiles.mjs`, `tools/art/lib/chars.mjs`
  - libs: node:fs, node:path, node:url
  - usado por: `tests/unit/autotile.test.js`, `tests/unit/pipeline-16x9.test.js`

### tools/art/lib/

- **`tools/art/lib/chars.mjs`** (203) — Personagens 16x32 (proporção de "vila aconchegante": cabeça grande, contorno marrom escuro). Folha 48x128: 3 colunas (parado, passo 1, passo 2) x 4 linhas (baixo, cima, esquerda, direita).
  - exporta: FW:8, FH:9, DIRS:10, OUTLINE:164, makeCharacter:177, CHARACTERS:194
  - funções: put:108, fill:109, styled:112, frameRows:143, legend:165
  - usa: `tools/art/lib/png.mjs`
  - usado por: `tools/art/generate.mjs`
- **`tools/art/lib/png.mjs`** (90) — PNG mínimo (RGBA 8 bits) e uma tela de pixels para desenhar por código. Sem dependências.
  - exporta: hex:22, mix:26, Pix:28, rng:70, seedOf:74, packAtlas:77
  - funções: crc32:9, chunk:14
  - classe Pix:28 — inb:30, get:31, set:32, rect:42, fill:43, blit:44, copy:45, flipX:46, circle:47, art:49, png:53
  - libs: node:zlib
  - usado por: `tools/art/generate.mjs`, `tools/art/lib/chars.mjs`, `tools/art/lib/tiles.mjs`
- **`tools/art/lib/tiles.mjs`** (501) — Tiles 16x16 no estilo "vila aconchegante" (ADR-0016): cores quentes, contorno marrom escuro (nunca preto puro), sombras puxadas para o roxo/azul (hue shift), luz vinda de cima/esquerda.
  - exporta: T:11, PAL:13, grass:47, forestFloor:67, path:91, water:106, tall:135, tallOver:143, treeObject:155, roof:193, wall:224, house:225, door:235, fence:245, flowers:260, sign:268, rock:276, cliff:293, bush:307, soil:320, crops:325, bridge:337, floorIn:350, wallIn:362, counter:383, mat:389, table:395, bed:403, bookshelf:411, plant:422, healer:429, caveFloor:436, caveWall:442, allTiles:462, objects:495
  - funções: C:12, shade:33, shadow:35, hash:40, tuft:43, edgeDist:77, blades:122, siding:210
  - usa: `tools/art/lib/png.mjs`
  - usado por: `tools/art/generate.mjs`

### tools/assets/

- **`tools/assets/import-local-models.mjs`** (74) — Importa os "modelos" animados (GIFs renderizados de modelos 3D) do repositório de sprites do Showdown para apps/web/public/assets/models/ani/{front,back}/<id>.gif e atualiza assets/models/manifest.json.
  - exporta: parseModelName:22
  - funções: toId:16, wantedIds:34, main:43
  - usa: `packages/core/src/data/registry.js`
  - libs: node:fs, node:path, node:url
  - usado por: `tests/unit/battle3d.test.js`
- **`tools/assets/import-local-sprites.mjs`** (89) — Importa sprites de uma cópia local do repositório de sprites do Smogon/Showdown para apps/web/public/assets/sprites/<set>[-back]/<id>.<ext> e atualiza o manifest (sem apagar os outros sets).
  - exporta: GENS:19, parseSpriteName:30
  - funções: psid:27, gameIds:48, main:54
  - usa: `packages/core/src/data/registry.js`, `packages/core/src/battle/protocol.js`
  - libs: node:fs, node:path, node:url
  - usado por: `tests/unit/local-sprites.test.js`
- **`tools/assets/make-test-glb.mjs`** (17) — Gera um .glb de teste (uma Poké Bola low-poly: metade vermelha, metade branca) para provar o caminho "modelo 3D" do palco sem depender de assets de terceiros.
  - usa: `packages/battle-3d/src/webgl/glb.js`
  - libs: node:fs, node:path, node:url

### tools/battle/

- **`tools/battle/replay.mjs`** (24) — Reexecuta logs de batalha (JSON) no Showdown travado e confere se dá o mesmo resultado. Uso: npm run replay -- <arquivo.json> [--verbose]
  - usa: `server/session.js`, `packages/core/src/battle/replay.js`, `packages/core/src/battle/replay-text.js`
  - libs: node:fs

### tools/

- **`tools/codemap.mjs`** (338) — Mapa do código (estilo "code graph"): lista cada arquivo JS/TS com descrição, o que exporta, funções/métodos (com linha), de quem depende e quem o usa. Serve de referência rápida
  - exporta: parseArgs:18, htmlToJs:57, describe:73, analyze:92, buildMap:212, mapParts:218
  - funções: listFiles:31, workspaces:136, stripJsonComments:156, tsPaths:167, resolveImport:182, fmt:210
  - libs: node:fs, node:path, node:child_process, node:url
  - usado por: `tests/unit/codemap.test.js`

### tools/data/

- **`tools/data/extract-dialogs.mjs`** (36) — Migração (rodada uma vez na Sprint 4): tira as falas dos mapas e das cenas e junta em packages/data-json/vanilla/dialogs.json. Uso: node tools/data/extract-dialogs.mjs [--write]
  - libs: node:fs, node:path, node:url
- **`tools/data/extract-showdown.mjs`** (39) — Gera packages/data-json/base-showdown/species.json a partir do pacote `pokemon-showdown` instalado (versão fixada em vendor/showdown.lock.json). Camada 1 da precedência de dados:
  - libs: node:fs, node:path, node:module, node:url, pokemon-showdown
- **`tools/data/maps-module.mjs`** (36) — Gera packages/data-json/src/maps.generated.js a partir de vanilla/maps/index.json. Assim, mapa novo = arquivo JSON + nome no index.json (o editor faz os dois sozinho).
  - exporta: ROOT:8, mapsModuleSource:10, writeMapsModule:23
  - libs: node:fs, node:path, node:url
  - usado por: `server/editor-api.js`, `tests/unit/editor.test.js`
- **`tools/data/validate.mjs`** (313) — Validador de dados do jogo. Uso: npm run check:data (node tools/data/validate.mjs) 1. schemas JSON + integridade (registry.validateGameData), com os mods de mods/*/ aplicados
  - exporta: readModsFromDisk:22
  - funções: err:37, warn:38, toId:45, checkText:48, moveOk:60, range:110, checkSet:119, walkableTile:143, inMap:144, key:264
  - usa: `packages/core/src/data/registry.js`, `packages/core/src/data/dialogs.js`, `packages/core/src/data/encounters.js`, `packages/core/src/data/items.js`, `packages/core/src/data/wild.js`
  - libs: node:module, node:url, node:fs, node:path, pokemon-showdown

### ./

- **`vite.config.js`** (34)
  - exporta: default(defineConfig):11
  - libs: node:path, node:url, vite
