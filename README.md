# GBA Base — jogo 2D estilo GBA com batalhas do Pokémon Showdown

Jogo em **Phaser 3 + Vite** (JS ESM, tela 480x270 16:9, UI em PT-BR) cujas batalhas rodam no simulador do
Pokémon Showdown. Joga-se no PC com **controle** (Xbox, PlayStation, Switch ou USB genérico) ou teclado.
O celular (botões de toque) está **desligado por enquanto** (DEBT-013).

O motor de batalha tem **dois backends** com a mesma API (`packages/core/src/engine/index.js`):

| Backend | Onde roda o simulador | Quando é usado |
|---|---|---|
| WebSocket | Servidor Node (`pokemon-showdown` oficial) | automático, se o servidor responder |
| Local | No navegador (`@pkmn/sim`) | fallback automático — funciona em hospedagem estática |

`?engine=local` ou `?engine=ws` na URL força um deles; `?ws=ws://host:porta` aponta para outro servidor.

## Rodar no PC
```bash
npm install
npm start          # builda (se faltar dist/) e sobe site + WebSocket em http://localhost:3001
npm run dev        # desenvolvimento: servidor (3001) + vite com hot reload (http://localhost:5173)
```
Variáveis: `PORT` (padrão 3001), `HOST` (padrão 0.0.0.0; use 127.0.0.1 para só local).
Teclado: setas/WASD andam · Z/Espaço = A · X/Backspace = B · Enter = Start · Shift = Select · Q/E = L/R.

## Jogar com controle
Ligue o controle (USB ou Bluetooth) e **aperte qualquer botão**: o navegador só mostra o controle depois disso.
Aparece o aviso "🎮 Controle conectado".

| GBA | Controle (layout XBOX, padrão) | Layout NINTENDO |
|---|---|---|
| Andar | direcional ou analógico esquerdo | igual |
| A (confirmar) | A / × (baixo) ou Y / △ | botão da direita (A do Switch) |
| B (voltar) | B / ○ (direita) ou X / □ | botão de baixo |
| L / R | LB / RB (ou gatilhos) | igual |
| START / SELECT | Start (Menu) / Back (View) | igual |

- **OPÇÕES → CONTROLE:** ◄► troca XBOX/NINTENDO; **A** abre a tela para **remapear** cada botão. Serve para controles genéricos, cujos botões vêm fora de ordem. Fica salvo neste navegador.
- Controles genéricos com direcional "hat" também funcionam.
- **Som:** o navegador só libera o áudio depois de um clique ou tecla. Se você abrir o jogo só com o controle, aparece um aviso pedindo um clique na janela.

## Hospedar sem servidor
1. **Celular:** desligado por enquanto. Para religar, veja DEBT-013 (`MOBILE_ENABLED` em `apps/web/src/ui/touch.js`, ou `?touch=1` para testar).
2. **Sem servidor (hospedagem estática):** rode `npm run build` e publique a pasta `dist/` no
   GitHub Pages, Netlify, etc. O jogo detecta que não há servidor e usa o simulador local no navegador.

## Menu Start
POKÉMON (resumo, trocar, AJUSTAR) · PC (guardar/sacar) · BOLSA · JOGADOR (A: últimas batalhas, rever turno a turno) · SALVAR · OPÇÕES.
No título: CONTINUAR e NOVO JOGO escolhem um dos 3 saves.

## Visual do mundo (direção de arte da v0.8.3, ADR-0016)
Mapas e personagens no estilo "vila aconchegante": cores quentes, sombras puxadas para o roxo, contorno marrom (sem preto/branco puros).
- **Tela 480x270 (16:9)** em escala inteira (2x = 960x540, 4x = 1920x1080), pixel-perfect, sem suavização.
- **Tiles 16x16 e personagens 16x32** em visão 3/4. Árvores, casas, cercas e placas são **objetos ordenados por Y**:
  quem passa atrás de uma árvore some atrás da copa. O capim alto cobre os pés e cada personagem tem sombra.
- **Luz do dia** pelo relógio: manhã, tarde, entardecer e noite (interiores não mudam; `?hora=noite` força).
- **Arte externa:** PNGs do Aseprite/LibreSprite/itch.io em `apps/web/public/assets/custom/` substituem a arte gerada sem mexer no código
  Guia passo a passo em [docs/ARTE.md](docs/ARTE.md) (`npm run art:modelos` exporta modelos prontos). A arte gerada por código é placeholder.
- Título, batalha e menus ainda são 240x160, mostrados numa janela no centro com o mesmo pixel (a interface 16:9 vem depois, DEBT-015).
Caminhos, água, grama alta, floresta, telhados e cercas ligam sozinhos com os vizinhos (bordas automáticas, ADR-0014).
Toda a arte é original e gerada por código: `npm run art` (em `tools/art/generate.mjs`; com `--preview <pasta>` grava folhas ampliadas para conferir).

## Editor visual (mapas, NPCs, falas, personagens)
Com `npm start` rodando, abra **http://localhost:3001/editor.html**: pinte mapas, coloque NPCs/treinadores/placas/portas,
edite falas e crie personagens trocando cores — com botão **Testar** (abre o jogo no mapa) e **Salvar** (grava os JSON e confere).
Só funciona neste computador. Guia: [docs/EDITOR.md](docs/EDITOR.md).
A aba **Admin** (como a do PokeRogue) busca jogadores, mostra painel/estatísticas/Pokédex e gera link para **vincular** outro aparelho.
Os saves de cada navegador são copiados em `SavesDosJogadores/` (fora do git) e voltam sozinhos se o navegador perdê-los.

## Falas (diálogos)
Todas as falas (abertura, NPCs, placas, mensagens do mundo) ficam em **`packages/data-json/vanilla/dialogs.json`**.
Depois de editar, rode `npm run check:data`. Guia: [docs/DIALOGOS.md](docs/DIALOGOS.md).

## Seed da run (título → SEED)
- **ALEATÓRIA** (padrão): cada NOVO JOGO sorteia uma seed. **FIXA**: sempre a seed escolhida (8 dígitos, ↑↓ por dígito).
- Mesma seed + mesmas ações = mesmos encontros, batalhas e capturas. A seed de cada run aparece em JOGADOR e no cartão do save.
- Na URL: `?seed=12345` tem prioridade.

## Rota de teste (reprodutível)
`http://127.0.0.1:3001/?teste&seed=20261227&engine=local&auto=1` abre uma rota fixa numa run isolada e joga sozinha.
`npm run test:rota` faz isso no Chrome headless e compara com o golden. Guia completo: [docs/testing/ROTA-TESTE.md](docs/testing/ROTA-TESTE.md).

## Opções novas (menu Start → OPÇÕES)
- **RESOLUÇÃO**: AUTO (tamanho da tela × devicePixelRatio, escala inteira) ou de **480x270** (1x) até **1920x1080** (4x). Quanto mais alto, mais nítidos os Pokémon na batalha 3D. Fica salva no navegador (localStorage).
- **POKÉMON**: visual dos Pokémon na batalha, como no Showdown: GEN 1 (GB), GEN 2 (GBC), GEN 3 (GBA), GEN 4 (DS), GEN 5 (DS animado) ou 3D (3DS, padrão). ◄► escolhe, **A** pergunta se quer aplicar e **reinicia o jogo**. Espécie que não existe naquela geração usa o sprite GEN 3. As animações precisam de BATALHA 3D ligada. Sprites copiados com `npm run assets:sprites` (só as espécies do jogo, exceto gen3).
- **SPRITES ONLINE**: liga/desliga a busca de sprites no play.pokemonshowdown.com (desligado = só locais/placeholder).
- **BATALHA 3D**: palco 3D com câmera viva e Pokémon animados (GIFs locais do Showdown, `npm run assets:models`). Desligado — ou sem WebGL — volta à batalha 2D clássica.
- **FORMATO** (só com jogo em andamento): formato de batalha **deste save**. Padrão: Anything Goes (tudo liberado,
  inclusive Mega Rayquaza). Ao trocar, o jogo faz backup e marca cada Pokémon como LEGAL / RESTRITO / AJUSTAR — nada é apagado. Sem troca pendente, A desfaz a última troca.

## Testes
```bash
npm test              # unit + integration + regression (node:test)
npm run test:battle   # batalha completa no Showdown (Node) + testes do motor
npm run check:data    # valida os JSON de dados e os mods
npm run check:lock    # confere vendor/showdown.lock.json com o que está instalado
npm run test:e2e      # joga o jogo no navegador headless (CHROME_PATH, ou Chrome/Edge achado no Windows)
npm run data:maps     # depois de criar um mapa à mão: atualiza a lista gerada de mapas
npm run test:rota     # rota de teste: mesma seed => mesmo trace, igual ao golden (-- --update regrava)
npm run replay -- log.json  # reexecuta logs de batalha e confere se batem
```
Casos BDD (Dado/Quando/Então) em `tests/scrum/sprint-XX/`.

## Estrutura
```
apps/web/               página, cenas Boot/Title/Menu, input, áudio, touch, menus
packages/core/          motor sem Phaser: engine (Showdown), formato, save, RNG, dados
packages/overworld-2d/  mundo 2D, diálogos, câmera lógica e escala de render
packages/battle-3d/     batalha: palco 3D WebGL (webgl/), cena Phaser (2d/) e fallback 2D
packages/data-json/     dados em JSON + schemas (base-showdown → vanilla)
mods/                   mods locais (manifest.json + override.json)
server/                 server.js (estático + WS /ws), session.js, test-battle.js
vendor/showdown.lock.json  versões travadas do Showdown
docs/                   CONTRACT.md, TEAM.md, sprints/, changelog/ (versões, diffs, ADRs)
```
Dívidas técnicas registradas em `DEBT.md`.

## Créditos e aviso
Simulador: [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) e [@pkmn/sim](https://github.com/pkmn/ps) (MIT).
Arte e música do jogo são originais/procedurais. Nomes e sprites de Pokémon pertencem à Nintendo/Game Freak/Creatures;
os sprites de batalha ficam em `apps/web/public/assets/sprites/` (importados de uma cópia local do repositório de sprites do Showdown com `npm run assets:sprites`; os animados da batalha 3D com `npm run assets:models`); o que faltar vem de play.pokemonshowdown.com (ADR-0003). Projeto de estudo/pessoal, sem fins comerciais — não distribua comercialmente.
