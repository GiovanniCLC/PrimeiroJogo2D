import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Monorepo: o app web fica em apps/web; o build sai em <raiz>/dist (servido por server/server.js).
const ROOT = path.dirname(fileURLToPath(import.meta.url));
// Porta do servidor Node (server/server.js) usada pelo proxy de /ws no dev.
const WS_PORT = process.env.PORT || process.env.WS_PORT || 3001;

export default defineConfig({
  root: path.join(ROOT, 'apps/web'),
  base: './', // hospedagem estática em subpasta + PWA
  server: {
    host: true, // aceita conexões da rede (celular)
    fs: { allow: [ROOT] }, // packages/ e mods/ ficam fora de apps/web
    proxy: {
      '/ws': { target: `ws://127.0.0.1:${WS_PORT}`, ws: true, changeOrigin: true },
    },
  },
  preview: { host: true },
  build: {
    outDir: path.join(ROOT, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 8000,
  },
});
