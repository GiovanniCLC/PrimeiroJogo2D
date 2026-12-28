// US-025: mapa e personagens no estilo "vila aconchegante" — bordas automáticas, arte gerada, portas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';
import { maskAt, textureFor } from '@aventura/overworld-2d/autotile.js';
import { TILES, MAPS } from '@aventura/core/data/registry.js';
import { build } from '../../tools/art/generate.mjs';
import { characterFrames } from '../../server/editor-api.js';

const tiles = { '.': { texture: 'tile_floor' }, '=': { texture: 'tile_path', autotile: 'path' }, '~': { texture: 'tile_water', autotile: 'water' }, P: { texture: 'tile_bridge', autotile: 'water' } };

test('TC-S04-090 máscara de vizinhos: N1 E2 S4 W8; fora do mapa conta como igual', () => {
  const g = ['.=.', '===', '.=.'];
  assert.equal(maskAt(g, 1, 1, tiles), 15, 'cruzamento');
  assert.equal(maskAt(g, 0, 1, tiles), 2 | 8, 'ponta oeste: leste + fora do mapa');
  assert.equal(maskAt(g, 1, 0, tiles), 1 | 4, 'ponta norte');
  assert.equal(maskAt(g, 0, 0, tiles), null, 'grama não tem grupo');
  assert.equal(maskAt(['~P~'], 0, 0, tiles), 15, 'ponte é do grupo da água: sem margem ao lado dela');
});

test('TC-S04-091 textura escolhida: borda -> variação por posição -> base', () => {
  const has = (k) => ['tile_path_n10', 'tile_floor_v0', 'tile_floor_v1', 'tile_floor_v2'].includes(k);
  assert.equal(textureFor(['...', '===', '...'], 1, 1, tiles, has), 'tile_path_n10', 'rua leste-oeste');
  assert.equal(textureFor(['='], 0, 0, tiles, has), 'tile_path', 'sem a variante => base');
  const seen = new Set();
  const grid = Array(20).fill('.'.repeat(20));
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) seen.add(textureFor(grid, x, y, tiles, has));
  assert.deepEqual([...seen].sort(), ['tile_floor_v0', 'tile_floor_v1', 'tile_floor_v2']);
  assert.equal(textureFor(['.'], 0, 0, tiles, has), textureFor(['.'], 0, 0, tiles, has), 'determinístico');
});

test('TC-S04-092 arte gerada cobre todos os tiles (16 bordas por grupo), tiles 16x16, objetos altos e personagens 16x32 (ADR-0016)', () => {
  const { tiles, objs, chars } = build();
  const frames = { ...tiles, ...objs };
  const missing = [];
  for (const def of Object.values(TILES)) {
    if (!frames[def.texture]) missing.push(def.texture);
    for (const k of ['under', 'over']) if (def[k] && !frames[def[k]]) missing.push(def[k]);
    const has16 = Object.keys(frames).some((k) => k.startsWith(`${def.texture}_n`));
    if (def.autotile && has16) for (let m = 0; m < 16; m++) if (!frames[`${def.texture}_n${m}`]) missing.push(`${def.texture}_n${m}`);
  }
  assert.deepEqual(missing, []);
  for (const k of ['tile_water', 'tile_tall', 'tile_flowers']) assert.ok(frames[`${k}_1`], `${k} animado`);
  assert.ok(frames.tile_water_n5_1, 'borda animada também');
  for (const [name, p] of Object.entries(tiles)) assert.ok(p.w === 16 && p.h === 16, `${name} é 16x16`);
  for (const [name, p] of Object.entries(objs)) assert.ok(p.w % 16 === 0 && p.h % 16 === 0, `${name} cabe na grade de 16`);
  assert.ok(frames.tile_tree_v3 && objs.tile_tree.h === 32, 'árvore é objeto alto (32 px) com variações');
  for (const c of chars) {
    assert.equal(c.sheet.w, 48); assert.equal(c.sheet.h, 128);
    assert.deepEqual(c.json.frames.right_2.frame, { x: 32, y: 96, w: 16, h: 32 });
  }
  // o que está no disco é o que o gerador produz (ninguém esqueceu de rodar npm run art)
  const atlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/public/assets/tiles.json'), 'utf8'));
  assert.deepEqual(Object.keys(atlas.frames).sort(), Object.keys(tiles).sort());
  const objAtlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/public/assets/objects.json'), 'utf8'));
  assert.deepEqual(Object.keys(objAtlas.frames).sort(), Object.keys(objs).sort());
  for (const c of chars) assert.ok(fs.readFileSync(path.join(ROOT, 'apps/web/public/assets/characters', `${c.spec.key}.png`)).equals(c.sheet.png()), `${c.spec.key}.png atualizado`);
});

test('TC-S04-093 toda porta/saída leva a um tile livre do outro mapa', () => {
  const bad = [];
  for (const m of Object.values(MAPS)) {
    for (const w of m.warps || []) {
      const to = MAPS[w.to];
      if (!to) { bad.push(`${m.id} -> ${w.to} (mapa não existe)`); continue; }
      const c = to.rows[w.ty]?.[w.tx];
      if (c == null || TILES[c]?.solid) bad.push(`${m.id}(${w.x},${w.y}) -> ${w.to}(${w.tx},${w.ty}) = '${c}'`);
      if (!m.rows[w.y]?.[w.x]) bad.push(`${m.id}: warp fora do mapa (${w.x},${w.y})`);
    }
    for (const n of m.npcs || []) if (TILES[m.rows[n.y]?.[n.x]]?.solid) bad.push(`${m.id}: NPC ${n.id} em tile sólido`);
  }
  assert.deepEqual(bad, []);
});

test('TC-S04-094 editor: folha 96x256 vira quadros 32x64; 48x128 (16x32) e 48x64 antigo continuam', () => {
  assert.deepEqual(characterFrames(64, 32).frames.up_1.frame, { x: 32, y: 64, w: 32, h: 64 });
  assert.deepEqual(characterFrames(32).frames.up_1.frame, { x: 16, y: 32, w: 16, h: 32 });
  assert.deepEqual(characterFrames(16).frames.up_1.frame, { x: 16, y: 16, w: 16, h: 16 });
});

test('TC-S04-099 ponte (autotileSelf): corrimão só nas bordas de fora; a água continua sem margem nela', () => {
  const t = { ...tiles, P: { texture: 'tile_bridge', autotile: 'water', autotileSelf: true } };
  const g = ['~PP~', '~PP~', '~PP~'];
  assert.equal(maskAt(g, 1, 1, t), 1 | 2 | 4, 'coluna oeste: ponte ao leste, norte e sul; água a oeste => corrimão oeste');
  assert.equal(maskAt(g, 2, 1, t), 1 | 4 | 8, 'coluna leste: corrimão leste');
  assert.equal(maskAt(g, 0, 1, t), 15, 'a água vê a ponte como água');
});

test('TC-S04-101 caverna usa pedra própria (chão de caverna), não a pedra de grama', () => {
  assert.ok(!MAPS.caverna.rows.join('').includes('r'), 'sem pedra de grama na caverna');
  assert.ok(MAPS.caverna.rows.join('').includes('o'));
  assert.equal(TILES.o.texture, 'tile_cave_rock');
});
