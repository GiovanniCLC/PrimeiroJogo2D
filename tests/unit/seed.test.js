// TC-S04-010..014 (seed da run) e TC-S04-020 (roteiro x mapa da rota de teste). ADR-0010.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSeed, deriveSeeds, formatSeed, randomRunSeed, SEED_MAX, DEFAULT_TEST_SEED } from '@aventura/core/run/seed.js';
import { state, TEST_SLOT, SLOTS } from '@aventura/core/state/index.js';
import { _resetMemory } from '@aventura/core/state/storage.js';
import { SCHEMAS, validate } from '@aventura/data-json';
import { getMap, TILES } from '@aventura/core/data/registry.js';
import { DEFAULT_SCRIPT } from '../../apps/web/src/testroute/script.js';

test('TC-S04-010 parseSeed: números, texto e limites', () => {
  assert.equal(parseSeed('12345'), 12345);
  assert.equal(parseSeed(42), 42);
  assert.equal(parseSeed('0'), 1, '0 vira 1');
  assert.equal(parseSeed('123456789'), 23456789, 'fica com os 8 últimos dígitos');
  assert.equal(parseSeed('pokemon'), parseSeed('pokemon'), 'texto => hash estável');
  assert.ok(parseSeed('pokemon') >= 1 && parseSeed('pokemon') <= SEED_MAX);
  assert.equal(parseSeed(''), null); assert.equal(parseSeed(null), null); assert.equal(parseSeed(NaN), null);
  assert.equal(formatSeed(42), '00000042');
  for (let i = 0; i < 50; i++) { const r = randomRunSeed(); assert.ok(r >= 1 && r <= SEED_MAX); }
});

test('TC-S04-011 deriveSeeds: mesma seed => mesmos fluxos; seeds vizinhas => fluxos diferentes', () => {
  assert.deepEqual(deriveSeeds(7), deriveSeeds(7));
  assert.notDeepEqual(deriveSeeds(7), deriveSeeds(8));
  const d = deriveSeeds(DEFAULT_TEST_SEED);
  assert.notEqual(d.world, d.battle, 'mundo e batalha independentes');
  assert.ok(d.world > 0 && d.battle > 0);
});

test('TC-S04-012 newGame com seed fixa reproduz os mesmos sorteios e grava a seed no save', () => {
  _resetMemory();
  const roll = () => { const w = []; for (let i = 0; i < 5; i++) w.push(state.rng.world.next(), state.rng.battle.next()); return w; };
  state.newGame('Torchic', 'A', { slot: 'save-1', runSeed: 555 });
  const a = roll();
  assert.equal(state.runSeed, 555); assert.equal(state.runSeedMode, 'fixed');
  state.newGame('Torchic', 'B', { slot: 'save-1', runSeed: 555 });
  assert.deepEqual(roll(), a, 'mesma seed, mesmos números');
  state.newGame('Torchic', 'C', { slot: 'save-1', runSeed: 556 });
  assert.notDeepEqual(roll(), a);
  state.save();
  const snap = state._snapshot();
  assert.equal(snap.runSeed, 556);
  assert.deepEqual(validate(snap, SCHEMAS.save), []);
  assert.ok(state.load('save-1'));
  assert.equal(state.runSeed, 556);
  assert.equal(state.peekSave('save-1').runSeed, 556);
});

test('TC-S04-013 seed aleatória também fica registrada (dá para repetir a run depois)', () => {
  _resetMemory();
  state.newGame('Mudkip', 'R', { slot: 'save-2' });
  assert.ok(state.runSeed >= 1 && state.runSeed <= SEED_MAX);
  assert.equal(state.runSeedMode, 'random');
  const seed = state.runSeed; const first = state.rng.world.next();
  state.newGame('Mudkip', 'R', { slot: 'save-2', runSeed: seed });
  assert.equal(state.rng.world.next(), first, 'repetir a seed sorteada repete a run');
});

test('TC-S04-014 configuração SEED: ALEATÓRIA/FIXA e seed salvas e saneadas; slot de teste isolado', () => {
  state.setSetting('seedMode', 'fixed'); state.setSetting('seed', '00001234');
  assert.equal(state.settings.seedMode, 'fixed'); assert.equal(state.settings.seed, 1234);
  state.setSetting('seedMode', 'qualquer'); state.setSetting('seed', '');
  assert.equal(state.settings.seedMode, 'random'); assert.equal(state.settings.seed, DEFAULT_TEST_SEED);
  assert.ok(!SLOTS.includes(TEST_SLOT), 'rota de teste não usa os slots do jogador');
  assert.match(TEST_SLOT, /^save-[1-9]$/, 'mas passa no schema do save');
});

test('TC-S04-020 roteiro padrão cabe no mapa da rota de teste (simulação estática)', () => {
  const m = getMap('rota_teste');
  assert.ok(m, 'mapa registrado');
  const npc = new Set((m.npcs || []).map((n) => `${n.x},${n.y}`));
  const free = (x, y) => m.rows[y]?.[x] && !TILES[m.rows[y][x]]?.solid && !npc.has(`${x},${y}`);
  const D = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  let x = m.start.x; let y = m.start.y; let facing = 'U';
  const faced = () => { const [dx, dy] = D[facing]; return `${x + dx},${y + dy}`; };
  const talkable = new Set([...npc, ...(m.signs || []).map((s) => `${s.x},${s.y}`)]);
  for (const cmd of DEFAULT_SCRIPT) {
    if (cmd.walk) for (const tok of cmd.walk.split(/\s+/)) for (let i = 0; i < Number(tok.slice(1)); i++) {
      facing = tok[0]; const [dx, dy] = D[facing];
      assert.ok(free(x + dx, y + dy), `passo ${tok[0]} de (${x},${y}) bate em algo`);
      x += dx; y += dy;
      if (x === 15 && y === 5) break; // treinador puxa a batalha aqui (o resto do comando segue igual no jogo)
    }
    if (cmd.face) facing = cmd.face;
    if (cmd.press === 'a') assert.ok(talkable.has(faced()), `A em (${x},${y}) olhando ${facing} não fala com ninguém`);
  }
  const grass = m.rows.flatMap((r, yy) => [...r].map((c, xx) => (TILES[c]?.encounter ? `${xx},${yy}` : null))).filter(Boolean);
  assert.ok(grass.length >= 20, 'grama suficiente para encontros');
});
