// TC-S01-105: todo caso BDD da sprint tem teste automatizado OU está marcado como manual/e2e.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

test('TC-S01-105 IDs TC-S01-NNN do BDD são únicos e rastreáveis', () => {
  const bddDir = path.join(ROOT, 'tests/scrum/sprint-01');
  const ids = []; const manual = new Set();
  for (const f of walk(bddDir).filter((f) => f.endsWith('.md'))) {
    for (const block of fs.readFileSync(f, 'utf8').split(/^### /m).slice(1)) {
      const id = /^(TC-S01-\d{3})/.exec(block)?.[1];
      if (!id) continue;
      ids.push(id);
      if (/Automação:\*{0,2}\s*(manual|e2e)/i.test(block)) manual.add(id);
    }
  }
  assert.ok(ids.length >= 20, 'sprint 1 documenta os casos');
  assert.equal(new Set(ids).size, ids.length, 'IDs repetidos no BDD');
  const testSrc = walk(path.join(ROOT, 'tests')).filter((f) => /\.(test\.js|mjs)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const missing = ids.filter((id) => !manual.has(id) && !testSrc.includes(id));
  assert.deepEqual(missing, [], 'casos sem teste automatizado');
});
