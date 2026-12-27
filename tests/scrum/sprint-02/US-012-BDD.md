# US-012 — Desfazer a troca de formato

**História:** Como jogador, quero desfazer a última troca de formato, para voltar atrás se não gostei.

**Critérios de aceite ([PO]):**
- Em Opções > FORMATO, sem troca pendente, A oferece "desfazer a última troca".
- Volta o save ao backup feito na troca; o estado atual também vira backup.
- O mundo recarrega ao fechar o menu.

## Casos (Dado/Quando/Então)

### TC-S02-020 — Restaurar o backup da troca
- **Dado** save AG que trocou para NatDex Ubers e depois ganhou dinheiro
- **Quando** restoreBackup(backup da troca)
- **Então** formato volta a AG e o dinheiro volta ao valor do backup
- **Entrada:** setFormat + restoreBackup
- **Esperado:** format AG; undoKey existe
- **Automação:** tests/unit/restore.test.js

### TC-S02-021 — Desfazer o desfazer
- **Dado** um save restaurado
- **Quando** restauro o undoKey
- **Então** volto ao estado de antes do desfazer
- **Entrada:** restoreBackup(undoKey)
- **Esperado:** formato NatDex Ubers de novo
- **Automação:** tests/unit/restore.test.js
