// TC-S01-074..075: sprites gen3 importados da cópia local do repositório de sprites do Showdown.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';
import { parseSpriteName } from '../../tools/assets/import-local-sprites.mjs';
import { SPECIES } from '@aventura/core/data/registry.js';
import { toId } from '@aventura/core/battle/protocol.js';

test('TC-S01-074 nome de arquivo do repositório vira id do Showdown', () => {
  assert.deepEqual(parseSpriteName('spikachu-grfe.png'), { id: 'pikachu', back: false, shiny: false, rank: 0 });
  assert.deepEqual(parseSpriteName('scastform-orainy-b-grfe.png'), { id: 'castform-rainy', back: true, shiny: false, rank: 0 });
  const mime = parseSpriteName('smr_mime-gf-s.png');
  assert.equal(mime.id, 'mrmime'); assert.equal(mime.shiny, true); assert.equal(mime.rank, 2);
  assert.ok(parseSpriteName('sdeoxys-ge.png').rank < parseSpriteName('sdeoxys-gf.png').rank, 'Emerald antes de FR/LG');
  assert.equal(parseSpriteName('frame2'), null);
});

test('TC-S01-075 toda espécie do jogo tem sprite local de frente e costas', async () => {
  const dir = path.join(ROOT, 'apps/web/public/assets/sprites');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const missing = [];
  for (const name of Object.keys(SPECIES)) {
    const id = toId(name);
    for (const set of ['gen3', 'gen3-back']) {
      if (!manifest.sets[set]?.includes(id) || !fs.existsSync(path.join(dir, set, `${id}.png`))) missing.push(`${set}/${id}`);
    }
  }
  assert.deepEqual(missing, []);
  // a ordem local -> remoto mora em core/sprite-styles.js (spriteChain), testada em TC-S04-081
});

// ---- US-024: estilo visual dos Pokémon (Opções > POKÉMON) ----
import { SPRITE_STYLES, spriteChain, normSpriteStyle, DEFAULT_SPRITE_STYLE } from '@aventura/core/sprite-styles.js';
import { GENS } from '../../tools/assets/import-local-sprites.mjs';
import { BattleStage } from '@aventura/battle-3d/stage.js';

test('TC-S04-080 cada geração escolhe o arquivo do jogo certo', () => {
  assert.equal(parseSpriteName('spikachu-gy.png', 'gen1').rank, 0, 'Yellow primeiro');
  assert.ok(parseSpriteName('spikachu-grb.png', 'gen1').rank < parseSpriteName('spikachu-grg.png', 'gen1').rank);
  assert.ok(parseSpriteName('spikachu-gc.png', 'gen2').rank < parseSpriteName('spikachu-gg.png', 'gen2').rank, 'Crystal antes de Gold');
  assert.ok(parseSpriteName('storchic-gdph.png', 'gen4').rank < parseSpriteName('storchic-b-gd.png', 'gen4').rank, 'Platinum antes de D/P');
  assert.deepEqual(parseSpriteName('storchic-b.gif', 'gen5'), { id: 'torchic', back: true, shiny: false, rank: 0 });
  assert.equal(parseSpriteName('spikachu-g.png', 'gen5'), null, 'gen5 usa só o GIF animado');
  assert.deepEqual(Object.keys(GENS), ['gen1', 'gen2', 'gen3', 'gen4', 'gen5']);
});

test('TC-S04-081 estilo fora da geração cai no gen3; local antes do remoto', () => {
  const manifest = { sets: { gen1: ['pikachu'], 'gen5-back': ['torchic'], gen3: ['pikachu', 'torchic'], 'gen3-back': ['torchic'] } };
  const urls = (id, back, style, remote = false) => spriteChain(id, back, { style, manifest, remote, remoteBase: 'R/' }).map((s) => s.url);
  assert.deepEqual(urls('pikachu', false, 'gen1'), ['assets/sprites/gen1/pikachu.png', 'assets/sprites/gen3/pikachu.png']);
  assert.deepEqual(urls('torchic', false, 'gen1'), ['assets/sprites/gen3/torchic.png'], 'Torchic não existe na gen1');
  assert.deepEqual(urls('torchic', true, 'gen5'), ['assets/sprites/gen5-back/torchic.gif', 'assets/sprites/gen3-back/torchic.png']);
  assert.deepEqual(urls('torchic', false, '3d'), ['assets/sprites/gen3/torchic.png'], '3d usa gen3 no 2D');
  assert.deepEqual(urls('pikachu', false, 'gen5', true).slice(-2), ['R/gen5ani/pikachu.gif', 'R/gen3/pikachu.png']);
  assert.equal(normSpriteStyle('xyz'), DEFAULT_SPRITE_STYLE);
  assert.equal(DEFAULT_SPRITE_STYLE, '3d', 'padrão = o visual que já existia');
});

test('TC-S04-082 todo estilo 2D tem sprite local (ou cai no gen3) para as espécies do jogo', () => {
  const dir = path.join(ROOT, 'apps/web/public/assets/sprites');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const missing = [];
  for (const st of SPRITE_STYLES) {
    for (const name of Object.keys(SPECIES)) {
      for (const back of [false, true]) {
        const first = spriteChain(toId(name), back, { style: st.id, manifest, remote: false })[0];
        if (!first || !fs.existsSync(path.join(ROOT, 'apps/web/public', first.url))) missing.push(`${st.id}/${back ? 'b' : 'f'}/${name}`);
      }
    }
  }
  assert.deepEqual(missing, []);
  for (const set of ['gen4', 'gen4-back', 'gen5', 'gen5-back']) assert.equal(manifest.sets[set]?.length, Object.keys(SPECIES).length, `${set} completo`);
});

test('TC-S04-083 palco 3D: gen5 anima o GIF, gen1..gen4 ficam no sprite parado', async () => {
  const spriteManifest = { sets: { gen5: ['torchic'], 'gen5-back': ['torchic'] } };
  const mk = (style) => new BattleStage({ style, spriteManifest, webgl: true, renderer3d: {}, manifest: { models: {}, animated: { front: ['torchic'], back: [] } } });
  const g5 = await mk('gen5').resolveVisual('Torchic', 'p1');
  assert.equal(g5.kind, 'animated'); assert.equal(g5.url, 'assets/sprites/gen5-back/torchic.gif'); assert.ok(g5.scale > 0);
  assert.equal((await mk('gen4').resolveVisual('Torchic', 'p2')).kind, 'sprite2d');
  assert.equal((await mk('3d').resolveVisual('Torchic', 'p2')).url, 'assets/models/ani/front/torchic.gif', '3d continua igual');
  assert.equal((await new BattleStage({ style: 'gen5', spriteManifest, webgl: false }).resolveVisual('Torchic')).kind, 'sprite2d', 'sem WebGL => parado');
});
