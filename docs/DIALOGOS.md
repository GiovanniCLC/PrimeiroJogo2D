# Como editar as falas do jogo

Todas as falas ficam num arquivo só: **`packages/data-json/vanilla/dialogs.json`**.
Os mapas guardam só posições e regras; o texto vem daqui. (ADR-0011)

## Passo a passo
1. Abra `packages/data-json/vanilla/dialogs.json` e troque o texto entre aspas.
2. Rode `npm run check:data`. Ele aponta linha longa demais, fala faltando ou fala com id errado.
3. Rode `npm start` (ou `npm run dev`) e fale com o personagem no jogo.

## Onde está cada fala
| Parte | Caminho no JSON | Exemplo |
|---|---|---|
| Abertura (Prof. Cedro, escolha do inicial) | `historia.<chave>` | `historia.intro` |
| Mensagens do mundo (cura, item, derrota...) | `mundo.<chave>` | `mundo.cura_pronto` |
| Fala de um NPC | `mapas.<mapa>.npcs.<id do NPC>.fala` | `mapas.vila_aurora.npcs.vila_vovo.fala` |
| Fala do NPC depois de um evento (flag) | `mapas.<mapa>.npcs.<id>.depois` | treinador já vencido, item já entregue |
| Placa | `mapas.<mapa>.placas["x,y"]` | `mapas.vila_aurora.placas["14,2"]` |

O id do NPC e a posição da placa estão no arquivo do mapa (`packages/data-json/vanilla/maps/<mapa>.json`).

## Regras de formato
- Cada item da lista é **uma página** da caixa de texto (o jogador aperta A para passar).
- **Falas de mapa (NPC/placa):** no máximo 2 linhas por página e 28 letras por linha. Use `\n` para
  quebrar a linha dentro da mesma página, ou ponha cada linha como um item.
- **Falas de `mundo`/`historia`:** a caixa quebra a linha sozinha, então não há limite.
- **Variáveis** entre chaves são trocadas no jogo:
  `{nome}` (nome do jogador), `{especie}`, `{tipo}` (escolha do inicial) e `{item}` (item recebido).
- Chave apagada ou digitada errada: o jogo mostra `[a.chave]` no lugar e não trava. O `check:data` acusa antes.

## Para um mod
No `override.json` do mod, use o bloco `dialogs`. Ele faz merge profundo, então dá para trocar só uma fala:

```json
{ "dialogs": { "mundo": { "cura_pronto": ["Tudo certo!"] },
               "mapas": { "vila_aurora": { "npcs": { "vila_vovo": { "fala": ["Olá, jovem!"] } } } } } }
```

## Fora deste arquivo (por enquanto)
- **Textos de batalha** ("Torchic usou Arranhão!"): são montados a partir do protocolo do Showdown em
  `packages/core/src/battle/protocol.js`.
- **Textos de menus** (perguntas de confirmação, dicas das telas): estão em `apps/web/src/ui/menus/`.
Ver DEBT-010.
