// Talking: a small sheet with all the switches while nobody is playing, and one line in the corner while they are.
import type { PlayerInfo } from '../../shared/protocol.ts';
import type { MicMode, VoiceState } from '../contracts.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, key, setText } from './dom.ts';
import { GHOST, HORN, MIC, MIC_OFF } from './icons.ts';
import type { Key } from './i18n.ts';

export interface TalkView extends View { readonly line: HTMLElement; set(v: VoiceState | null): void; people(list: readonly PlayerInfo[], meId: string): void }

export function createTalk(ctx: Ctx): TalkView {
  const el = h('section', { class: 'talkbox', attrs: { hidden: true } }), line = h('div', { class: 'talkline', attrs: { hidden: true } });
  const meter = h('i', { class: 'meter', attrs: { 'aria-hidden': 'true' } }, h('i')), names = h('ul', { class: 'mouths', attrs: { role: 'status' } }), chip = h('p', { class: 'mic' });
  let v: VoiceState | null = null, list: readonly PlayerInfo[] = [], me = '', sheetKey = '', lineKey = '', open = false;

  const reach = (s: VoiceState): string => ctx.t(`talk.to.${s.reach}` as Key);

  function sheet(s: VoiceState): void {
    const t = ctx.t, had = document.activeElement?.id ?? '', host = list.find((p) => p.id === me)?.host ?? false, others = list.filter((p) => p.id !== me && !p.bot);
    const seg = (m: MicMode): HTMLElement => {
      const input = h('input', { attrs: { type: 'radio', name: 'ld-mic', value: m, id: `ld-mic-${m}` }, on: { change: () => ctx.actions.mic(m) } });
      input.checked = s.mode === m;
      return h('label', {}, input, h('span', { text: t(`talk.${m}` as Key) }));
    };
    const fader = (p: PlayerInfo): HTMLElement => {
      const id = `ld-v-${p.id}`, input = h('input', { attrs: { id, type: 'range', min: 0, max: 2, step: 0.1 }, on: { input: () => { fill(); ctx.actions.hearLevel(p.name, Number(input.value)); } } }), out = h('output', { class: 'num' });
      const fill = (): void => { input.style.setProperty('--v', String(Number(input.value) / 2)); setText(out, Number(input.value) ? `${Math.round(Number(input.value) * 100)}` : t('talk.mute')); };
      input.value = String(ctx.actions.hearLevelOf(p.name)); fill();
      return h('div', { class: 'opt' }, h('label', { text: p.name, attrs: { for: id } }), input, out);
    };
    const sw = h('input', { attrs: { id: 'ld-allow', type: 'checkbox', role: 'switch' }, on: { change: () => ctx.actions.allowVoice(sw.checked) } }); sw.checked = s.allowed;
    const more = h('details', { on: { toggle: () => { open = more.open; } } }, h('summary', { text: t('talk.each') }), ...others.map(fader)); more.open = open;
    el.replaceChildren(
      h('h2', {}, icon(s.allowed && s.mode !== 'off' ? MIC : MIC_OFF), t('talk.title')),
      ...(s.allowed ? [
        h('div', { class: 'seg', attrs: { role: 'radiogroup', 'aria-label': t('talk.title') } }, seg('off'), seg('hold'), seg('open')),
        s.mode !== 'off' && meter,
        h('p', { class: s.trouble ? 'bad' : '', text: s.trouble ? t(`talk.x.${s.trouble}` as Key) : s.asking ? t('talk.asking') : !s.up ? t('talk.wait') : s.mode === 'off' ? t('talk.listen') : reach(s) }),
        others.length > 0 && more,
      ] : [h('p', { text: t('talk.closed') })]).filter((x): x is HTMLElement => !!x),
      host ? h('div', { class: 'opt allow' }, h('label', { text: t('talk.allow'), attrs: { for: 'ld-allow' } }), sw) : '');
    if (had) document.getElementById(had)?.focus();
  }

  function corner(s: VoiceState): void {
    const t = ctx.t, on = s.mode !== 'off';
    names.replaceChildren(...s.speaking.filter((p) => p.id !== me).map((p) => h('li', { class: p.ch === 4 ? 'horn' : p.ch === 3 ? 'dead' : '' }, icon(p.ch === 4 ? HORN : p.ch === 3 ? GHOST : MIC), h('b', { text: p.name }))));
    chip.className = `mic${s.live ? ' live' : ''}${s.trouble ? ' bad' : ''}`;
    chip.replaceChildren(icon(s.horn ? HORN : on ? MIC : MIC_OFF), ...(s.trouble ? [h('span', { text: t(`talk.x.${s.trouble}` as Key) })] : s.live ? [h('span', { text: reach(s) }), meter] : s.mode === 'open' && !s.horn ? [h('span', { text: t('talk.openNow') })] : [key('V'), h('span', { text: t(s.horn ? 'talk.hornKey' : 'talk.key') })]));
  }

  function draw(force = false): void {
    const s = v; el.hidden = line.hidden = !s;
    if (!s) { sheetKey = lineKey = ''; return; }
    (meter.firstElementChild as HTMLElement).style.scale = `${s.live ? s.level.toFixed(2) : (s.level * 0.5).toFixed(2)} 1`; meter.classList.toggle('live', s.live);
    const a = JSON.stringify([s.allowed, s.up, s.mode, s.asking, s.trouble, s.reach, me, list.map((p) => [p.id, p.name, p.host])]);
    // Rebuilding a slider under somebody's finger would take it away.
    if (force || (a !== sheetKey && !el.querySelector('input[type=range]:active'))) { sheetKey = a; sheet(s); }
    line.hidden = !s.allowed || (!s.up && !s.trouble);
    const b = JSON.stringify([s.mode, s.trouble, s.live, s.horn, s.reach, s.speaking]);
    if (force || b !== lineKey) { lineKey = b; corner(s); }
  }
  line.append(names, chip);
  return { el, line, set(next) { v = next; draw(); }, people(l, id) { list = l; me = id; if (v) draw(); }, relang: () => draw(true) };
}
