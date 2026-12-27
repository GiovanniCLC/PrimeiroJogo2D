import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Monorepo: o app web fica em apps/web; o build sai em <raiz>/dist (servido por server/server.js).
const ROOT = path.dirname(fileURLToPath(import.meta.url));
// Porta do servidor Node (server/server.js) usada pelo proxy de /ws no dev.
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const WS_PORT = process.env.PORT || process.env.WS_PORT || 3001;

export default defineConfig({
  root: path.join(ROOT, 'apps/web'),
  base: './', // hospedagem estática em subpasta + PWA
  server: {
    host: true, // aceita conexões da rede (celular)
    fs: { allow: [ROOT] }, // packages/ e mods/ ficam fora de apps/web
    proxy: {
      '/ws': { target: `ws://127.0.0.1:${WS_PORT}`, ws: true, changeOrigin: true },
      // editor (/editor.html) grava os dados via server/editor-api.js. O dev server aceita a rede (celular),
      // então o proxy só repassa /api de quem está NESTE computador (senão chegaria ao servidor como loopback).
      // perfis dos jogadores: qualquer aparelho da rede (celular) pode sincronizar o próprio save
      '/api/jogadores': { target: `http://127.0.0.1:${WS_PORT}` },
      '/api': { target: `http://127.0.0.1:${WS_PORT}`, bypass: (req) => (LOOPBACK.has(req.socket.remoteAddress) ? undefined : false) },
    },
  },
  preview: { host: true },
  build: {
    outDir: path.join(ROOT, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 8000,
    rollupOptions: { input: { main: path.join(ROOT, 'apps/web/index.html'), editor: path.join(ROOT, 'apps/web/editor.html') } },
  },
});
