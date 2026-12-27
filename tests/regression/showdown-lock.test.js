// TC-S01-100..101: vendor/showdown.lock.json x o que está instalado (sem drift silencioso).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers.js';

const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'vendor/showdown.lock.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const npmLock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));

test('TC-S01-100 versões instaladas = lock (servidor e navegador)', () => {
  for (const side of ['server', 'browser']) {
    const e = lock.engine[side];
    const installed = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', e.package, 'package.json'), 'utf8'));
    assert.equal(installed.version, e.version, `${e.package} instalado`);
    assert.equal(pkg.dependencies[e.package], e.version, `${e.package} fixo (sem ^) no package.json`);
    const nl = npmLock.packages[`node_modules/${e.package}`];
    assert.equal(nl.version, e.version);
    assert.equal(nl.integrity, e.integrity, `${e.package}: integrity do package-lock`);
  }
});

test('TC-S01-101 snapshot base-showdown veio da versão travada', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(ROOT, lock.data.baseShowdownSnapshot), 'utf8'));
  assert.equal(snap._meta.version, lock.engine.server.version);
  assert.equal(snap._meta.version, lock.data.snapshotSourceVersion);
});
