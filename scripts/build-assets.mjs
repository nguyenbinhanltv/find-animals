// npm run assets: rebuild every model from its Blender script. Needs Blender 5.x (set BLENDER if it is not found).
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { slim } from './slim.mjs';

const found = () => {
  if (process.env.BLENDER) return process.env.BLENDER;
  const base = 'C:/Program Files/Blender Foundation';
  if (process.platform === 'win32' && existsSync(base)) { const d = readdirSync(base).sort().reverse().map((v) => join(base, v, 'blender.exe')).find(existsSync); if (d) return d; }
  const mac = '/Applications/Blender.app/Contents/MacOS/Blender';
  return existsSync(mac) ? mac : 'blender';
};
const blender = found(), want = process.argv.slice(2);
const HARD = ['kit', 'kit2', 'kit3', 'kit4', 'cart', 'camera', 'seasons_props'];
const all = ['goat', 'pig', 'chicken', 'duck', 'goose', 'sheep', 'buffalo', 'dog', 'cat', 'rabbit', 'fox', 'farmer', ...HARD].filter((n) => existsSync(`blender/${n}.py`) && (!want.length || want.includes(n)));
const run = (n) => new Promise((ok) => {
  const t = Date.now(), args = ['-b', '--factory-startup', '--python-exit-code', '1', '--python', `blender/${n}.py`], p = spawn(blender, HARD.includes(n) && n !== 'camera' ? args : [...args, '--', 'build'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('error', (e) => { console.error(`${n}: ${e.message}`); ok(false); });
  p.on('exit', (c) => { console.log(`${c === 0 ? 'ok  ' : 'FAIL'} ${n} ${((Date.now() - t) / 1000).toFixed(0)} s`); if (c !== 0) console.error(out.slice(-3000)); else if (existsSync(`public/models/${n}.glb`)) slim(`public/models/${n}.glb`); ok(c === 0); });
});
// anim.json is read, changed and written by each animal, so those go one after another; the hard props run beside them.
const queue = async (names) => { let good = true; for (const n of names) good = (await run(n)) && good; return good; };
const res = await Promise.all([queue(all.filter((n) => !HARD.includes(n))), queue(all.filter((n) => HARD.includes(n)))]);
process.exit(res.every(Boolean) ? 0 : 1);
