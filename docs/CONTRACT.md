# CONTRATO TÉCNICO (leia inteiro antes de mexer em qualquer coisa)

> **Atualização da Sprint 1 (v0.2.0).** O código saiu de `src/` e foi para pacotes (ADR-0001). Onde este
> documento citar caminhos antigos, vale a tabela abaixo. As regras de "8 agentes" e de portas continuam como referência.

| Antes | Agora |
|---|---|
| `src/main.js`, `input.js`, `audio*`, `scenes/{Boot,Title,Menu}`, `ui/` | `apps/web/src/...` |
| `src/engine/**`, `src/state/**`, `src/battle/{protocol,capture,exp}.js`, `src/data/*.js`, `src/config.js` | `packages/core/src/...` (`config.js` → `constants.js`) |
| `src/scenes/Overworld.js`, `src/ui/dialog.js`, `src/world/tiles.js` | `packages/overworld-2d/src/...` |
| `src/scenes/Battle.js`, `src/battle/{ui,party,transition,sprites,moves}.js` | `packages/battle-3d/src/2d/...` |
| `src/maps/*.js`, espécies, itens, encontros, tiles | `packages/data-json/vanilla/*.json` (+ `mods/<nome>/override.json`) |
| `public/`, `index.html` | `apps/web/public/`, `apps/web/index.html` |

APIs que mudaram na Sprint 1:
- `packages/core` **não importa Phaser nem DOM**. Input e áudio chegam por `registerServices({input, audio})` (`core/services.js`).
- `state.addMon(mon)` → `'party' | 'box'` (party cheia vai para o PC: `state.box`).
- Saves por slot: `aventura-save-save-N` (v2). `state.load(slot)` migra o v1 (`gba-base-save-v1`) via `migrateSave`.
- `state.format` (padrão `gen9anythinggoes`), `state.setFormat(id, policy)` (backup + auditoria), `state.rng.world` / `state.rng.battle`.
- `state.settings.renderScale` (`'auto'` ou 1–6) e `state.settings.remoteSprites`; `onSettingsChange(fn)`.
- `engine.startBattle({..., format, seed, meta})` abre um log JSON; `engine.finishLog(result)` fecha; `state.recordBattleLog(log)`.
- Antes de lançar a batalha: `transitionLock.acquire(...)`; a batalha solta ao terminar ou ser abortada.
- Sprites: `spriteSources(species, back)` tenta o local (manifest) e depois o remoto. Modelos 3D: `BattleStage.resolveVisual()`.
- Sprint 2: `state.depositMon(i)` / `withdrawMon(i)` → `{ok, reason?}`; `state.adjustMon('party'|'box', i, policy)`;
  `state.restoreBackup(key)` / `undoableFormatChange()` / `backupSlot(slot)` / `latestSlot()` / `hasAnySave()`;
  `policy.suggestAdjustment(format, mon, candidatos)`; `replayLog(log, sim)` e `logToTurns(log)` em `core/battle/`.
  O log de batalha tem `playerHp` e `choices` com `{action:'heal'|'pass'}`.
- Sprint 3: `state.settings.battle3d`; `BattleStage.resolveVisual` pode devolver `{kind:'animated', url}`; manifesto de
  modelos ganhou `animated: {front:[ids], back:[ids]}`. Na cena de batalha, `this.view3d` (ou null) e os sprites
  de `this.sprites` são proxies: animar o sprite anima o 3D. `decodeGif`, `parseGlb`, `Stage3D` em `battle-3d/webgl/`.
- Sprint 4: seed da run em `core/run/seed.js` (`parseSeed`, `deriveSeeds`, `formatSeed`); `state.newGame(..., { runSeed, runSeedMode })`,
  `state.runSeed`/`runSeedMode` (no save), `state.settings.seedMode`/`seed`, `TEST_SLOT` ('save-9'); `engine.warmup()`.
  Falas: `core/data/dialogs.js` (`say(chave, vars)`, `line`, `DIALOGS`), dados em `vanilla/dialogs.json`; os mapas não têm texto (ADR-0011).
  Editor (ADR-0012): `/editor.html` + API local `/api/editor/{data,map,dialogs,character,check}` (server/editor-api.js; loopback + header `x-editor: 1`);
  `?testar=<mapa>&x&y` aplica o mapa do editor (localStorage `aventura.editor.preview`) como mod temporário; mapas via `maps.generated.js` (`npm run data:maps`);
  personagens de NPC = `manifest.json` (character:true, menos player*).
  Jogadores (ADR-0013): `GET /api/jogadores/novo`, `GET|PUT /api/jogadores/<id>` (server/players-api.js → SavesDosJogadores/); no jogo `apps/web/src/profile.js`
  (`initProfile`, `getPlayerId`, `?vincular=<id>`); admin em `/api/editor/admin/{busca,jogador,baixar,enderecos,apelido,restaurar,apagar}`.
  Rota de teste: `?teste` → `window.__testRoute.run(script?)` (ver docs/testing/ROTA-TESTE.md).
- Câmera: sempre origem (0,0) e zoom = escala de render; posições continuam em pixels lógicos 240x160 (ADR-0002).


Projeto: jogo 2D estilo GBA (Phaser 3 + Vite, JS ESM), batalhas pelo simulador do Pokémon Showdown.
Meta: rodar no navegador do PC (teclado) e no celular (botões touch estilo GBA). UI em **português do Brasil**.
Resolução lógica: 240x160, tile 16px. Arte e música **originais/procedurais** (nada de assets ripados).

## Regras de convivência (8 agentes trabalhando ao mesmo tempo no mesmo diretório)
1. **Só edite arquivos que você é dono** (tabela abaixo). Precisa de mudança em arquivo alheio? Peça no relatório final; não edite.
   Exceção: `packages/data-json/vanilla/tiles.json` (lido por `packages/overworld-2d/src/tiles.js`) aceita linhas novas (append) de qualquer um, com Edit (nunca Write).
2. **Não rode `npm install`** (só o agente Engine/Infra instala dependências). Pacotes já instalados: phaser, ws, pokemon-showdown, vite, concurrently.
   Se precisar de pacote novo, peça ao Engine/Infra no relatório.
3. O projeto **precisa continuar compilando o tempo todo**: não quebre imports/exports do contrato. Mudou algo interno? Tudo bem. Mudou assinatura pública? Não.
4. Para testar: use portas próprias (veja "Portas") e `npx vite build --outDir /tmp/dist-<seu-papel>` (não escreva em `dist/`).
   Navegador headless: `/usr/bin/google-chrome` com Python playwright (`python3 -I script.py`, `executable_path='/usr/bin/google-chrome', args=['--no-sandbox']`).
   O sandbox não acessa play.pokemonshowdown.com (sprites caem no placeholder; é esperado).
5. Seja objetivo: entregue o que está nos critérios de aceite, teste, e pare. Sem refatorações gratuitas. Relatório final: no máximo 150 palavras (o que fez, o que falta, pedidos a outros).
6. Dev servers que você abrir, feche ao terminar (`pkill -f "<sua porta>"`). Nunca mate processos de outras portas.

## Portas
| Papel | vite | server ws |
|---|---|---|
| Engine/Infra | 5180 | 3010 |
| Mobile/Input | 5181 | 3011 |
| Overworld | 5182 | 3012 |
| Batalha | 5183 | 3013 |
| Sistemas | 5184 | 3014 |
| Arte | 5185 | 3015 |
| Áudio | 5186 | 3016 |
| Level design | 5187 | 3017 |
Servidor: `PORT=3011 node server/server.js`. Cliente aponta para ele com `?ws=ws://localhost:3011` na URL.
Dica: `npx vite --port 5181 --strictPort`.

## Donos dos arquivos
| Agente | Dono de |
|---|---|
| 1 Engine/Infra | `server/**`, `src/engine/**`, `package.json`, `vite.config.js`, `tests/**`, `scripts/**`, `README.md` |
| 2 Mobile/Input | `index.html`, `src/main.js`, `apps/web/src/input.js`, `src/ui/touch*`, `src/ui/*.css`, `public/manifest*`, `public/icons/**`, `public/sw.js` |
| 3 Overworld | `src/scenes/Overworld.js`, `packages/overworld-2d/src/dialog.js`, `src/world/**` (exceto `tiles.js`: append livre) |
| 4 Batalha | `src/scenes/Battle.js`, `src/battle/**` |
| 5 Sistemas | `src/state/**`, `src/scenes/Title.js`, `src/scenes/Menu.js`, `src/ui/menus/**` |
| 6 Arte | `src/scenes/Boot.js`, `public/assets/**`, `tools/art/**` |
| 7 Áudio | `apps/web/src/audio.js`, `src/audio/**` |
| 8 Level design/Roteiro | `src/maps/**`, `src/data/**` |
Docs (`docs/**`) e `src/config.js`: do produtor (não editar).

## Cenas e fluxo
`Boot` (Arte) → `Title` (Sistemas) → `Overworld` (Overworld). Overworld abre `Menu` (Sistemas) com Start e lança `Battle` (Batalha).
- Abrir menu: `this.scene.launch('Menu'); this.scene.pause();` — Menu, ao fechar, faz `this.scene.resume('Overworld'); this.scene.stop();`
- Iniciar batalha: `this.scene.launch('Battle', data); this.scene.pause();` onde `data` é
  `{ wild: {species, level} }` **ou** `{ trainer: {id, name, party:[{species, level}], reward?: number, flag: 'string'} }`.
- Fim da batalha: Battle faz `this.scene.resume('Overworld', {result}); this.scene.stop();`, `result` ∈ `'win'|'lose'|'run'|'caught'`.
  Overworld escuta `this.events.on('resume', (sys, data) => ...)`. Em `'lose'`: `state.healParty()` e teleporta para `state.lastHeal`.
  Em `'win'` de treinador: Battle já chamou `state.flags[trainer.flag]=true` e creditou `reward` em `state.money`.

## Input — `apps/web/src/input.js` (dono: Mobile/Input)
```js
import { input } from './input.js';
input.isDown('up')        // segurado agora (teclado, touch ou gamepad)
input.justPressed('a')    // true só no frame em que apertou (consumido no fim do frame)
input.justReleased('a')
// botões: 'up','down','left','right','a','b','start','select','l','r'
```
Teclado (PC): setas/WASD = direções · Z/Espaço = A · X/Backspace = B · Enter = Start · Shift = Select · Q/E = L/R.
**Nenhuma cena usa `this.input.keyboard` do Phaser**; só `input`. `main.js` chama `input.endFrame()` em `game.events.on('poststep')`.
Primeiro gesto do usuário chama `audio.unlock()`.
Controle (v0.7.1): `input.poll()` a cada `prestep`; mapa em localStorage `aventura-controle-v1` (`{layout:'xbox'|'nintendo', custom}`).
API: `pads`, `padLayout`, `setPadLayout(l)`, `padMap()`, `bindPad(btn, 'b3'|'a1+'|'h9')`, `resetPad()`, `padRaw()`, `padSuspended`, `onPad(fn)` (eventos `conectado`, `desconectado`, `som-bloqueado`).
Toque: desligado (`MOBILE_ENABLED=false` em `ui/touch.js`; `?touch=1` liga para teste; DEBT-013).

## Áudio — `apps/web/src/audio.js` (dono: Áudio)
```js
import { audio } from './audio.js';
audio.unlock();                       // chamado pelo input no 1º gesto (WebAudio exige)
audio.playMusic('title'|'town'|'route'|'indoor'|'battle'|'victory'|'cave'); // troca com crossfade curto; mesma faixa = no-op
audio.stopMusic();
audio.sfx('select'|'cancel'|'bump'|'step'|'door'|'text'|'hit'|'superhit'|'resisted'|'faint'|'heal'|'encounter'|'levelup'|'ball'|'caught'|'item');
audio.setVolume(0..1); audio.setMuted(bool); audio.muted
```
Tudo sintetizado com WebAudio (osciladores/ruído), sem arquivos. Seguro de chamar antes do unlock (no-op/enfileira).

## Estado/save — `packages/core/src/state/index.js` (dono: Sistemas)
```js
import { state } from '../state/index.js';
state.party   // [{ species, nickname?, level, exp, hp|null, maxHp|null, moves:[string], ability, status|null }]
state.bag     // { potion: 3, pokeball: 5, ... }   (ids de item em src/data/items.js)
state.money   // number
state.flags   // { [flag]: true }   (NPC já falou, treinador derrotado, item pego, etc.)
state.player  // { map, x, y, facing }
state.lastHeal // { map, x, y }  (último Centro de Cura)
state.newGame(starterSpecies)  state.save()  state.load()  state.hasSave()  state.clear()
state.healParty()
state.toShowdownSet(mon) -> string      // texto de import do Showdown para 1 mon
state.partyTeamText() -> string         // sets separados por linha em branco
state.syncFromRequest(sidePokemon)      // após batalha: copia hp/maxHp/status do `request.side.pokemon` (mesma ordem da party)
state.gainExp(index, amount) -> { leveledUp, newLevel, learned: [moveName] }
state.addMon({species, level}) -> bool  // false se party cheia (6)
state.useItem(id)  state.addItem(id, n)
```
Autosave: Sistemas salva em `localStorage` (chave `gba-base-save-v1`) ao trocar de mapa e ao fechar batalha.

## Engine de batalha — `packages/core/src/engine/index.js` (dono: Engine/Infra)
Abstrai o simulador do Showdown. Dois backends com a mesma API: WebSocket (servidor Node) e **local no navegador** (@pkmn/sim) — assim o jogo roda até em hospedagem estática. Seleção automática: tenta WS same-origin, se falhar usa local; `?engine=local|ws` força.
```js
import { engine } from '../engine/index.js';
await engine.connect();                         // resolve quando pronto; rejeita com Error
const off = engine.onMessage(fn);               // fn({type:'chunk', lines:[...], request|null}) | fn({type:'error', message})
engine.startBattle({ playerTeam: '<import text>', opponentTeam: '<import text>', playerHp: [ {hp, status}|null, ... ] });
engine.choose('move 1' | 'switch 2');           // validado: /^(move [1-4]|switch [1-6])$/
engine.end();                                   // encerra e libera
engine.healActive(amount);                      // cura o mon ativo do jogador (item em batalha); emite linha `|-heal|p1a: Nome|cur/max|[from] item` num chunk
engine.passTurn();                              // best-effort: o jogador "passa" o turno (usar item/bola gasta o turno); `engine.canPass` = false se não suportado (aí item é grátis)
```
`playerHp[i]` (opcional) = hp atual do i-ésimo mon da party (a batalha deve começar com esse HP; `null` = cheio). Formato: o do save (`policy.battleRules(state.format)`, padrão AG).
Formato das linhas = protocolo do Showdown (`|switch|`, `|move|`, `|-damage|`...). `request` = JSON do Showdown (`active`, `side.pokemon`, `forceSwitch`, `wait`).

## Formato de mapa — `src/maps/<id>.js` (dono: Level design; loader: Overworld)
```js
export default {
  id: 'route1', name: 'Rota 1', music: 'route'|'town'|'indoor'|'cave',
  rows: ['####', '#..#', ...],               // todas as linhas com o mesmo comprimento; chars em src/world/tiles.js
  start: {x, y},                             // ponto de partida de novo jogo (só no mapa inicial)
  encounters: 'route1' | null,               // chave em ENCOUNTERS (src/data/encounters.js)
  warps: [ { x, y, to: 'house1', tx, ty, facing: 'up' } ],   // pisar no tile (x,y) leva a mapa `to` na posição (tx,ty)
  npcs: [ { id, x, y, sprite: 'npc_boy', facing: 'down',
            dialog: ['linha 1', 'linha 2'],              // exibida em sequência
            flagDialog?: { flag: 'x', dialog: [...] },   // se state.flags[flag], usa este diálogo
            role?: 'healer'|'shop'|'item',               // healer: cura a party; item: dá `item` uma vez (flag `id`)
            item?: 'potion',
            trainer?: { id, name, party:[{species, level}], reward, flag, sight: 4 } } ],
  signs: [ { x, y, text: ['...'] } ],
}
```
Registro: `src/maps/index.js` exporta `MAPS = { [id]: map }` e `getMap(id)`.
Mapas esperados (Level design): `vila_aurora` (cidade inicial), `casa_jogador` (interior), `lab` (laboratório, escolha do inicial opcional), `centro_cura`, `rota1`, `bosque` (grama alta + treinador), `caverna` (opcional).

## Tiles — `packages/data-json/vanilla/tiles.json` (lido por `packages/overworld-2d/src/tiles.js`) (append livre)
`TILES = { [char]: { texture, solid, encounter?, warp? } }`. Arte gera todas as texturas `tile_<nome>` listadas lá (16x16).
Animação de água/flores: opcional (Arte pode gerar `tile_water` com 2 frames `tile_water_1`; Overworld alterna).

## Sprites de personagem (Arte → Overworld)
Atlas Phaser `player`, `npc_boy`, `npc_girl`, `npc_oldman`, `npc_nurse`, `npc_trainer`: frames 16x16 nomeados `${dir}_${n}` com dir ∈ `down|up|left|right`, n ∈ 0 (parado), 1, 2 (andando).
Boot cria anims `${key}-walk-${dir}` (frames n=1,0,2,0; frameRate 8) e `${key}-idle-${dir}`. Pokémon continuam vindo do Showdown (`gen3`/`gen3-back`) com placeholder gerado em `Battle`.
UI extra da Arte: texturas `ui_arrow` (seta de "continuar" 8x8), `ui_hpbar_*` opcionais.

## Dados (Level design)
- `src/data/species.js`: `SPECIES[name] = { types:[..], baseExp, catchRate (3-255), learnset:{ [level]: 'Move' }, startMoves:[4 moves], ability }` (≥ 25 espécies Gen 3).
- `src/data/wild.js`: `makeWildSet(species, level) -> string` (texto de import do Showdown) e `makeMonData(species, level)` → objeto de party.
- `src/data/encounters.js`: `ENCOUNTERS = { rota1: { rate: 0.15, entries: [{species, min, max, weight}] }, ... }`.
- `packages/data-json/vanilla/items.json`: `ITEMS = { potion: {name:'Poção', heal:20, price:300, desc}, pokeball: {name:'Poké Bola', ball:1, price:200}, ... }`.
- Textos de falas em PT-BR, tom leve, nomes originais para cidades/personagens.

## Texto/diálogo — `packages/overworld-2d/src/dialog.js` (dono: Overworld)
```js
const dlg = new DialogBox(scene);            // caixa estilo GBA na base da tela, depth alto
dlg.say(['linha 1','linha 2'], () => {...}); // A avança; efeito máquina de escrever; B acelera
dlg.choice(['SIM','NÃO'], (i) => {...});     // menu de escolha
dlg.active                                   // bool — Overworld congela movimento enquanto true
dlg.update();                                // chamar no update da cena
```
