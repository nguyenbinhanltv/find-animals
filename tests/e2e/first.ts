import { act, dbg, launch, seat, serve, shot, sleep, until } from './lib.ts';
const srv = await serve(8911), b = await launch();
try {
  const a = await seat(b, srv.url, 'An'); await sleep(1500); await shot(a, 'f0-title');
  console.log('title', JSON.stringify(await dbg(a, (d) => ({ st: d.stats, q: d.quality, n: d.animals.length }))));
  await act(a, 'host', 'An'); await until(a, "d.phase?.phase==='lobby' && d.mode==='room' && d.me?.animal");
  const code = new URL(a.page.url()).searchParams.get('room'); console.log('room', code);
  const c = await seat(b, srv.url, 'Bình'); await act(c, 'join', 'Bình', code); await until(c, "d.mode==='room' && d.me?.animal");
  await c.page.keyboard.down('KeyW'); await sleep(900); await c.page.keyboard.up('KeyW'); await sleep(300); await shot(a, 'f1-lobby');
  await act(a, 'start'); await until(a, "d.phase.phase==='prep'");
  const roles = [await dbg(a, (d) => d.phase.role), await dbg(c, (d) => d.phase.role)]; console.log(roles);
  const f = roles[0] === 'farmer' ? a : c, h = f === a ? c : a;
  await sleep(600); await shot(f, 'f2-dark'); await shot(h, 'f2-pick'); await act(h, 'pick', 1); await until(h, 'd.me.picked'); await sleep(1500); await shot(h, 'f3-hide');
  console.log('farmer blind: animals', await dbg(f, (d) => d.animals.length));
  await until(f, "d.phase.phase==='hunt'", 20000); await sleep(1200); await shot(f, 'f4-hunt-farmer'); await shot(h, 'f4-hunt-hider');
  console.log('perf', JSON.stringify(await dbg(f, (d) => d.stats)), JSON.stringify(await dbg(h, (d) => d.stats)));
  for (const s of [a, c]) if (s.errors.length) console.log(s.errors.slice(0, 5).join('\n'));
} finally { await b.close(); srv.stop(); }
