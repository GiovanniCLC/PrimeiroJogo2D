// `npm start`: faz o build se dist/ não existir e sobe o servidor (site + WebSocket).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!fs.existsSync(path.join(root, 'dist', 'index.html')) || process.argv.includes('--build')) {
  console.log('[start] dist/ não encontrado — rodando build...');
  const r = spawnSync(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}
const child = spawn(process.execPath, [path.join(root, 'server/server.js')], { cwd: root, stdio: 'inherit', env: process.env });
child.on('exit', (c) => process.exit(c ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
