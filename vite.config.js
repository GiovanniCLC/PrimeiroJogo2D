import { defineConfig } from 'vite';

// Porta do servidor Node (server/server.js) usada pelo proxy de /ws no dev.
const WS_PORT = process.env.PORT || process.env.WS_PORT || 3001;

export default defineConfig({
  base: './', // hospedagem estática em subpasta + PWA
  server: {
    host: true, // aceita conexões da rede (celular)
    proxy: {
      '/ws': { target: `ws://127.0.0.1:${WS_PORT}`, ws: true, changeOrigin: true },
    },
  },
  preview: { host: true },
  build: {
    chunkSizeWarningLimit: 8000,
  },
});
