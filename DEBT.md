# DEBT.md — dívida técnica registrada

Regra do projeto: nada de `// TODO` silencioso. Todo TODO no código cita um item daqui (`DEBT-NNN`),
e o teste `tests/regression/architecture.test.js` (TC-S01-104) falha se aparecer um TODO órfão.

| ID | Área | Descrição | Impacto | Sprint sugerida |
|---|---|---|---|---|
| DEBT-001 | [DEV-3D] | ~~Não há renderer 3D~~ **Resolvido na Sprint 3 (ADR-0009):** palco WebGL próprio, sem Three.js, com Pokémon animados (GIFs locais do Showdown). Falta: modelos `.glb` reais (o leitor existe e é testado com um modelo gerado). | Baixo | resolvido |
| DEBT-002 | [DEV-2D] | ~~Título só usava `save-1`~~ **Resolvido na Sprint 2:** CONTINUAR/NOVO JOGO com 3 slots (US-013). | — | resolvido |
| DEBT-003 | [ASSET] | ~~Sprites fora do repositório~~ **Resolvido:** o dono do projeto pediu para usar a cópia local do repositório de sprites do Showdown; `npm run assets:sprites` copia 419 sprites gen3 (frente e costas) para `apps/web/public/assets/sprites/`. Falta: shiny e formas fêmea alternativas. | — | resolvido |
| DEBT-004 | [GD] | AG agora simula com mecânicas da Gen 9 (antes `gen3customgame`). Movesets/learnsets dos dados continuam os da Gen 3; balanceamento não foi revisado. | Dano/efeitos diferentes da Gen 3 | 2 |
| DEBT-005 | [DEV-2D] | ~~Sem tela para corrigir AJUSTAR nem UI de PC Box~~ **Resolvido na Sprint 2:** Start > PC (US-010) e AJUSTAR (US-011). RESTRITO continua só marcado: o jogador decide guardar no PC ou trocar de formato. | — | resolvido |
| DEBT-006 | [QA] | ~~E2E antigo~~ **Resolvido na Sprint 2:** `npm run test:e2e` joga o vertical slice pelos botões (título → novo jogo → PC → resolução → batalha → fuga → CONTINUAR). Falta: rodar em CI (o projeto não tem CI). | Baixo | 4 |
| DEBT-007 | [QA] | ~~Sem replay~~ **Resolvido na Sprint 2:** JOGADOR > últimas batalhas > rever turno a turno, e `npm run replay -- <log.json>`. Limite: logs de 10 batalhas; captura/fuga acontecem fora do simulador (o replay para ali). | Baixo | — |
| DEBT-008 | [DEVOPS] | O chunk do `@pkmn/sim` tem ~6,6 MB (aviso de `eval` do próprio pacote). **Sprint 4:** `engine.warmup()` já baixa/conecta em segundo plano 1,5 s depois do mundo abrir. Falta: dividir o chunk. | Baixo (só rede muito lenta) | 5 |
| DEBT-009 | [DEV-2D] | Mapas de QA (`tests/fixtures/testmaps.js`) ainda são JS e só entram via `window.__ow.registerMaps`. | Baixo | 3 |
| DEBT-015 | [DEV-2D] | Tela 480x270 (ADR-0016): título, batalha, menus, diálogo e banner ainda têm layout 240x160 (janela central / caixa de 240 no rodapé). O texto usa a fonte do navegador em alta resolução, não uma fonte pixel na mesma grade. Falta a fase "Interface 16:9" com fonte pixel. | Médio (visual) | 5 |
| DEBT-014 | [DEV-2D] | Bordas automáticas (ADR-0014) usam máscara de 4 bits: cantos internos (dois vizinhos iguais e a diagonal diferente) ficam em ângulo reto. (Grama alta cobrindo os pés e árvores na frente do jogador: resolvido na v0.8.3, ADR-0016.) | Baixo (visual) | 5 |
| DEBT-013 | [PO] | Celular/toque **desligado por decisão do PO** (2026-12-27): os botões de toque só aparecem com `?touch=1`. O código continua pronto: para religar, `MOBILE_ENABLED = true` em `apps/web/src/ui/touch.js` e testar retrato/paisagem de novo. | Médio (sem celular) | quando o PO pedir |
| DEBT-012 | [SEC] | Perfis de jogador (ADR-0013) não têm senha: quem tem o ID/link usa o perfil (ok para jogo local/LAN). Não há "desvincular" (basta limpar o navegador) nem conflito entre dois aparelhos jogando ao mesmo tempo (o último save vence). | Baixo (uso local) | 5 |
| DEBT-011 | [DEV-2D] | Editor (ADR-0012): não cria tiles novos, não apaga/renomeia mapas, a loja usa o estoque global e redimensionar não corrige portas de OUTROS mapas que chegam ao mapa. | Baixo (dá para fazer à mão) | 3 |
| DEBT-010 | [GD] | Falas de mapa/mundo/história já estão em `dialogs.json` (ADR-0011), mas os textos de batalha (`core/battle/protocol.js`) e de menus (`apps/web/src/ui/menus/`) continuam no código. | Baixo (tradução/edição de texto exige código) | 3 |
| DEBT-010 | [SEC] | O servidor aceita qualquer formato que exista no Showdown travado (não só a lista `FORMATS`). Formato inválido cai no padrão (TC-S01-093). | Baixo (servidor local) | 3 |
| DEBT-011 | [ASSET] | Mods só sobrescrevem dados (`override.json`). Sprites/modelos vindos de mods ainda não são suportados. | Baixo | 3 |
