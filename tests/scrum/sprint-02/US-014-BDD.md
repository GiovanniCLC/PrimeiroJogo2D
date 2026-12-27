# US-014 — Rever batalhas (replay)

**História:** Como jogador (e como QA), quero rever uma batalha a partir do log, para entender o que houve e reproduzir bugs.

**Critérios de aceite ([PO]):**
- Start > JOGADOR > A mostra as últimas batalhas do save; A abre o "rever" turno a turno.
- `npm run replay -- <log.json>` reexecuta no Showdown travado e diz se bate.
- O log guarda HP inicial e ações do jogo (poção, passar turno).

## Casos (Dado/Quando/Então)

### TC-S02-040 — Replay bate com a batalha original
- **Dado** uma batalha gravada com golpes, uma poção e um turno passado
- **Quando** replayLog(log)
- **Então** as linhas do protocolo são as mesmas
- **Entrada:** log gravado
- **Esperado:** matches=true
- **Automação:** tests/integration/replay.test.js

### TC-S02-041 — Log vira texto por turno
- **Dado** um log de vitória
- **Quando** logToTurns(log)
- **Então** há turnos com textos em PT-BR e o vencedor
- **Entrada:** log
- **Esperado:** "Você venceu!" no último turno
- **Automação:** tests/integration/replay.test.js

### TC-S02-042 — Log adulterado é detectado
- **Dado** um log com uma escolha trocada
- **Quando** replayLog
- **Então** matches=false com a linha da diferença
- **Entrada:** log editado
- **Esperado:** firstDiff ≥ 0
- **Automação:** tests/integration/replay.test.js
