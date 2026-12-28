# Editor visual — mapas, NPCs, falas e personagens

> [GD] [DEV-2D] · ADR-0012 · Feito para quem quer mudar o jogo **sem programar**.

## Abrir
```powershell
npm start
```
Depois abra **http://localhost:3001/editor.html** no navegador deste computador.
O editor só funciona no próprio computador (localhost). Outra máquina da rede não consegue gravar nada.
Com `npm run dev` ele também funciona, em http://localhost:5173/editor.html.

## Aba "Mapas e NPCs"
| Quero... | Como |
|---|---|
| Mudar o chão, as árvores, a água... | Escolha o tile embaixo e pinte com ✏️ **Pincel**, ▭ **Retângulo** ou 🪣 **Balde**. Botão direito pega o tile que já está no mapa. |
| Colocar uma pessoa | 🧍 **NPC**, depois clique no mapa. À direita: aparência, para onde olha, o que faz e a fala. |
| Fazer um treinador | No NPC, em **O que ele faz**, escolha **Treinador**. Defina nome, recompensa, visão e equipe. A faixa vermelha no mapa mostra até onde ele enxerga. |
| NPC que dá item, cura ou vende | **O que ele faz**: Dá um item / Cura os Pokémon / Loja |
| Escrever a fala | Escreva normalmente. O editor quebra em linhas de 28 letras e páginas de 2 linhas. Uma linha em branco começa uma página nova. A prévia mostra como fica a caixa no jogo. |
| Fala que muda depois de algo | Treinador e item já têm "fala depois". Para os outros NPCs, preencha a **flag do evento** (ex.: `trainer_beto`). |
| Colocar uma placa | 🪧 **Placa**, depois clique no mapa e escreva o texto. |
| Ligar dois mapas | 🚪 **Porta/saída**, depois clique. Escolha o mapa de destino e onde o jogador chega. Use **↩ Criar a volta no outro mapa** para fazer o caminho de volta. |
| Mover ou apagar | 👆 **Selecionar**: arraste para mover. **Del** (ou o botão Excluir) apaga. |
| Pokémon selvagens | Sem nada selecionado, o painel do mapa tem **Encontros na grama**: chance por passo e lista de Pokémon (nível e peso). |
| Mapa novo | **+ Novo mapa**: nome, tamanho e tipo (externo, interno ou caverna). Depois ligue-o a outro mapa com uma porta. |
| Mudar o tamanho | Painel do mapa → **Tamanho** → Aplicar. |
| Testar | **▶ Testar** abre o jogo dentro desse mapa com o que está no editor, **sem salvar**. Usa um save de teste separado, então seus saves 1–3 não mudam. |
| Salvar | **💾 Salvar** (Ctrl+S). Grava os arquivos e confere tudo (`check:data`). Se algo estiver errado, a lista aparece no painel. |

Atalhos: **B** pincel · **R** retângulo · **G** balde · **V** selecionar · **N** NPC · **P** placa · **W** porta · **I** início ·
**Ctrl+Z / Ctrl+Y** desfazer/refazer · **Ctrl+roda** zoom · **Esc** solta a seleção.

O painel **Conferência** avisa na hora sobre:
- NPC em cima de árvore, ou na grama alta;
- porta que leva a lugar sólido;
- placa sem texto;
- linha longa demais.

## Aba "Falas"
Todas as falas do jogo numa página: abertura, mensagens do mundo e cada NPC e placa de cada mapa.
Tem uma busca. **💾 Salvar todas as falas** grava `packages/data-json/vanilla/dialogs.json`.
Variáveis: `{nome}` (jogador), `{especie}`, `{tipo}` e `{item}`.

## Aba "Personagens"
1. Escolha um personagem parecido (**Começar a partir de**).
2. Troque as cores clicando nos quadradinhos, ou aperte **🎲 Cores aleatórias** (a cor da pele não muda).
3. Dê um nome (ex.: `npc_pescador`) e **💾 Salvar personagem**.

Ele já aparece na lista **Aparência** dos NPCs.

Quem desenha pode **importar um PNG** de 48x128: 3 passos × 4 direções (baixo, cima, esquerda, direita), quadros de 16x32 (o tamanho dos personagens do jogo desde a v0.8.3, ADR-0016). Os formatos 96x256 (32x64) e 48x64 (16x16) também funcionam.
Para trocar QUALQUER arte (tiles, árvores, personagens) por PNGs do Aseprite/LibreSprite/itch.io sem o editor, veja `apps/web/public/assets/custom/LEIA-ME.md`.

Os caminhos, a água, a grama alta, a floresta, os telhados, as paredes e as cercas **ligam sozinhos** com os vizinhos (bordas automáticas, ADR-0014): é só pintar o tile. Tiles novos para decorar: Terra arada, Plantação, Arbusto, Ponte (a ponte vai por cima da água e põe corrimão só nas bordas de fora) e Pedra caverna.

## O que o editor grava (os mesmos arquivos de antes)
| O quê | Arquivo |
|---|---|
| Mapa (tiles, NPCs, portas, placas) | `packages/data-json/vanilla/maps/<id>.json` |
| Lista de mapas | `packages/data-json/vanilla/maps/index.json` + `packages/data-json/src/maps.generated.js` (gerado) |
| Falas | `packages/data-json/vanilla/dialogs.json` |
| Encontros | `packages/data-json/vanilla/encounters.json` |
| Personagens | `apps/web/public/assets/characters/<id>.png/.json` + `apps/web/public/assets/manifest.json` |

Tudo continua editável à mão (ver [DIALOGOS.md](DIALOGOS.md)). Depois de editar à mão, rode `npm run data:maps` (se criou um mapa) e `npm run check:data`.
Com o `npm start` rodando, o jogo é reconstruído sozinho alguns segundos depois de salvar: é só recarregar a página do jogo.

## Problemas comuns
| Sintoma | O que fazer |
|---|---|
| "Não consegui abrir o editor" | O servidor precisa estar rodando neste computador (`npm start`). Abra pelo endereço `localhost`. |
| "editor só funciona no próprio computador" | Abra pelo `localhost` desta máquina. Para desligar o editor de vez, use `EDITOR=0`. |
| Personagem novo não aparece no jogo | Espere o build automático (alguns segundos) e recarregue o jogo. |
| Mudei o tamanho e uma porta de outro mapa ficou errada | As portas de OUTROS mapas que chegam aqui não mudam sozinhas. Abra o outro mapa e ajuste o "chega em". |

Variáveis de ambiente:
- `EDITOR=0`: desliga a API.
- `EDITOR_REBUILD=0`: não reconstrói o jogo ao salvar.
- `EDITOR_DATA_ROOT=<pasta>`: grava numa cópia dos dados (usado nos testes).

## Aba "Admin" (jogadores)
É a mesma ideia da tela admin do PokeRogue, adaptada ao Aventura GBA. Quem está **neste computador** é o admin.

**De onde vêm os jogadores:** cada navegador que joga com o servidor rodando ganha um **ID de jogador**.
- Depois de cada save, uma cópia vai para `SavesDosJogadores/<id>.json`. Essa pasta fica fora do git, e a cópia anterior é guardada como backup.
- Se o navegador perder os saves (limpeza, outro perfil), eles voltam sozinhos ao abrir o jogo.
- O ID aparece no jogo em **Start → JOGADOR → ID DO JOGADOR** (os 8 primeiros caracteres).
- Sem servidor (site estático, offline), nada disso acontece e o jogo funciona igual.

| Modo | O que faz |
|---|---|
| 🔍 **Buscar jogador** | Busca por apelido, nome no jogo ou começo do ID (vazio = todos). A lista mostra equipe, saves, Pokédex, tempo, último jogo e cadastro. Clique para abrir o painel. |
| 🔗 **Vincular aparelho** | Gera um link `…/?vincular=<id>`. Abrindo o link em outro aparelho, ele passa a usar esse perfil (os saves vêm junto). Bom para continuar no celular o jogo do PC. Para o celular, o servidor precisa rodar com `HOST=0.0.0.0`. |

**Painel do jogador:**
- apelido (só o admin vê);
- ID, nomes nos saves, último jogo, cadastro e aparelho;
- **Estatísticas**: cada save, com formato, tempo, dinheiro, local, seed, equipe, caixa, bolsa e eventos;
- **Pokédex**: espécies que ele tem, entre as do jogo;
- **⬇ Baixar** o perfil em JSON;
- **↶ Restaurar backup**: volta ao envio anterior, e dá para desfazer;
- **🗑 Apagar**: move para `SavesDosJogadores/_lixeira`, nada some de verdade.

O perfil guarda só os saves e as configurações do jogo, a data e o navegador usado. Nenhuma outra informação do navegador é enviada.
Para desligar os perfis: `JOGADORES=0`. Para usar outra pasta: `JOGADORES_DIR=<pasta>`.
