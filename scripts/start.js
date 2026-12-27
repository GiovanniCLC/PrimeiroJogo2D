// `npm start`: faz o build quando dist/ não existe OU está desatualizado (algum arquivo de
// apps/, packages/, mods/ ou vite.config.js mais novo que dist/index.html) e sobe o servidor
// (site + WebSocket) em PORT/HOST. É o comando que o RetroHub usa (E:\RetroHub\config\jogos-web.json, id jogo2d).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distIndex = path.join(root, 'dist', 'index.html');

function newestMtime(p) {
  let st;
  try { st = fs.statSync(p); } catch { return 0; }
  if (!st.isDirectory()) return st.mtimeMs;
  let max = 0;
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    max = Math.max(max, newestMtime(path.join(p, e.name)));
  }
  return max;
}

function needsBuild() {
  if (process.argv.includes('--build')) return 'pedido (--build)';
  if (!fs.existsSync(distIndex)) return 'dist/ não encontrado';
  if (process.argv.includes('--no-build')) return null;
  const built = fs.statSync(distIndex).mtimeMs;
  const src = Math.max(...['apps', 'packages', 'mods', 'vite.config.js'].map((d) => newestMtime(path.join(root, d))));
  return src > built ? 'código mais novo que dist/' : null;
}

const why = needsBuild();
if (why) {
  console.log(`[start] ${why} — rodando build...`);
  const r = spawnSync(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}
const child = spawn(process.execPath, [path.join(root, 'server/server.js')], { cwd: root, stdio: 'inherit', env: process.env });
child.on('exit', (c) => process.exit(c ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
