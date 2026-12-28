// TC-S04-050..056: editor visual (server/editor-api.js + apps/web/src/editor/text.js). ADR-0012.
// Tudo roda numa CÓPIA temporária dos dados: os arquivos do projeto não mudam.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { setDataRoot, saveMap, saveDialogs, saveCharacter, checkCharacterPng, isAllowed, loadAll, characterList } from '../../server/editor-api.js';
import { wrapText, pagesToText, pageWarnings } from '../../apps/web/src/editor/text.js';
import { mapsModuleSource } from '../../tools/data/maps-module.mjs';
import { paletteOf, recolor } from '../../apps/web/src/editor/chars.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-test-'));
const copy = (rel) => fs.cpSync(path.join(ROOT, rel), path.join(tmp, rel), { recursive: true });
copy('packages/data-json/vanilla'); copy('packages/data-json/src'); copy('apps/web/public/assets/characters'); copy('apps/web/public/assets/manifest.json');
setDataRoot(tmp);
test.after(() => { setDataRoot(); fs.rmSync(tmp, { recursive: true, force: true }); });
const read = (rel) => JSON.parse(fs.readFileSync(path.join(tmp, rel), 'utf8'));

/** PNG RGBA mínimo w x h (transparente) */
function png(w, h) {
  const crc = (buf) => { let c = -1; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('TC-S04-050 quebra automática das falas (28 letras, 2 linhas por página)', () => {
  const p = wrapText('Ei! Você passou na minha frente. Agora vai ter que batalhar comigo, sem desculpas!');
  assert.deepEqual(p, ['Ei! Você passou na minha\nfrente. Agora vai ter que', 'batalhar comigo, sem\ndesculpas!']);
  assert.deepEqual(pageWarnings(p), []);
  assert.deepEqual(wrapText('Oi.\n\nTchau.'), ['Oi.', 'Tchau.'], 'linha em branco = página nova');
  assert.equal(wrapText('a'.repeat(40))[0].split('\n')[0].length, 28, 'palavra gigante é cortada');
  assert.equal(pagesToText(['Linha 1\nlinha 2', 'Outra']), 'Linha 1 linha 2\n\nOutra');
  assert.equal(pageWarnings(['x'.repeat(30)]).length, 1);
});

test('TC-S04-051 mapa novo: arquivo, index.json e maps.generated.js atualizados', () => {
  const map = { id: 'rota_nova', name: 'Rota Nova', music: 'route', rows: ['#####', '#...#', '#.S.#', '#####'], start: { x: 1, y: 1 }, signs: [{ x: 2, y: 2 }],
    npcs: [{ id: 'rn_npc1', x: 3, y: 1, sprite: 'npc_boy', facing: 'down' }] };
  const r = saveMap({ map, falas: { npcs: { rn_npc1: { fala: ['Olá!'] } }, placas: { '2,2': ['ROTA NOVA'] } } });
  assert.equal(r.novo, true);
  assert.equal(read('packages/data-json/vanilla/maps/rota_nova.json').name, 'Rota Nova');
  assert.ok(read('packages/data-json/vanilla/maps/index.json').maps.includes('rota_nova'));
  assert.match(fs.readFileSync(path.join(tmp, 'packages/data-json/src/maps.generated.js'), 'utf8'), /m_rota_nova from '\.\.\/vanilla\/maps\/rota_nova\.json'/);
  assert.deepEqual(read('packages/data-json/vanilla/dialogs.json').mapas.rota_nova.placas['2,2'], ['ROTA NOVA']);
  assert.equal(saveMap({ map }).novo, false, 'salvar de novo não duplica no índice');
  assert.equal(read('packages/data-json/vanilla/maps/index.json').maps.filter((m) => m === 'rota_nova').length, 1);
});

test('TC-S04-052 mapa inválido é recusado sem gravar nada', () => {
  const before = fs.readFileSync(path.join(tmp, 'packages/data-json/vanilla/maps/index.json'), 'utf8');
  assert.throws(() => saveMap({ map: { id: '../fora', name: 'x', music: 'route', rows: ['#'] } }), /id do mapa inválido/);
  assert.throws(() => saveMap({ map: { id: 'torto', name: 'x', music: 'route', rows: ['###', '##'] } }), /mesmo tamanho/);
  assert.throws(() => saveMap({ map: { id: 'semmusica', name: 'x', music: 'rock', rows: ['#'] } }), /mapa inválido/);
  assert.equal(fs.readFileSync(path.join(tmp, 'packages/data-json/vanilla/maps/index.json'), 'utf8'), before);
  assert.ok(!fs.existsSync(path.join(tmp, 'packages/data-json/vanilla/maps/torto.json')));
});

test('TC-S04-053 encontros e falas do mapa', () => {
  const map = { ...read('packages/data-json/vanilla/maps/rota_teste.json') };
  saveMap({ map, encontros: { rate: 0.3, entries: [{ species: 'Zigzagoon', min: 2, max: 4, weight: 1 }] } });
  assert.equal(read('packages/data-json/vanilla/encounters.json').encounters.rota_teste.rate, 0.3);
  assert.throws(() => saveMap({ map, encontros: { rate: 0.3, entries: [] } }), /encontros inválidos/);
  saveDialogs({ dialogs: { ...read('packages/data-json/vanilla/dialogs.json'), mundo: { ...read('packages/data-json/vanilla/dialogs.json').mundo, cura_pronto: ['Curado!'] } } });
  assert.deepEqual(read('packages/data-json/vanilla/dialogs.json').mundo.cura_pronto, ['Curado!']);
  assert.throws(() => saveDialogs({ dialogs: { inventado: {} } }), /falas inválidas/);
});

test('TC-S04-054 personagem novo: PNG 48x64 conferido e registrado no manifest', () => {
  assert.throws(() => checkCharacterPng(png(32, 32).toString('base64')), /48x64/);
  assert.throws(() => checkCharacterPng(Buffer.from('não sou png').toString('base64')), /PNG/);
  const r = saveCharacter({ id: 'npc_pescador', base: 'npc_boy', png: png(48, 64).toString('base64') });
  assert.equal(r.novo, true);
  const m = read('apps/web/public/assets/manifest.json');
  const e = m.atlases.find((a) => a.key === 'npc_pescador');
  assert.ok(e.character && e.custom);
  assert.equal(read('apps/web/public/assets/characters/npc_pescador.json').frames.down_0.frame.w, 16);
  assert.ok(characterList(m).some((c) => c.key === 'npc_pescador'));
  assert.equal(saveCharacter({ id: 'npc_pescador', base: 'npc_girl', png: png(48, 64).toString('base64') }).novo, false, 'pode atualizar o que criou');
  assert.throws(() => saveCharacter({ id: 'npc_boy', base: 'npc_girl', png: png(48, 64).toString('base64') }), /personagem do jogo/);
  assert.throws(() => saveCharacter({ id: 'player', base: 'npc_girl', png: png(48, 64).toString('base64') }), /inválido/);
  assert.throws(() => saveCharacter({ id: 'x', base: 'inventado', png: png(48, 64).toString('base64') }), /base desconhecido/);
  assert.ok(loadAll().characters.some((c) => c.key === 'npc_pescador'));
  saveCharacter({ id: 'npc_alto', base: 'npc_boy', png: png(48, 128).toString('base64') });
  assert.equal(read('apps/web/public/assets/characters/npc_alto.json').frames.down_0.frame.h, 32, 'TC-S04-094 folha 16x32');
  saveCharacter({ id: 'npc_grande', base: 'npc_boy', png: png(96, 256).toString('base64') });
  assert.deepEqual(read('apps/web/public/assets/characters/npc_grande.json').frames.right_2.frame, { x: 64, y: 192, w: 32, h: 64 }, 'TC-S04-094 folha 32x64');
});

test('TC-S04-055 API só atende este computador com o cabeçalho do editor', () => {
  const req = (addr, hdr) => ({ socket: { remoteAddress: addr }, headers: hdr ? { 'x-editor': '1' } : {} });
  assert.equal(isAllowed(req('127.0.0.1', true)), true);
  assert.equal(isAllowed(req('::1', true)), true);
  assert.equal(isAllowed(req('192.168.0.10', true)), false, 'rede local não');
  assert.equal(isAllowed(req('127.0.0.1', false)), false, 'sem cabeçalho (site de fora) não');
  process.env.EDITOR = '0';
  assert.equal(isAllowed(req('127.0.0.1', true)), false, 'EDITOR=0 desliga');
  delete process.env.EDITOR;
});

test('TC-S04-056 índice de mapas gerado e troca de cores do criador de personagens', () => {
  const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'packages/data-json/vanilla/maps/index.json'), 'utf8')).maps;
  assert.equal(fs.readFileSync(path.join(ROOT, 'packages/data-json/src/maps.generated.js'), 'utf8'), mapsModuleSource(ids), 'rode npm run data:maps');
  assert.throws(() => mapsModuleSource(['ok', 'Ruim']), /inválido/);
  const px = new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 9, 9, 9, 0]);
  assert.deepEqual(paletteOf(px), ['#ff0000', '#0000ff'], 'mais usada primeiro, ignora transparente');
  assert.deepEqual([...recolor(px, { '#ff0000': '#00ff00' }).slice(0, 4)], [0, 255, 0, 255]);
});
