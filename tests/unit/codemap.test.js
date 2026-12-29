// Mapa do código (tools/codemap.mjs): referência rápida de arquivos, funções e dependências.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, describe, buildMap } from '../../tools/codemap.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('TC-S04-112 codemap extrai exports, funções, métodos de classe/objeto e imports com a linha certa', () => {
  const src = [
    "// Descrição do arquivo.",
    "import { a } from './a.js';",
    "export function um() {}",
    "function dois() {}",
    "const tres = (x) => x;",
    "export class Cena {",
    "  create() {",
    "    if (x) {",
    "    }",
    "  }",
    "  static get nome() { return 1; }",
    "}",
    "export const obj = {",
    "  salvar() {},",
    "  carregar: (s) => s,",
    "};",
    "export { tres as quatro };",
  ].join('\n');
  const a = analyze(src);
  assert.equal(describe(src), 'Descrição do arquivo.');
  assert.deepEqual(a.imports, ['./a.js']);
  assert.deepEqual(a.exports.map((x) => `${x.name}:${x.line}`), ['um:3', 'Cena:6', 'obj:13', 'quatro:17']);
  assert.deepEqual(a.fns.map((x) => x.name), ['dois', 'tres']);
  assert.deepEqual(a.classes[0].methods.map((x) => `${x.name}:${x.line}`), ['create:7', 'nome:11']);
  assert.deepEqual(a.classes[1].methods.map((x) => x.name), ['salvar', 'carregar']);
});

test('TC-S04-113 codemap do projeto resolve imports do workspace (@aventura/*) e lista quem usa cada arquivo', () => {
  const md = buildMap(ROOT);
  const entry = md.split('\n- **').find((s) => s.startsWith('`packages/core/src/state/index.js`'));
  assert.ok(entry, 'state/index.js aparece no mapa');
  assert.match(entry, /objeto state:\d+ — .*save:\d+/);
  assert.match(entry, /usado por: .*`apps\/web\/src\/main\.js`/);
  assert.doesNotMatch(md, /node_modules|\/dist\//);
});
