// npm run dev: game server with reload on :8787, Vite on :5290.
import { spawn } from 'node:child_process';
const run = (args, env = {}) => spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } });
const kids = [run(['--import', 'tsx', '--watch-path=src/server', '--watch-path=src/shared', 'src/server/index.ts'], { PORT: process.env.SERVER_PORT ?? '8787' }), run(['node_modules/vite/bin/vite.js'])];
const stop = () => { for (const k of kids) k.kill(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
for (const k of kids) k.on('exit', stop);
