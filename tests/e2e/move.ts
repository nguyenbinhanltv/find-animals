// A server that is replaced under a table in the lobby. Needs `npm run build`. Half a minute.
import { spawn } from 'node:child_process';
import { act, dbg, launch, OUT, seat, shot, sleep, until } from './lib.ts';

const fails: string[] = [], ok = (c: unknown, what: string): void => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) fails.push(what); }, b = await launch();
// The server is replaced under a table in the lobby. Same port, new process, same code.
const start = async (): Promise<ReturnType<typeof spawn>> => { const p = spawn(process.execPath, ['dist/server.mjs'], { env: { ...process.env, PORT: '8932', HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit', 'ipc'] }); await new Promise<void>((done) => p.stdout!.on('data', (d) => String(d).includes('http') && done())); return p; };
const one = await start(), x = await seat(b, 'http://127.0.0.1:8932', 'An'), y = await seat(b, 'http://127.0.0.1:8932', 'Bình'); await act(x, 'host', 'An'); await until(x, "d.mode==='room' && d.me?.animal"); const c2 = new URL(x.page.url()).searchParams.get('room')!; await act(y, 'join', 'Bình', c2); await until(y, 'd.players.length===2');
const gone = new Promise((r) => one.on('exit', r)); one.send('drain'); await gone; const two = await start(); await Promise.all([x, y].map((g) => until(g, "d.mode==='room' && d.players.length===2", 45_000).catch(() => {}))); ok((await dbg(x, (d) => d.players.length)) === 2 && new URL(y.page.url()).searchParams.get('room') === c2, 'the table meets again on the new server under the old code'); await sleep(800); await shot(y, 'line-moved');
two.kill(); void b.close(); console.log(fails.length ? `\n${fails.length} failed` : `\nall good, pictures in ${OUT}`); setTimeout(() => process.exit(fails.length ? 1 : 0), 1000);
