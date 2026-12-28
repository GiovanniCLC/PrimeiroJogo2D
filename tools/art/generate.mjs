// Gera a arte PLACEHOLDER do mundo (ADR-0016): tiles 16x16 com bordas automáticas, objetos altos (árvores 32x32)
// e personagens 16x32. Arte externa em assets/custom/ (custom.json) substitui qualquer quadro sem mudar o código.
// Uso: node tools/art/generate.mjs [--preview <pasta>]
// Saída: apps/web/public/assets/tiles.png/.json, objects.png/.json e characters/<key>.png/.json (ui.png e title_logo.png não mudam).
// --preview grava preview-tiles.png e preview-chars.png (4x) na pasta indicada, para conferir o visual.
// --modelos [pasta] (npm run art:modelos) exporta a arte atual como MODELOS para redesenhar no Aseprite/LibreSprite:
//   PNGs na grade + um custom.json pronto que mapeia cada quadro. Guia: docs/ARTE.md.
// Arte 100% original, desenhada por código (sem arquivos de outros jogos). Substitui o antigo generate.py.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pix, packAtlas } from './lib/png.mjs';
import { allTiles, objects } from './lib/tiles.mjs';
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
  const objs = objects();
  const objAtlas = packAtlas(objs, { cols: 8, image: 'objects.png' });
  const chars = CHARACTERS.map((spec) => ({ spec, ...makeCharacter(spec) }));
  return { tiles, atlas, objs, objAtlas, chars };
}

/**
 * custom.json que aponta cada quadro gerado para a sua célula nos PNGs-modelo (tiles 16x16; objetos com size; personagens 16x32).
 * Exportado junto com os PNGs: quem redesenhar por cima só copia a pasta para assets/custom/.
 */
export function modelManifest({ atlas, objAtlas, chars }) {
  const cell = (f) => [f.x / 16, f.y / 16];
  const tiles = {};
  for (const [n, { frame }] of Object.entries(atlas.json.frames)) tiles[n] = cell(frame);
  const objs = {};
  for (const [n, { frame }] of Object.entries(objAtlas.json.frames)) objs[n] = { cell: cell(frame), size: [frame.w / 16, frame.h / 16] };
  return {
    _comment: 'Gerado por npm run art:modelos. Redesenhe os PNGs, copie esta pasta para apps/web/public/assets/custom/ e apague as linhas do que NÃO mudou (o jogo usa a arte gerada nelas). Guia: docs/ARTE.md',
    sheets: [
      { png: 'tiles.png', grid: [16, 16], frames: tiles },
      { png: 'objetos.png', grid: [16, 16], frames: objs },
      ...chars.map((c) => ({ png: `personagem_${c.spec.key}.png`, grid: [16, 32], character: c.spec.key })),
    ],
  };
}

function exportModels(dir) {
  const b = build();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'tiles.png'), b.atlas.sheet.png());
  fs.writeFileSync(path.join(dir, 'objetos.png'), b.objAtlas.sheet.png());
  for (const c of b.chars) fs.writeFileSync(path.join(dir, `personagem_${c.spec.key}.png`), c.sheet.png());
  fs.writeFileSync(path.join(dir, 'custom.json'), `${JSON.stringify(modelManifest(b), null, 1)}\n`);
  fs.writeFileSync(path.join(dir, 'grade-ampliada-tiles.png'), scaleUp(b.atlas.sheet, 4).png());
  console.log(`modelos em ${dir}: tiles.png, objetos.png, ${b.chars.length} personagens e custom.json (guia: docs/ARTE.md)`);
}

function main() {
  const args = process.argv.slice(2);
  const mi = args.indexOf('--modelos');
  if (mi >= 0) { exportModels(path.resolve(args[mi + 1] && !args[mi + 1].startsWith('--') ? args[mi + 1] : path.join(ROOT, 'arte-modelo'))); return; }
  const pi = args.indexOf('--preview');
  const { tiles, atlas, objs, objAtlas, chars } = build();
  fs.writeFileSync(path.join(OUT, 'tiles.png'), atlas.sheet.png());
  fs.writeFileSync(path.join(OUT, 'tiles.json'), `${JSON.stringify(atlas.json, null, 1)}\n`);
  fs.writeFileSync(path.join(OUT, 'objects.png'), objAtlas.sheet.png());
  fs.writeFileSync(path.join(OUT, 'objects.json'), `${JSON.stringify(objAtlas.json, null, 1)}\n`);
  console.log(`tiles: ${Object.keys(tiles).length} quadros (${atlas.sheet.w}x${atlas.sheet.h}); objetos: ${Object.keys(objs).length}`);
  for (const { spec, sheet, json } of chars) {
    fs.writeFileSync(path.join(OUT, 'characters', `${spec.key}.png`), sheet.png());
    fs.writeFileSync(path.join(OUT, 'characters', `${spec.key}.json`), `${JSON.stringify(json, null, 1)}\n`);
  }
  console.log(`personagens: ${chars.map((c) => c.spec.key).join(', ')} (16x32)`);
  if (pi >= 0) {
    const dir = path.resolve(args[pi + 1] || '.');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'preview-tiles.png'), scaleUp(atlas.sheet, 3).png());
    fs.writeFileSync(path.join(dir, 'preview-objects.png'), scaleUp(objAtlas.sheet, 4).png());
    const strip = new Pix(chars.length * 52, 132);
    chars.forEach((c, i) => strip.blit(c.sheet, i * 52, 2));
    fs.writeFileSync(path.join(dir, 'preview-chars.png'), scaleUp(strip, 4).png());
    console.log(`prévia em ${dir}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
