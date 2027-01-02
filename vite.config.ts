import { defineConfig } from 'vite';

// The game server owns /ws and /voice; in development Vite proxies to it.
const server = process.env.GAME_SERVER ?? 'http://127.0.0.1:8787';

export default defineConfig({
  base: './',
  build: { target: 'es2022', outDir: 'dist/public', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  server: { host: '127.0.0.1', port: Number(process.env.PORT ?? 5290), proxy: { '/ws': { target: server, ws: true }, '/voice': { target: server, ws: true } } },
  test: { include: ['tests/unit/**/*.test.ts', 'tests/net/**/*.test.ts'], testTimeout: 60_000 },
} as Parameters<typeof defineConfig>[0]);
