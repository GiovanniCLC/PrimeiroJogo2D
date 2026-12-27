// Importa os "modelos" animados (GIFs renderizados de modelos 3D) do repositório de sprites do Showdown
// para apps/web/public/assets/models/ani/{front,back}/<id>.gif e atualiza assets/models/manifest.json.
// Uso: node tools/assets/import-local-models.mjs [--all] [pasta-models]
//   padrão: só as espécies dos dados do jogo; --all: todas as que têm sprite gen3 local
//   pasta padrão: E:/Pokemon/JogosWeb/showdown/sprites/src/models (ou env SHOWDOWN_MODELS)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const ALL = args.includes('--all');
const SRC = path.resolve(args.find((a) => !a.startsWith('--')) || process.env.SHOWDOWN_MODELS
  || 'E:/Pokemon/JogosWeb/showdown/sprites/src/models');
const OUT = path.join(ROOT, 'apps/web/public/assets/models');
const toId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * "smudkip-b.gif" -> { id:'mudkip', back:true }. Gramática dos modelos: s<nome>[-o<forma>][-b][-s][-f][-g]
 * Só aceita forma (-o) e costas (-b); shiny (-s), fêmea (-f), Gigantamax (-g) e marcas desconhecidas => null.
 */
export function parseModelName(file) {
  const m = /^s([a-z0-9_]+)((?:-[a-z][a-z0-9_]*)*)\.gif$/.exec(file);
  if (!m) return null;
  let forme = ''; let back = false;
  for (const flag of m[2].split('-').filter(Boolean)) {
    if (flag[0] === 'o' && flag.length > 1 && !forme) forme = flag.slice(1);
    else if (flag === 'b') back = true;
    else return null;
  }
  return { id: toId(m[1]) + (forme ? `-${toId(forme)}` : ''), back };
}

async function wantedIds() {
  if (ALL) {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/public/assets/sprites/manifest.json'), 'utf8'));
    return new Set(m.sets.gen3);
  }
  const { SPECIES } = await import('@aventura/core/data/registry.js');
  return new Set(Object.keys(SPECIES).map(toId));
}

async function main() {
  if (!fs.existsSync(SRC)) { console.error(`Pasta de modelos não encontrada: ${SRC}`); process.exit(1); }
  const want = await wantedIds();
  const found = { front: new Map(), back: new Map() };
  for (const file of fs.readdirSync(SRC)) {
    const p = parseModelName(file);
    if (!p || !want.has(p.id)) continue;
    found[p.back ? 'back' : 'front'].set(p.id, file);
  }
  const manifestPath = path.join(OUT, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { version: 1, models: {} };
  manifest.animated = { source: 'local: smogon sprites src/models (GIF)', front: [], back: [] };
  let bytes = 0;
  for (const side of ['front', 'back']) {
    const dir = path.join(OUT, 'ani', side);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.gif')) fs.unlinkSync(path.join(dir, f));
    for (const [id, file] of found[side]) {
      fs.copyFileSync(path.join(SRC, file), path.join(dir, `${id}.gif`));
      bytes += fs.statSync(path.join(dir, `${id}.gif`)).size;
    }
    manifest.animated[side] = [...found[side].keys()].sort();
    console.log(`${side}: ${found[side].size} GIFs`);
  }
  const missing = [...want].filter((id) => !found.front.has(id));
  if (missing.length) console.log(`sem GIF de frente (ficam com sprite estático): ${missing.join(', ')}`);
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`total ${(bytes / 1024 / 1024).toFixed(1)} MB -> ${path.relative(ROOT, OUT)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
