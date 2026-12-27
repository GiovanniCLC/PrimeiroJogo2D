# US-022 — Tela admin de jogadores (como a do PokeRogue)

**História:** Como admin (dono do servidor), quero buscar jogadores, ver o perfil, as estatísticas e a Pokédex,
e vincular o perfil a outro aparelho, como na tela admin do PokeRogue.

**Critérios de aceite ([PO]):**
- Os saves de cada navegador são copiados para `SavesDosJogadores/` (com backup) e voltam se o navegador os perder.
- Editor → Admin: modos Buscar e Vincular; painel com apelido, ID, último jogo e cadastro; Estatísticas; Pokédex; baixar; restaurar backup; apagar (para a lixeira).
- Só funciona neste computador. Sem servidor, o jogo segue offline.

## Casos (Dado/Quando/Então)

### TC-S04-060 — Só chaves do jogo
- **Dado** um navegador com saves e outras chaves
- **Quando** o perfil é gravado
- **Então** só as chaves do jogo vão para o servidor (o save-9 de teste não vai)
- **Entrada:** putProfile()
- **Esperado:** apenas aventura-save-save-1
- **Automação:** tests/unit/players.test.js

### TC-S04-061 — Entradas inválidas
- **Dado** um ID com caminho, ou dados que não são texto
- **Quando** grava
- **Então** é recusado
- **Entrada:** putProfile('../x'), dados inválidos
- **Esperado:** erro claro
- **Automação:** tests/unit/players.test.js

### TC-S04-062 — Backup reversível
- **Dado** dois envios
- **Quando** restauro o backup duas vezes
- **Então** volto ao anterior e depois desfaço
- **Entrada:** restoreBackup()
- **Esperado:** nível 7 → 9
- **Automação:** tests/unit/players.test.js

### TC-S04-063 — Estatísticas e Pokédex
- **Dado** dois saves
- **Quando** o admin abre o painel
- **Então** vê nomes, saves, Pokédex por espécie (com os saves), tempo total, batalhas e eventos
- **Entrada:** summarize()
- **Esperado:** como acima
- **Automação:** tests/unit/players.test.js

### TC-S04-064 — Busca
- **Dado** jogadores com apelido e nomes
- **Quando** busco por apelido, nome ou começo do ID
- **Então** acho o certo; o jogo enviar de novo não apaga o apelido
- **Entrada:** searchProfiles()
- **Esperado:** como acima
- **Automação:** tests/unit/players.test.js

### TC-S04-065 — Apagar = lixeira
- **Dado** um perfil
- **Quando** apago
- **Então** ele vai (com o backup) para `_lixeira` e some da busca
- **Entrada:** trashProfile()
- **Esperado:** como acima
- **Automação:** tests/unit/players.test.js

### TC-S04-066 — Navegador limpo não apaga o servidor (regressão)
- **Dado** o servidor com saves e o navegador sem saves
- **Quando** o jogo tenta enviar
- **Então** nada é enviado
- **Entrada:** uploadNow()
- **Esperado:** servidor intacto
- **Automação:** tests/unit/profile.test.js

### TC-S04-067 — Filtro no cliente
- **Dado** chaves do jogo, do save-9 e de outro site
- **Quando** envio
- **Então** só vai o save-1; `?teste` não cria perfil
- **Entrada:** uploadNow(), initProfile('?teste')
- **Esperado:** como acima
- **Automação:** tests/unit/profile.test.js

### TC-S04-068 — Fluxo no navegador (manual)
- **Dado** `npm start`
- **Quando**:
  - jogo e salvo;
  - limpo o navegador e recarrego;
  - no Admin, busco, restauro o backup e vejo as Estatísticas e a Pokédex;
  - gero o link de vínculo e abro em outra origem (aparelho "novo")
- **Então** o save volta sozinho; o painel mostra os dados certos; o aparelho novo recebe o ID e o save
- **Entrada:** roteiro acima
- **Esperado:** sem erros
- **Automação:** manual (feito em 2026-12-27, com JOGADORES_DIR temporário)
