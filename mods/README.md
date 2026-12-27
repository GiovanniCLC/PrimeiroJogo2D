# Mods

Cada pasta em `mods/<id>/` é um mod local (sem rede), empacotado no build.

```
mods/<id>/manifest.json   obrigatório  (schema: packages/data-json/schemas/mod-manifest.schema.json)
mods/<id>/override.json   opcional     (schema: packages/data-json/schemas/mod-override.schema.json)
```

**Precedência (ADR-0004):** `base-showdown` → `data-json/vanilla` → `mods/<id>/override.json`.
Mods são aplicados em ordem de `priority` (menor primeiro) e depois por `id`.
O override é um *merge profundo*: objetos se juntam, listas e valores substituem, `null` apaga a chave.

**Validação no boot:** manifesto ou override inválido => o mod é ignorado com um aviso no console
(o jogo nunca deixa de abrir por causa de um mod). Os dados finais também são validados contra os
schemas e a integridade (warps, encontros, tiles). Rode `npm run check:data` para ver os avisos no terminal.

Depois de criar/editar um mod: `npm run build` (ou `npm run dev`, que recarrega sozinho).
