# US-020 — Falas num arquivo próprio

**História:** Como [GD], quero editar todas as falas num arquivo só, sem mexer em código nem nos mapas.

**Critérios de aceite ([PO]):**
- `packages/data-json/vanilla/dialogs.json` tem a abertura, as mensagens do mundo, as falas dos NPCs e as placas.
- Os mapas não têm mais texto. Uma fala faltando ou órfã é acusada por `npm run check:data`.
- Um mod troca uma fala só. Uma chave que falta nunca trava o jogo.
- Guia: `docs/DIALOGOS.md`.

## Casos (Dado/Quando/Então)

### TC-S04-040 — Chaves e variáveis
- **Dado** o arquivo de falas
- **Quando** peço `mundo.item_recebido` com `{item:'Poção'}` e uma chave inexistente
- **Então** recebo "Você recebeu Poção!" e `[nao.existe]`
- **Entrada:** say()/line()
- **Esperado:** como acima
- **Automação:** tests/unit/dialogs.test.js

### TC-S04-041 — Schema e mapas sem texto
- **Dado** os JSON crus
- **Quando** valido
- **Então** dialogs.json passa no schema e nenhum mapa tem `dialog`/`text`
- **Entrada:** RAW_FILES
- **Esperado:** sem erros
- **Automação:** tests/unit/dialogs.test.js

### TC-S04-042 — Falas chegam ao jogo
- **Dado** os dados instalados
- **Quando** olho cada NPC e placa
- **Então** todos têm fala (e "depois" quando têm flag)
- **Entrada:** MAPS
- **Esperado:** nenhum vazio
- **Automação:** tests/unit/dialogs.test.js

### TC-S04-043 — Junção sem efeito colateral
- **Dado** mapas e falas
- **Quando** junto
- **Então** os mapas originais não mudam
- **Entrada:** applyMapDialogs
- **Esperado:** cópia nova
- **Automação:** tests/unit/dialogs.test.js

### TC-S04-044 — Mod troca uma fala
- **Dado** um mod com `override.dialogs`
- **Quando** monto os dados
- **Então** só aquela fala muda
- **Entrada:** buildGameData({mods})
- **Esperado:** sem avisos; outras falas intactas
- **Automação:** tests/unit/dialogs.test.js
