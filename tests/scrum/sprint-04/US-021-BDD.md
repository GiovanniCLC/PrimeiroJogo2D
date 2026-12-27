# US-021 — Editor visual de mapas, NPCs, falas e personagens

**História:** Como [GD] (ou alguém que não programa), quero mudar mapas e falas e criar NPCs e personagens
pelo navegador, vendo o resultado, sem editar JSON nem desenhar do zero.

**Critérios de aceite ([PO]):**
- `/editor.html` com as abas Mapas e NPCs, Falas e Personagens. Guia em `docs/EDITOR.md`.
- Pintar tiles, colocar e mover NPC, placa, porta e início, editar encontros, desfazer e refazer.
- NPC: aparência, direção, papel (conversa, cura, item, loja, treinador com equipe), fala com quebra automática.
- **Testar** abre o jogo no mapa sem salvar. **Salvar** grava os mesmos JSON e roda o `check:data`.
- Personagem novo por troca de cores ou PNG 48x64, já disponível para os NPCs.
- A API só funciona no próprio computador.

## Casos (Dado/Quando/Então)

### TC-S04-050 — Quebra automática das falas
- **Dado** um texto livre
- **Quando** o editor converte
- **Então** saem páginas de até 2 linhas x 28 letras; linha em branco = página nova
- **Entrada:** wrapText()
- **Esperado:** sem avisos de formato
- **Automação:** tests/unit/editor.test.js

### TC-S04-051 — Mapa novo
- **Dado** um mapa novo com placa e NPC
- **Quando** salvo
- **Então** o arquivo, o index.json, o maps.generated.js e as falas são gravados (sem duplicar ao salvar de novo)
- **Entrada:** saveMap() numa cópia dos dados
- **Esperado:** arquivos atualizados
- **Automação:** tests/unit/editor.test.js

### TC-S04-052 — Mapa inválido
- **Dado** um id com caminho, linhas tortas ou música inexistente
- **Quando** salvo
- **Então** é recusado e nada é gravado
- **Entrada:** saveMap()
- **Esperado:** erro claro; arquivos intactos
- **Automação:** tests/unit/editor.test.js

### TC-S04-053 — Encontros e falas
- **Dado** uma tabela de encontros e uma fala do mundo
- **Quando** salvo
- **Então** grava se for válido e recusa se não for
- **Entrada:** saveMap({encontros}), saveDialogs()
- **Esperado:** como acima
- **Automação:** tests/unit/editor.test.js

### TC-S04-054 — Personagem novo
- **Dado** um PNG
- **Quando** salvo o personagem
- **Então** só aceita PNG 48x64, registra no manifest (custom) e não sobrescreve os do jogo
- **Entrada:** saveCharacter()
- **Esperado:** como acima
- **Automação:** tests/unit/editor.test.js

### TC-S04-055 — Só neste computador
- **Dado** pedidos de loopback e da rede, com e sem o cabeçalho
- **Quando** a API decide
- **Então** só loopback com `x-editor: 1` passa; `EDITOR=0` desliga
- **Entrada:** isAllowed()
- **Esperado:** como acima
- **Automação:** tests/unit/editor.test.js

### TC-S04-056 — Índice gerado e cores
- **Dado** o index.json e uma imagem
- **Quando** confiro
- **Então** o maps.generated.js está em dia, e paleta e troca de cores funcionam
- **Entrada:** mapsModuleSource(), paletteOf(), recolor()
- **Esperado:** iguais
- **Automação:** tests/unit/editor.test.js

### TC-S04-057 — Fluxo no navegador (manual, roteiro)
- **Dado** `npm start` e http://localhost:3001/editor.html
- **Quando** viro um NPC treinador, escrevo a fala, clico em Testar; crio um mapa com água, placa e NPC e salvo; crio um personagem e uso num NPC
- **Então** o jogo abre no mapa com o treinador novo; os arquivos são gravados e a conferência dá OK; o personagem aparece na lista
- **Entrada:** roteiro acima
- **Esperado:** sem erros no console
- **Automação:** manual (feito em 2026-12-27, com EDITOR_DATA_ROOT numa cópia)
