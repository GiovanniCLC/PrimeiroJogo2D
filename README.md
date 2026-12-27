# GBA Base — jogo 2D estilo GBA com batalhas do Pokémon Showdown

Jogo em **Phaser 3 + Vite** (JS ESM, 240x160, UI em PT-BR) cujas batalhas rodam no simulador do
Pokémon Showdown. Funciona no PC (teclado) e no celular (botões touch).

O motor de batalha tem **dois backends** com a mesma API (`src/engine/index.js`):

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

## Jogar no celular
1. **Mesma rede Wi-Fi:** rode `npm start` (ou `npm run dev`). O terminal imprime as URLs de LAN
   (ex.: `http://192.168.0.10:3001`). Abra no navegador do celular. Se não abrir, libere a porta no firewall.
2. **Sem servidor (hospedagem estática):** rode `npm run build` e publique a pasta `dist/` no
   GitHub Pages, Netlify, etc. O jogo detecta que não há servidor e usa o simulador local no navegador.

## Testes
```bash
npm run test:battle   # batalha completa no Showdown (Node) + testes do motor: HP persistente, cura, passar turno, LocalEngine
npm run test:e2e      # Chrome headless (playwright-core), desktop 1280x720 e mobile 390x844
```
O e2e usa `CHROME_PATH` (padrão `/usr/bin/google-chrome`), não baixa browsers, e salva prints em `/tmp/e2e-*.png`.

## API do motor (resumo)
```js
import { engine } from './engine/index.js';
await engine.connect();
engine.onMessage((m) => {/* {type:'chunk', lines, request} | {type:'error', message} */});
engine.startBattle({ playerTeam, opponentTeam, playerHp: [{ hp, status }, null] }); // gen3customgame
engine.choose('move 1');  engine.healActive(20);  engine.passTurn();  engine.end();
```
Só `move 1-4` / `switch 1-6` são aceitos. Detalhes em `docs/CONTRACT.md`.

## Estrutura
```
server/   server.js (estático + WS /ws), session.js, teams.js, test-battle.js
src/engine/   index.js (seleção de backend), core.js (batalha), ws.js, local.js
src/          main.js, input.js, scenes/, state/, maps/, data/, world/, ui/, audio*
tests/        engine.test.js (Node), e2e.mjs (playwright-core)
scripts/      start.js
```

## Créditos e aviso
Simulador: [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) e [@pkmn/sim](https://github.com/pkmn/ps) (MIT).
Arte e música do jogo são originais/procedurais. Nomes e sprites de Pokémon pertencem à Nintendo/Game Freak/Creatures;
os sprites de batalha são carregados em tempo de execução de play.pokemonshowdown.com. Projeto de estudo/pessoal, sem fins comerciais — não distribua comercialmente.
