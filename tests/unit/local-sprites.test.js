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
  // sprites.js importa Phaser (não roda no Node); a regra de ordem é a mesma do arquivo:
  const src = fs.readFileSync(path.join(ROOT, 'packages/battle-3d/src/2d/sprites.js'), 'utf8');
  assert.match(src, /kind: 'local'[\s\S]*kind: 'remote'/, 'local vem antes do remoto');
});
