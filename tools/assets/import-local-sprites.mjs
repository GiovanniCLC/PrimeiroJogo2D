// Importa sprites de uma cópia local do repositório de sprites do Smogon/Showdown para
// apps/web/public/assets/sprites/<set>[-back]/<id>.<ext> e atualiza o manifest (sem apagar os outros sets).
// Uso: node tools/assets/import-local-sprites.mjs [gen1 gen2 gen3 gen4 gen5] [--src <pasta src/sprites>]
//   sem gerações: importa todas. Pasta padrão: E:/Pokemon/JogosWeb/showdown/sprites/src/sprites
//   (ou env SHOWDOWN_SPRITES). gen3 importa todas as espécies (é o fallback de tudo);
//   as outras só as espécies do jogo (packages/core data/registry) para o repositório não inchar.
//
// Nome dos arquivos de origem: s<nome>[-o<forma>][-b][-s][-f][-g<jogos>].<png|gif>
//   gen1: y > rb > rgb > rg · gen2: Crystal > Silver > Gold · gen3: Ruby/Sapphire > Emerald > FR/LG
//   gen4: Platinum > HG/SS > Diamond/Pearl · gen5: o GIF animado (Black/White). Shiny (-s) é ignorado.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'apps/web/public/assets/sprites');

/** regras por geração: extensão aceita e nota de cada jogo (menor = preferido) */
export const GENS = {
  gen1: { ext: 'png', rank: (g) => ({ y: 0, rb: 1, rgb: 2, rg: 3 }[g] ?? 9) },
  gen2: { ext: 'png', rank: (g) => (g.includes('c') ? 0 : g.includes('s') ? 1 : g ? 2 : 5) },
  gen3: { ext: 'png', rank: (g) => (g ? Math.min(...[...g].map((c) => ({ r: 0, e: 1, f: 2 }[c] ?? 9))) : 5) },
  gen4: { ext: 'png', rank: (g) => (g.includes('p') ? 0 : g.includes('h') ? 1 : g ? 2 : 5) },
  gen5: { ext: 'gif', rank: (g) => (g ? 9 : 0) },
};

const psid = (e) => e.replace(/_/g, '');

/** "spikachu-b-grfe.png" -> { id:'pikachu', back:true, shiny:false, rank:0 } (ou null). */
export function parseSpriteName(file, gen = 'gen3') {
  const rule = GENS[gen];
  const m = /^s([a-z0-9_]+)((?:-[a-z][a-z0-9_]*)*)\.([a-z]+)$/.exec(file);
  if (!m || !rule || m[3] !== rule.ext) return null;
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
  const id = psid(m[1]) + (forme ? `-${psid(forme)}` : '') + (female ? '-f' : '');
  return { id, back, shiny, rank: rule.rank(games) };
}

async function gameIds() {
  const { SPECIES } = await import('@aventura/core/data/registry.js');
  const { toId } = await import('@aventura/core/battle/protocol.js');
  return new Set(Object.keys(SPECIES).map(toId));
}

async function main() {
  const args = process.argv.slice(2);
  const si = args.indexOf('--src');
  const SRC = path.resolve(si >= 0 ? args[si + 1] : process.env.SHOWDOWN_SPRITES || 'E:/Pokemon/JogosWeb/showdown/sprites/src/sprites');
  const gens = args.filter((a, i) => GENS[a] && args[i - 1] !== '--src');
  const todo = gens.length ? gens : Object.keys(GENS);
  const manifestPath = path.join(OUT, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { version: 1, sets: {} };
  manifest.source = 'local: smogon sprites src/sprites/<gen> (tools/assets/import-local-sprites.mjs)';
  const wanted = await gameIds();
  for (const gen of todo) {
    const dir = path.join(SRC, gen);
    if (!fs.existsSync(dir)) { console.error(`Pasta não encontrada: ${dir}`); process.exitCode = 1; continue; }
    const best = { [gen]: new Map(), [`${gen}-back`]: new Map() };
    for (const file of fs.readdirSync(dir)) {
      const p = parseSpriteName(file, gen);
      if (!p || p.shiny) continue;
      if (gen !== 'gen3' && !wanted.has(p.id)) continue;
      const set = p.back ? `${gen}-back` : gen;
      const cur = best[set].get(p.id);
      if (!cur || p.rank < cur.rank) best[set].set(p.id, { ...p, file });
    }
    for (const [set, map] of Object.entries(best)) {
      const out = path.join(OUT, set);
      fs.mkdirSync(out, { recursive: true });
      for (const { id, file } of map.values()) fs.copyFileSync(path.join(dir, file), path.join(out, `${id}.${GENS[gen].ext}`));
      manifest.sets[set] = [...map.keys()].sort();
      console.log(`${set}: ${map.size} sprites`);
    }
  }
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`manifest: ${path.relative(ROOT, manifestPath)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
