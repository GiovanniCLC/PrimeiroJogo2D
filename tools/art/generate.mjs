// Gera a arte do mundo (tiles 32x32 com bordas automáticas) e os personagens 32x64 (ADR-0015: o dobro de detalhe;
// o jogo continua contando 16 px por tile e mostra a arte em escala 1/2).
// Uso: node tools/art/generate.mjs [--preview <pasta>]
// Saída: apps/web/public/assets/tiles.png/.json e characters/<key>.png/.json (ui.png e title_logo.png não mudam).
// --preview grava preview-tiles.png e preview-chars.png (4x) na pasta indicada, para conferir o visual.
// Arte 100% original, desenhada por código (sem arquivos de outros jogos). Substitui o antigo generate.py.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pix, packAtlas } from './lib/png.mjs';
import { allTiles } from './lib/tiles.mjs';
import { CHARACTERS, makeCharacter } from './lib/chars.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'apps/web/public/assets');

function scaleUp(p, k) {
  const q = new Pix(p.w * k, p.h * k);
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) q.set(x, y, p.get(Math.floor(x / k), Math.floor(y / k)));
  return q;
}

export function build() {
  const tiles = allTiles();
  const atlas = packAtlas(tiles, { cols: 16, image: 'tiles.png' });
  const chars = CHARACTERS.map((spec) => ({ spec, ...makeCharacter(spec) }));
  return { tiles, atlas, chars };
}

function main() {
  const args = process.argv.slice(2);
  const pi = args.indexOf('--preview');
  const { tiles, atlas, chars } = build();
  fs.writeFileSync(path.join(OUT, 'tiles.png'), atlas.sheet.png());
  fs.writeFileSync(path.join(OUT, 'tiles.json'), `${JSON.stringify(atlas.json, null, 1)}\n`);
  console.log(`tiles: ${Object.keys(tiles).length} quadros (${atlas.sheet.w}x${atlas.sheet.h})`);
  for (const { spec, sheet, json } of chars) {
    fs.writeFileSync(path.join(OUT, 'characters', `${spec.key}.png`), sheet.png());
    fs.writeFileSync(path.join(OUT, 'characters', `${spec.key}.json`), `${JSON.stringify(json, null, 1)}\n`);
  }
  console.log(`personagens: ${chars.map((c) => c.spec.key).join(', ')} (32x64)`);
  if (pi >= 0) {
    const dir = path.resolve(args[pi + 1] || '.');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'preview-tiles.png'), scaleUp(atlas.sheet, 2).png());
    const strip = new Pix(chars.length * 100, 260);
    chars.forEach((c, i) => strip.blit(c.sheet, i * 100, 2));
    fs.writeFileSync(path.join(dir, 'preview-chars.png'), scaleUp(strip, 2).png());
    console.log(`prévia em ${dir}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
