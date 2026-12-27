// Gera um .glb de teste (uma Poké Bola low-poly: metade vermelha, metade branca) para provar o
// caminho "modelo 3D" do palco sem depender de assets de terceiros.
// Uso: node tools/assets/make-test-glb.mjs [saída]  (padrão: tests/fixtures/models/bola.glb)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGlb, sphere } from '../../packages/battle-3d/src/webgl/glb.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.resolve(process.argv[2] || path.join(ROOT, 'tests/fixtures/models/bola.glb'));
const top = { ...sphere(1, 20, 8, { yMin: 0.06, yMax: 1 }), color: [0.88, 0.16, 0.16, 1] };
const band = { ...sphere(1.01, 20, 2, { yMin: -0.06, yMax: 0.06 }), color: [0.12, 0.12, 0.14, 1] };
const bottom = { ...sphere(1, 20, 8, { yMin: -1, yMax: -0.06 }), color: [0.96, 0.96, 0.96, 1] };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buildGlb([top, band, bottom], { translation: [0, 1, 0] }));
console.log(`gerado ${path.relative(ROOT, out)} (${fs.statSync(out).size} bytes)`);
