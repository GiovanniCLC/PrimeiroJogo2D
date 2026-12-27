# US-003 — Dados em JSON legível e mods locais

**História:** Como modder, quero editar JSON e criar mods locais, para mudar o jogo sem tocar no código.

**Critérios de aceite ([PO]):**
- Espécies, itens, encontros, tiles e mapas em `packages/data-json/vanilla/*.json`, com schema.
- Precedência `base-showdown` → `vanilla` → `mods/<nome>/override.json`.
- Validação no boot: mod inválido é ignorado com aviso, nunca derruba o jogo.
- `npm run check:data` valida tudo no terminal.

## Casos (Dado/Quando/Então)

### TC-S01-060 — JSON vanilla válido
- **Dado** os arquivos de packages/data-json/vanilla
- **Quando** cada um é validado contra seu schema e a integridade é checada
- **Então** zero erros
- **Entrada:** species/items/encounters/tiles/maps
- **Esperado:** 0 erros
- **Automação:** tests/unit/data-registry.test.js

### TC-S01-061 — Índice de mapas consistente
- **Dado** vanilla/maps/index.json e os arquivos da pasta
- **Quando** o teste compara com o que o pacote importa
- **Então** as três listas são iguais
- **Entrada:** 8 mapas
- **Esperado:** iguais
- **Automação:** tests/unit/data-registry.test.js

### TC-S01-062 — Precedência das camadas
- **Dado** base-showdown com tipos, vanilla com habilidade e dois mods com prioridades 1 e 2
- **Quando** os dados são montados
- **Então** tipo vem do base, habilidade do vanilla, mod de prioridade maior vence e o merge é profundo
- **Entrada:** potion.heal 30 (a) e 99 (b)
- **Esperado:** heal 99, desc do mod a, nome do vanilla
- **Automação:** tests/unit/data-registry.test.js

### TC-S01-063 — Mod inválido não derruba o boot
- **Dado** um mod com id inválido, um desligado e um com campo desconhecido
- **Quando** os dados são montados
- **Então** nenhum é aplicado, 2 avisos são gerados e os dados ficam iguais ao vanilla
- **Entrada:** 3 mods
- **Esperado:** applied=[], 2 warnings
- **Automação:** tests/unit/data-registry.test.js

### TC-S01-064 — null remove chave; mod de exemplo válido
- **Dado** o mod mods/exemplo (ligado no teste)
- **Quando** ele é validado e aplicado
- **Então** passa nos schemas e muda a Poção para 25 PS sem quebrar a integridade
- **Entrada:** mods/exemplo
- **Esperado:** potion.heal = 25
- **Automação:** tests/unit/data-registry.test.js
