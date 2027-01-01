// A close look at each species in the real game: idle, walk, run, acts, caught. One contact sheet per species.
import { act, launch, seat, serve, sleep, until } from './lib.ts';
const srv = await serve(8915), b = await launch(); const only = process.argv[2]?.split(',').map(Number) ?? [0, 1, 2, 3];
await Promise.all(only.map(async (sp) => {
  const s = await seat(b, srv.url, `Z${sp}`, { width: 640, height: 400 }); await act(s, 'practice', 'Z', 'hider'); await until(s, "d.phase?.phase==='prep'"); await act(s, 'pick', sp); await until(s, 'd.me.picked'); await s.page.evaluate(() => { document.querySelector<HTMLElement>('#ui')!.style.display = 'none'; });
  const cam = (yaw: number, p = -0.15): Promise<void> => s.page.evaluate(([y, q]) => { const g = (window as any).game; g.look(g.debug.body.yaw + y, q); }, [yaw, p] as const), pic = async (n: string): Promise<void> => { await s.page.screenshot({ path: `tests/e2e/out/zoo-${sp}-${n}.png` }); }, k = s.page.keyboard;
  await sleep(700); await cam(2.2); await sleep(500); await pic('idle'); await cam(1.57); await k.down('Digit1'); await sleep(90); await k.up('Digit1'); await sleep(420); await pic('act1'); await sleep(1700); await k.down('Digit2'); await sleep(90); await k.up('Digit2'); await sleep(480); await pic('act2'); await sleep(1700); await k.press('Digit3'); await sleep(260); await pic('call');
  await k.down('KeyW'); await sleep(800); await pic('walk'); await k.down('ShiftLeft'); await sleep(900); await pic('run'); await k.up('KeyW'); await k.up('ShiftLeft'); await sleep(150); await pic('stop'); if (s.errors.length) console.log(sp, s.errors.slice(0, 2));
}));
await b.close(); srv.stop(); process.exit(0);
