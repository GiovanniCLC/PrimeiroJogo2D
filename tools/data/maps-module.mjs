// Gera packages/data-json/src/maps.generated.js a partir de vanilla/maps/index.json.
// Assim, mapa novo = arquivo JSON + nome no index.json (o editor faz os dois sozinho).
// Uso: npm run data:maps
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function mapsModuleSource(ids) {
  const bad = ids.find((id) => !/^[a-z0-9_]+$/.test(id));
  if (bad) throw new Error(`id de mapa inválido: ${bad}`);
  return [
    '// GERADO por tools/data/maps-module.mjs (npm run data:maps / editor). Não edite à mão:',
    '// a lista vem de packages/data-json/vanilla/maps/index.json.',
    ...ids.map((id) => `import m_${id} from '../vanilla/maps/${id}.json' with { type: 'json' };`),
    '',
    `export const MAP_FILES = [${ids.map((id) => `m_${id}`).join(', ')}];`,
    '',
  ].join('\n');
}

export function writeMapsModule(root = ROOT) {
  const OUT = path.join(root, 'packages/data-json/src/maps.generated.js');
  const ids = JSON.parse(fs.readFileSync(path.join(root, 'packages/data-json/vanilla/maps/index.json'), 'utf8')).maps;
  const src = mapsModuleSource(ids);
  const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (old !== src) fs.writeFileSync(OUT, src);
  return { ids, changed: old !== src };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const r = writeMapsModule();
  console.log(`${r.ids.length} mapas${r.changed ? ' (atualizado)' : ' (sem mudança)'}`);
}
