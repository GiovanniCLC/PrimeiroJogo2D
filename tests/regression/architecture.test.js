// TC-S01-102..104: regras de arquitetura (ADR-0001). Acumulativo: não enfraquecer sem [PO]+[QA].
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';

function files(dir, ext = /\.(js|mjs)$/) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p, ext)); else if (ext.test(e.name)) out.push(p);
  }
  return out;
}
const rel = (p) => path.relative(ROOT, p).replaceAll('\\', '/');

test('TC-S01-102 packages/core é headless (sem DOM, Canvas, Phaser, Three.js)', () => {
  const bad = [];
  for (const f of files(path.join(ROOT, 'packages/core/src'))) {
    const src = fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [
      [/from ['"]phaser['"]/, 'importa phaser'], [/from ['"]three['"]/, 'importa three'],
      [/\bdocument\./, 'usa document'], [/\bwindow\.(?!localStorage)/, 'usa window.*'],
      [/HTMLCanvasElement|getContext\(/, 'usa canvas'], [/from ['"]@aventura\/(overworld-2d|battle-3d|web)/, 'depende de renderer/app'],
    ];
    for (const [re, why] of rules) if (re.test(src)) bad.push(`${rel(f)}: ${why}`);
  }
  assert.deepEqual(bad, []);
});

test('TC-S01-103 renderers e core não importam do app (apps/web)', () => {
  const bad = [];
  for (const pkg of ['core', 'overworld-2d', 'battle-3d', 'data-json']) {
    for (const f of files(path.join(ROOT, 'packages', pkg))) {
      if (/(from|import\()\s*['"][^'"]*(apps\/web|@aventura\/web)/.test(fs.readFileSync(f, 'utf8'))) bad.push(rel(f));
    }
  }
  assert.deepEqual(bad, []);
});

test('TC-S01-104 nenhum // TODO silencioso: todo TODO aponta para um item do DEBT.md', () => {
  const debt = fs.readFileSync(path.join(ROOT, 'DEBT.md'), 'utf8');
  const bad = [];
  for (const dir of ['apps/web/src', 'packages', 'server', 'scripts', 'tools']) {
    for (const f of files(path.join(ROOT, dir))) {
      fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const m = /\/\/\s*(TODO|FIXME|XXX)\b(.*)/.exec(line);
        if (!m) return;
        const id = /DEBT-\d{3}/.exec(m[2])?.[0];
        if (!id || !debt.includes(id)) bad.push(`${rel(f)}:${i + 1}`);
      });
    }
  }
  assert.deepEqual(bad, []);
});
