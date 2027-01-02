// Rounds the floats in a GLB: half a millimetre for places, a few thousandths for the rest. Same file, same size on disk,
// a third less on the wire, because digits nobody can see do not compress. Running it twice changes nothing.
// Usage: node scripts/slim.mjs [model ...]   (all of them without a name; `npm run assets` does it by itself)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Steps to the unit. Whatever is not listed stays as it is: joints, weights, bones, animation. */
const STEPS = [[/^POSITION$/, 2048], [/^NORMAL$/, 128], [/^COLOR_/, 2048]];
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, FLOAT = 5126;

export function slim(file) {
  const b = readFileSync(file), json = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + json).toString()), bin = 20 + json + 8, done = new Set();
  for (const m of j.meshes ?? []) for (const p of m.primitives) for (const [name, index] of Object.entries(p.attributes)) {
    const a = j.accessors[index], n = STEPS.find(([r]) => r.test(name))?.[1];
    if (!n || a.componentType !== FLOAT || done.has(index)) continue;
    done.add(index);
    const v = j.bufferViews[a.bufferView], wide = WIDE[a.type], from = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? 4 * wide;
    for (let i = 0; i < a.count; i++) for (let d = 0; d < wide; d++) { const at = from + i * step + d * 4; b.writeFloatLE(Math.round(b.readFloatLE(at) * n) / n + 0, at); }
  }
  writeFileSync(file, b);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const want = process.argv.slice(2);
  for (const f of readdirSync('public/models')) if (f.endsWith('.glb') && (!want.length || want.includes(f.slice(0, -4)))) slim(`public/models/${f}`);
}
