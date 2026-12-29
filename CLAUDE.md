# Aventura GBA — guia rápido para o Claude

- **Antes de procurar código, leia `docs/CODEMAP.md`.** Ele lista cada arquivo com descrição, exports, funções/métodos (`nome:linha`), "usa" e "usado por". Use-o para achar onde mexer e abra só os arquivos (e trechos) necessários.
- O mapa é gerado por `tools/codemap.mjs`; não edite à mão. Ele se atualiza sozinho em `npm test` (pretest); depois de criar/mover/renomear arquivos ou funções, rode `npm run codemap`. As linhas podem estar um pouco deslocadas em arquivos editados desde a última geração: confira com Grep.
- Outros mapas: arquitetura em `docs/` (ADRs, CONTRACT.md), arte em `docs/ARTE.md`, editor em `docs/EDITOR.md`, dívidas em `DEBT.md`.
