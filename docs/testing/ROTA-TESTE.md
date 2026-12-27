# Rota de teste e seed da run — guia de reprodução

> [QA] [DEV-CORE] · ADR-0010 · Sprint 4 · BDD: `tests/scrum/sprint-04/US-017-BDD.md` e `US-018-BDD.md`

O objetivo é que **qualquer pessoa (ou IA) consiga repetir exatamente a mesma run**, no navegador ou
no teste automático, e que uma mudança de comportamento apareça como uma diferença legível.

## 1. Em 30 segundos

```powershell
npm install
npm run test:rota            # roda a rota de teste no Chrome headless e compara com o golden
```

Ou abra no navegador (com `npm start` rodando):

```
http://127.0.0.1:3001/?teste&seed=20261227&engine=local&auto=1
```

O jogo abre direto na **Rota de Teste** e anda sozinho. No fim, o console mostra `[rota de teste] {...}`
com o trace, que também fica em `window.__testRoute.result`.

## 2. O que garante a reprodução

| Peça | Onde | Por que é determinística |
|---|---|---|
| Seed da run (1..99999999) | `packages/core/src/run/seed.js` | `deriveSeeds(seed)` gera os fluxos **mundo** e **batalha** (splitmix32) |
| Fluxo mundo | `state.rng.world` | encontros: 1 sorteio por passo na grama, nada depende do tempo |
| Fluxo batalha | `state.rng.battle` | seed do Showdown, IA do adversário (`RandomPlayerAI` semeada), captura e fuga |
| Simulador | `vendor/showdown.lock.json` | versões travadas: `pokemon-showdown@0.11.11` (servidor) e `@pkmn/sim@0.11.3` (navegador) |
| Mapa | `packages/data-json/vanilla/maps/rota_teste.json` | dados fixos, validados por `npm run check:data` |
| Roteiro | `apps/web/src/testroute/script.js` | lista fixa de comandos (`walk`, `face`, `press`, `mark`, `save`) |
| Regra de batalha | `apps/web/src/testroute/index.js` | sempre LUTAR → golpe de maior poder base (empate: o primeiro) |
| Entradas | executor da rota | aperta o direcional e **solta assim que o passo começa** (1 tile por comando, qualquer FPS) |

**O que NÃO muda a run:** batalha 2D x 3D (`&3d=0`, testado em todo `test:rota`); a taxa de quadros e a
resolução, por construção: a lógica anda por passos e por requests do simulador, nunca pelo relógio.
**O que muda a run:** a seed, o motor (`ws` usa `pokemon-showdown`, `local` usa `@pkmn/sim`, e por
isso o golden tem o motor no nome), o mapa, o roteiro, os dados (espécies/golpes/encontros) e a versão
do simulador.

## 3. A URL da rota de teste

| Parâmetro | Exemplo | Efeito |
|---|---|---|
| `teste` (ou `rota=teste`) | `?teste` | abre a Rota de Teste no lugar do título |
| `seed` | `&seed=42` | seed da run (padrão **20261227**); aceita texto (`&seed=pikachu` vira hash) |
| `engine` | `&engine=local` | força o motor: `local` (no navegador, recomendado) ou `ws` (servidor) |
| `auto` | `&auto=1` | roda o roteiro padrão sozinho |
| `3d` | `&3d=0` | batalha 2D |

A run de teste é **isolada**: usa o slot `save-9`, que o título não mostra, e não grava configurações.
Os saves 1–3 do jogador não são tocados.

API no console do navegador:

```js
await __testRoute.run()                 // roteiro padrão; devolve { ok, ms, trace }
await __testRoute.run([{ walk: 'U2' }, { press: 'a' }])   // roteiro próprio
__testRoute.trace                       // último trace
```

## 4. O roteiro padrão (versão 1)

Início em (3,8), olhando para cima. Mapa 20x13:

```
####################     S placa (1,1)        N menino (4,3)
#S.........F.......#     C cura (3,5)         I menina com Poção (7,5)
#..........F.......#     T treinador (15,3), visão de 4 tiles para baixo
#...N......F...T...#     g grama (x 12..17, y 7..10), encontros 20%:
#..........F.......#       Zigzagoon 50 · Wurmple 30 · Poochyena 20 (Nv 2–3)
#..C...I...........#     F cerca; passagem em (11,5)
#..........F.......#
#..........Fgggggg.#
#..P.......Fgggggg.#     P início
#..........Fgggggg.#
#..........Fgggggg.#
#..........F.......#
####################
```

1. `U2`, A → cura · 2. `R3 U1`, olha → , A → +1 Poção · 3. `U3 L5`, olha ↑, A → placa ·
4. `R3`, olha ↓, A → conversa · 5. `R6 D3 R5` → o treinador vê e desafia (batalha) ·
6. `D2` e 5× `L3 R3` na grama (encontros) · 7. salva.
Se o jogador perder uma batalha, o jogo leva ao último ponto de cura e a run termina ali
(`ended: "whiteout"`, que também é um resultado reproduzível).

## 5. O trace e o golden

O trace tem: seed, motor, número de passos, eventos (`mark` com posição; `battle` com tipo, adversário,
resultado, turnos, número de escolhas e **hash FNV-1a do protocolo do Showdown**, sem as linhas `|t:|`)
e o estado final (estado do RNG, posição, equipe, bolsa, dinheiro e flags).

Golden: `tests/e2e/golden/rota-teste.seed-20261227.local.json`. Resumo da versão 1:

```
inicio@3,8 → cura@3,6 → item@6,5 → placa@1,2 → conversa@4,2
trainer Testador: win (3 turnos) → treinador@15,5
wild Poochyena: win (4) → wild Poochyena: win (4) → wild Zigzagoon: lose (3) → whiteout@3,6
final: 42 passos · Torchic Nv5 exp 196 · Poção x4 · $550 · rng {world 2683338449, battle 3559182133}
```

O que o `npm run test:rota` checa (TC-S04-021..024): 4 runs em navegadores limpos e em paralelo.

- **A1 e A2:** mesma seed, traces idênticos.
- **A3:** mesma seed com `&3d=0`, trace idêntico.
- **B:** seed 42, RNG final diferente.
- **Golden:** A1 é igual ao golden. Quando falha, a mensagem mostra o primeiro campo diferente, como `$.events.7.protocol`.

**Mudou o mapa, o roteiro, os dados ou o simulador de propósito?** Rode `npm run test:rota -- --update`,
confira o diff do golden no git (o que mudou e por quê) e faça commit junto com a mudança. Se mudou
o roteiro ou o mapa, aumente `ROUTE_VERSION` em `script.js`.

## 6. Seed no jogo normal (menu inicial)

Título → **SEED**:
- **MODO** `< ALEATÓRIA | FIXA >` (←→ ou A).
- **SEED**: 8 dígitos. ←→ escolhe o dígito e ↑↓ muda (só no modo FIXA).
- **SORTEAR**: gera uma seed nova para o modo FIXA.

Fica salvo nas configurações e vale para os próximos NOVO JOGO. A URL `?seed=N` tem prioridade.
A seed de cada run, mesmo a sorteada, fica no save e aparece em **JOGADOR** e no cartão do save
(CONTINUAR / NOVO JOGO). Para repetir uma run sorteada, copie a seed para o modo FIXA.

## 7. Ambiente usado para gerar o golden (2026-12-27)

| Item | Versão |
|---|---|
| Node | v26.13.0 |
| Chrome (headless, via `playwright-core` 1.66.1, sem baixar navegador) | 159.0.8154.113 |
| Phaser / Vite | 3.90.0 / 8.4.6 |
| Simulador | `@pkmn/sim@0.11.3` (motor `local`), lock conferido por `npm run check:lock` |
| SO | Windows 11 |

O Chrome é achado sozinho (ou use `CHROME_PATH`). Portas: servidor 3010 (`E2E_PORT`) e site estático
5180 (`E2E_STATIC_PORT`). Os prints ficam em `%TEMP%\e2e-rota-*.png` (`E2E_SHOTS`).

## 8. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `passo X bloqueado em (x,y)` | o mapa mudou e o roteiro não, ou uma derrota levou o jogador para outro lugar sem ser tratada |
| traces A1 ≠ A2 | algo novo usa `Math.random`/tempo na lógica do jogo (procure `Math.random` fora de áudio e IDs de log) |
| difere do golden só em `protocol` | o simulador ou os dados de golpes/espécies mudaram (veja `check:lock`) |
| `engine: "ws"` no trace | faltou `&engine=local` na URL |
