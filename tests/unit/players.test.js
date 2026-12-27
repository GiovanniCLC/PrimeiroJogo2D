// TC-S04-060..065: perfis de jogador (server/players-api.js) e Admin. ADR-0013. Roda numa pasta temporária.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setPlayersDir, putProfile, readProfile, summarize, searchProfiles, setNickname, restoreBackup, trashProfile, GAME_KEY, ID_RE } from '../../server/players-api.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jogadores-test-'));
setPlayersDir(dir);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const ID = '11111111-2222-3333-4444-555555555555';
const save = (slot, name, party, extra = {}) => JSON.stringify({ v: 2, slot, playerName: name, format: 'gen9anythinggoes', party, box: [], bag: { potion: 2 }, money: 300, flags: { trainer_beto: true }, player: { map: 'rota1', x: 1, y: 1 }, playTime: 3600, savedAt: 1, runSeed: 42, runSeedMode: 'fixed', ...extra });

test('TC-S04-060 só chaves do jogo vão para o servidor (o resto do navegador nunca)', () => {
  assert.ok(GAME_KEY.test('aventura-save-save-1') && GAME_KEY.test('aventura-backup-save-2-3') && GAME_KEY.test('gba-base-settings-v1') && GAME_KEY.test('aventura-battlelogs-v1'));
  assert.ok(!GAME_KEY.test('aventura-save-save-9'), 'save de teste fica de fora');
  assert.ok(!GAME_KEY.test('token-do-site') && !GAME_KEY.test('aventura.editor.preview'));
  putProfile(ID, { dados: { 'aventura-save-save-1': save('save-1', 'ASH', [{ species: 'Torchic', level: 7 }]), segredo: 'x' } }, { device: 'Teste/1.0' });
  const p = readProfile(ID);
  assert.deepEqual(Object.keys(p.dados), ['aventura-save-save-1']);
  assert.equal(p.aparelho, 'Teste/1.0');
  assert.ok(p.criadoEm && p.atualizadoEm);
});

test('TC-S04-061 IDs e dados inválidos são recusados', () => {
  assert.ok(ID_RE.test(ID) && !ID_RE.test('../../etc') && !ID_RE.test('abc'));
  assert.throws(() => putProfile('../x', { dados: {} }), /identificação inválida/);
  assert.throws(() => putProfile(ID, { dados: 'oi' }), /dados/);
  assert.throws(() => putProfile(ID, { dados: { 'aventura-save-save-1': 5 } }), /não é texto/);
  assert.equal(readProfile('99999999-0000-0000-0000-000000000000'), null);
});

test('TC-S04-062 cada envio guarda o anterior como backup; restaurar é reversível', () => {
  putProfile(ID, { dados: { 'aventura-save-save-1': save('save-1', 'ASH', [{ species: 'Torchic', level: 9 }]) } });
  assert.equal(summarize(readProfile(ID)).saves[0].equipe[0].nivel, 9);
  assert.equal(summarize(readProfile(ID)).temBackup, true);
  restoreBackup(ID);
  assert.equal(summarize(readProfile(ID)).saves[0].equipe[0].nivel, 7, 'voltou ao anterior');
  restoreBackup(ID);
  assert.equal(summarize(readProfile(ID)).saves[0].equipe[0].nivel, 9, 'e dá para desfazer');
});

test('TC-S04-063 resumo do admin: saves, Pokédex, estatísticas', () => {
  putProfile(ID, { dados: {
    'aventura-save-save-1': save('save-1', 'ASH', [{ species: 'Torchic', level: 9 }, { species: 'Zigzagoon', level: 4 }], { box: [{ species: 'Wurmple', level: 3 }] }),
    'aventura-save-save-2': save('save-2', 'MISTY', [{ species: 'Mudkip', level: 5 }, { species: 'Zigzagoon', level: 2 }]),
    'aventura-battlelogs-v1': JSON.stringify([{}, {}]),
  } });
  const s = summarize(readProfile(ID));
  assert.deepEqual(s.nomes, ['ASH', 'MISTY']);
  assert.equal(s.saves.length, 2);
  assert.deepEqual(s.pokedex.map((d) => d.especie), ['Mudkip', 'Torchic', 'Wurmple', 'Zigzagoon']);
  assert.deepEqual(s.pokedex.find((d) => d.especie === 'Zigzagoon').saves, ['save-1', 'save-2']);
  assert.equal(s.tempoTotal, 7200);
  assert.equal(s.batalhasGravadas, 2);
  assert.deepEqual(s.saves[0].flags, ['trainer_beto']);
});

test('TC-S04-064 busca por apelido, nome no jogo ou começo do ID', () => {
  const ID2 = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  putProfile(ID2, { dados: { 'aventura-save-save-1': save('save-1', 'BROCK', [{ species: 'Treecko', level: 5 }]) } });
  setNickname(ID2, 'Primo do Giovanni');
  assert.deepEqual(searchProfiles('primo').map((p) => p.id), [ID2]);
  assert.deepEqual(searchProfiles('misty').map((p) => p.id), [ID]);
  assert.deepEqual(searchProfiles('AAAAAAAA').map((p) => p.id), [ID2], 'ID sem diferenciar maiúsculas');
  assert.equal(searchProfiles('').length, 2);
  assert.equal(searchProfiles('ninguém').length, 0);
  assert.equal(readProfile(ID2).apelido, 'Primo do Giovanni');
  putProfile(ID2, { dados: {} });
  assert.equal(readProfile(ID2).apelido, 'Primo do Giovanni', 'o jogo enviar de novo não apaga o apelido');
});

test('TC-S04-065 apagar = mover para a lixeira (nada some)', () => {
  trashProfile(ID);
  assert.equal(readProfile(ID), null);
  const bin = fs.readdirSync(path.join(dir, '_lixeira'));
  assert.ok(bin.some((f) => f.startsWith(ID) && !f.includes('backup')) && bin.some((f) => f.includes('backup')));
  assert.throws(() => trashProfile(ID), /não encontrado/);
  assert.equal(searchProfiles('').length, 1, 'a lixeira não aparece na busca');
});
