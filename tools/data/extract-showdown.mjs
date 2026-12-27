// Gera packages/data-json/base-showdown/species.json a partir do pacote `pokemon-showdown`
// instalado (versão fixada em vendor/showdown.lock.json). Camada 1 da precedência de dados:
//   base-showdown -> data-json/vanilla -> mods/<nome>/override.json
// Uso: node tools/data/extract-showdown.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(root, 'package.json'));
const { Dex } = require('pokemon-showdown');
const version = require('pokemon-showdown/package.json').version;

const dex = Dex.mod('gen3');
const species = {};
for (const s of dex.species.all()) {
  if (s.num < 1 || s.num > 386 || s.forme || s.isNonstandard === 'CAP') continue;
  species[s.name] = {
    num: s.num,
    types: [...s.types],
    baseStats: { ...s.baseStats },
    abilities: Object.values(s.abilities).filter(Boolean),
  };
}
const out = {
  _meta: {
    source: 'pokemon-showdown',
    version,
    dexMod: 'gen3',
    generatedBy: 'tools/data/extract-showdown.mjs',
    note: 'Não edite à mão: rode o script de novo depois de atualizar vendor/showdown.lock.json.',
  },
  species,
};
const file = path.join(root, 'packages/data-json/base-showdown/species.json');
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(`[extract-showdown] ${Object.keys(species).length} espécies (pokemon-showdown ${version}) -> ${path.relative(root, file)}`);
