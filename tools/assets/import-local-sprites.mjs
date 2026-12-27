// Importa sprites gen3 de uma cópia local do repositório de sprites do Smogon/Showdown
// para apps/web/public/assets/sprites/{gen3,gen3-back}/<id>.png e atualiza o manifest.
// Uso: node tools/assets/import-local-sprites.mjs [pasta-gen3]
//   padrão: E:/Pokemon/JogosWeb/showdown/sprites/src/sprites/gen3  (ou env SHOWDOWN_SPRITES_GEN3)
//
// Nome dos arquivos de origem: s<nome>[-o<forma>][-b][-s][-a][-f][-g<jogos>]
//   jogos: r = Ruby/Sapphire, e = Emerald, f = FireRed/LeafGreen. Preferência: r > e > f
//   (o mesmo visual do set gen3 do Showdown). Shiny (-s) é ignorado por enquanto.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.resolve(process.argv[2] || process.env.SHOWDOWN_SPRITES_GEN3
  || 'E:/Pokemon/JogosWeb/showdown/sprites/src/sprites/gen3');
const OUT = path.join(ROOT, 'apps/web/public/assets/sprites');
const GAME_RANK = { r: 0, e: 1, f: 2 };

const psid = (e) => e.replace(/_/g, '');

/** "spikachu-b-grfe.png" -> { id:'pikachu', back:true, shiny:false, rank:0 } (ou null). */
export function parseSpriteName(file) {
  const m = /^s([a-z0-9_]+)((?:-[a-z][a-z0-9_]*)*)\.png$/.exec(file);
  if (!m) return null;
  const flags = m[2].split('-').filter(Boolean);
  let forme = '', back = false, shiny = false, female = false, games = '';
  for (const f of flags) {
    if (f[0] === 'o') forme = f.slice(1);
    else if (f === 'b') back = true;
    else if (f === 's') shiny = true;
    else if (f === 'f') female = true;
    else if (f[0] === 'g') games = f.slice(1);
    else if (f[0] === 'v' || f[0] === 'c' || f === 'a') return null; // variantes que não usamos
  }
  const rank = games ? Math.min(...[...games].map((g) => GAME_RANK[g] ?? 9)) : 5;
  const id = psid(m[1]) + (forme ? `-${psid(forme)}` : '') + (female ? '-f' : '');
  return { id, back, shiny, rank };
}

function main() {
  if (!fs.existsSync(SRC)) {
    console.error(`Pasta de sprites não encontrada: ${SRC}`);
    process.exit(1);
  }
  const best = { gen3: new Map(), 'gen3-back': new Map() };
  for (const file of fs.readdirSync(SRC)) {
    const p = parseSpriteName(file);
    if (!p || p.shiny) continue;
    const set = p.back ? 'gen3-back' : 'gen3';
    const cur = best[set].get(p.id);
    if (!cur || p.rank < cur.rank) best[set].set(p.id, { ...p, file });
  }
  const manifest = { version: 1, source: 'local: smogon sprites src/sprites/gen3', sets: {} };
  for (const [set, map] of Object.entries(best)) {
    const dir = path.join(OUT, set);
    fs.mkdirSync(dir, { recursive: true });
    for (const { id, file } of map.values()) fs.copyFileSync(path.join(SRC, file), path.join(dir, `${id}.png`));
    manifest.sets[set] = [...map.keys()].sort();
    console.log(`${set}: ${map.size} sprites`);
  }
  fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`manifest: ${path.relative(ROOT, path.join(OUT, 'manifest.json'))}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
